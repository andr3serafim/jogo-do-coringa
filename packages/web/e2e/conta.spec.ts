// A conta de ponta a ponta (desenho das contas, 2026-12-23), sem projeto real: o Google e o Supabase são de mentira (`mockAccount`), e o
// resto é o site construído, com a política de segurança valendo.
import { expect, test } from '@playwright/test';
import { progressOfLevel9 } from '../test/progress-fixtures.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const enter = { name: 'Entrar com Google' };
const avatar = { name: 'Sua conta' };

test('entra, segue na conta ao recarregar, leva o apelido e as escolhas e sai', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const { calls } = await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', enter).click();
  await expect(page.getByRole('button', avatar)).toBeVisible();
  await expect(page).toHaveURL('/');
  // A foto abre sob a política de segurança.
  await expect.poll(() => page.locator('button.conta-avatar img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  await page.reload();
  await page.getByRole('button', avatar).click();
  await expect(page.locator('.conta-menu')).toContainText('Duda');
  await expect(page.locator('body')).not.toContainText('Maria');

  await page.getByRole('link', { name: /^Jogar online/ }).click();
  await expect(page.getByLabel('Seu apelido')).toHaveValue('Duda');
  await page.getByRole('link', { name: 'Início' }).click();

  // O tema escolhido na conta fica nela, e não no navegador: volta ao recarregar, e sai junto com a pessoa.
  const theme = () => page.locator('main.menu').getAttribute('data-tema');
  const guest = await theme();
  await page.locator('.menu-tema').click();
  await expect.poll(theme).not.toBe(guest);
  const chosen = await theme();
  await expect.poll(() => calls.includes('/auth/v1/user')).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('coringa:prefs'))).toBeNull();
  await page.reload();
  await expect.poll(theme).toBe(chosen);

  await page.getByRole('button', avatar).click();
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await expect(page.getByRole('button', enter)).toBeFocused();
  expect(await theme()).toBe(guest);
  guard.expectClean();
});

test('exclui a conta só depois de confirmar, com a foto e o e-mail dela à vista', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const { calls } = await mockAccount(page);
  await page.goto('/');
  await page.getByRole('button', enter).click();
  await page.getByRole('button', avatar).click();
  await page.getByRole('button', { name: 'Excluir conta' }).click();
  const dialog = page.getByRole('dialog', { name: 'Excluir conta?' });
  await expect(dialog.getByText('maria@exemplo.test')).toBeVisible();
  await expect.poll(() => dialog.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(calls).not.toContain('/rest/v1/rpc/delete_my_account');
  await dialog.getByRole('button', { name: 'Excluir conta' }).click();
  await expect(page.getByRole('button', enter)).toBeVisible();
  expect(calls).toContain('/rest/v1/rpc/delete_my_account');
  guard.expectClean();
});

test('num celular pequeno, a confirmação mostra inteiro um e-mail comprido, e os dois botões ficam à mão', async ({ page }) => {
  const email = 'maria.aparecida.de.souza.e.albuquerque.junqueira@um-provedor-de-exemplo.test';
  await page.setViewportSize({ width: 320, height: 568 });
  await mockAccount(page, { signedIn: true, email });
  await page.goto('/');
  await page.getByRole('button', avatar).click();
  await page.getByRole('button', { name: 'Excluir conta' }).click();
  const dialog = page.getByRole('dialog', { name: 'Excluir conta?' });
  await expect(dialog.getByText(email)).toBeVisible();
  // Nada cortado nem escondido por rolagem, de lado ou para baixo.
  expect(await dialog.evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])).toEqual([0, 0]);
  for (const name of ['Cancelar', 'Excluir conta']) await expect(dialog.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  await expectNoHorizontalScroll(page);
  await axe(page);
});

test('o apelido recusado e o banco fora se explicam no celular pequeno, e nada é criado', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  let answer = { status: 409, json: { error: 'TAKEN' } as object };
  await mockAccount(page, { signedIn: true, nickname: 'Bia', progress: () => progressOfLevel9(), claim: () => answer });
  const rooms: string[] = [];
  page.on('request', (request) => void (request.url().endsWith('/api/rooms') && rooms.push(request.url())));
  await page.goto('/jogar');
  const field = page.getByLabel('Seu apelido');
  const create = page.getByRole('button', { name: 'Criar sala' });
  await expect(field).toHaveValue('Bia');

  const refused = [
    [{ status: 409, json: { error: 'TAKEN' } }, 'Esse apelido já tem dono. Escolha outro.'],
    [{ status: 409, json: { error: 'TOO_SOON', until: '2027-01-25T15:00:00+00:00' } }, 'Você trocou de apelido há pouco. A próxima troca abre em 25 de janeiro.'],
    [{ status: 400, json: { error: 'BLOCKED' } }, 'Esse apelido não pode. Escolha outro.'],
  ] as const;
  for (const [reply, text] of refused) {
    answer = reply;
    await field.fill('Bia Souza');
    await create.click();
    await expect(page.getByRole('alert')).toHaveText(text);
    await expect(field).toBeFocused();
    // O campo e o motivo à vista, mesmo para quem tocou num botão lá embaixo.
    await expect(field).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
  }

  answer = { status: 503, json: { error: 'UNAVAILABLE' } };
  await create.click();
  await expect(page.getByRole('alert')).toHaveText('Não deu para guardar o apelido novo agora. Você joga como Bia, e pode tentar de novo depois.');
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
  await expect(field).toHaveValue('Bia');
  await settled(page);
  await axe(page);
  expect(rooms).toEqual([]);
});

test('cancelar no Google volta ao Início sem aviso', async ({ page }) => {
  await mockAccount(page, { cancel: true });
  await page.goto('/');
  await page.getByRole('button', enter).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', enter)).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('com o serviço fora do ar, avisa, e o jogo segue', async ({ page }) => {
  await mockAccount(page, { down: true });
  await page.goto('/');
  await page.getByRole('button', enter).click();
  await expect(page.getByRole('alert')).toHaveText('Não deu para entrar agora. Você pode jogar como convidado.');
  await page.getByRole('link', { name: 'Início' }).click();
  await page.getByRole('link', { name: 'Política de privacidade' }).click();
  await expect(page.getByRole('region', { name: 'O que guardamos' })).toBeVisible();
  await page.getByRole('link', { name: 'Início' }).click();
  await page.getByRole('link', { name: /^Treinar/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Treinar' })).toBeVisible();
});

test('o Início cabe sem rolar, e os botões dos cantos não cobrem o menu nem a logo: convidado, na conta, com o nível e bloqueada', async ({ page }) => {
  let progress: object | null = null;
  let blocked = false;
  await mockAccount(page, { progress: () => progress, mail: () => 12, blocked: () => blocked });
  await page.goto('/');
  // Os três primeiros são celulares com a barra do navegador aberta.
  const sizes = [[360, 520], [360, 560], [390, 664], [360, 640], [390, 844], [1366, 657], [320, 568]] as const;
  const measure = async (who: 'convidado' | 'na conta' | 'com o nível' | 'bloqueada', more: readonly (readonly [number, number])[] = []) => {
    for (const [width, height] of [...sizes, ...more]) {
      await page.setViewportSize({ width, height });
      await settled(page);
      const { scroll, covered, onLogo, foot } = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const corners = [...document.querySelectorAll('.menu-tema, button.conta-avatar, .conta-insignia .nivel-moldura, .conta-correio')].map(box);
        const items = [...document.querySelectorAll('.menu-item')].map(box);
        // O envelope contra o desenho da logo, ponto a ponto: a caixa dela é bem maior que as cartas.
        const mail = document.querySelector('.conta-correio')?.getBoundingClientRect();
        let onLogo = false;
        for (let x = mail?.left ?? 0; x < (mail?.right ?? 0); x += 2) {
          for (let y = mail!.top; y < mail!.bottom; y += 2) onLogo ||= document.elementsFromPoint(x, y).some((el) => el.matches('.menu-emblema *'));
        }
        return {
          onLogo,
          // O pé: a placa do "Sair do jogo" e a privacidade lado a lado, dentro da coluna.
          foot: (() => {
            const [column, leave, privacy] = ['.conta-pe', '.menu-sair', '.conta-privacidade'].map((name) => box(document.querySelector(name)!)) as [DOMRect, DOMRect, DOMRect];
            return leave.left >= column.left - 1 && leave.right <= privacy.left && privacy.right <= column.right + 1 && leave.height >= 44;
          })(),
          scroll: document.documentElement.scrollHeight - document.documentElement.clientHeight,
          covered: corners.some((c) => items.some((i) => c.left < i.right && c.right > i.left && c.top < i.bottom && c.bottom > i.top)),
        };
      });
      expect(scroll, `${who} em ${width}×${height}: rolagem`).toBe(0);
      expect(covered, `${who} em ${width}×${height}: item coberto`).toBe(false);
      expect(foot, `${who} em ${width}×${height}: o pé`).toBe(true);
      // A 320 px não há folga entre a logo e o avatar.
      if (width > 320) expect(onLogo, `${who} em ${width}×${height}: envelope sobre a logo`).toBe(false);
    }
  };
  await measure('convidado');
  await page.getByRole('button', enter).click();
  await expect(page.getByRole('button', avatar)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Correio, 12 por abrir' })).toBeVisible();
  await measure('na conta');
  progress = progressOfLevel9();
  await page.reload();
  await expect(page.locator('.conta-insignia')).toBeVisible();
  await measure('com o nível');
  blocked = true;
  await page.reload();
  await expect(page.getByRole('status')).toContainText('Sua conta está bloqueada.');
  await expect(page.locator('.conta-correio')).toHaveCount(0);
  await measure('bloqueada', [[360, 740], [412, 915], [600, 600], [768, 600]]);
});
