import { normalizeCode } from '@coringa/protocol';
import { isNicknameAllowed } from '../core/nickname-filter.ts';

/** Quanto a página espera a sala responder. Passou disso, sai a comum: a prévia nunca segura quem abriu o link. */
export const INVITE_WAIT_MS = 500;

/** O código no endereço de uma sala (`/s/<código>`), ou `null` se ele é outra tela. */
export const inviteCode = (pathname: string): string | null => {
  const match = /^\/s\/([^/]+)\/*$/.exec(pathname);
  return match ? normalizeCode(match[1]!) : null;
};

/** Quem convida nessa sala, ou `null`: ela não recebe mais ninguém, não respondeu a tempo, ou o apelido não pode aparecer com o nosso domínio. */
async function hostOf(code: string, env: Env): Promise<string | null> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), INVITE_WAIT_MS);
  });
  try {
    const info = await Promise.race([env.ROOMS.getByName(code).info(), late]);
    const host = info?.status === 'LOBBY' && !info.full ? info.nicknames[0] : undefined;
    return host !== undefined && isNicknameAllowed(host) ? host : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A página da sala com a prévia do convite (`docs/superpowers/specs/2026-12-28-convite-amigo-design.md`, §3.1). O aplicativo de mensagens lê as
 * tags `og:*` do HTML sem rodar script, então quem põe o nome é o Worker. `null`: sirva a página comum.
 */
export async function invitePage(request: Request, env: Env, url: URL, ip: string): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const code = inviteCode(url.pathname);
  // Chave própria no limite: abrir o link não gasta o de entrar na sala.
  if (code === null || !(await env.JOIN_LIMITER.limit({ key: `invite:${ip}` })).success) return null;
  const host = await hostOf(code, env);
  if (host === null) return null;
  // Um pedido novo, sem o `if-none-match`: o 304 devolveria a página comum que o navegador já tem.
  const page = await env.ASSETS.fetch(new Request(url, { method: request.method }));
  const set = (content: string) => ({ element: (element: Element) => void element.setAttribute('content', content) });
  const named = new HTMLRewriter()
    .on('meta[property="og:title"]', set(`${host} te desafiou`))
    .on('meta[property="og:url"]', set(`${url.origin}/s/${code}`))
    .transform(page);
  const headers = new Headers(named.headers);
  headers.delete('etag');
  headers.set('cache-control', 'private, no-store');
  return new Response(named.body, { status: named.status, headers });
}
