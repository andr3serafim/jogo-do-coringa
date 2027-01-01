// Os efeitos ativos como a mesa os mostra em cada batida (spec 2026-12-31-efeitos-rpg): a `view` já é a de depois do passo, então a conta parte da de
// antes e aplica os eventos até a batida de agora. A marca chega na batida que a lança, desconta na que age e sai na que a tira.
import type { PlayerEffects, PlayerId, RowName, RulesConfig } from '@coringa/engine';
import type { EffectMark } from './effect-copy.ts';
import type { Beat } from './timeline.ts';

export interface EffectsShown {
  effects: PlayerEffects | undefined;
  /** O lançamento do oponente ainda está no ar: a marca já guarda o lugar, invisível, para o par voar até ela. */
  arriving: ReadonlySet<EffectMark>;
  /** Lançadas nesta linha do tempo: entram com o estalo. */
  fresh: ReadonlySet<EffectMark>;
  /** A Purificação de agora as tira: saem com o brilho. */
  leaving: ReadonlySet<EffectMark>;
  /** A fileira cujo gelo quebra nesta batida. */
  breaking: ReadonlySet<RowName>;
}

const NONE: ReadonlySet<never> = new Set();
/** A mesa parada: os efeitos da `view`, sem nada chegando nem saindo. */
export const stillEffects = (effects: PlayerEffects | undefined): EffectsShown => ({ effects, arriving: NONE, fresh: NONE, leaving: NONE, breaking: NONE });

const MARK = { POISON: 'veneno', DEATH: 'morte', SILENCE: 'silencio' } as const;
const FIELD = { POISON: 'poison', DEATH: 'death', SILENCE: 'silence' } as const;
const iceMark = (row: RowName): EffectMark => (row === 'ATK' ? 'gelo-atk' : 'gelo-def');

/** O que a mesa mostra dos efeitos de `player` na batida `index`; `before` é o que ele tinha antes do passo. */
export function effectsShown(beats: readonly Beat[], index: number, player: PlayerId, before: PlayerEffects | undefined, rules: NonNullable<RulesConfig['effects']>): EffectsShown {
  const now: PlayerEffects = { ...before, ...(before?.freeze ? { freeze: { ...before.freeze } } : {}) };
  const arriving = new Set<EffectMark>();
  const fresh = new Set<EffectMark>();
  const leaving = new Set<EffectMark>();
  const breaking = new Set<RowName>();
  const freeze = (row: RowName, left: number | undefined) => {
    const rows = { ...now.freeze };
    if (left === undefined) delete rows[row];
    else rows[row] = left;
    if (Object.keys(rows).length > 0) now.freeze = rows;
    else delete now.freeze;
  };
  beats.slice(0, index + 1).forEach(({ event, moment }, i) => {
    const current = i === index;
    if (event.type === 'EffectCast' && event.target === player) {
      if (event.effect === 'PURIFY') {
        if (!current) return;
        for (const next of beats.slice(index + 1)) {
          if (next.event.type === 'EffectEnded' && next.event.player === player && next.event.reason === 'PURIFIED' && next.event.effect in MARK) leaving.add(MARK[next.event.effect as keyof typeof MARK]);
        }
        return;
      }
      const mark = event.effect === 'FREEZE' ? iceMark(event.row!) : MARK[event.effect];
      const had = event.effect === 'FREEZE' ? now.freeze?.[event.row!] !== undefined : now[FIELD[event.effect]] !== undefined;
      if (event.effect === 'FREEZE') freeze(event.row!, rules.freeze.rounds);
      else now[FIELD[event.effect]] = event.effect === 'SILENCE' ? rules.silence.turns : rules[event.effect === 'POISON' ? 'poison' : 'death'].rounds;
      if (had) return;
      if (current && moment) arriving.add(mark);
      else fresh.add(mark);
    } else if (event.type === 'PoisonTicked' && event.player === player) {
      if (event.left > 0 || current) now.poison = event.left > 0 ? event.left : (now.poison ?? 1);
      else delete now.poison;
    } else if (event.type === 'DeathTicked' && event.player === player) {
      if (event.left > 0 || current) now.death = event.left > 0 ? event.left : (now.death ?? 1);
      else delete now.death;
    } else if (event.type === 'EffectEnded' && event.player === player) {
      if (event.effect === 'FREEZE') {
        if (current) breaking.add(event.row!);
        else freeze(event.row!, undefined);
      } else if (event.effect in FIELD) delete now[FIELD[event.effect as keyof typeof FIELD]];
    }
  });
  return { effects: Object.keys(now).length > 0 ? now : undefined, arriving, fresh, leaving, breaking };
}

/** Quanto o número da carta `id` ainda está acima do da `view`: as quedas da Morte que a linha do tempo não mostrou. E se ela cai agora. */
export function deathShown(beats: readonly Beat[], index: number, id: string): { ahead: number; now: boolean } {
  let ahead = 0;
  beats.forEach(({ event }, i) => {
    if (i > index && event.type === 'DeathTicked' && event.cards.includes(id)) ahead += 1;
  });
  const { event } = beats[index] ?? {};
  return { ahead, now: event?.type === 'DeathTicked' && event.cards.includes(id) };
}
