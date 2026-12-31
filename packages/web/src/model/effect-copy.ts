// Os cinco efeitos em palavras (spec 2026-12-31-efeitos-rpg): o nome de cada um e o que a marca dele diz, do lado de quem a vê.
import type { EffectName, RowName, RulesConfig } from '@coringa/engine';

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
