// E2E do "Sair do jogo" (spec 2027-01-02-sair-do-jogo), no PC e no celular, com a tela cheia e as abas de verdade do navegador: sair desliga a tela cheia,
// fecha a aba que o navegador deixa fechar e, nas outras, mostra a despedida, que cabe em qualquer tela. Os casos um a um são do
// `test/ui/leave-game.test.tsx`.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { axe, endPanel, expectNoHorizontalScroll, failOnConsoleErrors, openMenu, settled, table } from './helpers.ts';

const leave = (page: Page) => page.getByRole('button', { name: 'Sair do jogo' });
const farewell = (page: Page) => page.getByRole('heading', { name: 'Até a próxima!' });
const isFull = (page: Page) => page.evaluate(() => document.fullscreenElement !== null);

test('do Início, em tela cheia: sai dela, e a despedida cabe na tela e traz o jogo de volta', async ({ page }) => {
  const errors = failOnConsoleErrors(page);
  // Duas telas no histórico: uma aba assim o navegador não deixa a página fechar.
  await page.goto('/opcoes');
  await page.locator('label', { hasText: 'Tela cheia agora' }).click();
  await expect.poll(() => isFull(page)).toBe(true);
  await page.getByRole('link', { name: 'Início' }).click();
  await expect(leave(page)).toBeInViewport({ ratio: 1 });
  await leave(page).click();
  await expect(farewell(page)).toBeVisible();
  await expect.poll(() => isFull(page)).toBe(false);
  await expect(page.getByText(/F11/)).toHaveCount(0);
  await settled(page);
  await axe(page);

  for (const [width, height] of [[1366, 657], [390, 664], [360, 520], [320, 568], [844, 390], [667, 320]] as const) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await expectNoHorizontalScroll(page);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight), `${width}×${height}: rolagem`).toBe(0);
    await expect(page.getByRole('button', { name: 'Voltar ao jogo' })).toBeInViewport({ ratio: 1 });
  }

  await page.getByRole('button', { name: 'Voltar ao jogo' }).click();
  await expect(leave(page)).toBeVisible();
  // Recarregar a despedida abre o jogo.
  await leave(page).click();
  await expect(farewell(page)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Menu' })).toBeVisible();
  errors.expectClean();
});

test('no Início, a saída está à vista sem rolar, também no celular deitado, e não cobre nada', async ({ page }) => {
  await page.goto('/');
  for (const [width, height] of [[390, 844], [360, 640], [1366, 657], [844, 390], [800, 360], [932, 430]] as const) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await expect(leave(page)).toBeInViewport({ ratio: 1 });
    const covers = await leave(page).evaluate((button) => {
      const mine = button.getBoundingClientRect();
      return [...document.querySelectorAll('.menu-lista .menu-item, .menu-tema, .menu-emblema, .conta-entrar, .conta-privacidade')].some((other) => {
        const box = other.getBoundingClientRect();
        return box.left < mine.right && mine.left < box.right && box.top < mine.bottom && mine.top < box.bottom;
      });
    });
    expect(covers, `${width}×${height}: a placa cobre algo`).toBe(false);
  }
});

test('a aba que uma página abriu se fecha', async ({ page }) => {
  await page.goto('/opcoes');
  const [tab] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => void window.open('/'))]);
  await Promise.all([tab.waitForEvent('close'), leave(tab).click()]);
});

test('do treino, em tela cheia: sai na hora', async ({ page }) => {
  await page.goto('/treino?semente=e2e2631-1&nivel=medio');
  await expect(table(page)).toBeVisible();
  const menu = await openMenu(page);
  await menu.locator('label', { hasText: 'Tela cheia agora' }).click();
  await expect.poll(() => isFull(page)).toBe(true);
  await expect(leave(page)).toBeInViewport({ ratio: 1 });
  await leave(page).click();
  await expect(farewell(page)).toBeVisible();
  await expect.poll(() => isFull(page)).toBe(false);
});

async function player(browser: Browser): Promise<Page> {
  return (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
}

test('de uma partida online: confirma, desiste, e o oponente vê a vitória na hora', async ({ browser }, { project }) => {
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
    await host.getByRole('button', { name: 'Estou pronto' }).click();
    await Promise.all([host, guest].map((page) => expect(table(page)).toBeVisible()));

    const menu = await openMenu(host);
    await leave(host).click();
    const confirm = host.getByRole('dialog', { name: 'Sair do jogo?' });
    await expect(confirm).toContainText('Sair agora encerra a partida. Você perde esta partida por W.O.');
    await axe(host);
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await expect(menu).toBeVisible();
    await leave(host).click();
    await confirm.getByRole('button', { name: 'Sair do jogo' }).click();
    await expect(farewell(host)).toBeVisible();

    await expect(endPanel(guest)).toContainText('Você venceu');
    await expect(endPanel(guest)).toContainText('Ana desistiu');
  } finally {
    await Promise.all([host.context().close(), guest.context().close()]);
  }
});
