import { expect, test, type Page } from '@playwright/test';
import { fixtureGames } from './fixtures.ts';
import { axe, expectNoHorizontalScroll, expectWhollyInView, failOnConsoleErrors } from './helpers.ts';

async function beforeFusion(page: Page, seat: 'p1' | 'p2'): Promise<void> {
  const games = fixtureGames('mausoleu').map((game) => ({ ...game, seat }));
  await page.addInitScript((records) => localStorage.setItem('coringa:partidas', JSON.stringify(records)), games);
  await page.goto('/partidas/mausoleu');
  await page.getByRole('combobox', { name: 'Rodada' }).selectOption('5');
  const next = page.getByRole('button', { name: 'Próximo passo' });
  for (let i = 0; i < 20; i += 1) {
    const text = await page.getByText(/^Passo \d+ de \d+$/).textContent();
    const step = Number(text?.match(/^Passo (\d+)/)?.[1]);
    if (step === 17) return;
    expect(step).toBeLessThan(17);
    await next.click();
  }
  throw new Error('O replay não chegou ao passo anterior à fusão');
}

const FUSION_FRAMES = [
  { file: 'orbita', label: 'Os três Ases na órbita', elapsed: 1_320 },
  { file: 'clarao', label: 'Pico do clarão', elapsed: 2_283 },
  { file: 'lapide', label: 'Lápide iluminada sob o feixe', elapsed: 2_940 },
] as const;

async function freezeFusionFrame(page: Page, elapsed: number): Promise<void> {
  const fusion = page.locator('[data-fusao-mausoleu="FUSION"]');
  await fusion.evaluate((layer, elapsed) => {
    // O relógio controla a batida do React. As animações CSS e WAAPI seguem o relógio nativo do navegador.
    const stone = layer.closest('[data-palco]')?.querySelector('.mausoleu-pedra');
    const motions = [...layer.getAnimations({ subtree: true }), ...(stone?.getAnimations() ?? [])];
    for (const animation of motions) {
      animation.pause();
      animation.currentTime = elapsed;
    }
  }, elapsed);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  for (const seat of ['p1', 'p2'] as const) {
    test(`Mausoléu no replay ${viewport.width}px, perspectiva ${seat}`, async ({ page }, info) => {
      const guard = failOnConsoleErrors(page);
      await page.setViewportSize(viewport);
      await beforeFusion(page, seat);
      // Nos dois tamanhos, mede e registra as fases da própria mão. O outro lado conserva a prova de perspectiva e o estado final.
      const captures = seat === 'p2';
      if (captures) {
        await page.clock.install();
        await page.clock.pauseAt(await page.evaluate(() => Date.now() + 250));
      }
      await page.getByRole('button', { name: 'Próximo passo' }).click();
      const fusion = page.locator('[data-fusao-mausoleu="FUSION"]');
      await expect(fusion).toBeVisible();
      await expect(fusion).toHaveAttribute('data-origem', seat === 'p2' ? 'mao-propria' : 'mao-oponente');
      await expect(fusion.locator('[data-mausoleu-as]')).toHaveCount(3);
      const grave = page.locator('[data-cemiterio]');
      if (captures) {
        let previous = 0;
        for (const frame of FUSION_FRAMES) {
          await page.clock.runFor(frame.elapsed - previous);
          previous = frame.elapsed;
          await expect(grave).toHaveAttribute('data-mausoleu-cena', 'charging');
          await expect(grave).not.toHaveAttribute('data-mausoleu');
          await freezeFusionFrame(page, frame.elapsed);
          if (frame.file === 'orbita') {
            const faces = await fusion.locator('[data-mausoleu-as]').evaluateAll((aces) => aces.map((ace) => getComputedStyle(ace).opacity));
            expect(faces).toEqual(['1', '1', '1']);
          } else if (frame.file === 'clarao') {
            expect(await fusion.locator('.mausoleu-clarao').evaluate((flash) => Number(getComputedStyle(flash).opacity))).toBeGreaterThan(0.95);
          } else {
            await expect(grave.locator('.mausoleu-pedra')).toHaveCSS('filter', /brightness\(1\.[34]\d*\).*drop-shadow/);
            expect(await fusion.locator('.mausoleu-feixe').evaluate((beam) => Number(getComputedStyle(beam).opacity))).toBeGreaterThan(0.85);
          }
          const image = await page.screenshot({ path: info.outputPath(`mausoleu-${viewport.width}-${seat}-${frame.file}.png`), animations: 'allow' });
          await info.attach(frame.label, { body: image, contentType: 'image/png' });
        }
        await page.clock.runFor(4_060 - previous + 1_000);
        await page.clock.resume();
      }
      await expect(grave).toHaveAttribute('data-mausoleu', '', { timeout: 20_000 });
      await expect(fusion).toHaveCount(0, { timeout: 20_000 });
      await expect(page.getByRole('button', { name: /^Mausoléu permanente:/ })).toBeVisible();
      await expectWhollyInView(page, { marca: page.getByRole('button', { name: /^Mausoléu permanente:/ }) });
      await expect(grave.locator('[data-arte-mausoleu]')).toHaveText('✦');
      await expectNoHorizontalScroll(page);
      await axe(page);
      const image = await page.screenshot({ path: info.outputPath(`mausoleu-${viewport.width}-${seat}.png`) });
      await info.attach('Mausoléu e ícone em campo', { body: image, contentType: 'image/png' });
      guard.expectClean();
    });
  }
}

test('Mausoléu com movimento reduzido revela diretamente a fachada no replay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const guard = failOnConsoleErrors(page);
  await beforeFusion(page, 'p2');
  await page.getByRole('button', { name: 'Próximo passo' }).click();
  await expect(page.locator('[data-cemiterio]')).toHaveAttribute('data-mausoleu', '');
  await expect(page.locator('[data-fusao-mausoleu]')).toHaveCount(0);
  guard.expectClean();
});
