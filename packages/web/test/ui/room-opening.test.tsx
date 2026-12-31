// A abertura com os decks dentro da sala (spec 2026-12-22-busca-casual §2.4): quando a cena entra no lugar da mesa e quando a mesa abre
// direto. A cena aqui é falsa; a de verdade está no `opening.test.tsx`.
import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveSeat } from '../../src/model/storage.ts';
import type { OpeningProps } from '../../src/ui/opening/Opening.tsx';
import * as loader from '../../src/ui/opening/opening-loader.ts';
import { RoomGate } from '../../src/ui/screens/RoomGate.tsx';
import { stateMessage, viewAt } from '../fixtures.ts';
import { CODE, fakeApi, memoryStore, roomMessage, seat } from './support.tsx';

let props: OpeningProps | null = null;
function FakeOpening(given: OpeningProps) {
  useEffect(() => {
    props = given;
  });
  return <main aria-label="Abertura" />;
}

const SEATS = [
  { playerId: 'p1', nickname: 'André', connected: true, ready: false, wantsRematch: false, look: { deck: 'celestial', race: 'egipcio' } },
  { playerId: 'p2', nickname: 'Duda', connected: true, ready: false, wantsRematch: false },
] as const;
const playing = (extra: Parameters<typeof roomMessage>[0] = {}) => roomMessage({ status: 'PLAYING', gameNo: 1, seats: [...SEATS], ...extra });

function setup() {
  const api = fakeApi();
  const store = memoryStore();
  saveSeat(store, CODE, seat());
  const view = render(<RoomGate code={CODE} api={api} store={store} marks={memoryStore()} />);
  const connection = api.connections[0]!;
  const start = (extra: Parameters<typeof roomMessage>[0] = {}) =>
    act(() => {
      connection.emitRoom(playing(extra));
      connection.emitState(stateMessage(viewAt(), { seq: 1, opening: true }));
    });
  return { api, store, connection, start, ...view };
}

const scene = () => screen.queryByRole('main', { name: 'Abertura' });
const table = () => screen.queryByRole('main', { name: 'Mesa' });

beforeEach(() => {
  props = null;
  window.history.replaceState(null, '', `/s/${CODE}`);
  vi.spyOn(loader, 'loadedOpening').mockReturnValue(FakeOpening);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a abertura no lugar da mesa', () => {
  it('leva o nível que o servidor pôs em cada assento', () => {
    setup().start({ seats: [{ ...SEATS[0], level: 9 }, SEATS[1]] });
    expect(props!.me.level).toBe(9);
    expect(props!.opponent.level).toBeUndefined();
  });

  it('leva a moldura e o título que o servidor pôs em cada assento', () => {
    const title = 'titulo-carta-na-manga';
    setup().start({ seats: [{ ...SEATS[0], level: 9, frame: 'moldura-casa', title }, SEATS[1]] });
    expect([props!.me.frame, props!.me.title]).toEqual(['moldura-casa', title]);
    expect([props!.opponent.frame, props!.opponent.title]).toEqual([undefined, undefined]);
  });

  it('toca com o apelido e a aparência de cada um, sem a mesa montada; no fim, a mesa abre no estado mais novo', () => {
    const { connection, start } = setup();
    start();
    expect(scene()).toBeInTheDocument();
    expect(table()).toBeNull();
    expect(props).toMatchObject({
      me: { nickname: 'André', look: { deck: 'celestial', race: 'egipcio' } },
      opponent: { nickname: 'Duda', look: { deck: 'cordel', race: 'bufao' } },
      reduced: false,
    });
    // O outro pulou e confirmou o Equipar: a cena daqui segue.
    act(() => connection.emitState(stateMessage(viewAt(), { seq: 2, deadline: { kind: 'TURN', at: 17_000, players: ['p1'] } })));
    expect(scene()).toBeInTheDocument();
    act(() => props!.onDone());
    expect(scene()).toBeNull();
    expect(table()).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('17');
  });

  it('a mesa não é desenhada nem por um instante antes da cena', () => {
    const { start, container } = setup();
    const seen: string[] = [];
    const observer = new MutationObserver(() => seen.push(container.querySelector('main')?.getAttribute('aria-label') ?? ''));
    observer.observe(container, { childList: true, subtree: true });
    start();
    for (const record of observer.takeRecords()) for (const node of record.addedNodes) seen.push((node as Element).getAttribute?.('aria-label') ?? '');
    observer.disconnect();
    expect(seen).not.toContain('Mesa');
  });

  it.each<[string, (all: ReturnType<typeof setup>) => void]>([
    ['o pedaço ainda não chegou', () => void vi.mocked(loader.loadedOpening).mockReturnValue(null)],
    ['a aba está escondida', () => void vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)],
    ['os testes de ponta a ponta a desligam', ({ store }) => store.set('coringa:abertura', 'pular')],
  ])('%s: a mesa abre direto, e a cena não entra depois por cima', (_name, prepare) => {
    const all = setup();
    prepare(all);
    all.start();
    expect(table()).toBeInTheDocument();
    vi.mocked(loader.loadedOpening).mockReturnValue(FakeOpening);
    act(() => all.connection.emitState(stateMessage(viewAt(), { seq: 2 })));
    expect(scene()).toBeNull();
    expect(table()).toBeInTheDocument();
  });

  it('a conexão cai no meio: a mesa, com o aviso, e sem recomeçar na volta', () => {
    const { connection, start } = setup();
    start();
    act(() => connection.emitClosed(1006));
    expect(table()).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando…');
    act(() => connection.emitState(stateMessage(viewAt(), { seq: 1, resync: true })));
    expect(scene()).toBeNull();
  });

  it('o oponente desiste no meio: a cena acaba na hora', () => {
    const { connection, start } = setup();
    start();
    act(() => connection.emitRoom(playing({ status: 'FINISHED' })));
    expect(scene()).toBeNull();
    expect(table()).toBeInTheDocument();
  });

  it('a cena que quebra ao desenhar não derruba a sala', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(loader.loadedOpening).mockReturnValue(() => {
      throw new Error('quebrou');
    });
    const { start } = setup();
    start();
    expect(table()).toBeInTheDocument();
  });

  it('na sala por link, o chat some durante a cena e volta com o que não foi lido', () => {
    const { connection, start } = setup();
    start({ chat: true });
    expect(screen.queryByRole('button', { name: /^Chat/ })).toBeNull();
    act(() => connection.emit({ type: 'chat', message: { t: 'chat', playerId: 'p2', nickname: 'Duda', text: 'Oi' } }));
    act(() => props!.onDone());
    expect(screen.getByRole('button', { name: 'Chat, 1 mensagem não lida' })).toBeInTheDocument();
  });

  it('o chat aberto no lobby fecha na largada, e o rascunho fica', () => {
    const { connection, start } = setup();
    act(() => connection.emitRoom(roomMessage({ chat: true, seats: [...SEATS] })));
    act(() => screen.getByRole('button', { name: 'Chat' }).click());
    const field = () => screen.getByLabelText<HTMLTextAreaElement>('Mensagem');
    act(() => {
      const input = field();
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, 'boa sorte');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    start({ chat: true });
    act(() => props!.onDone());
    expect(screen.queryByRole('region', { name: 'Chat' })).toBeNull();
    act(() => screen.getByRole('button', { name: 'Chat' }).click());
    expect(field()).toHaveValue('boa sorte');
  });

  it('a sala pede o pedaço da cena ao abrir', () => {
    const load = vi.spyOn(loader, 'loadOpening');
    setup();
    expect(load).toHaveBeenCalled();
  });
});
