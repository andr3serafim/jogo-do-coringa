// O correio de ponta a ponta (painel, §4.1, §4.2 e §7), com o banco de mentira (`mockAccount`): o envelope do Início, abrir, pegar e voltar, nos três
// tamanhos e nos dois temas; e a conta bloqueada no Início, ao criar a sala e no próprio correio.
import { expect, test, type Page } from '@playwright/test';
import type { Mail } from '../src/model/mail.ts';
import { after, mailOfThree } from '../test/mail-fixtures.ts';
import { progressOfLevel9 } from '../test/progress-fixtures.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;

/** O banco de mentira: abrir marca as cartas como lidas, e o presente paga uma vez. Devolve as cartas pedidas. */
async function bank(page: Page): Promise<string[]> {
  const asked: string[] = [];
  let mail: Mail = mailOfThree();
  await mockAccount(page, {
    signedIn: true,
    progress: () => progressOfLevel9(),
    mail: () => mail.letters.filter(({ id, read, taken }) => !read || (id === 'c3' && !taken)).length,
    letters: () => {
      const answer = mail;
      mail = after(mail, mail.coins);
      return answer;
    },
    take: (id) => {
      asked.push(id);
      mail = after(mail, 567, id);
      return mail;
    },
  });
  return asked;
}

const envelope = (page: Page) => page.getByRole('link', { name: /^Correio/ });
const back = (page: Page) => page.getByRole('link', { name: 'Início' });

test('o correio cabe no celular e no PC, nos dois temas, e passa no axe', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  await bank(page);
  await page.goto('/');
  for (const theme of ['green', 'pink']) {
    await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
    await envelope(page).click();
    await expect(page.getByRole('button', { name: 'Pegar' })).toBeVisible();
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expectNoHorizontalScroll(page);
      await axe(page);
    }
    await back(page).click();
    await axe(page);
    if (theme === 'green') await page.getByRole('button', { name: 'Fundo verde' }).click();
  }
  guard.expectClean();
});

for (const [width, height] of SIZES) {
  test(`${width} × ${height}: o envelope diz 2, a carta se abre e se pega uma vez, e a volta não tem número`, async ({ page }) => {
    const guard = failOnConsoleErrors(page);
    const asked = await bank(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(envelope(page)).toHaveAccessibleName('Correio, 2 por abrir');
    await envelope(page).click();
    await expect(page).toHaveURL(/\/correio$/);
    await expect(page.getByText('Nova', { exact: true })).toHaveCount(2);
    await page.getByRole('button', { name: 'Pegar' }).click();
    await expect(page.locator('.gz-saldo')).toHaveText('567 guizos');
    await expect(page.locator('.co-carta').first().getByText('Recebido')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Pegar' })).toHaveCount(0);
    await back(page).click();
    await expect(envelope(page)).toHaveAccessibleName('Correio');
    await page.reload();
    await expect(envelope(page)).toHaveAccessibleName('Correio');
    expect(asked).toEqual(['c3']);
    guard.expectClean();
  });
}

// Sem `failOnConsoleErrors`: a recusa é uma resposta 4xx, e o navegador a escreve no console.
test('a conta bloqueada: o aviso no Início, ao criar a sala e no correio; desbloqueada, volta a jogar sem recarregar', async ({ page }) => {
  let blocked = false;
  await mockAccount(page, { signedIn: true, progress: () => progressOfLevel9(), blocked: () => blocked });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/jogar');
  await expect(page.getByLabel('Seu apelido')).toHaveValue('Duda');
  blocked = true;
  await page.getByRole('button', { name: 'Criar sala' }).click();
  const panel = page.getByRole('region', { name: 'Sua conta está bloqueada' });
  await expect(panel).toBeVisible();
  await expect(page.getByRole('button', { name: 'Criar sala' })).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  await axe(page);

  await back(page).click();
  await expect(page.getByRole('status')).toContainText('Sua conta está bloqueada. Você ainda pode treinar.');
  await expect(envelope(page)).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^Jornada/ })).toHaveCount(0);

  for (const path of ['/correio', '/jornada']) {
    await page.goto(path);
    await expect(panel).toBeVisible();
    await expectNoHorizontalScroll(page);
    await axe(page);
  }
  await panel.getByRole('link', { name: 'Privacidade' }).click();
  await expect(page).toHaveURL(/\/privacidade$/);

  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Sua conta está bloqueada.');
  blocked = false;
  await page.getByRole('link', { name: /^Opções/ }).click();
  await back(page).click();
  await expect(envelope(page)).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
});
