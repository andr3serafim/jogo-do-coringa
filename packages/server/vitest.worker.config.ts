import { generateKeyPairSync } from 'node:crypto';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Quem assina os logins dos testes: um par criado a cada rodada, para nenhuma chave privada morar no repositório (`test/core/login-kit.ts`).
const signer = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          SUPABASE_URL: 'https://contas.test',
          LOGIN_KEYS: JSON.stringify([{ kid: 'chave-de-teste', x: signer.x, y: signer.y }]),
          TEST_SIGNER: JSON.stringify(signer),
          SUPABASE_SECRET_KEY: 'segredo-de-mentira',
        },
      },
    }),
  ],
  test: { include: ['test/worker/**/*.test.ts'] },
});
