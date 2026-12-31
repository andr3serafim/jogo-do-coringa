// O pedido de amizade no fim da partida online: a mesa inteira sobre uma sessão de verdade, com o banco de mentira.
import type { GameResult, PlayerId } from '@coringa/engine';
import type { Outcome, RoomMessage } from '@coringa/protocol';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendCalls } from '../../src/app/account.ts';
import { GAME_WAITS_MS, progressOf } from '../../src/app/progress.ts';
import { saveSeat } from '../../src/model/storage.ts';
import { PlayTable, type PlayTableProps } from '../../src/ui/table/PlayTable.tsx';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { cleanup, connect, seatOf, THEIRS } from './anim-harness.tsx';
import { CODE, roomMessage, seat, seriousViolations } from './support.tsx';

const win = (winner: PlayerId): GameResult => ({ kind: 'WIN', winner, reason: 'HP' });
const lost = () => Promise.reject(new Error('sem rede'));

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

interface Options {
  signedIn?: boolean;
  owner?: string | null;
  on?: boolean;
  training?: PlayTableProps['training'];
}

function mount(friends: { [K in keyof FriendCalls]?: unknown }, { signedIn = true, owner = 'u1', on = true, training }: Options = {}) {
  const m = connect(THEIRS, { prefs: { reduceMotion: true } });
  const account = fakeAccount({ signedIn, progress: progressOfLevel9({ friends: on }), friends });
  saveSeat(account.store, CODE, { ...seat(), owner });
  const seats: RoomMessage['seats'] = [{ ...seatOf('p1', 'Bia'), level: 9 }, seatOf('p2', 'Caio')];
  const view = render(<PlayTable session={m.session} store={account.store} training={training} onNewRoom={() => undefined} />, { wrapper: account.wrapper });
  const emit = async (extra: Partial<RoomMessage>) => {
    await act(async () => {
      m.connection.emitRoom(roomMessage({ seats, ...extra }));
      await flush();
    });
  };
  const finish = async (gameNo = 1, extra: Partial<Outcome> = {}) => {
    await emit({ status: 'FINISHED', gameNo, outcome: { gameNo, result: win('p1'), cause: 'NORMAL', finalBlow: 'ATTACK', ...extra } });
  };
  /** A sala já sabe que os amigos estão ligados: o Início perguntou antes. */
  const known = async () => act(async () => void (await progressOf(account.controller).refresh()));
  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
      await flush();
    });
  };
  const turns = (times: number) => wait(GAME_WAITS_MS.slice(0, times).reduce((sum, ms) => sum + ms, 0) + times);
  const sent = (call: keyof FriendCalls) => account.auth.friends.mock.calls.filter(([name]) => name === call).map(([, args]) => args);
  const press = async (name: string) => {
    fireEvent.click(screen.getByRole('button', { name }));
    await act(flush);
  };
  return { ...m, ...account, ...view, emit, finish, known, wait, turns, sent, press };
}

const line = () => document.querySelector<HTMLElement>('[data-faixa] .am-fim');
const ASK = 'Pedir amizade a Caio';

describe('o pedido no fim da partida', () => {
  it('pergunta daquela partida, e o toque pede; o que fica no lugar do botão recebe o foco', async () => {
    const m = mount({ game_friend: 'ASK', ask_rival: 'SENT' });
    await m.known();
    await m.finish(3);
    expect(line()).toBeNull();
    await m.turns(1);
    expect(m.sent('game_friend')).toEqual([{ room: CODE, game_no: 3 }]);
    await m.press(ASK);
    expect(m.sent('ask_rival')).toEqual([{ room: CODE, game_no: 3 }]);
    expect(line()).toHaveTextContent(/^Pedido de amizade enviado$/);
    expect(line()).toHaveFocus();
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('quem já te pediu: aceitar, e já são amigos', async () => {
    const m = mount({ game_friend: 'RECEIVED', ask_rival: 'FRIENDS' });
    await m.known();
    await m.finish();
    await m.turns(1);
    vi.useRealTimers();
    expect(await seriousViolations(m.container)).toEqual([]);
    await m.press('Aceitar a amizade de Caio');
    expect(line()).toHaveTextContent(/^Agora vocês são amigos$/);
  });

  it('o pedido que já estava enviado só se diz, sem mexer no foco', async () => {
    const m = mount({ game_friend: 'SENT' });
    await m.known();
    await m.finish();
    await m.turns(1);
    expect(line()).toHaveTextContent('Pedido de amizade enviado');
    expect(screen.getByRole('button', { name: 'Revanche' })).toHaveFocus();
  });

  it('sem resposta ao toque, dá para tentar de novo', async () => {
    let online = false;
    const m = mount({ game_friend: 'ASK', ask_rival: () => (online ? 'SENT' : lost()) });
    await m.known();
    await m.finish();
    await m.turns(1);
    await m.press(ASK);
    online = true;
    await m.press('Não foi. Tentar de novo');
    expect(line()).toHaveTextContent('Pedido de amizade enviado');
  });

  it.each(['NONE', 'FULL', 'FULL_OTHER', 'DAY', 'algo novo'])('o toque a que o banco responde %s tira o botão', async (answer) => {
    const m = mount({ game_friend: 'ASK', ask_rival: answer });
    await m.known();
    await m.finish();
    await m.turns(1);
    await m.press(ASK);
    expect(line()).toBeNull();
  });

  it('dois toques, um pedido', async () => {
    const m = mount({ game_friend: 'ASK', ask_rival: () => new Promise(() => undefined) });
    await m.known();
    await m.finish();
    await m.turns(1);
    await m.press(ASK);
    await m.press(ASK);
    expect(m.sent('ask_rival')).toHaveLength(1);
  });

  it.each([['NONE'], ['algo novo'], [null]])('a resposta %s é nenhum botão, e não se pergunta de novo', async (answer) => {
    const m = mount({ game_friend: answer });
    await m.known();
    await m.finish();
    await m.turns(4);
    expect(line()).toBeNull();
    expect(m.sent('game_friend')).toHaveLength(1);
  });
});

describe('a espera pelo recibo', () => {
  it('pergunta de novo enquanto ele não chega, também se a resposta se perde', async () => {
    const answers = ['WAIT', lost, 'WAIT', 'ASK'];
    const m = mount({ game_friend: () => {
      const next = answers.shift();
      return typeof next === 'function' ? next() : next;
    } });
    await m.known();
    await m.finish();
    await m.turns(3);
    expect(line()).toBeNull();
    await m.wait(GAME_WAITS_MS[3]!);
    expect(screen.getByRole('button', { name: ASK })).toBeInTheDocument();
  });

  it('desiste depois da última', async () => {
    const m = mount({ game_friend: 'WAIT' });
    await m.known();
    await m.finish();
    await m.turns(4);
    await m.wait(60_000);
    expect(m.sent('game_friend')).toHaveLength(GAME_WAITS_MS.length);
    expect(line()).toBeNull();
  });

  it('quem abriu a sala direto pelo link só sabe que eles estão ligados quando o nível chega: a pergunta sai aí', async () => {
    const m = mount({ game_friend: 'ASK' });
    await m.finish();
    // O XP pergunta pelo nível no fim da partida; os amigos vêm na mesma resposta.
    await m.turns(1);
    await m.turns(1);
    expect(screen.getByRole('button', { name: ASK })).toBeInTheDocument();
  });

  it('revanche: a pergunta é da partida nova, e a resposta da velha não aparece', async () => {
    const waiting: ((value: unknown) => void)[] = [];
    const m = mount({ game_friend: () => new Promise((resolve) => waiting.push(resolve)) });
    await m.known();
    await m.finish(1);
    await m.turns(1);
    await m.emit({ status: 'PLAYING', gameNo: 2 });
    await m.finish(2);
    await m.turns(1);
    expect(m.sent('game_friend')).toEqual([{ room: CODE, game_no: 1 }, { room: CODE, game_no: 2 }]);
    await act(async () => {
      waiting[0]!('ASK');
      await flush();
    });
    expect(line()).toBeNull();
    await act(async () => {
      waiting[1]!('RECEIVED');
      await flush();
    });
    expect(line()).toHaveTextContent('Aceitar a amizade');
  });
});

describe('quando ninguém pergunta', () => {
  it.each<[string, Options]>([
    ['sem conta', { signedIn: false, owner: null }],
    ['o assento de outra conta', { owner: 'u2' }],
    ['no treino', { training: 'easy' as PlayTableProps['training'] }],
    ['com os amigos desligados', { on: false }],
  ])('%s', async (_name, options) => {
    const m = mount({ game_friend: 'ASK' }, options);
    if (options.signedIn !== false) await m.known();
    await m.finish();
    await m.turns(4);
    expect(m.sent('game_friend')).toEqual([]);
    expect(line()).toBeNull();
  });
});

describe('o foco', () => {
  it('ao abrir o painel com o pedido já ali, e ao reabri-lo, continua na Revanche: um Enter apressado não pede amizade', async () => {
    const m = mount({ game_friend: 'ASK' });
    await m.known();
    await m.finish();
    expect(screen.getByRole('button', { name: 'Revanche' })).toHaveFocus();
    await m.turns(1);
    expect(screen.getByRole('button', { name: ASK })).not.toHaveFocus();
    expect(screen.getByRole('button', { name: 'Revanche' })).toHaveFocus();
    await m.press('Ver a mesa');
    await m.press('Mostrar o resultado');
    expect(line()).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Revanche' })).toHaveFocus();
  });
});
