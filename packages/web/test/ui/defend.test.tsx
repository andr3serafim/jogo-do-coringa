// O Defender ×2 (spec `2026-12-14-defender-x2-design.md`): o total da Defesa de quem defende dobra quando o pino assenta, fica dobrado
// até o fim da rodada na linha do tempo, e volta à metade na batida do `InitiativeDecided`.
import type { GameEvent } from '@coringa/engine';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

  it('depois do pulo na entrada do pino, o passo ao vivo seguinte não derruba o total à metade', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(DEFEND_PIN.inMs / 2);
    fireEvent.click(stage(m.container));
    expect(theirTotal()).toBe(84);
    emit(m, DEFENDING, [{ type: 'TurnStarted', player: 'p1' }]);
    for (let i = 0; i < 60; i++) {
      expect(theirTotal()).toBe(84);
      advance(10);
    }
  });

  it('depois da reconexão (catchUp) com a escolha, o passo ao vivo seguinte não derruba o total à metade', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND], { catchUp: true });
    advance(5_000);
    emit(m, DEFENDING, [{ type: 'TurnStarted', player: 'p1' }]);
    for (let i = 0; i < 60; i++) {
      expect(theirTotal()).toBe(84);
      advance(10);
    }
  });

  it('a reconexão (catchUp) com a escolha nos eventos: 84 na hora', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND], { catchUp: true });
    expect(theirTotal()).toBe(84);
  });
});

describe('Defender ×2: o pino de ouro no selo da Defesa', () => {
  /** As animações pedidas ao pino (o jsdom não tem `animate`). */
  let calls: Array<{ el: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }> = [];
  const original = Element.prototype.animate;
  beforeEach(() => {
    calls = [];
    Element.prototype.animate = function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
      calls.push({ el: this, frames, options });
      return { cancel() {} } as Animation;
    } as Element['animate'];
  });
  afterEach(() => {
    Element.prototype.animate = original;
  });

  const theirRow = () => screen.getByRole('group', { name: /^Fileira de defesa de / });
  const theirPin = () => theirRow().querySelector('[data-selo-total="DEF"] [data-pino-x2]');
  const myPin = () => screen.getByRole('group', { name: 'Sua fileira de defesa' }).querySelector('[data-pino-x2]');
  const pinAnimations = () => calls.filter((call) => call.el.hasAttribute('data-pino-x2'));

  it('a escolha de Duda põe o pino no selo da Defesa dela, e não no meu', () => {
    const m = mount(THEIRS);
    expect(theirPin()).toBeNull();
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(1);
    expect(theirPin()).not.toBeNull();
    expect(theirPin()).toHaveAccessibleName(/^Defender ×2: .+ escolheu Defender: a Defesa dele vale o dobro até o fim da rodada\.$/);
    expect(theirPin()).toHaveTextContent('×2');
    expect(myPin()).toBeNull();
  });

  it('o pino entra batendo: escala de 1,8 a 1 e opacidade, no tempo da entrada', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(1);
    const entry = pinAnimations();
    expect(entry).toHaveLength(1);
    expect(entry[0]!.options.duration).toBe(DEFEND_PIN.inMs);
    expect(entry[0]!.frames[0]).toMatchObject({ scale: '1.8', opacity: 0 });
    expect(entry[0]!.frames.at(-1)).toMatchObject({ scale: '1', opacity: 1 });
  });

  it('o leitor de tela ouve que a Defesa está dobrada enquanto o pino está lá', () => {
    const m = mount(THEIRS);
    expect(within(theirRow()).queryByText(/dobrada: escolheu Defender/)).toBeNull();
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(1);
    expect(within(theirRow()).getByText(/dobrada: escolheu Defender/)).toHaveClass('sr-only');
  });

  it('o último ataque da rodada: o pino fica até a faixa do fim da rodada e sai, animado, depois dela', () => {
    const m = mount(DEFENDING);
    emit(m, THEIRS, [MY_HIT, DECIDED]);
    const seen: Array<{ pin: boolean; banner: boolean }> = [];
    for (let i = 0; i < 2000 && banner(m.container) === null; i++) {
      seen.push({ pin: theirPin() !== null, banner: false });
      advance(10);
    }
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((sample) => sample.pin)).toBe(true);
    const exit = pinAnimations().at(-1)!;
    expect(exit.options.duration).toBe(DEFEND_PIN.outMs);
    expect(exit.frames.at(-1)).toMatchObject({ scale: '0.6', opacity: 0 });
    advance(DEFEND_PIN.outMs + 10);
    expect(theirPin()).toBeNull();
  });

  it('a mesa que abre com Duda já defendendo mostra o pino parado', () => {
    mount(DEFENDING);
    expect(theirPin()).not.toBeNull();
    expect(pinAnimations()).toHaveLength(0);
  });

  it('com movimento reduzido o pino aparece e some sem animar', () => {
    const m = mount(THEIRS, { prefs: { reduceMotion: true } });
    emit(m, DEFENDING, [THEY_DEFEND]);
    expect(theirPin()).not.toBeNull();
    emit(m, THEIRS, [MY_HIT, DECIDED]);
    advance(10_000);
    expect(theirPin()).toBeNull();
    expect(pinAnimations()).toHaveLength(0);
  });

  it('na reconexão (catchUp) o pino já está lá, sem animar', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND], { catchUp: true });
    expect(theirPin()).not.toBeNull();
    expect(pinAnimations()).toHaveLength(0);
  });

  it('o pulo deixa o pino conforme o estado', () => {
    const m = mount(DEFENDING);
    emit(m, THEIRS, [MY_HIT, DECIDED]);
    advance(10);
    expect(theirPin()).not.toBeNull();
    fireEvent.click(stage(m.container));
    expect(busy(m.container)).toBe(false);
    advance(DEFEND_PIN.outMs + 10);
    expect(theirPin()).toBeNull();
  });

  it('o toque no pino abre o balão com o porquê do ×2, e o toque fora o fecha', () => {
    const m = mount(THEIRS);
    emit(m, DEFENDING, [THEY_DEFEND]);
    advance(1);
    const pin = theirPin() as HTMLElement;
    expect(pin).toHaveAttribute('data-sem-pulo');
    fireEvent.click(pin);
    const tip = document.querySelector('[data-dica-marca]');
    expect(tip).toHaveAttribute('data-tipo', 'balao');
    expect(tip).toHaveTextContent('a Defesa dele vale o dobro até o fim da rodada');
    expect(pin).toHaveAttribute('aria-expanded', 'true');
    fireEvent.pointerDown(document.body);
    expect(document.querySelector('[data-dica-marca]')).toBeNull();
  });

  it('o meu Defender põe o pino no meu selo', () => {
    const m = mount(THEIRS);
    emit(m, { ...THEIRS, self: { ...THEIRS.self, defending: true } }, [I_DEFEND]);
    advance(1);
    expect(myPin()).not.toBeNull();
    expect(theirPin()).toBeNull();
  });
});
