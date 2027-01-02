// E2E da tela cheia (spec 2027-01-01-tela-cheia), no PC e no celular, com a tela cheia de verdade do navegador: a pergunta vem antes de tudo o que
// começa a partida, a tela cheia segue até a mesa, e o ícone do trilho cabe ao lado do que já morava ali. Os caminhos um a um são do
// `test/ui/fullscreen.test.tsx`.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { axe, band, equipPanel, failOnConsoleErrors, openMenu, settled, table } from './helpers.ts';

/** O navegador de quem joga: sem nenhuma das marcas do `playwright.config.ts`, menos a da abertura do jogo no Início, que aqui nem aparece. */
const FRESH = { cookies: [], origins: [] };
test.use({ storageState: FRESH });

const ask = (page: Page) => page.getByRole('dialog', { name: 'Jogar em tela cheia?' });
const icon = (page: Page) => band(page).getByRole('button', { name: /ela cheia$/ });
const draw = (page: Page) => page.locator('[data-sorteio]');
const opening = (page: Page) => page.locator('[data-peleja]');
const isFull = (page: Page) => page.evaluate(() => document.fullscreenElement !== null);

test('treino: a pergunta, a roleta só depois dela, e o ícone que sai e volta', async ({ page }) => {
  const errors = failOnConsoleErrors(page);
  await page.goto('/treino?semente=e2e2631-1');
  await page.getByRole('button', { name: /^Médio/ }).click();
  await expect(ask(page)).toBeVisible();
  await expect(ask(page).getByRole('button', { name: 'Sim' })).toBeFocused();
  // Tudo à vista, sem rolar: as duas respostas e a caixa.
  for (const part of [ask(page).getByRole('button', { name: 'Sim' }), ask(page).getByRole('button', { name: 'Agora não' }), ask(page).getByText(/^Não pergunta de novo/)]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
  await axe(page);
  // Com a pergunta aberta, a partida não existe: nem mesa, nem roleta.
  await page.waitForTimeout(1_000);
  await expect(table(page)).toHaveCount(0);
  await expect(draw(page)).toHaveCount(0);

  await ask(page).getByText('Lembrar minha escolha').click();
  await ask(page).getByRole('button', { name: 'Sempre' }).click();
  await expect(draw(page)).toBeVisible();
  await expect(ask(page)).toBeHidden();
  await expect.poll(() => isFull(page)).toBe(true);
  await expect(draw(page)).toHaveCount(0, { timeout: 20_000 });

  // O ícone não cobre a consulta, o monte nem o cemitério.
  await expect(icon(page)).toHaveAccessibleName('Sair da tela cheia');
  // Parada, com o Equipar distribuído.
  await expect(equipPanel(page)).toBeVisible();
  await settled(page);
  const overlaps = await icon(page).evaluate((button) => {
    const mine = button.getBoundingClientRect();
    return [...button.closest('section')!.querySelectorAll('button, [data-monte], [data-cemiterio]')]
      .filter((other) => other !== button)
      .map((other) => ({ other, box: other.getBoundingClientRect() }))
      .filter(({ box }) => box.left < mine.right && mine.left < box.right && box.top < mine.bottom && mine.top < box.bottom)
      .map(({ other }) => other.outerHTML.slice(0, 80));
  });
  expect(overlaps).toEqual([]);

  await icon(page).click();
  await expect.poll(() => isFull(page)).toBe(false);
  await expect(icon(page)).toHaveAccessibleName('Tela cheia');

  // O menu mostra a escolha do pop-up, e a chave liga a tela cheia com ele aberto.
  const menu = await openMenu(page);
  await expect(menu.getByRole('radio', { name: 'Sempre' })).toBeChecked();
  await menu.locator('label', { hasText: 'Tela cheia agora' }).click();
  await expect.poll(() => isFull(page)).toBe(true);
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Fechar' }).click();
  await icon(page).click();
  await expect.poll(() => isFull(page)).toBe(false);

  // Na partida seguinte ela liga no toque, sem perguntar.
  await page.goto('/treino?semente=e2e2631-1');
  await page.getByRole('button', { name: /^Médio/ }).click();
  await expect(draw(page)).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
  await expect.poll(() => isFull(page)).toBe(true);
  errors.expectClean();
});

async function player(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext({ storageState: FRESH, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  // Quem já jogou: sem as dicas da primeira partida por cima da mesa.
  await page.addInitScript(() => localStorage.setItem('coringa:tutorial', 'skipped'));
  return page;
}

test('online: os dois respondem antes da abertura e da roleta, e a tela cheia segue até a mesa', async ({ browser }, { project }) => {
  // Uma sala só, no celular: o limite é de 10 por minuto.
  test.skip(project.name !== 'mobile', 'o caminho é o mesmo no PC');
  const [host, guest] = await Promise.all([player(browser), player(browser)]);
  try {
    await host.goto('/jogar');
    await host.getByLabel('Seu apelido').fill('Ana');
    await host.getByRole('button', { name: 'Criar sala' }).click();
    await expect(host.getByRole('heading', { name: 'Sala de espera' })).toBeVisible();

    await guest.goto(host.url());
    await guest.getByLabel('Seu apelido').fill('Duda');
    await guest.getByRole('button', { name: 'Aceitar o desafio' }).click();
    await expect(ask(guest)).toBeVisible();
    // Quem chamou ainda está sozinho: o amigo só entra com a resposta.
    await guest.waitForTimeout(500);
    await expect(host.getByRole('button', { name: 'Estou pronto' })).toHaveCount(0);
    await ask(guest).getByRole('button', { name: 'Sim' }).click();
    await expect(guest.getByRole('button', { name: 'Estou pronto' })).toHaveAttribute('aria-pressed', 'true');

    await host.getByRole('button', { name: 'Estou pronto' }).click();
    await expect(ask(host)).toBeVisible();
    await host.waitForTimeout(1_500);
    for (const page of [host, guest]) {
      await expect(opening(page)).toHaveCount(0);
      await expect(draw(page)).toHaveCount(0);
      await expect(table(page)).toHaveCount(0);
    }
    await ask(host).getByRole('button', { name: 'Sim' }).click();

    // A abertura com os decks e, por cima da mesa, a roleta: nos dois, em tela cheia e sem pergunta nenhuma.
    for (const page of [host, guest]) {
      await expect(draw(page)).toBeVisible({ timeout: 30_000 });
      await expect(table(page)).toBeVisible();
      await expect(ask(page)).toHaveCount(0);
      expect(await isFull(page)).toBe(true);
    }
  } finally {
    await Promise.all([host.context().close(), guest.context().close()]);
  }
});
