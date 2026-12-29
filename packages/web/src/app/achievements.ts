// O pedido das conquistas ao banco. Só a Jornada e `/conquistas` o fazem, e só com elas ligadas (`progress.achievements`). Não rejeita.
import { parseAchievements, type Achievements } from '../model/achievements.ts';
import type { AccountController } from './account.ts';
import { ask } from './ask.ts';

export type AchievementsAnswer =
  | { kind: 'ready'; achievements: Achievements }
  /** O banco respondeu nulo: desligadas. Não é falha. */
  | { kind: 'off' }
  /** Sem resposta que sirva, ou a conta mudou no caminho. */
  | { kind: 'failed' };

function read(value: unknown): AchievementsAnswer | null {
  if (value === null) return { kind: 'off' };
  const achievements = parseAchievements(value);
  return achievements === null ? null : { kind: 'ready', achievements };
}

export const askAchievements = async (controller: AccountController): Promise<AchievementsAnswer> =>
  (await ask(controller, (port) => port.achievements(), read)) ?? { kind: 'failed' };
