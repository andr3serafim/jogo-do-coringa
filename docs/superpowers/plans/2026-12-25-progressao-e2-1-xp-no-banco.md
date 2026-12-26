# E2 da progressão, entrega 1: XP, nível e apelido no banco

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o banco transforma cada recibo em XP e nível, com os limites do dia, e o servidor do jogo sabe o nível e o apelido oficial de quem está na
conta. Nada aparece na tela ainda.

**Architecture:** cada recibo ganha uma linha num extrato de XP, mesmo quando vale zero. Recibo sem linha está pendente, e uma função só,
`apply_pending`, resolve os pendentes de uma conta. É ela que cobre o retroativo da E1, o XP desligado e a conta que falhou, sem nunca perder o
recibo. O servidor do jogo busca o nível em segundo plano ao montar a cadeira, e ninguém espera por ele.

**Tech Stack:** Supabase (Postgres 17, PostgREST), PGlite nos testes, Cloudflare Workers e Durable Objects, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (E2 no §15.3; §3, §7, §12.2 a §12.7, §15.2 e Anexo A).

## O mapa da E2

| Entrega | O que põe no ar | Plano |
|---|---|---|
| **1. Banco e servidor** | Régua do §3, limites, punição (desligada), perfil, apelido único, nível na sala | Este |
| **2. Telas** | Jornada, XP no fim, nível no avatar e na abertura, aviso a quem saiu, convite ao convidado, escolha do apelido. Liga a punição | Próprio, depois do protótipo aprovado |
| **3. Treino** | XP do treino. O banco já fica pronto na entrega 1 | Junto do plano da entrega 2, num PR separado |

## O que o autor decide

O autor aprovou as dez em 25/12/2026.

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | Quando sair da partida começa a custar XP | Só quando as telas da entrega 2 estiverem no ar | Antes disso, a pessoa perderia XP sem ver por quê |
| 2 | Avisar do custo antes de desistir | Sim: a confirmação do "Desistir" diz quanto XP a pessoa perde (entrega 2) | A spec só avisa depois, quando já não dá para voltar atrás |
| 3 | O que é apelido igual | O que a spec diz: caixa, acento e espaço não diferenciam. "Duda" e "Duda." são dois apelidos, e só com emoji pode | Barrar pontuação recusaria apelidos que hoje valem |
| 4 | O apelido já é de outra conta | O jogo pede outro antes de jogar online. Com o banco fora do ar, joga-se com o que foi digitado | A partida nunca espera o banco |
| 5 | A troca a cada 30 dias | A primeira escolha não conta como troca, e mudar só caixa ou acento também não | "duda" virar "Duda" não tira o nome de ninguém |
| 6 | O nível do outro na abertura | Se o banco demorar, a abertura sai sem ele | Mesma razão da 4 |
| 7 | "Quanto teria valido", para o convidado | O número vem do servidor do jogo. No treino, só o convite, sem número | O navegador do convidado continua sem falar com o serviço das contas |
| 8 | Código de amigo, título e moldura em uso | Ficam para a E6, a E4 e a E5 | O §12.3 os lista na E2, mas nada os usaria até lá |
| 9 | O texto novo da `/privacidade` | O da Tarefa 7 | O texto é do autor |
| 10 | Criar as tabelas no banco de verdade | Sim, com cópia de segurança antes e depois | Sem elas não há onde guardar |

## O que só o autor faz

1. Marcar as decisões e escolher o modo de execução.
2. Autorizar os merges, pedir o deploy e jogar a partida da Tarefa 8.

## Global Constraints

- Só o projeto `ixzazahwpjkhyhbemieo`. A referência é conferida antes de cada comando.
- Repositório público: nenhuma chave, senha, e-mail, token ou identificador de conta em arquivo, log ou commit.
- O identificador da conta nunca vai a log, mensagem de erro, `room`, `found`, `info` nem `replay`.
- Todo valor do §3 mora em `private.game_values`. Nenhum fica no código.
- O dia é o de Brasília, e vale a hora em que a partida **terminou**, nunca a de chegada do recibo.
- Nada na mesa, no menu ou no fim da partida espera o banco.
- A forma do recibo e a resposta de `record_receipt` não mudam: há recibos à espera por até 7 dias.
- Campos novos são opcionais: `PROTOCOL_VERSION`, `STATE_SCHEMA` e `RULES_VERSION` não sobem.
- Nenhum gatilho em `auth.users`: ele reprovaria a cópia de segurança. O perfil nasce no primeiro uso.
- Tabela nova: RLS ligada e `revoke all` de `public`, `anon`, `authenticated` e `service_role`. Função de `private` com `security definer` e
  `set search_path = ''`; a de `public` é uma casca `security invoker`. **Toda** função nova, das duas, leva `revoke all … from public, anon,
  authenticated`, e só depois os `grant` que a tarefa pede: o Supabase abre função nova de `public` a qualquer visitante.
- Nada de guizos, prêmio, ranking ou trava de deck. O que está marcado **[A]** não muda sem o autor.
- Nunca `--no-verify`. Localmente, só o arquivo de teste da tarefa; as suítes ficam na CI. Advisor antes de cada push de PR.
- Deploy só a pedido, com `pnpm deploy:server`. Nunca `pnpm deploy`.

## Review Focus

1. **A conta de um recibo falha:** os outros da mesma conta continuam sendo pagos, e o que falhou é pago na próxima vez (Tarefa 1).
2. **O recibo chega dias depois:** conta nos limites do dia em que se jogou, e não nos de hoje (Tarefa 1).
3. **Quem tem 30 de XP sai da partida:** fica com 0, e a saída seguinte no mesmo dia já custa como segunda (Tarefa 1).
4. **O adversário exclui a conta no meio do dia:** o XP já dado fica, e a próxima partida não dá erro (Tarefa 1).
5. **Alguém sai do lobby e outra pessoa senta antes de o nível chegar:** ela não herda o nível nem o apelido (Tarefa 4).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `supabase/migrations/<n>_xp_e_apelidos.sql` | Valores, curva, perfil, extrato, apelidos e as funções |
| `packages/server/test/bank/bank.ts` (novo) | Sobe o PGlite com as migrações e os papéis do Supabase |
| `packages/server/test/bank/{xp,progress,nicknames}.test.ts` (novos) | A régua, linha a linha |
| `packages/protocol/src/xp.ts` (novo) | `XpTable` e `worthOf`: quanto uma partida vale |
| `packages/server/src/worker/bank.ts` | A chamada ao banco, agora para qualquer função |
| `packages/server/src/worker/{room,router}.ts`, `core/{room-core,views,types,game,feats}.ts` | O nível na cadeira, `/api/xp` e `/api/nickname` |
| `packages/web/src/ui/screens/Privacy.tsx` | O texto |

---

# PR 1: o banco (branch `feat/xp-no-banco`)

### Task 1: a régua

**Files:** Create `supabase/migrations/<n>_xp_e_apelidos.sql`, `packages/server/test/bank/bank.ts`, `packages/server/test/bank/xp.test.ts`; Modify
`packages/server/{package.json,vitest.config.ts,tsconfig.json}`.

**Interfaces — Produces:**

`private.game_values (key text, since timestamptz default now(), value jsonb, primary key (key, since))`. Mudar um valor é inserir outra linha.
`private.value_of(key text, at timestamptz default now()) returns jsonb` devolve a última com `since <= at`, ou nulo. Os números valem na hora em que a partida **acabou**; se um falta,
é erro, e o recibo espera (`private.number_of`).

| Chave | Valor inicial |
|---|---|
| `xp_on`, `leave_on` | `0` e `0`: os interruptores. O XP liga na Tarefa 8, com a `/privacidade` nova no ar; a punição, na entrega 2 |
| `xp_win`, `xp_special`, `xp_final`, `xp_loss` | `100`, `150`, `300`, `20` |
| `xp_training` | `{"facil": 10, "medio": 20, "dificil": 40}` |
| `leave_xp` | `[50, 100, 150]` |
| `pair_wins`, `guest_cap`, `training_cap` | `3`, `100`, `100` |
| `curve` | Os 50 números de "XP total" do Anexo A, em ordem |
| `level_step` | `2000`, de cada nível depois do 50 |
| `nickname_days` | `30` |

`private.level_of(xp integer) returns integer` e `private.level_start(level integer) returns integer` (o XP em que o nível começa).

`private.profiles`: `account` (chave, `auth.users`, `on delete cascade`), `xp int not null default 0 check (xp >= 0)`, `top_level int not null default 1`,
`losses_seen_at timestamptz not null default '-infinity'` (com `now()`, a perda aplicada junto com a criação do perfil nunca apareceria).

`private.xp_log`, uma linha por partida, chave `(account, source, game_no)`, índice `(account, day)`:

| Coluna | O que é |
|---|---|
| `account` | `auth.users`, `on delete cascade` |
| `source`, `game_no` | A sala do recibo e o número da partida; no treino, `treino:<id>` e 1 |
| `ended_at`, `day` | A hora em que acabou e o dia dela em Brasília |
| `reason` | `WIN`, `LOSS`, `LEFT`, `LEFT_FREE` (saída com a punição desligada), `OPPONENT_LEFT`, `NO_RESULT` ou `TRAINING` |
| `pool` | `PEOPLE`, `GUEST` ou `TRAINING`: de qual limite ela gasta |
| `full_xp`, `xp` | Quanto valeria e quanto entrou de fato |
| `level_before`, `level_after` | `int not null` |
| `applied_at` | A hora de escrever a linha, em milissegundos: quem esperou a trava fica depois, e o navegador a devolve igual |

`private.apply_pending(player uuid) returns void`:
1. `xp_on` diferente de 1: volta sem fazer nada.
2. Cria o perfil se falta e o trava com `for update`. É a única trava: duas entregas da mesma conta correm uma depois da outra.
3. Percorre os recibos da conta sem linha em `xp_log`, por `ended_at`, `room` e `game_no`. Cada um corre num bloco próprio: se falhar, `raise warning` só com
   o `sqlstate`, e o laço segue.
4. O motivo e o valor cheio, nesta ordem: `result` `NONE` → `NO_RESULT`, 0; `left_by` `SELF` → `LEFT` se `leave_on` valia 1 **em `ended_at`**, senão
   `LEFT_FREE`, 0; `left_by` `OPPONENT` → `OPPONENT_LEFT`, 0; `WIN` → `xp_final` com `EXODIA`, `xp_special` com `ABSOLUTE_ATTACK` ou `REFLECT`, `xp_win` no
   resto; `LOSS` → `xp_loss`.
5. `LEFT` custa `leave_xp[n]`, com `n` = 1 + as linhas `LEFT` da conta naquele dia, no máximo 3. Não olha limite, e tira só até o XP chegar a 0.
6. O corte: contra convidado, no máximo o que falta para `guest_cap` na soma dos `xp` positivos de `GUEST` naquele dia. Contra conta, 0 se, nos recibos
   `NORMAL` **da própria conta** contra aquele adversário, já aplicados naquele dia, as vitórias ou as derrotas chegaram a `pair_wins`. Adversário excluído
   (`opponent` nulo e `against_guest` falso) não tem limite por par.
7. Grava a linha e atualiza `xp` e `top_level` (o maior já visto).

`private.save_receipt` (`create or replace`, mesma assinatura) chama `apply_pending` depois do `insert`, num bloco que engole a falha com `raise warning`. O
recibo fica gravado de qualquer jeito. A migração **não** paga os recibos que já existem: com o XP desligado eles esperam, e a Tarefa 8 os paga.

- [x] **Step 1:** `@electric-sql/pglite` `0.4.6`, versão fixa, em `devDependencies` do servidor; `test/bank/**/*.test.ts` no `include` do Vitest e `test/bank` no do
  `tsconfig.json`. Em `bank.ts`, `openBank(): Promise<Bank>` monta o mínimo do Supabase, copiado de
  `D:/andr3/jogo-coringa/.superpowers/sdd/2026-12-25-progressao-e1-registro-oficial/prova-migracao.mjs`, que está fora do git (papéis, `auth.users` com `created_at`,
  `auth.uid()` lendo `request.jwt.claim.sub`) aplica todas as migrações e liga o `xp_on`. A 0.4.6 é a última com o Postgres 17, o
  da produção: o primeiro teste confere `server_version_num` entre 170000 e 179999.
- [x] **Step 2:** os testes de `xp.test.ts`, cada um com um recibo de exemplo entregue por `public.record_receipt` como `service_role`:

| Teste | Esperado |
|---|---|
| Os 50 níveis do Anexo A: em `XP total` é o nível, 1 a menos é o anterior | todos; 51.999 é o 50, e 52.000, o 51 |
| Vitória `ATTACK`, `ABSOLUTE_ATTACK`, `REFLECT` e `EXODIA`; derrota | 100, 150, 150, 300; 20 |
| 4 partidas A × B no dia, A vence as 4 | A: 100, 100, 100, 0. B: 20, 20, 20, 0 |
| A vence 3, B vence a 4ª; no dia seguinte, outra | a 4ª dá 0 aos dois, e a do dia seguinte paga |
| 4 partidas A × B entregues fora de ordem | no máximo 3 vitórias pagas |
| Convidado: 100, depois 100 | 100, 0 |
| Convidado: derrota (20), depois vitória | 20, 80, com `full_xp` 100 |
| Partida que acaba às 23:59:59 e outra às 00:00:00 de Brasília | limites separados |
| Recibo de ontem que chega hoje, com o limite de hoje já gasto | paga |
| `leave_on` 0: `CONCEDE`, `AFK` e `RECONNECT_TIMEOUT` por `SELF` | `LEFT_FREE`, 0 |
| `leave_on` ligado às 12h; saída das 11h que chega às 13h | `LEFT_FREE`, e não conta como a primeira do dia |
| Com 1.000 de XP, 4 saídas no dia | −50, −100, −150, −150, e o nível cai do 5 para o 3 |
| Com 30 de XP, 2 saídas | −30 e 0, com `full_xp` −50 e −100 |
| `OPPONENT_LEFT` e `NONE` | 0 e 0 |
| Subir ao 5 e cair para o 4 | `top_level` 5 |
| O mesmo recibo duas vezes | uma linha, um pagamento |
| `xp_on` 0, uma partida, `xp_on` 1, outra partida | as duas pagas |
| Sem a chave `xp_loss`: derrota e depois vitória; a chave volta e chega outro recibo | a vitória paga na hora; a derrota, depois |
| Adversário excluído entre duas partidas | sem erro, e a segunda paga |
| Excluir a conta | somem o perfil e o extrato dela |
| Em todos | `profiles.xp` é igual à soma de `xp_log.xp` |

- [x] **Step 3:** `pnpm --filter @coringa/server exec vitest run test/bank/xp.test.ts`. Esperado: falha, sem as tabelas. **Step 4:** escrever a migração
  (número provisório). **Step 5:** rodar de novo. Esperado: passa. **Step 6:** commit.

### Task 2: o que se pergunta ao banco

**Files:** Modify a migração da Tarefa 1; Test `packages/server/test/bank/progress.test.ts`.

**Interfaces — Produces** (cada uma com a função em `private` e a casca em `public`):

| Função | Quem chama | Devolve |
|---|---|---|
| `my_progress()` | `authenticated` | `Progress`, depois de chamar `apply_pending` para quem pediu |
| `dismiss_losses(until timestamptz)` | `authenticated` | nada; `losses_seen_at` avança até `until`, nunca além de agora nem para trás |
| `record_training(id text, level text)` | `authenticated` | `{ xp }` |
| `seat_card(account uuid)` | `service_role` | `{ level, nickname }`; `level` nulo com o XP desligado, 1 para conta sem perfil |
| `xp_table()` | `service_role` | `{ win, special, final, loss }`, ou nulo com o XP desligado |

```ts
interface Progress {
  on: boolean;
  xp: number;
  level: number;
  topLevel: number;
  /** XP dentro do nível, e quanto o nível custa. */
  have: number;
  need: number;
  /** Quanto custaria sair agora; `null` com a punição desligada. */
  nextLoss: number | null;
  nickname: string | null;
  /** Quando dá para trocar o apelido; `null`: já. */
  nicknameFreeAt: string | null;
  /** As 10 últimas, da mais nova para a mais velha. */
  games: ProgressGame[];
  /** As linhas `LEFT` com `appliedAt` depois do último aviso visto. */
  losses: ProgressGame[];
}
interface ProgressGame {
  /** Só o código da sala; `null` no treino. */
  code: string | null;
  gameNo: number;
  endedAt: string;
  appliedAt: string;
  reason: string;
  pool: string;
  fullXp: number;
  xp: number;
  levelBefore: number;
  levelAfter: number;
}
```

A web acha a partida que acabou por `code` e `gameNo`, a mais nova. Nenhuma função devolve o adversário.

`record_training` usa o relógio do banco; `id` no formato de `public.partidas.id`; `level` precisa existir em `xp_training`; repetir o `id` não paga de novo e devolve o XP já dado; com
`training_cap` gasto ou o XP desligado, não grava linha.

- [x] **Step 1:** testes:
  - `anon` recebe `42501` nas cinco; `authenticated`, em `seat_card` e `xp_table`; ninguém lê as tabelas direto, nem `service_role`;
  - `my_progress` de conta nova: `level` 1, `have` 0, `need` 100, listas vazias; com 1.320 de XP: `level` 5, `have` 320, `need` 400; com 50.500: 50, 500 e 2.000;
  - `my_progress` paga o recibo que estava pendente; o resultado não contém o identificador do adversário (procurar no texto inteiro);
  - `nextLoss` nulo com a punição desligada; 50 sem saída no dia; 150 com três;
  - a perda do primeiro recibo de uma conta aparece em `losses`; toda perda aparece até `dismiss_losses(appliedAt)`; uma perda aplicada depois desse instante continua aparecendo;
  - treino: 40, 40 e 40 no dia dão 40, 40 e 20; o quarto não cria linha; o mesmo `id` duas vezes paga uma e devolve
    o mesmo número nas duas; `level` desconhecido é recusado com `22023`.
- [x] **Step 2:** rodar `test/bank/progress.test.ts`. Esperado: falha. **Step 3:** implementar. **Step 4:** rodar. Esperado: passa. **Step 5:** commit.

### Task 3: o apelido único, e a migração no ar

**Files:** Modify a migração da Tarefa 1, `supabase/LEIAME.md`; Test `packages/server/test/bank/nicknames.test.ts`; no repositório das cópias,
`test/origem.sql`, `test/copia.sh` e `test/disputa.sh` (novo).

**Interfaces — Produces:**
- `private.nickname_key(nickname text) returns text`, imutável: NFKD, caixa baixa, NFKD de novo, e fora as marcas de acento (`\u0300-\u036f`), os espaços e os
  invisíveis, também as letras vazias que alguns jogos aceitam como nome (U+3164, U+2800). A lista exata está na migração.
- `private.nicknames`: `key` (chave primária), `account` (`on delete cascade`), `nickname`, `released_at` nulo enquanto está em uso; índice único em `account`
  onde `released_at` é nulo.
- `public.claim_nickname(account uuid, nickname text) returns jsonb`, só para `service_role`: `{ ok: true, nickname }` ou `{ ok: false, error, until? }`, com `error`
  `EMPTY` (chave vazia ou fora de 1 a 20 letras), `NO_ACCOUNT`, `TOO_SOON` (com `until`) ou `TAKEN`.
- `private.seed_nicknames() returns integer`: dá a cada conta sem apelido o de `raw_user_meta_data ->> 'apelido'`, da conta mais antiga para a mais nova, e pula
  os inválidos e os já tomados. **Não** é chamada pela migração: quem a chama é a entrega 2, no dia dela.

`claim_nickname` trava o perfil. Se a chave é a do apelido em uso, só troca o texto. Senão, `TOO_SOON` se a conta soltou algum há menos de `nickname_days`. Depois,
numa subtransação, solta o antigo e faz o `insert … on conflict (key) do update` só quando a linha foi solta há mais de `nickname_days`; sem linha afetada, desfaz tudo
e devolve `TAKEN`. Quem decide a disputa é a chave primária, e não uma consulta antes.

- [x] **Step 1:** testes:
  - `André`, ` AN dre` e `an\u200bdre` têm a mesma chave; `🔥🔥` vale; `a_b-c` e `abc` são diferentes, e `Duda` e `Duda.` também; só `\u200b` dá `EMPTY`;
  - `anon` e `authenticated` recebem `42501` em `claim_nickname`, `apply_pending` e `seed_nicknames`: sem isso, qualquer um trocaria o apelido dos outros, sem o filtro;
  - a segunda conta a pedir recebe `TAKEN`, e fica com o apelido que já tinha;
  - primeira escolha, depois troca: aceita; outra troca no mesmo dia: `TOO_SOON`, com `until` 30 dias depois da anterior;
  - `duda` → `Duda` no mesmo dia de uma troca: aceita;
  - o apelido solto é `TAKEN` para os outros por 30 dias, e livre no 31º; excluir a conta o solta na hora;
  - `seed_nicknames`: na repetição, fica com a conta mais antiga; rodar de novo não muda nada;
  - `seat_card` e `my_progress` devolvem o apelido em uso.
- [x] **Step 2:** rodar `test/bank/nicknames.test.ts`. Esperado: falha. **Step 3:** implementar. **Step 4:** rodar. Esperado: passa.
- [x] **Step 5:** `supabase/LEIAME.md`: o extrato e o perfil; como mudar um valor (`insert into private.game_values (key, value) …`), menos
  `curve` e `level_step`, que baixariam o nível de quem já subiu e pedem um plano (§12.2); como desligar o XP e a
  punição; que regra
  nova de XP nasce com teste em `packages/server/test/bank`. Commit, advisor, push e PR para a `main`. Esperado: `check` e `e2e` verdes.
- [x] **Step 6:** no repositório das cópias, numa branch: as tabelas novas em `test/origem.sql` e na lista de `test/copia.sh`; em `test/disputa.sh`, duas conexões de
  verdade pedem o mesmo apelido, a primeira com a transação ainda aberta. Esperado: uma leva, a outra recebe `TAKEN`. E dois recibos da mesma conta
  ao mesmo tempo: o limite do dia vale para os dois somados. O PGlite tem uma conexão só,
  por isso a prova mora lá. `gh workflow run testes.yml -f branch=feat/xp-no-banco --ref <branch de lá> --repo andr3serafim/jogo-do-coringa-copias`. Esperado: verde.
- [x] **Step 7:** no projeto de verdade, a migração inteira num bloco que termina em erro e se desfaz, com contas de mentira e o XP ligado só dentro dela: a permissão de cada papel, uma vitória,
  uma saída, um limite de convidado e um apelido repetido. Esperado: tudo certo, e `private.profiles` não existe depois.
- [x] **Step 8:** `copia.yml`, verde. Aplicar a migração e renomear o arquivo com o número do banco. Conferir: `private.xp_log` e `private.profiles` vazias, com o XP
  desligado. `get_advisors` de segurança: só "RLS ligada sem
  regra" nas tabelas novas, de propósito.
- [x] **Step 9:** outra `copia.yml` e, com ela verde, `ensaio.yml`. Esperado: verdes. Merge dos dois PRs, com o sim do autor.

---

# PR 2: o servidor (branch `feat/nivel-na-sala`)

### Task 4: o nível e o apelido na cadeira

**Files:** Modify `packages/protocol/src/messages.ts`, `packages/server/src/core/{types,room-core,views}.ts`, `packages/server/src/worker/{bank,room}.ts`; Test
`packages/server/test/core/{room,account}.test.ts`, `packages/server/test/worker/card.test.ts` (novo).

**Interfaces:**
- Consumes: `seat_card` da Tarefa 2.
- Produces:
  - `callBank(fn: string, args: object, env, timeoutMs?): Promise<{ ok: true; value: unknown } | { ok: false; status: number; code?: string }>` em `bank.ts`, com as
    garantias de hoje: nunca lança, só o código do erro, `redirect: 'manual'`, `NO_KEY` sem a chave. `deliver` passa a usá-la, com o mesmo resultado.
  - `interface Card { level: number | null; nickname: string | null }` e `seatCard(account: string, env): Promise<Card | null>`, com prazo de 3 s e uma tentativa.
  - `SeatRecord.level?: number` e `SeatInfo.level?: number`.
  - `RoomCore.setCard(seat: SeatId, account: string, card: Card, sockets: SocketInfo[], now: number): Effects`: só vale se a cadeira ainda é daquela conta; põe o
    nível, troca o apelido pelo oficial quando há um, grava e manda o `room`. Devolve sempre os efeitos com o alarme de agora (`#effects()`), também quando ignora o
    cartão ou a sala já não existe: com `emptyEffects()`, a casca apagaria o relógio da jogada e o do W.O.
  - Log `{ evt: 'card.failed', code, status, reason? }`.

`create`, `join` e `createMatched` disparam a busca em `waitUntil`, fora da fila de entradas, para cada cadeira com conta. O `room` só leva `level` com `status` diferente de
`LOBBY`: na busca, ninguém pode recusar adversário forte (§3.6).

- [x] **Step 1:** testes:
  - núcleo: `setCard` grava e reenvia o `room`; no `LOBBY` o `room` não tem `level`, e em `PLAYING` tem; convidado nunca tem; a cadeira que trocou de dono ignora o
    cartão do anterior; `nickname` nulo mantém o digitado; o nível fica na revanche; o alarme é o mesmo antes e depois de um cartão aceito e de um ignorado;
  - `account.test.ts` continua sem achar o identificador em nada, agora com o cartão;
  - Worker, com o banco de mentira: a criação responde antes de o banco responder; com o banco em 500, pendurado ou sem chave, a partida corre igual e sai uma
    linha `card.failed` sem o identificador; pela fila, os dois níveis chegam no `room` da largada.
- [x] **Step 2:** rodar os três arquivos. Esperado: falham. **Step 3:** implementar. **Step 4:** rodar com `test/worker/receipts.test.ts`. Esperado: passam. **Step 5:** commit.

### Task 5: quanto a partida vale, para o convidado

**Files:** Create `packages/protocol/src/xp.ts`; Modify `packages/protocol/src/{messages,index}.ts`, `packages/server/src/core/{game,feats}.ts`,
`packages/server/src/worker/{bank,router}.ts`; Test `packages/protocol/test/xp.test.ts`, `packages/server/test/core/game.test.ts`, `packages/server/test/worker/http.test.ts`.

**Interfaces — Produces:**
- `FinalBlow` passa a morar em `protocol/src/messages.ts`, e `feats.ts` a reexporta. `Outcome.finalBlow?: FinalBlow`, só quando houve golpe.
- `interface XpTable { win: number; special: number; final: number; loss: number }` e `worthOf(table: XpTable, outcome: Outcome, me: PlayerId): number | null`: `null` se a
  `cause` não é `NORMAL`.
- `GET /api/xp` → 200 com `XpTable`, ou 503 `UNAVAILABLE`, também com o XP desligado (`xp_table` nulo). Usa `JOIN_LIMITER` e guarda a resposta boa por 10 minutos na instância. A falha não é guardada.

- [x] **Step 1:** testes: `worthOf` com os quatro golpes, a derrota, `CONCEDE` e `ABANDONED`; `outcome.finalBlow` numa partida que acaba por vida e ausente na
  desistência; `/api/xp` com dez pedidos faz uma chamada ao banco; com o banco fora, 503, e o pedido seguinte tenta de novo; `POST` dá 404.
- [x] **Step 2:** rodar. Esperado: falham. **Step 3:** implementar. **Step 4:** rodar com `packages/web/test/model/past-games.test.ts`. Esperado: passam.
  **Step 5:** commit.

### Task 6: reservar o apelido

**Files:** Modify `packages/server/src/worker/{bank,router}.ts`, `packages/protocol/src/{messages,client}.ts`; Test `packages/server/test/worker/nickname.test.ts` (novo).

**Interfaces:**
- Consumes: `claim_nickname` da Tarefa 3; `accountFrom`, `bearerOf`, `normalizeNickname`, `isNicknameAllowed`.
- Produces: `POST /api/nickname`, com `Authorization: Bearer <login>` e `{ nickname }`:

| Resposta | Quando |
|---|---|
| 200 `{ nickname }` | Reservado |
| 400 `BAD_NICKNAME` | Fora da forma, ou `EMPTY` |
| 400 `BLOCKED` | O filtro de palavras recusou, sem chamar o banco |
| 401 `NO_LOGIN` | Sem login, ou login que não vale |
| 409 `TAKEN`; 409 `TOO_SOON` com `until` | O que o banco disse |
| 429, 503 `UNAVAILABLE` | Limite por IP (`JOIN_LIMITER`); banco fora, em até 3 s |

  E `claimNickname(server, nickname, login, fetchImpl?)` em `protocol/src/client.ts`, que rejeita com `HttpError`, como `createRoom`.

- [x] **Step 1:** um teste por linha da tabela; mais um que confere que nem o apelido nem o identificador saem no console. **Step 2:** rodar. Esperado: falham.
  **Step 3:** implementar. **Step 4:** rodar. Esperado: passam. **Step 5:** commit.

### Task 7: a `/privacidade` e o fechamento do PR

- [x] **Step 1:** `/privacidade`, com o texto que o autor aprovar:
  - **O que guardamos**, no fim do parágrafo do registro: "Dele saem o seu XP e o seu nível, que guardamos junto, com quanto cada partida valeu."
  - **Para quê**: "O registro das partidas serve para o seu XP e o seu nível, e vai servir para as conquistas."
  - **Quem vê**: "O oponente vê o seu apelido, o seu nível e, na busca, o seu país e estado."
- [x] **Step 2:** `packages/server/CLAUDE.md`: a conta na cadeira agora serve ao recibo e ao cartão (nível e apelido), e segue fora de mensagem e log; `callBank` é a única
  porta para o banco. Na spec: a E2 em três entregas com os planos, o código de amigo, o título e a moldura em uso na etapa de cada um (§12.3), e a punição ligada
  só na entrega 2 (§3.3).
- [x] **Step 3:** advisor; push; PR para a `main`, com imagem da `/privacidade` no PC e no celular. Esperado: `check` e `e2e` verdes. Merge (squash), com o sim do autor.
  (O PR levou o texto no lugar das imagens: elas mostram o e-mail de contato, e o repositório é público.)

### Task 8: pôr no ar e provar

- [x] **Step 1 (autor pede o deploy):** conferir que `/api/health` não mudou no meio e que não há outro deploy correndo; `pnpm deploy:server`.
- [x] **Step 2 (liga o XP):** com a `/privacidade` nova no ar, inserir `xp_on` igual a 1 e chamar `apply_pending` para cada conta que tem recibo. Conferir, só com
  totais, e se nada mais foi jogado: uma linha de 100 (a vitória de 25/12, 15h54) e uma de 0 (`OPPONENT_LEFT`, 19h07), e o perfil com 100 de XP e nível 2. É a prova
  de que o recibo pendente é pago depois.
- [x] **Step 3:** `GET /api/xp` devolve `{ win: 100, special: 150, final: 300, loss: 20 }`; `POST /api/nickname` sem login dá 401.
- [ ] **Step 4 (autor joga):** uma partida online com a conta, contra um convidado, até o fim. Esperado: nada diferente na tela; em segundos, uma linha nova em
  `xp_log`, com o valor certo e o limite de 100 do convidado respeitado; nenhum `receipt.failed` nem `card.failed`; nenhum identificador nos registros.
- [x] **Step 5:** apagar worktrees e branches, aqui e no repositório das cópias.

---

## O que a entrega 2 precisa ter

Vira plano próprio, e só começa a ser escrita em código com o protótipo aprovado.

1. **O protótipo**, em 360 × 640, 390 × 844 e PC, com: o Início com o nível no avatar e o item Jornada (♣, só para quem entrou); a Jornada só com o que já existe; o
   fim da partida com "XP a caminho", ganho, limite do dia, subida de nível, adversário que saiu, convidado e o painel cheio no menor celular; a abertura com nível e
   patente, e sem eles; o aviso a quem saiu; o "Desistir" com o custo; a escolha do apelido (livre, tomado, cedo demais, banco fora). Junto, as **oito molduras**.
   Feito em `docs/superpowers/specs/2026-12-26-progressao-telas-direcoes/prototipo.html`; espera o autor.
2. **O XP no fim** é perguntado a `my_progress` com novas tentativas curtas. Se não vier, a linha diz que ele aparece na Jornada. Quem entrou na conta com a sala já
   aberta jogou como convidado, e a tela não pode prometer XP a ele.
3. **O apelido** é gravado hoje por quatro caminhos: `PlayOnline`, `RoomGate`, `AccountController.keep` e a primeira entrada (`#exchange`). Os quatro passam pela
   reserva; `user_metadata.apelido` fica só como cópia para mostrar sem rede.
4. **A virada**, no dia do deploy dela e nesta ordem: passar pelo filtro de palavras os apelidos que a semente daria
   (a pessoa mesma os escreve, sem o servidor ver), `select private.seed_nicknames()`, o deploy, e `leave_on` igual a 1.
5. O JavaScript inicial tem teto de 205 KB: Jornada, molduras e avisos entram por `import()` ou como imagem.
