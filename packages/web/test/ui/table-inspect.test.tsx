// A inspeção na mesa (spec 2026-12-10, parte 4): segurar qualquer carta aberta abre a carta grande; o toque curto segue jogando como sempre,
// e o soltar que abriu nunca vira jogada. Vale para a mão (travada também), o campo dos dois e o cemitério aberto.
import type { StateMessage } from '@coringa/protocol';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cardName } from '../../src/ui/cards/Card.tsx';
import { Session } from '../../src/model/session.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { deferredAck, FakeConnection, scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { ATTACK_BUTTON, roomMessage } from './support.tsx';

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

const DRAFT: ViewSpec = {
  round: 7,
  self: {
    hp: 187,
    hand: ['K', 'A', 'Q'],
    attackRow: [8, 4, 10, 7, 9],
    defenseRow: [3, 6, 9, 5],
    attackBuffs: ['J', 'WILD'],
    defenseBuffs: ['Q'],
    guard: ['K'],
  },
  opponent: {
    hp: 214,
    hand: ['A', 'K', 'WILD'],
    attackRow: [6, 9, 3, 10],
    defenseRow: [5, 7, 2],
    attackBuffs: ['J'],
    defenseBuffs: ['Q', 'Q'],
    guard: ['K'],
  },
  graveyard: [3, 5, 8],
};

function mount(spec: ViewSpec = DRAFT, state?: Partial<Omit<StateMessage, 't' | 'view'>>) {
  const { view } = scenarioAt(spec);
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view, state), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  render(<PlayTable session={session} />);
  return { view, connection };
}

const POINTER = { pointerId: 1, button: 0, isPrimary: true, clientX: 10, clientY: 10 };
const CLICK = { detail: 1 };
const hold = (el: Element) => {
  fireEvent.pointerDown(el, POINTER);
  act(() => {
    vi.advanceTimersByTime(600);
  });
  fireEvent.pointerUp(el, POINTER);
  fireEvent.click(el, CLICK);
};
const tap = (el: Element) => {
  fireEvent.pointerDown(el, POINTER);
  fireEvent.pointerUp(el, POINTER);
  fireEvent.click(el, CLICK);
};
const handList = () => within(screen.getByRole('list', { name: 'Sua mão' }));
const handK = () => handList().getAllByRole('button', { name: /^K, Guarda, de / })[0]!;
const inspection = () => screen.queryByRole('dialog', { name: /./, hidden: false });
const acts = (connection: FakeConnection) => connection.sent.filter((m) => m.type === 'act');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('mesa: a inspeção', () => {
  it('segurar uma carta da mão abre a carta grande; o soltar não escolhe nem joga', () => {
    const m = mount();
    const card = handK();
    hold(card);
    expect(screen.getByRole('dialog', { name: cardName(m.view.self.hand[0]!) })).toBeInTheDocument();
    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(acts(m.connection)).toHaveLength(0);
  });

  it('o toque curto segue escolhendo a carta, sem abrir nada', () => {
    mount();
    tap(handK());
    expect(handK()).toHaveAttribute('aria-pressed', 'true');
    expect(inspection()).toBeNull();
  });

  it('uma numérica do oponente abre', () => {
    const m = mount();
    const theirs = m.view.opponent.attackRow[0]!;
    hold(document.querySelector(`[data-card-id="${theirs.id}"]`)!);
    expect(screen.getByRole('dialog', { name: cardName(theirs) })).toBeInTheDocument();
  });

  it('com o cemitério aberto, segurar uma carta dele abre a inspeção por cima', () => {
    const m = mount();
    fireEvent.click(screen.getByRole('button', { name: /^Cemitério \d/ }));
    const grave = m.view.graveyard[0]!;
    const inGrave = [...document.querySelectorAll(`[data-card-id="${grave.id}"]`)].find((el) => el.closest('dialog[open]'));
    expect(inGrave).toBeDefined();
    hold(inGrave!);
    expect(screen.getByRole('dialog', { name: cardName(grave) })).toBeInTheDocument();
    expect(document.querySelectorAll('dialog[open]')).toHaveLength(2);
  });

  it('com os controles travados (jogada em envio), a carta da mão com cadeado também abre', () => {
    const m = mount();
    const ack = deferredAck();
    m.connection.acks = [ack.promise];
    fireEvent.click(screen.getByRole('button', { name: ATTACK_BUTTON }));
    expect(acts(m.connection)).toHaveLength(1);
    hold(handK());
    expect(screen.getByRole('dialog', { name: cardName(m.view.self.hand[0]!) })).toBeInTheDocument();
    expect(acts(m.connection)).toHaveLength(1);
  });
});
