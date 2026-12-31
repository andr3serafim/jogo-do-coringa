// O XP no fim da partida online (progressão, §3.6; o do treino está em `training-xp.test.tsx`): a mesa inteira sobre uma sessão de verdade, com o banco de mentira. O painel nunca espera por ele.
import type { GameResult, PlayerId } from '@coringa/engine';
import type { Outcome, RoomMessage, XpTable } from '@coringa/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_WAITS_MS, progressOf } from '../../src/app/progress.ts';
import type { Progress, Won, XpGame } from '../../src/model/progress.ts';
import { loadSeat, saveSeat } from '../../src/model/storage.ts';
import { LEVEL_UP, XP_GROWTH } from '../../src/model/xp-growth.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { won } from '../achievements-fixtures.ts';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
import { prize } from '../wallet-fixtures.ts';
import { cleanup, connect, seatOf, THEIRS } from './anim-harness.tsx';
import { fakeAccount, flush } from './account-harness.tsx';
import { CODE, roomMessage, seat, seriousViolations } from './support.tsx';

const TABLE: XpTable = { win: 100, special: 150, final: 300, loss: 20 };
const win = (winner: PlayerId): GameResult => ({ kind: 'WIN', winner, reason: 'HP' });

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

interface Options {
  signedIn?: boolean;
  /** De quem o assento guardado diz que é; `'none'`: um assento de antes, que não diz. */
  owner?: string | null | 'none';
  /** O nível que o servidor pôs no assento; `null`: não disse. */
  level?: number | null;
  table?: XpTable | null;
  reduceMotion?: boolean;
}

function mount({ signedIn = true, owner = 'u1', level = 9, table = TABLE, reduceMotion = false }: Options = {}) {
  const m = connect(THEIRS, { prefs: { reduceMotion } });
  const account = fakeAccount({ signedIn });
  saveSeat(account.store, CODE, { ...seat(), ...(owner === 'none' ? {} : { owner }) });
  const seats: RoomMessage['seats'] = [{ ...seatOf('p1', 'Bia'), ...(level === null ? {} : { level }) }, seatOf('p2', 'Caio')];
  const loadXpTable = vi.fn(() => Promise.resolve(table));
  const view = render(<PlayTable session={m.session} store={account.store} loadXpTable={loadXpTable} onNewRoom={() => undefined} />, {
    wrapper: account.wrapper,
  });
  const answers = (progress: Partial<Progress>) => account.auth.progress.mockResolvedValue(progressOfLevel9(progress));
  const finish = async (extra: Partial<Outcome> = {}) => {
    const outcome: Outcome = { gameNo: 1, result: win('p1'), cause: 'NORMAL', finalBlow: 'ATTACK', ...extra };
    await act(async () => {
      m.connection.emitRoom(roomMessage({ status: 'FINISHED', seats, gameNo: outcome.gameNo, outcome }));
      await flush();
    });
  };
  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
      await flush();
    });
  };
  const ask = (times: number) => wait(GAME_WAITS_MS.slice(0, times).reduce((sum, ms) => sum + ms, 0));
  return { ...m, ...account, ...view, seats, answers, finish, wait, ask, loadXpTable };
}

const all = GAME_WAITS_MS.length;
/** Com folga, a barra já encheu, também ao subir de nível. */
const GROWN_MS = 7_000;
const party = () => document.querySelector('[data-subida]');
const bar = () => {
  const width = (tag: string) => Number.parseFloat(document.querySelector<HTMLElement>(`[data-xp-fim] .nivel-barra ${tag}`)?.style.width ?? '0');
  return { gold: width('i'), green: width('b'), text: document.querySelector('[data-xp-fim] .xp-nivel [aria-hidden="true"]:not(.nivel-barra, .xp-faiscas, .xp-troca *)')?.textContent };
};
const box = () => document.querySelector<HTMLElement>('[data-xp-fim]');
const line = (extra: Partial<XpGame> = {}) => ({ games: [xpGame({ code: CODE, ...extra })] });

describe('o XP no fim da partida', () => {
  it('chega sozinho, com o nível e quanto falta', async () => {
    const m = mount();
    await m.finish();
    expect(box()).toHaveTextContent('XP a caminho');
    expect(screen.getByRole('button', { name: 'Revanche' })).toBeEnabled();
    m.answers(line());
    await m.ask(1);
    expect(box()).toHaveTextContent('+100 XP');
    expect(box()).toHaveTextContent('Nível 9320 de 400');
    await m.wait(GROWN_MS);
    expect(box()?.querySelector('b[style]')).toHaveStyle({ left: '55%', width: '25%' });
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('a barra parte de onde estava e cresce até o número do banco, com a contagem', async () => {
    const m = mount();
    m.answers(line());
    await m.finish();
    await m.ask(1);
    expect(bar()).toEqual({ gold: 55, green: 0, text: '220 de 400' });
    expect(box()).toHaveAttribute('data-crescendo');
    await m.wait(XP_GROWTH.waitMs + XP_GROWTH.fillMs / 2);
    const half = bar();
    expect(half.gold).toBe(55);
    expect(half.green).toBeGreaterThan(5);
    expect(half.green).toBeLessThan(20);
    // O leitor de tela ouve só o número do fim.
    expect(box()?.querySelector('.sr-only')).toHaveTextContent('320 de 400');
    await m.wait(GROWN_MS);
    expect(bar()).toEqual({ gold: 55, green: 25, text: '320 de 400' });
    expect(box()).not.toHaveAttribute('data-crescendo');
  });

  it('ao subir de nível, o de antes termina de encher, e só então o novo aparece', async () => {
    const m = mount();
    m.answers({ games: [], xp: 2530, level: 8, have: 330 });
    await act(async () => void (await progressOf(m.controller).refresh()));
    m.answers({ ...line({ xp: 150, levelBefore: 8, levelAfter: 9 }), xp: 2680, have: 80 });
    await m.finish();
    await m.ask(1);
    expect(box()?.querySelector('.xp-subiu [aria-hidden]')).toHaveTextContent('Nível 8');
    expect(bar()).toEqual({ gold: 82.5, green: 0, text: '330 de 400' });
    await m.wait(XP_GROWTH.waitMs + XP_GROWTH.fillMs + XP_GROWTH.fullMs / 2);
    expect(bar()).toEqual({ gold: 82.5, green: 17.5, text: '400 de 400' });
    expect(party()).toBeNull();
    await m.wait(XP_GROWTH.fullMs);
    expect(party()).toHaveAttribute('data-subida', 'charge');
    expect(party()).toHaveAttribute('aria-hidden', 'true');
    expect(party()?.querySelector('.nivel-placa')).toHaveTextContent('8');
    await m.wait(LEVEL_UP.hitMs);
    expect(party()).toHaveAttribute('data-subida', 'hit');
    expect(party()?.querySelector('.nivel-placa')).toHaveTextContent('9');
    expect(party()?.querySelector('.subida-carimbo')).toHaveTextContent('Nível 9!');
    expect(party()?.querySelectorAll('.subida-naipe').length).toBeGreaterThan(20);
    await m.wait(GROWN_MS);
    expect(box()?.querySelector('.xp-subiu [aria-hidden]')).toBeNull();
    expect(box()?.querySelector('.xp-subiu')).toHaveTextContent(/^Nível 9!$/);
    expect(bar()).toEqual({ gold: 0, green: 20, text: '80 de 400' });
  });

  it.each([
    ['o clique', () => fireEvent.click(party()!)],
    ['o Enter, sem apertar a Revanche atrás dela', () => fireEvent.keyDown(screen.getByRole('button', { name: 'Revanche' }), { key: 'Enter' })],
    ['o Esc, sem recolher o painel', () => fireEvent.keyDown(screen.getByRole('button', { name: 'Revanche' }), { key: 'Escape' })],
  ])('%s pula a comemoração da patente nova', async (_, skip) => {
    const m = mount();
    m.answers({ ...line({ levelBefore: 9, levelAfter: 10 }), level: 10, have: 20, need: 600 });
    await m.finish();
    await m.ask(1);
    await m.wait(XP_GROWTH.waitMs + LEVEL_UP.hitMs + 100);
    expect(party()?.querySelector('.subida-carimbo')).toHaveTextContent('Cavaleiro!');
    act(() => void skip());
    await m.wait(LEVEL_UP.totalMs - LEVEL_UP.leaveMs + 100);
    expect(party()).toBeNull();
    expect(screen.getByRole('button', { name: 'Revanche' })).toHaveAttribute('aria-pressed', 'false');
    await m.wait(XP_GROWTH.fillMs);
    expect(bar().text).toBe('20 de 600');
    // Recolher e reabrir não a põe de novo na frente dos botões.
    fireEvent.click(screen.getByRole('button', { name: 'Ver a mesa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar o resultado' }));
    await m.wait(XP_GROWTH.waitMs + LEVEL_UP.hitMs);
    expect(party()).toBeNull();
    expect(box()).toHaveTextContent('Você virou Cavaleiro!');
    expect(box()).toHaveTextContent('20 de 600');
  });

  it('pulada antes da batida, a comemoração só sai, sem o estouro; e soltar o espaço não aperta o botão de trás', async () => {
    const m = mount();
    m.answers({ ...line({ levelBefore: 8, levelAfter: 9 }), have: 30 });
    await m.finish();
    await m.ask(1);
    await m.wait(XP_GROWTH.waitMs + 200);
    const rematch = screen.getByRole('button', { name: 'Revanche' });
    fireEvent.keyDown(rematch, { key: ' ' });
    await m.wait(100);
    expect(party()).toHaveAttribute('data-subida', 'leave');
    expect(party()?.querySelector('.subida-naipe')).toBeNull();
    // Quem volta para o painel já é a nova.
    expect(party()?.querySelector('.nivel-placa')).toHaveTextContent('9');
    // `false`: alguém cancelou o evento.
    expect(fireEvent.keyUp(rematch, { key: ' ' })).toBe(false);
    expect(fireEvent.keyUp(rematch, { key: ' ' })).toBe(true);
  });

  it('com uma moldura em uso, a comemoração mostra a insígnia nova, e o painel, a moldura', async () => {
    const m = mount();
    m.answers({ ...line({ levelBefore: 9, levelAfter: 10 }), level: 10, have: 20, need: 600, worn: { frame: 'moldura-casa', title: null } });
    await m.finish();
    await m.ask(1);
    await m.wait(XP_GROWTH.waitMs + LEVEL_UP.hitMs + 100);
    expect(party()?.querySelector('.nivel-retrato')).toHaveAttribute('data-patente', 'cavaleiro');
    await m.wait(GROWN_MS);
    expect(party()).toBeNull();
    const frames = box()!.querySelectorAll('.xp-troca .nivel-retrato');
    expect([...frames].map((frame) => (frame as HTMLElement).dataset.moldura)).toEqual(['moldura-casa']);
  });

  it('com movimento reduzido, não há comemoração, e a barra já aparece no fim', async () => {
    const up = mount({ reduceMotion: true });
    up.answers({ ...line({ levelBefore: 8, levelAfter: 9 }), have: 30 });
    await up.finish();
    await up.ask(1);
    await up.wait(XP_GROWTH.waitMs + 200);
    expect(party()).toBeNull();
    expect(box()?.querySelector('.xp-subiu')).toHaveTextContent('Nível 9!');
    up.unmount();
    const m = mount({ reduceMotion: true });
    m.answers(line());
    await m.finish();
    await m.ask(1);
    expect(box()).toHaveTextContent(/Nível 9320 de 400$/);
    expect(box()).not.toHaveAttribute('data-crescendo');
    expect(bar()).toMatchObject({ gold: 55, green: 25 });
  });

  it('a derrota, o golpe especial e os limites têm a sua frase', async () => {
    const m = mount();
    m.answers(line({ pool: 'GUEST', xp: 40 }));
    await m.finish();
    await m.ask(1);
    expect(box()).toHaveTextContent('+40 XP');
    expect(box()).toHaveTextContent('Você chegou ao limite de hoje contra convidados');
  });

  it('subiu de nível; e a patente nova', async () => {
    const first = mount();
    first.answers({ ...line({ levelBefore: 8, levelAfter: 9 }), have: 30 });
    await first.finish();
    await first.ask(1);
    expect(box()).toHaveTextContent('Nível 9!');
    expect(box()?.querySelector('.nivel-retrato')).toHaveAttribute('data-patente', 'escudeiro');
    first.unmount();

    const second = mount();
    second.answers({ ...line({ levelBefore: 9, levelAfter: 10 }), level: 10, have: 20, need: 600 });
    await second.finish();
    await second.ask(1);
    expect(box()).toHaveTextContent('Você virou Cavaleiro!');
    expect(box()).toHaveTextContent('+100 XP20 de 600');
  });

  it('quem desistiu vê o que perdeu, e o Início não repete', async () => {
    const m = mount();
    const left = xpGame({ code: CODE, reason: 'LEFT', xp: -50, fullXp: -50 });
    m.answers({ games: [left], losses: [left], have: 270 });
    await m.finish({ result: win('p2'), cause: 'CONCEDE' });
    await m.ask(1);
    expect(box()).toHaveTextContent('−50 XP');
    expect(box()).toHaveTextContent('Sair antes do fim custa XP');
    expect(m.auth.dismissLosses).toHaveBeenCalledExactlyOnceWith(left.appliedAt);
  });

  it('com uma saída mais velha por ver, o aviso do Início fica', async () => {
    const m = mount();
    const older = xpGame({ code: 'OUTRA2', reason: 'LEFT', xp: -50, appliedAt: '2026-12-20T00:00:00.1+00:00' });
    const left = xpGame({ code: CODE, reason: 'LEFT', xp: -100, fullXp: -100 });
    m.answers({ games: [left, older], losses: [older, left] });
    await m.finish({ result: win('p2'), cause: 'CONCEDE' });
    await m.ask(1);
    expect(box()).toHaveTextContent('−100 XP');
    expect(m.auth.dismissLosses).not.toHaveBeenCalled();
  });

  it('se não vier, diz que aparece na Jornada', async () => {
    const m = mount();
    m.answers({ games: [] });
    await m.finish();
    await m.ask(all);
    expect(box()).toHaveTextContent('O XP desta partida vai aparecer na sua Jornada.');
  });

  it.each([
    ['sem a prova do servidor', { level: null }],
    ['num assento de antes', { owner: 'none' }],
  ] as const)('%s, não promete nada se não vier, e mostra se vier', async (_, options) => {
    const m = mount(options);
    m.answers({ games: [] });
    await m.finish();
    expect(box()).toHaveTextContent('XP a caminho');
    await m.ask(all);
    expect(box()).toBeNull();
    m.unmount();

    const lucky = mount(options);
    lucky.answers(line());
    await lucky.finish();
    await lucky.ask(1);
    expect(box()).toHaveTextContent('+100 XP');
  });

  it('entrou na conta com a sala aberta: diz que nela não vale, também depois da revanche, e não pergunta', async () => {
    const m = mount({ owner: null, level: null });
    // A mesa pergunta o nível uma vez ao abrir, para o retrato; o que conta aqui é o que vem depois.
    await act(flush);
    m.auth.progress.mockClear();
    await m.finish();
    const text = 'Você entrou na conta com a sala aberta: as partidas dela não valem XP. Numa sala nova, já valem.';
    expect(box()).toHaveTextContent(text);
    // O servidor grava a conta do assento só ao criar, entrar ou buscar: a revanche segue sem ela.
    await m.finish({ gameNo: 2 });
    expect(box()).toHaveTextContent(text);
    await m.ask(all);
    expect(m.auth.progress).not.toHaveBeenCalled();
  });

  it('o XP da partida 1 não aparece no fim da 2', async () => {
    const m = mount();
    m.answers(line());
    await m.finish();
    await m.ask(1);
    expect(box()).toHaveTextContent('+100 XP');
    await m.finish({ gameNo: 2 });
    expect(box()).toHaveTextContent('XP a caminho');
    await m.ask(all);
    expect(box()).toHaveTextContent('vai aparecer na sua Jornada');
  });

  it('com o XP desligado no banco, não mostra nada', async () => {
    const m = mount();
    m.answers({ on: false, games: [] });
    await m.finish();
    await m.ask(1);
    expect(box()).toBeNull();
  });
});

describe('os guizos no fim da partida', () => {
  const wallet = { coins: 480, card: { open: false, turned: 10 } };
  const end = async (progress: Partial<Progress>, outcome: Partial<Outcome> = {}) => {
    const m = mount();
    m.answers({ ...wallet, ...progress });
    await m.finish(outcome);
    await m.ask(1);
    return m;
  };

  it('vêm junto com o XP, na vitória e na derrota', async () => {
    const m = await end(line({ coins: 13 }));
    expect(box()?.querySelector('.gz-coluna')).toHaveTextContent('+100 XP+13 guizos');
    expect(box()?.querySelector('.gz-nivel')).toBeNull();
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    m.unmount();
    await end(line({ reason: 'LOSS', xp: 20, fullXp: 20, coins: 2 }), { result: win('p2') });
    expect(box()?.querySelector('.gz-coluna')).toHaveTextContent('+20 XP+2 guizos');
  });

  it('subiu de nível: os da partida ao lado do XP, os do nível à parte', async () => {
    await end({ ...line({ levelBefore: 8, levelAfter: 9, coins: 12, prize: prize(20) }), have: 30 });
    expect(box()?.querySelector('.gz-dupla')).toHaveTextContent('+100 XP+12 guizos');
    expect(box()?.querySelector('.gz-nivel')).toHaveTextContent(/^Pelo nível: \+20 guizos$/);
  });

  it('o prêmio do nível espera a barra do nível de antes encher, no lugar dele', async () => {
    const m = mount();
    m.answers({ games: [], xp: 2530, level: 8, have: 330 });
    await act(async () => void (await progressOf(m.controller).refresh()));
    m.answers({ ...line({ xp: 150, levelBefore: 8, levelAfter: 9, coins: 12, prize: prize(20) }), xp: 2680, have: 80 });
    await m.finish();
    await m.ask(1);
    const won = () => box()?.querySelector('.gz-nivel .xp-troca');
    expect(won()).toHaveAttribute('data-espera');
    expect(box()?.querySelector('.gz-nivel')).toHaveTextContent(/^Pelo nível: \+20 guizos$/);
    await m.wait(GROWN_MS);
    expect(won()).not.toHaveAttribute('data-espera');
  });

  it('o ovo do nível 5 aparece pelo nome e pelo desenho', async () => {
    await end({ ...line({ levelBefore: 4, levelAfter: 5, coins: 11, prize: prize(50, { ovo: 1 }) }), level: 5, have: 30 });
    expect(box()).toHaveTextContent('Você virou Escudeiro!');
    expect(box()?.querySelector('.gz-nivel')).toHaveTextContent(/^Pelo nível: \+50 guizos e um ovo$/);
    expect(box()?.querySelector('.gz-nivel img')).toHaveAttribute('src', expect.stringContaining('ovo'));
  });

  it.each([
    ['nível já pago antes', null],
    ['só um item que esta web não conhece', prize(0, { broa: 1 })],
  ])('%s: nenhuma linha vazia', async (_, won) => {
    await end({ ...line({ levelBefore: 8, levelAfter: 9, coins: 12, prize: won }), have: 30 });
    expect(box()).toHaveTextContent('Nível 9!');
    expect(box()?.querySelector('.gz-nivel')).toBeNull();
  });

  it('sem valer nada, diz que os guizos também não', async () => {
    const m = await end(line({ xp: 0 }));
    expect(box()).toHaveTextContent('0 XP');
    expect(box()?.querySelector('.gz-fim')).toBeNull();
    expect(box()).toHaveTextContent('Limite de hoje com Caio: esta não vale XP nem guizos');
    m.unmount();
    await end(line({ reason: 'OPPONENT_LEFT', xp: 0, fullXp: 0 }), { cause: 'CONCEDE' });
    expect(box()).toHaveTextContent('Partida incompleta não vale XP nem guizos');
  });

  it('no limite contra convidados, eles vêm inteiros', async () => {
    await end(line({ pool: 'GUEST', xp: 40, coins: 13 }));
    expect(box()?.querySelector('.gz-coluna')).toHaveTextContent('+40 XP+13 guizos');
    expect(box()).toHaveTextContent('Você chegou ao limite de hoje contra convidados');
  });

  it('desligados, a palavra nem aparece', async () => {
    await end({ ...line({ xp: 0 }), coins: null, card: null });
    expect(box()).toHaveTextContent('Limite de hoje com Caio: esta não vale XP');
    expect(box()).not.toHaveTextContent('guizo');
  });
});

describe('as medalhas no fim da partida', () => {
  const FOUR = [won('estreia', 10), won('achei-alguem', 10), won('primeiro-riso', 15), won('quatro-na-mesa', 5)];
  const notice = () => box()?.querySelector<HTMLElement>('.cq-aviso') ?? null;
  const more = () => screen.getByRole('button', { name: /^e mais/ });
  const list = () => screen.queryByRole('dialog', { name: /medalhas nesta partida$/ });
  const panelOpen = () => screen.queryByRole('dialog', { name: 'Você venceu' }) !== null;

  /** O fim de uma partida que deu `achievements`, com o banco já respondido. */
  async function end(achievements: Won[], { game = {}, outcome = {}, options = {}, ...progress }: Partial<Progress> & { game?: Partial<XpGame>; outcome?: Partial<Outcome>; options?: Options } = {}) {
    const m = mount(options);
    m.answers({ coins: 480, achievements: true, ...line({ coins: 13, achievements, ...game }), ...progress });
    await m.finish(outcome);
    await m.ask(1);
    return m;
  }

  it('uma: o nome, os guizos dela e a cor, na região que é lida com o XP, sem botão', async () => {
    const m = await end([won('por-um-fio', 30, { medal: 'prata' })]);
    expect(notice()).toHaveTextContent(/^Por um fio\+30 guizosNova medalha de prata$/);
    expect(notice()?.closest('[role="status"]')).toBe(box());
    expect([...notice()!.querySelectorAll('.cq-medalha img')].map((img) => img.getAttribute('src'))).toEqual([
      expect.stringContaining('/prata.webp'),
      expect.stringContaining('/por-um-fio.webp'),
    ]);
    expect(within(notice()!).queryByRole('button')).toBeNull();
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('com um título: ele fica no lugar da cor, que só quem ouve a tela recebe', async () => {
    await end([won('riso-solto', 100, { step: 3, medal: 'ouro', items: { 'titulo-cem-risos': 1 } })]);
    expect(notice()?.querySelector('.cq-aviso-nota')).toHaveTextContent(/^Nova medalha de ouro\. E o título “Cem Risos”$/);
    expect(notice()?.querySelector('.cq-aviso-nota .sr-only')).toHaveTextContent('Nova medalha de ouro.');
  });

  it('quatro: a de maior prêmio e "e mais 3", num botão só', async () => {
    const m = await end(FOUR);
    expect(notice()).toHaveTextContent(/^Primeiro riso\+15 guizosNova medalha de bronze e mais 3$/);
    expect(within(notice()!).getAllByRole('button')).toEqual([more()]);
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('as que a web não conhece não aparecem nem entram na conta', async () => {
    const m = await end([won('do-futuro', 90), won('estreia', 10), won('primeiro-riso', 15)]);
    expect(notice()).toHaveTextContent(/^Primeiro riso.* e mais 1$/);
    m.unmount();
    await end([won('do-futuro', 90)]);
    expect(box()).toHaveTextContent('+100 XP');
    expect(notice()).toBeNull();
  });

  it('na derrota também', async () => {
    await end([won('fregues-da-feira', 15)], { game: { reason: 'LOSS', xp: 20, fullXp: 20, coins: 2 }, outcome: { result: win('p2') } });
    expect(notice()).toHaveTextContent(/^Freguês da feira\+15 guizosNova medalha de bronze$/);
  });

  it('sem valer nada, a frase fala nela, e só com as conquistas ligadas', async () => {
    const m = await end([], { game: { xp: 0, coins: 0 } });
    expect(notice()).toBeNull();
    expect(box()).toHaveTextContent('Limite de hoje com Caio: esta não vale XP, guizos nem conquista');
    m.unmount();
    await end([], { game: { xp: 0, coins: 0 }, achievements: false });
    expect(box()).toHaveTextContent(/Limite de hoje com Caio: esta não vale XP nem guizos$/);
  });

  describe('ao subir de nível', () => {
    const UP = { xp: 150, levelBefore: 8, levelAfter: 9 };
    /** O banco já tinha dito como estava o nível 8: a barra dele enche antes da cena. */
    async function up(options: Options = {}) {
      const m = mount(options);
      m.answers({ games: [], xp: 2530, level: 8, have: 330 });
      await act(async () => void (await progressOf(m.controller).refresh()));
      m.answers({ ...line({ ...UP, achievements: FOUR }), coins: 480, achievements: true, xp: 2680, have: 80 });
      await m.finish();
      await m.ask(1);
      return m;
    }
    const SCENE_AT = XP_GROWTH.waitMs + XP_GROWTH.fillMs + XP_GROWTH.fullMs;
    const waits = () => notice()?.closest('.xp-troca')?.hasAttribute('data-espera');

    it('espera a comemoração no lugar dele, sem foco nem toque; e a lista só abre depois que ela sai', async () => {
      const m = await up();
      // Já está na página, para nada se mexer depois e para ser lido junto com o XP.
      expect(notice()).toHaveTextContent('Primeiro riso');
      expect(waits()).toBe(true);
      const locked = () => {
        expect(more()).toBeDisabled();
        more().focus();
        expect(more()).not.toHaveFocus();
        fireEvent.click(more());
        expect(list()).toBeNull();
      };
      locked();
      await m.wait(SCENE_AT + LEVEL_UP.hitMs + 100);
      expect(party()).toHaveAttribute('data-subida', 'hit');
      expect(waits()).toBe(false);
      locked();
      await m.wait(GROWN_MS);
      expect(party()).toBeNull();
      expect(more()).toBeEnabled();
      fireEvent.click(more());
      expect(list()).toBeInTheDocument();
    });

    it('o Esc que pula a cena não abre nem fecha a lista, nem recolhe o painel', async () => {
      const m = await up();
      await m.wait(SCENE_AT + 100);
      expect(party()).not.toBeNull();
      const escape = () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
      escape();
      await m.wait(LEVEL_UP.totalMs - LEVEL_UP.leaveMs + 100);
      expect(party()).toBeNull();
      expect([list(), panelOpen()]).toEqual([null, true]);
      fireEvent.click(more());
      expect(list()).not.toBeNull();
      escape();
      expect([list(), panelOpen()]).toEqual([null, true]);
    });

    it('sem saber como o nível de antes estava, a lista também não abre antes da cena', async () => {
      const m = await end(FOUR, { game: UP, have: 80 });
      expect(party()).toBeNull();
      expect(waits()).toBe(false);
      expect(more()).toBeDisabled();
      await m.wait(XP_GROWTH.waitMs + LEVEL_UP.totalMs + 100);
      expect(more()).toBeEnabled();
    });

    it('com movimento reduzido, ou reabrindo o painel, já está lá', async () => {
      const calm = await up({ reduceMotion: true });
      expect([waits(), party()]).toEqual([false, null]);
      expect(more()).toBeEnabled();
      calm.unmount();
      const m = await up();
      await m.wait(GROWN_MS);
      fireEvent.click(screen.getByRole('button', { name: 'Ver a mesa' }));
      fireEvent.click(screen.getByRole('button', { name: 'Mostrar o resultado' }));
      expect([waits(), party()]).toEqual([false, null]);
      expect(more()).toBeEnabled();
    });
  });

  describe('a lista', () => {
    it('traz cada uma com o nome, a frase, os guizos, o título e a cor, a de maior prêmio primeiro', async () => {
      const m = await end([
        ...FOUR.slice(0, 1),
        won('riso-solto', 40, { step: 2, medal: 'prata' }),
        won('do-futuro', 5),
        won('riso-solto', 100, { step: 3, medal: 'ouro', items: { 'titulo-cem-risos': 1 } }),
      ]);
      fireEvent.click(more());
      expect(list()).toHaveAccessibleName('3 medalhas nesta partida');
      // Dois graus da mesma conquista são duas linhas.
      expect(within(list()!).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Riso solto+100 guizosA graça está em vencer.Título “Cem Risos”Medalha de ouro',
        'Riso solto+40 guizosA graça está em vencer.Medalha de prata',
        'Estreia+10 guizosA feira abriu. Pode entrar.Medalha de bronze',
      ]);
      expect(list()!.querySelector('.cq-titulo img')).toHaveAttribute('src', expect.stringContaining('titulo'));
      // Irmã do painel: dentro do XP, seria um diálogo numa região viva.
      expect(list()!.closest('[role="status"]')).toBeNull();
      vi.useRealTimers();
      expect(await seriousViolations(m.container)).toEqual([]);
    });

    it.each([
      ['o Esc', () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' })],
      ['"Voltar"', () => fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))],
    ])('%s fecha só ela, e o foco volta ao aviso', async (_, close) => {
      await end(FOUR);
      more().focus();
      fireEvent.click(more());
      expect(list()).toContainElement(document.activeElement as HTMLElement);
      close();
      expect([list(), panelOpen()]).toEqual([null, true]);
      expect(more()).toHaveFocus();
    });

    it('o nível relido do banco não a fecha', async () => {
      const m = await end(FOUR);
      fireEvent.click(more());
      await act(async () => void (await progressOf(m.controller).refresh()));
      expect(list()).not.toBeNull();
    });

    it('a revanche que começa a leva embora, e o fim seguinte não a reabre', async () => {
      const m = await end(FOUR);
      fireEvent.click(more());
      expect(list()).not.toBeNull();
      await act(async () => {
        m.connection.emitRoom(roomMessage({ status: 'PLAYING', seats: m.seats, gameNo: 2 }));
        await flush();
      });
      expect(document.querySelector('dialog[open]')).toBeNull();
      m.answers({ coins: 480, achievements: true, games: [xpGame({ code: CODE, gameNo: 2, achievements: FOUR.slice(0, 2) })] });
      await m.finish({ gameNo: 2 });
      await m.ask(1);
      expect(more()).toHaveTextContent('e mais 1');
      expect(list()).toBeNull();
    });
  });
});

describe('o convidado', () => {
  it('vê quanto a partida valeria, com o convite para entrar no lugar do de hoje', async () => {
    const m = mount({ signedIn: false, owner: null, level: null });
    await m.finish({ finalBlow: 'EXODIA' });
    expect(box()).toHaveTextContent('+300 XP');
    expect(box()).toHaveTextContent('É o que esta vitória valeria com a sua conta. Entrar com Google');
    expect(screen.queryByText(/Entre pelo Início/)).toBeNull();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Entrar com Google' }));
    expect(m.auth.signIn).toHaveBeenCalledOnce();
  });

  it('na derrota, diz derrota', async () => {
    const m = mount({ signedIn: false, owner: null, level: null });
    await m.finish({ result: win('p2') });
    expect(box()).toHaveTextContent('+20 XP');
    expect(box()).toHaveTextContent('É o que esta derrota valeria com a sua conta.');
  });

  it.each([
    ['sem a tabela', { table: null }, {}],
    ['com a partida incompleta', {}, { cause: 'CONCEDE' }],
  ] as const)('%s, fica o convite de hoje', async (_, options, end) => {
    const m = mount({ signedIn: false, owner: null, level: null, ...options });
    await m.finish(end);
    expect(box()).toBeNull();
    expect(screen.getByText(/Entre pelo Início/)).toBeInTheDocument();
  });

  it('só pede a tabela quando a partida acabou no jogo', async () => {
    const m = mount({ signedIn: false, owner: null, level: null });
    await m.finish({ cause: 'CONCEDE' });
    expect(m.loadXpTable).not.toHaveBeenCalled();
  });

  it('saiu da conta com a sala aberta: a partida vale para ela, e nada é dito', async () => {
    const m = mount({ signedIn: false, owner: 'u1', level: 9 });
    await m.finish();
    expect(box()).toBeNull();
  });
});

describe('Desistir diz quanto custa', () => {
  async function warning(m: ReturnType<typeof mount>): Promise<HTMLElement> {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    act(() => m.connection.emitRoom(roomMessage({ status: 'PLAYING', seats: m.seats })));
    await user.click(screen.getByRole('button', { name: 'Menu da partida' }));
    await act(flush);
    await user.click(screen.getByRole('button', { name: 'Desistir' }));
    return screen.getByRole('dialog', { name: 'Desistir da partida?' });
  }
  const TODAY = 'Você perde esta partida por W.O.';

  it.each([
    ['a primeira do dia', 50, 'Você perde a partida por W.O. e 50 de XP.'],
    ['a segunda', 100, 'Você perde a partida por W.O. e 100 de XP. É a segunda saída de hoje: a primeira custa 50.'],
    ['da terceira em diante', 150, 'Você perde a partida por W.O. e 150 de XP. Da terceira saída do dia em diante, custa 150.'],
    ['um preço novo do banco', 80, 'Você perde a partida por W.O. e 80 de XP.'],
    ['com a saída ainda de graça', null, TODAY],
  ])('%s', async (_, nextLoss, text) => {
    const m = mount();
    m.answers({ nextLoss });
    const dialog = await warning(m);
    expect(dialog).toHaveAccessibleDescription(text);
  });

  it('quem tem menos XP que o preço perde só o que tem; quem não tem nada, nada', async () => {
    const poor = mount();
    poor.answers({ nextLoss: 100, xp: 20 });
    expect(await warning(poor)).toHaveAccessibleDescription('Você perde a partida por W.O. e 20 de XP.');
    poor.unmount();
    const broke = mount();
    broke.answers({ nextLoss: 50, xp: 0 });
    expect(await warning(broke)).toHaveAccessibleDescription(TODAY);
  });

  it('sem resposta do banco, avisa que pode custar', async () => {
    expect(await warning(mount())).toHaveAccessibleDescription('Você perde a partida por W.O. e pode perder XP.');
  });

  it.each([
    ['o convidado', { signedIn: false, owner: null, level: null }],
    ['quem sentou como convidado', { owner: null, level: null }],
  ] as const)('%s vê o texto de hoje', async (_, options) => {
    const m = mount(options);
    m.answers({ nextLoss: 50 });
    expect(await warning(m)).toHaveAccessibleDescription(TODAY);
  });

  it('com o XP desligado, o texto de hoje', async () => {
    const m = mount();
    m.answers({ on: false, nextLoss: 50 });
    expect(await warning(m)).toHaveAccessibleDescription(TODAY);
  });

  it('cada abertura do menu pergunta de novo', async () => {
    const m = mount();
    m.answers({ nextLoss: 50 });
    // A mesa pergunta o nível uma vez ao abrir, para o retrato; o que conta aqui é o que vem depois.
    await act(flush);
    m.auth.progress.mockClear();
    await warning(m);
    expect(m.auth.progress).toHaveBeenCalledOnce();
  });
});

describe('o assento lembra de que conta é', () => {
  it('e não esquece quando o jogo grava o resto', () => {
    const { store } = fakeAccount();
    for (const owner of ['u1', null]) {
      saveSeat(store, CODE, { ...seat(), owner });
      expect(loadSeat(store, CODE)?.owner).toBe(owner);
    }
    saveSeat(store, CODE, seat());
    expect(loadSeat(store, CODE)).not.toHaveProperty('owner');
  });
});
