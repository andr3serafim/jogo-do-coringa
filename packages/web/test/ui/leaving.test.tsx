// As cartas que saem na batida delas, e as que quebram estouram em cacos (sub-projeto 6 §8, fatia 5, E2 e E5). O `animate` falso mora em
// `HTMLElement` (no `Element.prototype` ele faria o Motion trocar de modo).
import type { GameEvent, NumCard, SpecialCard } from '@coringa/engine';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SLOT_AT } from '../../src/model/slot-motion.ts';
import { ROW_EXIT, shardsPerCard, TABLE_MOTION } from '../../src/model/table-motion.ts';
import { noteDropOrigin } from '../../src/ui/anim/drop-origin.ts';
import { advance, cleanup, emit, mount, stage, THEIRS, TURN, TURN_MS } from './anim-harness.tsx';
import type { ViewSpec } from '../fixtures.ts';

interface Call {
  el: HTMLElement;
  frames: Keyframe[];
  options: KeyframeAnimationOptions;
}
let calls: Call[] = [];

beforeEach(() => {
  calls = [];
  HTMLElement.prototype.animate = function (this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
    calls.push({ el: this, frames, options });
    return { cancel() {}, finished: Promise.resolve() } as unknown as Animation;
  } as HTMLElement['animate'];
});
afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  cleanup();
});

const layer = (container: HTMLElement) => container.querySelector('[data-camada-fx]')!;
const copyOf = (container: HTMLElement, id: string) => layer(container).querySelector(`[data-saindo-id="${id}"]`);
const shardCount = (container: HTMLElement) => layer(container).querySelectorAll('[data-caco]').length;
const particles = (container: HTMLElement) => layer(container).querySelectorAll('[data-particula]').length;

const k = (id: string): SpecialCard => ({ id, kind: 'K', suit: 'copas' });
const KS = ['k5', 'k6', 'k7', 'k8'].map(k);
/** A Guarda do Bot com 4 K; depois do golpe, os 4 no cemitério, com uma numérica por cima (nenhum K é o topo). */
const BEFORE: ViewSpec = { ...THEIRS, opponent: { ...THEIRS.opponent, guard: KS } };
const broken = (cards: SpecialCard[]): GameEvent => ({ type: 'GuardBroken', player: 'p2', cards });
const after = (graveyard: ViewSpec['graveyard']): ViewSpec => ({ ...BEFORE, opponent: { ...BEFORE.opponent, guard: KS.filter((card) => !graveyard!.includes(card)) }, graveyard });

describe('a carta que quebra estoura em cacos (E5)', () => {
  it('um K que não é o topo: a cópia fica no lugar desde a chegada até a batida, e 120 ms depois estoura em 10 cacos', () => {
    const m = mount(BEFORE);
    emit(m, after([KS[3]!, 5]), [TURN, broken([KS[3]!])]);
    expect(copyOf(m.container, 'k8')).not.toBeNull();
    advance(TURN_MS + TABLE_MOTION.crackShakeMs - 1);
    expect(copyOf(m.container, 'k8')!.querySelector('[data-rachadura]')).not.toBeNull();
    expect(shardCount(m.container)).toBe(0);
    advance(1);
    expect(shardCount(m.container)).toBe(shardsPerCard(1));
    expect(copyOf(m.container, 'k8')).toBeNull();
  });

  it('4 K juntos: 4 cópias, 40 cacos, e nunca mais de 60 partículas', () => {
    const m = mount(BEFORE);
    emit(m, after([...KS, 5]), [TURN, broken(KS)]);
    expect(layer(m.container).querySelectorAll('[data-saindo]')).toHaveLength(4);
    advance(TURN_MS + TABLE_MOTION.crackShakeMs);
    expect(shardCount(m.container)).toBe(4 * shardsPerCard(4));
    expect(particles(m.container)).toBeLessThanOrEqual(60);
  });

  it('o topo do cemitério que estoura fica escondido até o estouro; o pulo o devolve na hora', () => {
    const m = mount(BEFORE);
    emit(m, after([5, KS[3]!]), [TURN, broken([KS[3]!])]);
    const real = () => m.container.querySelector<HTMLElement>('[data-card-id="k8"]')!;
    expect(real().style.visibility).toBe('hidden');
    advance(TURN_MS + TABLE_MOTION.crackShakeMs);
    expect(real().style.visibility).toBe('');

    emit(m, after([5, KS[2]!]), [TURN, broken([KS[2]!])]);
    expect(m.container.querySelector<HTMLElement>('[data-card-id="k7"]')!.style.visibility).toBe('hidden');
    act(() => stage(m.container).click());
    expect(m.container.querySelector<HTMLElement>('[data-card-id="k7"]')!.style.visibility).toBe('');
    expect(layer(m.container).querySelectorAll('[data-saindo]')).toHaveLength(0);
  });

  it('nenhuma cópia tem o id da carta de verdade', () => {
    const m = mount(BEFORE);
    emit(m, after([...KS, 5]), [TURN, broken(KS)]);
    expect(layer(m.container).querySelectorAll('[data-card-id]')).toHaveLength(0);
  });

  it('a cópia de uma carta que é botão (a da sua mão) não recebe foco: o Tab nunca cai numa carta escondida do leitor de tela', () => {
    const trap: SpecialCard = { id: 'a-usada', kind: 'A', suit: 'paus' };
    const j: SpecialCard = { id: 'j-alvo', kind: 'J', suit: 'copas' };
    const mine: ViewSpec = { ...THEIRS, phase: 'MAIN', self: { ...THEIRS.self, hand: ['K', trap] }, opponent: { ...THEIRS.opponent, attackBuffs: [j] } };
    const m = mount(mine);
    emit(m, { ...mine, self: { ...mine.self, hand: ['K'] }, opponent: { ...mine.opponent, attackBuffs: [] }, graveyard: [3, trap, j, 5] }, [
      TURN,
      { type: 'TrapUsed', player: 'p1', card: trap, target: j, targetOwner: 'p2' },
    ]);
    const copy = copyOf(m.container, 'a-usada')!;
    expect(copy.tagName).toBe('BUTTON');
    expect(copy).toHaveAttribute('inert');
  });
});

describe('a carta que sai sem quebrar voa ao cemitério na batida dela (E2)', () => {
  // As cartas que saem da fileira fazem a curva (o describe de baixo); as outras que vão ao cemitério sem quebrar (o J gasto) seguem em linha
  // reta, encolhendo e apagando.
  const jx: SpecialCard = { id: 'j-gasto', kind: 'J', suit: 'copas' };
  const WITH_J: ViewSpec = { ...BEFORE, opponent: { ...BEFORE.opponent, attackBuffs: [jx] } };
  /** O J sai dos Bônus de ataque do Bot e vai ao cemitério sem ser o topo. */
  function spend(m: ReturnType<typeof mount>): void {
    emit(m, { ...WITH_J, opponent: { ...WITH_J.opponent, attackBuffs: [] }, graveyard: [jx, 5] }, [TURN, { type: 'BuffRemoved', player: 'p2', cards: [jx] }]);
  }
  it('o J gasto: a cópia fica até a batida e então voa e apaga, sem cacos', () => {
    const m = mount(WITH_J);
    spend(m);
    const copy = copyOf(m.container, 'j-gasto')!;
    expect(copy).not.toBeNull();
    const flight = calls.find((call) => call.el === copy && call.frames.some((frame) => frame.opacity === 0));
    expect(flight!.options).toMatchObject({ delay: TURN_MS, duration: TABLE_MOTION.exitMs });
    advance(TURN_MS + TABLE_MOTION.exitMs);
    expect(copyOf(m.container, 'j-gasto')).toBeNull();
    expect(shardCount(m.container)).toBe(0);
  });

  // Bloco D dos pontos do playtest, ponto 14: a carta que chega ao cemitério levanta poeira no pé da lápide.
  const dust = (container: HTMLElement) => layer(container).querySelectorAll('[data-poeira]');


  it('a poeira da lápide: uma só para a batida, cinco grãos, com o atraso da chegada do voo, e sai da página ao fim', () => {
    const m = mount(WITH_J);
    spend(m);
    expect(dust(m.container)).toHaveLength(1);
    const puff = dust(m.container)[0] as HTMLElement;
    expect(puff).toHaveAttribute('aria-hidden', 'true');
    expect(puff.className).toContain('lapide-poeira');
    expect(puff.children).toHaveLength(5);
    expect(puff.style.getPropertyValue('--poeira-atraso')).toBe(`${TURN_MS + TABLE_MOTION.exitMs}ms`);
    advance(TURN_MS + TABLE_MOTION.exitMs + 479);
    expect(dust(m.container)).toHaveLength(1);
    advance(1);
    expect(dust(m.container)).toHaveLength(0);
  });

  it('com movimento reduzido, nenhuma poeira', () => {
    const m = mount(WITH_J, { prefs: { reduceMotion: true } });
    spend(m);
    expect(dust(m.container)).toHaveLength(0);
  });

  it('as cartas que estouram em cacos não levantam poeira; no pulo, a poeira sai com as cópias', () => {
    const m = mount(WITH_J);
    const cracked = after([KS[3]!, 5]);
    emit(m, { ...cracked, opponent: { ...cracked.opponent, attackBuffs: [jx] } }, [TURN, broken([KS[3]!])]);
    expect(dust(m.container)).toHaveLength(0);
    spend(m);
    expect(dust(m.container)).toHaveLength(1);
    act(() => stage(m.container).click());
    expect(dust(m.container)).toHaveLength(0);
  });
});

describe('quando não há cópia', () => {
  it('as cenas desenham as delas: a Devastação não deixa cópia', () => {
    const fallen = [6, 9, 3, 10].map((value, i) => ({ id: `x-p2-ATK-${i}`, kind: 'NUM', value, suit: 'copas' }) as NumCard);
    const m = mount(BEFORE);
    emit(m, { ...BEFORE, opponent: { ...BEFORE.opponent, attackRow: [] } }, [{ type: 'RowDevastated', player: 'p2', row: 'ATK', cards: fallen, reflected: false }]);
    expect(layer(m.container).querySelectorAll('[data-saindo]')).toHaveLength(0);
  });

  it('no catchUp, nenhuma cópia', () => {
    const m = mount(BEFORE);
    emit(m, after([...KS, 5]), [TURN, broken(KS)], { catchUp: true });
    expect(layer(m.container).querySelectorAll('[data-saindo]')).toHaveLength(0);
  });

  it('um state novo no meio tira as cópias da linha velha', () => {
    const m = mount(BEFORE);
    emit(m, after([...KS, 5]), [TURN, broken(KS)]);
    advance(100);
    emit(m, after([...KS, 5]), []);
    expect(layer(m.container).querySelectorAll('[data-saindo]')).toHaveLength(0);
  });

  it('as batidas que redesenham o palco não criam cópias novas', () => {
    const m = mount(BEFORE);
    emit(m, after([KS[3]!, 5]), [TURN, broken([KS[3]!])]);
    advance(300);
    expect(layer(m.container).querySelectorAll('[data-saindo]')).toHaveLength(1);
  });

  it('com movimento reduzido: a cópia fica até a batida e esmaece, sem tremor nem cacos', () => {
    const m = mount(BEFORE, { prefs: { reduceMotion: true } });
    emit(m, after([KS[3]!, 5]), [TURN, broken([KS[3]!])]);
    expect(copyOf(m.container, 'k8')).not.toBeNull();
    expect(calls.some((call) => call.frames.some((frame) => 'rotate' in frame))).toBe(false);
    advance(TURN_MS + 200);
    expect(copyOf(m.container, 'k8')).toBeNull();
    expect(shardCount(m.container)).toBe(0);
  });
});

describe('a carta da Defesa que cura (bloco A do playtest, ponto 9)', () => {
  // A minha Defesa perde a carta da frente (o 3) com 2 K na Guarda: ela vai ao cemitério e me cura.
  const HEALER: ViewSpec = { ...THEIRS, self: { ...THEIRS.self, guard: ['K', 'K'], defenseRow: [3, 6, 9, 5] } };
  const front: NumCard = { id: 'x-p1-DEF-0', kind: 'NUM', value: 3, suit: 'copas' };
  const AFTER_HEAL: ViewSpec = { ...HEALER, self: { ...HEALER.self, defenseRow: [6, 9, 5] }, graveyard: [5, 8, 3] };
  const removed: GameEvent = { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [front] };
  const healed: GameEvent = { type: 'Healed', player: 'p1', amount: 6, source: 'DEFENSE', card: front };
  const essence = (container: HTMLElement) => layer(container).querySelector('[data-essencia]');

  it('a carta que cai e cura não solta mais a essência até o retrato: a gota é da camada da cura (heal.test.tsx; decisoes.md 2026-11-23 (9))', () => {
    const m = mount(HEALER, { training: 'medio' });
    emit(m, AFTER_HEAL, [removed, healed]);
    advance(300);
    expect(essence(m.container)).toBeNull();
  });

  it('os K da Guarda de quem curou acendem na batida da cura', () => {
    const m = mount(HEALER, { training: 'medio' });
    emit(m, AFTER_HEAL, [removed, healed]);
    const guard = () => [...m.container.querySelectorAll('[data-campo="p1"] [data-card-id^="x-p1-K"]')];
    expect(guard().every((card) => card.getAttribute('data-fx') !== 'cause')).toBe(true);
    advance(ROW_EXIT.beatMs);
    expect(guard().length).toBe(2);
    expect(guard().every((card) => card.getAttribute('data-fx') === 'cause')).toBe(true);
  });
});

describe('a carta que sai da fileira voa em curva ao cemitério (2026-12-11, "Saída 1 + 3")', () => {
  const spent: NumCard = { id: 'x-p2-ATK-0', kind: 'NUM', value: 6, suit: 'copas' };
  const guarded: NumCard = { id: 'x-p1-DEF-0', kind: 'NUM', value: 4, suit: 'copas' };
  const ONE: ViewSpec = { ...THEIRS, opponent: { ...THEIRS.opponent, attackRow: [6] }, graveyard: [5] };
  /** A carta gasta vira o topo do cemitério: a de verdade chega lá na hora, escondida, e quem voa é a cópia. */
  const AFTER_ONE: ViewSpec = { ...ONE, opponent: { ...ONE.opponent, attackRow: [] }, graveyard: [5, spent] };
  const removed: GameEvent = { type: 'CardsRemovedFromRow', player: 'p2', row: 'ATK', cards: [spent] };
  const lands = TURN_MS + ROW_EXIT.liftAtMs + ROW_EXIT.flightMs;
  const real = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-card-id="x-p2-ATK-0"]')!;
  const flightOf = (copy: Element | null) => calls.find((call) => call.el === copy && call.frames.length === 25);
  const bats = (container: HTMLElement) => layer(container).querySelectorAll('[data-morcego]');

  it('a carta da frente gasta, mesmo sendo o topo do cemitério, voa a cópia em curva', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    const flight = flightOf(copyOf(m.container, 'x-p2-ATK-0'));
    expect(flight!.options).toMatchObject({ delay: TURN_MS + ROW_EXIT.liftAtMs, duration: ROW_EXIT.flightMs, easing: 'linear' });
    expect(real(m.container).style.visibility).toBe('hidden');
  });

  it('a carta de verdade aparece só depois do pouso e do assentar', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    advance(lands + ROW_EXIT.settleMs - 1);
    expect(real(m.container).style.visibility).toBe('hidden');
    advance(1);
    expect(real(m.container).style.visibility).toBe('');
    expect(copyOf(m.container, 'x-p2-ATK-0')).toBeNull();
  });

  it('a carta de verdade segue escondida quando o Motion devolve a visibilidade dela (o layoutId do topo do cemitério)', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    real(m.container).style.visibility = '';
    expect(real(m.container).hasAttribute('data-saindo-escondida')).toBe(true);
    advance(lands + ROW_EXIT.settleMs);
    expect(real(m.container).hasAttribute('data-saindo-escondida')).toBe(false);
  });

  it('um state novo no meio do voo: a cópia do topo de antes (ainda escondido) nasce à vista', () => {
    const TWO: ViewSpec = { ...ONE, self: { ...ONE.self, defenseRow: [4] } };
    const m = mount(TWO);
    emit(m, { ...TWO, opponent: { ...TWO.opponent, attackRow: [] }, graveyard: [5, spent] }, [TURN, removed]);
    advance(500);
    emit(m, { ...TWO, opponent: { ...TWO.opponent, attackRow: [] }, self: { ...TWO.self, defenseRow: [] }, graveyard: [5, spent, guarded] }, [
      TURN,
      { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [guarded] },
    ]);
    const before = layer(m.container).querySelector('[data-cemiterio-antes]')!;
    expect(before).not.toBeNull();
    expect(before.hasAttribute('data-saindo-escondida')).toBe(false);
    expect(before.querySelector('[data-saindo-escondida]')).toBeNull();
  });

  it('no pouso, a cópia assenta achatando um pouco', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    const settle = calls.find((call) => call.el === copyOf(m.container, 'x-p2-ATK-0') && call.frames.length === 2);
    expect(settle!.options).toMatchObject({ delay: lands, duration: ROW_EXIT.settleMs });
    expect(String(settle!.frames[0]!.transform)).toMatch(/scale\([\d.]+, [\d.]+\)/);
  });

  it('no pouso nascem 5 morcegos e a poeira de 2 grãos, e saem da página depois', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    expect(bats(m.container)).toHaveLength(ROW_EXIT.bats);
    const delays = [...bats(m.container)].map((bat) => (bat as HTMLElement).style.getPropertyValue('--morcego-atraso'));
    expect(delays).toEqual([0, 1, 2, 3, 4].map((i) => `${lands + 32 * i}ms`));
    const puff = layer(m.container).querySelector<HTMLElement>('[data-poeira]')!;
    expect(puff.style.getPropertyValue('--poeira-atraso')).toBe(`${lands}ms`);
    expect(puff.children).toHaveLength(2);
    advance(lands + 32 * 4 + ROW_EXIT.batMs);
    expect(bats(m.container)).toHaveLength(0);
    expect(layer(m.container).querySelector('[data-poeira]')).toBeNull();
  });

  it('no pouso, o número do cemitério dá o pulo', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    const count = m.container.querySelector('[data-cemiterio] [data-numero]');
    expect(calls.find((call) => call.el === count)!.options).toMatchObject({ delay: lands });
  });

  it('o topo de antes fica na lápide até o primeiro pouso', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    expect(layer(m.container).querySelectorAll('[data-cemiterio-antes]')).toHaveLength(1);
    advance(lands);
    expect(layer(m.container).querySelectorAll('[data-cemiterio-antes]')).toHaveLength(0);
  });

  it('com movimento reduzido: sem curva, sem morcegos, e a carta de verdade aparece quando a cópia esmaece', () => {
    const m = mount(ONE, { prefs: { reduceMotion: true } });
    emit(m, AFTER_ONE, [TURN, removed]);
    expect(calls.some((call) => call.frames.length === 25)).toBe(false);
    expect(bats(m.container)).toHaveLength(0);
    advance(TURN_MS + 200);
    expect(real(m.container).style.visibility).toBe('');
  });

  it('o pulo no meio do voo tira a cópia e os morcegos e devolve a carta', () => {
    const m = mount(ONE);
    emit(m, AFTER_ONE, [TURN, removed]);
    advance(700);
    act(() => stage(m.container).click());
    expect(copyOf(m.container, 'x-p2-ATK-0')).toBeNull();
    expect(bats(m.container)).toHaveLength(0);
    expect(real(m.container).style.visibility).toBe('');
  });

  it('uma Guarda de 4 K quebrada e as duas saídas do golpe na mesma corrida: nunca mais de 60 partículas', () => {
    const BOTH: ViewSpec = { ...BEFORE, self: { ...BEFORE.self, defenseRow: [4] }, opponent: { ...BEFORE.opponent, attackRow: [6] } };
    const m = mount(BOTH);
    emit(m, { ...BOTH, self: { ...BOTH.self, defenseRow: [] }, opponent: { ...BOTH.opponent, attackRow: [], guard: [] }, graveyard: [...KS, spent, guarded] }, [
      TURN,
      broken(KS),
      removed,
      { type: 'CardsRemovedFromRow', player: 'p1', row: 'DEF', cards: [guarded] },
    ]);
    advance(TURN_MS + TABLE_MOTION.crackShakeMs);
    const alive = () => particles(m.container) + layer(m.container).querySelectorAll('[data-poeira] > span').length + bats(m.container).length;
    expect(alive()).toBeLessThanOrEqual(60);
  });

  it('com decisão pendente, o voo é inteiro: a saída fica fora do teto (o servidor e o bot esperam o pouso)', () => {
    const MINE_ONE: ViewSpec = { ...ONE, phase: 'MAIN' };
    const m = mount(MINE_ONE);
    emit(m, { ...AFTER_ONE, phase: 'MAIN' }, [TURN, removed]);
    expect(flightOf(copyOf(m.container, 'x-p2-ATK-0'))!.options.duration).toBe(ROW_EXIT.flightMs);
  });
});

describe('a sua especial vai à mesa no voo do cemitério (2026-12-12)', () => {
  const j: SpecialCard = { id: 'j-novo', kind: 'J', suit: 'ouros' };
  const ks: SpecialCard[] = [k('k-novo-1'), k('k-novo-2')];
  const HAND: ViewSpec = { ...THEIRS, phase: 'MAIN', self: { ...THEIRS.self, hand: [j, ...ks, 'A'], attackBuffs: [], guard: [] } };
  const PLAYED_J: ViewSpec = { ...HAND, self: { ...HAND.self, hand: [...ks, 'A'], attackBuffs: [j] } };
  const buffed: GameEvent = { type: 'BuffPlayed', player: 'p1', card: j, as: 'J' };
  const settled = ROW_EXIT.liftAtMs + ROW_EXIT.flightMs + ROW_EXIT.settleMs;
  const arriving = (container: HTMLElement, id: string) => layer(container).querySelector(`[data-chegando-id="${id}"]`);
  const real = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`[data-card-id="${id}"]`)!;
  const flightOf = (copy: Element | null) => calls.find((call) => call.el === copy && call.frames.length === 25);

  it('a cópia sai da mão e faz a curva do cemitério até a vaga; a de verdade espera escondida', () => {
    const m = mount(HAND);
    emit(m, PLAYED_J, [buffed]);
    const copy = arriving(m.container, 'j-novo');
    expect(copy).not.toBeNull();
    expect(copy).not.toHaveAttribute('data-saindo');
    expect(copy).not.toHaveAttribute('data-card-id');
    expect(flightOf(copy)!.options).toMatchObject({ delay: ROW_EXIT.liftAtMs, duration: ROW_EXIT.flightMs, easing: 'linear' });
    expect(real(m.container, 'j-novo').style.visibility).toBe('hidden');
    expect(real(m.container, 'j-novo')).toHaveAttribute('data-chegando-escondida');
  });

  it('no fim do assentar a de verdade aparece com a poeira da mesa, sem morcegos', () => {
    const m = mount(HAND);
    emit(m, PLAYED_J, [buffed]);
    const settle = calls.find((call) => call.el === arriving(m.container, 'j-novo') && call.frames.length === 2);
    expect(settle!.options).toMatchObject({ delay: ROW_EXIT.liftAtMs + ROW_EXIT.flightMs, duration: ROW_EXIT.settleMs });
    advance(settled - 1);
    expect(real(m.container, 'j-novo').style.visibility).toBe('hidden');
    expect(particles(m.container)).toBe(0);
    advance(1);
    expect(real(m.container, 'j-novo').style.visibility).toBe('');
    expect(real(m.container, 'j-novo')).not.toHaveAttribute('data-chegando-escondida');
    expect(arriving(m.container, 'j-novo')).toBeNull();
    expect(particles(m.container)).toBe(TABLE_MOTION.dust);
    expect(layer(m.container).querySelectorAll('[data-morcego]')).toHaveLength(0);
  });

  it('a carta não recua nem dá o achatamento do Card: quem voa e assenta é a cópia', () => {
    const m = mount(HAND);
    emit(m, PLAYED_J, [buffed]);
    const own = calls.filter((call) => call.el === real(m.container, 'j-novo'));
    expect(own).toHaveLength(0);
  });

  it('vários K juntos voam juntos, cada um até a sua vaga, e a poeira se divide', () => {
    const m = mount(HAND);
    emit(m, { ...HAND, self: { ...HAND.self, hand: [j, 'A'], guard: ks } }, [{ type: 'GuardPlayed', player: 'p1', cards: ks }]);
    for (const card of ks) expect(flightOf(arriving(m.container, card.id))!.options.delay).toBe(ROW_EXIT.liftAtMs);
    advance(settled);
    expect(particles(m.container)).toBe(2 * Math.min(TABLE_MOTION.dust, Math.floor(TABLE_MOTION.dustBudget / 2)));
  });

  it('o pulo tira a cópia e devolve a carta na hora', () => {
    const m = mount(HAND);
    emit(m, PLAYED_J, [buffed]);
    advance(300);
    act(() => stage(m.container).click());
    expect(arriving(m.container, 'j-novo')).toBeNull();
    expect(real(m.container, 'j-novo').style.visibility).toBe('');
  });

  it('com movimento reduzido e no catchUp, nenhuma cópia nem carta escondida', () => {
    const reduced = mount(HAND, { prefs: { reduceMotion: true } });
    emit(reduced, PLAYED_J, [buffed]);
    expect(arriving(reduced.container, 'j-novo')).toBeNull();
    expect(real(reduced.container, 'j-novo').style.visibility).toBe('');
    cleanup();
    const caught = mount(HAND);
    emit(caught, PLAYED_J, [buffed], { catchUp: true });
    expect(arriving(caught.container, 'j-novo')).toBeNull();
  });

  it('solta por arrasto, a cópia parte de onde o fantasma ficou, e não da vaga da mão', () => {
    const m = mount(HAND);
    const layerBox = layer(m.container).getBoundingClientRect();
    noteDropOrigin('j-novo', DOMRect.fromRect({ x: layerBox.left + 300, y: layerBox.top + 120, width: 50, height: 70 }));
    emit(m, PLAYED_J, [buffed]);
    const copy = arriving(m.container, 'j-novo') as HTMLElement;
    expect(copy.style.left).toBe('300px');
    expect(copy.style.top).toBe('120px');
    expect(copy.style.width).toBe('50px');
  });

  it('a anotação do arrasto de outra carta, ou velha, não vale', () => {
    noteDropOrigin('outra', DOMRect.fromRect({ x: 300, y: 120, width: 50, height: 70 }));
    const m = mount(HAND);
    emit(m, PLAYED_J, [buffed]);
    expect((arriving(m.container, 'j-novo') as HTMLElement).style.left).not.toBe('300px');
  });

  it('a especial do oponente segue no momento, sem a curva', () => {
    const THEIR: ViewSpec = { ...THEIRS, opponent: { ...THEIRS.opponent, attackBuffs: [] } };
    const m = mount(THEIR);
    emit(m, { ...THEIR, opponent: { ...THEIR.opponent, attackBuffs: [j] } }, [TURN, { type: 'BuffPlayed', player: 'p2', card: j, as: 'J' }]);
    expect(arriving(m.container, 'j-novo')).toBeNull();
  });
});

describe('a carta que sai depois de um Slot da Sorte', () => {
  const nine: NumCard = { id: 'nove-do-slot', kind: 'NUM', value: 9, suit: 'copas' };
  const drawn: GameEvent = { type: 'LuckSlotDrawn', player: 'p1', row: 'ATK', value: 7, card: nine, pool: [nine.id] };
  const girar = () => screen.queryByRole('button', { name: /^Girar o Slot da Sorte/ });
  const shakes = () => calls.filter(({ el, frames }) => el.hasAttribute('data-saindo') && frames.some((frame) => frame.rotate !== undefined));

  it('a cópia fica parada no lugar até o segmento dela abrir, e se arma dali', () => {
    const m = mount(BEFORE);
    emit(m, after([KS[3]!, 5]), [drawn, broken([KS[3]!])]);
    // Estacionada: a cópia já cobre a carta, sem tremor, sem timer.
    expect(copyOf(m.container, 'k8')).not.toBeNull();
    expect(shakes()).toHaveLength(0);
    for (let ms = 0; girar() === null && ms < 20_000; ms += 10) advance(10);
    act(() => {
      fireEvent.click(girar()!);
    });
    // Até o fim do giro, nada: o estouro não acontece no instante absoluto dele.
    advance(SLOT_AT.end - 1);
    expect(copyOf(m.container, 'k8')).not.toBeNull();
    expect(shakes()).toHaveLength(0);
    expect(shardCount(m.container)).toBe(0);
    advance(1);
    // O segmento abriu: a cópia (nova) treme a partir de agora e estoura depois do tremor.
    expect(shakes()).toHaveLength(1);
    expect(shakes()[0]!.options.delay).toBe(0);
    expect(layer(m.container).querySelectorAll('[data-saindo-id="k8"]')).toHaveLength(1);
    advance(TABLE_MOTION.crackShakeMs - 1);
    expect(shardCount(m.container)).toBe(0);
    advance(1);
    expect(shardCount(m.container)).toBe(shardsPerCard(1));
    expect(copyOf(m.container, 'k8')).toBeNull();
  });
});
