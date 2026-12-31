// Os cinco efeitos em palavras (spec 2026-12-31-efeitos-rpg): o nome de cada um e o que a marca dele diz, do lado de quem a vê.
import { EFFECT_RULES, type EffectName, type GameEvent, type RowName, type RulesConfig } from '@coringa/engine';
import type { Names } from '@coringa/sim/text';
import type { Ribbon } from './copy.ts';

export const EFFECT_NAME: Record<EffectName, string> = { POISON: 'Veneno', DEATH: 'Morte', SILENCE: 'Silêncio', FREEZE: 'Congelamento', PURIFY: 'Purificação' };

/** O nome da jogada; no Congelamento, com a fileira que ele prende. */
export const castLabel = (effect: EffectName, row?: RowName): string =>
  row === undefined ? EFFECT_NAME[effect] : row === 'ATK' ? 'Congelar o seu Ataque' : 'Congelar a sua Defesa';

export type EffectMark = 'veneno' | 'morte' | 'silencio' | 'gelo-atk' | 'gelo-def';

const left = (n: number, one: string, many: string): string => (n === 1 ? `Falta 1 ${one}.` : `Faltam ${n} ${many}.`);
const rounds = (n: number): string => left(n, 'rodada de Ataque', 'rodadas de Ataque');

/** O nome da marca, com o número do selo (WCAG 2.5.3): "Veneno 3". */
export const effectMarkName = (mark: EffectMark, n: number): string =>
  `${{ veneno: 'Veneno', morte: 'Morte', silencio: 'Silêncio', 'gelo-atk': 'Ataque congelado', 'gelo-def': 'Defesa congelada' }[mark]} ${n}`;

/** O que o efeito faz com o dono da marca e quanto falta. */
export function effectMarkLine(mark: EffectMark, n: number, self: boolean, rules: NonNullable<RulesConfig['effects']>): string {
  switch (mark) {
    case 'veneno':
      return `${self ? 'Você perde' : 'Ele perde'} ${rules.poison.damage} de vida no começo da rodada de Ataque, sem morrer disso. ${rounds(n)}`;
    case 'morte':
      return `Cada numérica ${self ? 'sua' : 'dele'} em campo perde 1 no começo da rodada de Ataque. Com 0, vai ao cemitério. ${rounds(n)}`;
    case 'silencio':
      return `Sem combos e sem Absolutos${self ? '; a Purificação ainda funciona' : ''}. ${left(n, self ? 'turno seu' : 'turno dele', self ? 'turnos seus' : 'turnos dele')}`;
    case 'gelo-atk':
    case 'gelo-def':
      return `Nenhuma carta sai desta fileira. ${n === 1 ? 'Acaba no fim desta rodada de Ataque.' : left(n, '', 'rodadas de Ataque, com a atual')}`;
  }
}

/** A marca do Ataque Absoluto armado enquanto o Silêncio o segura. */
export const ABSOLUTE_WAITS = 'Ataque Absoluto à espera do Silêncio';
/** A 4ª Q que entrou em silêncio. */
export const SHIELD_WAITS = 'Defesa Absoluta à espera do Silêncio';

type Cast = Extract<GameEvent, { type: 'EffectCast' }>;

/** A marca que o lançamento deixa. */
export const castMark = ({ effect, row }: Cast): EffectMark | null =>
  effect === 'POISON' ? 'veneno' : effect === 'DEATH' ? 'morte' : effect === 'SILENCE' ? 'silencio' : effect === 'FREEZE' ? (row === 'ATK' ? 'gelo-atk' : 'gelo-def') : null;

/** O carimbo da gota do Veneno: quanto ainda falta. */
export const poisonCaption = (left: number): string => (left === 0 ? 'Veneno: acabou' : `Veneno: ${left === 1 ? 'falta' : 'faltam'} ${left}`);

/** O que o efeito faz com quem o sofre (ou, no gelo e na Purificação, com quem o lançou), numa linha curta. */
function castLine({ effect }: Cast, onMe: boolean, rules: NonNullable<RulesConfig['effects']>): string {
  switch (effect) {
    case 'POISON':
      return `${onMe ? 'você perde' : 'ele perde'} ${rules.poison.damage} de vida por rodada, por ${rules.poison.rounds} rodadas`;
    case 'DEATH':
      return `cada numérica ${onMe ? 'sua' : 'dele'} perde 1 por rodada, por ${rules.death.rounds} rodadas`;
    case 'SILENCE':
      return `sem combos e sem Absolutos por ${rules.silence.turns} turnos`;
    case 'FREEZE':
      return `nenhuma carta sai dessa fileira por ${rules.freeze.rounds} rodadas`;
    case 'PURIFY':
      return 'fim do Veneno, da Morte e do Silêncio';
  }
}

/** "Bot lançou Veneno em você", "Bot congelou o Ataque dele", "Você se purificou". */
function castTitle({ player, effect, row }: Cast, names: Names): string {
  const mine = player === names.me;
  const who = mine ? 'Você' : names.of(player);
  if (effect === 'PURIFY') return `${who} se purificou`;
  if (effect === 'FREEZE') return `${who} congelou ${row === 'ATK' ? `o ${mine ? 'seu Ataque' : 'Ataque dele'}` : `a ${mine ? 'sua Defesa' : 'Defesa dele'}`}`;
  return `${who} lançou ${EFFECT_NAME[effect]}${mine ? '' : ' em você'}`;
}

/** A faixa do efeito lançado: o que foi e o que ele faz. */
export const castRibbon = (event: Cast, names: Names): Ribbon => ({ title: castTitle(event, names), reason: castLine(event, event.target === names.me, EFFECT_RULES) });

/** A placa do momento, quando o oponente lança: a mesma frase, com os números da partida. */
export const castPlate = (event: Cast, names: Names, rules: NonNullable<RulesConfig['effects']>): { title: string; consequence: string } => ({
  title: castTitle(event, names),
  consequence: castLine(event, event.target === names.me, rules),
});
