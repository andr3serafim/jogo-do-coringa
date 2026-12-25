/**
 * Confere o login do Supabase sem falar com ele (progressão §12.2): a assinatura ES256 com a chave pública do projeto e o que o token diz.
 * Quem não passa joga como convidado. O motivo da recusa pode ir a log; o token e a conta, nunca.
 */
import { LIMITS } from '@coringa/protocol';

/** A parte pública de uma chave ES256, como vem no JWKS do projeto. */
export interface LoginKey {
  kid: string;
  x: string;
  y: string;
}

export type LoginRefusal = 'TOO_BIG' | 'FORM' | 'KEY' | 'SIGNATURE' | 'CLAIMS' | 'EXPIRED';

export type LoginCheck = { ok: true; account: string } | { ok: false; reason: LoginRefusal };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const refuse = (reason: LoginRefusal): LoginCheck => ({ ok: false, reason });

function bytesOf(part: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) return null;
  try {
    return Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

function objectOf(part: string): Record<string, unknown> | null {
  const bytes = bytesOf(part);
  if (!bytes) return null;
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function isSigned(body: string, signature: Uint8Array<ArrayBuffer>, { x, y }: LoginKey): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, new TextEncoder().encode(body));
  } catch {
    return false;
  }
}

/** Nunca lança: o que não dá para ler é recusa. */
export async function checkLogin(token: string, keys: readonly LoginKey[], issuer: string, now: number): Promise<LoginCheck> {
  if (token.length > LIMITS.loginBytes) return refuse('TOO_BIG');
  const [head = '', body = '', tail = '', ...rest] = token.split('.');
  const header = objectOf(head);
  const claims = objectOf(body);
  const signature = bytesOf(tail);
  if (!header || !claims || !signature || rest.length > 0 || header.alg !== 'ES256' || typeof header.kid !== 'string') return refuse('FORM');

  const key = keys.find(({ kid }) => kid === header.kid);
  if (!key) return refuse('KEY');
  if (!(await isSigned(`${head}.${body}`, signature, key))) return refuse('SIGNATURE');

  const { iss, aud, role, sub, exp } = claims;
  if (iss !== issuer || aud !== 'authenticated' || role !== 'authenticated' || claims.is_anonymous === true) return refuse('CLAIMS');
  if (typeof sub !== 'string' || !UUID.test(sub) || typeof exp !== 'number') return refuse('CLAIMS');
  return exp * 1000 > now ? { ok: true, account: sub } : refuse('EXPIRED');
}
