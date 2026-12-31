// O balão da jogada no celular (pedido do autor, 2026-12-31), com o toque de verdade do Chromium: segurar o botão abre a explicação e soltar não
// lança nada; o toque curto segue lançando. O `skill-tip.test.tsx` cobre os casos; aqui, o que só o navegador decide (o clique que vem depois do
// toque longo, a seleção de texto, o cartão dentro da tela).
import { expect, test } from '@playwright/test';
import { actionBar, ATTACK_BUTTON, failOnConsoleErrors, playUntil, roundNumber } from './helpers.ts';
import { EXTRA_DRAW_E2E } from './seeds.ts';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('segurar o botão explica a jogada sem lançar; o toque curto lança', async ({ page, context }) => {
  const guard = failOnConsoleErrors(page);
  const game = EXTRA_DRAW_E2E.steal;
  await page.goto(`/treino?semente=${game.seed}&nivel=medio`);
  const attack = actionBar(page).getByRole('button', { name: ATTACK_BUTTON });
  await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) === game.round && (await attack.isVisible()), { timeoutMs: 100_000 });
  await expect(attack).toBeEnabled();
  await page.locator(`[data-card-id="${game.ace}"]`).tap({ force: true });
  const steal = actionBar(page).getByRole('button', { name: 'Roubar para o seu Ataque' });
  await expect(steal).toBeEnabled();

  const box = (await steal.boundingBox())!;
  const touch = await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  const tip = page.locator('[data-dica-marca]');
  await expect(tip).toContainText('Leva uma numérica do oponente para o seu Ataque.');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(tip).toBeVisible();
  await expect(tip.locator('[data-ajuda-carta="A"]')).toHaveCount(1);
  await expect(tip).toBeInViewport({ ratio: 1 });
  // Nada foi lançado: as jogadas do Ás seguem na barra, sem alvo aceso e sem texto selecionado.
  await expect(steal).toBeVisible();
  await expect(page.locator('[data-alvo="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('');

  await steal.tap();
  await expect(tip).toHaveCount(0);
  await expect(page.locator('[data-alvo="true"]').first()).toBeVisible();
  guard.expectClean();
});
