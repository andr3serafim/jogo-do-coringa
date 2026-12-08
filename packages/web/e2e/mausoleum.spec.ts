import { expect, test, type Page } from '@playwright/test';
import { fixtureGames } from './fixtures.ts';
import { axe, expectNoHorizontalScroll, expectWhollyInView, failOnConsoleErrors } from './helpers.ts';

async function atStep(page: Page, seat: 'p1' | 'p2', round: string, target: number): Promise<void> {
  const games = fixtureGames('mausoleu').map((game) => ({ ...game, seat }));
  await page.addInitScript((records) => localStorage.setItem('coringa:partidas', JSON.stringify(records)), games);
  await page.goto('/partidas/mausoleu');
  await page.getByRole('combobox', { name: 'Rodada' }).selectOption(round);
  const next = page.getByRole('button', { name: 'Próximo passo' });
  for (let i = 0; i < 20; i += 1) {
    const text = await page.getByText(/^Passo \d+ de \d+$/).textContent();
    const step = Number(text?.match(/^Passo (\d+)/)?.[1]);
    if (step === target) return;
    expect(step).toBeLessThan(target);
    await next.click();
  }
  throw new Error(`O replay não chegou ao passo ${target}`);
}

const beforeFusion = (page: Page, seat: 'p1' | 'p2') => atStep(page, seat, '5', 17);

// A evolução (resposta de 2026-12-07): para o dono, a lápide vira forma branca e alterna com a do Mausoléu; para o outro, a carta
// fundida pousa na figura do campo do dono.
const FUSION_FRAMES = {
  p2: [
    { file: 'orbita', label: 'Os três Ases na órbita', elapsed: 1_320 },
    { file: 'clarao', label: 'Pico do clarão', elapsed: 2_283 },
    { file: 'lapide-branca', label: 'A lápide vira forma branca', elapsed: 2_760 },
    { file: 'forma-mausoleu', label: 'A forma branca do Mausoléu na troca', elapsed: 2_940 },
    { file: 'revelacao', label: 'O branco esmaece e deixa as cores', elapsed: 3_500 },
  ],
  p1: [
    { file: 'orbita', label: 'Os três Ases na órbita, de costas', elapsed: 1_320 },
    { file: 'pouso-campo', label: 'A carta fundida pousa no campo do dono', elapsed: 2_400 },
  ],
} as const;

async function freezeFusionFrame(page: Page, elapsed: number): Promise<void> {
  const fusion = page.locator('[data-fusao-mausoleu="FUSION"]');
  await fusion.evaluate((layer, elapsed) => {
    // O relógio controla a batida do React. As animações CSS e WAAPI seguem o relógio nativo do navegador.
    const grave = layer.closest('[data-palco]')?.querySelector('[data-cemiterio]');
    // Só as animações da cena: as da mesa (a carta do topo, os voos) seguem o relógio e terminam sozinhas.
    const own = (grave?.getAnimations({ subtree: true }) ?? []).filter((animation) => 'animationName' in animation && String(animation.animationName).startsWith('mausoleu'));
    const motions = [...layer.getAnimations({ subtree: true }), ...own];
    for (const animation of motions) {
      animation.pause();
      // O branco da revelação começa com a pose `emerging`, aos 3.220 ms; o resto conta do começo da batida.
      const name = 'animationName' in animation ? String(animation.animationName) : '';
      animation.currentTime = name.startsWith('mausoleu-branco') ? elapsed - 3_220 : elapsed;
    }
  }, elapsed);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  for (const seat of ['p1', 'p2'] as const) {
    test(`Mausoléu no replay ${viewport.width}px, perspectiva ${seat}`, async ({ page }, info) => {
      const guard = failOnConsoleErrors(page);
      await page.setViewportSize(viewport);
      await beforeFusion(page, seat);
      const grave = page.locator('[data-cemiterio]');
      const beforeX = (await grave.boundingBox())!.x;
      // Nos dois tamanhos, registra as fases da cena dos dois lados: a evolução de quem funde e o pouso no campo para o outro.
      const owner = seat === 'p2';
      {
        await page.clock.install();
        await page.clock.pauseAt(await page.evaluate(() => Date.now() + 250));
      }
      await page.getByRole('button', { name: 'Próximo passo' }).click();
      const fusion = page.locator('[data-fusao-mausoleu="FUSION"]');
      await expect(fusion).toBeVisible();
      await expect(fusion).toHaveAttribute('data-origem', seat === 'p2' ? 'mao-propria' : 'mao-oponente');
      await expect(fusion.locator('[data-mausoleu-as]')).toHaveCount(3);
      await expect(fusion).toHaveAttribute('data-alvo', owner ? 'pilha' : 'campo');
      {
        let previous = 0;
        const opacity = (selector: string) => page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));
        for (const frame of FUSION_FRAMES[seat]) {
          await page.clock.runFor(frame.elapsed - previous);
          previous = frame.elapsed;
          await expect(grave).not.toHaveAttribute('data-mausoleu-cena', owner ? /perde/ : /./);
          await freezeFusionFrame(page, frame.elapsed);
          if (frame.file === 'orbita') {
            const faces = await fusion.locator('[data-mausoleu-as]').evaluateAll((aces) => aces.map((ace) => getComputedStyle(ace).opacity));
            expect(faces).toEqual(['1', '1', '1']);
          } else if (frame.file === 'clarao') {
            expect(await opacity('.mausoleu-clarao')).toBeGreaterThan(0.95);
          } else if (frame.file === 'lapide-branca') {
            await expect(grave).toHaveAttribute('data-mausoleu-cena', 'charging');
            expect(await opacity('.mausoleu-silhueta-lapide')).toBeGreaterThan(0.95);
            expect(await opacity('.mausoleu-pedra')).toBeLessThan(0.05);
          } else if (frame.file === 'forma-mausoleu') {
            expect(await opacity('[data-silhueta-mausoleu]')).toBeGreaterThan(0.95);
            expect(await opacity('.mausoleu-silhueta-lapide')).toBeLessThan(0.05);
          } else if (frame.file === 'revelacao') {
            await expect(grave).toHaveAttribute('data-mausoleu', '');
            const white = await opacity('[data-silhueta-mausoleu]');
            expect(white).toBeGreaterThan(0.05);
            expect(white).toBeLessThan(0.95);
          } else {
            await expect(grave).not.toHaveAttribute('data-mausoleu');
            expect(await opacity('.mausoleu-fundido')).toBeGreaterThan(0.5);
            await expect(fusion.locator('.mausoleu-feixe')).toBeHidden();
          }
          const image = await page.screenshot({ path: info.outputPath(`mausoleu-${viewport.width}-${seat}-${frame.file}.png`), animations: 'allow' });
          await info.attach(frame.label, { body: image, contentType: 'image/png' });
        }
        await page.clock.runFor(4_060 - previous + 1_000);
        await page.clock.resume();
      }
      await expect(fusion).toHaveCount(0, { timeout: 20_000 });
      await expect(page.getByRole('button', { name: /^Mausoléu permanente:/ })).toBeVisible();
      if (!owner) {
        // Quem não é dono segue com o Cemitério; o Mausoléu do oponente é a figura no campo dele.
        await expect(grave).not.toHaveAttribute('data-mausoleu');
        await expect(page.locator('[data-campo="p2"] [data-placa-estado="mausoleu"]')).toBeVisible();
        await expect(grave.getByRole('button', { name: /^Cemitério/ })).not.toHaveAttribute('aria-disabled');
        const image = await page.screenshot({ path: info.outputPath(`mausoleu-${viewport.width}-${seat}.png`) });
        await info.attach('Cemitério e o Mausoléu do oponente em campo', { body: image, contentType: 'image/png' });
        await axe(page);
        guard.expectClean();
        return;
      }
      await expect(grave).toHaveAttribute('data-mausoleu', '');
      await expect(page.getByRole('button', { name: /^Mausoléu permanente:/ })).toBeVisible();
      await expectWhollyInView(page, { marca: page.getByRole('button', { name: /^Mausoléu permanente:/ }) });
      await expect(grave.locator('[data-arte-mausoleu] .mausoleu-medalhao svg')).toHaveCount(1);
      await expect(page.locator('[data-palco]')).not.toHaveAttribute('data-ocupado');
      const layout = await grave.evaluate((el) => {
        const band = el.closest('section')!;
        const strip = band.getBoundingClientRect();
        const deck = band.querySelector('[data-monte]')!.getBoundingClientRect();
        const art = el.querySelector('[data-arte-mausoleu]')!.getBoundingClientRect();
        const top = el.querySelector('[data-card-id]')!.getBoundingClientRect();
        return { strip: strip.toJSON(), deck: deck.toJSON(), art: art.toJSON(), top: top.toJSON(), graveX: el.getBoundingClientRect().x };
      });
      expect(Math.abs(layout.graveX - beforeX)).toBeLessThanOrEqual(1);
      expect(layout.art.left - layout.deck.right).toBeGreaterThan(0);
      const upper = layout.art.top - layout.strip.top;
      const lower = layout.strip.bottom - layout.art.bottom;
      expect(Math.min(upper, lower)).toBeGreaterThanOrEqual(3);
      expect(Math.abs(upper - lower)).toBeLessThanOrEqual(1);
      expect(Math.abs((layout.top.top - layout.art.top) - (layout.art.bottom - layout.top.bottom))).toBeLessThanOrEqual(1);
      await info.attach('Posição da faixa, fachada e carta', { body: JSON.stringify(layout), contentType: 'application/json' });
      await expect(grave.locator('[data-numero]')).toHaveCount(0);
      await expect(page.getByText(/^Bloqueado até o fim da rodada/)).toHaveCount(0);
      await expectNoHorizontalScroll(page);
      await axe(page);
      const image = await page.screenshot({ path: info.outputPath(`mausoleu-${viewport.width}-${seat}.png`) });
      await info.attach('Mausoléu e ícone em campo', { body: image, contentType: 'image/png' });
      // A coleta da fusão não inicia a trava: a pilha segue em cor, sem selo, e abre para consultar.
      await expect(grave.locator('[data-selo-barrado]')).toHaveCount(0);
      await expect(grave.getByRole('button', { name: /^Mausoléu \d+/ })).not.toHaveAttribute('aria-disabled');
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

// A trava é de quem coletou (resposta de 2026-12-07): no passo 90, p1 recolheu uma numérica e fica travado até o fim da rodada 23; p2,
// dono do Mausoléu, segue livre. O passo 91 já é o Ataque (no 90 a escolha da ordem anima a espera sem fim).
// Dois casos bastam (o teto do E2E na CI é apertado): o travado no celular e o dono livre no PC.
for (const { viewport, seat } of [{ viewport: { width: 390, height: 844 }, seat: 'p1' as const }, { viewport: { width: 1440, height: 900 }, seat: 'p2' as const }]) {
  {
    test(`Pilha travada só para quem coletou ${viewport.width}px, perspectiva ${seat}`, async ({ page }, info) => {
      const guard = failOnConsoleErrors(page);
      await page.setViewportSize(viewport);
      await atStep(page, seat, '21', 91);
      await expect(page.locator('[data-palco]')).not.toHaveAttribute('data-ocupado', { timeout: 20_000 });
      const grave = page.locator('[data-cemiterio]');
      if (seat === 'p1') {
        await expect(grave).toHaveAttribute('data-coleta-bloqueada', '');
        await expect(grave).not.toHaveAttribute('data-mausoleu');
        await expect(grave).toHaveCSS('filter', /grayscale\(1\)/);
        // O selo inteiro à vista, dentro da faixa do centro e da tela (o Ataque Absoluto armado anima sem fim nesta mesa, então sem a espera geral).
        const seal = await grave.locator('[data-selo-barrado]').evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const band = el.closest('section')!.getBoundingClientRect();
          return { inBand: rect.top >= band.top && rect.bottom <= band.bottom && rect.left >= band.left && rect.right <= band.right, inView: rect.top >= 0 && rect.right <= innerWidth };
        });
        expect(seal).toEqual({ inBand: true, inView: true });
        const pile = grave.getByRole('button', { name: /^Cemitério.*coleta bloqueada até o fim da rodada 23/ });
        await expect(pile).toHaveAttribute('aria-disabled', 'true');
        const top = (await grave.locator('[data-card-id]').boundingBox())!;
        await page.mouse.click(top.x + top.width / 2, top.y + top.height / 2);
        await expect(page.locator('[data-tipo="balao"]')).toContainText('até o fim da rodada 23');
        await expect(page.getByRole('dialog')).toHaveCount(0);
      } else {
        await expect(grave).toHaveAttribute('data-mausoleu', '');
        await expect(grave).not.toHaveAttribute('data-coleta-bloqueada');
        await expect(grave.locator('[data-selo-barrado]')).toHaveCount(0);
        await grave.getByRole('button', { name: /^Mausoléu/ }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape');
      }
      const image = await page.screenshot({ path: info.outputPath(`pilha-travada-${viewport.width}-${seat}.png`) });
      await info.attach('Pilha com e sem trava', { body: image, contentType: 'image/png' });
      guard.expectClean();
    });
  }
}
