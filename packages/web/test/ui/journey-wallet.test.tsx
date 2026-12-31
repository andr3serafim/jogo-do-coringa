// A Jornada com os guizos ligados (progressão, E3): o saldo, a Carta do dia, a mochila, de onde vieram os guizos e quanto cada fim paga. E com as
// conquistas ligadas (E4): o painel delas.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import { DEFAULT_PREFS, savePrefs } from '../../src/model/storage.ts';
import type { Progress } from '../../src/model/progress.ts';
import { FLIP_MS } from '../../src/ui/coins/DailyCard.tsx';
import { MenuThemeProvider } from '../../src/ui/menu/menu-theme.tsx';
import Journey from '../../src/ui/screens/Journey.tsx';
import { bankAnswer, won } from '../achievements-fixtures.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { dailyCard, FRAME, move, prize, SHOP, walletOf } from '../wallet-fixtures.ts';
import { fakeAccount, flush, sessionOf, type AccountOptions } from './account-harness.tsx';
import { memoryStore, seriousViolations } from './support.tsx';

const table = { win: 100, special: 150, final: 300, loss: 20 };
const on = (extra: Partial<Progress> = {}) => progressOfLevel9({ coins: 467, card: { open: true, turned: 9 }, ...extra });

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => void vi.useRealTimers());

async function setup({ reduceMotion = false, ...options }: AccountOptions & { reduceMotion?: boolean } = {}) {
  const store = memoryStore();
  savePrefs(store, { ...DEFAULT_PREFS, reduceMotion });
  const fake = fakeAccount({ progress: on(), wallet: walletOf(), ...options });
  const { wrapper: Account } = fake;
  const loadTable = () => Promise.resolve(table);
  const view = render(
    <Account>
      <MenuThemeProvider store={store}>
        <Journey loadTable={loadTable} />
      </MenuThemeProvider>
    </Account>,
  );
  const wait = (ms = 0) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
      await flush();
    });
  await wait();
  return { ...fake, ...view, wait, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}

const panel = (name: string) => screen.getByRole('region', { name });
const panels = () => screen.getAllByRole('region').map((each) => each.getAttribute('aria-label'));
const texts = (name: string) => within(panel(name)).getAllByRole('listitem').map((item) => item.textContent);
const balance = () => document.querySelector('.gz-saldo');
const bag = () => document.querySelector('.mo-guizos');

describe('a Jornada com os guizos', () => {
  it('põe a Carta no alto, o saldo ao lado do Início e a mochila depois do nível', async () => {
    const { container } = await setup();
    expect(panels()).toEqual(['Carta do dia', 'Seu nível', 'Mochila', 'Patentes', 'Últimas partidas', 'Quanto vale']);
    expect(screen.getByText('Nível, guizos e Carta do dia')).toBeInTheDocument();
    expect(balance()).toHaveTextContent('467 guizos');
    expect(bag()).toHaveTextContent('467guizos');
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('virar a carta sobe os dois saldos juntos, até o valor do banco', async () => {
    const after = walletOf({ coins: 472, card: dailyCard(10, false), log: [move({ reason: 'CARD', card: 10, won: null, coins: 5 })] });
    const m = await setup({ turn: { card: { number: 10, ...prize(5) }, wallet: after } });
    await m.user.click(screen.getByRole('button', { name: 'Virar a carta' }));
    await m.wait();
    expect(balance()).toHaveTextContent('467 guizos');
    await m.wait(FLIP_MS);
    await m.wait(100);
    // No meio da subida, os dois dizem o mesmo número.
    const midway = Number(balance()?.querySelector('b')?.textContent);
    expect(midway).toBeGreaterThan(467);
    expect(midway).toBeLessThan(472);
    expect(bag()?.querySelector('b')).toHaveTextContent(String(midway));
    await m.wait(1_000);
    expect(balance()).toHaveTextContent('472 guizos');
    expect(bag()).toHaveTextContent('472guizos');
    expect(balance()).toHaveAttribute('data-tine');
    expect(within(panel('Mochila')).getByText('Carta do dia')).toBeInTheDocument();
  });

  it('com menos movimento, a carta e os dois saldos trocam na hora', async () => {
    const after = walletOf({ coins: 472, card: dailyCard(10, false) });
    const m = await setup({ reduceMotion: true, turn: { card: { number: 10, ...prize(5) }, wallet: after } });
    expect(document.querySelector('.menu')).toHaveAttribute('data-movimento-reduzido');
    await m.user.click(screen.getByRole('button', { name: 'Virar a carta' }));
    await m.wait();
    expect(panel('Carta do dia')).toHaveTextContent('+5 guizos. Volte amanhã');
    expect(balance()).toHaveTextContent('472 guizos');
    expect(bag()).toHaveTextContent('472guizos');
  });

  it('a mochila mostra os itens que a web conhece', async () => {
    await setup({ wallet: walletOf({ items: { ovo: 2, broa: 3, ...FRAME } }) });
    const items = [...document.querySelectorAll('.mo-itens li')].map((item) => item.textContent);
    expect(items).toEqual(['467guizos', 'Ovo surpresa × 2Por enquanto, fechado.', 'Moldura do AlmanaqueNa sua coleção.']);
  });

  it('na mochila, a moldura e o título em uso dizem isso', async () => {
    const items = { ovo: 1, ...FRAME, 'moldura-casa': 1, 'titulo-cem-risos': 1, 'titulo-cara-de-pau': 1 };
    await setup({ progress: on({ worn: { frame: 'moldura-almanaque', title: 'titulo-cara-de-pau' } }), wallet: walletOf({ items }) });
    expect([...document.querySelectorAll('.mo-itens li')].slice(1).map((item) => item.textContent)).toEqual([
      'Ovo surpresaPor enquanto, fechado.',
      'Moldura da CasaNa sua coleção.',
      'Moldura do AlmanaqueEm uso.',
      'Título “Cara de Pau”Em uso.',
      'Título “Cem Risos”Na sua coleção.',
    ]);
  });

  it('sem itens nem movimentos, diz o que vai aparecer ali', async () => {
    await setup({ wallet: walletOf({ coins: 0, items: { broa: 1 }, log: [] }) });
    expect(panel('Mochila')).toHaveTextContent('Os prêmios que não são guizos também ficam aqui.');
    expect(panel('Mochila')).not.toHaveTextContent('Por onde andaram os guizos');
  });

  it('por onde andaram os guizos: nome, hora e valor; o que só deu item fica fora, menos o presente das cartas', async () => {
    const at = new Date().toISOString();
    const log = [
      move({ at, coins: 13 }),
      move({ at, won: false, coins: 2 }),
      move({ at, reason: 'CARD', card: 9, won: null, coins: 3 }),
      move({ at, reason: 'LEVEL', level: 9, won: null, coins: 20 }),
      move({ at, reason: 'LEVEL', level: 5, won: null, coins: 0, items: { ovo: 1 } }),
      move({ at, reason: 'GIFT', won: null, coins: -50 }),
      move({ at, reason: 'GIFT', won: null, coins: 0, items: { ovo: 1 } }),
      move({ at, reason: 'GIFT', won: null, coins: 30, items: { ovo: 1 } }),
      move({ at, reason: 'GIFT', won: null, coins: 0, items: { ovo: -1 } }),
      move({ at, reason: 'GIFT', won: null, coins: 0, items: { broa: 1 } }),
      move({ at, reason: 'BUY', won: null, coins: -300, items: { 'moldura-eclipse': 1 } }),
    ];
    await setup({ wallet: walletOf({ log }) });
    expect(document.querySelector('.mo-extrato summary')).toHaveTextContent('Por onde andaram os guizos');
    const lines = [...document.querySelectorAll('.mo-extrato li')].map((item) => item.textContent?.replace(/\d+h\d\d/, 'HORA'));
    expect(lines).toEqual([
      'VitóriaHoje, HORA+13 guizos',
      'DerrotaHoje, HORA+2 guizos',
      'Carta do diaHoje, HORA+3 guizos',
      'Nível 9Hoje, HORA+20 guizos',
      'AcertoHoje, HORA−50 guizos',
      'Presente: Ovo surpresaHoje, HORA',
      'Presente: Ovo surpresaHoje, HORA+30 guizos',
      'Acerto: Ovo surpresaHoje, HORA',
      'Compra: Moldura do EclipseHoje, HORA−300 guizos',
    ]);
    // O que saiu, em vermelho.
    expect([...document.querySelectorAll('.mo-extrato li[data-saiu]')].map((item) => item.querySelector('b')!.textContent)).toEqual(['Acerto', 'Compra: Moldura do Eclipse']);
  });

  it('o próximo nível diz o que dá', async () => {
    const first = await setup();
    expect(panel('Seu nível')).toHaveTextContent('Ao chegar ao nível 10+100 guizos');
    first.unmount();
    await setup({ wallet: walletOf({ nextLevel: { level: 5, ...prize(50, { ovo: 1 }) } }) });
    expect(panel('Seu nível')).toHaveTextContent('Ao chegar ao nível 5+50 guizosOvo surpresa');
  });

  it('cada partida e cada fim com os dois valores', async () => {
    const endedAt = new Date().toISOString();
    await setup({ progress: on({ games: [xpGame({ endedAt, coins: 13 }), xpGame({ endedAt, gameNo: 2, reason: 'LEFT', xp: -50, fullXp: -50 })] }) });
    const [first, second] = texts('Últimas partidas');
    expect(first).toMatch(/\+100 XP\+13 guizos$/);
    expect(second).toMatch(/−50 XP$/);
    expect(texts('Quanto vale')).toEqual([
      'Vitória+100 XP+10 guizos',
      'Com golpe especial+150 XP+10 guizos',
      'Com o Juízo Final+300 XP+10 guizos',
      'Derrota até o fim+20 XP+2 guizos',
    ]);
    expect(panel('Quanto vale')).toHaveTextContent('Na vitória, mais 1 guizo a cada 100 de vida que sobrar.');
  });
});

describe('quando a carteira não vem', () => {
  it('o nível aparece logo, e a Carta espera no lugar dela', async () => {
    const m = await setup();
    m.unmount();
    const fake = fakeAccount({ progress: on() });
    fake.auth.wallet.mockReturnValue(new Promise(() => undefined));
    const { wrapper: Account } = fake;
    render(
      <Account>
        <Journey />
      </Account>,
    );
    await m.wait();
    expect(panels().slice(0, 2)).toEqual(['Carta do dia', 'Seu nível']);
    expect(panel('Carta do dia')).toHaveTextContent('Buscando os seus guizos…');
    expect(within(panel('Carta do dia')).queryAllByRole('listitem')).toEqual([]);
    expect(balance()).toBeNull();
  });

  it('sem resposta, diz que nada se perdeu e tenta de novo; o resto da tela fica', async () => {
    const m = await setup({ wallet: null });
    expect(panel('Carta do dia')).toHaveTextContent('Não deu para buscar os seus guizos agora. O que você ganhou está guardado.');
    expect(panels()).toEqual(['Carta do dia', 'Seu nível', 'Patentes', 'Últimas partidas', 'Quanto vale']);
    expect(balance()).toBeNull();
    // Quanto cada fim paga vem na carteira: sem ela, fica o XP, escrito como nas partidas.
    expect(panel('Quanto vale').querySelector('.jornada-valor .sr-only')).toBeNull();
    expect(texts('Quanto vale')[0]).toBe('Vitória+100 XP');
    m.auth.wallet.mockResolvedValue(walletOf());
    await m.user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await m.wait();
    expect(balance()).toHaveTextContent('467 guizos');
  });

  it('com os guizos desligados, a tela é a de sempre, e ninguém pergunta por eles', async () => {
    const { auth } = await setup({ progress: progressOfLevel9() });
    expect(panels()).toEqual(['Seu nível', 'Patentes', 'Últimas partidas', 'Quanto vale']);
    expect(document.querySelector('.menu')).not.toHaveTextContent(/guizo/i);
    expect(auth.wallet).not.toHaveBeenCalled();
  });

  it('só com a Carta desligada, ela some, e o saldo e a mochila ficam', async () => {
    await setup({ progress: on({ card: null }), wallet: walletOf({ card: null }) });
    expect(panels()).toEqual(['Seu nível', 'Mochila', 'Patentes', 'Últimas partidas', 'Quanto vale']);
    expect(screen.getByText('Nível e guizos')).toBeInTheDocument();
    expect(balance()).toHaveTextContent('467 guizos');
  });

  it('com a Carta desligada e sem resposta, o aviso vem com o nome da mochila', async () => {
    await setup({ progress: on({ card: null }), wallet: null });
    expect(panel('Mochila')).toHaveTextContent('Não deu para buscar os seus guizos agora.');
  });
});

describe('as conquistas', () => {
  const withThem = (extra: Partial<Progress> = {}) => on({ achievements: true, ...extra });
  const daysAgo = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(12, 0, 0, 0);
    return date.toISOString();
  };
  const latest = () => within(panel('Conquistas')).queryAllByRole('listitem').map((item) => item.textContent);
  const retry = () => within(panel('Conquistas')).getByRole('button', { name: 'Tentar de novo' });

  it('o painel fica entre o nível e a mochila, com as três últimas, o placar e o caminho para todas', async () => {
    const old = daysAgo(40);
    const { container } = await setup({
      progress: withThem(),
      achievements: bankAnswer({ estreia: [daysAgo(60)], 'quatro-na-mesa': [old, old, daysAgo(1)], 'juizo-final': [daysAgo(0)], armadilheiro: [old] }),
    });
    expect(panels()).toEqual(['Carta do dia', 'Seu nível', 'Conquistas', 'Mochila', 'Patentes', 'Últimas partidas', 'Quanto vale']);
    expect(screen.getByText('Nível, conquistas e Carta do dia')).toBeInTheDocument();
    const date = new Date(old);
    const day = `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
    expect(latest()).toEqual(['Juízo FinalMedalha de ouroHoje', 'Quatro na mesaMedalha de ouroOntem', `ArmadilheiroMedalha de bronze${day}`]);
    expect(panel('Conquistas').querySelector('.cq-conta')).toHaveTextContent(/^6 de 54$/);
    expect(within(panel('Conquistas')).getByRole('link', { name: 'Ver todas' })).toHaveAttribute('href', '/conquistas');
    vi.useRealTimers();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('com uma ou duas, só elas, e as colunas são quantas houver', async () => {
    const columns = () => panel('Conquistas').querySelector('.cq-ultimas');
    const first = await setup({ progress: withThem(), achievements: bankAnswer({ estreia: [daysAgo(0)] }) });
    expect(latest()).toEqual(['EstreiaMedalha de bronzeHoje']);
    expect(columns()).toHaveAttribute('data-quantas', '1');
    expect(panel('Conquistas')).toHaveTextContent('1 de 54');
    first.unmount();
    await setup({ progress: withThem(), achievements: bankAnswer({ estreia: [daysAgo(1)], muralha: [daysAgo(0)] }) });
    expect(latest()).toEqual(['MuralhaMedalha de bronzeHoje', 'EstreiaMedalha de bronzeOntem']);
    expect(columns()).toHaveAttribute('data-quantas', '2');
  });

  it('sem nenhuma, diz como vem a primeira', async () => {
    await setup({ progress: withThem(), achievements: bankAnswer() });
    expect(latest()).toEqual([]);
    expect(panel('Conquistas')).toHaveTextContent('Nenhuma medalha ainda. A primeira sai quando você terminar uma partida online.');
    expect(panel('Conquistas')).toHaveTextContent('0 de 54');
    expect(within(panel('Conquistas')).getByRole('link', { name: 'Ver todas' })).toBeInTheDocument();
  });

  it('enquanto elas não vêm, o painel já está no lugar', async () => {
    const m = await setup();
    m.unmount();
    const fake = fakeAccount({ progress: withThem(), wallet: walletOf() });
    fake.auth.achievements.mockReturnValue(new Promise(() => undefined));
    render(<Journey />, { wrapper: fake.wrapper });
    await m.wait();
    expect(panels().slice(0, 4)).toEqual(['Carta do dia', 'Seu nível', 'Conquistas', 'Mochila']);
    expect(within(panel('Conquistas')).getByRole('status')).toHaveTextContent('Buscando as suas conquistas…');
    expect(within(panel('Conquistas')).queryAllByRole('listitem')).toEqual([]);
    expect(within(panel('Conquistas')).getByRole('link', { name: 'Ver todas' })).toBeInTheDocument();
  });

  it('sem resposta, só o painel diz, e o resto da Jornada segue', async () => {
    const m = await setup({ progress: withThem(), achievements: 'torta' });
    expect(panel('Conquistas')).toHaveTextContent('Não deu para buscar as suas conquistas agora. O que você ganhou está guardado.');
    expect(panels()).toEqual(['Carta do dia', 'Seu nível', 'Conquistas', 'Mochila', 'Patentes', 'Últimas partidas', 'Quanto vale']);
    m.auth.achievements.mockResolvedValue(bankAnswer({ estreia: [daysAgo(0)] }));
    await m.user.click(retry());
    await m.wait();
    expect(latest()).toEqual(['EstreiaMedalha de bronzeHoje']);
    expect(m.auth.wallet).toHaveBeenCalledTimes(1);
  });

  it('desligadas, nem painel nem pedido; desligadas no caminho, o painel sai', async () => {
    const first = await setup({ achievements: bankAnswer() });
    expect(panels()).not.toContain('Conquistas');
    expect(first.auth.achievements).not.toHaveBeenCalled();
    first.unmount();
    await setup({ progress: withThem(), achievements: null });
    expect(panels()).toEqual(['Carta do dia', 'Seu nível', 'Mochila', 'Patentes', 'Últimas partidas', 'Quanto vale']);
  });

  describe('depois da carta que deu uma', () => {
    const at = new Date().toISOString();
    const after = walletOf({
      coins: 507,
      card: dailyCard(7, false),
      log: [
        move({ at, reason: 'ACHIEVEMENT', achievement: { id: 'da-casa', step: 1 }, won: null, coins: 10 }),
        move({ at, reason: 'CARD', card: 7, won: null, coins: 30 }),
      ],
    });
    const seventh = { card: { number: 7, ...prize(30) }, wallet: after, achievements: [won('da-casa', 10)] };
    const before = bankAnswer({ estreia: [daysAgo(1)] });
    const withHouse = bankAnswer({ estreia: [daysAgo(1)], 'da-casa': [daysAgo(0)] });
    const notice = () => panel('Carta do dia').querySelector('.cq-aviso');
    const turnIt = async (options: AccountOptions = {}) => {
      const m = await setup({ progress: withThem(), wallet: walletOf({ card: dailyCard(6, true) }), achievements: before, turn: seventh, ...options });
      await m.user.click(screen.getByRole('button', { name: 'Virar a carta' }));
      await m.wait();
      return m;
    };

    it('o painel pergunta de novo quando ela acaba de girar, e o aviso, o saldo, o extrato e ele dizem o mesmo', async () => {
      const m = await turnIt();
      expect(m.auth.achievements).toHaveBeenCalledTimes(1);
      let answer: (value: unknown) => void = () => undefined;
      m.auth.achievements.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      await m.wait(FLIP_MS);
      expect(m.auth.achievements).toHaveBeenCalledTimes(2);
      // Até a resposta, o painel velho fica à vista.
      expect(notice()).toHaveTextContent('Da casa+10 guizos');
      expect(latest()).toEqual(['EstreiaMedalha de bronzeOntem']);
      answer(withHouse);
      await m.wait(1_100);
      expect(latest()).toEqual(['Da casaMedalha de bronzeHoje', 'EstreiaMedalha de bronzeOntem']);
      expect(panel('Conquistas').querySelector('.cq-conta')).toHaveTextContent(/^2 de 54$/);
      expect(balance()).toHaveTextContent('507 guizos');
      expect(bag()).toHaveTextContent('507guizos');
      const lines = [...document.querySelectorAll('.mo-extrato li')].map((item) => item.textContent?.replace(/\d+h\d\d/, 'HORA'));
      expect(lines).toEqual(['Conquista: Da casaHoje, HORA+10 guizos', 'Carta do diaHoje, HORA+30 guizos']);
      expect(m.auth.wallet).toHaveBeenCalledTimes(1);
    });

    it('sem resposta, o painel velho fica', async () => {
      const m = await turnIt();
      m.auth.achievements.mockRejectedValue(new Error('sem rede'));
      await m.wait(FLIP_MS);
      expect(m.auth.achievements).toHaveBeenCalledTimes(2);
      expect(latest()).toEqual(['EstreiaMedalha de bronzeOntem']);
    });

    it('a que outro aparelho virou noutro dia não se comemora, mas o painel pergunta de novo: o extrato já a traz', async () => {
      const m = await turnIt({ turn: { ...seventh, wallet: { ...after, card: dailyCard(7, true) } } });
      expect(notice()).toBeNull();
      expect(document.querySelector('.mo-extrato')).toHaveTextContent('Conquista: Da casa');
      expect(m.auth.achievements).toHaveBeenCalledTimes(2);
    });

    it('sem medalha, ou com as conquistas desligadas, ninguém pergunta', async () => {
      const none = await turnIt({ turn: { ...seventh, achievements: [] } });
      await none.wait(FLIP_MS);
      expect(none.auth.achievements).toHaveBeenCalledTimes(1);
      none.unmount();
      const off = await turnIt({ progress: on() });
      await off.wait(FLIP_MS);
      expect(off.auth.achievements).not.toHaveBeenCalled();
    });
  });

  it('no extrato, a conquista vem com o nome; a que esta página não conhece, só "Conquista"; a que só deu o título fica fora', async () => {
    const at = new Date().toISOString();
    const paid = (id: string, coins: number, items = {}) => move({ at, reason: 'ACHIEVEMENT', achievement: { id, step: 1 }, won: null, coins, items });
    await setup({
      progress: withThem(),
      achievements: bankAnswer(),
      wallet: walletOf({ items: { 'titulo-cem-risos': 1 }, log: [paid('quatro-na-mesa', 60), paid('inventada', 5), paid('riso-solto', 0, { 'titulo-cem-risos': 1 })] }),
    });
    const lines = [...document.querySelectorAll('.mo-extrato li')].map((item) => item.textContent?.replace(/\d+h\d\d/, 'HORA'));
    expect(lines).toEqual(['Conquista: Quatro na mesaHoje, HORA+60 guizos', 'ConquistaHoje, HORA+5 guizos']);
    const items = [...document.querySelectorAll('.mo-itens li')];
    expect(items.map((item) => item.textContent)).toEqual(['467guizos', 'Título “Cem Risos”Na sua coleção.']);
    expect(items[1]!.querySelector('img')?.src).toMatch(/titulo/);
  });
});

describe('as portas da coleção e da loja', () => {
  const doors = (name: string) => screen.queryByRole('navigation', { name });
  const links = (nav: HTMLElement) => within(nav).getAllByRole('link').map((link) => [link.getAttribute('href'), link.textContent]);

  it('com a loja fechada, só a da coleção, depois do nível', async () => {
    await setup();
    expect(links(doors('Coleção')!)).toEqual([['/colecao', 'ColeçãoO que você usa']]);
    expect(panel('Seu nível').nextElementSibling).toBe(doors('Coleção'));
    expect(document.querySelector('a[href="/loja"]')).toBeNull();
  });

  it('com ela aberta, as duas', async () => {
    const { container } = await setup({ progress: on({ shop: true }), wallet: walletOf({ shop: SHOP }) });
    expect(links(doors('Loja e coleção')!)).toEqual([['/loja', 'LojaMolduras e títulos'], ['/colecao', 'ColeçãoO que você usa']]);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('sem os guizos, ou com a conta bloqueada, nenhuma', async () => {
    const off = await setup({ progress: progressOfLevel9({ shop: true }) });
    expect(document.querySelector('.lj-portas')).toBeNull();
    off.unmount();
    await setup({ blocked: true });
    expect(document.querySelector('.lj-portas')).toBeNull();
  });
});

it('trocar de conta não mostra o saldo da outra', async () => {
  const m = await setup();
  expect(balance()).toHaveTextContent('467 guizos');
  m.auth.progress.mockResolvedValue(on({ coins: 5 }));
  m.auth.wallet.mockReturnValue(new Promise(() => undefined));
  await act(async () => {
    const detach = m.controller.attach(window);
    m.store.set(ACCOUNT_KEY, sessionOf('u2'));
    window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
    detach();
    await flush();
  });
  await m.wait(20);
  expect(panel('Seu nível')).toBeInTheDocument();
  expect(balance()).toBeNull();
  expect(document.querySelector('.menu')).not.toHaveTextContent('467');
});
