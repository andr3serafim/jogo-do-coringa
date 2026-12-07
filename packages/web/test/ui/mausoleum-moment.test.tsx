import { applyAction, viewFor, type ResurrectionAceAction, type SpecialCard } from '@coringa/engine';
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadScenes } from '../../src/ui/anim/scenes-loader.ts';
import { stateMessage } from '../fixtures.ts';
import { advance, busy, cleanup, curtainUp, inverted, mount, MINE, THEIRS } from './anim-harness.tsx';

afterEach(cleanup);
beforeEach(async () => { await loadScenes(); });

const aces: SpecialCard[] = [
  { id: 'as-1', kind: 'A', suit: 'copas' },
  { id: 'as-2', kind: 'A', suit: 'espadas' },
  { id: 'as-3', kind: 'WILD' },
];

function playFusion(player: 'p1' | 'p2', reduced = false) {
  const own = player === 'p1';
  const m = mount({
    ...(own ? MINE : THEIRS),
    config: { resurrectSameTurn: true },
    ...(own ? { self: { ...MINE.self, hand: aces } } : { opponent: { ...THEIRS.opponent, hand: aces } }),
  }, { training: 'medio', prefs: { reduceMotion: reduced } });
  const result = applyAction(m.game, player, { type: 'FUSE_ACES', aceIds: ['as-1', 'as-2', 'as-3'] });
  if (!result.ok) throw new Error(result.error.message);
  act(() => m.connection.emitState(stateMessage(viewFor(result.state, 'p1'), { seq: 2, events: result.events })));
  return m.container;
}

function fuseAndPlayAce(type: ResurrectionAceAction['type'], reduced = false) {
  const m = mount({ ...MINE, config: { resurrectSameTurn: true }, self: { ...MINE.self, hand: aces } }, { training: 'medio', prefs: { reduceMotion: reduced } });
  const targetId = (type === 'TRAP' ? m.view.opponent.guard : m.view.opponent.defenseRow)[0]!.id;
  const aceAction: ResurrectionAceAction = type === 'TRAP' ? { type, targetId } : { type, targetId, row: 'ATK' };
  const result = applyAction(m.game, 'p1', {
    type: 'FUSE_ACES', aceIds: ['as-1', 'as-2', 'as-3'],
    special: type === 'TRAP' ? { cardId: 'as-1', aceAction } : { cardId: 'as-3', wildAs: 'A', aceAction },
  });
  if (!result.ok) throw new Error(result.error.message);
  act(() => m.connection.emitState(stateMessage(viewFor(result.state, 'p1'), { seq: 2, events: result.events })));
  return { container: m.container, targetId };
}

describe('a Cripta Celestial no palco', () => {
  it.each(['p1', 'p2'] as const)('faz a fusão de %s na mão certa e revela a fachada aos 3.220 ms', (who) => {
    const container = playFusion(who);
    const grave = container.querySelector('[data-cemiterio]')!;
    expect(container.querySelector('[data-fusao-mausoleu]')).toHaveAttribute('data-origem', who === 'p1' ? 'mao-propria' : 'mao-oponente');
    expect(container.querySelectorAll('[data-mausoleu-as]')).toHaveLength(3);
    expect(grave).not.toHaveAttribute('data-mausoleu');
    expect(inverted(container)).toBe(false);
    expect(curtainUp(container)).toBe(false);
    advance(3219);
    expect(grave).not.toHaveAttribute('data-mausoleu');
    advance(1);
    expect(grave).toHaveAttribute('data-mausoleu');
    advance(839);
    expect(busy(container)).toBe(true);
    advance(1);
    expect(busy(container)).toBe(false);
    expect(container.querySelector('[data-fusao-mausoleu]')).toBeNull();
    expect(grave.querySelector('[data-card-id="as-3"]')).toBeInTheDocument();
  });

  it('mostra a fachada imediatamente com movimento reduzido', () => {
    const container = playFusion('p1', true);
    expect(container.querySelector('[data-cemiterio]')).toHaveAttribute('data-mausoleu');
    expect(container.querySelector('[data-fusao-mausoleu]')).toBeNull();
    expect(busy(container)).toBe(false);
  });

  it.each(['TRAP', 'STEAL'] as const)('mostra um voo do Ás coletado até o alvo de %s', (action) => {
    const { container, targetId } = fuseAndPlayAce(action);
    expect(container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
    advance(4060);
    const copies = container.querySelectorAll('[data-voo-especial-recolhida]');
    expect(copies).toHaveLength(1);
    expect(copies[0]).toHaveAttribute('data-voo-alvo', targetId);
    expect(container.querySelector(`[data-saindo-id="${action === 'TRAP' ? 'as-1' : 'as-3'}"]`)).toBeNull();
    advance(action === 'TRAP' ? 300 : 400);
    expect(container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
  });

  it('mantém o resultado do Roubo com movimento reduzido sem a cópia voando', () => {
    const { container, targetId } = fuseAndPlayAce('STEAL', true);
    expect(container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
    expect(container.querySelector(`[data-fileira="p1:ATK"] [data-card-id="${targetId}"]`)).toBeInTheDocument();
  });
});
