// As conquistas de ponta a ponta (progressão, E4), com o banco de mentira (`mockAccount`): `/conquistas`, da conta nova à completa, o painel da
// Jornada, o caminho entre as duas e a medalha da 7ª Carta do dia. O fim da partida com medalhas está no `nivel.spec.ts`.
import { expect, test, type Page } from '@playwright/test';
import { allPaid, bankAnswer, bankCatalog } from '../test/achievements-fixtures.ts';
import { progressOfLevel9 } from '../test/progress-fixtures.ts';
import { dailyCard, move, prize, walletOf } from '../test/wallet-fixtures.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;
const THEMES = ['green', 'pink'] as const;

const [A, B, C] = ['2026-11-02T15:31:00+00:00', '2026-12-04T15:31:00+00:00', '2026-12-20T15:31:00+00:00'] as const;
/** Um pouco de cada estado: por ganhar, andando, completa, com título, a que caiu depois de paga e uma das duas secretas. */
const HALFWAY = bankAnswer(
  {
    estreia: [A],
    'fregues-da-feira': [A, B],
    'riso-solto': [A, B, C],
    embalo: [A],
    'roda-grande': [A, B],
    'quatro-na-mesa': [A, B],
    'juizo-final': [B],
    'dois-raios': [C],
  },
  { embalo: 2, 'roda-grande': 9, 'mao-leve': 7 },
);

/** Quem está na conta, com as conquistas ligadas (ou desligadas, com `null`). `answer` pode mudar entre uma abertura e outra. */
async function bank(page: Page, answer: () => unknown[] | null): Promise<{ calls: string[] }> {
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  return mockAccount(page, {
    signedIn: true,
    progress: () => progressOfLevel9({ coins: 467, card: { open: false, turned: 9 }, achievements: answer() !== null }),
    wallet: () => walletOf({ card: dailyCard(9, false) }),
    achievements: answer,
  });
}

/** Abre o Início e põe o fundo pedido, que fica na conta. */
async function wear(page: Page, theme: (typeof THEMES)[number]): Promise<void> {
  await page.goto('/');
  await expect(page.locator('main.menu')).toHaveAttribute('data-tema', 'green');
  if (theme === 'pink') await page.getByRole('button', { name: 'Fundo verde' }).click();
  await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
}

/** Em cada tamanho: nada rola de lado, nenhuma medalha sem figura, e o axe limpo. */
async function expectFits(page: Page): Promise<void> {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await expectNoHorizontalScroll(page);
    await expect.poll(() => page.locator('.cq-medalha img').evaluateAll((all) => all.filter((one) => (one as HTMLImageElement).complete && (one as HTMLImageElement).naturalWidth === 0).length)).toBe(0);
    await axe(page);
  }
}

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
const score = (page: Page) => page.getByRole('region', { name: 'Placar' });
const panel = (page: Page) => page.getByRole('region', { name: 'Conquistas' });
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) });

for (const theme of THEMES) {
  test(`a tela, da conta nova à completa, cabe no celular e no PC e passa no axe (${theme})`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    let answer = bankAnswer();
    await bank(page, () => answer);
    await wear(page, theme);

    await page.goto('/conquistas');
    await expect(title(page, 'Conquistas')).toBeFocused();
    await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
    await expect(score(page)).toContainText('0 de 54 medalhas');
    await expect(page.getByText('???', { exact: true })).toHaveCount(2);
    await expectFits(page);

    answer = HALFWAY;
    await page.goto('/conquistas');
    await expect(score(page)).toContainText('13 de 54 medalhas');
    await expect(page.getByText('???', { exact: true })).toHaveCount(1);
    await expect(row(page, 'Embalo')).toContainText('2 de 5 agora');
    // A prata pede 10 pessoas e já foi paga: a barra é a do ouro.
    await expect(row(page, 'Roda grande')).toContainText('9 de 30');
    await expect(row(page, 'Riso solto')).toContainText('Título “Cem Risos”');
    await expectFits(page);

    answer = bankAnswer(allPaid());
    await page.goto('/conquistas');
    await expect(score(page)).toContainText('54 de 54 medalhas');
    await expect(page.getByText('???', { exact: true })).toHaveCount(0);
    await expectFits(page);
    guard.expectClean();
  });

  test(`o painel da Jornada cabe no celular e no PC e passa no axe (${theme})`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    let answer = bankAnswer();
    await bank(page, () => answer);
    await wear(page, theme);
    await page.goto('/jornada');
    await expect(panel(page)).toContainText('Nenhuma medalha ainda.');
    await expectFits(page);

    answer = HALFWAY;
    await page.goto('/jornada');
    await expect(panel(page).getByRole('listitem')).toHaveCount(3);
    await expect(panel(page)).toContainText('13 de 54');
    await expectFits(page);
    guard.expectClean();
  });
}

test('da Jornada, "Ver todas" abre a tela, e a volta é a Jornada', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await bank(page, () => HALFWAY);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/jornada');
  await panel(page).getByRole('link', { name: 'Ver todas' }).click();
  await expect(page).toHaveURL('/conquistas');
  await expect(title(page, 'Conquistas')).toBeFocused();
  await expect(score(page)).toContainText('13 de 54 medalhas');

  await page.getByRole('link', { name: 'Jornada' }).click();
  await expect(page).toHaveURL('/jornada');
  await expect(title(page, 'Jornada')).toBeFocused();
  await expect(panel(page)).toContainText('13 de 54');
  guard.expectClean();
});

test('desligadas no banco, a Jornada não fala delas, o endereço da tela leva à Jornada, e ninguém as pede', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const { calls } = await bank(page, () => null);
  await page.goto('/conquistas');
  await expect(page).toHaveURL('/jornada');
  await expect(page.getByRole('region', { name: 'Seu nível' })).toContainText('Nível 9');
  await expect(page.getByRole('region', { name: 'Carta do dia' }).getByRole('listitem')).toHaveCount(7);
  await expect(panel(page)).toHaveCount(0);
  expect(calls).toContain('/rest/v1/rpc/my_wallet');
  expect(calls).not.toContain('/rest/v1/rpc/my_achievements');
  guard.expectClean();
});

test('a espera guarda o lugar do painel: nada pula quando as conquistas chegam', async ({ page }) => {
  await bank(page, () => HALFWAY);
  let held: Promise<void> = Promise.resolve();
  await page.route('**/rpc/my_achievements', async (route) => {
    await held;
    await route.fallback();
  });
  const height = () => panel(page).evaluate((el) => Math.round(el.getBoundingClientRect().height));
  for (const [width, tall] of SIZES) {
    let arrive: () => void = () => undefined;
    held = new Promise((resolve) => (arrive = resolve));
    await page.setViewportSize({ width, height: tall });
    await page.goto('/jornada');
    await expect(panel(page)).toContainText('Buscando as suas conquistas…');
    await settled(page);
    const before = await height();
    arrive();
    await expect(panel(page).getByRole('listitem')).toHaveCount(3);
    await settled(page);
    expect(await height()).toBe(before);
  }
});

test('a 7ª Carta do dia dá a medalha: o recado, o saldo, o extrato e o painel dizem a mesma coisa, sem recarregar', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const { id, steps } = bankCatalog().find((each) => each.id === 'da-casa')!;
  const { medal, coins } = steps[0]!;
  let turned = false;
  const wallet = () =>
    turned
      ? walletOf({
          coins: 467 + 30 + coins,
          card: dailyCard(7, false),
          log: [move({ reason: 'ACHIEVEMENT', won: null, coins, achievement: { id, step: 1 } }), move({ reason: 'CARD', card: 7, won: null, coins: 30 }), ...walletOf().log],
        })
      : walletOf({ card: dailyCard(6, true) });
  await mockAccount(page, {
    signedIn: true,
    progress: () => progressOfLevel9({ coins: wallet().coins, card: { open: !turned, turned: turned ? 7 : 6 }, achievements: true }),
    wallet,
    turn: (card) => {
      turned = true;
      return { card: { number: card, ...prize(30) }, achievements: [{ id, step: 1, medal, coins, items: {} }], wallet: wallet() };
    },
    achievements: () => bankAnswer({ estreia: [A], ...(turned ? { [id]: [new Date().toISOString()] } : {}) }),
  });
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/jornada');
  await expect(panel(page)).toContainText('1 de 54');

  const daily = page.getByRole('region', { name: 'Carta do dia' });
  await daily.getByRole('button', { name: 'Virar a carta' }).click();
  await expect(daily.getByRole('status')).toContainText('+30 guizos');
  await expect(daily.getByRole('status')).toContainText('Da casa');
  await expect(daily.getByRole('status')).toBeFocused();
  await expect(page.locator('.gz-saldo')).toHaveText(`${467 + 30 + coins} guizos`);
  await expect(panel(page)).toContainText('2 de 54');
  await expect(panel(page).getByRole('listitem').first()).toContainText('Da casa');
  await page.getByText('Por onde andaram os guizos').click();
  await expect(page.getByText('Conquista: Da casa')).toBeVisible();
  await settled(page);
  await expectNoHorizontalScroll(page);
  await axe(page);
  guard.expectClean();
});
