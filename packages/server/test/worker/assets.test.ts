import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { handle } from '../../src/worker/router.ts';

// O `SELF` do workerd chama o Worker direto, sem a camada de assets: aqui se confere o que o Worker faz com o que chega a ele, isto é, tudo
// que não tem arquivo. A camada de verdade só existe no `wrangler dev` (`packages/web/e2e/online.spec.ts`, "casca estática"), e a configuração
// que manda para cá o que falta está travada em `test/core/assets-config.test.ts`.
const PAGE = '<!doctype html>';

/** O `ASSETS` de mentira: devolve a página e anota os endereços pedidos. */
function fakeAssets() {
  const asked: string[] = [];
  const page = new Response(PAGE, { headers: { 'content-type': 'text/html', 'content-security-policy': "default-src 'self'" } });
  const ASSETS = {
    fetch: (request: Request) => {
      asked.push(new URL(request.url).pathname);
      return Promise.resolve(page);
    },
  } as unknown as Fetcher;
  return { asked, page, env: { ...env, ASSETS } as Env };
}

describe('Worker com assets configurados', () => {
  it('/api/health continua sendo do Worker', async () => {
    const res = await SELF.fetch('http://x/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, version: 'dev' });
  });

  it('/api/nada continua 404 em JSON, sem virar página', async () => {
    const fake = fakeAssets();
    const res = await handle(new Request('http://x/api/nada'), fake.env);
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(fake.asked).toEqual([]);
  });

  it('arquivo que falta em /assets/ é 404 que ninguém guarda: nunca a página, nem o cache de um ano', async () => {
    const fake = fakeAssets();
    for (const path of ['/assets/index-Dwzl6RaE.js', '/assets/02-borboleta-CxaSIbOu.webp', '/assets/']) {
      const res = await handle(new Request(`http://x${path}`, { headers: { 'sec-fetch-mode': 'navigate' } }), fake.env);
      expect(res.status, path).toBe(404);
      expect(res.headers.get('cache-control'), path).toBe('no-store');
      expect(res.headers.get('content-type'), path).not.toContain('text/html');
    }
    expect(fake.asked).toEqual([]);
  });

  it('o resto é tela da SPA: a resposta do ASSETS volta intacta, com a CSP do _headers', async () => {
    for (const path of ['/s/7KQ2MD', '/jornada', '/qualquer/coisa', '/api', '/assets-de-outro']) {
      const fake = fakeAssets();
      expect(await handle(new Request(`http://x${path}`), fake.env), path).toBe(fake.page);
      expect(fake.asked).toEqual([path]);
    }
  });
});
