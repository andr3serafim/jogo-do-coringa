// Os amigos de ponta a ponta (progressão, E6), com duas contas em dois navegadores no mesmo banco de verdade (`bank-rpc.ts`): do código ao perfil, quem foi
// recusado ou bloqueado sem perceber nada, a lista cheia, a resposta que se perde, o pedido no fim da partida e o tamanho das telas nos dois temas.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { Bank } from '../../server/test/bank/bank.ts';
import { bankRpc, inLine, type Rpc } from './bank-rpc.ts';
import { axe, endPanel, expectNoHorizontalScroll, expectWhollyInView, failOnConsoleErrors, mockAccount, openMenu, settled, table, type ConsoleGuard } from './helpers.ts';

const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;

let bank: Bank;
test.beforeAll(async () => {
  bank = await Bank.open();
});
// Na fila: a página do teste anterior fecha, mas o último pedido dela pode ainda estar no banco, com o papel trocado.
test.afterAll(() => inLine(bank, () => bank.close()));
test.beforeEach(() =>
  inLine(bank, async () => {
    await bank.reset();
    for (const key of ['coins_on', 'achievements_on', 'friends_on']) await bank.set(key, 1, '-infinity');
  }),
);

/** Uma conta com o apelido reservado, como o servidor do jogo o faz. */
const person = (nickname: string, xp = 3000): Promise<string> =>
  inLine(bank, async () => {
    const id = await bank.account(nickname);
    await bank.give(id, xp);
    const { code } = await bank.as('service_role', 'select public.claim_nickname($1, $2)', [id, nickname]);
    if (code !== undefined) throw new Error(`claim_nickname: ${code}`);
    return id;
  });

/** O banco como a conta o chama, sem tela. */
async function call<T = { result: string }>(account: string, name: string, args: Record<string, unknown> = {}): Promise<T> {
  const answer = await bankRpc(bank, account)(name, args);
  if ('code' in answer) throw new Error(`${name}: ${answer.code}`);
  return answer.out as T;
}
const codeOf = async (account: string): Promise<string> => (await call<{ code: string }>(account, 'my_friends')).code;
/** As duas já amigas. */
async function befriend(one: string, two: string): Promise<void> {
  await call(one, 'ask_friend', { handle: await codeOf(two) });
  expect(await call(two, 'ask_friend', { handle: await codeOf(one) })).toMatchObject({ result: 'FRIENDS' });
}
/** Enche a lista de uma conta, sem passar pelos pedidos. Quem não tem apelido não aparece nela. */
const crowd = (account: string, size: number): Promise<unknown> =>
  inLine(bank, () =>
    bank.query(
      `with people as (insert into auth.users (id) select gen_random_uuid() from generate_series(1, $2::integer) returning id),
         named as (insert into private.nicknames (key, account, nickname) select 'amigo' || row_number() over (), p.id, 'Amigo ' || row_number() over () from people as p)
       insert into private.friendships (id, low, high) select gen_random_uuid(), least(p.id, $1::uuid), greatest(p.id, $1::uuid) from people as p`,
      [account, size],
    ),
  );

interface Seat {
  page: Page;
  guard: ConsoleGuard;
}

/** Um navegador só dessa conta. `through` fica entre a tela e o banco. */
async function enter(browser: Browser, account: string, nickname: string, through = (rpc: Rpc): Rpc => rpc): Promise<Seat> {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const guard = failOnConsoleErrors(page);
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  await mockAccount(page, { signedIn: true, nickname, rpc: through(bankRpc(bank, account)) });
  return { page, guard };
}
const leave = (...seats: Seat[]): Promise<unknown> => Promise.all(seats.map(({ page }) => page.context().close()));

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
const panel = (page: Page, name: string | RegExp) => page.getByRole('region', { name });
const notice = (page: Page) => page.locator('.am-recado');
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

async function look(page: Page, handle: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Código ou apelido' }).fill(handle);
  await button(page, 'Procurar').click();
}

test('a Bia manda o código, o Caio pede, a Bia aceita, e cada um vê o perfil do outro', async ({ browser }) => {
  const [bia, caio] = [await person('Bia'), await person('Caio', 600)];
  const hers = await enter(browser, bia, 'Bia');
  const his = await enter(browser, caio, 'Caio');
  try {
    // A primeira visita: nada está ligado, e nada vai ao banco antes do "Pronto".
    await hers.page.goto('/');
    await hers.page.getByRole('link', { name: 'Amigos', exact: true }).click();
    await expect(heading(hers.page, 'Amigos')).toBeFocused();
    for (const door of ['Achar pelo apelido', 'Pedidos de quem veio da Busca']) await expect(hers.page.getByRole('switch', { name: door })).not.toBeChecked();
    await button(hers.page, 'Pronto').click();
    await expect(panel(hers.page, 'Quem pode te achar')).toBeVisible();
    await hers.page.getByRole('link', { name: 'Adicionar amigo' }).click();
    await expect(heading(hers.page, 'Adicionar')).toBeFocused();
    const code = (await hers.page.locator('.am-codigo').textContent())!.replace(/\s/g, '');
    expect(code).toBe(await codeOf(bia));

    // O link abre com a busca feita, e uma vez só: elas são contadas.
    await his.page.goto(`/amigo/${code}`);
    await expect(panel(his.page, 'Achar um amigo')).toContainText('Bia');
    const { finds } = (await inLine(bank, () => bank.query<{ finds: number }>('select friend_finds as finds from private.profiles where account = $1', [caio])))[0]!;
    expect(finds).toBe(1);
    await button(his.page, 'Pedir amizade').click();
    await expect(panel(his.page, 'Achar um amigo')).toContainText('Pedido enviado. Quando Bia aceitar, vocês aparecem na lista um do outro.');

    // Ela fica sabendo no Início.
    await hers.page.goto('/');
    await hers.page.getByRole('link', { name: 'Amigos, 1 novidade' }).click();
    await expect(panel(hers.page, 'Pedido de amizade')).toContainText('Pelo seu código, hoje');
    await button(hers.page, 'Aceitar Caio').click();
    await expect(notice(hers.page)).toContainText('Você e Caio agora são amigos.');
    await expect(panel(hers.page, 'Pedido de amizade')).toHaveCount(0);
    await hers.page.getByRole('link', { name: /^Ver o perfil de Caio / }).click();
    await expect(heading(hers.page, 'Perfil de Caio')).toBeFocused();

    await his.page.goto('/amigos');
    await his.page.getByRole('link', { name: /^Ver o perfil de Bia / }).click();
    await expect(heading(his.page, 'Perfil de Bia')).toBeFocused();

    // Remover sai das duas listas, e o perfil se fecha para o outro.
    await button(hers.page, 'Remover').click();
    await hers.page.getByRole('dialog', { name: 'Remover Caio?' }).getByRole('button', { name: 'Remover' }).click();
    await expect(hers.page).toHaveURL('/amigos');
    await expect(notice(hers.page)).toContainText('Você e Caio não são mais amigos.');
    await his.page.reload();
    await expect(his.page.getByText('Só amigos veem este perfil.')).toBeVisible();
    await his.page.getByRole('link', { name: 'Voltar aos amigos' }).click();
    await expect(panel(his.page, 'Seus amigos')).toContainText('Ninguém por aqui ainda.');
    for (const { guard } of [hers, his]) guard.expectClean();
  } finally {
    await leave(hers, his);
  }
});

test('quem foi recusado, e depois bloqueado, não percebe', async ({ browser }) => {
  const [bia, caio] = [await person('Bia'), await person('Caio')];
  await call(bia, 'set_doors', { nickname: true, queue: false });
  const code = await codeOf(bia);
  await call(caio, 'ask_friend', { handle: code });
  const hers = await enter(browser, bia, 'Bia');
  const his = await enter(browser, caio, 'Caio');
  try {
    await hers.page.goto('/amigos');
    await button(hers.page, 'Recusar Caio').click();
    await expect(notice(hers.page)).toContainText('Pedido recusado. Caio não recebe aviso.');
    // Para ele, o pedido segue esperando.
    await his.page.goto('/amigos');
    await expect(panel(his.page, 'Esperando resposta')).toContainText('Enviado hoje');

    await button(hers.page, 'Bloquear Caio').click();
    await hers.page.getByRole('dialog', { name: 'Bloquear Caio?' }).getByRole('button', { name: 'Bloquear' }).click();
    await expect(notice(hers.page)).toContainText('Você bloqueou Caio.');
    await his.page.reload();
    await expect(panel(his.page, 'Esperando resposta')).toContainText('Bia');

    // Com o pedido vivo, cada busca responde como numa causa inocente: o código, como se ela tivesse gerado outro; o apelido, o mesmo de antes.
    await his.page.goto('/amigos/adicionar');
    await look(his.page, 'bia');
    await expect(his.page.locator('.am-resposta')).toContainText('Pedido enviado.');
    await look(his.page, code);
    await expect(his.page.locator('.am-resposta')).toContainText('Ninguém apareceu.');
    // Sem o pedido, nem pelo código, nem pelo apelido, que ela deixou: a resposta é a de quem não existe, letra por letra.
    await his.page.goto('/amigos');
    await button(his.page, 'Cancelar o pedido a Bia').click();
    await expect(notice(his.page)).toContainText('Pedido cancelado.');
    await his.page.goto('/amigos/adicionar');
    const answers: string[] = [];
    for (const handle of ['Ninguem Assim', code, 'bia']) {
      await look(his.page, handle);
      await expect(his.page.locator('.am-resposta')).toContainText('Ninguém apareceu.');
      await expect(his.page.getByText('Procurando…')).toHaveCount(0);
      answers.push(await his.page.locator('.am-resposta').innerHTML());
    }
    expect(new Set(answers).size).toBe(1);

    await hers.page.getByText('1 pessoa bloqueada').click();
    await button(hers.page, 'Desbloquear Caio').click();
    await expect(notice(hers.page)).toContainText('Caio pode te pedir amizade de novo.');
    await look(his.page, code);
    await expect(his.page.locator('.am-resposta')).toContainText('Bia');
    for (const { guard } of [hers, his]) guard.expectClean();
  } finally {
    await leave(hers, his);
  }
});

test('o centésimo primeiro não entra, e a lista cheia diz o que fazer', async ({ browser }) => {
  const [bia, caio, duda] = [await person('Bia'), await person('Caio'), await person('Duda')];
  await crowd(bia, 99);
  const code = await codeOf(bia);
  for (const each of [caio, duda]) await call(each, 'ask_friend', { handle: code });
  const hers = await enter(browser, bia, 'Bia');
  try {
    await hers.page.goto('/amigos');
    await button(hers.page, 'Aceitar Caio').click();
    await expect(notice(hers.page)).toContainText('Você e Caio agora são amigos.');
    await expect(panel(hers.page, 'Seus amigos')).toContainText('Você já tem 100 amigos. Para adicionar outro, remova alguém.');
    await button(hers.page, 'Aceitar Duda').click();
    await expect(notice(hers.page)).toContainText('Você já tem 100 amigos. Para aceitar Duda, remova alguém antes.');
    // O pedido continua ali.
    await expect(button(hers.page, 'Aceitar Duda')).toBeEnabled();
    hers.guard.expectClean();
  } finally {
    await leave(hers);
  }
});

test('a resposta do aceite que se perde na rede: tocar de novo diz o que aconteceu', async ({ browser }) => {
  const [bia, caio] = [await person('Bia'), await person('Caio')];
  await call(caio, 'ask_friend', { handle: await codeOf(bia) });
  const hers = await enter(browser, bia, 'Bia');
  try {
    let cut = 0;
    // O banco aceita, e a resposta não chega.
    await hers.page.route('**/rest/v1/rpc/answer_friend', async (route) => {
      if (route.request().method() !== 'POST' || cut > 0) return route.fallback();
      cut += 1;
      expect(await bankRpc(bank, bia)('answer_friend', route.request().postDataJSON() as Record<string, unknown>)).toMatchObject({ out: { result: 'FRIENDS' } });
      await route.abort('connectionreset');
    });
    await hers.page.goto('/amigos');
    await button(hers.page, 'Aceitar Caio').click();
    await expect(notice(hers.page)).toContainText('Não deu para guardar agora. Tente de novo.');
    await button(hers.page, 'Aceitar Caio').click();
    await expect(notice(hers.page)).toContainText('Você e Caio agora são amigos.');
    await expect(hers.page.getByRole('link', { name: /^Ver o perfil de Caio / })).toBeVisible();
    expect(cut).toBe(1);
  } finally {
    await leave(hers);
  }
});

test('no fim de uma partida por link, o pedido até "Agora vocês são amigos", sem tirar o foco da Revanche', async ({ browser }) => {
  // Os apelidos mais compridos que o jogo aceita: 20 letras.
  const [LONG, LONG_GUEST] = ['Maria Aparecida Lima', 'Bartolomeu Cavalcant'];
  const [maria, bartolomeu] = [await person(LONG), await person(LONG_GUEST)];
  const hers = await enter(browser, maria, LONG);
  const his = await enter(browser, bartolomeu, LONG_GUEST);
  try {
    await hers.page.goto('/jogar');
    await button(hers.page, 'Criar sala').click();
    await expect(hers.page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
    const room = hers.page.url().slice(-6);
    await his.page.goto(`/s/${room}`);
    await button(his.page, 'Aceitar o desafio').click();
    await button(hers.page, 'Estou pronto').click();
    for (const { page } of [hers, his]) await expect(table(page)).toBeVisible();

    await hers.page.setViewportSize({ width: 360, height: 640 });
    await openMenu(his.page);
    await his.page.getByRole('button', { name: 'Desistir', exact: true }).click();
    await his.page.getByRole('dialog', { name: 'Desistir da partida?' }).getByRole('button', { name: 'Confirmar', exact: true }).click();
    // No E2E o servidor do jogo não tem banco: os recibos chegam por aqui, depois do fim, como na vida real.
    const rematch = endPanel(hers.page).getByRole('button', { name: 'Revanche' });
    await expect(rematch).toBeFocused();
    await expect(endPanel(hers.page).getByRole('button', { name: /amizade/ })).toHaveCount(0);
    const game = { room: `${room}-${Date.now() - 60_000}`, endedAt: new Date().toISOString(), cause: 'CONCEDE', finalBlow: null } as const;
    await inLine(bank, () => bank.receipt(maria, { ...game, opponent: bartolomeu, leftBy: 'OPPONENT' }));
    await inLine(bank, () => bank.receipt(bartolomeu, { ...game, opponent: maria, result: 'LOSS', leftBy: 'SELF' }));

    const ask = endPanel(hers.page).getByRole('button', { name: `Pedir amizade a ${LONG_GUEST}` });
    await expect(ask).toBeVisible();
    // Chegou depois do painel, e não pegou o foco de ninguém; quem vê a mesa e volta também cai na Revanche.
    await expect(rematch).toBeFocused();
    await endPanel(hers.page).getByRole('button', { name: 'Ver a mesa' }).click();
    await button(hers.page, 'Mostrar o resultado').click();
    await expect(rematch).toBeFocused();
    for (const [width, height] of [[360, 640], [390, 664], [390, 844], [1366, 650], [1366, 768]] as const) {
      await hers.page.setViewportSize({ width, height });
      await settled(hers.page);
      await expectNoHorizontalScroll(hers.page);
      await expectWhollyInView(hers.page, {
        amizade: ask,
        revanche: rematch,
        rever: endPanel(hers.page).getByRole('button', { name: 'Rever a partida' }),
        início: endPanel(hers.page).getByRole('button', { name: 'Voltar ao início' }),
      });
    }
    await axe(hers.page);

    await ask.click();
    await expect(endPanel(hers.page).getByText('Pedido de amizade enviado')).toBeFocused();
    await endPanel(hers.page).getByRole('button', { name: 'Ver a mesa' }).click();
    await button(hers.page, 'Mostrar o resultado').click();
    await expect(rematch).toBeFocused();
    // O dele já perguntou, ou vai perguntar: nos dois casos o toque aceita o pedido dela.
    await endPanel(his.page).getByRole('button', { name: /amizade/ }).click();
    await expect(endPanel(his.page).getByText('Agora vocês são amigos')).toBeFocused();
    await settled(his.page);
    await axe(his.page);
    expect(await call(maria, 'my_friends')).toMatchObject({ friends: [{ nickname: LONG_GUEST }] });
    for (const { guard } of [hers, his]) guard.expectClean();
  } finally {
    await leave(hers, his);
  }
});

/** O que não cabe: o que passa da borda do painel, o texto cortado, o alvo miúdo e a figura que não chegou. */
const cut = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const found: string[] = [];
    const seen = (part: Element) => {
      const { width, height } = part.getBoundingClientRect();
      return width >= 2 && height >= 2 && part.closest('.sr-only') === null && (part.closest('svg') === null || part.tagName === 'svg');
    };
    for (const box of document.querySelectorAll('.menu-painel, dialog[open]')) {
      const inside = box.getBoundingClientRect();
      for (const part of box.querySelectorAll('*')) {
        // A janela mora na árvore dentro do painel, mas se mede por ela mesma.
        if (part.closest('dialog') !== box.closest('dialog')) continue;
        const { left, right } = part.getBoundingClientRect();
        if (seen(part) && part.closest('[aria-hidden]') === null && (left < inside.left - 0.5 || right > inside.right + 0.5)) found.push(`passa da borda: ${part.textContent}`);
      }
    }
    for (const part of document.querySelectorAll<HTMLElement>('.am-codigo, .am-nome, .am-acoes, .lj-titulo, .menu-carimbo')) {
      if (seen(part) && part.scrollWidth > part.clientWidth + 1) found.push(`cortado: ${part.textContent}`);
    }
    for (const part of document.querySelectorAll('button, a[href], summary, label:has(input)')) {
      if (seen(part) && part.getBoundingClientRect().height < 43.5) found.push(`miúdo: ${part.textContent}`);
    }
    for (const image of document.images) if (image.complete && image.naturalWidth === 0) found.push(image.src);
    return found;
  });

for (const theme of ['green', 'pink'] as const) {
  test(`a lista, a busca e o perfil, com apelidos compridos, cabem no celular e no PC e passam no axe (${theme})`, async ({ browser }) => {
    test.slow();
    const [bia, maria, bartolomeu, caio, rafa] = [await person('Bia'), await person('Maria Aparecida Lima', 200), await person('Bartolomeu Cavalcant', 60_000), await person('Caio'), await person('Rafa')];
    const code = await codeOf(bia);
    await befriend(bia, bartolomeu);
    for (const each of [maria, rafa]) await call(each, 'ask_friend', { handle: code });
    await call(bia, 'ask_friend', { handle: await codeOf(caio) });
    const { received } = await call<{ received: { id: string; nickname: string }[] }>(bia, 'my_friends');
    await call(bia, 'bar_friend', { id: received.find(({ nickname }) => nickname === 'Rafa')!.id });
    await call(bia, 'set_doors', { nickname: true, queue: false });
    const { page, guard } = await enter(browser, bia, 'Bia');
    try {
      await page.goto('/');
      if (theme === 'pink') await button(page, 'Fundo verde').click();
      await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
      const fits = async (moment: string) => {
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          await settled(page);
          await expectNoHorizontalScroll(page);
          await expect.poll(() => cut(page), { message: `${moment}, ${width}×${height}` }).toEqual([]);
          if (width !== 390) await axe(page);
        }
      };
      await page.goto('/amigos');
      await expect(page.getByRole('link', { name: /^Ver o perfil de Bartolomeu Cavalcant / })).toBeVisible();
      await page.getByText('1 pessoa bloqueada').click();
      await fits('a lista');
      await button(page, 'Recusar Maria Aparecida Lima').click();
      await button(page, 'Bloquear Maria Aparecida Lima').click();
      await fits('a janela de bloquear');
      await button(page, 'Cancelar').click();

      await page.goto('/amigos/adicionar');
      await look(page, 'Caio');
      await expect(page.locator('.am-resposta')).toBeVisible();
      await fits('ninguém apareceu');
      await look(page, await codeOf(maria));
      await expect(page.locator('.am-resposta')).toContainText('Maria Aparecida Lima');
      await fits('quem apareceu');
      await button(page, 'Gerar outro código').click();
      await fits('a janela do código');
      await button(page, 'Cancelar').click();

      await page.goto('/amigos');
      await page.getByRole('link', { name: /^Ver o perfil de Bartolomeu Cavalcant / }).click();
      await expect(heading(page, 'Perfil de Bartolomeu Cavalcant')).toBeVisible();
      await fits('o perfil');
      await button(page, 'Remover').click();
      await fits('a janela de remover');
      await button(page, 'Cancelar').click();
      await page.goto('/amigos/eu');
      await expect(heading(page, 'O seu perfil')).toBeVisible();
      await fits('o próprio perfil');
      guard.expectClean();
    } finally {
      await page.context().close();
    }
  });
}
