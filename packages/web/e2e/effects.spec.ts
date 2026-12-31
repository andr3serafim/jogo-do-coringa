// Os cinco efeitos na mesa de verdade (spec 2026-12-31-efeitos-rpg), no PC e no celular. As marcas, o gelo e as cartas que a Morte baixou vêm de
// `fixtures/efeitos.json`: uma partida do simulador (semente `efeitos-633`, robôs que lançam tudo o que podem) em que, no passo 117, um lado tem os
// cinco ativos, com as duas fileiras no gelo, e o outro, dois. O lançamento é no treino, que o build do E2E abre com os efeitos (`?efeitos`).
import { expect, test, type Page } from '@playwright/test';
import { fixtureGames } from './fixtures.ts';
import { actionBar, axe, expectNoHorizontalScroll, failOnConsoleErrors, openAt, playUntil, roundNumber } from './helpers.ts';
import { EFFECTS_E2E } from './seeds.ts';

const SCREENS = [
  { width: 1440, height: 900 },
  { width: 1366, height: 657 },
  { width: 390, height: 844 },
];

const openEffects = (page: Page, seat: 'p1' | 'p2') =>
  openAt(page, 35, 117, { id: 'efeitos', fixture: JSON.stringify(fixtureGames('efeitos').map((game) => ({ ...game, seat }))) });

for (const viewport of SCREENS) {
  for (const seat of ['p1', 'p2'] as const) {
    test(`as marcas e o gelo em ${viewport.width} × ${viewport.height}, os cinco no campo ${seat === 'p2' ? 'de quem joga' : 'do oponente'}`, async ({ page }, info) => {
      const guard = failOnConsoleErrors(page);
      await page.setViewportSize(viewport);
      await openEffects(page, seat);
      const full = page.locator('.campo').filter({ has: page.locator('[data-placa-estado="silencio"]') });
      await expect(full.locator('[data-efeito]')).toHaveCount(5);
      await expect(full.locator('[data-gelo-fileira]')).toHaveCount(2);
      await expect(page.locator('.campo').locator('[data-efeito]')).toHaveCount(7);
      await page.screenshot({ path: info.outputPath('mesa.png') });

      // As marcas não se cobrem, e nenhuma sai do campo pelos lados.
      const boxes = await full.locator('[data-placa-estado] [data-marca]').evaluateAll((marks) => marks.map((mark) => mark.getBoundingClientRect().toJSON() as DOMRect));
      const field = (await full.boundingBox())!;
      for (const [i, a] of boxes.entries()) {
        expect(a.left, 'a marca começa dentro do campo').toBeGreaterThanOrEqual(field.x);
        expect(a.right, 'a marca acaba dentro do campo').toBeLessThanOrEqual(field.x + field.width);
        for (const b of boxes.slice(i + 1)) {
          const apart = a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;
          expect(apart, 'as marcas não se cobrem').toBe(true);
        }
      }
      // A carta que caiu: o valor de agora no nome, e o selo dentro da carta.
      const fallen = full.locator('[data-card-id]').filter({ has: page.locator('[data-caiu]') });
      expect(await fallen.count()).toBeGreaterThan(5);
      await expect(fallen.first()).toHaveAttribute('aria-label', /, vale \d+/);
      await expectNoHorizontalScroll(page);
      await axe(page);
      guard.expectClean();
    });
  }
}

test.describe('no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('lançar o Veneno: o Ás oferece, a marca aparece no campo dele, e a dica diz o que faz', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    await page.goto(`/treino?semente=${EFFECTS_E2E.seed}&nivel=medio&efeitos`);
    const bar = actionBar(page);
    const ace = page.locator(`[data-mao] [data-card-id="${EFFECTS_E2E.ace}"]`);
    await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) === EFFECTS_E2E.round && (await bar.getByRole('button', { name: /^Atacar/ }).isEnabled().catch(() => false)), {
      timeoutMs: 100_000,
    });
    await ace.tap({ force: true });
    await bar.getByRole('button', { name: 'Veneno' }).tap();
    const mark = page.getByRole('button', { name: /^Veneno 3: Ele perde 50 de vida/ });
    await expect(mark).toBeVisible();
    await expect(page.locator(`[data-mao] [data-card-id="${EFFECTS_E2E.jack}"]`)).toHaveCount(0);
    await mark.tap();
    await expect(page.locator('[data-dica-marca]')).toContainText('Faltam 3 rodadas de Ataque.');
    await expectNoHorizontalScroll(page);
    guard.expectClean();
  });
});

test('sem `?efeitos`, o treino é o de hoje', async ({ page }) => {
  await page.goto(`/treino?semente=${EFFECTS_E2E.seed}&nivel=medio`);
  const attack = actionBar(page).getByRole('button', { name: /^Atacar/ });
  await playUntil(page, async () => attack.isEnabled({ timeout: 500 }).catch(() => false), { timeoutMs: 100_000 });
  await expect(page.locator('[data-efeito]')).toHaveCount(0);
});
