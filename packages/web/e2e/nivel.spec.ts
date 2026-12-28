// O nível e o XP de ponta a ponta (progressão, §3.6), com o banco de mentira (`mockAccount`): o Início e a Jornada nos três tamanhos, o aviso de
// quem saiu e o XP no fim de uma partida online e de um treino de verdade.
import { expect, test, type Page } from '@playwright/test';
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

    await page.goto('/jogar');
    await page.getByRole('button', { name: 'Criar sala' }).click();
    await expect(page).toHaveURL(/\/s\/[A-Z0-9]{6}$/);
    code = page.url().slice(-6);
    await other.goto(`/s/${code}`);
    await other.getByLabel('Seu apelido').fill('Ana');
    await other.getByRole('button', { name: 'Entrar' }).click();
    for (const each of [page, other]) await each.getByRole('button', { name: 'Estou pronto' }).click();
    for (const each of [page, other]) await expect(table(each)).toBeVisible();

    // Quem está na conta vê quanto custa sair.
    const menu = await openMenu(page);
    await menu.getByRole('button', { name: 'Desistir', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'Desistir da partida?' });
    await expect(confirm).toContainText('Você perde a partida por W.O. e 50 de XP.');
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 360, height: 640 });
    over = true;
    await openMenu(other);
    await other.getByRole('button', { name: 'Desistir', exact: true }).click();
    await other.getByRole('dialog', { name: 'Desistir da partida?' }).getByRole('button', { name: 'Confirmar', exact: true }).click();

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
