// Quanto vale cada fim de partida, de `GET /api/xp`. Os números moram no banco: sem a tabela inteira, as telas não dizem nenhum.
import type { XpTable } from '@coringa/protocol';
import { isRecord } from '../model/storage.ts';

/** `null` com o XP desligado, sem rede ou se a resposta não trouxer os quatro valores. */
export async function fetchXpTable(origin: string, fetchImpl: typeof fetch = fetch): Promise<XpTable | null> {
  try {
    const response = await fetchImpl(`${origin}/api/xp`);
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!isRecord(body)) return null;
    const { win, special, final, loss } = body;
    const values = [win, special, final, loss];
    return values.every(Number.isSafeInteger) ? ({ win, special, final, loss } as XpTable) : null;
  } catch {
    return null;
  }
}
