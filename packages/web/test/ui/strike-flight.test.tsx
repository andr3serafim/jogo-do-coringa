// A carta que cruza a mesa no golpe, na mesa de verdade (spec 2026-12-23-cinco-melhorias §2): a cópia na camada dos efeitos, a de onde ela saiu
// escondida, e tudo o que passou a contar do contato (a vida, o som, o K que quebra). O `animate` falso mora em `HTMLElement` (no
// `Element.prototype` ele faria o Motion trocar de modo). As medidas do voo são do Chromium: aqui, quem voa, quando e o que fica escondido.
import type { GameEvent, NumCard, SpecialCard } from '@coringa/engine';
import { PACE_MS } from '@coringa/protocol';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STRIKE_MS } from '../../src/model/blow-motion.ts';
import { SCENE_MOMENTS } from '../../src/model/scene-moments.ts';
import type { Strike } from '../../src/model/strike.ts';
import { TABLE_MOTION } from '../../src/model/table-motion.ts';
import { FxLayer } from '../../src/ui/anim/FxLayer.tsx';
import { StrikeFlight, type StrikeNumber } from '../../src/ui/anim/StrikeFlight.tsx';
import { advance, cleanup, emit, mount, stage, THEIRS } from './anim-harness.tsx';
import type { ViewSpec } from '../fixtures.ts';

type Flight = { el: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions };
let flights: Flight[] = [];
let numbers: Flight[] = [];
beforeEach(() => {
  flights = [];
  numbers = [];
  HTMLElement.prototype.animate = function (this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
    if (this.hasAttribute('data-golpeando')) flights.push({ el: this, frames, options });
    if (this.hasAttribute('data-dano-golpe')) numbers.push({ el: this, frames, options });
    return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
  } as HTMLElement['animate'];
});
afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  cleanup();
});

const CONTACT = STRIKE_MS.contact;
/** A única carta do Ataque de Duda (o id é o dos cenários). */
const FRONT: NumCard = { id: 'x-p2-ATK-0', kind: 'NUM', value: 9, suit: 'copas' };
const K: SpecialCard = { id: 'k-guarda', kind: 'K', suit: 'copas' };
/** O golpe de Duda em você: a carta do Ataque dela é gasta. */
const BEFORE: ViewSpec = { ...THEIRS, self: { ...THEIRS.self, guard: [K] }, opponent: { ...THEIRS.opponent, attackRow: [9] } };
const AFTER: ViewSpec = { ...BEFORE, self: { ...BEFORE.self, hp: 137 }, opponent: { ...BEFORE.opponent, attackRow: [] }, graveyard: [3, 5, 8, FRONT] };
const HIT: GameEvent = { type: 'DamageDealt', attacker: 'p2', defender: 'p1', attack: 90, defense: 40, damage: 50 };
const SPENT: GameEvent = { type: 'CardsRemovedFromRow', player: 'p2', row: 'ATK', cards: [FRONT] };

const STRIKE: Strike = { attacker: 'p2', defender: 'p1', card: FRONT, guard: null, hitMs: 290, releaseMs: 470, backMs: 800, endMs: 1_000 };

const flying = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-camada-fx] [data-golpeando]');
const hidden = (container: HTMLElement) => [...container.querySelectorAll('[data-golpeando-escondida]')];
const hp = () => Number(screen.getByRole('region', { name: 'Placar' }).querySelector('[data-hp]')!.textContent);

describe('a carta que cruza a mesa', () => {
  it('a cópia da primeira do Ataque voa, a parada no lugar dela some, e no fim volta antes de ir ao cemitério', () => {
    const m = mount(BEFORE);
    emit(m, AFTER, [HIT, SPENT]);
    const copy = flying(m.container)!;
    expect(copy).toHaveAttribute('data-golpeando-id', FRONT.id);
    // Nem o id da carta de verdade nem a marca da que sai: os outros não a confundem.
    expect(copy).not.toHaveAttribute('data-card-id');
    expect(copy).not.toHaveAttribute('data-saindo-id');
    expect(hidden(m.container).map((el) => el.getAttribute('data-saindo-id'))).toEqual([FRONT.id]);
    expect(flights).toHaveLength(1);
    expect(flights[0]!.options.duration).toBeLessThanOrEqual(PACE_MS.DamageDealt!);
    advance(PACE_MS.DamageDealt! - 1);
    expect(flying(m.container)).toBeNull();
    expect(hidden(m.container)).toHaveLength(0);
    expect(m.container.querySelector(`[data-saindo-id="${FRONT.id}"]`)).not.toBeNull();
  });

  it('contra a Defesa vazia a carta fica: a de verdade some durante o voo e volta no lugar', () => {
    const m = mount(BEFORE);
    emit(m, { ...BEFORE, self: { ...BEFORE.self, hp: 137 } }, [HIT, { type: 'RowCardKept', player: 'p2', row: 'ATK', card: FRONT, reason: 'EMPTY_DEFENSE' }]);
    expect(hidden(m.container).map((el) => el.getAttribute('data-card-id'))).toEqual([FRONT.id]);
    advance(PACE_MS.DamageDealt!);
    expect(hidden(m.container)).toHaveLength(0);
    expect(flying(m.container)).toBeNull();
  });

  it('o pulo tira a cópia e devolve a carta na hora', () => {
    const m = mount(BEFORE);
    emit(m, AFTER, [HIT, SPENT]);
    advance(CONTACT);
    act(() => stage(m.container).click());
    expect(flying(m.container)).toBeNull();
    expect(hidden(m.container)).toHaveLength(0);
    expect(hp()).toBe(137);
    expect(m.container.querySelector('[data-dano]')).toBeNull();
  });

  it('a seta de "sai primeiro" fica na fila: a cópia não a leva', () => {
    const m = mount(BEFORE);
    expect(m.container.querySelector(`[data-card-id="${FRONT.id}"] [data-frente]`)).not.toBeNull();
    emit(m, AFTER, [HIT, SPENT]);
    expect(flying(m.container)!.querySelector('[data-frente]')).toBeNull();
  });

  it('o movimento reduzido ligado no meio do voo: a cópia sai, a carta volta e nada voa de novo', () => {
    const show = (reduced: boolean) => (
      <div data-palco>
        <FxLayer reduced={reduced}>
          <section data-campo="p1"><i data-card-id={FRONT.id} /></section>
          <StrikeFlight strike={reduced ? null : STRIKE} number={null} me="p1" reduced={reduced} />
        </FxLayer>
      </div>
    );
    const { container, rerender } = render(show(false));
    expect(flying(container)).not.toBeNull();
    rerender(show(true));
    expect(flying(container)).toBeNull();
    expect(hidden(container)).toHaveLength(0);
    expect(flights).toHaveLength(1);
  });

  it.each([['com movimento reduzido', { prefs: { reduceMotion: true } }, {}], ['na reconexão', {}, { catchUp: true }]] as const)('%s, nada voa', (_, options, message) => {
    const m = mount(BEFORE, options);
    emit(m, AFTER, [HIT, SPENT], message);
    expect(flying(m.container)).toBeNull();
    expect(hidden(m.container)).toHaveLength(0);
  });
});

describe('o que conta do contato', () => {
  it('a vida só começa a descer quando a carta bate, e chega ao fim com a batida', () => {
    const m = mount(BEFORE);
    emit(m, AFTER, [HIT, SPENT]);
    advance(CONTACT - 20);
    expect(hp()).toBe(187);
    advance(20);
    advance(200);
    expect(hp()).toBeLessThan(187);
    expect(hp()).toBeGreaterThan(137);
    advance(PACE_MS.DamageDealt! - CONTACT - 200);
    expect(hp()).toBe(137);
  });

  it('o número grande é o do golpe em quem apanhou, no lugar do pequeno do retrato; na reconexão, o pequeno', () => {
    const m = mount(BEFORE);
    emit(m, AFTER, [HIT, SPENT]);
    expect(m.container.querySelector('[data-dano-golpe="p1"]')).toHaveTextContent('−50');
    expect(m.container.querySelectorAll('[data-dano]')).toHaveLength(1);
    const back = mount(BEFORE);
    emit(back, AFTER, [HIT, SPENT], { catchUp: true });
    expect(back.container.querySelector('[data-retrato="voce"] [data-dano]')).toHaveTextContent('−50');
    expect(back.container.querySelector('[data-dano-golpe]')).toBeNull();
  });

  it('a sua Defesa apara no contato', () => {
    const m = mount(BEFORE);
    emit(m, AFTER, [HIT, SPENT]);
    expect(screen.getByRole('group', { name: 'Sua fileira de defesa' }).style.getPropertyValue('--golpe-atraso')).toBe(`${CONTACT}ms`);
  });

  it('o K que segura o golpe: a carta cruza na batida dele, e ele racha e estoura no contato', () => {
    const m = mount(BEFORE);
    const held: ViewSpec = { ...AFTER, self: { ...BEFORE.self, guard: [] }, graveyard: [3, K, FRONT] };
    emit(m, held, [{ type: 'GuardBroken', player: 'p1', cards: [K] }, { ...HIT, defense: 40, damage: 0 }, SPENT]);
    expect(flights).toHaveLength(1);
    const king = () => m.container.querySelector(`[data-saindo-id="${K.id}"]`);
    advance(CONTACT - 1);
    expect(king()!.querySelector('[data-rachadura]')).toBeNull();
    advance(1);
    expect(king()!.querySelector('[data-rachadura]')).not.toBeNull();
    advance(TABLE_MOTION.crackShakeMs);
    expect(king()).toBeNull();
    // Na batida do golpe, que vem depois, ela não cruza de novo.
    advance(PACE_MS.GuardBroken!);
    expect(m.container.querySelector('[data-defendido]')).not.toBeNull();
    expect(flights).toHaveLength(1);
  });

  it('no golpe final, a carta cruza e o número nasce no campo; a vida zera quando a cena solta', () => {
    const m = mount(BEFORE);
    const over: ViewSpec = { ...BEFORE, phase: { kind: 'GAME_OVER', result: { kind: 'WIN', winner: 'p2', reason: 'HP' } }, self: { ...BEFORE.self, hp: -8 } };
    emit(m, over, [{ ...HIT, defense: 0, damage: 195 }, { type: 'GameOver', result: { kind: 'WIN', winner: 'p2', reason: 'HP' } }]);
    expect(flying(m.container)).not.toBeNull();
    expect(m.container.querySelector('[data-dano-golpe="p1"]')).toHaveTextContent('−195');
    advance(SCENE_MOMENTS.FINAL_BLOW.hitAt - 20);
    expect(hp()).toBe(187);
    advance(20);
    advance(200);
    expect(hp()).toBeLessThan(187);
    expect(m.container.querySelectorAll('[data-dano]')).toHaveLength(1);
  });
});

describe('onde o golpe bate e o tamanho do número', () => {
  const NUMBER: StrikeNumber = { id: 1, defender: 'p1', amount: 54, startMs: 290, frozenMs: 0, durationMs: 810 };
  type Box = readonly [left: number, top: number, width: number, height: number];
  const rectOf = ([left, top, width, height]: Box) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
  /** O celular de 360 × 640: o placar em cima, os campos que rolam até 476, o Ataque dele à vista. */
  const PHONE = { palco: [0, 0, 360, 640], campos: [0, 101, 360, 375], retrato: [8, 40, 48, 48], total: [276, 0, 60, 40], carta: [40, 150, 40, 56] } as const satisfies Record<string, Box>;
  /** Meio do lugar em que a carta bate, pelo quadro do contato. */
  const contact = () => {
    const [, x, y] = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(String(flights[0]!.frames[2]!.transform))!;
    const [left, top, width, height] = PHONE.carta;
    return { x: left + width / 2 + Number(x), y: top + height / 2 + Number(y) };
  };
  afterEach(() => vi.restoreAllMocks());

  function show(field: Box, options: { number?: Partial<StrikeNumber>; strike?: Strike | null; guard?: Box; reduced?: boolean; me?: 'p1' | 'p2' } = {}) {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const is = (name: string) => this.hasAttribute(name);
      if (is('data-campos')) return rectOf(PHONE.campos);
      if (is('data-campo')) return rectOf(field);
      if (is('data-retrato')) return rectOf(PHONE.retrato);
      if (is('data-selo-total')) return rectOf(PHONE.total);
      if (this.getAttribute('data-card-id') === K.id) return rectOf(options.guard ?? [0, 0, 0, 0]);
      if (is('data-card-id')) return rectOf(PHONE.carta);
      return rectOf(PHONE.palco);
    });
    // A largura do número acompanha a letra: 2,4 vezes ela com dois algarismos, 3 com três.
    const letter = (el: HTMLElement) => Number.parseFloat(el.style.fontSize) || 0;
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return letter(this) * (0.6 * (this.textContent!.length + 1)); });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return letter(this) * 1.25; });
    const { container } = render(
      <div data-palco>
        <FxLayer reduced={options.reduced ?? false}>
          <i data-retrato={(options.me ?? 'p1') === 'p1' ? 'voce' : 'oponente'} />
          <div data-campos><section data-campo="p1"><i data-selo-total="DEF" /><i data-card-id={K.id} /></section><i data-card-id={FRONT.id} /></div>
          <StrikeFlight strike={options.strike === undefined ? STRIKE : options.strike} number={{ ...NUMBER, ...options.number }} me={options.me ?? 'p1'} reduced={options.reduced ?? false} />
        </FxLayer>
      </div>,
    );
    const el = container.querySelector<HTMLElement>('[data-dano-golpe]')!;
    const left = Number.parseFloat(el.style.left);
    const top = Number.parseFloat(el.style.top);
    return { left, right: left + el.offsetWidth, top, bottom: top + el.offsetHeight, size: letter(el) };
  }

  it('o campo cortado pela rolagem: a carta e o número ficam inteiros na parte à vista', () => {
    // O seu campo vai de 340 a 620, e a janela dos campos acaba em 476.
    const box = show([0, 340, 360, 280]);
    expect(contact().y).toBeGreaterThan(340);
    expect(contact().y + 30).toBeLessThan(476);
    expect(box.top).toBeGreaterThanOrEqual(340);
    expect(box.bottom).toBeLessThanOrEqual(476);
  });

  it.each([54, 195])('o −%i cabe entre a carta parada e os totais', (amount) => {
    const box = show([0, 150, 360, 280], { number: { amount } });
    expect(box.left).toBeGreaterThan(contact().x);
    expect(box.right).toBeLessThanOrEqual(PHONE.total[0] - 15);
    expect(box.size).toBeGreaterThan(20);
  });

  it('o campo fora da vista: a carta bate no retrato de quem apanha, com o número embaixo dele, dentro da tela', () => {
    const mine = show([0, 460, 360, 280]);
    expect(contact()).toEqual({ x: 32, y: 64 });
    expect(mine.left).toBe(8);
    expect(mine.top).toBeGreaterThanOrEqual(88);
    vi.restoreAllMocks();
    // O do oponente fica no canto direito: o número encosta na direita do retrato.
    const theirs = show([0, 460, 360, 280], { me: 'p2' });
    expect(theirs.right).toBe(56);
  });

  it('o K à vista leva a batida; escondido pela rolagem, ela vai ao campo', () => {
    const held: Strike = { ...STRIKE, guard: K.id };
    show([0, 150, 360, 280], { strike: held, guard: [8, 400, 40, 56] });
    expect(contact().y).toBe(428);
    flights = [];
    vi.restoreAllMocks();
    show([0, 150, 360, 380], { strike: held, guard: [8, 470, 40, 56] });
    expect(contact().y).toBeLessThan(428);
  });

  it('apagado até o contato e no fim da batida; no golpe final, parado e grande enquanto a cena congela; só transform e opacidade', () => {
    show([0, 150, 360, 280], { number: { frozenMs: 220, durationMs: 1_110 } });
    const { frames, options } = numbers[0]!;
    expect(options).toMatchObject({ delay: 290, duration: 1_110, easing: 'linear', fill: 'both' });
    expect(frames[0]).toMatchObject({ opacity: 0 });
    expect(frames.at(-1)).toMatchObject({ opacity: 0, offset: 1 });
    expect(frames.filter((frame) => frame.transform === frames[0]!.transform && frame.opacity === 1).map((frame) => frame.offset)).toEqual([0.01, 220 / 1_110]);
    expect(frames.every((frame) => Object.keys(frame).every((key) => ['transform', 'opacity', 'offset'].includes(key)))).toBe(true);
  });

  it('com movimento reduzido, só aparece e some', () => {
    show([0, 150, 360, 280], { strike: null, reduced: true });
    expect(numbers[0]!.frames.every((frame) => frame.transform === undefined)).toBe(true);
  });
});
