// E2E do Esc com o balão aberto dentro do menu (spec 2026-12-02-botao-barrado-balao-design.md §6.2): o jsdom não simula o `cancel`
// nativo do `<dialog>`, que é quem poderia fechar o menu junto com o balão.
import { expect, test } from '@playwright/test';
import { failOnConsoleErrors, openMenu, table } from './helpers.ts';

test('no menu, o primeiro Esc fecha só o balão da chave travada; o segundo fecha o menu', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  // O movimento reduzido do sistema trava a chave "Reduzir animações".
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/treino?semente=e2e2631-1&nivel=medio');
  await expect(table(page)).toBeVisible();
  const menu = await openMenu(page);
  await expect(menu.getByRole('switch', { name: 'Reduzir animações' })).toBeDisabled();

  const balloon = menu.locator('[data-tipo="balao"]');
  // `force`: o Playwright trata o rótulo de um controle desligado como desligado; o toque de uma pessoa chega nele.
  await menu.locator('label[data-barrado]').filter({ hasText: 'Reduzir animações' }).click({ force: true });
  await expect(balloon).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(balloon).toHaveCount(0);
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  guard.expectClean();
});
