// O Defender ×2 (spec `2026-12-14-defender-x2-design.md`): o total da Defesa de quem defende dobra quando o pino assenta, fica dobrado
// até o fim da rodada na linha do tempo, e volta à metade na batida do `InitiativeDecided`.
import type { GameEvent } from '@coringa/engine';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFEND_PIN } from '../../src/model/defend-mark.ts';
import { advance, banner, busy, cleanup, emit, mount, stage, THEIRS } from './anim-harness.tsx';
import type { ViewSpec } from '../fixtures.ts';

afterEach(cleanup);

// A Defesa de Duda em `THEIRS`: (5 + 7 + 2) × (1 + 2 rainhas) = 42; com o Defender, 84.
const theirTotal = () => Number(screen.getByRole('group', { name: /^Fileira de defesa de / }).querySelector('[data-total]')!.textContent);
const myTotal = () => Number(screen.getByRole('group', { name: 'Sua fileira de defesa' }).querySelector('[data-total]')!.textContent);

const DEFENDING: ViewSpec = { ...THEIRS, opponent: { ...THEIRS.opponent, defending: true } };
const THEY_DEFEND: GameEvent = { type: 'OrderChosen', player: 'p2', first: false, defend: true, turnOrder: ['p1', 'p2'] };
const I_DEFEND: GameEvent = { type: 'OrderChosen', player: 'p1', first: false, defend: true, turnOrder: ['p2', 'p1'] };
const MY_HIT: GameEvent = { type: 'DamageDealt', attacker: 'p1', defender: 'p2', attack: 120, defense: 84, damage: 36 };
const DECIDED: GameEvent = { type: 'InitiativeDecided', player: 'p1', changed: true, damage: { p1: 36, p2: 0 }, streak: 1 };

/** Toca a linha do tempo até o fim, de 10 em 10 ms, e devolve o total de Duda e se a faixa está no ar em cada amostra. */
function sampleUntilIdle(container: HTMLElement) {
  const samples: Array<{ total: number; banner: boolean }> = [];
  for (let i = 0; i < 2000 && busy(container); i++) {
    samples.push({ total: theirTotal(), banner: banner(container) !== null });
    advance(10);
  }
  return samples;
}

describe('Defender ×2: o total da Defesa de quem defende', () => {
  it('a escolha de Duda: o total segue 42 enquanto o pino entra e vira 84 quando ele assenta', () => {
    const m = mount(THEIRS);
    expect(theirTotal()).toBe(42);
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(1);
    expect(theirTotal()).toBe(42);
    advance(DEFEND_PIN.inMs - 2);
    expect(theirTotal()).toBe(42);
    advance(2);
    expect(theirTotal()).toBe(84);
  });

  it('o meu Defender dobra a minha Defesa, e não a de Duda', () => {
    const m = mount(THEIRS);
    expect(myTotal()).toBe(46);
    emit(m, { ...THEIRS, self: { ...THEIRS.self, defending: true } }, [I_DEFEND]);
    advance(DEFEND_PIN.inMs + 1);
    expect(myTotal()).toBe(92);
    expect(theirTotal()).toBe(42);
  });

  it('o último ataque da rodada: o total fica dobrado até a faixa do fim da rodada e volta à metade nela', () => {
    const m = mount(DEFENDING);
    expect(theirTotal()).toBe(84);
    // O motor tira a marca no mesmo passo do golpe: o `state` novo já chega sem ela.
    emit(m, THEIRS, [MY_HIT, DECIDED]);
    const samples = sampleUntilIdle(m.container);
    const decided = samples.findIndex((sample) => sample.banner);
    expect(decided).toBeGreaterThan(0);
    expect(samples.slice(0, decided).every((sample) => sample.total === 84)).toBe(true);
    expect(samples.slice(decided).every((sample) => sample.total === 42)).toBe(true);
    expect(theirTotal()).toBe(42);
  });

  it('a mesa que abre com Duda já defendendo mostra 84 na hora', () => {
    mount(DEFENDING);
    expect(theirTotal()).toBe(84);
  });

  it('com movimento reduzido, 84 na hora da escolha', () => {
    const m = mount(THEIRS, { prefs: { reduceMotion: true } });
    emit(m, DEFENDING, [THEY_DEFEND]);
    expect(theirTotal()).toBe(84);
  });

  it('o pulo no meio da entrada do pino: 84 na hora', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(DEFEND_PIN.inMs / 2);
    expect(theirTotal()).toBe(42);
    fireEvent.click(stage(m.container));
    expect(busy(m.container)).toBe(false);
    expect(theirTotal()).toBe(84);
  });

  it('a reconexão (catchUp) com a escolha nos eventos: 84 na hora', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND], { catchUp: true });
    expect(theirTotal()).toBe(84);
  });
});
