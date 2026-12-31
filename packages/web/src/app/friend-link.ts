// O código do link de amigo aberto sem conta (`/amigo/<CÓDIGO>`): a pessoa entra com o Google, e a volta (`/entrar`) a leva de novo ao link, uma vez.
import type { KeyValueStore } from '../model/storage.ts';
import { normalizeFriendCode } from '../model/friend-code.ts';
import { openStore } from './browser-store.ts';

const KEY = 'coringa:amigo';
/** Só desta aba: a ida ao Google é nela. */
const marks = (): KeyValueStore => openStore('session').store;

/** No toque em "Entrar com Google", e não ao abrir: quem só olhou o link não volta a ele depois. */
export function keepFriendLink(code: string): void {
  marks().set(KEY, code);
}

/** Para onde voltar, ou `null`. Ler o gasta. */
export function takeFriendLink(): string | null {
  const store = marks();
  const kept = store.get(KEY);
  if (kept === null) return null;
  store.remove(KEY);
  const code = normalizeFriendCode(kept);
  return code === null ? null : `/amigo/${code}`;
}
