// O convite de um amigo para uma partida, de ponta a ponta (progressão, §7): duas contas em dois navegadores, o banco de verdade e o servidor do jogo de
// verdade. São seis salas por execução (o limite é de 10 por minuto).
import { expect, test, type Page } from '@playwright/test';
import { axe, endPanel, expectNoHorizontalScroll, openMenu, settled, table } from './helpers.ts';
import { cut, leave, SIZES, twoAccounts, type Seat } from './two-accounts.ts';

const { person, call, befriend, enter } = twoAccounts();

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const panel = (page: Page, name: string | RegExp) => page.getByRole('region', { name });
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
/** O aviso do pé da tela. Em `/amigos` ele não aparece: lá o nome é o do painel. */
const notice = (page: Page) => page.locator('.am-aviso');
/** A pergunta vem de 20 em 20 segundos. */
const POLL = { timeout: 30_000 };
const ROOM_URL = /\/s\/[A-Z0-9]{6}$/;

/** A Bia e o Caio, amigos, cada um no navegador dele. */
async function both(browser: Parameters<typeof enter>[0]): Promise<{ bia: string; caio: string; hers: Seat; his: Seat }> {
  const [bia, caio] = [await person('Bia'), await person('Caio', 600)];
  await befriend(bia, caio);
  return { bia, caio, hers: await enter(browser, bia, 'Bia'), his: await enter(browser, caio, 'Caio') };
}

/** Da lista ao convite mandado. Devolve o código da sala. */
async function challenge(page: Page, nickname: string): Promise<string> {
  await page.goto('/amigos');
  await button(page, `Desafiar ${nickname}`).click();
  const dialog = page.getByRole('dialog', { name: `Desafiar ${nickname}` });
  await expect(dialog.getByRole('radio', { name: /^300/ })).toBeChecked();
  await dialog.getByRole('button', { name: 'Mandar o convite' }).click();
  await expect(page).toHaveURL(ROOM_URL);
  await expect(page.getByText(`Convite enviado a ${nickname}`)).toBeVisible();
  return page.url().slice(-6);
}

/** Até a próxima resposta do banco sobre as novidades: depois dela, o que não apareceu não vai aparecer. */
const nextNews = (page: Page) => page.waitForResponse((response) => response.url().endsWith('/rpc/friend_news') && response.request().method() === 'POST', POLL);

test('a Bia desafia, o aviso chega ao Caio no Início, e os dois jogam com 300 de vida', async ({ browser }) => {
  const { hers, his } = await both(browser);
  try {
    await his.page.goto('/');
    await expect(his.page.getByRole('link', { name: 'Amigos', exact: true })).toBeVisible();
    const room = await challenge(hers.page, 'Caio');

    // Ninguém tocou na página dele: o aviso chega sozinho, e não tira o foco de onde está.
    await expect(notice(his.page)).toContainText('Bia te desafiou!', POLL);
    await expect(notice(his.page)).toContainText('300 de vida, agora há pouco');
    expect(await notice(his.page).evaluate((box) => box.contains(document.activeElement))).toBe(false);
    await notice(his.page).getByRole('button', { name: 'Aceitar' }).click();
    await expect(his.page).toHaveURL(`/s/${room}`);
    await expect(heading(his.page, 'Contra Bia')).toBeVisible();

    // Ele já entrou pronto: o toque que larga é o dela.
    await button(hers.page, 'Estou pronto').click();
    for (const { page } of [hers, his]) {
      await expect(table(page)).toBeVisible();
      await expect(page.locator('[data-lado="oponente"] [data-hp]')).toHaveText(/300/);
    }

    await openMenu(his.page);
    await his.page.getByRole('button', { name: 'Desistir', exact: true }).click();
    await his.page.getByRole('dialog', { name: 'Desistir da partida?' }).getByRole('button', { name: 'Confirmar', exact: true }).click();
    // De volta ao menu, o convite já gasto não diz mais nada a ninguém.
    for (const { page } of [hers, his]) {
      const news = nextNews(page);
      await endPanel(page).getByRole('button', { name: 'Voltar ao início' }).click();
      await news;
      await settled(page);
      await expect(notice(page)).toHaveCount(0);
    }
    for (const { guard } of [hers, his]) guard.expectClean();
  } finally {
    await leave(hers, his);
  }
});

test('a Bia fecha a sala sem sair dela e lê no menu que o Caio aceitou', async ({ browser }) => {
  const { hers, his } = await both(browser);
  try {
    const room = await challenge(hers.page, 'Caio');
    await hers.page.goto('/');
    await expect(hers.page.getByRole('link', { name: 'Amigos', exact: true })).toBeVisible();

    await his.page.goto('/');
    await notice(his.page).getByRole('button', { name: 'Aceitar' }).click();
    await expect(heading(his.page, 'Contra Bia')).toBeVisible();

    await expect(notice(hers.page)).toContainText('Caio aceitou o desafio!', POLL);
    await expect(notice(hers.page)).toContainText('300 de vida. A sala está aberta.');
    await notice(hers.page).getByRole('button', { name: 'Entrar na sala' }).click();
    await expect(hers.page).toHaveURL(`/s/${room}`);
    await button(hers.page, 'Estou pronto').click();
    for (const { page } of [hers, his]) await expect(table(page)).toBeVisible();
    for (const { guard } of [hers, his]) guard.expectClean();
  } finally {
    await leave(hers, his);
  }
});

test('durante um treino nada aparece; "Agora não" não conta nada à Bia; e o convite desfeito dá "já fechou"', async ({ browser }) => {
  const { bia, hers, his } = await both(browser);
  try {
    const first = await challenge(hers.page, 'Caio');
    const asked: string[] = [];
    his.page.on('request', (request) => void (request.url().endsWith('/rpc/friend_news') && asked.push(request.url())));
    await his.page.goto('/treino?semente=convite&nivel=facil');
    await expect(table(his.page)).toBeVisible();
    await expect(notice(his.page)).toHaveCount(0);
    expect(asked).toEqual([]);
    await his.page.goto('/');
    await notice(his.page).getByRole('button', { name: 'Agora não' }).click();
    await expect(notice(his.page)).toHaveCount(0);
    await his.page.reload();
    await nextNews(his.page);
    await expect(notice(his.page)).toHaveCount(0);

    // Para ela, tudo como antes: o convite segue à espera, na sala e na lista.
    await hers.page.reload();
    await expect(hers.page.getByText('Convite enviado a Caio')).toBeVisible();
    await hers.page.goto('/amigos');
    await expect(panel(hers.page, 'Convite que você mandou')).toContainText('Caio');
    await button(hers.page, 'Abrir a sala com Caio').click();
    await expect(hers.page).toHaveURL(`/s/${first}`);

    // Um convite novo ao mesmo amigo; ele o vê, ela desfaz, e o toque dele chega tarde.
    await challenge(hers.page, 'Caio');
    await hers.page.goto('/amigos');
    await expect(button(hers.page, 'Desfazer o convite a Caio')).toBeVisible();
    await his.page.reload();
    await expect(notice(his.page)).toBeVisible();
    await button(hers.page, 'Desfazer o convite a Caio').click();
    await expect(hers.page.locator('.am-recado')).toContainText('Convite desfeito, e a sala, fechada.');
    await expect(panel(hers.page, 'Convite que você mandou')).toHaveCount(0);
    await notice(his.page).getByRole('button', { name: 'Aceitar' }).click();
    await expect(heading(his.page, 'Esse desafio já fechou')).toBeVisible();
    await expect(his.page.getByText('Bia saiu, ou a partida já começou.')).toBeVisible();
    await axe(his.page);
    await button(his.page, 'Desafiar Bia de volta').click();
    await expect(his.page).toHaveURL('/amigos');
    await expect(his.page.getByRole('dialog', { name: 'Desafiar Bia' })).toBeVisible();
    expect(await call(bia, 'friend_news')).toMatchObject({ invites: [], mine: [] });
  } finally {
    await leave(hers, his);
  }
});

/** O que o aviso tapa com a página rolada até o fim, que dali não sai mais: o texto, pelas letras, e o que se toca, pela caixa. */
const hidden = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const box = document.querySelector('.am-aviso')!;
    const over = box.getBoundingClientRect();
    const under = ({ left, right, top, bottom, width, height }: DOMRect) =>
      width >= 2 && height >= 2 && left < over.right && right > over.left && top < over.bottom && bottom > over.top;
    const seen = (part: Element) => !box.contains(part) && part.checkVisibility() && part.closest('.sr-only, [aria-hidden]') === null;
    const found = [...document.querySelectorAll('main button, main a[href], main input')]
      .filter((part) => seen(part) && under(part.getBoundingClientRect()))
      .map((part) => `${part.tagName}: ${(part.textContent ?? '').slice(0, 40)}`);
    const texts = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode;
      if ((text.textContent ?? '').trim() === '' || !seen(text.parentElement!)) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      if ([...range.getClientRects()].some(under)) found.push(`texto: ${text.textContent!.slice(0, 40)}`);
    }
    return found;
  });

for (const theme of ['green', 'pink'] as const) {
  test(`o aviso, a janela, os painéis e a sala cabem no celular e no PC, sem tapar nada, e passam no axe (${theme})`, async ({ browser }) => {
    test.slow();
    const LONG = 'Maria Aparecida Lima';
    const [bia, maria, caio] = [await person('Bia', 60_000), await person(LONG, 60_000), await person('Caio')];
    await befriend(bia, maria);
    await befriend(bia, caio);
    const friendship = (account: string, nickname: string) =>
      call<{ friends: { id: string; nickname: string }[] }>(account, 'my_friends').then(({ friends }) => friends.find((friend) => friend.nickname === nickname)!.id);
    await call(caio, 'invite_friend', { friendship: await friendship(caio, 'Bia'), room: 'H7K2QP', hp: 500 });
    await call(maria, 'invite_friend', { friendship: await friendship(maria, 'Bia'), room: 'K7M2QX', hp: 300 });
    await call(bia, 'invite_friend', { friendship: await friendship(bia, LONG), room: 'B8N3RY', hp: 300 });
    const { page, guard } = await enter(browser, bia, 'Bia');
    // As três salas existem e esperam, sem gastar o limite de criação. `down`: o servidor do jogo não responde.
    let rooms: 'LOBBY' | 'PLAYING' | 'down' = 'LOBBY';
    const hosts: Record<string, string> = { H7K2QP: 'Caio', K7M2QX: LONG, B8N3RY: 'Bia' };
    await page.route(/\/api\/rooms\/[A-Z0-9]{6}$/, (route) => {
      const code = route.request().url().slice(-6);
      return rooms === 'down' ? route.abort() : route.fulfill({ json: { code, status: rooms, nicknames: [hosts[code]], full: false } });
    });
    try {
      await page.goto('/');
      if (theme === 'pink') await button(page, 'Fundo verde').click();
      await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
      // `covering`: a tela de baixo não é desta entrega. Mede-se o aviso, e o que ele tapa.
      const fits = async (moment: string, covering = false) => {
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await settled(page);
          await expectNoHorizontalScroll(page);
          await expect.poll(() => cut(page, covering ? '.am-aviso' : undefined), { message: `${moment}, ${width}×${height}` }).toEqual([]);
          if (covering) await expect.poll(() => hidden(page), { message: `${moment}, ${width}×${height}: tapado` }).toEqual([]);
          if (width !== 390) await axe(page);
        }
      };
      for (const path of ['/', '/jogar', '/treinar', '/opcoes', '/jornada', '/colecao', '/correio', '/amigos/adicionar', '/privacidade']) {
        await page.goto(path);
        await expect(notice(page)).toContainText(`${LONG} te desafiou!`);
        await expect(notice(page).getByRole('link', { name: 'E mais 1 convite' })).toBeVisible();
        await fits(`o aviso em ${path}`, true);
      }
      await page.goto('/amigos');
      await expect(panel(page, 'Convites para jogar')).toContainText('Caio');
      await expect(panel(page, 'Convite que você mandou')).toContainText(LONG);
      await expect(notice(page)).toHaveCount(0);
      await fits('os painéis');
      await button(page, `Desafiar ${LONG}`).click();
      await fits('a janela de desafiar');
      await button(page, 'Mandar o convite').click();
      await expect(page.getByText(`Convite enviado a ${LONG}`)).toBeVisible();
      await fits('a sala de quem convidou');

      await page.goto('/');
      await expect(notice(page)).toContainText(`${LONG} te desafiou!`);
      guard.expectClean();
      // Daqui em diante o navegador acusa no console o pedido que falhou.
      rooms = 'down';
      await notice(page).getByRole('button', { name: 'Aceitar' }).click();
      await expect(notice(page).getByRole('alert')).toBeVisible();
      await fits('o aviso com o erro', true);
      rooms = 'PLAYING';
      await notice(page).getByRole('button', { name: 'Aceitar' }).click();
      await expect(heading(page, 'Esse desafio já fechou')).toBeVisible();
      await fits('a sala que já fechou');
    } finally {
      await leave({ page, guard });
    }
  });
}
