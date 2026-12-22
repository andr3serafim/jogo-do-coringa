import { initiativeBlocks } from './config.ts';
import { guardLimit } from './opening.ts';
import type { PlayerView } from './types.ts';

/** O que barra pôr mais um J (ou uma Q) nos próprios Bônus, ou mais um K na própria Guarda. */
export type BuffBlock = 'BUFF_LIMIT' | 'INITIATIVE_LIMIT';

/**
 * Os Bônus cheios vêm antes: com eles cheios, o próximo turno também não abre a vaga. O K só esbarra na Guarda cheia (regras 19: no
 * máximo 4 K); a iniciativa não o limita.
 */
export function buffBlock(view: PlayerView, role: 'J' | 'Q' | 'K'): BuffBlock | null {
  if (role === 'K') return view.self.guard.length >= guardLimit(view.config) ? 'BUFF_LIMIT' : null;
  const buffs = role === 'J' ? view.self.attackBuffs : view.self.defenseBuffs;
  if (buffs.length >= view.config.buffLimit) return 'BUFF_LIMIT';
  return initiativeBlocks(view, view.me, role) ? 'INITIATIVE_LIMIT' : null;
}
