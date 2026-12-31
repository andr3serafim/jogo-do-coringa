import { initiativeBlocks } from './config.ts';
import { guardLimit } from './opening.ts';
import type { PlayerView, PublicPlayer, RulesConfig } from './types.ts';

/** O que barra pôr mais um J (ou uma Q) nos próprios Bônus, ou mais um K na própria Guarda. */
export type BuffBlock = 'BUFF_LIMIT' | 'INITIATIVE_LIMIT';

type BuffSide = Pick<PublicPlayer, 'attackBuffs' | 'defenseBuffs' | 'absoluteDefense' | 'absoluteSpent' | 'effects'>;

/**
 * Os Bônus de `role` estão cheios, e a carta a mais entraria no lugar da última e reativaria o Absoluto (regras 27): o Ataque Absoluto já usado,
 * ou o escudo da Defesa Absoluta já acabado. Com ele ainda armado ou ligado, a carta seria gasta à toa.
 */
export function canReactivate(config: Pick<RulesConfig, 'buffLimit' | 'lifeSteal'>, side: BuffSide, role: 'J' | 'Q'): boolean {
  if (config.lifeSteal === undefined || (role === 'J' ? side.attackBuffs : side.defenseBuffs).length < config.buffLimit) return false;
  return role === 'J' ? side.absoluteSpent === true : !side.absoluteDefense && side.effects?.shieldOwed !== true;
}

/** Os Bônus de `role` não aceitam carta: cheios, e sem Absoluto a reativar. */
export function buffsAreClosed(config: Pick<RulesConfig, 'buffLimit' | 'lifeSteal'>, side: BuffSide, role: 'J' | 'Q'): boolean {
  return (role === 'J' ? side.attackBuffs : side.defenseBuffs).length >= config.buffLimit && !canReactivate(config, side, role);
}

/**
 * Os Bônus cheios vêm antes: com eles cheios, o próximo turno também não abre a vaga. O K só esbarra na Guarda cheia (regras 19: no
 * máximo 4 K); a iniciativa não o limita.
 */
export function buffBlock(view: PlayerView, role: 'J' | 'Q' | 'K'): BuffBlock | null {
  if (role === 'K') return view.self.guard.length >= guardLimit(view.config) ? 'BUFF_LIMIT' : null;
  if (buffsAreClosed(view.config, view.self, role)) return 'BUFF_LIMIT';
  return initiativeBlocks(view, view.me, role) ? 'INITIATIVE_LIMIT' : null;
}
