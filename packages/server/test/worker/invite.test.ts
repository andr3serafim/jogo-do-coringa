import { env } from 'cloudflare:test';
import type { CreateRoomResponse } from '@coringa/protocol';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INVITE_WAIT_MS } from '../../src/worker/invite.ts';
import { handle } from '../../src/worker/router.ts';
import { get, makeRoom, post, uniqueIp } from './helpers.ts';

// A prévia do link da sala (convite, §3.1): o aplicativo de mensagens lê as tags `og:*` do HTML, sem rodar script. O Worker só troca o título
// (quem convidou) e o endereço; em qualquer dúvida, sai a página comum.

const PAGE = `<!doctype html><html><head>
<meta property="og:title" content="Jogo do Coringa" />
<meta property="og:url" content="https://jogodocoringa.com.br/" />
<meta property="og:image" content="https://jogodocoringa.com.br/convite.jpg" />
</head><body><div id="root"></div></body></html>`;

/** O `ASSETS` de mentira responde como a camada de verdade: com `etag`, e 304 a quem já tem a página. */
function site(ROOMS: unknown = env.ROOMS): Env {
  const ASSETS = {
    fetch: (request: Request) =>
      Promise.resolve(
        request.headers.get('if-none-match') === '"pagina"'
          ? new Response(null, { status: 304, headers: { etag: '"pagina"' } })
          : new Response(PAGE, {
              headers: { 'content-type': 'text/html', etag: '"pagina"', 'cache-control': 'public, max-age=0, must-revalidate', 'content-security-policy': "default-src 'self'" },
            }),
      ),
  };
  return { ...env, ASSETS, ROOMS } as unknown as Env;
}

const visit = (path: string, target: Env = site(), ip = uniqueIp(), headers: Record<string, string> = {}): Promise<Response> =>
  handle(new Request(`https://jogo.test${path}`, { headers: { 'cf-connecting-ip': ip, ...headers } }), target);

/** O `content` de uma tag. */
async function meta(response: Response, property: string): Promise<string | undefined> {
  let content: string | undefined;
  const read = new HTMLRewriter().on(`meta[property="${property}"]`, {
    element: (element) => {
      content = element.getAttribute('content') ?? undefined;
    },
  });
  await read.transform(response).text();
  return content;
}

async function create(nickname: string): Promise<string> {
  const created = await post('/api/rooms', { nickname });
  return ((await created.json()) as CreateRoomResponse).code;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a prévia do link da sala', () => {
  it('diz quem convidou, com o endereço da sala, e o resto da página fica igual', async () => {
    const code = await create('Ana');
    expect(await meta(await visit(`/s/${code}`), 'og:title')).toBe('Ana te desafiou');
    expect(await meta(await visit(`/s/${code.toLowerCase()}/`), 'og:url')).toBe(`https://jogo.test/s/${code}`);
    const response = await visit(`/s/${code}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-security-policy')).toBe("default-src 'self'");
    expect(await response.text()).toBe(PAGE.replace('content="Jogo do Coringa"', 'content="Ana te desafiou"').replace('https://jogodocoringa.com.br/"', `https://jogo.test/s/${code}"`));
  });

  it('ninguém guarda a página com o nome, e quem já tinha a comum recebe a nova', async () => {
    const response = await visit(`/s/${await create('Ana')}`, site(), uniqueIp(), { 'if-none-match': '"pagina"' });
    expect(response.status).toBe(200);
    expect(response.headers.get('etag')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await meta(response, 'og:title')).toBe('Ana te desafiou');
  });

  it('o apelido nunca vira HTML', async () => {
    const response = await visit(`/s/${await create('"><b>Ana&')}`);
    // O valor segue inteiro dentro das aspas do `content`: a aspa do apelido sai como entidade.
    expect(await response.text()).toContain('<meta property="og:title" content="&quot;><b>Ana& te desafiou" />');
  });

  it('sala que não recebe mais ninguém, que não existe, ou apelido barrado: a página comum, que pode voltar como 304', async () => {
    const full = (await makeRoom()).code;
    for (const code of [full, '222222', 'nada', await create('merda')]) {
      const response = await visit(`/s/${code}`);
      expect(response.headers.get('etag'), code).toBe('"pagina"');
      expect(await meta(response, 'og:title'), code).toBe('Jogo do Coringa');
    }
    expect((await visit('/s/222222', site(), uniqueIp(), { 'if-none-match': '"pagina"' })).status).toBe(304);
  });

  it('a sala que demora ou falha não segura a página', async () => {
    const never = { getByName: () => ({ info: () => new Promise(() => undefined) }) };
    const before = Date.now();
    expect(await meta(await visit('/s/222222', site(never)), 'og:title')).toBe('Jogo do Coringa');
    expect(Date.now() - before).toBeGreaterThanOrEqual(INVITE_WAIT_MS - 20);
    expect(Date.now() - before).toBeLessThan(INVITE_WAIT_MS + 1_000);
    const broken = { getByName: () => ({ info: () => Promise.reject(new Error('caiu')) }) };
    expect(await meta(await visit('/s/222222', site(broken)), 'og:title')).toBe('Jogo do Coringa');
  });

  it('com o limite estourado sai a página comum, e entrar na sala segue livre', async () => {
    const code = await create('Ana');
    const ip = uniqueIp();
    let title = await meta(await visit(`/s/${code}`, site(), ip), 'og:title');
    expect(title).toBe('Ana te desafiou');
    for (let i = 0; i < 120 && title !== 'Jogo do Coringa'; i += 1) title = await meta(await visit(`/s/${code}`, site(), ip), 'og:title');
    expect(title).toBe('Jogo do Coringa');
    expect((await get(`/api/rooms/${code}`, ip)).status).toBe(200);
  });
});
