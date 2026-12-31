// Os guizos e a Carta do dia de ponta a ponta (progressão, E3), com o banco de mentira (`mockAccount`): o ponto no Início, a Jornada nos três
// tamanhos e nos dois temas, e virar a carta. O fim da partida com guizos está no `nivel.spec.ts`.
import { expect, test, type Page } from '@playwright/test';
import { progressOfLevel9, xpGame } from '../test/progress-fixtures.ts';
import { dailyCard, FRAME, move, prize, walletOf } from '../test/wallet-fixtures.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;

/** O banco de mentira: 9 cartas viradas, a 10ª por virar. Devolve os números pedidos. */
async function bank(page: Page, bag: Record<string, number> = { ovo: 1 }): Promise<number[]> {
  const asked: number[] = [];
  const wallet = () =>
    asked.length === 0
      ? walletOf({ items: bag })
      : walletOf({ items: bag, coins: 472, card: dailyCard(10, false), log: [move({ reason: 'CARD', card: 10, won: null, coins: 5 }), ...walletOf().log] });
  await mockAccount(page, {
    signedIn: true,
    progress: () => {
      const { coins, card } = wallet();
      return progressOfLevel9({ coins, card: { open: card!.open, turned: card!.turned }, games: [xpGame({ coins: 13 })] });
    },
    wallet,
    turn: (card) => {
      asked.push(card);
      return { card: { number: card, ...prize(5) }, wallet: wallet() };
    },
  });
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  return asked;
}

const entry = (page: Page) => page.getByRole('link', { name: /^Jornada/ });
const card = (page: Page) => page.getByRole('region', { name: 'Carta do dia' });

test('o ponto no Início e a Jornada com guizos cabem no celular e no PC, nos dois temas, e passam no axe', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await bank(page, { ovo: 1, ...FRAME });
  await page.goto('/');
  for (const theme of ['green', 'pink']) {
    await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
    await expect(entry(page)).toHaveAccessibleName('Jornada A carta de hoje está pronta');
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expectNoHorizontalScroll(page);
      await expect(entry(page).locator('[data-ponto]')).toBeInViewport({ ratio: 1 });
    }
    await axe(page);

    await entry(page).click();
    await expect(card(page).getByRole('button', { name: 'Virar a carta' })).toBeVisible();
    await page.getByText('Por onde andaram os guizos').click();
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expectNoHorizontalScroll(page);
      await axe(page);
    }
    await page.getByRole('link', { name: 'Início' }).click();
    if (theme === 'green') await page.getByRole('button', { name: 'Fundo verde' }).click();
  }
  guard.expectClean();
});

test('virar a carta: ela gira, o saldo sobe, o ponto some, e recarregar não vira outra', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const asked = await bank(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/jornada');
  const balance = page.locator('.gz-saldo');
  await expect(balance).toHaveText('467 guizos');

  const third = card(page).getByRole('listitem').nth(2);
  await card(page).getByRole('button', { name: 'Virar a carta' }).click();
  // Ela gira de verdade: no caminho, o ângulo não é nem o do verso nem o da face.
  await expect
    .poll(() => third.locator('.cd-dentro').evaluate((el) => el.getAnimations().some((animation) => (animation as CSSTransition).transitionProperty === 'rotate')), { intervals: [20] })
    .toBe(true);
  await expect(card(page).getByRole('status')).toHaveText('+5 guizos. Volte amanhã para virar a próxima.');
  await expect(card(page).getByRole('status')).toBeFocused();
  await expect(balance).toHaveText('472 guizos');
  await expect(third).toContainText('virada hoje');
  await expect(card(page).getByRole('button')).toHaveCount(0);
  await settled(page);
  await axe(page);

  await page.getByRole('link', { name: 'Início' }).click();
  await expect(entry(page)).toHaveAccessibleName('Jornada Nível, guizos e Carta do dia');
  await expect(page.locator('[data-ponto]')).toHaveCount(0);

  await page.goto('/jornada');
  await expect(card(page).getByRole('status')).toHaveText('A de hoje você já virou. Volte amanhã para virar a próxima.');
  expect(asked).toEqual([10]);
  guard.expectClean();
});

for (const [name, open] of [
  ['com a carta por virar', true],
  ['com a de hoje já virada', false],
] as const) {
  test(`${name}, a espera guarda o lugar da Carta: nada pula quando a carteira chega`, async ({ page }) => {
    const turned = open ? 9 : 10;
    await mockAccount(page, {
      signedIn: true,
      progress: () => progressOfLevel9({ coins: 467, card: { open, turned } }),
      wallet: () => walletOf({ card: dailyCard(turned, open) }),
    });
    let held: Promise<void> = Promise.resolve();
    await page.route('**/rpc/my_wallet', async (route) => {
      await held;
      await route.fallback();
    });
    const level = page.getByRole('region', { name: 'Seu nível' });
    const box = () => level.evaluate((el) => ({ top: Math.round(el.getBoundingClientRect().top + scrollY), height: Math.round(el.getBoundingClientRect().height) }));
    for (const [width, height] of [SIZES[0], SIZES[2]]) {
      let arrive: () => void = () => undefined;
      held = new Promise((resolve) => (arrive = resolve));
      await page.setViewportSize({ width, height });
      await page.goto('/jornada');
      await expect(card(page)).toContainText('Buscando os seus guizos…');
      await settled(page);
      const before = await box();
      arrive();
      await expect(card(page).getByRole('listitem')).toHaveCount(7);
      await settled(page);
      expect(await box()).toEqual(before);
    }
  });
}
