// Versão nova do jogo (fechamento 4001): a página recarrega sozinha uma vez só (spec da web §6.3). A marca mora no `sessionStorage`, que
// sobrevive à recarga; sem ele, não recarrega, senão a página giraria sem fim. Vale para a sala e para a busca.
import type { KeyValueStore } from '../model/storage.ts';
import { openStore } from './browser-store.ts';

const RELOAD_MARK = 'coringa:recarregou';

/** Onde a marca mora; `null` sem `sessionStorage` de verdade. `given`: o dos testes. */
export function openReloadMarks(given?: KeyValueStore): KeyValueStore | null {
  if (given) return given;
  const session = openStore('session');
  return session.available ? session.store : null;
}

/** Recarrega uma vez só por versão nova (4001). Sem onde guardar a marca, não recarrega. */
export function reloadOnce(marks: KeyValueStore | null, reload: () => void): void {
  if (marks === null) return;
  try {
    if (marks.get(RELOAD_MARK) !== null) return;
    marks.set(RELOAD_MARK, '1');
    if (marks.get(RELOAD_MARK) === null) return;
  } catch {
    return;
  }
  reload();
}

/** O servidor aceitou esta versão: a próxima versão nova pode recarregar de novo. O `open` do socket não prova isso, porque o 4001 vem depois. */
export function forgetReload(marks: KeyValueStore | null): void {
  try {
    marks?.remove(RELOAD_MARK);
  } catch {
    // Sem `sessionStorage`: a marca nunca existiu.
  }
}
