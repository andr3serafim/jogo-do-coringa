// A Compra extra (regras 20) numa partida de treino de verdade, no build de produção: sem a iniciativa, você rouba com o Ás a numérica que fecha a
// trinca, e a mesa mostra tudo, das cartas brilhando à carta comprada no lugar dela. As cenas montadas dos testes da mesa não provam o caminho
// inteiro (a configuração do treino, o bot, a barra, o chunk das cenas). As sementes e as cartas estão em `seeds.ts`.
//
// A trinca que se forma no Equipar não vale a compra (o autor, 2026-12-22): isso fica nos testes do motor.
import { expect, test, type Page } from '@playwright/test';
import { actionBar, ATTACK_BUTTON, expectNoHorizontalScroll, expectWhollyInView, failOnConsoleErrors, playUntil, roundNumber } from './helpers.ts';
import { EXTRA_DRAW_E2E } from './seeds.ts';

const card = (page: Page, id: string) => page.locator(`[data-card-id="${id}"]`);
const extraDraw = (page: Page) => actionBar(page).getByRole('button', { name: /^Compra extra/ });

/** A partir daqui, a própria página anota, a cada quadro, o que já apareceu: o brilho e os fios duram pouco, e uma consulta de fora os perderia. */
async function watchTrio(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { vistos: string[] }).vistos = seen;
    const look = () => {
      const now = {
        brilho: document.querySelectorAll('[data-fx-overlay="trio"]').length === 3,
        fios: document.querySelector('[data-fio-unido]') !== null,
        aviso: document.querySelector('[data-ganho-compra]') !== null,
        botao: document.querySelector('[data-especial="extra-draw"]') !== null,
      };
      for (const [name, there] of Object.entries(now)) if (there && !seen.includes(name)) seen.push(name);
      requestAnimationFrame(look);
    };
    look();
  });
  return () => page.evaluate(() => (window as unknown as { vistos: string[] }).vistos);
}

/** Joga até a sua vez na rodada da trinca e rouba com o Ás: a trinca brilha, os fios saem, o aviso abre e só então o botão libera. */
async function stealForTrio(page: Page, game: (typeof EXTRA_DRAW_E2E)[keyof typeof EXTRA_DRAW_E2E]): Promise<void> {
  await page.goto(`/treino?semente=${game.seed}&nivel=medio`);
  const attack = actionBar(page).getByRole('button', { name: ATTACK_BUTTON });
  // À vista, e não liberado: a faixa "Sua vez" ainda o trava, então o `playUntil` para antes de poder atacar.
  await playUntil(page, async (p) => (await roundNumber(p).catch(() => 0)) === game.round && (await attack.isVisible()));
  await expect(attack).toBeEnabled();
  await expect(extraDraw(page)).toHaveCount(0);
  // As cartas da mão respiram: `force` pula só a espera pela caixa parada.
  await card(page, game.ace).click({ force: true });
  await actionBar(page).getByRole('button', { name: 'Capturar para o seu Ataque' }).click();
  const seen = await watchTrio(page);
  await card(page, game.target).click();
  for (const id of game.trio) await expect(page.locator(`[data-fileira="p1:ATK"] [data-card-id="${id}"]`)).toHaveCount(1);
  await expect(extraDraw(page)).toBeEnabled();
  expect(await seen(), 'o que a mesa mostrou, na ordem').toEqual(['brilho', 'fios', 'aviso', 'botao']);
  await expectNoHorizontalScroll(page);
  await expectWhollyInView(page, { 'Compra extra': extraDraw(page) });
}

test('no PC, a trinca do Roubo vale uma numérica, que entra na fileira escolhida', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const game = EXTRA_DRAW_E2E.numeric;
  await stealForTrio(page, game);
  await extraDraw(page).click();
  const dialog = page.getByRole('dialog', { name: 'Compra extra' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /^Defesa/ }).click();
  await expect(page.locator(`[data-fileira="p1:DEF"] [data-card-id="${game.drawn}"]`)).toBeVisible();
  // Ativou, usou: o botão some, e o ataque do turno segue disponível.
  await expect(actionBar(page).getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
  await expect(extraDraw(page)).toHaveCount(0);
  guard.expectClean();
});

test.describe('no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a trinca do Roubo vale uma Q, que vai sozinha aos Bônus de defesa', async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    const game = EXTRA_DRAW_E2E.special;
    await stealForTrio(page, game);
    await extraDraw(page).tap();
    await expect(page.getByRole('region', { name: 'Seu campo' }).getByRole('list', { name: 'Bônus de defesa' }).locator(`[data-card-id="${game.drawn}"]`)).toBeVisible();
    await expect(actionBar(page).getByRole('button', { name: ATTACK_BUTTON })).toBeEnabled();
    await expect(extraDraw(page)).toHaveCount(0);
    guard.expectClean();
  });
});
