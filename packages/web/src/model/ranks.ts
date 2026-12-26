// As oito patentes (progressão, §3.5) e o nível em que cada uma começa. É a única tabela de nível que mora na web, porque é nome e desenho: a
// insígnia de cada uma é `src/assets/patentes/<id>.webp`.
export type RankId = 'aprendiz' | 'escudeiro' | 'cavaleiro' | 'barao' | 'dama' | 'rei' | 'as' | 'coringa';

export interface Rank {
  id: RankId;
  name: string;
  /** O primeiro nível dela. */
  from: number;
}

export const RANKS: readonly [Rank, ...Rank[]] = [
  { id: 'aprendiz', name: 'Aprendiz', from: 1 },
  { id: 'escudeiro', name: 'Escudeiro', from: 5 },
  { id: 'cavaleiro', name: 'Cavaleiro', from: 10 },
  { id: 'barao', name: 'Barão', from: 15 },
  { id: 'dama', name: 'Dama', from: 20 },
  { id: 'rei', name: 'Rei', from: 30 },
  { id: 'as', name: 'Ás', from: 40 },
  { id: 'coringa', name: 'Coringa', from: 50 },
];

export const rankOf = (level: number): Rank => RANKS.findLast(({ from }) => from <= level) ?? RANKS[0];

/** A patente seguinte à de `level`; `null` na última. */
export const nextRank = (level: number): Rank | null => RANKS.find(({ from }) => from > level) ?? null;
