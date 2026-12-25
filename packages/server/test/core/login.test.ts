import { LIMITS } from '@coringa/protocol';
import { describe, expect, it } from 'vitest';
import { checkLogin } from '../../src/core/login.ts';
import { ISSUER, MARIA, newSigner } from './login-kit.ts';

const NOW = 1_766_650_000_000;
const signer = await newSigner();
const check = (token: string, now = NOW) => checkLogin(token, [signer.key], ISSUER, now);

describe('checkLogin', () => {
  it('um login bom diz de quem é', async () => {
    expect(await check(await signer.sign(MARIA, NOW))).toEqual({ ok: true, account: MARIA });
  });

  it('acha a chave certa entre várias', async () => {
    const other = await newSigner('outra');
    const token = await other.sign(MARIA, NOW);
    expect(await checkLogin(token, [signer.key, other.key], ISSUER, NOW)).toEqual({ ok: true, account: MARIA });
  });

  it.each([
    ['vazio', ''],
    ['texto solto', 'oi'],
    ['o token de mentira do E2E', 'e30.e30.e2e'],
    ['duas partes', 'e30.e30'],
    ['fora do base64url', '***.***.***'],
    ['cabeçalho que não é objeto', 'bnVsbA.bnVsbA.AAAA'],
  ])('%s: fora da forma', async (_name, token) => {
    expect(await check(token)).toEqual({ ok: false, reason: 'FORM' });
  });

  it.each(['none', 'HS256', 'RS256'])('algoritmo %s: fora da forma', async (alg) => {
    expect(await check(await signer.sign(MARIA, NOW, {}, { alg }))).toEqual({ ok: false, reason: 'FORM' });
  });

  it('acima do teto nem é lido', async () => {
    expect(await check('a'.repeat(LIMITS.loginBytes + 1))).toEqual({ ok: false, reason: 'TOO_BIG' });
    const big = await signer.sign(MARIA, NOW, { user_metadata: { nota: 'x'.repeat(LIMITS.loginBytes) } });
    expect(await check(big)).toEqual({ ok: false, reason: 'TOO_BIG' });
  });

  it('chave desconhecida', async () => {
    const other = await newSigner('outra');
    expect(await check(await other.sign(MARIA, NOW))).toEqual({ ok: false, reason: 'KEY' });
  });

  it('assinado por outra chave com o mesmo nome', async () => {
    const forger = await newSigner(signer.key.kid);
    expect(await check(await forger.sign(MARIA, NOW))).toEqual({ ok: false, reason: 'SIGNATURE' });
  });

  it('corpo trocado depois de assinar', async () => {
    const [head, , signature] = (await signer.sign(MARIA, NOW)).split('.');
    const [, body] = (await signer.sign('33333333-3333-4333-8333-333333333333', NOW)).split('.');
    expect(await check(`${head}.${body}.${signature}`)).toEqual({ ok: false, reason: 'SIGNATURE' });
  });

  it.each([
    ['outro projeto', { iss: 'https://outro.test/auth/v1' }],
    ['outro público', { aud: 'anon' }],
    ['papel anon', { role: 'anon' }],
    ['papel de serviço', { role: 'service_role' }],
    ['conta anônima', { is_anonymous: true }],
    ['sem dono', { sub: undefined }],
    ['dono que não é uma conta', { sub: 'maria' }],
    ['sem validade', { exp: undefined }],
  ])('%s: não vale aqui', async (_name, claims) => {
    expect(await check(await signer.sign(MARIA, NOW, claims))).toEqual({ ok: false, reason: 'CLAIMS' });
  });

  it('vence no segundo marcado', async () => {
    const token = await signer.sign(MARIA, NOW);
    expect(await check(token, NOW + 3_599_000)).toEqual({ ok: true, account: MARIA });
    expect(await check(token, NOW + 3_600_000)).toEqual({ ok: false, reason: 'EXPIRED' });
  });
});
