import { waitUntil } from 'cloudflare:workers';
import { CLOSE, HP_CHOICES, LIMITS, generateCode, normalizeCode, normalizeNickname } from '@coringa/protocol';
import type { XpTable } from '@coringa/protocol';
import { CreateRoomBodySchema, JoinRoomBodySchema, NicknameBodySchema } from '@coringa/protocol/schemas';
import { isNicknameAllowed } from '../core/nickname-filter.ts';
import { encodePlace, PLACE_HEADER, placeFrom } from '../core/place.ts';
import { ROOM_LIMITS } from '../core/timers.ts';
import { sha256Hex } from '../core/tokens.ts';
import type { LogLine } from '../core/types.ts';
import { claimNickname, countVisit, logBankFailure, xpTable } from './bank.ts';
import type { BankFailure } from './bank.ts';
import { isAccountBlocked } from './blocked.ts';
import { invitePage } from './invite.ts';
import { accountFrom, bearerOf } from './login-keys.ts';
import { QUEUE_NAME } from './queue.ts';

/**
 * Roteador HTTP do Worker (spec §3, §8.2, §8.5): limite por IP, validação do corpo, origem do WebSocket e a
 * conversa com o Durable Object da sala. O objeto é endereçado pelo código da sala (`getByName`). É também quem responde pelo que a web não tem.
 */

const json = (body: unknown, status: number, headers?: Record<string, string>): Response =>
  Response.json(body, { status, ...(headers ? { headers } : {}) });

const fail = (status: number, error: string, message: string): Response => json({ error, message }, status);

const notFound = (): Response => fail(404, 'NOT_FOUND', 'não encontrado');

/**
 * Arquivo da web que esta versão não tem. Durante um deploy é comum: a página já veio da versão nova, e o pedido caiu num ponto que ainda está na
 * velha. Ninguém guarda a resposta, então recarregar resolve. Vem sem passar pelo `ASSETS`: o `_headers` poria nela a validade de um ano.
 */
const missingFile = (): Response => new Response('arquivo não encontrado', { status: 404, headers: { 'cache-control': 'no-store' } });

const badNickname = (): Response => fail(400, 'BAD_NICKNAME', 'apelido inválido');

const noLogin = (): Response => fail(401, 'NO_LOGIN', 'entre na conta de novo');

/** A web reconhece a recusa por este código, nunca pelo 403. */
const accountBlocked = (): Response => fail(403, 'ACCOUNT_BLOCKED', 'esta conta está bloqueada');

const unavailable = (): Response => fail(503, 'UNAVAILABLE', 'tente de novo daqui a pouco');

const tooMany = (): Response => json({ error: 'LIMITED', message: 'muitas requisições, espere um pouco' }, 429, { 'retry-after': '60' });

/** Aceita o WebSocket e o fecha na hora: o cliente vê um fechamento com código, nunca só 1006 (spec §3). */
export function acceptAndClose(code: number, reason: string): Response {
  const pair = new WebSocketPair();
  const [client, server] = [pair[0], pair[1]];
  server.accept();
  server.close(code, reason);
  return new Response(null, { status: 101, webSocket: client });
}

/**
 * Origem do upgrade: a própria origem da requisição vale sempre; fora dela, só as entradas de `ALLOWED_ORIGINS`
 * (separadas por vírgula). `http://localhost:*` aceita qualquer porta numérica, e só ela.
 */
export function isOriginAllowed(origin: string, requestOrigin: string, allowed: string): boolean {
  if (origin === requestOrigin) return true;
  for (const raw of allowed.split(',')) {
    const entry = raw.trim();
    if (entry === '') continue;
    if (entry === origin) return true;
    if (entry.endsWith(':*')) {
      const prefix = entry.slice(0, -1);
      if (origin.startsWith(prefix) && /^\d{1,5}$/.test(origin.slice(prefix.length))) return true;
    }
  }
  return false;
}

function log(line: LogLine): void {
  console.log(JSON.stringify(line));
}

/** Lê o corpo até o limite de 1 KiB; `null` se passou dele (sem ler o resto). */
async function readBody(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > LIMITS.httpBodyBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITS.httpBodyBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/** O que os esquemas do corpo têm em comum para o roteador. */
interface BodySchema<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false };
}

/**
 * O corpo conferido pelo esquema, com o apelido normalizado, ou a resposta de erro: 413 corpo grande, 400 `BAD_BODY` o que não é JSON, e 400
 * `BAD_NICKNAME` o apelido inválido ou qualquer outra coisa fora do esquema. A aparência vai como veio: quem a normaliza é o núcleo.
 */
async function readNicknamed<T extends { nickname: string }>(request: Request, schema: BodySchema<T>): Promise<T | { error: Response }> {
  const text = await readBody(request);
  if (text === null) return { error: fail(413, 'TOO_BIG', 'corpo grande demais') };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: fail(400, 'BAD_BODY', 'corpo inválido') };
  }
  const body = schema.safeParse(parsed);
  const nickname = body.success ? normalizeNickname(body.data.nickname) : null;
  return body.success && nickname !== null ? { ...body.data, nickname } : { error: badNickname() };
}

async function createRoom(request: Request, env: Env, ip: string): Promise<Response> {
  if (!(await env.CREATE_LIMITER.limit({ key: ip })).success) return tooMany();
  const read = await readNicknamed(request, CreateRoomBodySchema);
  if ('error' in read) return read.error;
  if (read.hp !== undefined && !HP_CHOICES.includes(read.hp)) return fail(400, 'BAD_HP', 'vida inicial inválida');
  const account = await accountFrom(bearerOf(request), env, Date.now());
  if (await isAccountBlocked(account, env)) return accountBlocked();
  for (let attempt = 0; attempt < ROOM_LIMITS.createAttempts; attempt += 1) {
    const code = generateCode((n) => crypto.getRandomValues(new Uint8Array(n)));
    const result = await env.ROOMS.getByName(code).create(code, read.nickname, read.hp, read.look, account, read.novice);
    if (result.ok) return json(result.value, 201);
    if (result.error === 'BAD_NICKNAME') return badNickname();
  }
  return fail(503, 'UNAVAILABLE', 'não consegui reservar um código, tente de novo');
}

async function joinRoom(request: Request, env: Env, code: string): Promise<Response> {
  const read = await readNicknamed(request, JoinRoomBodySchema);
  if ('error' in read) return read.error;
  const account = await accountFrom(bearerOf(request), env, Date.now());
  if (await isAccountBlocked(account, env)) return accountBlocked();
  const result = await env.ROOMS.getByName(code).join(read.nickname, read.look, account, read.novice);
  if (result.ok) return json(result.value, 200);
  switch (result.error) {
    case 'NOT_FOUND':
      return notFound();
    case 'FULL':
      return fail(409, 'FULL', 'sala cheia');
    case 'BAD_NICKNAME':
      return badNickname();
  }
}

async function roomInfo(env: Env, code: string): Promise<Response> {
  const info = await env.ROOMS.getByName(code).info();
  return info ? json(info, 200) : notFound();
}

/**
 * O que todo upgrade confere antes de chegar a um objeto; `null` se pode seguir. Toda recusa depois do `Upgrade` vira fechamento com
 * código (4029 limite, 4003 origem); só a falta do cabeçalho é um 426 de verdade.
 */
async function refuseUpgrade(request: Request, env: Env, url: URL, limiter: RateLimit, ip: string, code: string): Promise<Response | null> {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return fail(426, 'UPGRADE_REQUIRED', 'esperava um WebSocket');
  }
  // O limite vem antes das outras recusas: todas criam um WebSocketPair, e a de origem ainda escreve uma linha de log.
  if (!(await limiter.limit({ key: ip })).success) return acceptAndClose(CLOSE.LIMITED, 'limite');
  // Sem `Origin` (cliente de terminal) passa: só navegador faz sequestro de WebSocket entre sites.
  const origin = request.headers.get('Origin');
  if (origin !== null && !isOriginAllowed(origin, url.origin, String(env.ALLOWED_ORIGINS ?? ''))) {
    log({ evt: 'protocol.violation', code, kind: 'ORIGIN' });
    return acceptAndClose(CLOSE.AUTH, 'origem');
  }
  return null;
}

/** Upgrade do WebSocket da sala; código que não existe fecha com 4000. */
async function openSocket(request: Request, env: Env, url: URL, rawCode: string, ip: string): Promise<Response> {
  const code = normalizeCode(rawCode);
  const refused = await refuseUpgrade(request, env, url, env.JOIN_LIMITER, ip, code ?? '');
  if (refused) return refused;
  if (code === null) return acceptAndClose(CLOSE.ROOM_GONE, 'sala inexistente');
  return env.ROOMS.getByName(code).fetch(request);
}

/** Upgrade do WebSocket da fila da busca. A localidade vai num cabeçalho interno, e o que o cliente mandou com esse nome é sempre apagado. */
async function openQueue(request: Request, env: Env, url: URL, ip: string): Promise<Response> {
  const refused = await refuseUpgrade(request, env, url, env.QUEUE_LIMITER, ip, '');
  if (refused) return refused;
  const headers = new Headers(request.headers);
  headers.delete(PLACE_HEADER);
  const place = placeFrom(request.cf as IncomingRequestCfProperties | undefined);
  if (place) headers.set(PLACE_HEADER, encodePlace(place));
  return env.QUEUE.getByName(QUEUE_NAME).fetch(new Request(request, { headers }));
}

/**
 * Os contadores da busca, só para o autor. `STATS_TOKEN` é um segredo do Worker (`wrangler secret put`), fora do `wrangler.jsonc` e dos tipos
 * gerados. Sem ele, ou com o token errado, a rota não existe.
 */
async function queueStats(request: Request, env: Env & { STATS_TOKEN?: string }, url: URL, ip: string): Promise<Response> {
  if (!(await env.JOIN_LIMITER.limit({ key: ip })).success) return tooMany();
  const secret = env.STATS_TOKEN;
  const given = bearerOf(request);
  // Pelo hash: a comparação não revela, pelo tempo, quanto do segredo foi acertado.
  if (!secret || !given || (await sha256Hex(given)) !== (await sha256Hex(secret))) return notFound();
  const days = Number(url.searchParams.get('days') ?? '');
  if (!Number.isInteger(days) || days < 1 || days > 60) return fail(400, 'BAD_DAYS', 'days vai de 1 a 60');
  return json(await env.QUEUE.getByName(QUEUE_NAME).stats(days), 200);
}

function bankDown(fn: string, failure: BankFailure): Response {
  logBankFailure(fn, failure);
  return unavailable();
}

/** A última tabela boa: muda raramente, e assim o convidado não custa uma ida ao banco. */
let xp: { table: XpTable; at: number } | null = null;
const XP_TTL_MS = 600_000;

/** Quanto cada fim de partida vale, para dizer ao convidado (progressão, E2). Com o XP desligado, 503. */
async function xpWorth(env: Env, ip: string): Promise<Response> {
  if (!(await env.JOIN_LIMITER.limit({ key: ip })).success) return tooMany();
  const now = Date.now();
  if (!xp || now - xp.at >= XP_TTL_MS) {
    const reply = await xpTable(env);
    if (!reply.ok) return bankDown('xp_table', reply);
    if (!reply.value) return unavailable();
    xp = { table: reply.value, at: now };
  }
  return json(xp.table, 200);
}

/** Reserva o apelido da conta (progressão, E2): aqui se conferem a forma e as palavras, e o banco decide a disputa. */
async function reserveNickname(request: Request, env: Env, ip: string): Promise<Response> {
  if (!(await env.JOIN_LIMITER.limit({ key: ip })).success) return tooMany();
  const read = await readNicknamed(request, NicknameBodySchema);
  if ('error' in read) return read.error;
  const { nickname } = read;
  if (!isNicknameAllowed(nickname)) return fail(400, 'BLOCKED', 'esse apelido não pode');
  const account = await accountFrom(bearerOf(request), env, Date.now());
  if (account === undefined) return noLogin();
  if (await isAccountBlocked(account, env)) return accountBlocked();
  const reply = await claimNickname(account, nickname, env);
  if (!reply.ok) return bankDown('claim_nickname', reply);
  const claim = reply.value;
  if (claim.ok) return json({ nickname: claim.nickname }, 200);
  switch (claim.error) {
    case 'EMPTY':
      return badNickname();
    case 'NO_ACCOUNT':
      return noLogin();
    case 'TAKEN':
      return fail(409, 'TAKEN', 'esse apelido já tem dono');
    case 'TOO_SOON':
      return json({ error: 'TOO_SOON', message: 'ainda não dá para trocar de apelido', until: claim.until }, 409);
  }
}

/** O `signed` do corpo do acesso; `null` se ele não serve. */
async function readSigned(request: Request): Promise<boolean | null> {
  try {
    const body = JSON.parse((await readBody(request)) ?? '') as { signed?: unknown } | null;
    return typeof body?.signed === 'boolean' ? body.signed : null;
  } catch {
    return null;
  }
}

/**
 * Um acesso ao jogo (painel, §6): só o próprio site conta, e só vai ao banco se há conta ou não. É sempre 204, sem dizer se contou e sem esperar
 * o banco. O limite tem chave própria: abrir o jogo não gasta o de entrar em sala.
 */
async function visit(request: Request, env: Env, url: URL, ip: string): Promise<Response> {
  if (request.headers.get('Origin') === url.origin && (await env.JOIN_LIMITER.limit({ key: `visit:${ip}` })).success) {
    const signed = await readSigned(request);
    if (signed !== null) waitUntil(countVisit(signed, env).then((reply) => (reply.ok ? undefined : logBankFailure('count_visit', reply))));
  }
  return new Response(null, { status: 204 });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const ip = request.headers.get('cf-connecting-ip') ?? 'local';

  // Só chega aqui o que não tem arquivo (`wrangler.jsonc`): as rotas da API, os arquivos que faltam e as telas da SPA, que são o `index.html`.
  if (url.pathname.startsWith('/assets/')) return missingFile();
  if (!url.pathname.startsWith('/api/')) return (await invitePage(request, env, url, ip)) ?? env.ASSETS.fetch(request);

  if (url.pathname === '/api/health') {
    return request.method === 'GET' ? json({ ok: true, version: env.VERSION }, 200) : notFound();
  }
  if (url.pathname === '/api/rooms') {
    return request.method === 'POST' ? createRoom(request, env, ip) : notFound();
  }
  if (url.pathname === '/api/nickname') {
    return request.method === 'POST' ? reserveNickname(request, env, ip) : notFound();
  }
  if (url.pathname === '/api/xp') {
    return request.method === 'GET' ? xpWorth(env, ip) : notFound();
  }
  if (url.pathname === '/api/visit') {
    return request.method === 'POST' ? visit(request, env, url, ip) : notFound();
  }
  if (url.pathname === '/api/queue/ws') {
    return request.method === 'GET' ? openQueue(request, env, url, ip) : notFound();
  }
  if (url.pathname === '/api/queue/stats') {
    return request.method === 'GET' ? queueStats(request, env, url, ip) : notFound();
  }
  const match = /^\/api\/rooms\/([^/]+)(?:\/(join|ws))?$/.exec(url.pathname);
  if (!match) return notFound();
  const [, rawCode = '', action] = match;
  const route = action ?? 'info';
  const method = request.method;
  if (!((route === 'join' && method === 'POST') || ((route === 'info' || route === 'ws') && method === 'GET'))) {
    return notFound();
  }

  if (route === 'ws') return openSocket(request, env, url, rawCode, ip);
  if (!(await env.JOIN_LIMITER.limit({ key: ip })).success) return tooMany();
  const code = normalizeCode(rawCode);
  if (code === null) return notFound();
  return route === 'join' ? joinRoom(request, env, code) : roomInfo(env, code);
}
