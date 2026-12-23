// Quem está na conta (desenho das contas, 2026-12-23), lido da sessão que o cliente do Supabase guarda no navegador: abrir o jogo não pede
// rede nem carrega o cliente. Só serve para mostrar; quem decide o que a pessoa pode ler ou gravar é o banco. O nome e o e-mail do Google
// não saem daqui: na tela vale o apelido.
import { normalizeNickname } from '@coringa/protocol';
import type { KeyValueStore } from './storage.ts';

/** Onde o cliente do Supabase guarda a sessão (`storageKey`). */
export const ACCOUNT_KEY = 'coringa:conta';

export interface Account {
  id: string;
  /** O apelido salvo na conta, ou `null` enquanto a pessoa não jogou online com ela. */
  nickname: string | null;
  photo: string | null;
}

/** O único endereço de fotos que a política de segurança do site deixa abrir (`public/_headers`). */
const PHOTO_ORIGIN = 'https://lh3.googleusercontent.com/';

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function readAccount(store: KeyValueStore): Account | null {
  let session: unknown;
  try {
    session = JSON.parse(store.get(ACCOUNT_KEY) ?? 'null');
  } catch {
    return null;
  }
  const user = record(record(session)?.user);
  if (typeof user?.id !== 'string' || user.id === '') return null;
  const data = record(user.user_metadata) ?? {};
  const photo = [data.avatar_url, data.picture].find((url) => typeof url === 'string' && url.startsWith(PHOTO_ORIGIN));
  return { id: user.id, nickname: normalizeNickname(data.apelido), photo: (photo as string | undefined) ?? null };
}

/** A primeira letra (ou figura) do apelido, para o avatar sem foto. */
export function initialOf(name: string | null): string {
  return [...(name ?? '').trim()][0]?.toLocaleUpperCase('pt-BR') ?? '?';
}

export type SignInReturn = { kind: 'code'; code: string } | { kind: 'cancelled' } | { kind: 'failed' } | { kind: 'none' };

/** O que a volta do Google traz no endereço de `/entrar`. O erro pode vir na busca ou depois do `#`. */
export function parseSignInReturn(search: string, hash: string): SignInReturn {
  const query = new URLSearchParams(search);
  const error = query.get('error') ?? new URLSearchParams(hash.replace(/^#/, '')).get('error');
  if (error !== null) return { kind: error === 'access_denied' ? 'cancelled' : 'failed' };
  const code = query.get('code');
  return code ? { kind: 'code', code } : { kind: 'none' };
}
