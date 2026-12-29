// O painel de ponta a ponta (`/painel`; painel, §3 e §8), contra as funções do banco de verdade (`bank-rpc.ts`): a carta que vai, é pega e se desfaz, o
// bloqueio, a resposta que se perde, as páginas, quem não administra, e o tamanho das telas nos dois temas.
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { Bank } from '../../server/test/bank/bank.ts';
import { bankRpc, inLine, type Rpc } from './bank-rpc.ts';
import { axe, expectNoHorizontalScroll, failOnConsoleErrors, mockAccount, settled } from './helpers.ts';

const PHONE = { width: 390, height: 844 };
const BOSS = 'Dona do Baralho';
const ZE = 'Zé Trinca';
const WIDE = 'W'.repeat(20);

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

/** Reserva o apelido, como o servidor do jogo o faz. */
async function claim(account: string, nickname: string): Promise<string> {
  const { rows } = await bank.as<{ out: { ok: boolean } }>('service_role', 'select public.claim_nickname($1, $2) as out', [account, nickname]);
  expect(rows[0]?.out.ok, `o apelido ${nickname}`).toBe(true);
  return account;
}
const boss = async (): Promise<string> => claim(await bank.admin(), BOSS);
const person = async (nickname: string): Promise<string> => claim(await bank.account(nickname), nickname);

/** Outra pessoa, no navegador dela, com a conta já aberta. */
async function browserOf(browser: Browser, account: string, nickname: string): Promise<Page> {
  const context = await browser.newContext({ viewport: PHONE });
  const page = await context.newPage();
  await mockAccount(page, { signedIn: true, nickname, rpc: bankRpc(bank, account) });
  return page;
}

const button = (at: Page | Locator, name: string | RegExp): Locator => at.getByRole('button', { name, exact: true });
const players = (page: Page): Locator => page.locator('.pn-lista > li');
/** A linha de uma conta, com a ficha dela. */
const entry = (page: Page, nickname: string): Locator => players(page).filter({ has: page.getByRole('button', { name: new RegExp(`^${nickname}`) }) });
const message = (page: Page): Locator => page.getByRole('textbox', { name: 'Mensagem' });
/** Toca a chave do ovo onde a pessoa toca: no rótulo, que cobre o campo escondido. */
const flipEgg = (page: Page): Promise<void> => page.locator('label').filter({ has: page.getByRole('switch', { name: 'Ovo surpresa' }) }).click();

async function openSheet(page: Page, nickname: string): Promise<Locator> {
  const one = entry(page, nickname);
  await one.getByRole('button', { name: new RegExp(`^${nickname}`) }).click();
  await expect(one.locator('.pn-ficha')).toBeVisible();
  return one;
}

/** Escreve a carta, confirma e manda. */
async function send(page: Page, text: string): Promise<void> {
  await button(page, 'Escrever carta').click();
  await message(page).fill(text);
  await button(page, '100').click();
  await flipEgg(page);
  await button(page, 'Mandar carta').click();
  await expect(page.locator('.pn-pergunta')).toHaveText(`Mandar esta carta a ${ZE}? Vai com 100 guizos e um ovo.`);
  await button(page, 'Sim, mandar').click();
}

test('dois pedidos ao mesmo tempo: cada um responde por quem o fez', async () => {
  const [admin, other] = [bankRpc(bank, await boss()), bankRpc(bank, await person(ZE))];
  const answers = await Promise.all([admin('admin_players', { page: 1 }), other('admin_players', { page: 1 }), admin('my_mail', {}), other('my_mail', {})]);
  expect(answers).toEqual([{ out: expect.objectContaining({ total: 2 }) }, { code: '42501' }, { out: 0 }, { out: 0 }]);
});

test('a história inteira, com duas pessoas: a carta vai, é pega e se desfaz; a conta é bloqueada e volta', async ({ browser }) => {
  const ze = await person(ZE);
  const admin = await browserOf(browser, await boss(), BOSS);
  const other = await browserOf(browser, ze, ZE);
  const guard = failOnConsoleErrors(admin);

  await admin.goto('/painel');
  await expect(admin.getByRole('heading', { name: 'Jogadores (2)' })).toBeVisible();
  const one = await openSheet(admin, ZE);
  await expect(one.locator('.gz-valor')).toHaveText('0 guizos');
  await send(admin, 'Parabéns pelo torneio de sábado!');
  await expect(admin.getByText(`Carta a caminho do correio de ${ZE}.`)).toBeFocused();
  await expect(one.locator('.pn-carta')).toContainText('não lida');

  await other.goto('/');
  await expect(other.getByRole('link', { name: 'Correio, 1 por abrir' })).toBeVisible();
  await other.getByRole('link', { name: /^Correio/ }).click();
  await expect(other.getByText('Parabéns pelo torneio de sábado!')).toBeVisible();
  await button(other, 'Pegar').click();
  await expect(other.locator('.gz-saldo')).toHaveText('100 guizos');

  await admin.reload();
  await openSheet(admin, ZE);
  await expect(one.locator('.pn-carta')).toContainText('presente recebido');
  await expect(one.locator('.pn-linha .gz-valor')).toHaveText('100 guizos');
  await button(one, 'Desfazer').click();
  const undo = admin.getByRole('dialog', { name: 'Desfazer esta carta?' });
  await button(undo, 'Desfazer').click();
  await expect(admin.getByText('Carta desfeita.')).toBeFocused();
  await expect(one.locator('.pn-linha .gz-valor')).toHaveText('0 guizos');
  await expect(one.locator('.pn-carta')).toHaveCount(0);

  await button(one, 'Bloquear conta').click();
  await admin.getByRole('textbox', { name: 'Motivo' }).fill('Ofendeu gente');
  await button(admin.getByRole('dialog'), 'Bloquear').click();
  await expect(admin.getByText('Conta bloqueada.')).toBeFocused();
  await expect(one).toContainText('Bloqueada: Ofendeu gente');
  await other.goto('/correio');
  await expect(other.getByRole('region', { name: 'Sua conta está bloqueada' })).toBeVisible();

  await button(one, 'Desbloquear conta').click();
  await button(admin.getByRole('dialog'), 'Desbloquear').click();
  await expect(admin.getByText('Conta desbloqueada.')).toBeFocused();
  await other.goto('/correio');
  await expect(other.getByText('Nenhuma carta por aqui.')).toBeVisible();

  expect(await inLine(bank, () => bank.query('select account, undone_at is not null as undone from private.letters'))).toEqual([{ account: ze, undone: true }]);
  expect((await inLine(bank, () => bank.wallet(ze))).map(({ reason, coins, items }) => ({ reason, coins, items }))).toEqual([
    { reason: 'GIFT', coins: 100, items: { ovo: 1 } },
    { reason: 'GIFT', coins: -100, items: { ovo: -1 } },
  ]);
  guard.expectClean();
  await admin.context().close();
  await other.context().close();
});

// Sem `failOnConsoleErrors`: o navegador escreve no console o pedido cortado.
for (const [name, next] of [
  ['tentar de novo não manda outra', 'Tentar de novo'],
  ['voltar descobre que ela já foi', 'Voltar'],
] as const) {
  test(`a carta chega ao banco e a resposta se perde: ${name}`, async ({ browser }) => {
    const ze = await person(ZE);
    const account = await boss();
    const admin = await browserOf(browser, account, BOSS);
    const rpc = bankRpc(bank, account);
    await admin.route(
      '**/rest/v1/rpc/admin_send_letter',
      async (route) => {
        expect(await rpc('admin_send_letter', route.request().postDataJSON() as Record<string, unknown>)).toHaveProperty('out.id', ze);
        await route.abort();
      },
      { times: 1 },
    );
    await admin.goto('/painel');
    const one = await openSheet(admin, ZE);
    await send(admin, 'Oi');
    await expect(admin.getByText('Sem resposta. Tentar de novo não manda duas vezes.')).toBeFocused();
    await expect(message(admin)).toHaveValue('Oi');
    await button(admin, next).click();
    await expect(admin.getByText(`Carta a caminho do correio de ${ZE}.`)).toBeFocused();
    await expect(message(admin)).toHaveCount(0);
    await expect(one.locator('.pn-carta')).toHaveCount(1);
    expect(await inLine(bank, () => bank.query('select body, coins, items from private.letters'))).toEqual([{ body: 'Oi', coins: 100, items: { ovo: 1 } }]);
    await admin.context().close();
  });
}

test('o foco vai ao recado assim que o pedido começa, com a janela de confirmar já fechada', async ({ browser }) => {
  await person(ZE);
  const admin = await browserOf(browser, await boss(), BOSS);
  let answer = (): void => undefined;
  const held = new Promise<void>((resolve) => (answer = resolve));
  await admin.route('**/rest/v1/rpc/admin_block', async (route) => {
    await held;
    await route.fallback();
  });
  await admin.goto('/painel');
  const one = await openSheet(admin, ZE);
  await button(one, 'Bloquear conta').click();
  await expect(admin.getByRole('textbox', { name: 'Motivo' })).toBeFocused();
  await admin.keyboard.type('Ofendeu gente');
  await button(admin.getByRole('dialog'), 'Bloquear').click();
  await expect(admin.getByText('Bloqueando…')).toBeFocused();
  await expect(button(one, 'Escrever carta')).toBeDisabled();
  answer();
  await expect(admin.getByText('Conta bloqueada.')).toBeFocused();
  await admin.context().close();
});

test('45 contas em três páginas: ninguém se repete nem some, e trocar de página volta ao alto do bloco', async ({ browser }) => {
  const names = Array.from({ length: 44 }, (_, i) => `Pessoa ${i + 1} da Feira`);
  for (const name of names) await person(name);
  const admin = await browserOf(browser, await boss(), BOSS);
  const guard = failOnConsoleErrors(admin);
  await admin.goto('/painel');
  const block = admin.getByRole('region', { name: 'Jogadores (45)' });
  const pages = admin.getByRole('navigation', { name: 'Páginas' });
  const [previous, next] = [button(pages, 'Anterior'), button(pages, 'Próxima')];
  const seen: string[] = [];
  for (const [at, range] of ['1 a 20 de 45', '21 a 40 de 45', '41 a 45 de 45'].entries()) {
    if (at > 0) {
      await next.click();
      await expect(pages.getByRole('status')).toHaveText(range);
      await expect(block).toBeFocused();
      const top = (await block.boundingBox())!.y;
      expect(top, 'o alto do bloco, na tela').toBeGreaterThanOrEqual(0);
      expect(top, 'o alto do bloco, na tela').toBeLessThan(PHONE.height / 2);
    }
    await expect(pages.getByRole('status')).toHaveText(range);
    if (at === 0) await expect(previous).toBeDisabled();
    else await expect(previous).toBeEnabled();
    if (at === 2) await expect(next).toBeDisabled();
    else await expect(next).toBeEnabled();
    seen.push(...(await admin.locator('.pn-linha > span > b').allTextContents()));
  }
  expect([...seen].sort()).toEqual([...names, BOSS].sort());
  await previous.click();
  await expect(pages.getByRole('status')).toHaveText('21 a 40 de 45');
  guard.expectClean();
  await admin.context().close();
});

test.describe('quem não administra', () => {
  /** A tela inteira, letra por letra, e o nome da aba. */
  async function screenAt(page: Page, path: string): Promise<string[]> {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    return [await page.title(), await page.locator('#root').innerHTML()];
  }

  test('a conta comum: o banco recusa, e a tela é a de um endereço inventado', async ({ page }) => {
    const rpc = bankRpc(bank, await person(ZE));
    const answers: unknown[] = [];
    const spy: Rpc = async (name, args) => {
      const answer = await rpc(name, args);
      if (name.startsWith('admin_')) answers.push([name, answer]);
      return answer;
    };
    await mockAccount(page, { signedIn: true, nickname: ZE, rpc: spy });
    const invented = await screenAt(page, '/barraca-que-nao-existe');
    expect(answers).toEqual([]);
    expect(await screenAt(page, '/painel')).toEqual(invented);
    expect(answers).toEqual([['admin_players', { code: '42501' }]]);
  });

  test('o convidado: a mesma tela, e nenhum pedido ao banco', async ({ page }) => {
    const { calls } = await mockAccount(page);
    const invented = await screenAt(page, '/barraca-que-nao-existe');
    expect(await screenAt(page, '/painel')).toEqual(invented);
    expect(calls).toEqual([]);
  });
});

/** Nada passa das bordas de `box`, nem por dentro dela. */
async function expectInside(box: Locator): Promise<void> {
  const outside = await box.evaluate((el) => {
    const edge = el.getBoundingClientRect();
    return [...el.querySelectorAll<HTMLElement>('*')]
      .filter((each) => {
        const { left, right, width } = each.getBoundingClientRect();
        return width > 1 && (left < edge.left - 0.5 || right > edge.right + 0.5);
      })
      .map((each) => each.outerHTML.slice(0, 120));
  });
  expect(outside, 'passa da largura').toEqual([]);
  expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth), 'rolagem lateral por dentro').toBeLessThanOrEqual(0);
}

/** O menor espaço entre o texto e a borda de dentro, dos dois lados, de todos os botões. */
const narrowest = (buttons: Locator): Promise<number> =>
  buttons.evaluateAll((all) =>
    Math.min(
      ...all.map((each) => {
        const range = document.createRange();
        range.selectNodeContents(each);
        return (each.clientWidth - range.getBoundingClientRect().width) / 2;
      }),
    ),
  );

test.describe('o tamanho', () => {
  /** O pior de cada coisa: 20 letras W, a mensagem e o motivo sem um espaço, a conta sem apelido, e os números grandes. */
  async function crowdedBank(): Promise<string> {
    const wide = await bank.account(WIDE);
    await bank.give(wide, 60_000);
    await claim(wide, WIDE);
    await bank.query(`select private.deliver($1, 'autor:teste', 'GIFT', 123456)`, [wide]);
    await bank.receipt(wide, { endedAt: '2026-12-20T12:00:00Z' });
    const quiet = await bank.account();
    const account = await boss();
    const rpc = bankRpc(bank, account);
    const letters = [
      { letter: crypto.randomUUID(), body: 'W'.repeat(300), coins: 1000, items: { ovo: 1 } },
      { letter: crypto.randomUUID(), body: 'Parabéns pelo torneio de sábado!', coins: 0, items: {} },
    ];
    for (const each of letters) expect(await rpc('admin_send_letter', { player: wide, ...each })).toHaveProperty('out');
    expect(await rpc('admin_block', { player: quiet, reason: 'W'.repeat(100) })).toHaveProperty('out');
    await bank.query(`insert into private.visits (day, signed, total) select private.game_day(now()), s, 45678 from unnest(array[true, false]) as s`);
    return account;
  }

  for (const theme of ['green', 'pink'] as const) {
    test(`a lista, a ficha, a carta e as janelas cabem no celular e no PC, e passam no axe: fundo ${theme}`, async ({ page }) => {
      const guard = failOnConsoleErrors(page);
      await mockAccount(page, { signedIn: true, nickname: BOSS, rpc: bankRpc(bank, await crowdedBank()) });
      await page.goto('/');
      if (theme === 'pink') await button(page, 'Fundo verde').click();
      await expect(page.locator('main.menu')).toHaveAttribute('data-tema', theme);
      for (const [width, height] of [
        [360, 640],
        [390, 844],
        [1366, 768],
      ] as const) {
        const check = async (dialog?: Locator): Promise<void> => {
          await settled(page);
          await expectNoHorizontalScroll(page);
          await expectInside(dialog ?? page.locator('.menu-painel'));
          await axe(page);
        };
        await page.setViewportSize({ width, height });
        await page.goto('/painel');
        await expect(players(page)).toHaveCount(3);
        await check();

        await openSheet(page, 'Sem apelido');
        await expect(button(page, 'Desbloquear conta')).toBeVisible();
        await check();

        const one = await openSheet(page, WIDE);
        await expect(one.locator('.pn-carta')).toHaveCount(2);
        await check();

        await button(one, 'Escrever carta').click();
        await message(page).fill('W'.repeat(300));
        await page.getByRole('textbox', { name: 'Guizos de presente' }).fill('1000');
        await flipEgg(page);
        await check();
        expect(await narrowest(page.locator('.pn-atalhos button')), 'o respiro dos atalhos, em px').toBeGreaterThanOrEqual(4);
        await button(page, 'Mandar carta').click();
        await expect(page.locator('.pn-pergunta')).toBeFocused();
        await check();
        await button(page, 'Voltar').click();
        await button(page, 'Cancelar').click();
        await expect(button(one, 'Escrever carta')).toBeFocused();

        await button(one, 'Bloquear conta').click();
        const why = page.getByRole('dialog', { name: `Bloquear ${WIDE}?` });
        await expect(why.getByRole('textbox', { name: 'Motivo' })).toBeFocused();
        await why.getByRole('textbox', { name: 'Motivo' }).fill('W'.repeat(100));
        await check(why);
        await page.keyboard.press('Escape');
        await expect(why).toHaveCount(0);
        await expect(button(one, 'Bloquear conta')).toBeFocused();

        await button(page, 'Histórico').click();
        const history = page.getByRole('dialog', { name: 'Histórico' });
        await expect(history.getByRole('group', { name: 'Período' })).toContainText('91.356');
        await check(history);
        await button(history, 'Fechar').click();
        await expect(button(page, 'Histórico')).toBeFocused();
      }
      guard.expectClean();
    });
  }

  test('no celular, o selo e a data não encostam no saldo, e o apelido não parte no meio', async ({ page }) => {
    const account = await boss();
    for (const name of ['Caju', 'Maré de Paus']) {
      const rich = await person(name);
      await bank.query(`select private.deliver($1, 'autor:teste', 'GIFT', 129106)`, [rich]);
      if (name === 'Caju') expect(await bankRpc(bank, account)('admin_block', { player: rich, reason: 'Ofendeu gente' })).toHaveProperty('out');
      else await bank.receipt(rich, { endedAt: '2026-12-20T12:00:00Z' });
    }
    await mockAccount(page, { signedIn: true, nickname: BOSS, rpc: bankRpc(bank, account) });
    for (const [width, height] of [
      [360, 640],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/painel');
      await expect(players(page)).toHaveCount(3);
      await settled(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      for (const name of ['Caju', 'Maré de Paus']) {
        const { gap, lines } = await entry(page, name)
          .locator('.pn-linha')
          .evaluate((row) => {
            const text = (node: Node): Range => {
              const range = document.createRange();
              range.selectNodeContents(node);
              return range;
            };
            const digits = text(row.querySelector('.gz-valor')!.firstChild!).getBoundingClientRect();
            const beside = (row.querySelector('.pn-selo') ?? text(row.querySelector('small')!)).getBoundingClientRect();
            return { gap: digits.left - beside.right, lines: text(row.querySelector('b')!.firstChild!).getClientRects().length };
          });
        expect.soft(gap, `${name} a ${width} px: o vão até os dígitos do saldo`).toBeGreaterThanOrEqual(4);
        expect.soft(lines, `${name} a ${width} px: as linhas do apelido`).toBe(1);
      }
    }
  });

  test('em 360 × 520, a janela do histórico cabe na tela e rola por dentro até o fim', async ({ page }) => {
    await mockAccount(page, { signedIn: true, nickname: BOSS, rpc: bankRpc(bank, await crowdedBank()) });
    await page.setViewportSize({ width: 360, height: 520 });
    await page.goto('/painel');
    await button(page, 'Histórico').click();
    const history = page.getByRole('dialog', { name: 'Histórico' });
    const foot = history.getByText('Os acessos contam também quem joga sem conta.');
    await expect(foot).toBeAttached();
    await settled(page);
    const box = (await history.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(520);
    await expect(foot).not.toBeInViewport();
    const before = await page.evaluate(() => window.scrollY);
    await history.hover();
    await page.mouse.wheel(0, 2_000);
    await expect(foot).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expectInside(history);
  });
});
