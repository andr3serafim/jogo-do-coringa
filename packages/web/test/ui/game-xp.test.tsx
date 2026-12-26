// O XP no fim da partida (progressão, §3.6): a mesa inteira sobre uma sessão de verdade, com o banco de mentira. O painel nunca espera por ele.
import type { GameResult, PlayerId } from '@coringa/engine';
import type { Outcome, RoomMessage, XpTable } from '@coringa/protocol';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_WAITS_MS } from '../../src/app/progress.ts';
import type { TrainingLevel } from '../../src/model/local-room.ts';
import type { Progress, XpGame } from '../../src/model/progress.ts';
import { loadSeat, saveSeat } from '../../src/model/storage.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { progressOfLevel9, xpGame } from '../progress-fixtures.ts';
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
  training?: TrainingLevel;
  table?: XpTable | null;
}

function mount({ signedIn = true, owner = 'u1', level = 9, training, table = TABLE }: Options = {}) {
  const m = connect(THEIRS, {});
  const account = fakeAccount({ signedIn });
  saveSeat(account.store, CODE, { ...seat(), ...(owner === 'none' ? {} : { owner }) });
  const seats: RoomMessage['seats'] = [{ ...seatOf('p1', 'Bia'), ...(level === null ? {} : { level }) }, seatOf('p2', 'Caio')];
  const loadXpTable = vi.fn(() => Promise.resolve(table));
  const view = render(<PlayTable session={m.session} store={account.store} training={training} loadXpTable={loadXpTable} onNewRoom={() => undefined} />, {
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
    expect(box()?.querySelector('b[style]')).toHaveStyle({ left: '55%', width: '25%' });
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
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

  it('o treino não mostra nem pergunta nada', async () => {
    const m = mount({ training: 'facil' });
    await m.finish();
    await m.ask(all);
    expect(box()).toBeNull();
    expect(m.auth.progress).not.toHaveBeenCalled();
    expect(m.loadXpTable).not.toHaveBeenCalled();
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
