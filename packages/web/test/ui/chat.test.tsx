// O chat da sala, a Fala (spec 2026-12-24-chat-fala): o balão que sai do retrato, a conversa sobre a mesa e o silenciar da busca. O desenho e
// o lugar de cada coisa o jsdom não mede: isso é do E2E.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { AckMessage, RoomMessage } from '@coringa/protocol';
import { SPECIALS_GUIDE_LABEL } from '../../src/model/specials-guide-copy.ts';
import { loadSeat, saveSeat } from '../../src/model/storage.ts';
import { RoomGate } from '../../src/ui/screens/RoomGate.tsx';
import { SoundContext, type SoundApi } from '../../src/ui/sound-context.ts';
import { scenarioAt, stateMessage, viewAt } from '../fixtures.ts';
import { CODE, fakeApi, memoryStore, roomMessage, seat, seriousViolations } from './support.tsx';

const SEATS: RoomMessage['seats'] = [
  { playerId: 'p1', nickname: 'Ana', connected: true, ready: false, wantsRematch: false },
  { playerId: 'p2', nickname: 'Duda', connected: true, ready: false, wantsRematch: false },
];
const lobby = (extra: Partial<RoomMessage> = {}) => roomMessage({ chat: true, seats: SEATS, ...extra });
const playing = (extra: Partial<RoomMessage> = {}) => lobby({ status: 'PLAYING', gameNo: 1, ...extra });

function setup(room: RoomMessage, store = memoryStore()) {
  const api = fakeApi();
  if (loadSeat(store, CODE) === null) saveSeat(store, CODE, seat());
  const play = vi.fn();
  const sound: SoundApi = { play, setEnabled() {}, cut() {}, music() {}, setMusicEnabled() {}, setMusicVolume() {} };
  const view = render(
    <SoundContext value={sound}>
      <RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />
    </SoundContext>,
  );
  const connection = api.connections[0]!;
  const sendChat = vi.fn<(text: string) => Promise<AckMessage>>(async () => ({ t: 'ack', id: 'x', ok: true }));
  Object.assign(connection, { sendChat });
  const enter = (next: RoomMessage) =>
    act(() => {
      connection.emitRoom(next);
      if (next.status === 'PLAYING') connection.emitState(stateMessage(viewAt(), { seq: 1 }));
    });
  enter(room);
  const say = (text: string, playerId: 'p1' | 'p2' = 'p2') =>
    act(() => connection.emit({ type: 'chat', message: { t: 'chat', playerId, nickname: playerId === 'p1' ? 'Ana' : 'Duda', text } }));
  return { ...view, api, store, connection, sendChat, play, enter, say };
}

const button = () => screen.getByRole('button', { name: /^Chat/ });
const talk = () => screen.queryByRole('region', { name: 'Chat' });
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Mensagem' });
const lines = () => within(screen.getByRole('log')).queryAllByRole('listitem').map((one) => one.textContent);
const balloon = () => document.querySelector<HTMLButtonElement>('[data-fala] button');

beforeEach(() => {
  vi.useFakeTimers();
  window.history.replaceState(null, '', `/s/${CODE}`);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a mensagem que chega', () => {
  it('sai num balão com a frase inteira, o botão conta, o som toca e o leitor de tela ouve', () => {
    const { say, play } = setup(playing());
    say('Essa Trinca eu não esperava');
    expect(balloon()).toHaveTextContent('Duda disse: Essa Trinca eu não esperava. Abrir o chat');
    expect(button()).toHaveAccessibleName('Chat, 1 mensagem não lida');
    expect(screen.getByText('Duda disse: Essa Trinca eu não esperava', { selector: '[aria-live]' })).toBeInTheDocument();
    expect(play).toHaveBeenCalledExactlyOnceWith('chat');
  });

  it('o balão sai sozinho em 5 s; o número fica até o chat abrir', () => {
    const { say } = setup(playing());
    say('Oi');
    act(() => void vi.advanceTimersByTime(4_900));
    expect(balloon()).not.toBeNull();
    act(() => void vi.advanceTimersByTime(200));
    expect(balloon()).toBeNull();
    expect(button()).toHaveAccessibleName('Chat, 1 mensagem não lida');
    fireEvent.click(button());
    expect(button()).toHaveAccessibleName('Chat');
  });

  it('a seguinte troca o balão, e conta com a outra', () => {
    const { say } = setup(playing());
    say('Oi');
    act(() => void vi.advanceTimersByTime(3_000));
    say('Boa partida');
    act(() => void vi.advanceTimersByTime(3_000));
    expect(balloon()).toHaveTextContent('Boa partida');
    expect(button()).toHaveAccessibleName('Chat, 2 mensagens não lidas');
  });

  it('tocar no balão abre a conversa, e com ela aberta a próxima cai lá, sem balão', () => {
    const { say } = setup(playing());
    say('Oi');
    fireEvent.click(balloon()!);
    expect(balloon()).toBeNull();
    expect(lines()).toEqual(['Duda: Oi']);
    say('Tudo bem?');
    expect(balloon()).toBeNull();
    expect(lines()).toEqual(['Duda: Oi', 'Duda: Tudo bem?']);
    fireEvent.click(button());
    expect(button()).toHaveAccessibleName('Chat');
    expect(balloon()).toBeNull();
  });

  it('a que o servidor devolve de quem mandou não vira balão nem conta', () => {
    const { say, play } = setup(playing());
    say('Oi', 'p1');
    expect(balloon()).toBeNull();
    expect(button()).toHaveAccessibleName('Chat');
    expect(play).not.toHaveBeenCalled();
  });

  it('com um diálogo aberto, o balão mora nele, e o toque fecha o diálogo antes de abrir o chat', () => {
    const { say } = setup(playing());
    fireEvent.click(screen.getByRole('button', { name: /menu/i }));
    const dialog = document.querySelector('dialog[open]')!;
    expect(dialog).not.toBeNull();
    say('Oi');
    expect(dialog.contains(balloon())).toBe(true);
    fireEvent.click(balloon()!);
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(talk()).toBeInTheDocument();
  });

  it('o diálogo que abre ou fecha com o balão no ar o leva junto, e o anúncio sai dentro dele', async () => {
    const { say } = setup(playing());
    say('Oi');
    expect(document.querySelector('[data-fala]')!.parentElement).toBe(document.body);
    fireEvent.click(screen.getByRole('button', { name: /menu/i }));
    await act(async () => {});
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]')!;
    expect(dialog.contains(balloon())).toBe(true);
    expect(within(dialog).getByRole('alert', { hidden: true })).toHaveTextContent('Duda disse: Oi');
    act(() => dialog.close());
    await act(async () => {});
    expect(document.querySelector('[data-fala]')!.parentElement).toBe(document.body);
    act(() => void vi.advanceTimersByTime(5_100));
    expect(balloon()).toBeNull();
  });
});

describe('a conversa aberta, mas coberta', () => {
  it('rolada para fora da tela, a mensagem sai no balão, e o toque a traz de volta', () => {
    const { say } = setup(playing());
    fireEvent.click(button());
    const reveal = vi.fn();
    Object.assign(talk()!, { scrollIntoView: reveal });
    vi.spyOn(screen.getByRole('log'), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -90, 300, 60));
    say('Oi');
    fireEvent.click(balloon()!);
    expect(reveal).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
    expect(balloon()).toBeNull();
  });

  it('o painel de fim abre sobre ela: os cliques nele não a fecham, e "Ver a mesa" mostra o que chegou', () => {
    const { connection, say } = setup(playing());
    fireEvent.click(button());
    const result = { kind: 'WIN', winner: 'p1', reason: 'HP' } as const;
    act(() => {
      connection.emitRoom(playing({ status: 'FINISHED', outcome: { gameNo: 1, result, cause: 'NORMAL' } }));
      connection.emitState(stateMessage(scenarioAt({ me: 'p1', phase: { kind: 'GAME_OVER', result } }).view, { seq: 2, resync: true }));
    });
    act(() => void vi.advanceTimersByTime(10_000));
    const end = screen.getByRole('dialog', { name: 'Você venceu' });
    say('Boa partida!');
    act(() => void vi.advanceTimersByTime(10_000));
    expect(balloon()).toBeNull();
    fireEvent.click(within(end).getByRole('button', { name: 'Ver a mesa' }));
    expect(lines()).toEqual(['Duda: Boa partida!']);
  });

  it('atrás de um diálogo que abre sozinho, a mensagem sai no balão por cima dele; fechado, ela já está na conversa', () => {
    const { say } = setup(playing());
    fireEvent.click(button());
    const dialog = document.body.appendChild(document.createElement('dialog'));
    onTestFinished(() => dialog.remove());
    dialog.showModal();
    say('Boa!');
    expect(dialog.contains(balloon())).toBe(true);
    fireEvent.click(balloon()!);
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(balloon()).toBeNull();
    expect(lines()).toEqual(['Duda: Boa!']);
    fireEvent.click(button());
    expect(button()).toHaveAccessibleName('Chat');
    expect(balloon()).toBeNull();
  });
});

describe('a conversa', () => {
  it('manda a mensagem, limpa o campo e mostra a que o servidor devolve', async () => {
    const { sendChat, say } = setup(playing());
    fireEvent.click(button());
    fireEvent.change(field(), { target: { value: '  Boa partida!  ' } });
    await act(async () => void fireEvent.submit(field().form!));
    expect(sendChat).toHaveBeenCalledExactlyOnceWith('Boa partida!');
    expect(field()).toHaveValue('');
    say('Boa partida!', 'p1');
    expect(lines()).toEqual(['Você: Boa partida!']);
  });

  it('o Enter manda, sem quebrar a linha; a palavra em composição não vai, e o texto colado vira uma linha só', async () => {
    const { sendChat } = setup(playing());
    fireEvent.click(button());
    fireEvent.change(field(), { target: { value: 'Boa\npartida,\r\n Duda' } });
    expect(field()).toHaveValue('Boa partida, Duda');
    fireEvent.keyDown(field(), { key: 'Enter', isComposing: true });
    expect(sendChat).not.toHaveBeenCalled();
    await act(async () => void expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false));
    expect(sendChat).toHaveBeenCalledExactlyOnceWith('Boa partida, Duda');
  });

  it('clicar fora fecha, o clique vale para o que estava embaixo, e o rascunho fica; dentro dela, não fecha', () => {
    setup(playing({ origin: 'QUEUE' }));
    fireEvent.click(button());
    fireEvent.change(field(), { target: { value: 'pela metade' } });
    fireEvent.click(field());
    fireEvent.click(screen.getByRole('log'));
    fireEvent.click(screen.getByRole('button', { name: 'Silenciar Duda' }));
    expect(talk()).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /menu/i }));
    expect(talk()).toBeNull();
    expect(document.querySelector('dialog[open]')).not.toBeNull();
    act(() => document.querySelector<HTMLDialogElement>('dialog[open]')!.close());
    fireEvent.click(button());
    expect(field()).toHaveValue('pela metade');
    fireEvent.click(screen.getByRole('main', { name: 'Mesa' }));
    expect(talk()).toBeNull();
  });

  it('o gesto que começa na conversa e termina fora (selecionar o texto) não a fecha; o seguinte, fora, fecha', () => {
    setup(playing());
    fireEvent.click(button());
    const table = screen.getByRole('main', { name: 'Mesa' });
    fireEvent.pointerDown(field());
    fireEvent.click(table);
    expect(talk()).toBeInTheDocument();
    fireEvent.pointerDown(table);
    fireEvent.click(table);
    expect(talk()).toBeNull();
  });

  it('o botão mora junto do da consulta, no canto da mão, e não no campo do oponente', () => {
    setup(playing());
    expect(button().parentElement).toContainElement(screen.getByRole('button', { name: SPECIALS_GUIDE_LABEL }));
    expect(button().closest('.campo')).toBeNull();
  });

  it('a recusa do servidor aparece no lugar, com o texto guardado para corrigir', async () => {
    const { sendChat } = setup(playing({ origin: 'QUEUE' }));
    sendChat.mockResolvedValueOnce({ t: 'ack', id: 'x', ok: false, code: 'CHAT_BLOCKED', message: 'Essa mensagem não passa aqui. Escreva de outro jeito.' });
    fireEvent.click(button());
    fireEvent.change(field(), { target: { value: 'texto ruim' } });
    await act(async () => void fireEvent.submit(field().form!));
    expect(screen.getByRole('alert')).toHaveTextContent('Essa mensagem não passa aqui. Escreva de outro jeito.');
    expect(field()).toHaveValue('texto ruim');
    expect(field()).toBeInvalid();
    fireEvent.change(field(), { target: { value: 'texto' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Esc fecha, com o foco de volta no botão, e o rascunho fica', () => {
    setup(playing());
    fireEvent.click(button());
    act(() => field().focus());
    fireEvent.change(field(), { target: { value: 'pela metade' } });
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(talk()).toBeNull();
    expect(button()).toHaveFocus();
    fireEvent.click(button());
    expect(field()).toHaveValue('pela metade');
  });

  it('o oponente fora do ar: diz o porquê e não manda', () => {
    const { sendChat } = setup(playing({ seats: [SEATS[0]!, { ...SEATS[1]!, connected: false }] }));
    fireEvent.click(button());
    expect(within(talk()!).getByRole('status')).toHaveTextContent('Esperando Duda se conectar.');
    fireEvent.change(field(), { target: { value: 'Oi' } });
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    fireEvent.submit(field().form!);
    expect(sendChat).not.toHaveBeenCalled();
  });

  it('não é modal, e com o Histórico é um de cada vez', () => {
    setup(playing());
    const history = () => screen.getByRole('button', { name: /^Histórico/ });
    fireEvent.click(history());
    fireEvent.click(button());
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(history()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(history());
    expect(history()).toHaveAttribute('aria-expanded', 'true');
    expect(talk()).toBeNull();
  });

  it('no lobby, abre na linha do oponente, e a largada a fecha', () => {
    const { say, enter } = setup(lobby());
    say('Bora?');
    expect(balloon()).toHaveTextContent('Bora?');
    fireEvent.click(button());
    const line = button().closest('li')!;
    expect(line).toHaveTextContent('Duda');
    expect(line.contains(talk())).toBe(true);
    enter(playing());
    expect(talk()).toBeNull();
    expect(button()).toHaveAccessibleName('Chat');
  });

  it('quem sai do lobby leva a conversa e o rascunho: quem entra no lugar começa do zero', () => {
    const { say, enter } = setup(lobby());
    say('Oi');
    fireEvent.click(button());
    fireEvent.change(field(), { target: { value: 'Oi, Duda' } });
    enter(lobby({ seats: [SEATS[0]!] }));
    enter(lobby({ seats: [SEATS[0]!, { ...SEATS[1]!, nickname: 'Caio' }] }));
    expect(button()).toHaveAccessibleName('Chat');
    expect(talk()).toBeNull();
    fireEvent.click(button());
    expect(lines()).toEqual([]);
    expect(field()).toHaveValue('');
  });

  it('sozinho no lobby, sem o chat do servidor, ou no treino: nada do chat', () => {
    const { enter } = setup(lobby({ seats: [SEATS[0]!] }));
    expect(screen.queryByRole('button', { name: /^Chat/ })).toBeNull();
    enter(playing({ chat: undefined }));
    expect(screen.queryByRole('button', { name: /^Chat/ })).toBeNull();
  });

  it('axe: sem violações graves com a conversa e com o balão', async () => {
    vi.useRealTimers();
    const { container, say } = setup(playing({ origin: 'QUEUE' }));
    say('Oi');
    expect(await seriousViolations(container)).toEqual([]);
    fireEvent.click(button());
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('silenciar', () => {
  const mute = () => screen.queryByRole('button', { name: 'Silenciar Duda' });

  it('só existe na busca', () => {
    const { enter } = setup(playing());
    fireEvent.click(button());
    expect(mute()).toBeNull();
    enter(playing({ origin: 'QUEUE' }));
    expect(mute()).toHaveAttribute('aria-pressed', 'false');
  });

  it('some com o que ele escreve: sem balão, som, número nem texto; dá para voltar a ouvir', () => {
    const { say, play } = setup(playing({ origin: 'QUEUE' }));
    fireEvent.click(button());
    fireEvent.click(mute()!);
    expect(mute()).toHaveAttribute('aria-pressed', 'true');
    expect(talk()).toHaveTextContent('Você silenciou Duda.');
    fireEvent.click(button());
    say('Oi');
    expect(balloon()).toBeNull();
    expect(button()).toHaveAccessibleName('Chat');
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(button());
    expect(lines()).toEqual([]);
    fireEvent.click(mute()!);
    expect(lines()).toEqual([]);
    fireEvent.click(button());
    expect(balloon()).toBeNull();
    say('Voltei');
    expect(balloon()).toHaveTextContent('Voltei');
    expect(button()).toHaveAccessibleName('Chat, 1 mensagem não lida');
  });

  it('sobrevive à recarga da página', () => {
    const first = setup(playing({ origin: 'QUEUE' }));
    fireEvent.click(button());
    fireEvent.click(mute()!);
    expect(loadSeat(first.store, CODE)?.muted).toBe(true);
    first.unmount();
    const { say } = setup(playing({ origin: 'QUEUE' }), first.store);
    say('Oi');
    expect(balloon()).toBeNull();
    fireEvent.click(button());
    fireEvent.click(mute()!);
    expect(loadSeat(first.store, CODE)).toEqual(seat());
  });
});
