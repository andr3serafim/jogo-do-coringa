// Os momentos dos efeitos na mesa montada (spec 2026-12-31-efeitos-rpg): a gota do Veneno, a queda da Morte, o anúncio do efeito do oponente, o gelo e a
// Purificação, cada um na sua batida; pular deixa a mesa certa, e com movimento reduzido só o estado troca.
import { EFFECT_RULES, type GameEvent, type SpecialCard } from '@coringa/engine';
import { EFFECT_MOMENT_MS, HEAL_MS, ICE_BREAK_MS, PACE_MS } from '@coringa/protocol';
import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HEAL_MOTION } from '../../src/model/heal-motion.ts';
import type { SideSpec, ViewSpec } from '../fixtures.ts';
import { advance, cleanup, emit, mount, THEIRS } from './anim-harness.tsx';

beforeEach(() => {
  HTMLElement.prototype.animate = function () {
    return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
  } as HTMLElement['animate'];
});
afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  cleanup();
});

const at = (self: SideSpec, opponent: SideSpec = {}): ViewSpec => ({
  ...THEIRS,
  config: { effects: EFFECT_RULES },
  self: { ...THEIRS.self, ...self },
  opponent: { ...THEIRS.opponent, ...opponent },
});
const K: SpecialCard = { id: 'fx-k', kind: 'K', suit: 'ouros' };
const J: SpecialCard = { id: 'fx-j', kind: 'J', suit: 'paus' };
const cast = (effect: 'DEATH' | 'PURIFY', player: 'p1' | 'p2'): GameEvent => ({ type: 'EffectCast', player, target: effect === 'PURIFY' ? player : 'p1', effect, cards: [K, J] });
const drip = (left: number): GameEvent => ({ type: 'PoisonTicked', player: 'p1', damage: 50, left });
const mark = (root: HTMLElement, kind: string) => root.querySelector<HTMLElement>(`[data-campo="p1"] [data-placa-estado="${kind}"]`);
const stamp = (root: HTMLElement) => root.querySelector('[data-cura-carimbo]');
const life = (root: HTMLElement) => root.querySelector('[data-lado="voce"] [data-hp]')?.textContent;
const values = (root: HTMLElement) => [...root.querySelectorAll('[data-campo="p1"] [data-card-id*="ATK"] [data-valor]')].map((el) => el.textContent);

describe('a gota do Veneno', () => {
  it('sai da marca, bate na barra com o carimbo que diz quanto falta, e o número da marca desconta', () => {
    const m = mount(at({ hp: 187, effects: { poison: 3 } }), { training: 'medio' });
    emit(m, at({ hp: 137, effects: { poison: 2 } }), [drip(2)]);
    advance(1);
    expect(m.container.querySelector('[data-cura-origem]')).toHaveAttribute('data-cura-origem', 'marca');
    advance(HEAL_MOTION.dropAt);
    expect(m.container.querySelector('[data-cura-gota]')).toHaveAttribute('data-cura-gota', 'veneno');
    advance(HEAL_MOTION.flightMs);
    expect(stamp(m.container)).toHaveAttribute('data-veneno');
    expect(stamp(m.container)).toHaveTextContent('−50Veneno: faltam 2');
    advance(HEAL_MS);
    expect(life(m.container)).toBe('137');
    expect(mark(m.container, 'veneno')).toHaveTextContent('2');
  });

  it('com movimento reduzido, só o carimbo', () => {
    const m = mount(at({ hp: 187, effects: { poison: 1 } }), { training: 'medio', prefs: { reduceMotion: true } });
    emit(m, at({ hp: 137 }), [drip(0), { type: 'EffectEnded', player: 'p1', effect: 'POISON', reason: 'TIME' }]);
    advance(1);
    advance(HEAL_MOTION.arriveAt);
    expect(m.container.querySelector('[data-cura-gota]')).toBeNull();
    expect(stamp(m.container)).toHaveTextContent('Veneno: acabou');
    advance(HEAL_MS);
    expect(mark(m.container, 'veneno')).toBeNull();
  });
});

describe('a queda da Morte', () => {
  const ROW = [8, 4, 10] as const;
  const before = at({ attackRow: [...ROW], effects: { poison: 2, death: 3 } });
  const after = at({ hp: 137, attackRow: [...ROW], fallen: 1, effects: { poison: 1, death: 2 } });
  const events: GameEvent[] = [drip(1), { type: 'DeathTicked', player: 'p1', cards: ['x-p1-ATK-0', 'x-p1-ATK-1', 'x-p1-ATK-2'], dead: [], left: 2 }];

  it('o número só cai na batida dela, depois da gota', () => {
    const m = mount(before, { training: 'medio' });
    emit(m, after, events);
    advance(1);
    expect(values(m.container)).toEqual(['8', '4', '10']);
    expect(m.container.querySelector('[data-campo="p1"] [data-card-id*="ATK"] [data-caiu]')).toBeNull();
    advance(HEAL_MS);
    expect(values(m.container)).toEqual(['7', '3', '9']);
    expect(m.container.querySelectorAll('[data-campo="p1"] [data-caindo]').length).toBeGreaterThan(2);
    advance(PACE_MS.DeathTicked!);
    advance(300);
    expect(m.container.querySelector('[data-caindo]')).toBeNull();
  });

  it('pular no meio deixa a mesa do estado: vida, números e marcas', () => {
    const m = mount(before, { training: 'medio' });
    emit(m, after, events);
    advance(100);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    advance(1);
    expect(life(m.container)).toBe('137');
    expect(values(m.container)).toEqual(['7', '3', '9']);
    expect(mark(m.container, 'morte')).toHaveTextContent('2');
    expect(m.container.querySelector('[data-cura-gota], [data-caindo]')).toBeNull();
  });
});

describe('o efeito que o oponente lança', () => {
  it('é o momento grande: o par, a placa com o que faz, e a marca só aparece quando ele chega', () => {
    const m = mount(at({}), { training: 'medio' });
    emit(m, at({ effects: { death: 5 } }), [cast('DEATH', 'p2')]);
    advance(400);
    const moment = m.container.querySelector<HTMLElement>('[data-momento]')!;
    expect(moment).toHaveAttribute('data-momento', 'EffectCast');
    expect(moment.querySelectorAll('.momento-face')).toHaveLength(2);
    expect(moment.querySelector('[data-placa-momento]')).toHaveTextContent('Duda lançou Morte em vocêcada numérica sua perde 1 por rodada, por 5 rodadas');
    expect(mark(m.container, 'morte')).toHaveAttribute('data-vem', 'chegando');
    advance(EFFECT_MOMENT_MS);
    expect(mark(m.container, 'morte')).not.toHaveAttribute('data-vem', 'chegando');
    expect(mark(m.container, 'morte')).not.toHaveAttribute('aria-hidden');
  });
});

describe('o gelo e a Purificação', () => {
  it('o gelo que acaba quebra antes de sumir', () => {
    const m = mount(at({ effects: { freeze: { ATK: 1 } } }), { training: 'medio' });
    emit(m, at({}), [{ type: 'EffectEnded', player: 'p1', effect: 'FREEZE', reason: 'TIME', row: 'ATK' }]);
    advance(1);
    expect(m.container.querySelector('[data-gelo-fileira]')).toHaveAttribute('data-gelo', 'quebra');
    advance(ICE_BREAK_MS);
    expect(m.container.querySelector('[data-gelo-fileira]')).toBeNull();
  });

  it('a Purificação apaga a marca com o brilho na batida do lançamento', () => {
    const m = mount(at({ effects: { poison: 2 } }), { training: 'medio' });
    emit(m, at({}), [cast('PURIFY', 'p1'), { type: 'EffectEnded', player: 'p1', effect: 'POISON', reason: 'PURIFIED' }]);
    advance(1);
    expect(mark(m.container, 'veneno')).toHaveAttribute('data-sai');
    advance(2_000);
    expect(mark(m.container, 'veneno')).toBeNull();
  });
});
