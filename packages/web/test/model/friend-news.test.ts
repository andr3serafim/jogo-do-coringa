// @vitest-environment jsdom
// As novidades dos amigos: uma resposta velha não desfaz a nova, nada de uma conta chega à outra, e o convite só aparece com a sala à espera.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountController } from '../../src/app/account.ts';
import { friendNewsOf } from '../../src/app/friend-news.ts';
import { friendWatchOf, PACE_MS, REST_AFTER_MS, REST_MS } from '../../src/app/friend-watch.ts';
import { REQUEST_LIMIT_MS } from '../../src/app/limited.ts';
import { ACCOUNT_KEY } from '../../src/model/account.ts';
import type { RoomApi } from '../../src/app/room-api.ts';
import type { News } from '../../src/model/invites.ts';
import { saveSeat, type KeyValueStore } from '../../src/model/storage.ts';
import { fromDuda, inviteOf, newsOf, sentInvite } from '../friends-fixtures.ts';
import { fakeAccount, flush, sessionOf } from '../ui/account-harness.tsx';
import { HttpError, type RoomInfoResponse } from '@coringa/protocol';

/** Outra aba entrou com outra conta. */
const enter = (keys: KeyValueStore, controller: AccountController, id: string) => {
  const detach = controller.attach(window);
  keys.set(ACCOUNT_KEY, sessionOf(id));
  window.dispatchEvent(new StorageEvent('storage', { key: ACCOUNT_KEY }));
  detach();
};

const later = () => {
  let answer: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((resolve) => (answer = resolve));
  return { promise, answer: (value: unknown) => answer(value) };
};

const NOTHING = { requests: null, invites: [], mine: [], arrived: null };
/** O quadro, que as telas leem, e o vigia, que pergunta. */
function both(controller: AccountController) {
  const [board, watch] = [friendNewsOf(controller), friendWatchOf(controller)];
  return {
    getSnapshot: board.getSnapshot,
    subscribe: board.subscribe,
    refresh: () => watch.refresh(),
    noteRequests: (requests: number) => watch.noteRequests(requests),
  };
}
const withNews = (requests: unknown) => fakeAccount({ friends: { friend_news: { requests } } });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('a pessoa sentou numa sala (`arrive`)', () => {
  const invite = inviteOf();
  function seated(accept: unknown, news: Partial<News> = { invites: [invite] }) {
    const fake = fakeAccount({ friends: { friend_news: newsOf(news), accept_invite: accept } });
    const calls = (name: string) => fake.auth.friends.mock.calls.filter(([call]) => call === name);
    return { ...fake, watch: friendWatchOf(fake.controller), calls };
  }
  const OK = { result: 'OK', news: newsOf() };

  it('pergunta pelas novidades e aceita o convite daquela sala', async () => {
    const { watch, calls } = seated(OK);
    await watch.arrive(invite.room, ['Caio']);
    expect(calls('friend_news')).toHaveLength(1);
    expect(calls('accept_invite')).toEqual([['accept_invite', { invite: invite.id }]]);
  });

  it('a pergunta que já está no ar serve', async () => {
    const { watch, calls } = seated(OK);
    void watch.refresh();
    await watch.arrive(invite.room, ['Caio']);
    expect(calls('friend_news')).toHaveLength(1);
    expect(calls('accept_invite')).toHaveLength(1);
  });

  it.each<[string, string, string[]]>([
    ['sala sem convite', 'H7K2QP', ['Caio']],
    ['o mesmo código, com outra pessoa', invite.room, ['Zeca']],
    ['ninguém na sala', invite.room, []],
  ])('%s: não aceita nada', async (_why, room, others) => {
    const { watch, calls } = seated(OK);
    await watch.arrive(room, others);
    expect(calls('accept_invite')).toEqual([]);
  });

  it('sem resposta, tenta até três vezes', async () => {
    const { watch, calls } = seated(() => Promise.reject(new Error('sem rede')));
    const done = watch.arrive(invite.room, ['Caio']);
    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    expect(calls('accept_invite')).toHaveLength(3);
  });

  it('respondeu na segunda: para ali', async () => {
    let times = 0;
    const { watch, calls } = seated(() => (++times === 1 ? Promise.reject(new Error('sem rede')) : Promise.resolve({ result: 'GONE', news: newsOf() })));
    const done = watch.arrive(invite.room, ['Caio']);
    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    expect(calls('accept_invite')).toHaveLength(2);
  });

  it('trocou a conta no meio: a outra não aceita por ela', async () => {
    const { watch, calls, store, controller } = seated(() => Promise.reject(new Error('sem rede')));
    const done = watch.arrive(invite.room, ['Caio']);
    await flush();
    enter(store, controller, 'u2');
    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    expect(calls('accept_invite')).toHaveLength(1);
  });
});

describe('FriendNews', () => {
  it('é um por controlador, e começa sem saber de nada', () => {
    const { controller } = withNews(2);
    const news = friendNewsOf(controller);
    expect(friendNewsOf(controller)).toBe(news);
    expect(friendWatchOf(controller)).toBe(friendWatchOf(controller));
    expect(news.getSnapshot()).toEqual(NOTHING);
    expect(news.getSnapshot()).toBe(news.getSnapshot());
  });

  it.each([2, 0])('a resposta %i chega às telas', async (requests) => {
    const { controller, auth } = withNews(requests);
    const news = both(controller);
    const heard = vi.fn();
    news.subscribe(heard);
    await news.refresh();
    expect(auth.friends).toHaveBeenCalledExactlyOnceWith('friend_news', {});
    expect(news.getSnapshot()).toEqual({ ...NOTHING, requests });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['sem rede', () => Promise.reject(new Error('sem rede'))],
    ['com texto no lugar do número', () => Promise.resolve({ requests: '2' })],
    ['com número negativo', () => Promise.resolve({ requests: -1 })],
    ['com o número solto', () => Promise.resolve(2)],
  ])('%s, fica o que já se sabia', async (_name, broken) => {
    const { controller, auth } = withNews(2);
    const news = both(controller);
    await news.refresh();
    auth.friends.mockImplementationOnce(broken);
    await news.refresh();
    expect(news.getSnapshot()).toEqual({ ...NOTHING, requests: 2 });
  });

  it('desligados no banco, o número some', async () => {
    const { controller, auth } = withNews(2);
    const news = both(controller);
    await news.refresh();
    auth.friends.mockResolvedValueOnce(null);
    await news.refresh();
    expect(news.getSnapshot()).toEqual(NOTHING);
  });

  it('o pedido pendurado acaba em 10 segundos, e nada muda', async () => {
    const { controller, auth } = withNews(2);
    const news = both(controller);
    auth.friends.mockReturnValueOnce(new Promise(() => undefined));
    let done = false;
    void news.refresh().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(REQUEST_LIMIT_MS);
    await flush();
    expect([done, news.getSnapshot()]).toEqual([true, NOTHING]);
  });

  it('a resposta velha que chega por último não desfaz a nova', async () => {
    const { controller, auth } = withNews(0);
    const news = both(controller);
    const [old, fresh] = [later(), later()];
    auth.friends.mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    const asked = [news.refresh(), news.refresh()];
    await flush();
    fresh.answer({ requests: 1 });
    await flush();
    old.answer({ requests: 5 });
    await Promise.all(asked);
    expect(news.getSnapshot().requests).toBe(1);
  });

  it('o que a lista contou vale mais que a pergunta que já tinha saído, e menos que a próxima', async () => {
    const { controller, auth } = withNews(3);
    const news = both(controller);
    const old = later();
    auth.friends.mockReturnValueOnce(old.promise);
    const asked = news.refresh();
    await flush();
    news.noteRequests(1);
    old.answer({ requests: 2 });
    await asked;
    expect(news.getSnapshot()).toEqual({ ...NOTHING, requests: 1 });
    await news.refresh();
    expect(news.getSnapshot()).toEqual({ ...NOTHING, requests: 3 });
  });

  it('a resposta de uma conta não chega à outra', async () => {
    const { controller, auth, store } = withNews(3);
    const news = both(controller);
    news.noteRequests(4);
    const old = later();
    auth.friends.mockReturnValueOnce(old.promise);
    const asked = news.refresh();
    await flush();
    enter(store, controller, 'u2');
    expect(news.getSnapshot()).toEqual(NOTHING);
    old.answer({ requests: 2 });
    await asked;
    expect(news.getSnapshot()).toEqual(NOTHING);
  });

  it('o convidado não pergunta nada, e nada se anota dele', async () => {
    const { controller, load } = fakeAccount({ signedIn: false });
    const news = both(controller);
    await news.refresh();
    news.noteRequests(4);
    expect(load).not.toHaveBeenCalled();
    expect(news.getSnapshot()).toEqual(NOTHING);
  });
});

// ----- Os convites -----

/** As salas do servidor de mentira. A que não está aqui não existe. */
const roomsOf = (rooms: Record<string, Partial<RoomInfoResponse> | Error>) => {
  const info = vi.fn((code: string): Promise<RoomInfoResponse> => {
    const room = rooms[code] ?? new HttpError(404);
    return room instanceof Error ? Promise.reject(room) : Promise.resolve({ code, status: 'LOBBY', nicknames: [], full: false, ...room });
  });
  return { info, api: { info } as unknown as RoomApi };
};
const WAITING = { K7M2QX: { nicknames: ['Caio'] }, H7K2QP: { nicknames: ['Duda'] } };

/** A conta com essas novidades, e a tela de menu aberta. */
function watched(news: Partial<News>, rooms: Parameters<typeof roomsOf>[0] = WAITING) {
  let now = newsOf(news);
  const fake = fakeAccount({ friends: { friend_news: () => now, dismiss_invite: () => ({ result: 'OK', news: now }) } });
  const room = roomsOf(rooms);
  const watch = friendWatchOf(fake.controller);
  const open = () => watch.watch({ api: room.api, store: fake.store });
  const calls = (name: string) => fake.auth.friends.mock.calls.filter(([call]) => call === name);
  return { ...fake, ...room, news: both(fake.controller), watch, open, calls, asked: () => calls('friend_news').length, turn: (next: Partial<News>) => void (now = newsOf(next)) };
}
const settle = flush;
const hide = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  document.dispatchEvent(new Event('visibilitychange'));
};
const ids = (list: { id: string }[]) => list.map(({ id }) => id);

describe('o convite que chega', () => {
  afterEach(() => void vi.restoreAllMocks());

  it('só aparece depois de conferir que a sala espera, com quem chamou dentro, e confere uma vez só', async () => {
    const { news, open, info, asked } = watched({ requests: 1, invites: [inviteOf(), fromDuda()] });
    const stop = open();
    await flush();
    await settle();
    expect(news.getSnapshot()).toMatchObject({ requests: 1, invites: [{ nickname: 'Caio', room: 'K7M2QX' }, { nickname: 'Duda' }] });
    await vi.advanceTimersByTimeAsync(PACE_MS * 2);
    await settle();
    expect([asked(), info.mock.calls.length]).toEqual([3, 2]);
    stop();
  });

  it('não aparece enquanto a sala não responde', async () => {
    const { news, open, info } = watched({ invites: [inviteOf()] });
    info.mockReturnValue(new Promise(() => undefined));
    const stop = open();
    await settle();
    expect(info).toHaveBeenCalledTimes(1);
    expect(news.getSnapshot().invites).toEqual([]);
    stop();
  });

  it.each<[string, Parameters<typeof roomsOf>[0]]>([
    ['que não existe mais', {}],
    ['que já começou', { K7M2QX: { status: 'PLAYING', nicknames: ['Caio', 'Duda'], full: true } }],
    ['que encheu', { K7M2QX: { nicknames: ['Caio', 'Duda'], full: true } }],
    ['de que quem chamou saiu', { K7M2QX: { nicknames: [] } }],
    ['que agora é de outra pessoa', { K7M2QX: { nicknames: ['Zeca'] } }],
  ])('a sala %s: não aparece, e o convite é dispensado uma vez', async (_name, rooms) => {
    const { news, open, calls } = watched({ invites: [inviteOf()] }, rooms);
    const stop = open();
    await settle();
    await vi.advanceTimersByTimeAsync(PACE_MS * 2);
    await settle();
    expect(news.getSnapshot().invites).toEqual([]);
    expect(calls('dismiss_invite')).toEqual([['dismiss_invite', { invite: inviteOf().id }]]);
    stop();
  });

  it('sem resposta do servidor do jogo, aparece: quem diz é o toque', async () => {
    const { news, open, calls } = watched({ invites: [inviteOf()] }, { K7M2QX: new Error('sem rede') });
    const stop = open();
    await settle();
    expect(ids(news.getSnapshot().invites)).toEqual([inviteOf().id]);
    expect(calls('dismiss_invite')).toEqual([]);
    stop();
  });

  it('a sala cheia porque a pessoa já está nela não é fechada', async () => {
    const { news, open, store } = watched({ invites: [inviteOf()] }, { K7M2QX: { nicknames: ['Caio', 'Bia'], full: true } });
    saveSeat(store, 'K7M2QX', { token: 't', playerId: 'p2', nickname: 'Bia' });
    const stop = open();
    await settle();
    expect(news.getSnapshot().invites).toHaveLength(1);
    stop();
  });

  it('dispensado, some na hora e não volta com a resposta atrasada', async () => {
    const { news, watch, open, auth } = watched({ invites: [inviteOf(), fromDuda()] });
    const stop = open();
    await settle();
    const late = later();
    auth.friends.mockReturnValueOnce(late.promise);
    void watch.dismiss(inviteOf().id);
    expect(ids(news.getSnapshot().invites)).toEqual([fromDuda().id]);
    // A pergunta que saiu antes de o banco gravar, e a própria resposta com a lista de antes.
    await news.refresh();
    late.answer({ result: 'OK', news: newsOf({ invites: [inviteOf(), fromDuda()] }) });
    await settle();
    expect(ids(news.getSnapshot().invites)).toEqual([fromDuda().id]);
    stop();
  });

  it('ao voltar de uma partida, pergunta na hora e confere a sala de novo', async () => {
    const { news, open, info, asked } = watched({ invites: [inviteOf()] });
    open()();
    await settle();
    await vi.advanceTimersByTimeAsync(PACE_MS * 3);
    expect(asked()).toBe(1);
    info.mockRejectedValue(new HttpError(404));
    const stop = open();
    expect(news.getSnapshot().invites).toEqual([]);
    await settle();
    expect(asked()).toBe(2);
    expect(news.getSnapshot().invites).toEqual([]);
    stop();
  });

  it('o convite torto sai, e os outros ficam; do banco de antes, sem eles, só os pedidos', async () => {
    const broken = [{ ...inviteOf(), room: 'K7M' }, { ...inviteOf(), host: '' }, { ...inviteOf(), hp: 0 }, { ...inviteOf(), at: 'ontem' }, { ...inviteOf(), friend: null }, null];
    const { news, open, turn } = watched({ invites: [...broken, fromDuda()] as never, mine: [{ ...sentInvite(), accepted: 'sim' }, sentInvite()] as never });
    const stop = open();
    await settle();
    expect(ids(news.getSnapshot().invites)).toEqual([fromDuda().id]);
    expect(news.getSnapshot().mine).toEqual([sentInvite({ at: expect.any(String) as string })]);
    turn({ requests: 2, invites: undefined, mine: undefined });
    await news.refresh();
    expect(news.getSnapshot()).toEqual({ ...NOTHING, requests: 2 });
    stop();
  });

  it('sem novidade, as telas não redesenham', async () => {
    const { news, open } = watched({ invites: [inviteOf()] });
    const stop = open();
    await settle();
    const heard = vi.fn();
    news.subscribe(heard);
    const before = news.getSnapshot();
    await vi.advanceTimersByTimeAsync(PACE_MS * 3);
    await settle();
    expect(heard).not.toHaveBeenCalled();
    expect(news.getSnapshot()).toBe(before);
    stop();
  });

  it('a lista que chega antes não joga fora os convites da resposta que já vinha', async () => {
    const { news, open, auth, turn } = watched({ requests: 2, mine: [sentInvite()] });
    const stop = open();
    await settle();
    expect(news.getSnapshot().mine).toHaveLength(1);
    // Bloqueou pelo perfil: o vigia pergunta de novo, e `/amigos` abre e recebe a lista antes.
    turn({});
    const fresh = later();
    auth.friends.mockReturnValueOnce(fresh.promise);
    const asked = news.refresh();
    await flush();
    news.noteRequests(1);
    fresh.answer(newsOf({ requests: 2, invites: [inviteOf()], mine: [] }));
    await asked;
    await settle();
    expect(news.getSnapshot()).toMatchObject({ requests: 1, invites: [{ nickname: 'Caio' }], mine: [] });
    stop();
  });

  it('o que a lista contou não apaga os convites', async () => {
    const { news, open } = watched({ requests: 2, invites: [inviteOf()] });
    const stop = open();
    await settle();
    news.noteRequests(1);
    expect(news.getSnapshot()).toMatchObject({ requests: 1, invites: [{ nickname: 'Caio' }] });
    stop();
  });

  it('a conferência de uma conta não chega à outra', async () => {
    const { news, open, info, store, controller } = watched({ invites: [inviteOf()] });
    const room = later();
    info.mockReturnValueOnce(room.promise as Promise<RoomInfoResponse>);
    const stop = open();
    await settle();
    enter(store, controller, 'u2');
    room.answer({ code: 'K7M2QX', status: 'LOBBY', nicknames: ['Caio'], full: false });
    await settle();
    expect(news.getSnapshot()).toEqual(NOTHING);
    stop();
  });
});

describe('o amigo que aceitou', () => {
  const MINE = { B8N3RY: { nicknames: ['Bia', 'Caio'], full: true } };
  const seat = { token: 't', playerId: 'p1' as const, nickname: 'Bia' };

  it('avisa quem tem o assento da sala, se ela ainda espera', async () => {
    const { news, open, store } = watched({ mine: [sentInvite({ accepted: true })] }, MINE);
    saveSeat(store, 'B8N3RY', seat);
    const stop = open();
    await settle();
    expect(news.getSnapshot().arrived).toMatchObject({ nickname: 'Caio', room: 'B8N3RY' });
    stop();
  });

  it.each<[string, { accepted?: boolean; seen?: boolean }, boolean]>([
    ['sem o assento neste aparelho', { accepted: true }, false],
    ['que ainda não aceitou', {}, true],
    ['que a pessoa já viu', { accepted: true, seen: true }, true],
  ])('%s, nada, e nem se pergunta pela sala', async (_name, extra, seated) => {
    const { news, open, store, info, calls } = watched({ mine: [sentInvite(extra)] }, MINE);
    if (seated) saveSeat(store, 'B8N3RY', seat);
    const stop = open();
    await settle();
    expect(news.getSnapshot().arrived).toBeNull();
    expect(info).not.toHaveBeenCalled();
    expect(calls('dismiss_invite')).toEqual([]);
    stop();
  });

  it('de uma sala que já jogou, nada, e o convite é dado por visto', async () => {
    const { news, open, store, calls } = watched({ mine: [sentInvite({ accepted: true })] }, { B8N3RY: { status: 'FINISHED', nicknames: ['Bia', 'Caio'], full: true } });
    saveSeat(store, 'B8N3RY', seat);
    const stop = open();
    await settle();
    expect(news.getSnapshot().arrived).toBeNull();
    expect(calls('dismiss_invite')).toEqual([['dismiss_invite', { invite: sentInvite().id }]]);
    stop();
  });

  it('sem resposta do servidor do jogo, espera a próxima pergunta', async () => {
    const { news, open, store, info, calls } = watched({ mine: [sentInvite({ accepted: true })] }, MINE);
    saveSeat(store, 'B8N3RY', seat);
    info.mockRejectedValueOnce(new Error('sem rede'));
    const stop = open();
    await settle();
    expect([news.getSnapshot().arrived, calls('dismiss_invite')]).toEqual([null, []]);
    await vi.advanceTimersByTimeAsync(PACE_MS);
    await settle();
    expect(news.getSnapshot().arrived).toMatchObject({ nickname: 'Caio' });
    stop();
  });
});

describe('o ritmo das perguntas', () => {
  afterEach(() => void vi.restoreAllMocks());

  it('agora, e a cada 20 segundos; parada, nunca mais', async () => {
    const { open, asked } = watched({});
    const stop = open();
    await flush();
    expect(asked()).toBe(1);
    await vi.advanceTimersByTimeAsync(PACE_MS - 1);
    expect(asked()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked()).toBe(2);
    stop();
    await vi.advanceTimersByTimeAsync(PACE_MS * 10);
    window.dispatchEvent(new Event('pointerdown'));
    hide(false);
    expect(asked()).toBe(2);
    expect([PACE_MS, REST_MS, REST_AFTER_MS]).toEqual([20_000, 60_000, 600_000]);
  });

  it('com o Início perguntando no mesmo instante, uma pergunta só', async () => {
    const { news, open, asked } = watched({});
    void news.refresh();
    const stop = open();
    await flush();
    expect(asked()).toBe(1);
    stop();
  });

  it('depois de 10 minutos sem toque nem tecla, a cada 60 segundos; o toque a traz de volta', async () => {
    const { open, asked } = watched({});
    const stop = open();
    await vi.advanceTimersByTimeAsync(REST_AFTER_MS);
    const rested = asked();
    await vi.advanceTimersByTimeAsync(REST_MS * 3);
    expect(asked()).toBe(rested + 3);
    await vi.advanceTimersByTimeAsync(5_000);
    window.dispatchEvent(new Event('keydown'));
    await flush();
    expect(asked()).toBe(rested + 4);
    await vi.advanceTimersByTimeAsync(PACE_MS);
    expect(asked()).toBe(rested + 5);
    stop();
  });

  it('o toque de quem não parou não pergunta nada', async () => {
    const { open, asked } = watched({});
    const stop = open();
    await vi.advanceTimersByTimeAsync(5_000);
    window.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(asked()).toBe(1);
    stop();
  });

  it('com a aba escondida, nunca; ao voltar, na hora', async () => {
    const { open, asked } = watched({});
    const stop = open();
    await flush();
    hide(true);
    await vi.advanceTimersByTimeAsync(PACE_MS * 5);
    expect(asked()).toBe(1);
    hide(false);
    await flush();
    expect(asked()).toBe(2);
    await vi.advanceTimersByTimeAsync(PACE_MS);
    expect(asked()).toBe(3);
    stop();
  });

  it('aberta já escondida, espera a pessoa chegar', async () => {
    const { open, asked } = watched({});
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const stop = open();
    await vi.advanceTimersByTimeAsync(PACE_MS * 2);
    expect(asked()).toBe(0);
    stop();
  });
});
