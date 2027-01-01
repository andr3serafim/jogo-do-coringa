import { HttpError, type RoomClientOptions } from '@coringa/protocol';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forgetChallenge, pendingChallenge } from '../../src/model/challenge-intent.ts';
import { createRoomApi } from '../../src/app/room-api.ts';
import { getDiagnosticContext } from '../../src/app/diagnostic-context.ts';
import { forgetAccept, forgetRival, pendingAccept, pendingRival, requestAccept } from '../../src/model/invite-intent.ts';
import { DEFAULT_PREFS, loadSeat, saveNickname, savePrefs, saveSeat, type KeyValueStore } from '../../src/model/storage.ts';
import { urls as bestiario } from '../../src/looks/bestiario/index.ts';
import { urls as celestial } from '../../src/looks/celestial/index.ts';
import { portrait, urls as egipcio } from '../../src/looks/egipcio/index.ts';
import { resetPacks } from '../../src/looks/load.ts';
import { currentNotice, forgetIntent, requestSearch, takeFresh } from '../../src/model/queue-intent.ts';
import { RoomGate } from '../../src/ui/screens/RoomGate.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { mailOf } from '../../src/app/mail.ts';
import { progressOf } from '../../src/app/progress.ts';
import { progressOfLevel9 } from '../progress-fixtures.ts';
import { inviteOf, newsOf } from '../friends-fixtures.ts';
import { fakeAccount, flush } from './account-harness.tsx';
import { FakeConnection, scenarioAt, stateMessage, viewAt } from '../fixtures.ts';
import { CODE, fakeApi, info, joined, memoryStore, roomMessage, seat, seriousViolations, TOKEN } from './support.tsx';

beforeEach(() => {
  window.history.replaceState(null, '', `/s/${CODE}`);
});

afterEach(() => {
  vi.restoreAllMocks();
});

interface SetupOptions {
  code?: string | null;
  seated?: boolean;
  /** Onde fica a marca da recarga; `'padrão'` não passa nada, e a tela abre o `sessionStorage` de verdade. */
  marks?: ReturnType<typeof memoryStore> | 'padrão';
  /** `false`: a conexão não traz `room` até o teste emitir (como a de verdade antes do `hello` aceito). */
  room?: boolean;
}

function setup(options: SetupOptions = {}) {
  const api = fakeApi({ room: options.room ?? true });
  const store = memoryStore();
  const reload = vi.fn();
  const marks = options.marks === 'padrão' ? undefined : (options.marks ?? memoryStore());
  if (options.seated) saveSeat(store, CODE, seat());
  const user = userEvent.setup();
  const code = options.code === undefined ? CODE : options.code;
  const view = render(<RoomGate code={code} api={api} store={store} reload={reload} marks={marks} />);
  return { api, store, reload, marks, user, ...view };
}

async function fillNickname(user: ReturnType<typeof userEvent.setup>, text: string) {
  const field = screen.getByLabelText('Seu apelido');
  await user.clear(field);
  if (text !== '') {
    await user.click(field);
    await user.paste(text);
  }
}

describe('entrada: código', () => {
  it('código fora do formato mostra "Código inválido" e não chama o servidor', () => {
    const { api } = setup({ code: null });
    expect(screen.getByRole('heading', { name: 'Código inválido' })).toBeInTheDocument();
    expect(api.info).not.toHaveBeenCalled();
    expect(api.connect).not.toHaveBeenCalled();
  });

  it('digitar outro código (ou o link) navega para a sala', async () => {
    const { user } = setup({ code: null });
    await user.type(screen.getByLabelText('Digite outro código'), ' 7kq2md ');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(window.location.pathname).toBe('/s/7KQ2MD');
  });

  it('um código ainda inválido avisa no campo', async () => {
    const { user } = setup({ code: null });
    await user.type(screen.getByLabelText('Digite outro código'), 'oi');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Esse não parece um código de sala');
  });

  it('axe: sem violações na tela de código inválido', async () => {
    const { container } = setup({ code: null });
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('entrada: o desafio (spec 2026-12-28-convite-amigo §3.3)', () => {
  const GOAL = /^Seu Ataque passou da Defesa\?/;
  const accept = () => screen.getByRole('button', { name: 'Aceitar o desafio' });

  async function gate(prepare: (store: ReturnType<typeof memoryStore>) => void = () => undefined, extra: Parameters<typeof info>[0] = {}) {
    const api = fakeApi({ room: false });
    api.info.mockResolvedValue(info(extra));
    const store = memoryStore();
    prepare(store);
    const user = userEvent.setup();
    const view = render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    await screen.findByLabelText('Seu apelido');
    return { api, store, user, ...view };
  }

  it('quem nunca jogou lê quem o chamou e o objetivo, com o nome de quem o espera', async () => {
    const { container } = await gate();
    expect(screen.getByRole('heading', { level: 1, name: 'Ana te desafiou' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText(GOAL)).toHaveTextContent('A diferença sai da vida de Ana. Quem zerar primeiro perde.');
    expect(accept()).toBeEnabled();
    expect(screen.queryByText(CODE)).not.toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it.each<[string, (store: ReturnType<typeof memoryStore>) => void]>([
    ['fez o tutorial', (store) => store.set('coringa:tutorial', 'done')],
    ['pulou o tutorial', (store) => store.set('coringa:tutorial', 'skipped')],
    ['já jogou com um apelido', (store) => store.set('coringa:apelido', 'Bia')],
  ])('quem %s não lê o objetivo', async (_who, prepare) => {
    await gate(prepare);
    expect(screen.getByRole('heading', { level: 1, name: 'Ana te desafiou' })).toBeInTheDocument();
    expect(screen.queryByText(GOAL)).not.toBeInTheDocument();
  });

  it('sala sem ninguém (quem chamou saiu): entra, sem falar em desafio', async () => {
    const { api, user } = await gate(undefined, { nicknames: [] });
    expect(screen.getByRole('heading', { level: 1, name: `Entrar na sala ${CODE}` })).toBeInTheDocument();
    await fillNickname(user, 'Duda');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    const connection = await vi.waitFor(() => api.connections[0]!);
    act(() => connection.emitRoom(roomMessage({ seats: [SEATS[1]!] })));
    act(() => connection.emitRoom(roomMessage({ seats: SEATS })));
    expect(connection.calls).not.toContain('ready:true');
  });

  const SEATS = (['p1', 'p2'] as const).map((playerId) => ({
    playerId,
    nickname: playerId === 'p1' ? 'Ana' : 'Duda',
    connected: true,
    ready: false,
    wantsRematch: false,
  }));

  it('aceitar já marca o pronto, uma vez só: depois de uma queda, quem marca é a pessoa', async () => {
    const { api, user } = await gate();
    await fillNickname(user, 'Duda');
    await user.click(accept());
    const connection = await vi.waitFor(() => api.connections[0]!);
    expect(connection.calls).not.toContain('ready:true');
    act(() => connection.emitRoom(roomMessage({ seats: SEATS })));
    expect(connection.calls.filter((call) => call.startsWith('ready'))).toEqual(['ready:true']);
    expect(await screen.findByRole('heading', { level: 1, name: 'Contra Ana' })).toBeInTheDocument();

    act(() => connection.emitRoom(roomMessage({ seats: [SEATS[0]!, { ...SEATS[1]!, ready: true }] })));
    act(() => connection.emitClosed(1006, false));
    act(() => connection.emit({ type: 'open' }));
    act(() => connection.emitRoom(roomMessage({ seats: SEATS })));
    expect(connection.calls.filter((call) => call.startsWith('ready'))).toEqual(['ready:true']);
  });

  it('quem volta com o assento guardado não é marcado sozinho', () => {
    const { api } = setup({ seated: true, room: false });
    act(() => api.connections[0]!.emitRoom(roomMessage({ seats: SEATS })));
    expect(api.connections[0]!.calls).not.toContain('ready:true');
  });
});

// O convite da lista de amigos: a pessoa já disse que sim, e quem conferiu a sala foi o botão.
describe('entrada: o convite de um amigo (progressão, §7)', () => {
  const invite = inviteOf({ room: CODE });
  const SEATS = [
    { playerId: 'p1' as const, nickname: 'Caio', connected: true, ready: false, wantsRematch: false },
    { playerId: 'p2' as const, nickname: 'Bia', connected: true, ready: false, wantsRematch: false },
  ];
  const settle = () => act(flush);
  const title = () => screen.getByRole('heading', { level: 1 }).textContent;

  interface Entry {
    standing?: 'open' | 'closed';
    nickname?: string;
    strict?: boolean;
    prepare?: (api: ReturnType<typeof fakeApi>, store: KeyValueStore) => void;
    /** Recarregar a página, ou abrir o link: sem a intenção. */
    plain?: boolean;
  }
  async function enter({ standing = 'open', nickname = 'Bia', strict = false, prepare = () => undefined, plain = false }: Entry = {}) {
    const OK = { result: 'OK', news: newsOf() };
    const fake = fakeAccount({ friends: { friend_news: newsOf({ invites: [invite] }), accept_invite: OK, dismiss_invite: OK } });
    const api = fakeApi({ room: false });
    api.info.mockResolvedValue(info({ nicknames: ['Caio'] }));
    if (nickname !== '') saveNickname(fake.store, nickname);
    prepare(api, fake.store);
    forgetAccept();
    if (!plain) requestAccept(invite, standing);
    const user = userEvent.setup();
    const view = render(<RoomGate code={CODE} api={api} store={fake.store} marks={memoryStore()} />, { wrapper: fake.wrapper, reactStrictMode: strict });
    await settle();
    const calls = (name: string) => fake.auth.friends.mock.calls.filter(([call]) => call === name).map(([, args]) => args);
    const press = async (name: string) => {
      await user.click(screen.getByRole('button', { name }));
      await settle();
    };
    return { ...fake, ...view, api, calls, user, press };
  }

  it.each([false, true])('entra sem formulário e já pronto, e só com o assento garantido quem chamou fica sabendo (modo estrito: %s)', async (strict) => {
    const { api, calls, store } = await enter({ strict });
    expect(screen.queryByLabelText('Seu apelido')).toBeNull();
    expect(api.info).not.toHaveBeenCalled();
    expect(api.join).toHaveBeenCalledExactlyOnceWith(CODE, 'Bia');
    expect(loadSeat(store, CODE)).toMatchObject({ playerId: 'p2', owner: 'u1' });
    expect(calls('accept_invite')).toEqual([]);
    const connection = api.connections.at(-1)!;
    act(() => connection.emitRoom(roomMessage({ seats: SEATS })));
    await settle();
    expect(title()).toBe('Contra Caio');
    expect(connection.calls.filter((call) => call.startsWith('ready'))).toEqual(['ready:true']);
    expect(calls('accept_invite')[0]).toEqual({ invite: invite.id });
  });

  it('a intenção vale para uma entrada: depois dela, a tela é a do link', async () => {
    const { unmount, store } = await enter();
    unmount();
    store.remove(`coringa:sala:${CODE}`);
    expect(pendingAccept(CODE)).toBeNull();
  });

  it('pelo link, ou depois de recarregar, a tela é a de sempre, e aceitar também avisa quem chamou', async () => {
    const { api, calls, press } = await enter({ plain: true });
    expect(title()).toBe('Caio te desafiou');
    expect(screen.getByLabelText('Seu apelido')).toHaveValue('Bia');
    expect(api.join).not.toHaveBeenCalled();
    await press('Aceitar o desafio');
    act(() => api.connections[0]!.emitRoom(roomMessage({ seats: SEATS })));
    await settle();
    expect(calls('accept_invite')).toEqual([{ invite: invite.id }]);
  });

  it('a sala de quem não é o amigo do convite não aceita nada', async () => {
    const { api, calls, press } = await enter({ plain: true, prepare: (api) => void api.info.mockResolvedValue(info({ nicknames: ['Zeca'] })) });
    await press('Aceitar o desafio');
    act(() => api.connections[0]!.emitRoom(roomMessage({ seats: [{ ...SEATS[0]!, nickname: 'Zeca' }, SEATS[1]!] })));
    await settle();
    expect(calls('accept_invite')).toEqual([]);
  });

  it('a que já fechou diz por quê, e oferece desafiar de volta', async () => {
    const { api, calls, container, press } = await enter({ standing: 'closed' });
    expect(title()).toBe('Esse desafio já fechou');
    expect(screen.getByText('Caio saiu, ou a partida já começou. O convite vale por 24 horas, enquanto a sala estiver aberta.')).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((each) => each.textContent)).toEqual(['Desafiar Caio de volta', 'Voltar ao início']);
    expect([api.info, api.join, api.connect].map((call) => call.mock.calls.length)).toEqual([0, 0, 0]);
    expect(calls('dismiss_invite')).toEqual([{ invite: invite.id }]);
    expect(await seriousViolations(container)).toEqual([]);
    await press('Desafiar Caio de volta');
    expect(window.location.pathname).toBe('/amigos');
    expect(pendingRival()).toEqual({ id: invite.friend, nickname: 'Caio' });
    forgetRival();
  });

  it('"Voltar ao início" volta', async () => {
    const { press } = await enter({ standing: 'closed' });
    await press('Voltar ao início');
    expect(window.location.pathname).toBe('/');
  });

  it.each([404, 409])('encheu ou fechou entre a pergunta e a entrada (%i): a mesma tela, e não "Sala cheia"', async (status) => {
    const { calls } = await enter({ prepare: (api) => void api.join.mockRejectedValue(new HttpError(status)) });
    expect(title()).toBe('Esse desafio já fechou');
    expect(screen.getByRole('button', { name: 'Desafiar Caio de volta' })).toBeInTheDocument();
    expect(calls('dismiss_invite')).toEqual([{ invite: invite.id }]);
  });

  it('sem internet ao entrar: "Tentar de novo" confere a sala e entra sozinho', async () => {
    const { api, press } = await enter({ prepare: (api) => void api.join.mockRejectedValueOnce(new TypeError('fetch')) });
    expect(title()).toBe('Sem conexão');
    await press('Tentar de novo');
    expect(api.info).toHaveBeenCalledTimes(1);
    expect(api.join).toHaveBeenCalledTimes(2);
    expect(api.connect).toHaveBeenCalledTimes(1);
  });

  it('ao tentar de novo, a sala que já é de outra pessoa não recebe ninguém', async () => {
    const { api, press } = await enter({
      prepare: (api) => {
        api.join.mockRejectedValueOnce(new TypeError('fetch'));
        api.info.mockResolvedValue(info({ nicknames: ['Zeca'] }));
      },
    });
    await press('Tentar de novo');
    expect(title()).toBe('Esse desafio já fechou');
    expect(api.join).toHaveBeenCalledTimes(1);
  });

  it('sem apelido, o formulário aparece com o foco, e aceitar segue valendo', async () => {
    const { api, press, user } = await enter({ nickname: '' });
    expect(title()).toBe('Caio te desafiou');
    expect(screen.getByLabelText('Seu apelido')).toHaveFocus();
    expect(api.join).not.toHaveBeenCalled();
    await fillNickname(user, 'Bia');
    await press('Aceitar o desafio');
    act(() => api.connections[0]!.emitRoom(roomMessage({ seats: SEATS })));
    expect(api.connections[0]!.calls).toContain('ready:true');
  });

  it('a conta bloqueada lê o aviso dela', async () => {
    await enter({ prepare: (api) => void api.join.mockRejectedValue(new HttpError(403, undefined, { code: 'ACCOUNT_BLOCKED' })) });
    expect(title()).toBe('Sua conta está bloqueada');
  });

  it('quem já tem o assento daquela sala volta a ele, sem entrar de novo', async () => {
    const { api } = await enter({ prepare: (_api, store) => saveSeat(store, CODE, seat({ playerId: 'p2' })) });
    expect(api.join).not.toHaveBeenCalled();
    expect(api.connect).toHaveBeenCalledTimes(1);
  });
});

describe('entrada: sem token', () => {
  it('avisa cada mensagem recebida do oponente, sem tocar para o próprio envio ou ao reconectar', () => {
    const api = fakeApi();
    const store = memoryStore();
    saveSeat(store, CODE, seat());
    const play = vi.fn();
    const sound: SoundApi = { play, setEnabled() {}, cut() {}, music() {}, setMusicEnabled() {}, setMusicVolume() {} };
    render(<SoundContext value={sound}><RoomGate code={CODE} api={api} store={store} marks={memoryStore()} /></SoundContext>);
    const connection = api.connections[0]!;
    act(() => connection.emitRoom(roomMessage({ chat: true })));
    act(() => connection.emit({ type: 'chat', message: { t: 'chat', playerId: 'p2', nickname: 'Bia', text: 'Oi' } }));
    act(() => connection.emit({ type: 'chat', message: { t: 'chat', playerId: 'p1', nickname: 'Ana', text: 'Olá' } }));
    act(() => connection.emit({ type: 'chat', message: { t: 'chat', playerId: 'p2', nickname: 'Bia', text: 'Boa partida' } }));
    expect(play.mock.calls).toEqual([['chat'], ['chat']]);
    act(() => connection.emitClosed(1006));
    act(() => connection.emitRoom(roomMessage({ chat: true })));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('token salvo conecta direto, sem chamar info', () => {
    const { api } = setup({ seated: true });
    expect(api.info).not.toHaveBeenCalled();
    expect(api.connect).toHaveBeenCalledExactlyOnceWith(CODE, seat());
    // A sala no LOBBY mostra o lobby de verdade (código, assentos), não o espaço reservado.
    expect(screen.getByRole('heading', { name: 'Sala de espera' })).toBeInTheDocument();
    expect(screen.getByText(CODE)).toBeInTheDocument();
  });

  it('LOBBY com vaga pede o apelido (já preenchido), entra, guarda o token e conecta', async () => {
    const store = memoryStore();
    store.set('coringa:apelido', 'Bia');
    const api = fakeApi();
    const user = userEvent.setup();
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);

    expect(await screen.findByLabelText('Seu apelido')).toHaveValue('Bia');
    expect(api.connect).not.toHaveBeenCalled();
    await fillNickname(user, 'Duda');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));

    expect(api.join).toHaveBeenCalledExactlyOnceWith(CODE, 'Duda');
    expect(await screen.findByRole('region', { name: 'Sala' })).toBeInTheDocument();
    expect(loadSeat(store, CODE)).toEqual({ token: TOKEN, playerId: 'p2', nickname: 'Duda', owner: null });
    expect(api.connect).toHaveBeenCalledExactlyOnceWith(CODE, loadSeat(store, CODE));
  });

  it('a aparência (decks e raças, fatia 3): com a preferência fora do padrão, ela vai junto na entrada', async () => {
    const store = memoryStore();
    savePrefs(store, { ...DEFAULT_PREFS, look: { deck: 'celestial', race: 'bufao' } });
    const api = fakeApi();
    const user = userEvent.setup();
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    await screen.findByLabelText('Seu apelido');
    await fillNickname(user, 'Duda');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    expect(api.join).toHaveBeenCalledExactlyOnceWith(CODE, 'Duda', { deck: 'celestial', race: 'bufao' }, true);
  });

  it.each([
    ['só espaços', '   '],
    ['21 emojis', '😀'.repeat(21)],
    ['21 letras', 'a'.repeat(21)],
  ])('apelido inválido (%s): erro no campo e nenhum join', async (_name, nickname) => {
    const { api, user } = setup();
    await screen.findByLabelText('Seu apelido');
    await fillNickname(user, nickname);
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Apelido inválido');
    expect(api.join).not.toHaveBeenCalled();
  });

  it('400 no join vira erro no campo, e dá para corrigir', async () => {
    const { api, user } = setup();
    api.join.mockRejectedValueOnce(new HttpError(400)).mockResolvedValueOnce(joined());
    await screen.findByLabelText('Seu apelido');
    await fillNickname(user, 'Duda');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Apelido inválido');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    expect(await screen.findByRole('region', { name: 'Sala' })).toBeInTheDocument();
  });
});

// Entrar por link também grava o apelido: a reserva vem depois do `info` e antes do `join`.
describe('entrada: o apelido da conta', () => {
  async function gate() {
    const account = fakeAccount({ data: { apelido: 'Bia' }, progress: progressOfLevel9() });
    await progressOf(account.controller).refresh();
    const claim = vi.fn((wanted: string) => Promise.resolve({ nickname: wanted }));
    const api = { ...fakeApi(), claim };
    const user = userEvent.setup();
    render(<RoomGate code={CODE} api={api} store={account.store} marks={memoryStore()} />, { wrapper: account.wrapper });
    await screen.findByLabelText('Seu apelido');
    return { ...account, api, claim, user };
  }
  const enter = () => screen.getByRole('button', { name: 'Aceitar o desafio' });

  it('o novo é reservado, e a pessoa entra com ele', async () => {
    const { api, claim, store, user } = await gate();
    await fillNickname(user, 'Bia Souza');
    await user.click(enter());
    expect(await screen.findByRole('region', { name: 'Sala' })).toBeInTheDocument();
    expect(claim).toHaveBeenCalledExactlyOnceWith('Bia Souza');
    expect(api.join).toHaveBeenCalledExactlyOnceWith(CODE, 'Bia Souza');
    expect(loadSeat(store, CODE)).toMatchObject({ nickname: 'Bia Souza', owner: 'u1' });
  });

  it('recusado: o motivo no campo, com o foco, e não entra', async () => {
    const { api, claim, user } = await gate();
    claim.mockRejectedValue(new HttpError(409, undefined, { code: 'TAKEN' }));
    await fillNickname(user, 'Coringa');
    await user.click(enter());
    expect(await screen.findByRole('alert')).toHaveTextContent('Esse apelido já tem dono. Escolha outro.');
    expect(screen.getByLabelText('Seu apelido')).toHaveFocus();
    expect(api.join).not.toHaveBeenCalled();
    expect(enter()).toBeEnabled();
  });

  it.each<[string, (fake: Awaited<ReturnType<typeof gate>>, error: HttpError) => Promise<void>]>([
    ['ao entrar', async ({ api }, error) => void api.join.mockRejectedValue(error)],
    ['ao reservar o apelido', async ({ claim, user }, error) => {
      claim.mockRejectedValue(error);
      await fillNickname(user, 'Bia Souza');
    }],
  ])('conta bloqueada %s: o aviso com o treino, sem assento e sem "tente de novo"', async (_when, prepare) => {
    const fake = await gate();
    await prepare(fake, new HttpError(403, undefined, { code: 'ACCOUNT_BLOCKED' }));
    await fake.user.click(enter());
    expect(await screen.findByRole('heading', { level: 1, name: 'Sua conta está bloqueada' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Treinar']);
    expect(loadSeat(fake.store, CODE)).toBeNull();
    expect(fake.api.connect).not.toHaveBeenCalled();
    expect(mailOf(fake.controller).getSnapshot().blocked).toBe(true);
    await fake.user.click(screen.getByRole('button', { name: 'Treinar' }));
    expect(window.location.pathname).toBe('/treinar');
  });

  it('banco fora: volta ao apelido da conta, avisa, e o próximo toque entra com ele', async () => {
    const { api, claim, user } = await gate();
    claim.mockRejectedValue(new HttpError(503));
    await fillNickname(user, 'Bia Souza');
    await user.click(enter());
    expect(await screen.findByRole('alert')).toHaveTextContent('Você joga como Bia');
    expect(api.join).not.toHaveBeenCalled();
    await user.click(enter());
    expect(api.join).toHaveBeenCalledExactlyOnceWith(CODE, 'Bia');
  });
});

describe('entrada: erros do servidor', () => {
  async function gate(configure: (api: ReturnType<typeof fakeApi>) => void) {
    const api = fakeApi();
    configure(api);
    const store = memoryStore();
    const user = userEvent.setup();
    const view = render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    return { api, store, user, ...view };
  }

  it('info 404: "Esse desafio já fechou", com a sala nova a um toque', async () => {
    const { user } = await gate((api) => api.info.mockRejectedValue(new HttpError(404)));
    expect(await screen.findByRole('heading', { name: 'Esse desafio já fechou' })).toBeInTheDocument();
    expect(screen.getByText('O link vale por 24 horas. Se você digitou o código, confira as letras.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Criar uma sala e desafiar de volta' }));
    expect(window.location.pathname).toBe('/jogar');
  });

  it('sala cheia: "Essa sala já está com dois jogadores", com Criar outra sala', async () => {
    const { api, user } = await gate((a) => a.info.mockResolvedValue(info({ full: true })));
    expect(await screen.findByRole('heading', { name: 'Essa sala já está com dois jogadores' })).toBeInTheDocument();
    expect(api.connect).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Criar outra sala' }));
    expect(window.location.pathname).toBe('/jogar');
  });

  it('sala fora do LOBBY também é "cheia" (não há espectador)', async () => {
    await gate((api) => api.info.mockResolvedValue(info({ status: 'PLAYING' })));
    expect(await screen.findByRole('heading', { name: 'Essa sala já está com dois jogadores' })).toBeInTheDocument();
  });

  it('join 409 (corrida pelo assento) é igual a sala cheia', async () => {
    const { api, user } = await gate((a) => a.join.mockRejectedValue(new HttpError(409)));
    await screen.findByLabelText('Seu apelido');
    await user.type(screen.getByLabelText('Seu apelido'), 'Duda');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    expect(await screen.findByRole('heading', { name: 'Essa sala já está com dois jogadores' })).toBeInTheDocument();
    expect(api.connect).not.toHaveBeenCalled();
  });

  it('429 no info pede para esperar, e Tentar de novo consulta outra vez', async () => {
    const { api, user } = await gate((a) =>
      a.info.mockRejectedValueOnce(new HttpError(429)).mockResolvedValueOnce(info()),
    );
    expect(await screen.findByRole('heading', { name: 'Muitas tentativas; espere um minuto' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByLabelText('Seu apelido')).toBeInTheDocument();
    expect(api.info).toHaveBeenCalledTimes(2);
  });

  it('429 no join tem o mesmo aviso', async () => {
    const { user } = await gate((a) => a.join.mockRejectedValue(new HttpError(429)));
    await screen.findByLabelText('Seu apelido');
    await user.type(screen.getByLabelText('Seu apelido'), 'Duda');
    await user.click(screen.getByRole('button', { name: 'Aceitar o desafio' }));
    expect(await screen.findByRole('heading', { name: 'Muitas tentativas; espere um minuto' })).toBeInTheDocument();
  });

  it('falha de rede: "Sem conexão" e Tentar de novo', async () => {
    const { api, user } = await gate((a) =>
      a.info.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(info()),
    );
    expect(await screen.findByRole('heading', { name: 'Sem conexão' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByLabelText('Seu apelido')).toBeInTheDocument();
    expect(api.info).toHaveBeenCalledTimes(2);
  });

  it('erro 500 do servidor é tratado como falha com nova tentativa', async () => {
    await gate((a) => a.info.mockRejectedValue(new HttpError(500)));
    expect(await screen.findByRole('heading', { name: 'O servidor não conseguiu responder' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('axe: sem violações no formulário de apelido nem nas mensagens', async () => {
    const form = await gate(() => undefined);
    await screen.findByLabelText('Seu apelido');
    expect(await seriousViolations(form.container)).toEqual([]);
    form.unmount();

    const full = await gate((a) => a.info.mockResolvedValue(info({ full: true })));
    await screen.findByRole('heading', { name: 'Essa sala já está com dois jogadores' });
    expect(await seriousViolations(full.container)).toEqual([]);
  });
});

describe('sala parada', () => {
  function emitClosed(api: ReturnType<typeof fakeApi>, code: number) {
    act(() => api.connections[0]!.emitClosed(code, true));
  }

  it('4000 (ROOM_GONE) apaga o token e oferece Criar sala', async () => {
    const { api, store, user } = setup({ seated: true });
    emitClosed(api, 4000);
    expect(screen.getByRole('heading', { name: 'Essa sala não existe mais' })).toBeInTheDocument();
    expect(loadSeat(store, CODE)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(window.location.pathname).toBe('/jogar');
  });

  it('4009 (OTHER_TAB): "Usar aqui" chama wake()', async () => {
    const { api, store, user } = setup({ seated: true });
    emitClosed(api, 4009);
    expect(screen.getByRole('heading', { name: 'Esta sala está aberta em outra aba' })).toBeInTheDocument();
    expect(loadSeat(store, CODE)).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Usar aqui' }));
    expect(api.connections[0]!.calls.filter((call) => call === 'wake')).toHaveLength(1);
  });

  it('voltando a abrir depois do "Usar aqui", a sala reaparece', async () => {
    const { api, user } = setup({ seated: true });
    emitClosed(api, 4009);
    await user.click(screen.getByRole('button', { name: 'Usar aqui' }));
    act(() => api.connections[0]!.emit({ type: 'open' }));
    expect(screen.getByRole('region', { name: 'Sala' })).toBeInTheDocument();
  });

  // O servidor só responde 4001 ao `hello`, que o cliente manda depois do `open` do socket: todo 4001 de verdade
  // vem depois de um `open`, e o `open` sozinho não prova nada.
  it('open → 4001 recarrega uma vez; a página recarregada (mesma marca) abre, leva 4001 de novo e pede para atualizar', async () => {
    const marks = memoryStore();
    const first = setup({ seated: true, marks, room: false });
    act(() => first.api.connections[0]!.emit({ type: 'open' }));
    expect(marks.get('coringa:recarregou')).toBeNull();
    emitClosed(first.api, 4001);
    expect(first.reload).toHaveBeenCalledTimes(1);
    expect(marks.get('coringa:recarregou')).not.toBeNull();
    first.unmount();

    // A "página recarregada": o mesmo `sessionStorage`, a mesma versão velha, outro `open` e outro 4001.
    const second = setup({ seated: true, marks, room: false });
    act(() => second.api.connections[0]!.emit({ type: 'open' }));
    expect(marks.get('coringa:recarregou')).not.toBeNull();
    emitClosed(second.api, 4001);
    expect(second.reload).not.toHaveBeenCalled();
    expect(first.reload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Atualize a página' })).toBeInTheDocument();

    await second.user.click(screen.getByRole('button', { name: 'Recarregar' }));
    expect(second.reload).toHaveBeenCalledTimes(1);
  });

  it('sem sessionStorage (bloqueado), 4001 não recarrega e mostra "Atualize a página"', () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError');
    });
    const { api, reload } = setup({ seated: true, marks: 'padrão', room: false });
    act(() => api.connections[0]!.emit({ type: 'open' }));
    emitClosed(api, 4001);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Atualize a página' })).toBeInTheDocument();
  });

  it('com um sessionStorage que lança, 4001 também não recarrega (a marca não sobreviveria)', () => {
    const fail = (): never => {
      throw new Error('bloqueado');
    };
    vi.spyOn(window, 'sessionStorage', 'get').mockReturnValue({
      getItem: fail,
      setItem: fail,
      removeItem: fail,
      clear: fail,
      key: fail,
      length: 0,
    });
    const { api, reload } = setup({ seated: true, marks: 'padrão', room: false });
    emitClosed(api, 4001);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Atualize a página' })).toBeInTheDocument();
  });

  it('com um sessionStorage que passa na sonda mas recusa a marca (cota cheia), 4001 não recarrega', () => {
    // O `safeStore` guarda a marca em memória e relança a falha: sem isso, a marca (só em memória) sumiria na recarga e o
    // 4001 giraria sem fim.
    const data = new Map<string, string>();
    vi.spyOn(window, 'sessionStorage', 'get').mockReturnValue({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (key === 'coringa:recarregou') throw new DOMException('cheio', 'QuotaExceededError');
        data.set(key, value);
      },
      removeItem: (key: string) => void data.delete(key),
      clear: () => data.clear(),
      key: (index: number) => [...data.keys()][index] ?? null,
      get length() {
        return data.size;
      },
    });
    const { api, reload } = setup({ seated: true, marks: 'padrão', room: false });
    emitClosed(api, 4001);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Atualize a página' })).toBeInTheDocument();
  });

  it('com sessionStorage de verdade, a marca fica nele e 4001 recarrega uma vez', () => {
    window.sessionStorage.clear();
    const { api, reload } = setup({ seated: true, marks: 'padrão', room: false });
    emitClosed(api, 4001);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('coringa:recarregou')).toBe('1');
    window.sessionStorage.clear();
  });

  it('a marca só sai quando o servidor aceita o hello (a primeira room), não no open', () => {
    const marks = memoryStore();
    marks.set('coringa:recarregou', '1');
    const { api } = setup({ seated: true, marks, room: false });
    const connection = api.connections[0]!;
    act(() => connection.emit({ type: 'open' }));
    expect(marks.get('coringa:recarregou')).not.toBeNull();
    act(() => connection.emitRoom(roomMessage()));
    expect(marks.get('coringa:recarregou')).toBeNull();
  });

  it('a marca também sai com o primeiro state', () => {
    const marks = memoryStore();
    marks.set('coringa:recarregou', '1');
    const { api } = setup({ seated: true, marks, room: false });
    const connection = api.connections[0]!;
    act(() => connection.emit({ type: 'open' }));
    expect(marks.get('coringa:recarregou')).not.toBeNull();
    act(() => connection.emitState(stateMessage(viewAt())));
    expect(marks.get('coringa:recarregou')).toBeNull();
  });

  it('4003 (AUTH) apaga o token e volta ao fluxo de entrada, que consulta a sala', async () => {
    const { api, store } = setup({ seated: true });
    emitClosed(api, 4003);
    expect(loadSeat(store, CODE)).toBeNull();
    expect(await screen.findByLabelText('Seu apelido')).toBeInTheDocument();
    expect(api.info).toHaveBeenCalledTimes(1);
    expect(api.connections[0]!.calls).toContain('connect');
  });

  it('1000 depois de sair (LEFT) volta ao início', () => {
    const { api } = setup({ seated: true });
    emitClosed(api, 1000);
    expect(window.location.pathname).toBe('/');
  });

  it('queda que reconecta mostra o aviso e mantém a sala', () => {
    const { api } = setup({ seated: true });
    act(() => api.connections[0]!.emitClosed(1006, false));
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando…');
    expect(screen.getByRole('region', { name: 'Sala' })).toBeInTheDocument();
  });

  it('1008 mostra o aviso de espera longa', () => {
    const { api } = setup({ seated: true });
    act(() => api.connections[0]!.emitClosed(1008, false));
    expect(screen.getByRole('status')).toHaveTextContent('reconectando em 30 s');
  });

  it('axe: sem violações nas telas de parada', async () => {
    const { api, container } = setup({ seated: true });
    emitClosed(api, 4009);
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('sessão online', () => {
  it('sair da tela dispõe a sessão (nenhum evento depois)', () => {
    const { api, unmount } = setup({ seated: true });
    const connection = api.connections[0]!;
    unmount();
    // Depois do unmount, nem a conexão nem a aba chegam à sessão: nenhum `wake` novo.
    act(() => {
      connection.emitClosed(4000, true);
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
    });
    expect(connection.calls).toEqual(['connect']);
  });

  it('visibilitychange para visível e online chamam wake()', () => {
    const { api } = setup({ seated: true });
    const connection = api.connections[0]!;
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
    });
    expect(connection.calls.filter((call) => call === 'wake')).toHaveLength(2);
  });

  it('com a aba escondida, visibilitychange não chama wake()', () => {
    const { api } = setup({ seated: true });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(api.connections[0]!.calls).not.toContain('wake');
  });

  it('parada de vez: voltar à aba não reabre a conexão', () => {
    const { api } = setup({ seated: true });
    act(() => api.connections[0]!.emitClosed(4000, true));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
    });
    expect(api.connections[0]!.calls).not.toContain('wake');
  });

  it('o diagnóstico sabe a sala, o seq e a época, e nunca o token', () => {
    const { api } = setup({ seated: true });
    act(() => api.connections[0]!.emitState(stateMessage(viewAt(), { seq: 9, epoch: 4 })));
    const context = getDiagnosticContext();
    expect(context).toEqual({ code: CODE, seq: 9, epoch: 4 });
    expect(JSON.stringify(context)).not.toContain(TOKEN);
  });

  it('partida em curso sem o primeiro state: só "Conectando à sala…"', () => {
    const { api } = setup({ seated: true });
    act(() => api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING' })));
    expect(screen.getByRole('status')).toHaveTextContent('Conectando à sala…');
    expect(screen.queryByRole('main', { name: 'Mesa' })).not.toBeInTheDocument();
  });

  it('com o state, a mesa ocupa a tela: um só <main>, sem a coluna do Screen', () => {
    const { api, container } = setup({ seated: true });
    act(() => {
      api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 1 }));
      api.connections[0]!.emitState(stateMessage(viewAt(), { seq: 2 }));
    });
    expect(screen.getByRole('main', { name: 'Mesa' })).toBeInTheDocument();
    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Seu campo' })).toBeInTheDocument();
  });

  it('o aviso de reconexão aparece acima da mesa, e a mesa continua visível', () => {
    const { api, container } = setup({ seated: true });
    act(() => {
      api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 1 }));
      api.connections[0]!.emitState(stateMessage(viewAt(), { seq: 2 }));
      api.connections[0]!.emitClosed(1006, false);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando…');
    expect(screen.getByRole('region', { name: 'Seu campo' })).toBeInTheDocument();
    expect(container.querySelectorAll('main')).toHaveLength(1);
  });

  it('o relógio da mesa vem do servidor (Session.remainingMs)', () => {
    const { api } = setup({ seated: true });
    act(() => {
      api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 1 }));
      api.connections[0]!.emitState(
        stateMessage(viewAt(), { seq: 2, deadline: { kind: 'TURN', at: 17_000, players: ['p1'] } }),
      );
    });
    expect(screen.getByRole('timer')).toHaveTextContent('17');
  });

  it('o lobby ocupa a tela da sala: um só <main>, com o aviso de reconexão por cima', () => {
    const { api, container } = setup({ seated: true });
    expect(container.querySelectorAll('main')).toHaveLength(1);
    act(() => api.connections[0]!.emitClosed(1006, false));
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando…');
    expect(container.querySelectorAll('main')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Sair da sala' })).toBeDisabled();
  });

  it('"Sair da sala" no lobby manda leave, e o fechamento 1000 leva ao início', async () => {
    const { api, user } = setup({ seated: true });
    await user.click(screen.getByRole('button', { name: 'Sair da sala' }));
    expect(api.connections[0]!.calls).toContain('leave');
    act(() => api.connections[0]!.emitClosed(1000, true));
    expect(window.location.pathname).toBe('/');
  });

  it('axe: sem violações na sala (lobby, dentro da tela inteira)', async () => {
    const { container } = setup({ seated: true });
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('axe: sem violações na sala fora do lobby (esperando o state e com a mesa)', async () => {
    const { api, container } = setup({ seated: true });
    act(() => api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 1 })));
    expect(await seriousViolations(container)).toEqual([]);
    act(() => api.connections[0]!.emitState(stateMessage(viewAt(), { seq: 2 })));
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('a sala da busca (spec 2026-12-22-busca-casual §2.4)', () => {
  beforeEach(forgetIntent);

  it('no lobby, larga sozinha: "Preparando a partida…", sem código, convite, pronto nem saída', () => {
    const { api } = setup({ seated: true });
    act(() => api.connections[0]!.emitRoom(roomMessage({ origin: 'QUEUE' })));
    expect(screen.getByRole('status')).toHaveTextContent('Preparando a partida…');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(CODE)).toBeNull();
    act(() => api.connections[0]!.emitClosed(1006, false));
    expect(screen.getByText(/Reconectando/)).toBeInTheDocument();
  });

  it('4010 (o oponente não chegou): apaga o assento e volta à busca com o aviso, sem contar busca nova nem recarregar', () => {
    const { api, store, reload } = setup({ seated: true });
    requestSearch({ fresh: true });
    act(() => api.connections[0]!.emitRoom(roomMessage({ origin: 'QUEUE' })));
    const before = window.history.length;
    act(() => api.connections[0]!.emitClosed(4010, true));
    expect(loadSeat(store, CODE)).toBeNull();
    expect(window.location.pathname).toBe('/buscar');
    expect(window.history.length).toBe(before);
    expect(currentNotice()).toBe('NO_SHOW');
    expect(takeFresh()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  function finished(origin?: 'QUEUE') {
    const all = setup({ seated: true });
    const result = { kind: 'WIN', winner: 'p1', reason: 'HP' } as const;
    act(() => {
      all.api.connections[0]!.emitRoom(
        roomMessage({ status: 'FINISHED', gameNo: 1, outcome: { gameNo: 1, result, cause: 'NORMAL' }, ...(origin ? { origin } : {}) }),
      );
      all.api.connections[0]!.emitState(stateMessage(scenarioAt({ me: 'p1', phase: { kind: 'GAME_OVER', result } }).view, { seq: 2 }));
    });
    return all;
  }

  it('no fim, "Buscar outro oponente" é uma busca nova', async () => {
    const { user } = finished('QUEUE');
    expect(screen.queryByRole('button', { name: 'Desafiar outro amigo' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Buscar outro oponente' }));
    expect(window.location.pathname).toBe('/buscar');
    expect(takeFresh()).toBe(true);
  });

  it('na sala por link, "Desafiar outro amigo" leva a criar a sala do próximo', async () => {
    const { user } = finished();
    expect(screen.queryByRole('button', { name: 'Buscar outro oponente' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Desafiar outro amigo' }));
    expect(window.location.pathname).toBe('/jogar');
    // Sem replay, não há virada a contar.
    expect(pendingChallenge()).toEqual({ comeback: null });
    forgetChallenge();
  });

  it.each(['QUEUE', undefined] as const)('no fim, "Voltar ao início" leva ao menu: origem %s', async (origin) => {
    const { user } = finished(origin);
    await user.click(screen.getByRole('button', { name: 'Voltar ao início' }));
    expect(window.location.pathname).toBe('/');
  });

  it.each([
    ['QUEUE', 0],
    [undefined, 1],
  ] as const)('o "Copiar link da sala" do menu: origem %s, %i botão', async (origin, count) => {
    const { api, user } = setup({ seated: true });
    act(() => {
      api.connections[0]!.emitRoom(roomMessage({ status: 'PLAYING', gameNo: 1, ...(origin ? { origin } : {}) }));
      api.connections[0]!.emitState(stateMessage(viewAt(), { seq: 2 }));
    });
    await user.click(screen.getByRole('button', { name: 'Menu da partida' }));
    expect(screen.queryAllByRole('button', { name: 'Copiar link da sala' })).toHaveLength(count);
  });
});

describe('reconexão pela API de verdade', () => {
  function realApi(store: ReturnType<typeof memoryStore>) {
    const made: Array<{ options: RoomClientOptions; connection: FakeConnection }> = [];
    const api = createRoomApi({
      store,
      server: 'http://localhost:3000',
      makeClient: (options) => {
        const connection = new FakeConnection({ room: roomMessage() });
        made.push({ options, connection });
        return connection;
      },
    });
    return { api, made };
  }

  it('com lastSeq 41 salvo, o cliente nasce com lastSeq 41 e o token, e conecta depois da sessão', () => {
    const store = memoryStore();
    saveSeat(store, CODE, seat({ lastSeq: 41 }));
    const { api, made } = realApi(store);
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);

    expect(made).toHaveLength(1);
    expect(made[0]!.options).toEqual({ server: 'http://localhost:3000', code: CODE, token: TOKEN, lastSeq: 41 });
    expect(made[0]!.connection.calls).toEqual(['connect']);
  });

  it('sem lastSeq salvo, o cliente nasce sem a chave', () => {
    const store = memoryStore();
    saveSeat(store, CODE, seat());
    const { api, made } = realApi(store);
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    expect('lastSeq' in made[0]!.options).toBe(false);
  });

  it('cada state grava o seq no armazenamento, mantendo o token', () => {
    const store = memoryStore();
    saveSeat(store, CODE, seat({ lastSeq: 41 }));
    const { api, made } = realApi(store);
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    const { connection } = made[0]!;

    act(() => connection.emitState(stateMessage(viewAt(), { seq: 42 })));
    expect(loadSeat(store, CODE)).toMatchObject({ token: TOKEN, lastSeq: 42 });
    act(() => connection.emitState(stateMessage(viewAt(), { seq: 43 })));
    expect(loadSeat(store, CODE)?.lastSeq).toBe(43);
  });

  it('depois de ROOM_GONE, um state atrasado não ressuscita o assento', () => {
    const store = memoryStore();
    saveSeat(store, CODE, seat({ lastSeq: 1 }));
    const { api, made } = realApi(store);
    render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    const { connection } = made[0]!;
    act(() => connection.emitClosed(4000, true));
    act(() => connection.emitState(stateMessage(viewAt(), { seq: 5 })));
    expect(loadSeat(store, CODE)).toBeNull();
  });

  it('sair da tela fecha a conexão depois de soltar a sessão', () => {
    const store = memoryStore();
    saveSeat(store, CODE, seat());
    const { api, made } = realApi(store);
    const { unmount } = render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
    unmount();
    expect(made[0]!.connection.calls).toEqual(['connect', 'close']);
  });
});

describe('a sala pede os pacotes das aparências dos assentos (decks e raças, fatia 3)', () => {
  function counting() {
    const calls = { bestiario: 0, celestial: 0, egipcio: 0 };
    resetPacks({
      bestiario: () => (calls.bestiario++, Promise.resolve({ urls: bestiario })),
      celestial: () => (calls.celestial++, Promise.resolve({ urls: celestial })),
      egipcio: () => (calls.egipcio++, Promise.resolve({ urls: egipcio, portrait })),
    });
    return calls;
  }
  const seatInfo = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: false, wantsRematch: false });

  afterEach(() => resetPacks());

  it('no lobby, antes de qualquer mesa, o room com as duas aparências pede bestiario, egipcio e celestial (uma vez cada)', async () => {
    const calls = counting();
    const { api } = setup({ seated: true });
    expect(await screen.findByRole('region', { name: 'Sala' })).toBeInTheDocument();
    const lobby = roomMessage({
      seats: [
        { ...seatInfo('p1', 'Duda'), look: { deck: 'bestiario', race: 'egipcio' } },
        { ...seatInfo('p2', 'Ana'), look: { deck: 'celestial', race: 'bufao' } },
      ],
    });
    act(() => api.connections[0]!.emitRoom(lobby));
    expect(calls).toEqual({ bestiario: 1, celestial: 1, egipcio: 1 });
    // A presença (outro room com as mesmas aparências) não pede de novo.
    act(() => api.connections[0]!.emitRoom({ ...lobby, seats: lobby.seats.map((s) => ({ ...s, ready: true })) }));
    expect(calls).toEqual({ bestiario: 1, celestial: 1, egipcio: 1 });
  });

  it('com os dois no padrão (sem look), nenhum pacote', async () => {
    const calls = counting();
    const { api } = setup({ seated: true });
    expect(await screen.findByRole('region', { name: 'Sala' })).toBeInTheDocument();
    act(() => api.connections[0]!.emitRoom(roomMessage({ seats: [seatInfo('p1', 'Duda'), seatInfo('p2', 'Ana')] })));
    expect(calls).toEqual({ bestiario: 0, celestial: 0, egipcio: 0 });
  });
});
