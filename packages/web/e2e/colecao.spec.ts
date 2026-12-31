// A coleção de ponta a ponta (progressão, E5), contra as funções do banco de verdade (`bank-rpc.ts`): trocar a moldura e o título, voltar e recarregar, a
// troca que não se guarda, e o tamanho da tela nos dois temas. A abertura com a moldura e o título dos dois está no `peleja.spec.ts`.
import { expect, test, type Page } from '@playwright/test';
import { Bank } from '../../server/test/bank/bank.ts';
import { bankRpc, inLine, type Rpc } from './bank-rpc.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const LONG = 'Maria Aparecida Lima';
const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;
/** Um item de cada origem, e o ovo, que não se usa. */
const SOME = ['ovo', 'moldura-borboleta', 'moldura-almanaque', 'titulo-cara-de-pau', 'titulo-cem-risos'];

/** Tudo o que se pode usar hoje. */
const ALL = [
  ...['borboleta', 'eclipse', 'casa', 'almanaque'].map((name) => `moldura-${name}`),
  ...['cara-de-pau', 'carta-na-manga', 'lenda-de-cordel', 'cem-risos', 'dono-da-roda', 'arauto-do-juizo', 'quem-ri-por-ultimo'].map((name) => `titulo-${name}`),
];

let bank: Bank;
test.beforeAll(async () => {
  bank = await Bank.open();
});
// Na fila: a página do teste anterior fecha, mas o último pedido dela pode ainda estar no banco, com o papel trocado.
test.afterAll(() => inLine(bank, () => bank.close()));
test.beforeEach(() =>
  inLine(bank, async () => {
    await bank.reset();
    await bank.set('coins_on', 1, '-infinity');
  }),
);

/** Uma conta de nível 9 com estes itens, na página, já aberta. `through` fica entre a tela e o banco. */
async function person(page: Page, items: string[], { nickname = 'Bia', through = (rpc: Rpc): Rpc => rpc } = {}): Promise<string> {
  const account = await inLine(bank, async () => {
    const id = await bank.account(nickname);
    await bank.give(id, 3000);
    await bank.query("select private.deliver($1, 'autor:e2e', 'GIFT', 0, $2::jsonb)", [id, JSON.stringify(Object.fromEntries(items.map((item) => [item, 1])))]);
    return id;
  });
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  await mockAccount(page, { signedIn: true, nickname, rpc: through(bankRpc(bank, account)) });
  return account;
}

/** O que o banco diz que a conta usa. */
const worn = (account: string): Promise<unknown> => inLine(bank, async () => (await bank.query<{ out: unknown }>('select private.worn($1) as out', [account]))[0]!.out);
const title = (page: Page) => page.getByRole('heading', { level: 1, name: 'Coleção' });
/** Toca a opção onde a pessoa toca: no rótulo, que cobre o rádio escondido. */
const pick = (page: Page, item: string) => page.locator(`label[data-item="${item}"]`).click();
const marked = (page: Page) => page.locator('label[data-item][data-marcada]').evaluateAll((all) => all.map((one) => (one as HTMLElement).dataset.item));
const stage = (page: Page) => page.getByRole('region', { name: 'Como você aparece na abertura' });

test('trocar a moldura e o título vale na hora, no Início e na Jornada, e continua ao recarregar', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const account = await person(page, SOME);
  await page.goto('/jornada');
  const doors = page.getByRole('navigation', { name: 'Coleção' });
  await expect(doors.getByRole('link')).toHaveCount(1);
  await doors.getByRole('link', { name: /^Coleção/ }).click();
  await expect(page).toHaveURL('/colecao');
  await expect(title(page)).toBeFocused();
  await expect.poll(() => marked(page)).toEqual(['', '']);
  await expect(page.locator('label[data-item]')).toHaveCount(6);

  await pick(page, 'moldura-borboleta');
  await pick(page, 'titulo-cem-risos');
  await expect(stage(page).locator('[data-moldura="moldura-borboleta"]')).toBeVisible();
  await expect(stage(page)).toContainText('Cem Risos');
  await expect.poll(() => worn(account)).toEqual({ frame: 'moldura-borboleta', title: 'titulo-cem-risos' });

  await page.getByRole('link', { name: 'Jornada' }).click();
  const level = page.getByRole('region', { name: 'Seu nível' });
  await expect(level.locator('[data-moldura="moldura-borboleta"]')).toBeVisible();
  await expect(level).toContainText('Cem Risos');
  await page.goto('/');
  await expect(page.locator('header, main').locator('[data-moldura="moldura-borboleta"]').first()).toBeVisible();

  await page.goto('/colecao');
  await expect.poll(() => marked(page)).toEqual(['moldura-borboleta', 'titulo-cem-risos']);
  // De volta à insígnia e a título nenhum, pelo teclado.
  await page.getByRole('radio', { name: /^Borboleta/ }).focus();
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('radio', { name: /^Cem Risos/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => marked(page)).toEqual(['', '']);
  await expect.poll(() => worn(account)).toEqual({ frame: null, title: null });
  await page.reload();
  await expect.poll(() => marked(page)).toEqual(['', '']);
  guard.expectClean();
});

test('a troca que não se guarda volta à de antes, e o aviso vem à vista de quem está embaixo na página', async ({ page }) => {
  let down = false;
  const account = await person(page, SOME, { through: (rpc) => (name, args) => (down && name === 'wear' ? Promise.resolve({ code: '57014' }) : rpc(name, args)) });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/colecao');
  await pick(page, 'titulo-cara-de-pau');
  await expect.poll(() => worn(account)).toEqual({ frame: null, title: 'titulo-cara-de-pau' });
  down = true;
  await pick(page, 'titulo-cem-risos');
  const alert = page.getByRole('alert');
  await expect(alert).toHaveText('Não deu para guardar a troca agora. Você continua com a de antes.');
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect.poll(() => marked(page)).toEqual(['', 'titulo-cara-de-pau']);
  await settled(page);
  await expectNoHorizontalScroll(page);
  await axe(page);
  down = false;
  await pick(page, 'titulo-cem-risos');
  await expect(alert).toHaveCount(0);
  await expect.poll(() => worn(account)).toEqual({ frame: null, title: 'titulo-cem-risos' });
});

/** O que se corta na tela: uma fita ou um nome mais largo que o lugar dele, e a figura que não chegou. */
const cut = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const found: string[] = [];
    for (const one of document.querySelectorAll<HTMLElement>('.co-opcao, .co-titulo, .co-palco')) {
      const box = one.getBoundingClientRect();
      for (const part of one.querySelectorAll<HTMLElement>('b, .lj-titulo, .nivel-retrato, .nome-carimbo, small')) {
        const { left, right } = part.getBoundingClientRect();
        // A figura da moldura passa do retrato de propósito.
        const clipped = !part.matches('.nivel-retrato') && part.clientWidth > 0 && part.scrollWidth > part.clientWidth + 1;
        if (left < box.left || right > box.right || clipped) found.push(`${one.dataset.item ?? 'o palco'}: ${part.className || part.textContent}`);
      }
    }
    for (const image of document.images) if (image.complete && image.naturalWidth === 0) found.push(image.src);
    return found;
  });

for (const theme of ['green', 'pink'] as const) {
  test(`vazia e cheia, cabe no celular e no PC e passa no axe (${theme})`, async ({ browser }) => {
    for (const items of [[], ALL]) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const guard = failOnConsoleErrors(page);
      const account = await person(page, items, { nickname: items.length === 0 ? 'Bia' : LONG });
      if (items.length > 0) {
        await inLine(bank, async () => {
          for (const [slot, item] of [['frame', 'moldura-casa'], ['title', 'titulo-quem-ri-por-ultimo']]) await bank.as('authenticated', 'select public.wear($1, $2)', [slot, item], account);
        });
      }
      await page.goto('/');
      if (theme === 'pink') await page.getByRole('button', { name: 'Fundo verde' }).click();
      await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
      await page.goto('/colecao');
      await expect(page.locator('label[data-item]')).toHaveCount(items.length + 2);
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await settled(page);
        await expectNoHorizontalScroll(page);
        await expect.poll(() => cut(page), { message: `${width}×${height}, ${items.length} itens` }).toEqual([]);
        await axe(page);
      }
      guard.expectClean();
      await context.close();
    }
  });
}
