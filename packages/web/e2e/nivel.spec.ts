// O nível e o XP de ponta a ponta (progressão, §3.6), com o banco de mentira (`mockAccount`): o Início e a Jornada nos três tamanhos, o aviso de
// quem saiu e o XP no fim de uma partida online e de um treino de verdade. Com as conquistas ligadas, o fim mais alto e a vitória por W.O.
import { expect, test, type Page } from '@playwright/test';
import { bankCatalog } from '../test/achievements-fixtures.ts';
import { progressOfLevel9, xpGame } from '../test/progress-fixtures.ts';
import { prize } from '../test/wallet-fixtures.ts';
import {
  actionBar,
  ATTACK_BUTTON,
  axe,
  endPanel,
  expectNoHorizontalScroll,
  expectWhollyInView,
  failOnConsoleErrors,
  mockAccount,
  openMenu,
  playUntil,
  roundNumber,
  settled,
  table,
} from './helpers.ts';

const avatar = (page: Page) => page.getByRole('button', { name: 'Sua conta: nível 9, Escudeiro' });

test('o Início e a Jornada cabem no celular e no PC, e passam no axe', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await mockAccount(page, { signedIn: true, progress: () => progressOfLevel9() });
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  const sizes = [[360, 640], [390, 844], [1366, 768]] as const;

  await page.goto('/');
  await expect(avatar(page)).toBeVisible();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await expectNoHorizontalScroll(page);
    const menu = page.getByRole('navigation', { name: 'Menu' });
    for (const name of [/^Jogar online/, /^Treinar/, /^Jornada/, /^Opções/]) await expect(menu.getByRole('link', { name })).toBeInViewport({ ratio: 1 });
    await expect(avatar(page)).toBeInViewport({ ratio: 1 });
  }
  await axe(page);

  await page.getByRole('link', { name: /^Jornada/ }).click();
  await expect(page).toHaveURL('/jornada');
  await expect(page.getByRole('heading', { level: 1, name: 'Jornada' })).toBeFocused();
  await expect(page.getByRole('region', { name: 'Seu nível' })).toContainText('Nível 9');
  await expect(page.getByRole('region', { name: 'Quanto vale' })).toContainText('+300 XP');
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await expectNoHorizontalScroll(page);
    await axe(page);
  }
  guard.expectClean();
});

test('o aviso de quem saiu aparece uma vez, e calado não volta', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const loss = xpGame({ reason: 'LEFT', fullXp: -50, xp: -50 });
  let calls: string[] = [];
  ({ calls } = await mockAccount(page, {
    signedIn: true,
    progress: () => progressOfLevel9({ have: 270, games: [loss], losses: calls.includes('/rest/v1/rpc/dismiss_losses') ? [] : [loss] }),
  }));
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  const notice = page.getByRole('dialog', { name: 'Você saiu de uma partida' });
  await expect(notice).toContainText('−50 XP');
  await axe(page);
  const [sent] = await Promise.all([page.waitForRequest('**/rpc/dismiss_losses'), notice.getByRole('button', { name: 'Entendi' }).click()]);
  // O instante volta ao banco como veio, com os microssegundos.
  expect(sent.postDataJSON()).toEqual({ until: loss.appliedAt });
  await expect(notice).toHaveCount(0);
  await page.reload();
  await expect(avatar(page)).toBeVisible();
  await expect(notice).toHaveCount(0);
  guard.expectClean();
});

/** `page` cria a sala, já com a conta, e `guest` entra pelo link, em `other`: a partida começa. Devolve o código. */
async function startOnline(page: Page, other: Page, guest: string): Promise<string> {
  await page.goto('/jogar');
  await page.getByRole('button', { name: 'Criar sala' }).click();
  await expect(page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
  const code = page.url().slice(-6);
  await other.goto(`/s/${code}`);
  await other.getByLabel('Seu apelido').fill(guest);
  await other.getByRole('button', { name: 'Aceitar o desafio' }).click();
  await page.getByRole('button', { name: 'Estou pronto' }).click();
  for (const each of [page, other]) await expect(table(each)).toBeVisible();
  return code;
}

async function concede(page: Page): Promise<void> {
  await openMenu(page);
  await page.getByRole('button', { name: 'Desistir', exact: true }).click();
  await page.getByRole('dialog', { name: 'Desistir da partida?' }).getByRole('button', { name: 'Confirmar', exact: true }).click();
}

/** A Revanche e as quatro saídas de uma partida online com replay. */
const endButtons = (page: Page) =>
  Object.fromEntries(['Revanche', 'Ver a mesa', 'Rever a partida', 'Desafiar outro amigo', 'Voltar ao início'].map((name) => [name, endPanel(page).getByRole('button', { name })]));

test('o XP e os guizos chegam depois do fim da partida, e a Revanche e as saídas seguem à vista no celular pequeno', async ({ browser }) => {
  const [duda, ana] = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const [page, other] = await Promise.all([duda.newPage(), ana.newPage()]);
    const guard = failOnConsoleErrors(page);
    let code = '';
    let over = false;
    let asked = 0;
    await mockAccount(page, {
      signedIn: true,
      // O banco só sabe da partida na segunda pergunta depois do fim. É o fim mais alto: patente nova, com os guizos da partida, os do nível e o ovo.
      progress: () =>
        progressOfLevel9(
          over && ++asked > 1
            ? { coins: 180, level: 5, have: 80, games: [xpGame({ code, xp: 150, fullXp: 150, levelBefore: 4, levelAfter: 5, coins: 13, prize: prize(50, { ovo: 1 }) })] }
            : { coins: 117, level: 4, games: [] },
        ),
    });

    code = await startOnline(page, other, 'Ana');

    // Quem está na conta vê quanto custa sair.
    const menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Desistir', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'Desistir da partida?' });
    await expect(confirm).toContainText('Você perde a partida por W.O. e 50 de XP.');
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 360, height: 640 });
    over = true;
    await concede(other);

    const end = endPanel(page);
    await expect(end.getByRole('button', { name: 'Rever a partida' })).toBeVisible();
    await expect(end).toContainText('Você virou Escudeiro!');
    await expect(end).toContainText('+150 XP+13 guizos');
    await expect(end).toContainText('Pelo nível: +50 guizos e um ovo');
    await settled(page);
    // A comemoração do nível novo passa sozinha, e a barra para.
    await expect(end.locator('[data-xp-fim]:not([data-crescendo])')).toBeVisible();
    await expect(end.locator('[data-subida]')).toHaveCount(0);
    await expectWhollyInView(page, {
      revanche: end.getByRole('button', { name: 'Revanche' }),
      rever: end.getByRole('button', { name: 'Rever a partida' }),
      início: end.getByRole('button', { name: 'Voltar ao início' }),
    });
    await axe(page);

    // Um toque e a sala do próximo amigo já está aberta.
    await end.getByRole('button', { name: 'Desafiar outro amigo' }).click();
    await expect(page.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();
    expect(page.url().slice(-6)).not.toBe(code);
    await expectNoHorizontalScroll(page);
    guard.expectClean();
  } finally {
    await Promise.all([duda.close(), ana.close()]);
  }
});

// Os apelidos mais compridos que o jogo aceita: 20 letras.
const LONG = 'Maria Aparecida Lima';
const LONG_GUEST = 'Bartolomeu Cavalcant';

/** O pedido de amizade, na linha do placar. */
const askFriend = (page: Page) => endPanel(page).getByRole('button', { name: `Pedir amizade a ${LONG_GUEST}` });

/** O primeiro grau de oito conquistas, como o banco as paga na mesma partida. */
const EIGHT = bankCatalog()
  .filter(({ id }) => ['riso-solto', 'quatro-na-mesa', 'de-volta-a-mesa', 'terra-arrasada', 'por-um-fio', 'virada-de-mesa', 'juizo-final', 'ultima-gargalhada'].includes(id))
  .map(({ id, steps: [first] }) => ({ id, step: 1, medal: first!.medal, coins: first!.coins, items: first!.items ?? {} }));

test('o fim mais alto: oito medalhas, nível novo, ovo, apelidos compridos, o pedido de amizade, revanche pedida e a partida por guardar, com tudo à vista', async ({ browser }) => {
  const [duda, ana] = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const [page, other] = await Promise.all([duda.newPage(), ana.newPage()]);
    const guard = failOnConsoleErrors(page);
    let code = '';
    let over = false;
    await mockAccount(page, {
      signedIn: true,
      nickname: LONG,
      gameFriend: () => 'ASK',
      progress: () =>
        progressOfLevel9({
          nickname: LONG,
          achievements: true,
          friends: true,
          ...(over
            ? { coins: 465, level: 5, have: 230, games: [xpGame({ code, xp: 300, fullXp: 300, levelBefore: 4, levelAfter: 5, coins: 13, prize: prize(50, { ovo: 1 }), achievements: EIGHT })] }
            : { coins: 117, level: 4, games: [] }),
        }),
    });
    // O banco recusa a partida, nas três tentativas.
    await page.route('**/rest/v1/partidas**', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 500, json: { message: 'fora do ar' }, headers: { 'access-control-allow-origin': '*' } }) : route.fallback(),
    );
    // Só a partida jogada até o golpe final dá medalha, e uma dessas leva minutos: a desistência da Ana chega à mesa como se fosse o golpe.
    await page.routeWebSocket(/\/api\/rooms\/[A-Z0-9]+\/ws$/, (route) => {
      route.connectToServer().onMessage((message) => route.send(String(message).replace('"cause":"CONCEDE"', '"cause":"NORMAL"').replace('"reason":"FORFEIT"', '"reason":"HP"')));
    });

    code = await startOnline(page, other, LONG_GUEST);
    over = true;
    await concede(other);
    await endPanel(other).getByRole('button', { name: 'Revanche' }).click();

    const end = endPanel(page);
    await expect(end).toContainText(`${LONG} 1 × 0 ${LONG_GUEST}`);
    await expect(end).toContainText(`${LONG_GUEST} quer revanche`);
    await expect(end).toContainText('Você virou Escudeiro!');
    await expect(end).toContainText('Pelo nível: +50 guizos e um ovo');
    await expect(end).toContainText('Última gargalhada');
    await expect(end).toContainText('Não deu para guardar esta partida.');
    // A comemoração do nível novo passa sozinha, e só então a lista abre.
    await expect(end.locator('[data-xp-fim]:not([data-crescendo])')).toBeVisible();
    await expect(end.locator('[data-subida]')).toHaveCount(0);
    const more = end.getByRole('button', { name: 'e mais 7' });
    await expect(more).toBeEnabled();

    const list = page.getByRole('dialog', { name: '8 medalhas nesta partida' });
    const frame = { título: list.getByRole('heading'), voltar: list.getByRole('button', { name: 'Voltar' }) };
    const where = () => Promise.all(Object.values(frame).map((each) => each.boundingBox()));
    for (const [width, height] of [[360, 640], [390, 664], [390, 844], [1366, 650], [1366, 768]] as const) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expectNoHorizontalScroll(page);
      await expectWhollyInView(page, { ...endButtons(page), medalhas: end.locator('.cq-aviso'), amizade: askFriend(page) });

      // Só o meio da lista rola: o título e o Voltar não saem do lugar. O Esc fecha só ela.
      await more.click();
      await expect(list.getByRole('listitem')).toHaveCount(8);
      await expectWhollyInView(page, frame);
      const before = await where();
      const last = list.getByRole('listitem').last();
      // Rolada até o fim, a última linha pode ficar com meio pixel para fora.
      await expect(last).not.toBeInViewport({ ratio: 0.98 });
      await list.getByRole('list').press('End');
      await expect(last).toBeInViewport({ ratio: 0.98 });
      expect(await where()).toEqual(before);
      if (width === 360) await axe(page);
      await page.keyboard.press('Escape');
      await expect(list).toHaveCount(0);
      await expect(more).toBeFocused();
    }
    await axe(page);
    // O navegador registra a recusa de guardar; fora ela, nada.
    expect(guard.errors.filter((error) => !/Failed to load resource.* 500 /.test(error)), 'erros no console do navegador').toEqual([]);
  } finally {
    await Promise.all([duda.close(), ana.close()]);
  }
});

test('a vitória por W.O. não dá nada e diz por quê, e no celular pequeno a história da partida dá lugar aos botões', async ({ browser }) => {
  const [duda, ana] = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const [page, other] = await Promise.all([duda.newPage(), ana.newPage()]);
    const guard = failOnConsoleErrors(page);
    let code = '';
    let over = false;
    await mockAccount(page, {
      signedIn: true,
      nickname: LONG,
      gameFriend: () => 'ASK',
      progress: () =>
        progressOfLevel9({ nickname: LONG, coins: 117, achievements: true, friends: true, games: over ? [xpGame({ code, reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 })] : [] }),
    });
    code = await startOnline(page, other, LONG_GUEST);
    // Até a rodada 4: depois do primeiro golpe, há o que contar.
    await Promise.all([page, other].map((each) => playUntil(each, async (p) => (await roundNumber(p).catch(() => 0)) >= 4)));
    over = true;
    await concede(other);

    const end = endPanel(page);
    await expect(end).toContainText(`${LONG_GUEST} desistiu`);
    await expect(end).toContainText('Partida incompleta não vale XP, guizos nem conquista');
    await expect(end.getByRole('button', { name: 'Rever a partida' })).toBeVisible();
    const story = end.locator('[data-historia]');
    await expect(story).toBeVisible();
    for (const [width, height] of [[360, 640], [390, 664], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expect(story).toBeVisible({ visible: height > 640 });
      await expectWhollyInView(page, { ...endButtons(page), amizade: askFriend(page) });
    }
    await axe(page);
    guard.expectClean();
  } finally {
    await Promise.all([duda.close(), ana.close()]);
  }
});

test('subir de nível com os dois apelidos no limite e o pedido de amizade: a história da partida dá lugar aos botões', async ({ browser }) => {
  const [duda, ana] = await Promise.all([browser.newContext(), browser.newContext()]);
  try {
    const [page, other] = await Promise.all([duda.newPage(), ana.newPage()]);
    const guard = failOnConsoleErrors(page);
    let code = '';
    let over = false;
    await mockAccount(page, {
      signedIn: true,
      nickname: LONG,
      gameFriend: () => 'ASK',
      progress: () =>
        progressOfLevel9({
          nickname: LONG,
          achievements: true,
          friends: true,
          ...(over ? { coins: 180, level: 5, have: 230, games: [xpGame({ code, xp: 300, fullXp: 300, levelBefore: 4, levelAfter: 5, coins: 13, prize: prize(50, {}) })] } : { coins: 117, level: 4, games: [] }),
        }),
    });
    // A desistência chega à mesa sem a causa, e o painel não a trata como W.O. O motivo fica: sem ele, a história não bate com o replay, e não sai.
    await page.routeWebSocket(/\/api\/rooms\/[A-Z0-9]+\/ws$/, (route) => {
      route.connectToServer().onMessage((message) => route.send(String(message).replace('"cause":"CONCEDE"', '"cause":"NORMAL"')));
    });
    code = await startOnline(page, other, LONG_GUEST);
    await Promise.all([page, other].map((each) => playUntil(each, async (p) => (await roundNumber(p).catch(() => 0)) >= 4)));
    over = true;
    await concede(other);
    await endPanel(other).getByRole('button', { name: 'Revanche' }).click();

    const end = endPanel(page);
    await expect(end).toContainText(`${LONG_GUEST} quer revanche`);
    await expect(end).toContainText('Você virou Escudeiro!');
    await expect(end.locator('[data-xp-fim]:not([data-crescendo])')).toBeVisible();
    const story = end.locator('[data-historia]');
    for (const [width, height] of [[360, 640], [390, 664], [390, 844], [1366, 650], [1366, 768]] as const) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expectWhollyInView(page, { ...endButtons(page), amizade: askFriend(page) });
      // Sai só o que for preciso (`useEndFit.ts`): no PC mais alto, a história fica.
      if (height === 768) await expect(story).toBeVisible();
    }
    guard.expectClean();
  } finally {
    await Promise.all([duda.close(), ana.close()]);
  }
});

/**
 * Uma partida de treino vencida pela interface: a primeira jogada que a mesa oferece, e um J na rodada 3. O Bot cai na rodada 7. A semente foi
 * achada simulando o treino como o `playUntil` o joga; só atacando, quase nenhuma vence.
 */
async function winTraining(page: Page): Promise<void> {
  await page.goto('/treino?semente=e2e-xp-1710&nivel=facil&vida=300');
  const attack = actionBar(page).getByRole('button', { name: ATTACK_BUTTON });
  // À vista, e não liberado: a faixa "Sua vez" ainda o trava, então o `playUntil` para antes de poder atacar.
  await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) === 3 && (await attack.isVisible()));
  await expect(attack).toBeEnabled();
  // A carta da mão respira: sem `force`, o clique esperaria ela parar.
  await page.getByRole('list', { name: 'Sua mão' }).getByRole('button', { name: /^J, Bônus de ataque/ }).first().click({ force: true });
  await actionBar(page).getByRole('button', { name: /^Bônus de ataque/ }).click();
  await expect(page.locator('[data-campo="p1"]').getByRole('list', { name: 'Bônus de ataque' }).getByRole('img')).not.toHaveCount(0);
  await playUntil(page, () => endPanel(page).isVisible(), { timeoutMs: 80_000 });
}

test('vencer o Bot no treino dá XP e sobe de nível, com a comemoração, e a Revanche e as saídas seguem à vista no celular pequeno', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const wins: { id: string; level: string }[] = [];
  await mockAccount(page, {
    signedIn: true,
    training: (win) => {
      wins.push(win);
      return { xp: 10 };
    },
    // Faltavam 5 para o nível 9: a barra do 8 enche, vem a comemoração, e a do 9 começa.
    progress: () =>
      progressOfLevel9(
        wins.length === 0
          ? { xp: 2595, level: 8, have: 395, games: [] }
          : { xp: 2605, have: 5, games: [xpGame({ code: null, reason: 'TRAINING', pool: 'TRAINING', xp: 10, fullXp: 10, levelBefore: 8 })] },
      ),
  });
  await winTraining(page);
  const end = endPanel(page);
  await expect(end).toContainText('+10 XP');
  const party = end.locator('[data-subida]');
  await expect(party).toContainText('Nível 9!');
  await expect(party).toHaveCount(0);
  await expect(end.locator('[data-xp-fim]:not([data-crescendo]) .xp-nivel')).toContainText('Nível 9!');
  await expect(end).toContainText('5 de 400');
  expect(wins).toEqual([{ id: expect.stringMatching(/^[0-9a-z]+-[0-9a-z]+$/), level: 'facil' }]);

  await page.setViewportSize({ width: 360, height: 640 });
  await settled(page);
  await expectNoHorizontalScroll(page);
  await expectWhollyInView(page, {
    revanche: end.getByRole('button', { name: 'Revanche' }),
    rever: end.getByRole('button', { name: 'Rever a partida' }),
    início: end.getByRole('button', { name: 'Voltar ao início' }),
  });
  await axe(page);
  guard.expectClean();
});
