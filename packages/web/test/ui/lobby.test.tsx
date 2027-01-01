// Lobby (spec §2.3 e 2026-12-28-convite-amigo §3.4): o convite de quem espera sozinho, a chegada do amigo, os dois assentos com presença e
// pronto, o botão "Estou pronto" que alterna, o aviso de W.O., a nota de quem caiu e "Sair da sala".
import { roomLink, type SeatInfo } from '@coringa/protocol';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepComeback } from '../../src/model/challenge-intent.ts';
import { Session } from '../../src/model/session.ts';
import { Lobby } from '../../src/ui/screens/Lobby.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import type { FriendCalls } from '../../src/app/account.ts';
import { friendNewsOf } from '../../src/app/friend-news.ts';
import { friendWatchOf } from '../../src/app/friend-watch.ts';
import { forgetUntold, noteUntold } from '../../src/model/invite-intent.ts';
import type { News } from '../../src/model/invites.ts';
import { FakeConnection } from '../fixtures.ts';
import { inviteOf, newsOf, sentInvite } from '../friends-fixtures.ts';
import { fakeAccount, flush, type AccountOptions } from './account-harness.tsx';
import { CODE, roomMessage, seriousViolations } from './support.tsx';

const WO_NOTICE = 'Durante a partida, se você sair do navegador por mais de 1 minuto, perde por W.O.';
const DROPPED = 'você saiu da sala; marque pronto de novo';

const seatOf = (playerId: 'p1' | 'p2', extra: Partial<SeatInfo> = {}): SeatInfo => ({
  playerId,
  nickname: playerId === 'p1' ? 'Duda' : 'Bia',
  connected: true,
  ready: false,
  wantsRematch: false,
  ...extra,
});

const LINK = roomLink(window.location.origin, CODE);

interface SetupOptions {
  seats?: SeatInfo[];
  /** `null`: a conexão não sabe quem você é. */
  playerId?: 'p1' | 'p2' | null;
  /** Entrou agora, pelo "Aceitar o desafio". */
  accepted?: boolean;
  /** A conta de quem está na sala (padrão: convidado). */
  account?: ReturnType<typeof fakeAccount>;
}

function setup(options: SetupOptions = {}) {
  const connection = new FakeConnection({
    playerId: options.playerId === undefined ? 'p1' : options.playerId,
    room: roomMessage({ seats: options.seats ?? [seatOf('p1'), seatOf('p2')] }),
  });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  // O `user-event` instala o próprio `navigator.clipboard`; qualquer troca tem que vir depois do `setup()`.
  const user = userEvent.setup();
  const play = vi.fn();
  const view = render(
    <SoundContext value={{ play } as unknown as SoundApi}>
      <Lobby session={session} accepted={options.accepted ?? false} />
    </SoundContext>,
    options.account === undefined ? undefined : { wrapper: options.account.wrapper },
  );
  const push = (seats: SeatInfo[]) => act(() => connection.emitRoom(roomMessage({ seats })));
  return { connection, session, user, push, play, ...view };
}

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
}

function stubShare(share: (data: ShareData) => Promise<void>) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
}

afterEach(() => {
  // Sem isso, "Compartilhar some sem navigator.share" dependeria da ordem dos testes.
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.restoreAllMocks();
});

const ALONE = [seatOf('p1')];
const title = () => screen.getByRole('heading', { level: 1 });

describe('lobby: o convite, de quem espera sozinho', () => {
  it('o código fica à vista; o link vale 24 horas, e dá para fechar o jogo e voltar', () => {
    setup({ seats: ALONE });
    expect(title()).toHaveTextContent('Sala de espera');
    expect(screen.getByRole('heading', { level: 2, name: 'Chame o seu amigo' })).toBeInTheDocument();
    expect(screen.getByText(CODE)).toBeInTheDocument();
    expect(screen.getByText('O link vale por 24 horas. Pode fechar o jogo e voltar depois pelo mesmo link.')).toBeInTheDocument();
  });

  it('"Copiar o link" escreve o link na área de transferência e avisa', async () => {
    const { user } = setup({ seats: ALONE });
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    stubClipboard(writeText);
    await user.click(screen.getByRole('button', { name: 'Copiar o link' }));
    expect(writeText).toHaveBeenCalledExactlyOnceWith(LINK);
    expect(await screen.findByText('Link copiado')).toBeInTheDocument();
    expect(screen.queryByText(LINK)).not.toBeInTheDocument();
  });

  it.each<[string, () => void]>([
    ['a área de transferência recusa', () => stubClipboard(() => Promise.reject(new Error('negado')))],
    ['não há área de transferência (http fora do localhost)', () => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })],
  ])('se %s, o link aparece para copiar à mão', async (_why, stub) => {
    const { user } = setup({ seats: ALONE });
    stub();
    await user.click(screen.getByRole('button', { name: 'Copiar o link' }));
    expect(await screen.findByText(/Não deu para copiar/)).toBeInTheDocument();
    expect(screen.queryByText('Link copiado')).not.toBeInTheDocument();
    expect(screen.getByText(LINK)).toBeInTheDocument();
  });

  it('"Mandar o convite" só aparece onde existe navigator.share', () => {
    const first = setup({ seats: ALONE });
    expect(screen.queryByRole('button', { name: 'Mandar o convite' })).not.toBeInTheDocument();
    first.unmount();

    stubShare(() => Promise.resolve());
    setup({ seats: ALONE });
    expect(screen.getByRole('button', { name: 'Mandar o convite' })).toBeInTheDocument();
  });

  it('"Mandar o convite" abre a folha de compartilhamento com o desafio e o link', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve());
    stubShare(share);
    const { user } = setup({ seats: ALONE });
    await user.click(screen.getByRole('button', { name: 'Mandar o convite' }));
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: 'Jogo do Coringa', text: 'Duvido você me vencer no Jogo do Coringa:', url: LINK });
    expect(screen.queryByText(/Não deu para compartilhar/)).not.toBeInTheDocument();
  });

  it('o convite da sala que nasceu de uma partida virada conta a vantagem', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve());
    stubShare(share);
    keepComeback(CODE, { comeback: 47 });
    const { user } = setup({ seats: ALONE });
    await user.click(screen.getByRole('button', { name: 'Mandar o convite' }));
    expect(share.mock.calls[0]![0].text).toBe('Virei uma partida que perdia por 47. Duvido você me vencer:');
    keepComeback(CODE, { comeback: null });
  });

  it('fechar a folha sem escolher (AbortError) não é erro', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.reject(new DOMException('cancelado', 'AbortError')));
    stubShare(share);
    const { user } = setup({ seats: ALONE });
    await user.click(screen.getByRole('button', { name: 'Mandar o convite' }));
    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Não deu para compartilhar/)).not.toBeInTheDocument();
  });

  it('outra falha do compartilhamento mostra o link', async () => {
    stubShare(() => Promise.reject(new DOMException('sem permissão', 'NotAllowedError')));
    const { user } = setup({ seats: ALONE });
    await user.click(screen.getByRole('button', { name: 'Mandar o convite' }));
    expect(await screen.findByText(/Não deu para compartilhar/)).toBeInTheDocument();
    expect(screen.getByText(LINK)).toBeInTheDocument();
  });

  it('sozinho não há "Estou pronto": o toque prova que a pessoa está ali quando a partida larga', () => {
    const { push } = setup({ seats: ALONE });
    expect(screen.queryByRole('button', { name: 'Estou pronto' })).not.toBeInTheDocument();
    push([seatOf('p1'), seatOf('p2')]);
    expect(screen.getByRole('button', { name: 'Estou pronto' })).toBeInTheDocument();
  });
});

describe('lobby: o amigo chegou', () => {
  const vibrate = vi.fn((pattern: number | number[]) => pattern !== 0);

  beforeEach(() => {
    vibrate.mockClear();
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    document.title = 'Jogo do Coringa';
  });
  afterEach(() => void Reflect.deleteProperty(navigator, 'vibrate'));

  it('o título, a aba, o som e a vibração avisam, uma vez só; o código e o link saem', () => {
    const { push, play, unmount } = setup({ seats: ALONE });
    expect(play).not.toHaveBeenCalled();
    push([seatOf('p1'), seatOf('p2', { connected: false })]);
    push([seatOf('p1'), seatOf('p2')]);
    push([seatOf('p1'), seatOf('p2', { ready: true })]);
    expect(title()).toHaveTextContent('Bia aceitou!');
    expect(title().closest('[aria-live="polite"]')).not.toBeNull();
    expect(document.title).toBe('Bia aceitou!');
    expect(play.mock.calls).toEqual([['oponente']]);
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(CODE)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copiar o link' })).not.toBeInTheDocument();
    unmount();
    expect(document.title).toBe('Jogo do Coringa');
  });

  it('quem volta e já o encontra lê o mesmo título, sem som', () => {
    const { play } = setup();
    expect(title()).toHaveTextContent('Bia aceitou!');
    expect(play).not.toHaveBeenCalled();
  });

  it('se ele sai, a sala volta a chamar, e a aba ao nome dela', () => {
    const { push } = setup();
    push(ALONE);
    expect(title()).toHaveTextContent('Sala de espera');
    expect(document.title).toBe('Jogo do Coringa');
    expect(screen.getByRole('button', { name: 'Copiar o link' })).toBeInTheDocument();
  });

  it.each([
    ['o amigo', { playerId: 'p2' as const }],
    ['quem acabou de aceitar, em qualquer assento', { playerId: 'p1' as const, accepted: true }],
  ])('%s lê contra quem joga, sem código nem link, e a aba fica como está', (_who, options) => {
    const { play } = setup(options);
    expect(title()).toHaveTextContent(options.playerId === 'p2' ? 'Contra Duda' : 'Contra Bia');
    expect(document.title).toBe('Jogo do Coringa');
    expect(play).not.toHaveBeenCalled();
    expect(screen.queryByText(CODE)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copiar o link' })).not.toBeInTheDocument();
  });
});

describe('lobby: avisar quem está fora', () => {
  const AWAY = [seatOf('p1', { connected: false }), seatOf('p2', { ready: true })];
  const tell = () => screen.getByRole('button', { name: 'Avisar Duda que cheguei' });

  it('só com o outro fora, e manda o link de volta pela mesma conversa', async () => {
    const share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve());
    stubShare(share);
    const { user, push } = setup({ playerId: 'p2', seats: AWAY });
    await user.click(tell());
    expect(share).toHaveBeenCalledExactlyOnceWith({ title: 'Jogo do Coringa', text: 'Cheguei! Já estou na sala do Jogo do Coringa:', url: LINK });
    push([seatOf('p1'), seatOf('p2', { ready: true })]);
    expect(screen.queryByRole('button', { name: /^Avisar/ })).not.toBeInTheDocument();
  });

  it('sem navigator.share, copia o recado com o link e diz o que fazer', async () => {
    const { user } = setup({ playerId: 'p2', seats: AWAY });
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    stubClipboard(writeText);
    await user.click(tell());
    expect(writeText).toHaveBeenCalledExactlyOnceWith(`Cheguei! Já estou na sala do Jogo do Coringa: ${LINK}`);
    expect(await screen.findByText('Recado copiado. Mande para Duda.')).toBeInTheDocument();
  });

  it('sem poder copiar, o link aparece', async () => {
    const { user } = setup({ playerId: 'p2', seats: AWAY });
    stubClipboard(() => Promise.reject(new Error('negado')));
    await user.click(tell());
    expect(await screen.findByText(LINK)).toBeInTheDocument();
  });
});

describe('lobby: assentos', () => {
  it('mostra os dois assentos com apelido, presença e pronto (você primeiro)', () => {
    setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2', { connected: false })] });
    const items = within(screen.getByRole('list', { name: 'Jogadores' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);

    expect(items[0]).toHaveTextContent('Duda');
    expect(items[0]).toHaveTextContent('(você)');
    expect(items[0]).toHaveTextContent('Conectado');
    expect(items[0]).toHaveTextContent('Pronto');
    expect(items[0]).not.toHaveTextContent('Esperando');

    expect(items[1]).toHaveTextContent('Bia');
    expect(items[1]).not.toHaveTextContent('(você)');
    expect(items[1]).toHaveTextContent('Fora da sala');
    expect(items[1]).toHaveTextContent('Esperando');
  });

  it('o seu assento vem primeiro mesmo sendo o segundo', () => {
    setup({ playerId: 'p2', seats: [seatOf('p1'), seatOf('p2')] });
    const items = within(screen.getByRole('list', { name: 'Jogadores' })).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Bia');
    expect(items[0]).toHaveTextContent('(você)');
    expect(items[1]).toHaveTextContent('Duda');
  });

  it('com um assento só, a lista tem só você', () => {
    setup({ seats: ALONE });
    expect(within(screen.getByRole('list', { name: 'Jogadores' })).getAllByRole('listitem')).toHaveLength(1);
  });

  it('a presença e o pronto do outro jogador acompanham a sala', () => {
    const { push } = setup({ seats: [seatOf('p1'), seatOf('p2')] });
    push([seatOf('p1'), seatOf('p2', { ready: true })]);
    const items = within(screen.getByRole('list', { name: 'Jogadores' })).getAllByRole('listitem');
    expect(items[1]).toHaveTextContent('Pronto');
    expect(items[1]).not.toHaveTextContent('Esperando');
  });

  it('a dica diz o que falta, conforme a sala', () => {
    const { push } = setup({ seats: [seatOf('p1'), seatOf('p2', { connected: false })] });
    expect(screen.getByText('Esperando Bia voltar.')).toBeInTheDocument();
    push([seatOf('p1'), seatOf('p2')]);
    expect(screen.getByText('A partida começa quando os dois marcarem pronto.')).toBeInTheDocument();
    push([seatOf('p1', { ready: true }), seatOf('p2')]);
    expect(screen.getByText('Falta só Bia tocar em “Estou pronto”.')).toBeInTheDocument();
    push([seatOf('p1'), seatOf('p2', { ready: true })]);
    expect(screen.getByText('Bia já está na mesa. Toque para começar.')).toBeInTheDocument();
    push([seatOf('p1', { ready: true }), seatOf('p2', { ready: true })]);
    expect(screen.getByText('Começando a partida…')).toBeInTheDocument();
  });
});

describe('lobby: Estou pronto', () => {
  it('alterna: manda ready(true) e, quando a sala confirma, ready(false)', async () => {
    const { connection, user, push } = setup();
    const button = screen.getByRole('button', { name: 'Estou pronto' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    await user.click(button);
    expect(connection.calls).toContain('ready:true');
    // O botão segue o servidor: sem a sala confirmando, ele não muda sozinho.
    expect(button).toHaveAttribute('aria-pressed', 'false');

    push([seatOf('p1', { ready: true }), seatOf('p2')]);
    expect(screen.getByRole('button', { name: 'Estou pronto' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Estou pronto' }));
    expect(connection.calls.filter((call) => call.startsWith('ready:'))).toEqual(['ready:true', 'ready:false']);
  });

  it('desmarcar de propósito não mostra a nota de quem caiu', async () => {
    const { user, push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2')] });
    await user.click(screen.getByRole('button', { name: 'Estou pronto' }));
    push([seatOf('p1', { ready: false }), seatOf('p2')]);
    expect(screen.getByRole('button', { name: 'Estou pronto' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();
  });

  it('um pedido de desmarcar que a queda engoliu não vira "desmarquei de propósito": a nota aparece na volta', async () => {
    const { connection, user, push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2')] });
    await user.click(screen.getByRole('button', { name: 'Estou pronto' }));
    expect(connection.calls).toContain('ready:false');
    // O pedido não chegou ao servidor: a conexão caiu antes do eco.
    act(() => connection.emitClosed(1006, false));
    act(() => connection.emit({ type: 'open' }));
    push([seatOf('p1', { ready: false }), seatOf('p2')]);
    expect(screen.getByText(DROPPED)).toBeInTheDocument();
  });

  it('com a conexão caída, o botão fica desligado (o envio se perderia)', () => {
    const { connection } = setup();
    act(() => connection.emitClosed(1006, false));
    expect(screen.getByRole('button', { name: 'Estou pronto' })).toBeDisabled();
    act(() => connection.emit({ type: 'open' }));
    expect(screen.getByRole('button', { name: 'Estou pronto' })).toBeEnabled();
  });
});

describe('lobby: aviso de W.O.', () => {
  it('o aviso fixo está visível', () => {
    setup();
    expect(screen.getByText(WO_NOTICE)).toBeVisible();
  });
});

describe('lobby: você saiu da sala', () => {
  it('pronto marcado que o servidor desmarca (queda) mostra a nota, ligada ao botão', () => {
    const { push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2')] });
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();

    push([seatOf('p1', { ready: false }), seatOf('p2')]);
    const note = screen.getByText(DROPPED);
    expect(note).toBeVisible();
    const button = screen.getByRole('button', { name: 'Estou pronto' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAccessibleDescription(DROPPED);
  });

  it('marcar pronto de novo apaga a nota', async () => {
    const { user, push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2')] });
    push([seatOf('p1', { ready: false }), seatOf('p2')]);
    expect(screen.getByText(DROPPED)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Estou pronto' }));
    push([seatOf('p1', { ready: true }), seatOf('p2')]);
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();
  });

  it('quem nunca esteve pronto não vê a nota, nem quando o outro jogador mexe no pronto', () => {
    const { push } = setup({ seats: [seatOf('p1'), seatOf('p2', { ready: true })] });
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();
    push([seatOf('p1'), seatOf('p2', { ready: false })]);
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();
  });

  it('o outro saiu, e o servidor tirou o pronto de quem ficou: não é queda, nem quando chega o próximo', () => {
    const { push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2')] });
    push([seatOf('p1')]);
    push([seatOf('p1'), seatOf('p2')]);
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();
  });

  it('o pronto do outro jogador caindo não conta como a sua queda', () => {
    const { push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2', { ready: true })] });
    push([seatOf('p1', { ready: true }), seatOf('p2', { ready: false, connected: false })]);
    expect(screen.queryByText(DROPPED)).not.toBeInTheDocument();
  });
});

describe('lobby: Sair da sala', () => {
  it('chama leave()', async () => {
    const { connection, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Sair da sala' }));
    expect(connection.calls).toContain('leave');
  });

  it('com a conexão caída, o botão fica desligado (o leave se perderia) e volta no open', async () => {
    const { connection, user } = setup();
    act(() => connection.emitClosed(1006, false));
    const button = screen.getByRole('button', { name: 'Sair da sala' });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(connection.calls).not.toContain('leave');
    act(() => connection.emit({ type: 'open' }));
    expect(screen.getByRole('button', { name: 'Sair da sala' })).toBeEnabled();
  });
});

describe('lobby: o convite a um amigo da lista', () => {
  const CAIO_SEAT = seatOf('p2', { nickname: 'Caio' });
  const mine = (extra: Partial<Parameters<typeof sentInvite>[0]> = {}) => sentInvite({ room: CODE, ...extra });

  async function invited(news: Partial<News>, options: SetupOptions = {}, friends: AccountOptions['friends'] = {}) {
    const OK = { result: 'OK', news: newsOf() };
    const account = fakeAccount({ friends: { friend_news: newsOf(news), dismiss_invite: OK, undo_invite: OK, accept_invite: OK, ...friends } });
    const view = setup({ seats: ALONE, ...options, account });
    await act(flush);
    const sent = (call: keyof FriendCalls) => account.auth.friends.mock.calls.filter(([name]) => name === call).map(([, args]) => args);
    return { ...view, account, sent };
  }
  beforeEach(forgetUntold);

  it('sozinho: a quem o convite foi, a vida e o lembrete do link, entre o título e o link', async () => {
    const { container, sent } = await invited({ mine: [mine({ hp: 500 })] });
    const note = container.querySelector('.am-enviado')!;
    expect(note).toHaveTextContent('Convite enviado a Caio');
    expect(note).toHaveTextContent('500 de vida. O aviso aparece quando Caio abrir o jogo. Com pressa? Mande o link também.');
    expect(note.querySelector('.nivel-retrato')).toHaveAttribute('data-moldura', 'moldura-casa');
    expect(title().compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(note.compareDocumentPosition(screen.getByRole('heading', { name: 'Chame o seu amigo' })) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(sent('friend_news')).toHaveLength(1);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('o convite de outra sala, e o que já foi aceito, não aparecem aqui', async () => {
    const { container } = await invited({ mine: [mine({ room: 'H7K2QP' })] });
    expect(container.querySelector('.am-enviado')).toBeNull();
    cleanup();
    expect((await invited({ mine: [mine({ accepted: true })] })).container.querySelector('.am-enviado')).toBeNull();
  });

  it('o aviso que não chegou diz para mandar o link', async () => {
    noteUntold(CODE, 'Caio');
    await invited({});
    expect(screen.getByRole('alert')).toHaveTextContent('O convite não chegou a Caio. Mande o link da sala.');
  });

  it('e se o banco diz que chegou, é isso que vale', async () => {
    noteUntold(CODE, 'Caio');
    const { container } = await invited({ mine: [mine()] });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(container.querySelector('.am-enviado')).toHaveTextContent('Convite enviado a Caio');
  });

  it('o amigo que chega some com o recado, e o banco fica sabendo que a pessoa viu, uma vez', async () => {
    const { container, push, sent } = await invited({ mine: [mine()] }, {}, { dismiss_invite: () => Promise.reject(new Error('sem rede')) });
    push([seatOf('p1'), CAIO_SEAT]);
    await act(flush);
    expect(container.querySelector('.am-enviado')).toBeNull();
    expect(sent('dismiss_invite')).toEqual([{ invite: mine().id }]);
    push([seatOf('p1'), { ...CAIO_SEAT, connected: false }]);
    push(ALONE);
    push([seatOf('p1'), CAIO_SEAT]);
    await act(flush);
    expect(sent('dismiss_invite')).toHaveLength(1);
  });

  it('quem chega pelo link e não é o convidado não gasta o convite', async () => {
    const { push, sent } = await invited({ mine: [mine()] });
    push([seatOf('p1'), seatOf('p2', { nickname: 'Zeca' })]);
    await act(flush);
    expect(sent('dismiss_invite')).toEqual([]);
  });

  it('"Sair da sala" desfaz o convite: o amigo não acha a sala vazia', async () => {
    const { user, sent, connection } = await invited({ mine: [mine()] });
    await user.click(screen.getByRole('button', { name: 'Sair da sala' }));
    expect(sent('undo_invite')).toEqual([{ invite: mine().id }]);
    expect(connection.calls).toEqual(['leave']);
  });

  it('sair de uma sala sem convite não desfaz o de outra', async () => {
    const { user, sent } = await invited({ mine: [mine({ room: 'H7K2QP' })] });
    await user.click(screen.getByRole('button', { name: 'Sair da sala' }));
    expect(sent('undo_invite')).toEqual([]);
  });

  it('quem entrou na sala de um convite, por qualquer caminho, avisa quem chamou', async () => {
    const invite = inviteOf({ room: CODE });
    const { sent } = await invited({ invites: [invite] }, { seats: [seatOf('p1', { nickname: 'Caio' }), seatOf('p2')], playerId: 'p2' });
    expect(sent('accept_invite')).toEqual([{ invite: invite.id }]);
  });

  it('a mesma sala com outra pessoa dentro não aceita convite nenhum', async () => {
    const { sent } = await invited({ invites: [inviteOf({ room: CODE })] }, { seats: [seatOf('p1', { nickname: 'Zeca' }), seatOf('p2')], playerId: 'p2' });
    expect(sent('accept_invite')).toEqual([]);
  });

  it('o aviso de um convite não muda o que o vigia mostra nos menus', async () => {
    const { account } = await invited({ invites: [inviteOf()] });
    expect(friendNewsOf(account.controller).getSnapshot().invites).toEqual([]);
    expect(friendWatchOf(account.controller)).toBe(friendWatchOf(account.controller));
  });

  it('o convidado não pergunta nada ao banco', async () => {
    const account = fakeAccount({ signedIn: false });
    setup({ seats: ALONE, account });
    await act(flush);
    expect(account.auth.friends).not.toHaveBeenCalled();
  });
});

describe('lobby: acessibilidade', () => {
  it('axe: sem violações sérias nem críticas com os dois na sala, a nota de queda e o outro fora', async () => {
    const { container, push } = setup({ seats: [seatOf('p1', { ready: true }), seatOf('p2')] });
    push([seatOf('p1', { ready: false }), seatOf('p2', { connected: false })]);
    expect(screen.getByText(DROPPED)).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });

  it('axe: sem violações com um assento só e os avisos à mostra', async () => {
    stubShare(() => Promise.reject(new DOMException('sem permissão', 'NotAllowedError')));
    const { container, user } = setup({ seats: ALONE });
    await user.click(screen.getByRole('button', { name: 'Mandar o convite' }));
    expect(await screen.findByText(LINK)).toBeInTheDocument();
    expect(await seriousViolations(container)).toEqual([]);
  });
});
