// @vitest-environment jsdom
// Desafiar um amigo: a sala nasce, o assento fica guardado, e só então o amigo é avisado. Desfazer tira o aviso e fecha a sala.
import { HttpError } from '@coringa/protocol';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { challengeFriend, undoChallenge, UNDO_LIMIT_MS } from '../../src/app/challenge-friend.ts';
import { friendNewsOf } from '../../src/app/friend-news.ts';
import { createRoomApi } from '../../src/app/room-api.ts';
import { DEFAULT_PREFS, loadSeat, saveNickname, savePrefs, saveSeat } from '../../src/model/storage.ts';
import { FakeConnection } from '../fixtures.ts';
import { CAIO, newsOf, sentInvite } from '../friends-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from '../ui/account-harness.tsx';
import { CODE, fakeApi, roomMessage, seat, TOKEN } from '../ui/support.tsx';

const SENT = { result: 'SENT', news: newsOf({ mine: [sentInvite({ room: CODE })] }) };
const DONE = { result: 'OK', news: newsOf() };

function setup(friends: AccountOptions['friends'] = { invite_friend: SENT, undo_invite: DONE }, room = true) {
  const fake = fakeAccount({ friends });
  const api = fakeApi();
  // A sessão de verdade: é ela que fecha a conexão ao ser dispensada.
  const makeClient = () => {
    const connection = new FakeConnection({ room: room ? roomMessage() : null });
    api.connections.push(connection);
    return connection;
  };
  api.connect.mockImplementation(createRoomApi({ store: fake.store, makeClient }).connect);
  const deps = { api, store: fake.store, controller: fake.controller };
  saveNickname(fake.store, 'Duda');
  return { ...fake, api, deps };
}

describe('challengeFriend', () => {
  it('a sala, o assento e só então o aviso', async () => {
    const { auth, api, deps, store, controller } = setup();
    auth.friends.mockImplementation((call) => {
      expect(api.create).toHaveBeenCalledTimes(1);
      expect(loadSeat(store, CODE)).not.toBeNull();
      return Promise.resolve(call === 'invite_friend' ? SENT : null);
    });
    expect(await challengeFriend(deps, 'Duda', CAIO, 300)).toEqual({ room: CODE, told: true });
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 300);
    expect(loadSeat(store, CODE)).toEqual({ token: TOKEN, playerId: 'p1', nickname: 'Duda', owner: 'u1' });
    expect(auth.friends.mock.calls).toEqual([['invite_friend', { friendship: CAIO.id, room: CODE, hp: 300 }]]);
    expect(friendNewsOf(controller).getSnapshot().mine.map(({ room }) => room)).toEqual([CODE]);
  });

  it('leva a aparência das Opções, e quem nunca jogou ganha as dicas', async () => {
    const fake = fakeAccount({ friends: { invite_friend: SENT } });
    const api = fakeApi();
    const look = { deck: 'egito', race: 'egipcio' } as const;
    savePrefs(fake.store, { ...DEFAULT_PREFS, look });
    await challengeFriend({ api, store: fake.store, controller: fake.controller }, 'Duda', CAIO, 800);
    expect(api.create).toHaveBeenCalledExactlyOnceWith('Duda', 800, look, true);
    expect(loadSeat(fake.store, CODE)).toMatchObject({ guided: true });
  });

  it('sala que não nasceu: o erro sobe, e ninguém é avisado', async () => {
    const { api, auth, deps, store } = setup();
    api.create.mockRejectedValue(new HttpError(429));
    await expect(challengeFriend(deps, 'Duda', CAIO, 300)).rejects.toMatchObject({ status: 429 });
    expect(auth.friends).not.toHaveBeenCalled();
    expect(loadSeat(store, CODE)).toBeNull();
  });

  it.each<[string, unknown]>([
    ['sem resposta', () => Promise.reject(new Error('sem rede'))],
    ['a amizade acabou', { result: 'GONE', news: newsOf() }],
    ['os amigos desligados', null],
  ])('%s: a sala existe, e o aviso não chegou', async (_why, answer) => {
    const { deps, store } = setup({ invite_friend: answer });
    expect(await challengeFriend(deps, 'Duda', CAIO, 300)).toEqual({ room: CODE, told: false });
    expect(loadSeat(store, CODE)).not.toBeNull();
  });
});

describe('undoChallenge', () => {
  const invite = sentInvite({ room: CODE });

  it('tira o convite, sai da sala com o assento guardado e fecha a conexão', async () => {
    const { api, auth, deps, store } = setup();
    saveSeat(store, CODE, seat());
    const undone = undoChallenge(deps, invite);
    await flush();
    expect(auth.friends.mock.calls).toEqual([['undo_invite', { invite: invite.id }]]);
    const [connection] = api.connections;
    expect(connection!.calls).toEqual(['connect', 'leave']);
    connection!.emitClosed(1000, true);
    expect(await undone).toBe('closed');
    expect(connection!.calls.at(-1)).toBe('close');
    expect(loadSeat(store, CODE)).toBeNull();
  });

  it('espera a sala responder antes de sair: antes disso, o pedido se perde', async () => {
    const { api, deps, store } = setup(undefined, false);
    saveSeat(store, CODE, seat());
    const undone = undoChallenge(deps, invite);
    await flush();
    const [connection] = api.connections;
    expect(connection!.calls).toEqual(['connect']);
    connection!.emitRoom(roomMessage());
    connection!.emitRoom(roomMessage());
    expect(connection!.calls).toEqual(['connect', 'leave']);
    connection!.emitClosed(1000, true);
    expect(await undone).toBe('closed');
  });

  it('sem o assento neste aparelho, só o convite sai', async () => {
    const { api, deps } = setup();
    expect(await undoChallenge(deps, invite)).toBe('undone');
    expect(api.connect).not.toHaveBeenCalled();
  });

  it('a partida já começou: não sai dela', async () => {
    const { api, deps, store } = setup(undefined, false);
    saveSeat(store, CODE, seat());
    const undone = undoChallenge(deps, invite);
    await flush();
    api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING' }));
    expect(await undone).toBe('undone');
    expect(api.connections[0]!.calls).toEqual(['connect', 'close']);
    expect(loadSeat(store, CODE)).not.toBeNull();
  });

  it('a sala que não responde não prende a tela', async () => {
    vi.useFakeTimers();
    const { api, deps, store } = setup(undefined, false);
    saveSeat(store, CODE, seat());
    const undone = undoChallenge(deps, invite);
    await vi.advanceTimersByTimeAsync(UNDO_LIMIT_MS);
    expect(await undone).toBe('undone');
    expect(api.connections[0]!.calls).toEqual(['connect', 'close']);
    vi.useRealTimers();
  });

  it('a sala que já não existe também está fechada', async () => {
    const { api, deps, store } = setup(undefined, false);
    saveSeat(store, CODE, seat());
    const undone = undoChallenge(deps, invite);
    await flush();
    api.connections[0]!.emitClosed(4000, true);
    expect(await undone).toBe('closed');
  });

  it.each<[string, unknown]>([
    ['sem resposta', () => Promise.reject(new Error('sem rede'))],
    ['os amigos desligados', null],
  ])('%s: a sala fica como estava', async (_why, answer) => {
    const { api, deps, store } = setup({ undo_invite: answer });
    saveSeat(store, CODE, seat());
    expect(await undoChallenge(deps, invite)).toBe('silent');
    expect(api.connect).not.toHaveBeenCalled();
    expect(loadSeat(store, CODE)).not.toBeNull();
  });
});

beforeEach(() => void vi.useRealTimers());
