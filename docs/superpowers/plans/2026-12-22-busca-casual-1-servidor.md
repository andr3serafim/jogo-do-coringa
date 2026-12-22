# Busca casual, etapa 1 (servidor) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement
> this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o servidor forma pares de desconhecidos, entrega a localidade de cada um e abre a partida sem lobby, sem nada visível na web ainda.

**Architecture:**
- Um Durable Object `Queue` único (`getByName('casual')`). A decisão é uma função pura sobre a lista de sockets; o estado de cada pessoa mora no
  anexo do socket dela, e o storage guarda só contadores.
- Com os dois confirmados, a fila pede à `Room` uma sala já com dois assentos e origem `QUEUE`. A sala larga quando os dois conectam, ou fecha
  em 20 s.
- O Worker lê a localidade de `request.cf` e a passa à fila por um cabeçalho interno.

**Tech Stack:** TypeScript no Node ≥ 24.2 sem bundler, Cloudflare Workers e Durable Objects (SQLite, WebSocket Hibernation), Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-busca-casual-design.md` (§4, §5, §6 e "A localidade" da §2.3)

## Global Constraints

- Mensagens, comentários e textos em pt-BR; identificadores em inglês.
- Imports relativos terminam em `.ts`; `import type` para tipos; nada de `enum`, `namespace` ou parameter properties.
- `src/core` é puro: nada de `cloudflare:*`, relógio ou sorteio próprio (`now` e `randomBytes` por parâmetro). `src/worker` é fino.
- Campos novos do registro da sala são **opcionais**. `STATE_SCHEMA`, `RULES_VERSION` e `PROTOCOL_VERSION` não mudam.
- Valores: confirmação **15 s**; busca **3 min**; largada **20 s**; `enter` em **10 s**; sinal velho **90 s**; teto de **200** pessoas;
  **80** salas da busca por dia UTC; **20** entradas por minuto por IP.
- Apelido, IP, localidade e id do navegador nunca vão a log, storage da fila ou contador. A localidade não entra na sala.
- Repositório público: o segredo `STATS_TOKEN` só por `wrangler secret`, nunca em arquivo.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. O deploy é só do autor.
- Branch `feat/busca-servidor` em worktree próprio de caminho curto (o `workerd.exe` precisa caber em 260 caracteres).

## Review Focus

1. **Um dos dois cai entre `found` e `confirm`:** o outro volta à fila na hora, com o instante de entrada dele (Task 3).
2. **A mesma pessoa abre outra aba já pareada:** a aba velha fecha com 4009, e o oponente volta à fila, sem ficar preso ao par morto (Task 3).
3. **O primeiro a chegar à sala não perde a largada:** o `beginGame` de hoje desmarca o `ready` de quem ainda não conectou (Task 2).
4. **Um fecha a página enquanto a sala é criada:** o outro recebe o assento e cai no fechamento de 20 s, nunca numa sala sem fim (Tasks 2 e 5).
5. **Cliente forja o cabeçalho de localidade:** o Worker o substitui sempre, inclusive quando não há localidade a mandar (Task 5).

## Arquivos

| Arquivo | Papel |
|---|---|
| `protocol/src/queue.ts` (novo) | Tipos das mensagens da fila e `Place` |
| `protocol/src/{constants,messages,schemas,index}.ts` | `CLOSE.NO_SHOW`, `RoomMessage.origin`, esquema das mensagens |
| `server/src/core/nickname-filter.ts` (novo) | Filtro de apelidos da busca |
| `server/src/core/place.ts` (novo) | `request.cf` → `Place`, e o cabeçalho |
| `server/src/core/queue-core.ts` (novo) | Todas as decisões da fila |
| `server/src/core/queue-stats.ts` (novo) | Nomes e faixas dos contadores |
| `server/src/core/{types,timers,room-core,lobby,presence,game,views}.ts` | A sala de origem `QUEUE` |
| `server/src/worker/queue.ts` (novo) | Casca do objeto da fila |
| `server/src/worker/{index,router,room}.ts`, `wrangler.jsonc` | Rotas, ligação e aviso da sala à fila |

Todos os caminhos ficam em `packages/`.

---

### Task 0: Worktree e documentos

A spec, o protótipo e os planos das etapas 1, 3 e 4 nasceram sem commit no checkout principal, e um worktree novo não os traz.

- [ ] **Step 1:** criar o worktree com a branch `feat/busca-servidor` a partir da `main` (`superpowers:using-git-worktrees`) e rodar `pnpm install`.
- [ ] **Step 2:** mover para ele `docs/superpowers/specs/2026-12-22-busca-casual-design.md`, a pasta
  `docs/superpowers/specs/2026-12-22-busca-casual-direcoes/` e os três `docs/superpowers/plans/2026-12-22-busca-casual-*.md`, e fazer o commit
  `docs: desenho, protótipo e planos da busca casual`.
- [ ] **Step 3:** `git status --short` no checkout principal → vazio.

---

### Task 1: Protocolo da fila

**Files:**
- Create: `packages/protocol/src/queue.ts`
- Modify: `packages/protocol/src/constants.ts`, `messages.ts`, `schemas.ts`, `index.ts`
- Test: `packages/protocol/test/queue.test.ts`

**Interfaces — Produces:**

```ts
// queue.ts (só tipos; exportado pelo index com `export type *`)
export interface Place { country: string; region?: string; regionCode?: string }
/** `look` ausente = o padrão. Vai no `found` para a web baixar a arte do oponente durante a confirmação. */
export interface QueuePlayer { nickname: string; place?: Place; look?: Look }
export type QueueEndReason = 'NO_ANSWER' | 'TIMEOUT' | 'FULL' | 'DAY_LIMIT' | 'BAD_NICKNAME';
export type QueueClientMessage =
  /** `fresh`: a pessoa tocou em Buscar (conta como busca). Recarga, reconexão e volta automática mandam `false`. */
  | { t: 'enter'; protocol: number; nickname: string; look?: Look; browser: string; fresh: boolean }
  | { t: 'confirm'; match: string };
export type QueueServerMessage =
  /** `retry`: o par anterior falhou, e a pessoa manteve o lugar. */
  | { t: 'waiting'; since: number; endsAt: number; serverNow: number; retry?: true }
  | { t: 'found'; match: string; me: QueuePlayer; opponent: QueuePlayer; deadlineAt: number; serverNow: number }
  | { t: 'seat'; code: string; token: string; playerId: PlayerId }
  | { t: 'ended'; reason: QueueEndReason };
// constants.ts
CLOSE.NO_SHOW = 4010            // também em FINAL_CLOSE_CODES
// messages.ts
export type RoomOrigin = 'QUEUE';
RoomMessage.origin?: RoomOrigin // ausente = sala por link
// schemas.ts
export const QueueClientMessageSchema
export function parseQueueMessage(raw: string): QueueClientMessage | null
```

- [ ] **Step 1: Teste que falha**, em `queue.test.ts`:

```ts
const enter = { t: 'enter', protocol: PROTOCOL_VERSION, nickname: 'Ana', browser: 'a'.repeat(32), fresh: true };
it('aceita enter com e sem aparência, e confirm', () => {
  expect(parseQueueMessage(JSON.stringify(enter))).toEqual(enter);
  const dressed = { ...enter, look: { deck: 'celestial', race: 'real' } };
  expect(parseQueueMessage(JSON.stringify(dressed))).toEqual(dressed);
  expect(parseQueueMessage(JSON.stringify({ t: 'confirm', match: 'abc' }))).toEqual({ t: 'confirm', match: 'abc' });
});
it.each([
  ['json quebrado', '{'],
  ['campo a mais (localidade forjada)', JSON.stringify({ ...enter, place: { country: 'BR' } })],
  ['id do navegador curto', JSON.stringify({ ...enter, browser: 'abc' })],
  ['sem fresh', JSON.stringify({ ...enter, fresh: undefined })],
])('recusa %s', (_name, raw) => expect(parseQueueMessage(raw)).toBeNull());
it('quem não chegou é um fechamento final', () => expect(FINAL_CLOSE_CODES).toContain(CLOSE.NO_SHOW));
```

- [ ] **Step 2:** `pnpm --filter @coringa/protocol exec vitest run test/queue.test.ts` → FAIL (`parseQueueMessage` não existe).
- [ ] **Step 3: Implementar.** `strictObject` em tudo; `browser` casa `/^[A-Za-z0-9-]{16,64}$/`; `nickname` até 64 (a normalização é do núcleo);
  `look` usa o `LookBodySchema`; `match` de 1 a `LIMITS.idLength`. `parseQueueMessage` segue o `parseClientMessage`.
- [ ] **Step 4:** o mesmo comando → PASS. `pnpm typecheck` → sem erros.
- [ ] **Step 5: Commit** `feat(protocol): mensagens da busca casual`.

---

### Task 2: A sala da busca

**Files:**
- Modify: `packages/server/src/core/types.ts`, `timers.ts`, `room-core.ts`, `lobby.ts`, `presence.ts`, `game.ts`, `views.ts`
- Modify: `packages/server/test/core/harness.ts`
- Test: `packages/server/test/core/queue-room.test.ts`

**Interfaces:**
- Consumes: `RoomOrigin`, `CLOSE.NO_SHOW` (Task 1).
- Produces:

```ts
// types.ts
RoomRecord.origin?: RoomOrigin
AgendaItem |= { kind: 'arrival'; at: number }
LogLine 'game.started' e 'game.ended' ganham `origin?: RoomOrigin` (só com a origem `QUEUE`)
export interface MatchedSeat { nickname: string; look?: LookInput }
export interface MatchedRoom { code: string; tokens: Record<SeatId, string> }
// timers.ts
TIMERS.arrivalMs = 20_000
// room-core.ts
createMatched(code: string, seats: readonly [MatchedSeat, MatchedSeat], now: number):
  Promise<CoreResult<MatchedRoom, 'EXISTS' | 'BAD_NICKNAME'>>
// presence.ts: `expire` aceita o motivo 'NO_SHOW' e fecha os sockets com CLOSE.NO_SHOW nesse caso
// harness.ts
static matched(seed?: string): Promise<{ h: Harness; tokens: Record<SeatId, string> }>  // sem socket aberto
```

- [ ] **Step 1: Testes que falham**, em `queue-room.test.ts`, cada um com as duas ordens de chegada quando couber:
  - `larga quando o segundo conecta, sem "pronto"`: com só o p1 autenticado, `status` é `LOBBY`; depois do p2, é `PLAYING`, os dois recebem
    `state`, e a agenda não tem `arrival`.
  - `o primeiro cai e volta antes do segundo`: p1 entra, fecha, volta, p2 entra → `PLAYING`.
  - `ninguém larga em 20 s`: p1 entra, `h.advance(20_000)` → p1 fechado com `{ code: 4010 }`, `h.deleted` é `true`, e não há `wo.applied` no log.
  - `o alarme velho não derruba a partida`: larga em 19 s, `h.advance(5_000)` → segue `PLAYING`.
  - `leave antes da largada`: quem sai fecha com 1000, o outro com 4010, e a sala some.
  - `ready antes da largada` → `error WRONG_STATUS`.
  - `join na sala da busca` → `FULL`.
  - `chat recusado`: na partida, `ack` com `CHAT_UNAVAILABLE`, e o oponente não recebe `chat`.
  - `room`: `origin` é `'QUEUE'` e `chat` está ausente; numa sala de `Harness.playing()`, `origin` está ausente e `chat` é `true`.
  - `revanche`: `playToEnd()`, os dois pedem → `gameNo` 2 em `PLAYING`.
  - `log`: `game.started` e `game.ended` levam `origin: 'QUEUE'`; os da sala por link não têm a chave.
- [ ] **Step 2:** `pnpm --filter @coringa/server exec vitest run test/core/queue-room.test.ts` → FAIL (`createMatched` não existe).
- [ ] **Step 3: Implementar.**
  - `createMatched` gera os dois tokens antes de tocar no registro, como o `create`; `p1` é o primeiro da lista. Agenda: `idleExpiry`,
    `hardExpiry` e `arrival`. Sem `hp` (vale a padrão).
  - Em `lobby.hello`, depois do `markOnline`: na sala `QUEUE` em `LOBBY`, com os dois assentos de `offlineSince === null`, marca `ready` nos dois e
    chama `beginGame(…, 'ready')`. Só então, porque o `beginGame` desmarca o `ready` de quem não tem socket.
  - `beginGame` tira o `arrival` da agenda ao largar.
  - `arrival` vencido, com a sala ainda em `LOBBY`, chama `#expire` com `'NO_SHOW'`; em outro status, não faz nada.
  - Os envios e as recusas dependem só de `record.origin === 'QUEUE'`.
- [ ] **Step 4:** o mesmo comando → PASS. Depois, `pnpm --filter @coringa/server exec vitest run test/core/lobby.test.ts test/core/presence.test.ts
  test/core/room.test.ts` → PASS, sem mudar esses testes. O resto fica para o pre-push e a CI.
- [ ] **Step 5: Commit** `feat(server): sala da busca, que larga sozinha ou fecha em 20 s`.

---

### Task 3: O núcleo da fila

**Files:**
- Create: `packages/server/src/core/queue-core.ts`, `queue-stats.ts`, `nickname-filter.ts`
- Test: `packages/server/test/core/queue-core.test.ts`, `nickname-filter.test.ts`

**Interfaces:**
- Consumes: Task 1; `CoreDeps['randomBytes']`; `normalizeNickname`, `normalizeLook`.
- Produces:

```ts
// queue-core.ts
export const QUEUE = { confirmMs: 15_000, limitMs: 180_000, helloMs: 10_000, staleMs: 90_000, capacity: 200, roomsPerDay: 80 } as const;
export interface QueueEntry {
  nickname: string; look?: Look; place?: Place; browser: string; enteredAt: number;
  match: { id: string; opponentId: string; deadlineAt: number; confirmed: boolean } | null;
}
export interface QueueSocket { socketId: string; connectedAt: number; lastSeenAt: number; entry: QueueEntry | null }
export interface QueueEffects {
  send: { socketId: string; message: QueueServerMessage }[];
  close: { socketId: string; code: number; reason: string }[];
  /** Entradas a regravar no anexo; `null` tira a pessoa da fila. */
  entries: { socketId: string; entry: QueueEntry | null }[];
  /** O par em que os dois confirmaram: a casca cria a sala. O mais antigo na fila é o primeiro. */
  room: { match: string; socketIds: [string, string]; seats: [MatchedSeat, MatchedSeat] } | null;
  alarm: number | null;
  metrics: Metric[];
}
export interface QueueContext { now: number; roomsToday: number; randomBytes: CoreDeps['randomBytes'] }
export function onQueueMessage(sockets: QueueSocket[], socketId: string, raw: string | ArrayBuffer, place: Place | undefined, ctx: QueueContext): QueueEffects
export function onQueueClose(sockets: QueueSocket[], closed: QueueSocket, ctx: QueueContext): QueueEffects  // `sockets` já sem o que fechou
export function onQueueAlarm(sockets: QueueSocket[], ctx: QueueContext): QueueEffects
export type RoomRequest = NonNullable<QueueEffects['room']>;
/**
 * Depois de tentar criar a sala: entrega os assentos, ou devolve à fila quem ainda está, com `room: null`. O assento sai da posição em
 * `request.socketIds`: um dos dois pode ter fechado enquanto a sala era criada.
 */
export function onRoomResult(sockets: QueueSocket[], request: RoomRequest, room: MatchedRoom | null, ctx: QueueContext): QueueEffects
// queue-stats.ts
export type WaitBucket = 'lt10' | 'lt30' | 'lt60' | 'lt120' | 'lt180';
export type Metric = 'search' | 'pair' | 'no_answer' | 'timeout' | 'full' | 'day_limit' | 'room' | 'room_failed' | 'started'
  | 'rematch' | `ended_${OutcomeCause}` | `paired_${WaitBucket}` | `left_${WaitBucket}`;
export function waitBucket(ms: number): WaitBucket
export function hourKey(now: number): string   // '2026-12-22T23', UTC
export function dayKey(now: number): string    // '2026-12-22', UTC
// nickname-filter.ts
export function isNicknameAllowed(nickname: string): boolean
```

- [ ] **Step 1: Testes do filtro que falham:** recusa `merda`, `MERDA`, `m3rda`, `m e r d a` e `vai\u202Eoi`; aceita `Ana`, `Picasso`, `Computador`,
  `João 2º` e `🃏 Coringa`.
- [ ] **Step 2: Implementar `isNicknameAllowed`** e rodar até passar. Recusa `/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/`. Normaliza com caixa
  baixa, NFD sem acentos e `0→o 1→i 3→e 4→a 5→s 7→t @→a $→s`; separa por não letras e compara **palavra inteira**. Se todas as palavras têm uma
  letra, compara também a junção delas. A lista inicial tem palavrões, termos sexuais e ofensas racistas, homofóbicas e capacitistas do pt-BR.
- [ ] **Step 3: Testes da fila que falham.** Um apoio local no arquivo guarda os sockets, aplica `entries` e `close` e anda o relógio pelo
  `alarm`, como o `Harness` faz com a sala.
  - `um só espera`: `waiting` com `since` e `endsAt = since + 180_000`; alarme em `endsAt`.
  - `dois formam par`: os dois recebem `found` com o mesmo `match`, `me` e `opponent` trocados com a localidade e a aparência de cada
    um (sem `look` para quem está no padrão), e `deadlineAt = now + 15_000`.
  - `três na fila`: pareiam os dois mais antigos; o terceiro segue esperando.
  - `os dois confirmam`: `room` com o mais antigo primeiro; com um só, `room` é `null`.
  - `confirm de par velho ou repetido`: nenhum efeito além do alarme.
  - `um não responde em 15 s`: ele recebe `ended NO_ANSWER` e fecha com 1000; o outro recebe `waiting` com `retry: true` e o `since` original, e
    pareia antes de quem entrou depois dele.
  - `nenhum responde`: os dois recebem `ended NO_ANSWER`.
  - `um cai depois do found`: o outro volta a `waiting` na hora, com `retry: true`, mesmo sem ter confirmado.
  - `outra aba do mesmo navegador`: a velha fecha com 4009; se estava pareada, o oponente volta à fila. As duas abas nunca formam par.
  - `sinal de mais de 90 s`: quem **espera** fecha com 4008 ao se tentar formar par, e quem chegou não é pareado com ele. Quem já está pareado
    não é tirado por isso: o prazo de 15 s o cobre.
  - `3 min`: `ended TIMEOUT`. Quem volta de um par falho já depois dos 3 min recebe `TIMEOUT`, e não outra espera.
  - `sem enter em 10 s`: fecha com 4008.
  - `200 na fila`: o 201º recebe `ended FULL`. `roomsToday: 80`: `ended DAY_LIMIT`.
  - `apelido`: inválido ou barrado pelo filtro → `ended BAD_NICKNAME`.
  - `mensagem`: binária fecha com 1003; acima de `LIMITS.frameBytes`, 1009; malformada, `confirm` antes do `enter` ou `enter` repetido, 1008;
    protocolo diferente, 4001.
  - `onRoomResult` com a sala: `seat` com o token certo para cada um, depois fechamento 1000. Com `null`: os dois voltam a `waiting` com o
    `since` original e são pareados de novo com outro `match`.
  - `um some enquanto a sala é criada`: sem o primeiro, o segundo recebe o token de `p2`; com `null` e um só presente, ele volta a `waiting`.
  - `todo ended fecha com 1000`, logo depois da mensagem, para os cinco motivos.
  - `contadores`: `search` só com `fresh: true`; `pair` e um `paired_*` por pessoa na formação; `left_*` em quem desiste esperando;
    `no_answer` por pessoa que deixa o prazo vencer ou cai já pareada; nenhum contador na troca de aba.
- [ ] **Step 4:** `pnpm --filter @coringa/server exec vitest run test/core/queue-core.test.ts` → FAIL.
- [ ] **Step 5: Implementar.** Toda entrada termina na mesma sequência: tirar quem espera com sinal velho, formar todos os pares possíveis por ordem de
  `enteredAt` (empate por `socketId`) e calcular o alarme, que é o menor entre `connectedAt + helloMs` (sem entrada), `enteredAt + limitMs`
  (esperando) e `deadlineAt` (pareado). `match.id` são 16 bytes em base64url.
- [ ] **Step 6:** os dois arquivos de teste → PASS.
- [ ] **Step 7: Commit** `feat(server): núcleo da fila da busca casual`.

---

### Task 4: A localidade

**Files:**
- Create: `packages/server/src/core/place.ts`
- Test: `packages/server/test/core/place.test.ts`

**Interfaces — Produces:**

```ts
export const PLACE_HEADER = 'x-coringa-place';
export function placeFrom(cf: { country?: unknown; region?: unknown; regionCode?: unknown } | undefined): Place | undefined
export function encodePlace(place: Place): string          // encodeURIComponent do JSON: cabeçalho só leva ASCII
export function decodePlace(header: string | null): Place | undefined
```

- [ ] **Step 1: Teste que falha:**

```ts
it.each([
  [{ country: 'BR', region: 'São Paulo', regionCode: 'SP' }, { country: 'BR', region: 'São Paulo', regionCode: 'SP' }],
  [{ country: 'PT' }, { country: 'PT' }],
  [{ country: 'BR', region: '', regionCode: 'SP' }, { country: 'BR', regionCode: 'SP' }],
  [{ country: 'T1' }, undefined],
  [{ country: 'XX' }, undefined],
  [{ region: 'Bahia' }, undefined],
  [undefined, undefined],
])('placeFrom(%j)', (cf, expected) => expect(placeFrom(cf)).toEqual(expected));
it('vai e volta com acento', () => {
  const place = { country: 'BR', region: 'São Paulo', regionCode: 'SP' };
  expect(encodePlace(place)).toMatch(/^[\x20-\x7e]+$/);
  expect(decodePlace(encodePlace(place))).toEqual(place);
});
it('cabeçalho ausente ou quebrado não derruba nada', () => {
  expect(decodePlace(null)).toBeUndefined();
  expect(decodePlace('%7Bquebrado')).toBeUndefined();
});
it('nome de região longo é cortado em 64 caracteres', () =>
  expect(placeFrom({ country: 'BR', region: 'x'.repeat(200) })!.region).toHaveLength(64));
```

- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar; o país precisa casar `/^[A-Z]{2}$/`, menos `XX`. **Step 4:** rodar → PASS.
- [ ] **Step 5: Commit** `feat(server): localidade aproximada pelo país e estado da Cloudflare`.

---

### Task 5: O objeto da fila e as rotas

**Files:**
- Create: `packages/server/src/worker/queue.ts`
- Modify: `packages/server/src/worker/index.ts`, `router.ts`, `room.ts`, `packages/server/wrangler.jsonc`
- Modify: `packages/server/test/worker/helpers.ts`
- Test: `packages/server/test/worker/queue.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 3 e 4.
- Produces:
  - `Room.createMatched(code, seats): Promise<RpcResult<MatchedRoom, 'EXISTS' | 'BAD_NICKNAME'>>`;
  - `Queue.report(metrics: Metric[]): Promise<void>` e `Queue.stats(days: number): Promise<{ hour: string; metric: string; n: number }[]>`;
  - `GET /api/queue/ws` e `GET /api/queue/stats?days=<1 a 60>`.
- `wrangler.jsonc`: ligação `QUEUE` → `Queue`; migração `{ "tag": "v2", "new_sqlite_classes": ["Queue"] }` **depois** da `v1`, que não muda;
  `QUEUE_LIMITER`, `namespace_id` `1003`, 20 por 60 s.

- [ ] **Step 1: Testes que falham**, em `queue.test.ts`. Um `openQueue(headers?)` nos helpers abre `/api/queue/ws` com IP novo. O `afterEach` fecha
  todos os sockets da fila, que é global: um resto parearia com o teste seguinte.
  - `dois desconhecidos chegam à mesa`: `enter`, `found`, `confirm` e `seat` nos dois; abrir a sala com cada token dá `state` nos dois, sem `ready`, e
    `room.origin` é `'QUEUE'`.
  - `hibernação na espera e no par`: `evictAllDurableObjects()` antes do segundo `enter` e outra vez antes dos `confirm`; o par sai igual.
  - `localidade de verdade`: a requisição com `cf: { country: 'BR', region: 'Bahia', regionCode: 'BA' }` faz o `found` do oponente trazê-la. Se o
    ambiente de teste não repassar o `cf`, o caso chama `handle` direto.
  - `localidade forjada`: a requisição leva `x-coringa-place` de `ZZ`; o `found` do oponente não traz `ZZ`.
  - `a sala não guarda a localidade`: o registro em `ROOMS`, lido por `runInDurableObject`, não contém `place`.
  - `um só entra na sala`: com o `arrival` vencido no storage, `runDurableObjectAlarm` fecha quem entrou com 4010.
  - `origem de outro site` fecha com 4003; sem `Upgrade`, 426; a 21ª conexão do mesmo IP em 60 s fecha com 4029.
  - `contadores`: depois do primeiro caso, `stats(1)` tem `search` 2, `pair` 1, `room` 1 e `started` 1. Depois de uma revanche, `started` segue 1 e
    `rematch` é 1.
  - `teto do dia`: com 80 `room` gravados hoje, `enter` devolve `ended DAY_LIMIT`; com os 80 gravados ontem, entra.
  - `stats por HTTP`: sem `STATS_TOKEN`, 404; com ele e sem `Authorization: Bearer <token>` certo, 404; certo, 200.
- [ ] **Step 2:** `pnpm --filter @coringa/server exec vitest run -c vitest.worker.config.ts test/worker/queue.test.ts` → FAIL.
- [ ] **Step 3: Implementar `Queue`**, no molde da `Room`: fila de entradas em série, sockets hibernáveis, auto-resposta de `ping`, anexo
  `{ socketId, connectedAt, lastMessageAt, place?, entry }` e aplicação na ordem `entries`, `send`, `close`, alarme e contadores.
  - Contadores: tabela `stats(hour TEXT, metric TEXT, n INTEGER, PRIMARY KEY (hour, metric))`, com `INSERT … ON CONFLICT DO UPDATE SET n = n + 1`.
    `roomsToday` é a soma de `room` nas horas do `dayKey`. Linhas com mais de 90 dias são apagadas na primeira gravação de cada dia.
  - Sala: até `ROOM_LIMITS.createAttempts` códigos. A chamada fica dentro da entrada em série, e o resultado vai ao `onRoomResult` com o pedido
    original e a lista de sockets **relida**. Erro da `Room` conta como `room_failed` e segue o caminho de `null`.
- [ ] **Step 4: Implementar as rotas e o aviso da sala.**
  - `/api/queue/ws` segue o `openSocket`: 426, limite, origem. A requisição é refeita com o `PLACE_HEADER` **apagado** e só depois posto, se houver
    localidade.
  - `STATS_TOKEN` é lido como opcional, sem `var` de mesmo nome no `wrangler.jsonc` (um segredo não convive com ela). A comparação é entre os
    SHA-256 dos dois textos.
  - Em `Room.#apply`, as linhas `game.started` e `game.ended` com `origin: 'QUEUE'` viram métricas: na partida 1, `started` e
    `ended_<causa>`; nas seguintes, `game.started` vira `rematch`, e `game.ended` não conta. O envio é `ctx.waitUntil(env.QUEUE.getByName('casual').report(…))`, com
    `catch` que só registra o erro: a partida nunca espera nem falha por causa do contador.
- [ ] **Step 5:** o teste novo → PASS. O mesmo comando com `test/worker/http.test.ts test/worker/socket.test.ts` → PASS.
- [ ] **Step 6: Commit** `feat(server): fila da busca casual em /api/queue`.

---

### Task 6: Fechamento

**Files:**
- Modify: `packages/server/CLAUDE.md`, `docs/superpowers/specs/2026-12-22-busca-casual-design.md`

- [ ] **Step 1:** no `CLAUDE.md` do servidor, uma linha para cada regra que não se vê no código: a fila é um objeto global (teste que abre socket
  nela precisa fechá-lo); localidade, apelido e id do navegador nunca vão a log nem storage; `STATS_TOKEN` só por `wrangler secret`.
- [ ] **Step 2:** na spec, trocar o estado para "etapa 1 implementada" e anotar o que tiver mudado.
- [ ] **Step 3:** `git push` da branch (o pre-push roda o `pnpm check`) e PR para a `main`. Esperado: `check` e `e2e` verdes na CI.
- [ ] **Step 4:** no PR, deixar para o autor: criar o segredo com `pnpm --filter @coringa/server exec wrangler secret put STATS_TOKEN`, fazer o deploy
  quando quiser (a rota existe, mas nada na web a usa) e conferir no painel a duração (GB-s) de uma partida real.
