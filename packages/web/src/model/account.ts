// Quem está na conta (desenho das contas, 2026-12-23), lido da sessão que o cliente do Supabase guarda no navegador: abrir o jogo não pede
// rede nem carrega o cliente. Só serve para mostrar; quem decide o que a pessoa pode ler ou gravar é o banco. O nome do Google não sai
// daqui: na tela vale o apelido.
import { normalizeNickname } from '@coringa/protocol';
import type { KeyValueStore } from './storage.ts';

/** Onde o cliente do Supabase guarda a sessão (`storageKey`). */
export const ACCOUNT_KEY = 'coringa:conta';

export interface Account {
  id: string;
  /** O apelido salvo na conta, ou `null` enquanto a pessoa não jogou online com ela. */
  nickname: string | null;
  /** Só para o dono, e só na confirmação de excluir a conta: é o que distingue duas contas. */
  email: string | null;
  photo: string | null;
  /** As escolhas da pessoa como a conta as guarda, ainda por validar (`model/storage.ts`). Vazio: a conta ainda não tem nenhuma. */
  saved: Record<string, unknown>;
}

/** O começo das chaves das escolhas nos dados da pessoa: o Google não manda nada com ele, e entrar de novo não as apaga. */
export const SAVED_PREFIX = 'coringa_';

/** O que mudou e ainda não chegou à conta (ou não conseguiu chegar): já vale nesta página, só para o dono. */
const held = new WeakMap<KeyValueStore, { owner: string; data: Record<string, unknown> }>();

export function heldData(store: KeyValueStore, owner: string): Record<string, unknown> | null {
  const mine = held.get(store);
  return mine?.owner === owner ? mine.data : null;
}

export function holdData(store: KeyValueStore, owner: string, data: Record<string, unknown>): void {
  held.set(store, { owner, data: { ...heldData(store, owner), ...data } });
}

/** `sent` chegou à conta. O que mudou de novo enquanto isso continua à espera. */
export function releaseData(store: KeyValueStore, owner: string, sent: Record<string, unknown>): void {
  const left = Object.entries(heldData(store, owner) ?? {}).filter(([key, value]) => sent[key] !== value);
  if (left.length === 0) held.delete(store);
  else held.set(store, { owner, data: Object.fromEntries(left) });
}

/** O único endereço de fotos que a política de segurança do site deixa abrir (`public/_headers`). */
const PHOTO_ORIGIN = 'https://lh3.googleusercontent.com/';

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function readSession(store: KeyValueStore): Record<string, unknown> | null {
  try {
    return record(JSON.parse(store.get(ACCOUNT_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** O token que prova ao servidor do jogo quem está na conta. Quem fala com ele usa o `AccountController.login()`, que o renova. */
export function readLogin(store: KeyValueStore): { token: string; expiresAt: number } | null {
  const session = readSession(store);
  const token = session?.access_token;
  if (typeof token !== 'string' || token === '') return null;
  return { token, expiresAt: typeof session?.expires_at === 'number' ? session.expires_at * 1000 : 0 };
}

export function readAccount(store: KeyValueStore): Account | null {
  const user = record(readSession(store)?.user);
  if (typeof user?.id !== 'string' || user.id === '') return null;
  const data = { ...record(user.user_metadata), ...heldData(store, user.id) };
  const photo = [data.avatar_url, data.picture].find((url) => typeof url === 'string' && url.startsWith(PHOTO_ORIGIN));
  return {
    id: user.id,
    nickname: normalizeNickname(data.apelido),
    email: typeof user.email === 'string' && user.email !== '' ? user.email : null,
    photo: (photo as string | undefined) ?? null,
    saved: Object.fromEntries(
      Object.entries(data)
        .filter(([key]) => key.startsWith(SAVED_PREFIX))
        .map(([key, value]) => [key.slice(SAVED_PREFIX.length), value]),
    ),
  };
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
