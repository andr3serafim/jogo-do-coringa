// O botão barrado por regra (spec `2026-12-02-botao-barrado-balao-design.md`): aparece apagado, depois das jogadas acesas, diz o motivo no
// nome e no balão, e nunca manda jogada. O foco automático não para nele.
import type { StateMessage } from '@coringa/protocol';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { RESURRECT_BOTH_PROTECTED_TEXT } from '../../src/model/blocked-copy.ts';
import { Session } from '../../src/model/session.ts';
import { openTip } from '../../src/ui/table/mark-tip.ts';
import { PlayTable } from '../../src/ui/table/PlayTable.tsx';
import { FakeConnection, scenarioAt, stateMessage, type ViewSpec } from '../fixtures.ts';
import { roomMessage, seriousViolations } from './support.tsx';

afterEach(() => {
  act(() => openTip(null));
});

const seatOf = (playerId: 'p1' | 'p2', nickname: string) => ({ playerId, nickname, connected: true, ready: true, wantsRematch: false });

function mount(spec: ViewSpec) {
  const { view } = scenarioAt(spec);
  const room = roomMessage({ status: 'PLAYING', seats: [seatOf('p1', 'André'), seatOf('p2', 'Duda')], score: { p1: 0, p2: 0 } });
  const connection = new FakeConnection({ playerId: 'p1', room, state: stateMessage(view), now: 0 });
  const session = new Session(connection, { now: () => 0, setTimer: () => 0, clearTimer: () => undefined });
  const user = userEvent.setup();
  const rendered = render(<PlayTable session={session} />);
  const emit = (extra: Partial<Omit<StateMessage, 't' | 'view'>>) => act(() => connection.emitState(stateMessage(view, { seq: 2, ...extra })));
  return { view, connection, user, emit, ...rendered };
}

const inBar = () => within(screen.getByRole('region', { name: 'Ações' }));
const handCard = (name: RegExp) => within(screen.getByRole('list', { name: 'Sua mão' })).getByRole('button', { name });
const plays = () => within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
const balloon = () => document.querySelector('[data-dica-marca][data-tipo="balao"]');
const anyTip = () => document.querySelector('[data-dica-marca]');

/** Com a iniciativa e a Q do turno posta, Duda com uma Q nos Bônus: a Q da mão tem o Sacrifício aceso e o Bônus barrado. */
const INITIATIVE: ViewSpec = { turnBuffs: { Q: true }, self: { hand: ['Q'], attackRow: [5] }, opponent: { defenseBuffs: ['Q'] } };
/** As duas últimas fileiras são de quadra: a Ressurreição está barrada. */
const BOTH_PROTECTED: ViewSpec = {
  round: 5,
  self: { attackRow: [2, 3, 4, 7, 7, 7, 7], defenseRow: [2, 3, 9, 9, 9, 6, 9], resurrections: [{ row: 'ATK', value: 7 }] },
  graveyard: [10],
};

const handList = () => within(screen.getByRole('list', { name: 'Sua mão' }));
const handItem = () => handList().getAllByRole('listitem')[0]!;

describe('os três estados da carta na sua vez', () => {
  it('a barrada por regra é escolhida pelo toque e não se arrasta', async () => {
    const m = mount({ ...INITIATIVE, opponent: {} });
    expect(handItem()).toHaveAttribute('data-barrada');
    const card = handCard(/^Q, .*jogada barrada por regra$/);
    fireEvent.pointerDown(card, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 10, clientY: 500 });
    fireEvent.pointerMove(card, { pointerId: 1, pointerType: 'mouse', clientX: 10, clientY: 100 });
    expect(document.querySelector('[data-soltar-ativo]')).toBeNull();
    expect(document.querySelector('[data-fantasma]')).toBeNull();
    fireEvent.pointerUp(card, { pointerId: 1, pointerType: 'mouse', clientX: 10, clientY: 100 });
    await m.user.click(card);
    expect(card).toHaveAttribute('aria-pressed', 'true');
  });

  it('a carta com cadeado explica no balão curto, sem ser escolhida', async () => {
    const m = mount({ self: { hand: ['A'] } });
    const card = handCard(/^A, /);
    await m.user.click(card);
    expect(balloon()).toHaveTextContent('Duda não tem alvo.');
    expect(document.querySelector('[data-motivo]')).toHaveTextContent(/: Duda não tem J, Q nem K para a Armadilha/);
    expect(card).not.toHaveAttribute('aria-pressed');
    expect(inBar().queryByRole('list', { name: 'Jogadas' })).not.toBeInTheDocument();
    await m.user.click(card);
    expect(balloon()).toBeNull();
  });

  it('depois do passe, nenhuma carta barrada, e o toque não abre nada', async () => {
    // Com o Reflect na mão há resposta, e o passe não sai sozinho.
    const m = mount({ phase: 'ATTACK', self: { hand: ['A', 'K', 'J', 'Q'] }, opponent: { absoluteDefense: true, guard: ['K'], attackRow: [5] } });
    expect(handItem()).toHaveAttribute('data-barrada');
    await m.user.click(inBar().getByRole('button', { name: /^Passar/ }));
    expect(handList().getAllByRole('listitem').filter((li) => li.hasAttribute('data-barrada'))).toHaveLength(0);
    await m.user.click(handItem());
    expect(balloon()).toBeNull();
  });

  it('a dica que o teclado abre sozinha não gasta o Esc: ele a fecha e desfaz a escolha', async () => {
    const m = mount({ self: { hand: ['Q'], defenseRow: [5] }, opponent: {} });
    const card = handCard(/^Q, /);
    act(() => card.focus());
    await m.user.keyboard('{Enter}');
    expect(card).toHaveAttribute('aria-pressed', 'true');
    // O foco vai à primeira jogada; o jsdom não diz `:focus-visible`, então a dica abre pelo mouse.
    act(() => openTip(null));
    await m.user.hover(plays()[0]!);
    await waitFor(() => expect(anyTip()).not.toBeNull());
    await m.user.keyboard('{Escape}');
    expect(anyTip()).toBeNull();
    expect(card).toHaveAttribute('aria-pressed', 'false');
  });

  it('o Esc tira primeiro o balão e só depois desfaz a escolha', async () => {
    const m = mount({ ...INITIATIVE, opponent: {} });
    const card = handCard(/^Q, /);
    await m.user.click(card);
    await m.user.click(plays()[0]!);
    expect(balloon()).not.toBeNull();
    await m.user.keyboard('{Escape}');
    expect(balloon()).toBeNull();
    expect(card).toHaveAttribute('aria-pressed', 'true');
    await m.user.keyboard('{Escape}');
    expect(card).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('os botões barrados na barra', () => {
  it('a barrada vem depois da acesa, diz o motivo no nome e no balão, e não manda nada', async () => {
    const m = mount(INITIATIVE);
    await m.user.click(handCard(/^Q, /));
    const items = plays();
    const barred = items.at(-1)!;
    expect(barred).toHaveAttribute('aria-disabled', 'true');
    expect(barred).toHaveAttribute('data-barrado');
    expect(barred).not.toHaveAttribute('title');
    expect(barred).toHaveAccessibleName(/^Bônus de defesa Com a iniciativa: só 1 Q por turno\.$/);
    expect(barred.querySelector('[data-selo-barrado]')).not.toBeNull();
    expect(items[0]).toHaveFocus();
    act(() => barred.focus());
    await m.user.keyboard('{Enter}');
    expect(balloon()).toHaveTextContent('Com a iniciativa: só 1 Q por turno.');
    expect(balloon()).toHaveAttribute('data-lado');
    await m.user.keyboard(' ');
    expect(m.connection.sent).toHaveLength(0);
  });

  it('carta só com barradas: o foco vai ao Cancelar, e nenhum cartão abre sozinho', async () => {
    const m = mount({ ...INITIATIVE, opponent: {} });
    await m.user.click(handCard(/^Q, /));
    expect(plays()).toHaveLength(1);
    expect(inBar().getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    expect(document.querySelector('[data-dica-marca]')).toBeNull();
    expect(await seriousViolations(m.container)).toEqual([]);
  });

  it('com o oponente no escudo, o A mostra Armadilha e Roubo apagados', async () => {
    const m = mount({ self: { hand: ['A'] }, opponent: { absoluteDefense: true, attackRow: [5], guard: ['K'] } });
    await m.user.click(handCard(/^A, /));
    const items = plays();
    expect(items.length).toBeGreaterThan(1);
    for (const item of items) {
      expect(item).toHaveAttribute('aria-disabled', 'true');
      expect(item).toHaveAccessibleName(/ Duda está com o escudo\.$/);
    }
    expect(items[0]).toHaveAccessibleName(/^Armadilha /);
    expect(items.some((item) => item.textContent!.includes('Roubar para'))).toBe(true);
  });

  it('a Devastação sob o escudo aparece apagada nas outras jogadas', async () => {
    const m = mount({ self: { hand: ['K', 'A', 'J'] }, opponent: { absoluteDefense: true, attackRow: [5] } });
    const barred = within(inBar().getByRole('group', { name: 'Outras jogadas' })).getByRole('button', { name: /^Devastar o Ataque .*Duda está com o escudo\.$/ });
    expect(barred).toHaveAttribute('aria-disabled', 'true');
    await m.user.click(barred);
    expect(balloon()).toHaveTextContent('Duda está com o escudo.');
    expect(m.connection.sent).toHaveLength(0);
  });

  it('o state de uma época nova fecha o balão do botão que continua na tela', async () => {
    const m = mount(BOTH_PROTECTED);
    await m.user.click(inBar().getByRole('button', { name: /^Ressuscitar / }));
    expect(balloon()).toHaveTextContent(RESURRECT_BOTH_PROTECTED_TEXT);
    m.emit({ epoch: 2 });
    expect(document.querySelector('[data-dica-marca]')).toBeNull();
  });

  it('com os controles travados, a trava curta vale: disabled nativo, sem o selo', () => {
    const m = mount(BOTH_PROTECTED);
    act(() => m.connection.emitClosed(1006));
    const button = inBar().getByRole('button', { name: /^Ressuscitar/ });
    expect(button).toBeDisabled();
    expect(button).not.toHaveAttribute('data-barrado');
    expect(button.querySelector('[data-selo-barrado]')).toBeNull();
  });
});
