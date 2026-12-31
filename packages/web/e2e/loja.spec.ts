// A loja de ponta a ponta (progressão, E5), contra as funções do banco de verdade (`bank-rpc.ts`): comprar e usar, uma cobrança só com duas abas ou com a
// resposta perdida, o preço que muda com a janela aberta, e o tamanho da tela e da janela nos dois temas.
import { expect, test, type Page } from '@playwright/test';
import { Bank } from '../../server/test/bank/bank.ts';
import { bankRpc, inLine, type Rpc } from './bank-rpc.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;

let bank: Bank;
test.beforeAll(async () => {
  bank = await Bank.open();
});
// Na fila: a página do teste anterior fecha, mas o último pedido dela pode ainda estar no banco, com o papel trocado.
test.afterAll(() => inLine(bank, () => bank.close()));
test.beforeEach(() =>
  inLine(bank, async () => {
    await bank.reset();
    for (const key of ['coins_on', 'achievements_on', 'shop_on']) await bank.set(key, 1, '-infinity');
  }),
);

/** Uma conta de nível 9 com estes guizos e estes itens. */
const person = (coins: number, items: string[] = []): Promise<string> =>
  inLine(bank, async () => {
    const id = await bank.account('Bia');
    await bank.give(id, 3000);
    // O que ela já ganhou por chegar aqui entra antes: o saldo é o que o teste pede.
    await bank.as('authenticated', 'select public.my_wallet()', [], id);
    const [{ had }] = (await bank.query<{ had: number }>('select private.coins_of($1)::integer as had', [id])) as [{ had: number }];
    await bank.query("select private.deliver($1, 'autor:e2e', 'GIFT', $2::integer, $3::jsonb)", [id, coins - had, JSON.stringify(Object.fromEntries(items.map((item) => [item, 1])))]);
    return id;
  });

/** Põe a conta na página. `through` fica entre a tela e o banco. */
async function enter(page: Page, account: string, through = (rpc: Rpc): Rpc => rpc): Promise<void> {
  await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
  await mockAccount(page, { signedIn: true, nickname: 'Bia', rpc: through(bankRpc(bank, account)) });
}

/** O que o banco diz: o saldo e as compras. */
const books = (account: string): Promise<{ coins: number; bought: string[] }> =>
  inLine(bank, async () => {
    const [row] = await bank.query<{ coins: number; bought: string[] }>(
      `select private.coins_of($1)::integer as coins,
         array(select w.source || ' ' || w.coins from private.wallet_log as w where w.account = $1 and w.reason = 'BUY' order by w.source) as bought`,
      [account],
    );
    return row!;
  });
const reprice = (id: string, price: number): Promise<unknown> =>
  inLine(bank, () =>
    bank.query(
      `update private.game_values set value = (select jsonb_agg(case when i ->> 'id' = $1 then i || jsonb_build_object('price', $2::integer) else i end order by at)
         from jsonb_array_elements(value) with ordinality as all_items (i, at)) where key = 'shop'`,
      [id, price],
    ),
  );

const price = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^Comprar .*${name}`) });
const foot = (page: Page, id: string) => page.locator(`[data-pe="${id}"]`);
const dialog = (page: Page) => page.getByRole('dialog');
const press = (page: Page, name: string | RegExp) => dialog(page).getByRole('button', { name }).click();
const balance = (page: Page) => page.locator('.gz-saldo');

test('comprar, usar agora, e continua ao recarregar', async ({ page }) => {
  const guard = failOnConsoleErrors(page);
  const account = await person(1_287, ['titulo-cara-de-pau', 'titulo-carta-na-manga']);
  await enter(page, account);
  await page.goto('/jornada');
  await page.getByRole('navigation', { name: 'Loja e coleção' }).getByRole('link', { name: /^Loja/ }).click();
  await expect(page).toHaveURL('/loja');
  await expect(page.getByRole('heading', { level: 1, name: 'Loja' })).toBeFocused();
  await expect(balance(page)).toHaveText('1.287 guizos');

  // Pelo teclado: abrir, desistir com o Esc e voltar ao mesmo botão.
  await price(page, 'Eclipse').focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByRole('heading', { name: 'Moldura do Eclipse' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(price(page, 'Eclipse')).toBeFocused();
  expect(await books(account)).toEqual({ coins: 1_287, bought: [] });

  await page.keyboard.press('Enter');
  await press(page, 'Comprar por 300 guizos');
  await expect(dialog(page).getByRole('heading', { name: 'É sua!' })).toBeVisible();
  // O terceiro item para sempre: a medalha de bronze do Colecionador, com 15 guizos.
  await expect(dialog(page).getByRole('status')).toContainText('Colecionador');
  await expect(dialog(page).getByRole('status')).toBeFocused();
  await expect(balance(page)).toHaveText('1.002 guizos');
  expect(await books(account)).toEqual({ coins: 1_002, bought: ['compra:moldura-eclipse:1 -300'] });

  await press(page, 'Usar agora');
  await expect(page).toHaveURL('/colecao');
  await expect(page.locator('label[data-item="moldura-eclipse"]')).toHaveAttribute('data-marcada', '');
  await expect
    .poll(() => inLine(bank, async () => (await bank.query<{ frame: string }>("select private.worn($1) ->> 'frame' as frame", [account]))[0]!.frame))
    .toBe('moldura-eclipse');

  await page.goto('/jornada');
  await expect(page.getByRole('region', { name: 'Conquistas' })).toContainText('Colecionador');
  await page.getByText('Por onde andaram os guizos').click();
  await expect(page.locator('.mo-extrato li[data-saiu]')).toContainText('Compra: Moldura do Eclipse');
  await expect(page.locator('.mo-extrato li[data-saiu]')).toContainText('−300 guizos');
  await page.goto('/');
  await expect(page.locator('header, main').locator('[data-moldura="moldura-eclipse"]').first()).toBeVisible();
  await page.goto('/loja');
  await expect(foot(page, 'moldura-eclipse')).toHaveText('Em uso');
  // Daqui também se troca, sem janela.
  await page.getByRole('button', { name: 'Usar o título “Cara de Pau”' }).click();
  await expect(foot(page, 'titulo-cara-de-pau')).toHaveText('Em uso');
  await page.reload();
  await expect(foot(page, 'titulo-cara-de-pau')).toHaveText('Em uso');
  guard.expectClean();
});

test('em duas abas ao mesmo tempo, uma cobrança só', async ({ context }) => {
  const account = await person(1_287);
  const tabs = [await context.newPage(), await context.newPage()];
  for (const tab of tabs) {
    await enter(tab, account);
    await tab.goto('/loja');
    await price(tab, 'Eclipse').click();
  }
  await Promise.all(tabs.map((tab) => press(tab, 'Comprar por 300 guizos')));
  for (const tab of tabs) {
    await expect(dialog(tab).getByRole('heading', { name: 'É sua!' })).toBeVisible();
    await expect(balance(tab)).toHaveText('987 guizos');
  }
  expect(await books(account)).toEqual({ coins: 987, bought: ['compra:moldura-eclipse:1 -300'] });
});

test('a resposta que se perde na rede: "Tentar de novo" não cobra outra vez', async ({ page }) => {
  const account = await person(1_287);
  await enter(page, account);
  let cut = 0;
  // O banco cobra, e a resposta não chega.
  await page.route('**/rest/v1/rpc/buy', async (route) => {
    if (route.request().method() !== 'POST' || cut > 0) return route.fallback();
    cut += 1;
    expect(await bankRpc(bank, account)('buy', route.request().postDataJSON() as Record<string, unknown>)).toMatchObject({ out: { result: 'YOURS' } });
    await route.abort('connectionreset');
  });
  await page.goto('/loja');
  await price(page, 'Eclipse').click();
  await press(page, 'Comprar por 300 guizos');
  await expect(dialog(page).getByRole('alert')).toHaveText('Não deu para saber se a compra entrou. Tente de novo: ela nunca é cobrada duas vezes.');
  await expect(dialog(page).getByRole('button', { name: 'Tentar de novo' })).toBeFocused();
  await press(page, 'Tentar de novo');
  await expect(dialog(page).getByRole('heading', { name: 'É sua!' })).toBeVisible();
  await press(page, 'Voltar à loja');
  await expect(page.getByRole('button', { name: 'Usar a Moldura do Eclipse' })).toBeFocused();
  expect(cut).toBe(1);
  expect(await books(account)).toEqual({ coins: 987, bought: ['compra:moldura-eclipse:1 -300'] });
});

test('enquanto compra, o Esc não fecha a janela, por mais que se repita', async ({ page }) => {
  const account = await person(1_287);
  let answer: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (answer = resolve));
  await enter(page, account, (rpc) => async (name, args) => {
    if (name === 'buy') await held;
    return rpc(name, args);
  });
  await page.goto('/loja');
  await price(page, 'Eclipse').click();
  await press(page, 'Comprar por 300 guizos');
  const buying = dialog(page).getByRole('button', { name: 'Comprando…' });
  await expect(buying).toBeDisabled();
  // O navegador só deixa segurar o primeiro Esc: o segundo fecharia o diálogo sem perguntar.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await expect(buying).toBeVisible();
  answer();
  await expect(dialog(page).getByRole('heading', { name: 'É sua!' })).toBeVisible();
  expect((await books(account)).coins).toBe(987);
});

/** O que não cabe: texto mais largo que o lugar dele, a janela que rola e a figura que não chegou. */
const cut = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const found: string[] = [];
    const box = document.querySelector<HTMLDialogElement>('dialog[open]');
    const parts = box === null ? '.lj-item b, .lj-item .lj-titulo, .lj-item .lj-frase, .lj-item .lj-pe' : 'h2, p, dt, dd, button, .lj-palco, .lj-palco b, .lj-titulo';
    for (const part of (box ?? document).querySelectorAll<HTMLElement>(parts)) {
      const inside = (part.closest('.lj-item, .lj-palco, .lj-caixa') ?? document.body).getBoundingClientRect();
      const { left, right } = part.getBoundingClientRect();
      if (left < inside.left - 0.5 || right > inside.right + 0.5 || (part.clientWidth > 0 && part.scrollWidth > part.clientWidth + 1)) found.push(part.textContent!);
    }
    if (box !== null && box.scrollHeight > box.clientHeight) found.push(`a janela rola: ${box.scrollHeight} em ${box.clientHeight}`);
    for (const image of document.images) if (image.complete && image.naturalWidth === 0) found.push(image.src);
    return found;
  });

for (const theme of ['green', 'pink'] as const) {
  test(`a vitrine e a janela, em cada momento, cabem no celular e no PC e passam no axe (${theme})`, async ({ page }) => {
    test.slow();
    const account = await person(350, ['titulo-cara-de-pau', 'titulo-carta-na-manga']);
    await inLine(bank, () => bank.as('authenticated', "select public.wear('title', 'titulo-carta-na-manga')", [], account));
    let down = false;
    await enter(page, account, (rpc) => (name, args) => (down && name === 'buy' ? Promise.resolve({ code: '57014' }) : rpc(name, args)));
    await page.goto('/');
    if (theme === 'pink') await page.getByRole('button', { name: 'Fundo verde' }).click();
    await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
    await page.goto('/loja');
    await expect(page.locator('.lj-item')).toHaveCount(6);
    const fits = async (moment: string) => {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await settled(page);
        await expectNoHorizontalScroll(page);
        await expect.poll(() => cut(page), { message: `${moment}, ${width}×${height}` }).toEqual([]);
        if (width !== 390) await axe(page);
      }
    };
    await fits('vitrine');

    await price(page, 'Casa').click();
    await expect(dialog(page)).toContainText('Faltam50 guizos');
    await fits('faltam');
    await press(page, 'Voltar');
    await price(page, 'Lenda de Cordel').click();
    await fits('titulo');
    await press(page, 'Voltar');

    // O item que sai da loja com a janela aberta.
    await price(page, 'Borboleta').click();
    await inLine(bank, () =>
      bank.query("update private.game_values set value = (select jsonb_agg(i) from jsonb_array_elements(value) as i where i ->> 'id' <> 'moldura-borboleta') where key = 'shop'"),
    );
    await press(page, 'Comprar por 200 guizos');
    await expect(dialog(page).getByRole('alert')).toHaveText('Este item saiu da loja. Nada foi cobrado.');
    await fits('saiu');
    await press(page, 'Voltar');
    await expect(page.locator('.lj-item')).toHaveCount(5);
    await expect(page.getByRole('heading', { level: 1, name: 'Loja' })).toBeFocused();

    await price(page, 'Eclipse').click();
    await fits('moldura');
    down = true;
    await press(page, 'Comprar por 300 guizos');
    await expect(dialog(page).getByRole('alert')).toContainText('Não deu para saber');
    await fits('sem-resposta');
    down = false;
    await reprice('moldura-eclipse', 350);
    await press(page, 'Tentar de novo');
    await expect(dialog(page).getByRole('alert')).toHaveText('O preço mudou. Nada foi cobrado: veja o novo e decida.');
    expect(await books(account)).toEqual({ coins: 350, bought: [] });
    await fits('preco-mudou');
    await press(page, 'Comprar por 350 guizos');
    await expect(dialog(page).getByRole('status')).toContainText('Colecionador');
    await fits('comprada');
    expect(await books(account)).toEqual({ coins: 15, bought: ['compra:moldura-eclipse:1 -350'] });
    await press(page, 'Voltar à loja');
  });
}
