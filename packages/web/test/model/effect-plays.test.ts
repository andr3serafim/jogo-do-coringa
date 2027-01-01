// As jogadas dos cinco efeitos (spec 2026-12-31-efeitos-rpg): um botão por efeito para cada carta do par, sem repetir, e o que o Silêncio cala.
import { applyAction, EFFECT_RULES, legalActions, type SpecialCard } from '@coringa/engine';
import { describe, expect, it } from 'vitest';
import { effectMarkLine, effectMarkName } from '../../src/model/effect-copy.ts';
import { legalFor, tablePlays } from '../../src/model/plays.ts';
import { skillHelp } from '../../src/model/skill-help.ts';
import { scenarioAt, type SideSpec, type ViewSpec } from '../fixtures.ts';

const RIVAL: SideSpec = { hp: 300, attackRow: [9, 6], defenseRow: [8, 5], hand: ['A', 'K'] };
const CASTS = ['POISON', 'DEATH', 'SILENCE', 'FREEZE:ATK', 'FREEZE:DEF', 'PURIFY'];

function setup(self: SideSpec, spec: ViewSpec = {}) {
  const { state, view } = scenarioAt({ config: { effects: EFFECT_RULES }, opponent: RIVAL, ...spec, self: { hp: 200, attackRow: [7, 4], defenseRow: [6], ...self } });
  const plays = tablePlays(view, legalFor(view));
  const card = (kind: SpecialCard['kind'], n = 0) => view.self.hand.filter((c) => c.kind === kind)[n]!;
  const casts = (kind: SpecialCard['kind'], n = 0) => (plays.byCard.get(card(kind, n).id) ?? []).filter((play) => CASTS.includes(play.key));
  return { state, view, plays, card, casts };
}

/** Envenenado, para a Purificação ter o que tirar. */
const SICK = { poison: 2 };

describe('os efeitos nas jogadas da carta', () => {
  it('cada carta do par abre os efeitos dela, e o Congelamento abre um por fileira', () => {
    const { casts } = setup({ hand: ['A', 'K', 'J', 'Q'], effects: SICK });
    const keys = (kind: SpecialCard['kind']) => casts(kind).map((play) => play.key).sort();
    expect(keys('A')).toEqual(['FREEZE:ATK', 'FREEZE:DEF', 'POISON', 'PURIFY']);
    expect(keys('K')).toEqual(['DEATH', 'PURIFY', 'SILENCE']);
    expect(keys('J')).toEqual(['DEATH', 'POISON']);
    expect(keys('Q')).toEqual(['FREEZE:ATK', 'FREEZE:DEF', 'SILENCE']);
  });

  it('com o par repetido na mão, segue um botão por efeito', () => {
    const { casts } = setup({ hand: ['A', 'A', 'J', 'J', 'Q', 'Q', 'K', 'K'], effects: SICK });
    for (const kind of ['A', 'J', 'Q', 'K'] as const) {
      const keys = casts(kind).map((play) => play.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it('o botão gasta a carta tocada, e não a primeira do tipo', () => {
    const { state, casts, card } = setup({ hand: ['A', 'A', 'J'] });
    const cast = casts('A', 1).find((play) => play.key === 'POISON')!;
    const action = cast.make();
    expect(action).toMatchObject({ type: 'CAST_EFFECT', effect: 'POISON', cardIds: [card('A', 1).id, card('J').id] });
    expect(applyAction(state, 'p1', action).ok).toBe(true);
  });

  it('toda jogada montada pelos botões é aceita pelo motor', () => {
    const { state, view, casts } = setup({ hand: ['A', 'K', 'J', 'Q', 'WILD'], effects: SICK });
    const built = (['A', 'K', 'J', 'Q'] as const).flatMap((kind) => casts(kind)).map((play) => play.make());
    expect(built).toHaveLength(12);
    for (const action of built) expect(applyAction(state, 'p1', action).ok).toBe(true);
    expect(legalActions(view).some((action) => action.type === 'CAST_EFFECT')).toBe(true);
  });

  it('sem os efeitos na regra, nada muda na barra', () => {
    const { casts } = setup({ hand: ['A', 'K', 'J', 'Q'] }, { config: {} });
    expect((['A', 'K', 'J', 'Q'] as const).flatMap((kind) => casts(kind))).toEqual([]);
  });

  it('cada efeito tem a explicação do balão, com as duas cartas', () => {
    const cards = CASTS.map((key) => skillHelp(key)!.cards!.join('+'));
    expect(cards).toEqual(['A+J', 'K+J', 'K+Q', 'A+Q', 'A+Q', 'A+K']);
  });

  it('os números do balão batem com os da regra', () => {
    const { poison, death, silence, freeze } = EFFECT_RULES;
    expect(skillHelp('POISON')!.effect).toContain(`perde ${poison.damage} de vida em cada uma das ${poison.rounds} `);
    expect(skillHelp('DEATH')!.effect).toContain(`Por ${death.rounds} rodadas`);
    expect(skillHelp('SILENCE')!.effect).toContain(`Por ${silence.turns} turnos`);
    for (const key of ['FREEZE:ATK', 'FREEZE:DEF']) expect(skillHelp(key)!.effect).toContain(`Por ${freeze.rounds} rodadas`);
  });
});

describe('em silêncio', () => {
  it('os efeitos ficam barrados com o motivo, a Purificação segue viva e as jogadas de uma carta também', () => {
    const { plays, card, casts } = setup({ hand: ['A', 'K', 'J', 'Q'], effects: { silence: 2 } });
    expect(casts('A').map((play) => play.key)).toEqual(['PURIFY']);
    const blocked = plays.blockedByCard.get(card('J').id)!;
    expect(blocked.filter(({ key }) => CASTS.includes(key)).map(({ key, reason }) => [key, reason])).toEqual([
      ['POISON', 'SILENCED'],
      ['DEATH', 'SILENCED'],
    ]);
    expect(plays.byCard.get(card('J').id)!.map((play) => play.key)).toContain('PLAY_J');
  });
});

describe('o que a marca diz', () => {
  it('o nome leva o número do selo, e a linha diz quem sofre e quanto falta', () => {
    expect(effectMarkName('veneno', 3)).toBe('Veneno 3');
    expect(effectMarkLine('veneno', 3, true, EFFECT_RULES)).toBe('Você perde 50 de vida no começo da rodada de Ataque, sem morrer disso. Faltam 3 rodadas de Ataque.');
    expect(effectMarkLine('morte', 1, false, EFFECT_RULES)).toContain('Cada numérica dele em campo perde 1');
    expect(effectMarkLine('morte', 1, false, EFFECT_RULES)).toContain('Falta 1 rodada de Ataque.');
    expect(effectMarkLine('silencio', 2, true, EFFECT_RULES)).toContain('Faltam 2 turnos seus.');
    for (const kind of ['veneno', 'morte', 'silencio', 'gelo-atk', 'gelo-def'] as const) {
      for (const n of [1, 2, 5]) expect(effectMarkLine(kind, n, true, EFFECT_RULES)).not.toMatch(/ {2}|undefined/);
    }
  });
});
