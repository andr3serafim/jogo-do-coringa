// Duas contas em dois navegadores, no mesmo banco de verdade (`bank-rpc.ts`), para os amigos e para o convite. Quem chama ganha o banco aberto, limpo a cada
// teste, e as portas ligadas.
import { test, type Browser, type Page } from '@playwright/test';
import { Bank } from '../../server/test/bank/bank.ts';
import { bankRpc, inLine, type Rpc } from './bank-rpc.ts';
import { failOnConsoleErrors, mockAccount, type ConsoleGuard } from './helpers.ts';

/** Os tamanhos de tela que o jogo promete. */
export const SIZES = [
  [360, 640],
  [390, 844],
  [1366, 768],
] as const;

export interface Seat {
  page: Page;
  guard: ConsoleGuard;
}

export interface TwoAccounts {
  readonly bank: Bank;
  /** Uma conta com o apelido reservado, como o servidor do jogo o faz. */
  person: (nickname: string, xp?: number) => Promise<string>;
  /** O banco como a conta o chama, sem tela. */
  call: <T = { result: string }>(account: string, name: string, args?: Record<string, unknown>) => Promise<T>;
  codeOf: (account: string) => Promise<string>;
  /** As duas já amigas. */
  befriend: (one: string, two: string) => Promise<void>;
  /** Um navegador só dessa conta. `through` fica entre a tela e o banco. */
  enter: (browser: Browser, account: string, nickname: string, through?: (rpc: Rpc) => Rpc) => Promise<Seat>;
}

export function twoAccounts(): TwoAccounts {
  let bank: Bank;
  test.beforeAll(async () => {
    bank = await Bank.open();
  });
  // Na fila: a página do teste anterior fecha, mas o último pedido dela pode ainda estar no banco, com o papel trocado.
  test.afterAll(() => inLine(bank, () => bank.close()));
  test.beforeEach(() =>
    inLine(bank, async () => {
      await bank.reset();
      for (const key of ['coins_on', 'achievements_on', 'friends_on']) await bank.set(key, 1, '-infinity');
    }),
  );

  const kit: TwoAccounts = {
    get bank() {
      return bank;
    },
    person: (nickname, xp = 3000) =>
      inLine(bank, async () => {
        const id = await bank.account(nickname);
        await bank.give(id, xp);
        const { code } = await bank.as('service_role', 'select public.claim_nickname($1, $2)', [id, nickname]);
        if (code !== undefined) throw new Error(`claim_nickname: ${code}`);
        return id;
      }),
    async call<T>(account: string, name: string, args: Record<string, unknown> = {}) {
      const answer = await bankRpc(bank, account)(name, args);
      if ('code' in answer) throw new Error(`${name}: ${answer.code}`);
      return answer.out as T;
    },
    codeOf: async (account) => (await kit.call<{ code: string }>(account, 'my_friends')).code,
    async befriend(one, two) {
      await kit.call(one, 'ask_friend', { handle: await kit.codeOf(two) });
      const { result } = await kit.call(two, 'ask_friend', { handle: await kit.codeOf(one) });
      if (result !== 'FRIENDS') throw new Error(`ask_friend: ${result}`);
    },
    async enter(browser, account, nickname, through = (rpc) => rpc) {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
      const guard = failOnConsoleErrors(page);
      await page.route('**/api/xp', (route) => route.fulfill({ json: { win: 100, special: 150, final: 300, loss: 20 } }));
      await mockAccount(page, { signedIn: true, nickname, rpc: through(bankRpc(bank, account)) });
      return { page, guard };
    },
  };
  return kit;
}

export const leave = (...seats: Seat[]): Promise<unknown> => Promise.all(seats.map(({ page }) => page.context().close()));

/** O que não cabe: o que passa da borda do painel, o texto cortado, o alvo miúdo e a figura que não chegou. `where`: só naquele pedaço da página. */
export const cut = (page: Page, where = 'html'): Promise<string[]> =>
  page.evaluate((where) => {
    const root = document.querySelector(where)!;
    const found: string[] = [];
    const seen = (part: Element) => {
      const { width, height } = part.getBoundingClientRect();
      return width >= 2 && height >= 2 && part.closest('.sr-only') === null && (part.closest('svg') === null || part.tagName === 'svg');
    };
    for (const box of [root, ...root.querySelectorAll('.menu-painel, dialog[open]')]) {
      if (box === document.documentElement) continue;
      const inside = box.getBoundingClientRect();
      for (const part of box.querySelectorAll('*')) {
        // A janela mora na árvore dentro do painel, mas se mede por ela mesma.
        if (part.closest('dialog') !== box.closest('dialog')) continue;
        const { left, right } = part.getBoundingClientRect();
        if (seen(part) && part.closest('[aria-hidden]') === null && (left < inside.left - 0.5 || right > inside.right + 0.5)) found.push(`passa da borda: ${part.textContent}`);
      }
    }
    for (const part of root.querySelectorAll<HTMLElement>('.am-codigo, .am-nome, .am-acoes, .am-aviso p, .am-enviado p, .lj-titulo, .menu-carimbo')) {
      if (seen(part) && part.scrollWidth > part.clientWidth + 1) found.push(`cortado: ${part.textContent}`);
    }
    for (const part of root.querySelectorAll('button, a[href], summary, label:has(input)')) {
      if (seen(part) && part.getBoundingClientRect().height < 43.5) found.push(`miúdo: ${part.textContent}`);
    }
    for (const image of root.querySelectorAll('img')) if (image.complete && image.naturalWidth === 0) found.push(image.src);
    return found;
  }, where);
