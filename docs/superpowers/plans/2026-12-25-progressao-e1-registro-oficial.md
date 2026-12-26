# E1 da progressão: registro oficial da partida

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o servidor sabe qual conta está em cada cadeira e grava no banco a verdade de cada partida online: resultado, como acabou e os feitos.

**Architecture:** o Worker confere o login sozinho, com a chave pública do Supabase, e a sala guarda só o identificador da conta na cadeira. A partida
conta os feitos a cada passo; no fim, a sala emite um recibo por conta para uma fila de saída própria, no storage dela, e a entrega ao banco sem que
ninguém espere. Se o banco falhar, o alarme da sala tenta de novo por até 7 dias.

**Tech Stack:** Cloudflare Workers e Durable Objects, WebCrypto (ES256), Supabase (Postgres 17, PostgREST), React, Vitest e Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (E1 no §15.3; §3.3, §6, §12.2 a §12.7 e §15.2).

## O que o autor decide

As seis foram aprovadas em 25/12/2026.

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | A chave com que o servidor escreve no banco | Uma chave secreta do Supabase só para o servidor do jogo (`servidor_do_jogo`), guardada no cofre da Cloudflare | É a forma oficial, e dá para trocá-la sem mexer em mais nada. Ela abre o banco inteiro: se vazasse, daria para ler e apagar tudo, por isso só o autor a vê, uma vez |
| 2 | Como o login vai na busca | Na primeira mensagem da conexão, e não em cabeçalho, como o documento previa | O navegador não deixa pôr cabeçalho nessa conexão. No endereço, nunca |
| 3 | Login a menos de 1 minuto de vencer | Esperar até 2 segundos pela renovação e, se ela não vier, mandar o login que há: o servidor decide | Sem a espera, a partida ficaria sem registro. Só acontece com o jogo aberto há muito tempo |
| 4 | O texto novo da `/privacidade` | O da Tarefa 8 | O §12.5 pede, e o texto é do autor |
| 5 | Criar a tabela no banco de verdade | Sim, com cópia de segurança antes e depois | Sem ela não há onde gravar |
| 6 | Guardar a chave **depois** do deploy, com uma partida jogada no meio | Sim | Prova, em produção e sem derrubar nada, que o recibo espera o banco e chega depois |

## O que só o autor faz

1. Marcar as seis decisões e escolher o modo de execução.
2. Pedir o deploy (Tarefa 9, passo 1).
3. Jogar uma partida online com a conta contra um convidado (Tarefa 9, passo 2).
4. Criar a chave no painel do Supabase e colá-la no terminal, sem mostrar a ninguém (Tarefa 9, passo 3).

## Como vai funcionar, na prática

- Nada muda na tela. Quem joga sem conta não nota diferença.
- Vale a conta que estava aberta ao **criar, entrar ou buscar**. Quem entra na conta com a sala já aberta joga aquela sala como convidado, inclusive a
  revanche.
- Conta contra conta grava dois recibos; conta contra convidado, um; a mesma conta dos dois lados, nenhum; convidado contra convidado, nenhum.
- A contagem começa no deploy da E1. O que foi jogado antes não entra.
- O treino não grava recibo.

## Global Constraints

- Só o projeto `ixzazahwpjkhyhbemieo`. A referência é conferida antes de cada comando.
- Repositório público: nenhuma chave, senha, e-mail, token ou identificador de conta em arquivo, log ou commit. A chave é `SUPABASE_SECRET_KEY`, só por
  `wrangler secret put`; o Claude nunca a vê.
- O identificador da conta nunca vai a log, mensagem de erro, `room`, `found`, `info` nem `replay`.
- Login ausente, vencido, inválido ou grande demais é **convidado**, nunca erro.
- Nada na mesa, no menu ou no fim da partida espera o banco.
- `src/core` do servidor segue puro: `now` e sorteio por parâmetro.
- Campos novos são opcionais: `PROTOCOL_VERSION`, `STATE_SCHEMA` e `RULES_VERSION` não sobem.
- Nada de XP, nível, tela ou pet. O que está marcado **[A]** não muda sem o autor.
- JavaScript inicial ≤ 205 KB gzip. A web nunca importa `@coringa/protocol/schemas`.
- Nunca `--no-verify`. Localmente, só o arquivo de teste da tarefa; as suítes ficam na CI. Advisor antes de cada push de PR.
- Deploy só a pedido, com `pnpm deploy:server`. Nunca `pnpm deploy`.

## Review Focus

1. **O banco demora e os dois pedem revanche:** a revanche começa na hora, e o recibo da partida anterior não se perde nem se mistura com o da nova
   (Tarefa 6).
2. **A sala expira, ou um deploy a reinicia, com recibo esperando:** a sala some, e o recibo fica até ser entregue (Tarefa 6).
3. **O mesmo código de sala sorteado de novo:** a partida 1 da sala nova não é tomada por repetida da antiga (Tarefa 5).
4. **Uma das contas foi excluída antes de o recibo chegar:** o da conta excluída é descartado; o do adversário entra sem apontar para ninguém e sem
   parecer jogo contra convidado (Tarefa 1).
5. **O Supabase troca a chave de assinatura do login:** o servidor busca a nova sozinho; ninguém vira convidado em silêncio (Tarefa 3).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `supabase/migrations/<n>_recibos.sql` | Tabela, função que grava e permissões |
| `packages/server/src/core/login.ts` (novo) | Confere o token: puro, sem rede |
| `packages/server/src/worker/login-keys.ts` (novo) | As chaves públicas: a fixa e a busca da nova |
| `packages/server/src/core/feats.ts` (novo) | Conta os feitos e acha o golpe final a partir dos eventos |
| `packages/server/src/core/receipts.ts` (novo) | Monta os recibos de uma partida acabada |
| `packages/server/src/core/outbox.ts` (novo) | A fila de saída: prazo, espera e descarte |
| `packages/server/src/worker/bank.ts` (novo) | A chamada ao banco |
| `core/{types,effects,game,room-core,queue-core}.ts`, `worker/{room,queue,router}.ts` | Levam a conta à cadeira e os recibos à fila de saída |
| `packages/protocol/src/{constants,queue,schemas,client}.ts` | O campo `login` na busca e o cabeçalho ao criar e entrar |
| `packages/web/src/app/{account,room-api,queue-api,App}.ts(x)`, `model/{account,queue-session}.ts`, `ui/screens/{Search,Privacy}.tsx` | Mandam o login; o texto da privacidade |

---

# PR 1: banco e servidor (branch `feat/registro-oficial`)

### Task 1: a tabela dos recibos

**Files:** Create `supabase/migrations/<número do banco>_recibos.sql`; Modify `supabase/LEIAME.md`.

**Interfaces — Produces:** `POST /rest/v1/rpc/record_receipt` com `{ "receipt": <Receipt da Tarefa 5> }`. Devolve 2xx quando gravou, quando já existia e
quando a conta não existe mais.

**A tabela `private.receipts`** (fora da API; RLS ligada, sem nenhuma regra; `revoke all` de `public`, `anon`, `authenticated` e `service_role`):

| Coluna | Tipo e regra |
|---|---|
| `account` | `uuid not null`, `auth.users`, `on delete cascade` |
| `room` | `text not null`: código e instante de criação da sala |
| `game_no` | `int not null` |
| `opponent` | `uuid`, `auth.users`, `on delete set null`, com índice |
| `against_guest` | `boolean not null`: decidido no fim da partida, não muda se a conta do adversário for excluída |
| `origin` | `INVITE` ou `QUEUE` |
| `hp`, `hp_left`, `rounds`, `rules_version` | `int not null`, ≥ 0 |
| `result` | `WIN`, `LOSS` ou `NONE` |
| `cause` | `NORMAL`, `CONCEDE`, `RECONNECT_TIMEOUT`, `AFK` ou `ABANDONED` |
| `final_blow` | `ATTACK`, `ABSOLUTE_ATTACK`, `REFLECT`, `EXODIA` ou nulo |
| `left_by` | `SELF`, `OPPONENT` ou nulo |
| `started_at`, `ended_at` | `timestamptz not null`, do relógio do servidor do jogo; a duração é a diferença |
| `received_at` | `timestamptz not null default now()` |
| `look` | `jsonb`, nulo na aparência padrão |
| `feats` | `jsonb not null`, objeto de até 4 KB |

Chave primária `(account, room, game_no)`. Sem coluna de pet: ela chega com a E8.

**A função:** `private.save_receipt(receipt jsonb)` (`security definer`, `set search_path = ''`) e a casca `public.record_receipt(receipt jsonb)`
(`security invoker`), no padrão das migrações do repositório. `execute` nas duas só para `service_role`, que ganha `usage` no esquema `private`. Insere
com `on conflict do nothing`; se a conta não existe em `auth.users`, volta sem gravar; se o adversário não existe, grava `opponent` nulo com
`against_guest` falso. `against_guest` é `true` só quando o recibo chega com `opponent` nulo.

- [x] **Step 1:** escrever a migração e a prova, numa transação que termina em `rollback`, com contas de mentira. A prova confere:
  - `anon` e `authenticated` recebem `42501` ao chamar a função e ao ler a tabela; `service_role` grava e não lê a tabela direto;
  - o mesmo recibo duas vezes deixa uma linha; a mesma sala e partida com outra conta deixa duas;
  - conta que não existe: nenhuma linha e nenhum erro; adversário que não existe: `opponent` nulo e `against_guest` falso;
  - excluir a conta apaga os recibos dela; o do adversário fica com `opponent` nulo e `against_guest` falso;
  - `cause` desconhecida e `feats` que não é objeto são recusados com `23514`.
- [x] **Step 2:** rodar a prova no projeto `ixzazahwpjkhyhbemieo` e conferir que nada ficou (`private.receipts` não existe depois do `rollback`).
- [x] **Step 3:** commit e push da branch; `gh workflow run testes.yml -f branch=feat/registro-oficial --repo andr3serafim/jogo-do-coringa-copias`.
  Esperado: verde. Depois `gh workflow run copia.yml --repo …`. Esperado: verde, com a data de hoje.
- [x] **Step 4:** aplicar a migração, renomear o arquivo com o número que o banco deu e rodar `get_advisors` (segurança). Esperado: nenhum aviso novo
  além de "RLS ligada sem regra" em `private.receipts`, que é de propósito.
- [x] **Step 5:** outra `copia.yml` e, com ela verde, `ensaio.yml`. Esperado: verdes.
- [x] **Step 6:** `supabase/LEIAME.md`: o que é a tabela, quem grava, que a chave `servidor_do_jogo` mora só na Cloudflare e como trocá-la. Commit.

### Task 2: conferir o login

**Files:** Create `packages/server/src/core/login.ts`; Modify `packages/protocol/src/constants.ts`; Test `packages/server/test/core/login.test.ts`.

**Interfaces — Produces:**
- `LIMITS.loginBytes = 3072` (cabe no frame de 4096 com o resto do `enter`).
- `interface LoginKey { kid: string; x: string; y: string }`
- `type LoginRefusal = 'TOO_BIG' | 'FORM' | 'KEY' | 'SIGNATURE' | 'CLAIMS' | 'EXPIRED'`
- `type LoginCheck = { ok: true; account: string } | { ok: false; reason: LoginRefusal }`
- `checkLogin(token: string, keys: readonly LoginKey[], issuer: string, now: number): Promise<LoginCheck>`: nunca lança.

Ordem: tamanho, três partes em base64url com JSON válido, `alg` igual a `ES256`, `kid` em `keys`, assinatura (WebCrypto, P-256), `iss` igual a `issuer`,
`aud` e `role` iguais a `authenticated`, `is_anonymous` diferente de `true`, `sub` UUID, `exp` no futuro.

- [ ] **Step 1:** teste com um par de chaves gerado na hora (nenhuma chave privada no repositório), um caso por linha:
  token bom → `{ ok: true, account }`; `''`, `'e30.e30.e2e'` (o do E2E) e texto solto → `FORM`; `alg: 'none'` e `alg: 'HS256'` → `FORM`; 3073 bytes →
  `TOO_BIG`; `kid` desconhecido → `KEY`; corpo trocado depois de assinar → `SIGNATURE`; `iss` de outro projeto, `role: 'anon'`, `is_anonymous: true` e `sub`
  que não é UUID → `CLAIMS`; `exp` igual a agora → `EXPIRED`.
- [ ] **Step 2:** `pnpm --filter @coringa/server exec vitest run test/core/login.test.ts`. Esperado: falha, sem o módulo.
- [ ] **Step 3:** implementar. **Step 4:** rodar de novo. Esperado: passa. **Step 5:** commit.

### Task 3: a conta na cadeira

**Files:** Create `packages/server/src/worker/login-keys.ts`; Modify `packages/protocol/src/{queue,schemas}.ts`,
`packages/server/src/core/{types,room-core,queue-core}.ts`, `packages/server/src/worker/{router,queue,room}.ts`, `packages/server/wrangler.jsonc`,
`packages/server/vitest.worker.config.ts`; Test `test/core/{room,queue-core,queue-room,assets-config}.test.ts`, `test/worker/login.test.ts`.

**Interfaces:**
- Consumes: `checkLogin`, `LoginKey`, `LoginRefusal`.
- Produces:
  - `SeatRecord.account?: string`, `MatchedSeat.account?: string`, `QueueEntry.account?: string` (a chave falta no convidado).
  - `RoomCore.create(code, nickname, now, hp?, look?, account?)` e `join(nickname, sockets, now, look?, account?)`; os RPC da `Room` ganham o mesmo último
    parâmetro.
  - `enter` da fila com `login?: string`; no esquema, texto opcional **sem** teto próprio (o frame já limita): login grande vira convidado, e não
    conexão fechada.
  - `loginOf(raw: string | ArrayBuffer): string | null` em `queue-core.ts` e `onQueueMessage(sockets, socketId, raw, place, ctx, account?: string)`.
  - `accountFrom(token: string | null, env: Env, now: number): Promise<string | undefined>` em `login-keys.ts`: usa as chaves fixas; com `KEY`, busca o
    JWKS do projeto (prazo de 2 s, no máximo uma vez a cada 5 minutos por instância) e confere de novo; recusa vai ao log como
    `{ evt: 'login.refused', reason }`, sem mais nada.
  - Vars `SUPABASE_URL` e `LOGIN_KEYS` (JSON com a chave pública atual, `kid` `cd38208b-a0c8-4955-8c3d-9acb24931dd3`) no `wrangler.jsonc`. O emissor é
    `${SUPABASE_URL}/auth/v1`.

A fixa evita a rede ao entrar na sala e mantém o login funcionando com o Supabase fora do ar. Na fila, o login é conferido **antes** da entrada em série
(`#enter`): ela é uma só para todo mundo.

- [ ] **Step 1:** testes do núcleo:
  - `create`, `join` e `createMatched` guardam a conta de cada um; a revanche a mantém; sem conta, a chave não existe na cadeira;
  - **nenhuma** mensagem (`room`, `state`, `replay`, `found`, `waiting`), resposta de `info()` ou linha de log contém o identificador, numa partida
    inteira entre duas contas, da busca ao fim (procurar o UUID no `JSON.stringify` de tudo o que o `Harness` juntou);
  - `loginOf` devolve o campo do `enter` e `null` para o resto; `enter` sem `login` segue igual ao de hoje;
  - `SUPABASE_URL` do `wrangler.jsonc` é a mesma da web (`assets-config.test.ts`).
- [ ] **Step 2:** testes do Worker, com `SUPABASE_URL` de mentira e um par de chaves criado na configuração do Vitest e entregue por `miniflare.bindings`:
  - criar e entrar com `Authorization: Bearer <token bom>` → 201 e 200, e a cadeira tem a conta (`runInDurableObject`);
  - com token vencido, torto ou de 4 KB → 201 do mesmo jeito, sem conta;
  - pela fila, o par formado leva as duas contas à sala;
  - `kid` novo: a primeira conferência busca o JWKS e aceita; com o JWKS fora do ar, convidado; dez seguidas fazem uma busca só.

  O primeiro destes testes também prova que trocar o `fetch` global vale para o Worker e para o Durable Object. Se não valer, usar o `outboundService` do
  Miniflare na mesma configuração.
- [ ] **Step 3:** rodar os arquivos da tarefa. Esperado: falham. **Step 4:** implementar. **Step 5:** rodar. Esperado: passam, e os antigos também.
  **Step 6:** commit.

### Task 4: contar os feitos

**Files:** Create `packages/server/src/core/feats.ts`; Modify `packages/server/src/core/{types,game}.ts`; Test `test/core/feats.test.ts`.

**Interfaces — Produces:**
- `interface Feats`, todos números:

| Campo | Conta | Evento |
|---|---|---|
| `quads` | Quadras formadas | `QuadFormed` |
| `steals` | Numéricas roubadas | `CardStolen` |
| `buffSteals` | Roubos S+ | `BuffStolen` |
| `traps` | Armadilhas | `TrapUsed` |
| `sacrifices` | Sacrifícios | `Sacrificed` |
| `reflects`, `reflectedDamage` | Ataques devolvidos e o dano deles, para o `owner` | `ReflectTriggered` |
| `devastations` | Fileiras do adversário devastadas por mim | `RowDevastated` do outro, `reflected` falso |
| `reflectedDevastations` | Fileiras que ele perdeu porque devolvi a Devastação | `RowDevastated` do outro, `reflected` verdadeiro |
| `absoluteAttacks` | Ataques Absolutos feitos, mesmo os devolvidos | `AbsoluteAttack` |
| `absoluteDefenses` | Defesas Absolutas | `AbsoluteDefenseStarted` |
| `resurrections`, `specialResurrections` | Numéricas; especiais que ficaram ou foram usadas (`RETURNED` não conta) | `Resurrected`, `SpecialResurrected` |
| `mausoleums` | Ativações do Mausoléu | `MausoleumActivated` |
| `luckSlots` | Slots girados com carta | `LuckSlotDrawn` |
| `extraDrawsEarned`, `extraDraws` | Compras extras ganhas e usadas | `ExtraDrawEarned`, `ExtraDrawn` |
| `lowestHp` | Menor vida depois de cada passo, nunca abaixo de 0 | estado |
| `largestDeficit` | Maior distância atrás do adversário depois de cada passo | estado |

- `type SeatFeats = Record<SeatId, Feats>`; `emptyFeats(hp: number): Feats`; `countFeats(feats: SeatFeats, events: readonly GameEvent[], state: GameState): void`.
- `type FinalBlow = 'ATTACK' | 'ABSOLUTE_ATTACK' | 'REFLECT' | 'EXODIA'`; `finalBlowOf(result: GameResult, events: readonly GameEvent[]): FinalBlow | null`: `EXODIA`
  pelo motivo; com `HP`, `ReflectTriggered` vale mais que `AbsoluteAttack`, que vale mais que `DamageDealt`; com `FORFEIT`, nulo.
- `GameRecord.feats?: SeatFeats` e `GameRecord.finalBlow?: FinalBlow`. Opcionais: uma partida que já corria no deploy não os tem, nem conta na cadeira.

`RowDevastated.player` é **quem perdeu** a fileira. `startGame` cria os contadores; `commitStep` conta depois de trocar o estado e antes de `finishGame`.

- [ ] **Step 1:** testes: um por linha da tabela, com o evento escrito à mão e a conta caindo no jogador certo; `lowestHp` para em 0 com vida −30;
  `largestDeficit` guarda o maior e não diminui na virada; os quatro golpes finais, com o Ataque Absoluto devolvido saindo `REFLECT`; uma partida inteira de
  robôs pelo `Harness` em que a soma dos contadores bate com a contagem direta dos eventos do replay.
- [ ] **Step 2:** rodar `test/core/feats.test.ts`. Esperado: falha. **Step 3:** implementar. **Step 4:** rodar com `test/core/game.test.ts`. Esperado: passam.
  **Step 5:** commit.

### Task 5: o recibo

**Files:** Create `packages/server/src/core/receipts.ts`; Modify `packages/server/src/core/{types,effects,room-core}.ts`; Test `test/core/receipts.test.ts`.

**Interfaces:**
- Consumes: `Feats`, `FinalBlow`, `SeatRecord.account`.
- Produces:

```ts
export interface Receipt {
  account: string;
  /** `null`: convidado. */
  opponent: string | null;
  /** `<código>-<createdAt da sala>`: o código pode ser sorteado de novo. */
  room: string;
  gameNo: number;
  origin: 'INVITE' | 'QUEUE';
  hp: number;
  result: 'WIN' | 'LOSS' | 'NONE';
  cause: OutcomeCause;
  finalBlow: FinalBlow | null;
  hpLeft: number;
  leftBy: 'SELF' | 'OPPONENT' | null;
  rounds: number;
  startedAt: number;
  endedAt: number;
  rulesVersion: number;
  look: Look | null;
  feats: Feats;
}
```

- `receiptsOf(record: RoomRecord): Receipt[]` e `Effects.receipts: Receipt[]`, vazio em `emptyEffects` e somado em `mergeEffects`. Só `#announceEnd` o
  preenche: é por onde passam os três caminhos do fim (jogada, alarme e expiração).

- [ ] **Step 1:** testes, um por linha do "Pronto quando" e do §3.3:
  - conta × conta → 2, cada um com o outro em `opponent`; conta × convidado → 1, com `opponent` nulo; a mesma conta dos dois lados → 0; dois convidados → 0;
  - `NORMAL` por vida, Reflect, Ataque Absoluto e Juízo Final: `WIN` e `LOSS`, `leftBy` nulo, `finalBlow` certo, `hpLeft` 0 em quem perdeu por vida;
  - `CONCEDE`, `AFK` e `RECONNECT_TIMEOUT`: quem saiu tem `LOSS` e `SELF`; quem ficou, `WIN` e `OPPONENT`; `finalBlow` nulo;
  - `ABANDONED` (os dois fora; os dois com 3 estouros; o teto de 24 h no meio da partida): `NONE`, `leftBy` nulo;
  - a revanche sai com `gameNo` 2 e feitos zerados; duas salas com o mesmo código e `createdAt` diferente têm `room` diferente;
  - cada partida emite os recibos uma vez só, mesmo com o alarme repetido.
- [ ] **Step 2:** rodar. Esperado: falha. **Step 3:** implementar. **Step 4:** rodar. Esperado: passa. **Step 5:** commit.

### Task 6: a fila de saída e a entrega

**Files:** Create `packages/server/src/core/outbox.ts`, `packages/server/src/worker/bank.ts`; Modify `packages/server/src/worker/room.ts`,
`packages/server/src/core/types.ts` (as linhas de log); Test `test/core/outbox.test.ts`, `test/worker/receipts.test.ts`.

**Interfaces:**
- Consumes: `Receipt`, `Effects.receipts`, `record_receipt` da Tarefa 1.
- Produces:
  - `interface Pending { receipt: Receipt; attempts: number; nextAt: number; expiresAt: number }`
  - `RETRY_MS = [10_000, 60_000, 300_000, 1_800_000, 3_600_000]` (a última se repete) e `KEEP_MS = 7 * 86_400_000`
  - `enqueue(outbox: Pending[], receipts: Receipt[], now: number): Pending[]`: ignora o que já está nela (sala, partida e conta).
  - `takeDue(outbox: Pending[], now: number): { outbox: Pending[]; due: Receipt[]; expired: number }`: soma a tentativa e marca a próxima **antes** do
    envio, então uma instância que morre no meio tenta de novo sozinha.
  - `settle(outbox: Pending[], receipt: Receipt): Pending[]` e `nextAt(outbox: Pending[]): number | null`
  - `deliver(receipt: Receipt, env: Env): Promise<{ ok: true } | { ok: false; status: number; code?: string }>` em `bank.ts`: `POST` com `apikey`, prazo de
    8 s, nunca lança. Sem a chave, `status: 0` e `code: 'NO_KEY'`.
  - Logs `{ evt: 'receipt.failed', code, gameNo, status, reason? }` e `{ evt: 'receipt.dropped', code, gameNo }`. Só o código do erro do banco (`23503`…):
    o texto dele pode trazer a conta.

**Na sala:**
- A fila mora na chave `outbox`, fora das quatro do registro, gravada no mesmo lote síncrono do fim da partida.
- `deleteAll` com recibo esperando apaga só as chaves da sala. Quando o último é entregue e não há mais sala, aí sim apaga tudo.
- O alarme da plataforma é o menor entre o da sala e o da fila. `alarm()` atende os dois.
- A entrega corre em `waitUntil`, fora da fila de entradas (`#enter`), e só volta a ela para dar baixa.
- Qualquer resposta 2xx dá baixa. Todo o resto espera a próxima, inclusive 401 e 404: chave errada ou migração faltando se consertam em 7 dias.

- [ ] **Step 1:** testes da fila pura: a sequência de esperas; o que venceu os 7 dias sai e conta em `expired`; enfileirar de novo não duplica; `nextAt` é o menor.
- [ ] **Step 2:** testes do Worker, com o banco de mentira:
  - no ar: a partida acaba, chegam dois `POST` com o corpo do `Receipt`, e a chave `outbox` some;
  - fora do ar (500, prazo estourado e sem chave): o `room` com o desfecho chega aos dois na hora; depois do alarme, com o banco de volta, o recibo chega uma vez;
  - revanche pedida com a entrega pendurada: a partida 2 começa sem esperar, e no fim chegam os recibos das duas;
  - sala que expira com recibo esperando: `info()` devolve `null`, criar de novo no mesmo código funciona, e o recibo antigo chega;
  - troca de `STATE_SCHEMA` com recibo esperando: a sala é encerrada, e o recibo chega;
  - nenhuma linha do console tem o UUID das contas, mesmo quando o banco devolve um erro que o traz.
- [ ] **Step 3:** rodar. Esperado: falham. **Step 4:** implementar. **Step 5:** rodar com `test/worker/socket.test.ts`. Esperado: passam. **Step 6:** commit.

### Task 7: fechar o PR 1

- [ ] **Step 1:** `packages/server/CLAUDE.md`: a conta na cadeira e onde ela nunca aparece; `SUPABASE_SECRET_KEY`; a fila de saída; mudou o formato do recibo, a
  função do banco precisa aceitar o antigo por 7 dias. Na spec, o §15.3 passa a dizer que na busca o login vai na primeira mensagem, e o §12.4, que "Sala"
  leva o instante de criação.
- [ ] **Step 2:** advisor; push; PR para a `main`. Esperado: `check` e `e2e` verdes. Merge (squash).

Sem o PR 2 nada é gravado: nenhum navegador manda o login. Por isso a `/privacidade` muda lá.

---

# PR 2: a web manda o login (branch `feat/registro-web`)

### Task 8: o login em cada pedido e a `/privacidade`

**Files:** Modify `packages/protocol/src/client.ts`, `packages/web/src/model/{account,queue-session}.ts`, `packages/web/src/app/{account,room-api,queue-api}.ts`,
`packages/web/src/app/App.tsx`, `packages/web/src/ui/screens/{Search,Privacy}.tsx`, `packages/web/CLAUDE.md`; Test `packages/protocol` (cliente),
`packages/web/test/model/{account,queue-session}.test.ts`, `packages/web/test/app/account-controller.test.ts`, `packages/web/e2e/conta.spec.ts`.

**Interfaces — Produces:**
- `createRoom(server, nickname, fetchImpl?, hp?, look?, login?)` e `joinRoom(server, code, nickname, fetchImpl?, look?, login?)`: com `login`, o cabeçalho
  `authorization: Bearer <login>`; sem ele, o pedido de hoje.
- `readLogin(store: KeyValueStore): { token: string; expiresAt: number } | null` em `model/account.ts`.
- `AccountController.login(): Promise<string | null>`: convidado → `null` na hora; faltando mais de 60 s → o guardado, sem rede; senão renova, com prazo de 2 s,
  e relê; falhou ou demorou → o que há, e o servidor decide; passou de `LIMITS.loginBytes` → `null`. Nunca rejeita.
- `createRoomApi({ …, login? })` e `createQueueApi({ …, login? })`, com `login?: () => Promise<string | null>`; `QueueSessionDeps.login?` igual, lido a cada
  `enter`, inclusive na reconexão. Sem `login`, o `enter` sai no `onopen`, como hoje.

- [ ] **Step 1:** testes:
  - convidado: `login()` é `null`, sem chamar o serviço de contas; token com 61 s → ele mesmo, sem rede; com 59 s → renova e devolve o novo; a renovação que
    demora 2 s ou falha → o que há; token de 3073 bytes → `null`;
  - `createRoom` e `joinRoom` mandam o cabeçalho só com login; o corpo é igual nos dois casos;
  - a busca: o `enter` leva `login`; se a conexão cai enquanto o login é renovado, nada é mandado na conexão morta e a nova manda o seu; `takeFresh` é gasto uma
    vez só;
  - E2E em `conta.spec.ts`: quem está na conta cria a sala com o cabeçalho e joga normalmente, mesmo com o login recusado pelo servidor.
- [ ] **Step 2:** rodar os arquivos de teste da tarefa. Esperado: falham. **Step 3:** implementar. **Step 4:** rodar. Esperado: passam.
- [ ] **Step 5:** `/privacidade`, com o texto que o autor aprovar:
  - **O que guardamos**, parágrafo novo: "De cada partida online que você joga com a conta, guardamos também um registro: contra quem foi, o resultado, como
    acabou, quando foi, quanto durou, a aparência que você usou e o que você fez nela, como quadras, roubos e Armadilhas."
  - **Para quê**, frase nova: "O registro das partidas vai servir para os níveis e as conquistas."
  - **Quem vê**, frase nova: "O registro das partidas, por enquanto, só quem administra o jogo vê."
  - **Onde fica**, parágrafo novo: "Se o serviço das contas estiver fora do ar, o registro da partida espera no servidor do jogo, na Cloudflare, por até
    7 dias."
  - **Como apagar**, parágrafo novo: "Apagar as “Partidas anteriores” não apaga o registro delas: ele só sai com a conta. No registro de quem jogou com você, a
    partida continua, sem dizer que era você."
- [ ] **Step 6:** `packages/web/CLAUDE.md`: quem fala com o servidor do jogo recebe o login por `login()`, nunca lê o token direto. Commit.
- [ ] **Step 7:** advisor; push; PR para a `main`, com imagem da `/privacidade` no PC e no celular. Esperado: `check` e `e2e` verdes. Merge (squash).

### Task 9: pôr no ar e provar

- [ ] **Step 1 (autor pede o deploy):** conferir que `/api/health` não mudou no meio e que não há outro deploy correndo; `pnpm deploy:server`. Esperado:
  `/api/health` com o commit da `main`.
- [ ] **Step 2 (autor joga):** uma partida online até o fim, com a conta, contra um convidado em janela anônima. Esperado: tudo igual a antes; no log,
  `receipt.failed` com `NO_KEY`; em `private.receipts`, zero linhas.
- [ ] **Step 3 (autor guarda a chave):** no painel do Supabase, em **Settings → API keys**, criar a chave secreta `servidor_do_jogo`; no terminal, na pasta
  `packages/server`, `pnpm exec wrangler secret put SUPABASE_SECRET_KEY` e colar. Fazer sem ninguém jogando: o servidor reinicia, e as mesas reconectam.
- [ ] **Step 4:** em até 1 hora, conferir por contagens, sem mostrar identificadores: uma linha, `against_guest` verdadeiro, com o resultado, a causa, a vida e os
  feitos da partida do passo 2. É a prova do "o recibo chega depois".
- [ ] **Step 5 (autor joga de novo):** uma partida em que o convidado desiste. Esperado: a segunda linha em segundos, `CONCEDE` e `OPPONENT`.
- [ ] **Step 6:** procurar o identificador da conta nos logs do Worker desde o deploy. Esperado: nenhuma ocorrência.
- [ ] **Step 7:** apagar worktrees e branches; marcar a E1 como feita na spec e as etapas deste plano no PR de documentos que fecha a E0 (a partir de 31/12).

Conta contra conta e a mesma conta dos dois lados ficam provadas pelos testes. Se houver uma segunda conta à mão, uma partida entre as duas confirma em
produção.
