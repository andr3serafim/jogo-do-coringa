import type { LoginKey } from '../../src/core/login.ts';
import { base64url } from '../../src/core/tokens.ts';

export const ISSUER = 'https://contas.test/auth/v1';
export const MARIA = '11111111-1111-4111-8111-111111111111';
export const JOAO = '22222222-2222-4222-8222-222222222222';

const encode = (value: unknown): string => base64url(new TextEncoder().encode(typeof value === 'string' ? value : JSON.stringify(value)));

export interface Signer {
  /** A parte pública, como o servidor a conhece. */
  key: LoginKey;
  /** Um login assinado; `claims` e `header` trocam o que o Supabase mandaria. */
  sign(account: string, now: number, claims?: Record<string, unknown>, header?: Record<string, unknown>): Promise<string>;
}

/** O emissor de logins dos testes: um par de chaves criado na hora, para nenhuma chave privada morar no repositório. */
export async function newSigner(kid = 'chave-de-teste', issuer = ISSUER): Promise<Signer> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as {
    publicKey: Parameters<typeof crypto.subtle.exportKey>[1];
    privateKey: Parameters<typeof crypto.subtle.sign>[1];
  };
  const { x, y } = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as { x: string; y: string };
  return {
    key: { kid, x, y },
    async sign(account, now, claims = {}, header = {}) {
      const seconds = Math.floor(now / 1000);
      const body = [
        encode({ alg: 'ES256', kid, typ: 'JWT', ...header }),
        encode({ iss: issuer, aud: 'authenticated', role: 'authenticated', is_anonymous: false, sub: account, iat: seconds, exp: seconds + 3600, ...claims }),
      ].join('.');
      const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(body));
      return `${body}.${base64url(new Uint8Array(signature))}`;
    },
  };
}
