// Os efeitos na linha do tempo (spec 2026-12-31-efeitos-rpg): cada evento com a sua batida, a marca que chega, desconta e sai na hora dela, e a mesma
// mesa no fim, com ou sem as animações.
import { EFFECT_RULES, type GameEvent, type NumCard, type PlayerEffects, type SpecialCard } from '@coringa/engine';
import { EFFECT_MOMENT_MS, HEAL_MS, ICE_BREAK_MS, PACE_MS } from '@coringa/protocol';
import type { Names } from '@coringa/sim/text';
import { describe, expect, it } from 'vitest';
import { castPlate, castRibbon, poisonCaption } from '../../src/model/effect-copy.ts';
import { deathShown, effectsShown } from '../../src/model/effects-shown.ts';
import { effectsOf, lifeChange } from '../../src/model/effects.ts';
import { cueOf } from '../../src/model/sound.ts';
import { landingsOf, leavingOf } from '../../src/model/table-motion.ts';
import { buildTimeline, type TimelineOptions } from '../../src/model/timeline.ts';
import { viewAt } from '../fixtures.ts';

const face = (id: string, kind: 'J' | 'Q' | 'K' | 'A'): SpecialCard => ({ id, kind, suit: 'ouros' });
const PAIR = [face('a', 'A'), face('j', 'J')];
type Cast = Extract<GameEvent, { type: 'EffectCast' }>;
const cast = (effect: Cast['effect'], player: 'p1' | 'p2', row?: 'ATK' | 'DEF'): Cast => ({
  type: 'EffectCast',
  player,
  target: effect === 'FREEZE' || effect === 'PURIFY' ? player : player === 'p1' ? 'p2' : 'p1',
  effect,
  cards: PAIR,
  ...(row ? { row } : {}),
});
const poison = (left: number, damage = 50): GameEvent => ({ type: 'PoisonTicked', player: 'p1', damage, left });
const gone: NumCard = { id: 'n1', kind: 'NUM', value: 0 as NumCard['value'], printed: 3, suit: 'paus' };
const LIVE: TimelineOptions = { mode: 'live', reducedMotion: false, decisionPending: true, viewer: 'p1' };
const names: Names = { me: 'p1', of: (id) => (id === 'p1' ? 'você' : 'Bot'), de: (id) => (id === 'p1' ? 'de você' : 'do Bot') };

const at = (events: GameEvent[], index: number, before?: PlayerEffects, options = LIVE) => effectsShown(buildTimeline(events, options), index, 'p1', before, EFFECT_RULES);

describe('as batidas dos efeitos', () => {
  it('o efeito do oponente é o momento grande, sempre com o tempo dele; o seu é a faixa', () => {
    const [first, second] = buildTimeline([cast('POISON', 'p2'), cast('DEATH', 'p2')], LIVE);
    for (const beat of [first!, second!]) expect(beat).toMatchObject({ kind: 'moment', durationMs: EFFECT_MOMENT_MS, cards: ['a', 'j'] });
    expect(buildTimeline([cast('POISON', 'p1')], LIVE)[0]).toMatchObject({ kind: 'banner', cards: ['a', 'j'] });
  });

  it('a gota do Veneno usa a batida da cura; com os dois envenenados, uma depois da outra', () => {
    const beats = buildTimeline([poison(2), { type: 'PoisonTicked', player: 'p2', damage: 50, left: 1 }], LIVE);
    expect(beats.map((b) => [b.kind, b.startMs, b.durationMs])).toEqual([['heal', 0, HEAL_MS], ['heal', HEAL_MS, HEAL_MS]]);
    expect(effectsOf(beats[0]!, viewAt()).heal).toEqual({ target: 'p1', gross: -50, net: -50, caption: 'Veneno: faltam 2', origin: { kind: 'mark', player: 'p1' }, poison: true });
    expect(lifeChange(poison(2, 20))).toEqual({ player: 'p1', delta: -20 });
  });

  it('a Morte é uma batida só, com as mortas indo ao cemitério; o gelo quebra, e os outros fins passam quietos', () => {
    const beats = buildTimeline(
      [
        { type: 'DeathTicked', player: 'p1', cards: ['n1', 'n2'], dead: [gone], left: 3 },
        { type: 'EffectEnded', player: 'p1', effect: 'FREEZE', reason: 'TIME', row: 'ATK', dead: [gone] },
        { type: 'EffectEnded', player: 'p1', effect: 'SILENCE', reason: 'TIME' },
      ],
      LIVE,
    );
    expect(beats.map((b) => [b.kind, b.durationMs])).toEqual([['move', PACE_MS.DeathTicked], ['move', ICE_BREAK_MS], ['quiet', 0]]);
    // As vizinhas esperam a que se desfaz sair; sem morta, nada segura a fileira.
    expect(beats[0]!.cards).toEqual(['n1', 'n2']);
    expect(buildTimeline([{ type: 'DeathTicked', player: 'p1', cards: ['n2'], dead: [], left: 3 }], LIVE)[0]!.cards).toEqual([]);
    // A que chega a 0 se desfaz em cacos, no lugar dela.
    expect(leavingOf([beats[0]!]).get('n1')).toMatchObject({ shatter: true });
  });

  it('o par do oponente aparece no cemitério depois que a cópia dele chega lá', () => {
    const beats = buildTimeline([cast('SILENCE', 'p2')], LIVE);
    const landings = landingsOf(beats, 'p1', false);
    for (const card of PAIR) expect(landings.get(card.id)!.atMs).toBeGreaterThan(EFFECT_MOMENT_MS);
  });

  it('cada efeito tem o som dele', () => {
    const cue = (event: GameEvent) => cueOf(buildTimeline([event], LIVE)[0]!, 'p1');
    expect((['POISON', 'DEATH', 'SILENCE', 'PURIFY'] as const).map((effect) => cue(cast(effect, 'p1')))).toEqual(['veneno', 'morte', 'silencio', 'pureza']);
    expect(cue(cast('FREEZE', 'p1', 'ATK'))).toBe('gelo');
    expect(cue(cast('POISON', 'p2'))).toBe('momento');
    expect(cue(poison(1))).toBe('veneno-gota');
    expect(cue({ type: 'EffectEnded', player: 'p1', effect: 'FREEZE', reason: 'TIME', row: 'DEF' })).toBe('gelo-quebra');
    expect(cue({ type: 'EffectEnded', player: 'p1', effect: 'POISON', reason: 'TIME' })).toBeNull();
  });
});

describe('as marcas em cada batida', () => {
  it('o lançamento do oponente guarda o lugar da marca, que chega na batida seguinte', () => {
    const events = [cast('POISON', 'p2'), cast('DEATH', 'p2')];
    expect(at(events, 0)).toMatchObject({ effects: { poison: 3 }, arriving: new Set(['veneno']), fresh: new Set() });
    expect(at(events, 1)).toMatchObject({ effects: { poison: 3, death: 5 }, arriving: new Set(['morte']), fresh: new Set(['veneno']) });
  });

  it('o seu gelo entra na hora, e o que só renova não estala de novo', () => {
    expect(at([cast('FREEZE', 'p1', 'DEF')], 0)).toMatchObject({ effects: { freeze: { DEF: 3 } }, fresh: new Set(['gelo-def']) });
    expect(at([cast('POISON', 'p2')], 0, { poison: 1 })).toMatchObject({ effects: { poison: 3 }, arriving: new Set(), fresh: new Set() });
  });

  it('o número desconta na batida que age, e a marca só some depois da última gota', () => {
    const events = [poison(1), poison(0), { type: 'EffectEnded', player: 'p1', effect: 'POISON', reason: 'TIME' } satisfies GameEvent];
    expect(at(events, 0, { poison: 2 }).effects).toEqual({ poison: 1 });
    expect(at(events, 1, { poison: 2 }).effects).toEqual({ poison: 1 });
    expect(at(events, 2, { poison: 2 }).effects).toBeUndefined();
  });

  it('a Purificação apaga as três com o brilho e deixa o gelo', () => {
    const ended = (effect: 'POISON' | 'DEATH' | 'SILENCE'): GameEvent => ({ type: 'EffectEnded', player: 'p1', effect, reason: 'PURIFIED' });
    const events = [cast('PURIFY', 'p1'), ended('POISON'), ended('DEATH'), ended('SILENCE')];
    const before: PlayerEffects = { poison: 2, death: 4, silence: 1, freeze: { ATK: 2 } };
    expect(at(events, 0, before)).toMatchObject({ effects: before, leaving: new Set(['veneno', 'morte', 'silencio']) });
    expect(at(events, 3, before)).toMatchObject({ effects: { freeze: { ATK: 2 } }, leaving: new Set() });
  });

  it('o gelo que acaba quebra na batida dele e some na seguinte; o da outra fileira fica', () => {
    const events: GameEvent[] = [{ type: 'EffectEnded', player: 'p1', effect: 'FREEZE', reason: 'TIME', row: 'ATK' }, poison(1)];
    const before: PlayerEffects = { freeze: { ATK: 1, DEF: 2 }, poison: 2 };
    expect(at(events, 0, before)).toMatchObject({ effects: before, breaking: new Set(['ATK']) });
    expect(at(events, 1, before)).toMatchObject({ effects: { freeze: { DEF: 2 }, poison: 1 }, breaking: new Set() });
  });

  it('o número da carta só cai na batida da Morte', () => {
    const beats = buildTimeline([poison(1), { type: 'DeathTicked', player: 'p1', cards: ['n2'], dead: [], left: 2 }], LIVE);
    expect(deathShown(beats, 0, 'n2')).toEqual({ ahead: 1, now: false });
    expect(deathShown(beats, 1, 'n2')).toEqual({ ahead: 0, now: true });
    expect(deathShown(beats, 1, 'n3')).toEqual({ ahead: 0, now: false });
  });
});

describe('o que a faixa e a placa dizem', () => {
  it('quem lançou, em quem, e o que faz, com os números', () => {
    expect(castPlate(cast('POISON', 'p2'), names, EFFECT_RULES)).toEqual({ title: 'Bot lançou Veneno em você', consequence: 'você perde 50 de vida por rodada, por 3 rodadas' });
    expect(castPlate(cast('FREEZE', 'p2', 'DEF'), names, EFFECT_RULES).title).toBe('Bot congelou a Defesa dele');
    expect(castPlate(cast('PURIFY', 'p2'), names, EFFECT_RULES).title).toBe('Bot se purificou');
    expect(castRibbon(cast('DEATH', 'p1'), names)).toEqual({ title: 'Você lançou Morte', reason: 'cada numérica dele perde 1 por rodada, por 5 rodadas' });
    expect(castRibbon(cast('FREEZE', 'p1', 'ATK'), names).title).toBe('Você congelou o seu Ataque');
    expect([0, 1, 2].map(poisonCaption)).toEqual(['Veneno: acabou', 'Veneno: falta 1', 'Veneno: faltam 2']);
  });
});
