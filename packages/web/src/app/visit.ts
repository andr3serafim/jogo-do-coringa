// Contar as aberturas do jogo (painel, §6): vai ao servidor só se há alguém na conta, nunca quem. Uma por navegador a cada 30 minutos: a hora da
// última fica guardada aqui, e em mais lugar nenhum. Só o site publicado conta. Quem decide é o endereço: a construção que os testes de ponta a
// ponta servem é a mesma.
import { readAccount } from '../model/account.ts';
import type { KeyValueStore } from '../model/storage.ts';

/** O mesmo endereço da rota do `packages/server/wrangler.jsonc`. */
export const SITE_HOST = 'jogodocoringa.com.br';
export const VISIT_GAP_MS = 1_800_000;
const VISIT_KEY = 'coringa:acesso';

export interface VisitDeps {
  host: string;
  store: KeyValueStore;
  now: number;
  send: (signed: boolean) => void;
}

export function reportVisit({ host, store, now, send }: VisitDeps): void {
  if (host !== SITE_HOST) return;
  const saved = store.get(VISIT_KEY);
  const last = saved !== null && /^\d+$/.test(saved) ? Number(saved) : null;
  // A hora no futuro é de um relógio que voltou: esperar por ela calaria o navegador.
  if (last !== null && last <= now && now - last < VISIT_GAP_MS) return;
  try {
    store.set(VISIT_KEY, String(now));
  } catch {
    // Cota cheia: conta de novo na próxima abertura.
  }
  send(readAccount(store) !== null);
}

/** Vai sem login, e a falha se perde: é só uma contagem. O `keepalive` o deixa terminar se a página fechar logo. */
export function sendVisit(signed: boolean): void {
  fetch('/api/visit', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ signed }) }).catch(
    () => undefined,
  );
}
