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
  const fused = applyAction(m.game, 'p1', { type: 'FUSE_ACES', aceIds: ['as-1', 'as-2', 'as-3'] });
  if (!fused.ok) throw new Error(fused.error.message);
  act(() => m.connection.emitState(stateMessage(viewFor(fused.state, 'p1'), { seq: 2, events: fused.events })));
  // A especial vem num segundo passo, na janela que a fusão abre (spec §3).
  const collect = () => {
    const special = type === 'TRAP' ? { cardId: 'as-1', aceAction } : { cardId: 'as-3', wildAs: 'A' as const, aceAction };
    const result = applyAction(fused.state, 'p1', { type: 'RESURRECT_PLUS', special });
    if (!result.ok) throw new Error(result.error.message);
    act(() => m.connection.emitState(stateMessage(viewFor(result.state, 'p1'), { seq: 3, events: result.events })));
  };
  return { container: m.container, targetId, collect };
}

describe('a Cripta Celestial no palco', () => {
  it.each(['p1', 'p2'] as const)('faz a fusão de %s na mão certa e revela o Mausoléu do dono aos 3.220 ms', (who) => {
    const container = playFusion(who);
    const grave = container.querySelector('[data-cemiterio]')!;
    expect(container.querySelector('[data-fusao-mausoleu]')).toHaveAttribute('data-origem', who === 'p1' ? 'mao-propria' : 'mao-oponente');
    expect(container.querySelectorAll('[data-mausoleu-as]')).toHaveLength(3);
    expect(grave).not.toHaveAttribute('data-mausoleu');
    expect(inverted(container)).toBe(false);
    expect(curtainUp(container)).toBe(false);
    expect(container.querySelector('[data-fusao-mausoleu]')).toHaveAttribute('data-alvo', who === 'p1' ? 'pilha' : 'campo');
    const plate = () => container.querySelector(`[data-campo="${who}"] [data-placa-estado="mausoleu"]`);
    // A figura do dono já ocupa o lugar, invisível, para a cena pousar nela.
    expect(plate()).toHaveAttribute('data-mausoleu-chegando');
    advance(3219);
    expect(grave).not.toHaveAttribute('data-mausoleu');
    expect(plate()).toHaveAttribute('data-mausoleu-chegando');
    advance(1);
    expect(plate()).not.toHaveAttribute('data-mausoleu-chegando');
    // A pilha só vira Mausoléu para o dono; quem vê a fusão do oponente segue com o Cemitério.
    if (who === 'p1') expect(grave).toHaveAttribute('data-mausoleu');
    else expect(grave).not.toHaveAttribute('data-mausoleu');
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

  it('a lápide de quem funde evolui em formas brancas e o branco esmaece na revelação', () => {
    const container = playFusion('p1');
    const grave = container.querySelector('[data-cemiterio]')!;
    expect(grave).toHaveAttribute('data-mausoleu-cena', 'charging');
    expect(grave.querySelector('.mausoleu-silhueta-lapide')).not.toBeNull();
    expect(grave.querySelector('[data-silhueta-mausoleu]')).not.toBeNull();
    advance(3220);
    expect(grave).toHaveAttribute('data-mausoleu-cena', 'emerging');
    expect(grave.querySelector('.mausoleu-pedra')).toBeNull();
    expect(grave.querySelector('[data-silhueta-mausoleu]')).not.toBeNull();
    advance(840);
    expect(grave).not.toHaveAttribute('data-mausoleu-cena');
    expect(grave.querySelector('[data-silhueta-mausoleu]')).toBeNull();
  });

  it('quem perde o Mausoléu permanente o vê esmaecer sobre a lápide na revelação', () => {
    const m = mount({ ...THEIRS, config: { resurrectSameTurn: true }, opponent: { ...THEIRS.opponent, hand: aces } }, { training: 'medio' });
    const owned = { ...m.game, mausoleum: { permanentOwner: 'p1' as const } };
    act(() => m.connection.emitState(stateMessage(viewFor(owned, 'p1'), { seq: 2 })));
    const fused = applyAction(owned, 'p2', { type: 'FUSE_ACES', aceIds: ['as-1', 'as-2', 'as-3'] });
    if (!fused.ok) throw new Error(fused.error.message);
    act(() => m.connection.emitState(stateMessage(viewFor(fused.state, 'p1'), { seq: 3, events: fused.events })));
    const grave = m.container.querySelector('[data-cemiterio]')!;
    expect(grave).toHaveAttribute('data-mausoleu');
    expect(grave.querySelector('[data-silhueta-mausoleu]')).toBeNull();
    advance(3220);
    expect(grave).not.toHaveAttribute('data-mausoleu');
    expect(grave).toHaveAttribute('data-mausoleu-cena', 'perde');
    expect(grave.querySelector('.mausoleu-arte--saindo')).not.toBeNull();
    advance(840);
    expect(grave.querySelector('.mausoleu-arte--saindo')).toBeNull();
  });

  it.each(['TRAP', 'STEAL'] as const)('mostra um voo do Ás coletado até o alvo de %s', (action) => {
    const { container, targetId, collect } = fuseAndPlayAce(action);
    advance(4060);
    expect(container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
    collect();
    const copies = container.querySelectorAll('[data-voo-especial-recolhida]');
    expect(copies).toHaveLength(1);
    expect(copies[0]).toHaveAttribute('data-voo-alvo', targetId);
    expect(container.querySelector(`[data-saindo-id="${action === 'TRAP' ? 'as-1' : 'as-3'}"]`)).toBeNull();
    advance(action === 'TRAP' ? 300 : 400);
    expect(container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
  });

  it('mantém o resultado do Roubo com movimento reduzido sem a cópia voando', () => {
    const { container, targetId, collect } = fuseAndPlayAce('STEAL', true);
    collect();
    expect(container.querySelector('[data-voo-especial-recolhida]')).toBeNull();
    expect(container.querySelector(`[data-fileira="p1:ATK"] [data-card-id="${targetId}"]`)).toBeInTheDocument();
  });
});
