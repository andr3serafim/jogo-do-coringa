// As conquistas de mentira dos testes, tiradas do catálogo de verdade: o que a migração do banco grava é lido do disco, e a resposta é montada como
// `my_achievements` a monta.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Medal, Won } from '../src/model/progress.ts';

export interface CatalogEntry {
  id: string;
  secret?: true;
  steps: { goal: number; medal: Medal; coins: number; items?: Record<string, number> }[];
}

const MIGRATIONS = join(import.meta.dirname, '../../../supabase/migrations');

/** Um valor que a migração das conquistas põe em `game_values`. */
function bankValue(key: string): unknown {
  const file = readdirSync(MIGRATIONS).find((name) => name.endsWith('_conquistas.sql'))!;
  const found = new RegExp(`\\('${key}', '-infinity', '([^']*)'\\)`).exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  if (found === null) throw new Error(`a migração das conquistas não tem ${key}`);
  return JSON.parse(found[1]!);
}

/** As 31, na ordem do banco. */
export const bankCatalog = (): CatalogEntry[] => bankValue('achievements') as CatalogEntry[];
/** As porcentagens da vida inicial que três delas pedem. */
export const bankRules = (): Record<string, number> => bankValue('achievement_rules') as Record<string, number>;

/**
 * A resposta de `my_achievements`: `paid` diz quando cada grau foi pago, do primeiro em diante, e `have`, a conta de agora (sem ele, a meta do último
 * pago). A secreta por ganhar só diz que existe.
 */
export function bankAnswer(paid: Record<string, string[]> = {}, have: Record<string, number> = {}): unknown[] {
  return bankCatalog().map(({ id, secret, steps }) => {
    const times = paid[id] ?? [];
    if (secret && times.length === 0) return { secret: true };
    return {
      id,
      secret: secret ?? false,
      have: have[id] ?? steps[times.length - 1]?.goal ?? 0,
      steps: steps.map((step, i) => ({ ...step, items: step.items ?? {}, at: times[i] ?? null })),
    };
  });
}

/** Todos os graus de todas, pagos na mesma hora. */
export const allPaid = (at = '2026-12-27T00:40:01.123+00:00'): Record<string, string[]> =>
  Object.fromEntries(bankCatalog().map(({ id, steps }) => [id, steps.map(() => at)]));

/** Uma medalha que uma partida deu, como o banco a manda. */
export const won = (id: string, coins: number, extra: Partial<Won> = {}): Won => ({ id, step: 1, medal: 'bronze', coins, items: {}, ...extra });
