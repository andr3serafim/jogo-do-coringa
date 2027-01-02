# E7 da progressão: o ranking

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans. Os passos usam `- [ ]`.

**Objetivo:** quem está na conta vê quem mais vence na semana e no geral, e quem tem mais nível; se quiser, aparece nas listas e disputa o pódio da semana.

**Arquitetura:** o banco decide tudo, em cima do extrato de XP que já existe: uma coluna nova diz se a partida contou como vitória, como derrota ou não contou. Nada roda de madrugada: a semana é fechada pelo primeiro que abrir o jogo
depois dela, e cada um recebe o prêmio do pódio no mesmo passo em que recebe o de nível. **O servidor do jogo não muda.**

**Peças:** Supabase (Postgres 17, PostgREST), PGlite nos testes, React, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§3.2, §3.3, §8, §12.3 a §12.7, §13 e a E7 no §15.3). **Protótipo aprovado:** `docs/superpowers/specs/2027-01-01-ranking-direcoes/` (abra o `prototipo.html`).

## O mapa

| Entrega | O que põe no ar | Tarefas |
|---|---|---|
| **1. Banco** | O que conta, as três listas, a semana que se fecha, o pódio e a moderação, tudo desligado | 1 a 6 |
| **2. Telas** | `/ranking`, a janela do pódio, a peça no Início e no perfil, e os dois botões do painel | 7 a 12 |
| **3. No ar** | Publicar, ligar e conferir a primeira virada de semana | 13 |

**Uma branch e um PR por entrega**, mesclado com a CI verde. Aplicar no banco, publicar e ligar pedem um sim do autor, um a um.

## O que o autor decidiu em 01/01/2027

As regras estão no §8 da spec, já com as respostas dele. O protótipo tem 46 cenas, e os 25 pontos que elas mostram foram todos aprovados. Os textos que valem são os de `app.tsx`. **Copie, não reinvente.**

## O que falta o autor aprovar

O protótipo não mostrou estes. **Os sete passam pela migração, e por isso são pedidos de uma vez, antes da Entrega 1:** uma resposta diferente depois custaria outra migração.

| # | O quê | Recomendação |
|---|---|---|
| 1 | Quem conta para as 10 pessoas da semana | Quem jogou online com a conta, contra qualquer um, e mesmo que tenha saído. Só treino, não |
| 2 | Partida de domingo cujo registro só chega depois de a semana fechar (o banco estava fora do ar) | Vale no Geral. O pódio já entregue não muda |
| 3 | Semana que acaba com o ranking desligado | Não dá pódio, nem depois de religar |
| 4 | De 0h a 0h10 de segunda, à espera da última partida de domingo | "O pódio da semana passada sai às 0h10." |
| 5 | Quem subiu ao pódio e só volta ao jogo depois dos 7 dias | Não vê a janela: a peça já venceu. Os guizos e a Coleira entram do mesmo jeito, e o extrato diz "1º lugar na semana" |
| 6 | Ranking desligado | A porta some da Jornada, e `/ranking` leva à Jornada |
| 7 | No painel, o que o protótipo não mostrou | "Aparece no ranking, ainda sem vitória."; "Esse apelido já tem dono. Escolha outro."; "A pessoa trocou de apelido enquanto isso. Confira o novo."; na própria conta e na bloqueada, sem os botões |

**Não entra:** ranking de amigos, patente por habilidade, a peça na mesa e na abertura, semanas passadas além da última.

## Regras que valem em toda tarefa

- Só o projeto `ixzazahwpjkhyhbemieo`. Repositório público: nenhuma chave, e-mail, token ou identificador de conta em arquivo, log, erro ou commit.
- **Nenhuma resposta a quem joga leva o identificador, as derrotas ou o XP de outra pessoa, nem sinal de quem não aparece.** Cada um recebe só as próprias derrotas.
- Função de `private` com `security definer` e `set search_path = ''`; a de `public` é uma casca `security invoker`. Toda função nova leva `revoke all`, e só depois os `grant`. Tabela nova liga a RLS e perde toda permissão.
- `create or replace` só com a mesma assinatura, a partir da **última** versão de cada função: `apply_receipt` (`20261228161607`), `apply_pending` (`20261229010200`), `my_wallet` (`20261230200732`), `my_progress` (`20261231195652`), `friend_profile`
  (`20270101201922`), `player_json`, `admin_block` e `admin_unblock` (`20261228204724`), `claim_nickname` e `nickname_free_at` (`20261226001323`). O resto do corpo fica igual, letra por letra.
- **`private.close_weeks()` vem antes de qualquer trava de perfil.** Quem fecha a semana segura a linha dela até o fim da transação: se alguém pedisse essa linha já com o próprio perfil travado, dois pedidos se travariam. O PGlite tem uma conexão só e não mostra isso; quem mostra é a `disputa.sh`.
- O dia é sempre o de `private.game_day`, pela hora em que a partida acabou. A semana é a data da segunda-feira dela.
- Com `rank_on` em 0, toda função pública do ranking devolve nulo, e a web trata nulo como desligado.
- Convidado não vê nada disto, e nada na mesa, no Início ou no fim da partida espera pelo ranking.
- JavaScript inicial ≤ 205 KB (191,9 em 01/01/2027). `/ranking` e a janela do pódio entram por `import()`; no inicial, só a peça sobre a foto.
- Dia que vem do banco ("2027-01-24") nunca passa por `Date`: em Brasília ele viraria a véspera. Apelido em título ou botão pede `overflow-wrap: anywhere`.
- Cada teste é visto falhar antes. Localmente, só os relacionados; o resto é da CI. Advisor antes de cada push de PR.

## Foco da revisão

1. **Ninguém abre o jogo por duas semanas.** A próxima visita fecha as duas, cada uma com os números dela; a mais velha paga e não mostra a peça. Tarefa 3.
2. **Alguém liga a chave na segunda de manhã, antes de a semana ter sido fechada.** O pódio é o de quem aparecia antes do toque. Tarefa 4.
3. **A resposta conta de quem se escondeu.** Nem o apelido, nem um buraco na numeração, nem o lugar vago do pódio dizem quem é. Tarefas 2 e 4.
4. **O painel troca um apelido que a pessoa acabou de trocar.** O apelido novo, inocente, não pode ser proibido: o pedido leva o que o autor leu na tela, e o banco recusa se já é outro. Tarefa 5.
5. **O apelido foi trocado com o jogo da pessoa aberto.** Início, campo de Jogar online e mesa passam ao novo sem sair da conta, e o antigo responde "já tem dono". Tarefas 5 e 8.

---

# Entrega 1: o banco (branch `progressao/ranking-banco`)

Só começa com os sete itens de "O que falta o autor aprovar" respondidos.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/<n>_ranking.sql` | Tudo desta entrega. Número provisório até aplicar |
| `packages/server/test/bank/bank.ts` | `Bank.clock(at: string \| null)`, o relógio do ranking parado numa hora. `reset` o solta e apaga `rank_weeks` e `banned_nicknames`, que não saem com as contas |
| `packages/server/test/bank/ranking.ts` (novo) | Ajudantes dos testes: uma partida entre duas contas num dia, e dez contas que jogaram numa semana |
| `packages/server/test/bank/{ranking,podium,moderation}.test.ts` (novos) | O que conta e as listas; a semana e o prêmio; o painel |
| `packages/server/test/bank/{xp,progress,wallet,friend-profile,nicknames,admin}.test.ts` | Os campos novos das funções que já existem |
| `supabase/LEIAME.md`, `supabase/consultas/numeros-do-jogo.sql` | As tabelas, ligar e desligar, os números; quantos aparecem, só totais |

### Tarefa 1: o que conta

**Entrega:**

```sql
alter table private.xp_log add column ranked smallint not null default 0 check (ranked in (-1, 0, 1));   -- 1: vitória; -1: derrota; 0: não conta
create index xp_log_ranked_idx on private.xp_log (day, account) include (ranked, ended_at) where ranked <> 0;

-- As partidas completas entre os dois já gastaram o dia? É a conta que `apply_receipt` já faz, agora com nome.
private.pair_spent(receipt private.receipts) returns boolean
```

| `reason`, com `pool` = `PEOPLE` e o par dentro do limite | `ranked` |
|---|---|
| `WIN` | 1 |
| `LOSS`, `LEFT`, `LEFT_FREE` | −1 |
| `OPPONENT_LEFT`, `NO_RESULT` | 0 |

Com `GUEST`, `TRAINING` ou o par acima do limite, sempre 0. `pair_spent` é lida **antes** de `write_xp`, e a mesma resposta decide o XP e o `ranked`. `write_xp` fica intacta, porque o treino também a usa: logo depois dela, `apply_receipt` faz o `update` de `ranked` naquela linha.

- A migração preenche as linhas que já existem: em `WIN` e `LOSS` de `PEOPLE`, conta a que deu XP; em `LEFT` e `LEFT_FREE`, refaz a conta do par com os recibos `NORMAL` do mesmo dia que acabaram antes dela.

- [ ] **Testes que falham** (`ranking.test.ts`): cada linha da tabela; contra convidado, as quatro → 0; A vence B três vezes → a 4ª partida vale 0 para os dois, seja vitória, derrota ou saída; no dia seguinte volta a valer; duas saídas dentro do limite → −1 cada; o recibo que chega atrasado conta no dia em que a partida acabou.
- [ ] **Teste que falha, o preenchimento:** um banco com as migrações até a dos convites, as partidas acima já pagas, e só então a migração nova: as linhas ficam iguais às de um banco que nasceu com ela. `Bank.open` ganha `{ until?: string }` e `apply(file)` para isto.
- [ ] Rodar `pnpm --filter @coringa/server exec vitest run test/bank/ranking.test.ts`. Esperado: falha, "column \"ranked\" does not exist". Escrever, ver passar com `xp.test.ts`. Commit.

### Tarefa 2: as três listas

**Entrega:**

```sql
-- private.profiles ganha:
rank_shown boolean not null default false, rank_asked_at timestamptz,   -- nulo: ainda não respondeu à primeira visita
rank_out_at timestamptz                                                 -- tirada pelo painel

private.rank_now() returns timestamptz     -- `select now()`. Só os testes a trocam
private.rank_start() returns date          -- a primeira segunda depois de ligar; nula se nunca ligou
private.rank_open() returns boolean        -- rank_on e xp_on em 1, e rank_start conhecida
private.week_of(at timestamptz) returns date
private.on_ranking(account uuid) returns boolean   -- chave ligada, não tirada, não bloqueada e com apelido
private.rank_scores(board text, week date) returns table (account uuid, score integer, losses integer, reached timestamptz)
-- 'WEEK', 'ALL' ou 'LEVEL'. Toda conta com ponto, apareça ou não: ao menos uma vitória, ou XP acima de zero
private.rank_list(board text, week date) returns table (place integer, account uuid, score integer)   -- só quem aparece, numerado
private.rank_place(board text, week date, account uuid) returns integer   -- o lugar que tem ou, sem aparecer, o que teria; nulo sem ponto
private.week_played(week date) returns integer   -- contas que jogaram online nela, contra qualquer um
```

| Chave em `game_values` | Valor inicial |
|---|---|
| `rank_on` | `0` |
| `rank_goal` | `10` |
| `rank_since` | `"2026-12-25"` |
| `podium_prizes` | `[{"coins": 100, "items": {"coleira-guizo": 1}}, {"coins": 60, "items": {"coleira-guizo": 1}}, {"coins": 30, "items": {"coleira-guizo": 1}}]` |

- **Nenhuma função do ranking chama `now()`:** todas usam `private.rank_now()`, também em `value_of('rank_on', private.rank_now())`. Mover as linhas no tempo, como os testes de amigos fazem, não prova "0h09 e 0h10 de segunda". `Bank.clock` troca o corpo dela por uma hora fixa, e o E2E usa o mesmo.
- **A ordem:** `score` maior, `losses` menor, `reached` mais antigo e, por fim, a conta. `reached` é a hora da última vitória (`ended_at`); em `LEVEL`, a da última partida que mexeu no XP. Em `LEVEL`, `score` é o XP e `losses` é 0.
- `ALL` começa em `rank_since`, que a web também lê: se o autor limpar o banco, muda a data, e o texto da tela segue certo.
- `rank_start` é a segunda depois do menor `since` com `rank_on` em 1. Ligado à mão numa linha sem data (`-infinity`), é nula e o ranking não abre, em vez de fechar semanas desde o começo dos tempos.
- `week_played` conta quem tem linha em `PEOPLE` ou `GUEST` com `reason` diferente de `NO_RESULT`, também quem não aparece.

- [ ] **Teste que falha, o relógio:** nenhuma função nova de `private` tem `now()` ou `clock_timestamp()` no corpo, fora `rank_now` e `admin_rename`, que lê o prazo dos apelidos (conferir em `pg_proc`).
- [ ] **Testes que falham, a ordem:** cada desempate, nas três listas, com as contas criadas na ordem contrária; empate completo → a mesma ordem em duas leituras.
- [ ] **Testes que falham, quem aparece:** escondida, tirada, bloqueada e sem apelido não saem em `rank_list`, e a numeração não pula; `rank_place` da escondida é o lugar que teria, e o dos outros não muda por causa dela; só derrotas → sem lugar.
- [ ] **Testes que falham, a semana:** domingo 23h59 e segunda 0h de Brasília caem em semanas diferentes; ligado numa segunda às 10h → começa na outra; ligado, desligado e religado → a primeira data fica; `-infinity` → `rank_open` falso; nove contas e dez; treino, abandonada pelos dois e a mesma conta duas vezes não somam.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 3: a semana se fecha, e o pódio paga

**Entrega:**

```sql
private.rank_weeks (week date primary key check (extract(isodow from week) = 1), played integer not null, opened boolean not null,
  closed_at timestamptz not null default now())
private.podiums (week date references private.rank_weeks (week) on delete cascade, place smallint check (place between 1 and 3),
  account uuid not null references auth.users (id) on delete cascade, wins integer not null check (wins > 0), seen_at timestamptz,
  primary key (week, place), unique (account, week))

private.close_weeks() returns void              -- fecha toda semana que já acabou e falta
private.podium_place(account uuid) returns integer   -- o lugar na semana passada de quem está no ranking agora; é quem decide se a peça aparece
private.apply_podiums(player uuid) returns void -- em apply_pending, depois de apply_prizes
public.dismiss_podium(week date) returns void   -- a pessoa viu a janela daquela semana, a do `from`

-- my_progress ganha:
"ranking": bool,
"podium": null | { "place", "wins", "from", "to", "until", "coins", "items", "seen": bool }   -- só com podium_place; coins e items são o que entrou
-- friend_profile ganha "podium": <podium_place>; my_wallet, em cada linha do extrato, "place", nulo fora de PODIUM
-- wallet_log_reason_check aceita 'PODIUM'
```

- Uma semana fecha 10 minutos depois de acabar (segunda, 0h10 de Brasília): é a folga para o recibo da última partida de domingo.
- `close_weeks` vai da semana seguinte à última fechada, ou de `rank_start`, até a que já pode fechar. Para cada uma, `insert into rank_weeks … on conflict do nothing`: quem não inseriu não faz mais nada, e é isso que impede dois pódios. Com `opened`, grava os três primeiros de `rank_list('WEEK', week)`.
- `opened` é `played >= rank_goal`. **Sem `rank_on` em 1 no instante em que ela acabou, não há pódio**, mesmo aberta (item 3).
- **Quem lê engole o erro, e quem escreve, não.** `my_progress` e `my_ranking` chamam `close_weeks` antes de `apply_pending`, num bloco próprio que vira aviso: um número estragado não derruba o Início. Em `set_ranking`, `admin_rank`, `admin_block` e `admin_unblock`, o erro sobe e nada muda: com a semana por fechar, mudar a chave mudaria o pódio.
- `apply_podiums` tem o próprio `exception`, como `apply_prizes`: a carteira, a compra e a Carta chamam `apply_pending` sem proteção.
- `apply_podiums` paga com `deliver`, fonte `podio:<semana>:<lugar>`, motivo `PODIUM`, numa linha só. Entra na linha só o item que a pessoa não tem na hora: a Coleira não acumula. Com `coins_on` em 0, espera.
- `from`, `to` e `until` são dias: a semana vencida e o domingo em que a peça some.

- [ ] **Testes que falham, fechar** (`podium.test.ts`): às 0h09 de segunda nada fecha, e às 0h10, sim; nove contas → fechada, sem pódio; dez → três lugares; dez contas e só dois que aparecem com vitória → dois lugares; duas semanas sem visita → as duas fecham, cada uma com os números dela, e a mais velha paga sem mostrar a peça; chamar duas vezes → nada muda; recibo de domingo
  que chega na terça → o pódio fica, e o Geral soma; desligado no domingo à noite e religado na quarta → sem pódio; `rank_goal` apagado → `my_progress` responde, com aviso.
- [ ] **Testes que falham, pagar:** 100, 60 e 30 com a Coleira; duas perguntas → um pagamento; segundo pódio → só os guizos; guizos desligados → nada, e ao ligar, paga; `podium_prizes` estragado → `my_progress`, `my_wallet`, `turn_card` e `buy` respondem, com aviso, e consertado, paga; quem se escondeu depois recebe do mesmo jeito; a Coleira não conta para o Colecionador; `place` no extrato.
- [ ] **Testes que falham, a peça:** aparece em `my_progress` e no perfil aberto por um amigo; some ao desligar a chave, ao ser tirada e ao ser bloqueada, e volta ao religar; some na segunda seguinte; `seen` depois de `dismiss_podium`; dispensar a semana velha, de uma aba esquecida aberta, não cala a nova; conta excluída → o lugar fica vago, e ninguém sobe; `rank_on` em 0 → `ranking` falso e `podium` nulo.
- [ ] Ver falhar, escrever, ver passar com `progress`, `wallet` e `friend-profile`. Commit.

### Tarefa 4: o que a tela lê

**Entrega:**

```sql
public.my_ranking() returns jsonb
-- { "phase": "BEFORE" | "CLOSED" | "OPEN", "start", "week": { "from", "to" }, "since", "played", "goal", "closing": bool,
--   "named", "asked", "shown", "out": bool, "level",
--   "prizes": [{ "coins", "items" }] × 3,
--   "boards": { "week" | "all" | "level": { "open": bool, "total",
--       "rows": [{ "place", "nickname", "level", "race", "score", "podium": 1 | 2 | 3 | null, "me": bool }],   até 50
--       "me": { "place", "wins", "losses" } } },
--   "podium": null | { "from", "to", "places": [null | { "nickname", "race", "wins", "me": bool }] × 3 } }
public.set_ranking(shown boolean) returns jsonb   -- a mesma resposta
```

- `phase` é `BEFORE` até `start`; depois, `CLOSED` ou `OPEN`, por `played` e `goal`. `boards.week.open` é `phase = 'OPEN'`. `all` e `level` abrem se alguma semana já fechou com `opened`, ou se a de agora está `OPEN`.
- **Lista fechada não manda `rows`, `total` nem `me.place`:** só `wins` e `losses`. Em `level`, `score` é o nível, nunca o XP, e `me.wins` e `me.losses` são nulos.
- `race` sai de `private.look_of(account)`, o pedaço de `friend_profile` que lê o visual, agora com nome e usado pelos dois. Nulo se não há.
- No `podium`, o lugar de quem não está no ranking agora é `null`, igual ao que ninguém ganhou. Os três nulos, ou a semana passada sem pódio → `podium` nulo.
- `closing` só é verdadeiro se há um pódio a caminho: a semana passada é de `rank_start` em diante, ainda não está em `rank_weeks`, `rank_on` valia 1 quando ela acabou e `week_played` chegou a `rank_goal`. Sem isso, prometeria um pódio que não vem.
- `my_ranking` faz `close_weeks`, depois `apply_pending`, e então lê. `set_ranking` faz `close_weeks` **antes** de travar o perfil e de mudar a chave, e marca `rank_asked_at` na primeira vez. Com `rank_out_at`, não muda nada e responde como está. `shown` nulo → `22023`.

- [ ] **Testes que falham, as fases:** antes da primeira segunda; nove e dez contas; a semana nova começa fechada, e o Geral segue aberto; `closing` falso na primeira semana e às 0h05 com nove contas, verdadeiro às 0h05 com dez e falso às 0h10; em lista fechada, nenhum apelido de outra pessoa no JSON.
- [ ] **Testes que falham, o segredo:** com dez contas, três escondidas, procurar no JSON inteiro: nenhum uuid, nenhum apelido de escondida, nenhuma chave `losses` fora de `me`, nenhum XP. As respostas a uma pessoa com o lugar do pódio escondido e com ele nunca ganho são iguais (`toEqual`).
- [ ] **Testes que falham, a chave:** ligada na segunda às 9h, antes de qualquer visita → o pódio não a tem; "Agora não" → `asked` verdadeiro e `shown` falso; tirada → `set_ranking(true)` não a põe; 51 pessoas → 50 linhas, `total` 51 e o próprio lugar certo; sem apelido → `named` falso; visitante → `42501`; bloqueada → `BLOCK`; desligado → nulo nas duas; `rank_goal` apagado com a semana por fechar → `set_ranking` falha, e a chave fica como estava.
- [ ] **Medir:** 200 contas e 50 mil linhas em `xp_log`. Esperado: `my_ranking` abaixo de 300 ms no PGlite. Acima disso, parar e rever a conta antes de seguir.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 5: a moderação

**Entrega:**

```sql
private.banned_nicknames (key text primary key, at timestamptz not null default now())   -- sem dizer de quem era
private.profiles.rename_free boolean not null default false                              -- pode trocar sem esperar os 30 dias

public.admin_rename(player uuid, old text, nickname text, letter uuid, body text) returns jsonb   -- a ficha como ficou
public.admin_rank(player uuid, removed boolean) returns jsonb                                      -- a ficha como ficou
-- player_json ganha "ranking": null (desligado) | { "shown": bool, "out": bool, "week", "all" }   -- os dois lugares, nulos se não os tem
```

| Recusa de `admin_rename` | Código |
|---|---|
| Não administra | `42501` |
| Conta que não existe | `P0002` |
| A própria conta; apelido ou carta fora do formato; o novo tem a mesma chave do antigo | `22023` |
| Conta bloqueada (não recebe carta) | `NMAIL` |
| O apelido da conta já não é `old` | `NMOVE` |
| O novo é de outra conta, está reservado ou é proibido | `NTAKE` |
| O id da carta já é de outra carta | `23505` |

- Na mesma transação: proíbe a chave antiga, apaga a linha dela em `nicknames`, reserva a nova, liga `rename_free` e grava a carta, sem presente. Repetir com a mesma `letter` devolve a ficha e não faz nada.
- `claim_nickname` recusa chave proibida com `TAKEN`, que o servidor e a web já conhecem. `nickname_free_at` é nulo com `rename_free`, que volta a falso na primeira troca da pessoa: dali em diante, valem os 30 dias.
- `admin_rank`, `admin_block` e `admin_unblock` chamam `close_weeks` antes de mudar. `admin_rank` na própria conta → `22023`.
- O filtro de palavras é do servidor do jogo e não passa por aqui: quem escolhe é o autor.

- [ ] **Testes que falham** (`moderation.test.ts`, `nicknames.test.ts`, `admin.test.ts`): cada recusa da tabela, e nada mudou depois dela; a troca aparece em `my_progress`, na lista do amigo e em `seat_card`; o antigo → `TAKEN` para a própria pessoa e para outra, também com outra caixa e acento, e também depois de a conta ser excluída; trocar na hora → aceito, e de novo → `TOO_SOON`; quem tinha trocado há 5 dias também pode na hora; a
  mesma carta duas vezes → uma carta, um apelido; tirar e pôr de volta com a chave ligada e desligada; tirada na segunda de manhã, antes de alguém fechar a semana → ela ainda estava no pódio, e o lugar aparece vago; XP, guizos e medalhas iguais depois de tudo.
- [ ] **Medir** `admin_players` com as 200 contas e as 50 mil linhas da Tarefa 4. Esperado: abaixo de 1 s. Acima disso, os lugares são calculados uma vez por página, e não por conta.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 6: os documentos, a prova e o banco de verdade

- [ ] `supabase/LEIAME.md`, seção "O ranking": as tabelas; ligar e desligar; o que acontece com a semana que acaba desligada; `rank_goal` e `podium_prizes`; ao limpar o banco, apagar `rank_weeks`, que não aponta para conta nenhuma, e inserir outro `rank_since`. `numeros-do-jogo.sql`: quantos aparecem, quantos jogaram em cada semana e quantos pódios, só totais.
- [ ] Repositório das cópias, numa branch: uma semana fechada, um pódio e um apelido proibido em `test/origem.sql`, os valores em `test/copia.sh` e, em `test/disputa.sh`, ao mesmo tempo, sem nenhum `deadlock detected`:
  - duas pessoas abrem o jogo na segunda: uma linha em `rank_weeks` e três lugares;
  - a campeã abre duas abas: um pagamento só;
  - uma abre o jogo e outra desliga a chave: o pódio tem a segunda ou não, e nunca um lugar repetido;
  - uma abre o jogo e a terceira colocada exclui a conta: dois ou três lugares, e a exclusão acontece.

  Rodar `testes.yml` com a branch da migração. Esperado: verde.
- [ ] Advisor, push e PR para a `main`. Esperado: `check` e `e2e` verdes.
- [ ] **Com o sim do autor:** a migração inteira num bloco que termina em erro e se desfaz, com doze contas de mentira, uma semana jogada, o pódio pago e um apelido trocado. Conferir depois que `private.rank_weeks` não existe, e comparar `ranked` das partidas de verdade com a conta feita à mão.
- [ ] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: `rank_on` em 0, as três tabelas vazias, ninguém com `rank_shown`, e o site no ar abrindo o Início, a Jornada, um perfil e o painel como antes. Verificador de segurança: só "RLS ligada sem regra".
- [ ] Outra `copia.yml` e, com ela verde, `ensaio.yml`. Merge dos dois PRs, com o sim do autor.

---

# Entrega 2: as telas (branch `progressao/ranking-telas`)

## Arquivos

| Arquivo | O que faz |
|---|---|
| `packages/web/art/gerador/podio.ts`, `art/gerador/podio/pecas.ts`, `src/assets/podio/{coroa,chapeu,leque}.webp`, `src/assets/guizos/coleira-guizo.webp` | As quatro peças, de `premios.ts` |
| `packages/web/src/model/podium.ts` | As três peças e os nomes. Entra no JavaScript inicial: só isto |
| `packages/web/src/model/{ranking,ranking-copy}.ts`, `src/app/ranking.ts` | A resposta conferida, os textos e os pedidos da tela |
| `packages/web/src/app/{account,supabase,progress,router,App,admin}.ts(x)` | A porta, o pódio no progresso, a rota e os dois atos do painel |
| `packages/web/src/ui/screens/Ranking.tsx`, `src/ui/ranking/{Podium,Mine,List,Closed,ranking.css}` e `useRanking.ts` | A tela |
| `packages/web/src/ui/podium/{PodiumPiece,PodiumNotice}.tsx` | A peça, com o endereço da imagem, e a janela |
| `packages/web/src/ui/{menu/UserMenu,screens/Home,screens/Journey,screens/FriendProfile,screens/Privacy}.tsx`, `src/model/{progress,wallet,wallet-copy,items}.ts` | Onde o pódio aparece |
| `packages/web/src/ui/admin/{RankingPart,RenameDialog}.tsx`, `src/model/{admin,admin-copy}.ts` | "Apelido e ranking", na ficha |
| `packages/web/test/ranking-fixtures.ts`, `packages/web/e2e/ranking.spec.ts` (novos) | As respostas de mentira, e o E2E contra o SQL de verdade |

### Tarefa 7: as quatro peças

- [ ] Levar os desenhos de `premios.ts` para `art/gerador/podio/pecas.ts`, sem mudar o traço, e o roteiro no molde de `guizos.ts`: 384 × 384, qualidade 0,85. Rodar; `git status` mostra quatro WebPs novos e nenhum outro. Comparar com os do protótipo, lado a lado. `art/LEIAME.md` ganha a linha.
- [ ] `vitest --clearCache`. Commit.

### Tarefa 8: a porta, o modelo e o apelido trocado

**Entrega:**

```ts
// model/podium.ts
export type Place = 1 | 2 | 3;
export const PIECES: Record<Place, { art: 'coroa' | 'chapeu' | 'leque'; name: string; the: string }>;   // "Coroa" e "a coroa"…
export interface Podium { place: Place; wins: number; from: string; to: string; until: string; prize: Prize; seen: boolean }

// model/ranking.ts: null se a resposta não serve. Uma linha torta sai, e as outras ficam.
export type Board = 'week' | 'all' | 'level';
export interface RankRow { place: number; nickname: string; level: number; race: Race | null; score: number; podium: Place | null; me: boolean }
export interface RankBoard { open: boolean; total: number; rows: RankRow[]; me: { place: number | null; wins: number; losses: number } }
export interface Ranking {
  phase: 'BEFORE' | 'CLOSED' | 'OPEN'; start: string; week: { from: string; to: string }; since: string; played: number; goal: number; closing: boolean;
  named: boolean; asked: boolean; shown: boolean; out: boolean; level: number; prizes: [Prize, Prize, Prize];
  boards: Record<Board, RankBoard>;
  podium: { from: string; to: string; places: ({ nickname: string; race: Race | null; wins: number; me: boolean } | null)[] } | null;
}
export function parseRanking(value: unknown): Ranking | null;

// app/ranking.ts: não rejeitam. 'off' é desligado, e null, sem resposta.
export function askRanking(controller: AccountController): Promise<Ranking | 'off' | null>;
export function sendShown(controller: AccountController, shown: boolean): Promise<Ranking | 'off' | null>;

// AuthPort
ranking(): Promise<unknown>; setRanking(shown: boolean): Promise<unknown>; dismissPodium(week: string): Promise<void>;
adminRename(player: string, old: string, nickname: string, letter: { id: string; body: string }): Promise<unknown>;
adminRank(player: string, removed: boolean): Promise<unknown>;
```

- `Progress` ganha `ranking: boolean` (faltando, falso) e `podium: Podium | null`. `ProgressStore.dismissPodium(from)` marca `seen` na hora, só daquela semana, e nenhuma resposta que já tinha saído a traz de volta, como em `dismissLosses`.
- `Move` ganha `place: Place | null` e o motivo `PODIUM`. `items.ts` ganha `coleira-guizo`, tipo `collar`, `from: 'podium'`: "Coleira de guizo", "a Coleira de guizo". Ela não entra na coleção nem nas cartas do painel. Na mochila: "Por enquanto, sem dono.". No extrato: "1º lugar na semana".
- **O apelido trocado à força.** Hoje o reservado nesta página (`#claimed`) vence o do banco para sempre, e o menu do avatar lê a cópia guardada na conta. Passa a valer o da resposta **pedida depois** da reserva, e, quando o apelido do banco difere da cópia da conta, `refresh()` a corrige com `keep`. Resposta pedida antes da reserva não desfaz nada. A mesa
  não precisa de nada: `seat_card` já manda o do banco.

- [ ] **Testes que falham** (`ranking-model.test.ts`, `ranking-ask.test.ts`, `progress.test.ts`, `progress-store.test.ts`, `wallet.test.ts`, `wallet-copy.test.ts`, `items.test.ts`): cada campo torto; lugar fora de 1 a 3; `race` desconhecida → nula; a conta que muda no caminho; o banco de hoje, sem os campos → `ranking` falso e `podium` nulo; "Entendi" e a resposta atrasada; reservou "Bia", o painel trocou por "Jogador 4821", nova resposta →
  campo e menu dizem "Jogador 4821"; resposta que tinha saído antes da reserva → segue "Bia"; banco sem apelido → a cópia da conta não é apagada.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 9: a tela `/ranking`

**Entrega:** rota `{ name: 'ranking' }`, a tela por `import()` e `useRanking()`, que guarda a resposta e deixa um pedido que escreve por vez.

| O que aparece | Regra |
|---|---|
| "Quer aparecer?" | `asked` falso, `out` falso e `named`. Enquanto está ali, "Quem te vê" e o botão "Aparecer no ranking" não aparecem |
| Pódio | Só em Semana, com `podium`. Com `closing`, o texto do item 4 no lugar dele |
| "Você nesta semana" e os outros | Some na Semana em `BEFORE`. O lugar só com a lista aberta. Sem apelido, o convite a jogar |
| "Se a semana acabasse agora…" | Lugar de 1 a 3 na Semana, com a frase de quem aparece ou a de quem não aparece |
| Lista | Dez à vista; "Ver todos" até 50, "Ver os 50 primeiros" acima. Fora do corte, a própria linha vem embaixo, com o salto |
| Datas | `weekText('2026-12-28', '2027-01-03')` → "de 28 de dezembro a 3 de janeiro"; no mesmo mês, "de 11 a 17 de janeiro" |
| Desligar a chave com a peça à vista | A janela "Sair do ranking?" antes. Sem peça, direto |
| Chave ou "Aparecer" sem resposta | A tela fica como estava, e "Não deu para guardar agora. Tente de novo." |

- Depois de `sendShown` com resposta, `progress.refresh()`: a peça do Início muda junto. A aba escolhida fica na tela, não no endereço.
- Carregando, sem conexão, sem conta, bloqueada e tirada pelo painel seguem o protótipo; desligada, o item 6.
- O CSS sai do `novo.css` do protótipo.

- [ ] **Testes que falham, a tela** (`ranking.test.tsx`, `ranking-copy.test.ts`): cada cena de "Ranking" e de "Lista fechada"; as datas, com o fuso do teste em Londres e em Brasília; 10, 11, 50 e 51 pessoas; a própria linha em 11º e em 60º; singular de vitória e derrota; o lugar e a peça para quem ouve a tela; axe limpo.
- [ ] **Testes que falham, a chave:** dois toques → um pedido; sem resposta → a chave volta, com o recado; a resposta de uma conta não chega à outra; o foco depois de "Aparecer" e de "Agora não", cujo painel some, vai para o recado ou para as abas; "Sair do ranking?" cancelada → nada muda.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 10: o Início, a Jornada, o perfil e a mochila

- A peça do Início é `<PodiumPiece place>` sobre a foto. O botão do avatar tem `aria-label`, que esconde o que está dentro dele: a peça entra no próprio nome, "Sua conta: nível 11, Cavaleiro, Coroa da semana passada".
- **A janela "Você subiu ao pódio!"** aparece no Início, com `podium` e `seen` falso, depois da abertura e depois do aviso de quem saiu: nunca duas ao mesmo tempo. Ela e os textos entram por `import()`, só quando há uma; se o arquivo não vem, não aparece nada, e ela tenta na próxima visita. "Entendi", Esc e "Ver o ranking" chamam `dismissPodium`.
- Os prêmios dela são os de `podium.prize`: sem a Coleira, "A Coleira você já tem: é uma só por pessoa."; sem nada, porque os guizos estão desligados, a lista some.
- A porta do ranking fica embaixo das da loja e da coleção, só com `progress.ranking`. No perfil, `podium` desconhecido ou nulo não mostra nada.

- [ ] **Testes que falham** (`home-podium.test.tsx`, `podium-notice.test.tsx`, `journey.test.tsx`, `friend-profile.test.tsx`, `journey-wallet.test.tsx`): cada cena de "Pódio" e de "Perfil do amigo"; a janela e o aviso de saída juntos → um de cada vez; "Entendi" e voltar ao Início → não volta; convidado e bloqueada → nada; a porta com o ranking desligado → não há; axe limpo.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 11: o painel

**Entrega:** `Player` ganha `ranking: { shown: boolean; out: boolean; week: number | null; all: number | null } | null`; `Deed` ganha `{ kind: 'rename'; player; old; nickname; letter: { id; body } }` e `{ kind: 'rank'; player; removed: boolean }`; as recusas ganham `NMOVE` e `NTAKE`.

- "Apelido e ranking" fica acima do "Bloquear conta". O recado destes dois atos sai dentro dela, e o dos outros, onde já sai. Na própria conta e na bloqueada, só a linha que diz como ela está, sem botão. Com o ranking desligado, sai a linha e "Tirar do ranking", e fica "Trocar o apelido", que serve também a amigos e oponentes. Conta sem apelido não o tem.
- O apelido sugerido é "Jogador" e quatro algarismos sorteados a cada abertura da janela. O corpo da carta é o do protótipo, em `admin-copy.ts`: com dois apelidos de 20, tem 266 letras, abaixo das 300.
- O id da carta nasce com a janela e vale até ela fechar: "Tentar de novo" repete o mesmo pedido.
- A janela vem antes do recado, como as outras do `PlayerSheet`.

- [ ] **Testes que falham** (`admin.test.ts`, `admin-copy.test.ts`, `admin-ask.test.ts`, `admin-sheet.test.tsx`): cada cena de "Painel"; as quatro linhas do item 7; vai o apelido que estava na tela; a carta do maior caso ≤ 300; sem resposta e de novo → o mesmo id; campo vazio → vai o sugerido; pôr de volta com a chave ligada e desligada; axe limpo.
- [ ] Ver falhar, escrever, ver passar. Commit.

### Tarefa 12: fechar a Entrega 2

- [ ] `/privacidade`, com os trechos novos da cena "O texto novo", no mesmo PR. `packages/web/CLAUDE.md`, seção "Ranking": o que é do banco; dia nunca passa por `Date`; a peça no nome do botão; uma janela por vez; o apelido confirmado. Smoke: `rk-tabela`, "Buscando o ranking…" e "Você subiu ao pódio!" fora do inicial, e ele abaixo de 205 KB.
- [ ] `ACCOUNT_RPC`, em `e2e/helpers.ts`, passa a cobrir `set_ranking` e `dismiss_podium`. E2E `ranking.spec.ts`, contra o SQL de verdade, com as contas e os recibos postos no banco pelo teste: a primeira visita com nove contas, a décima joga e a lista abre; ligar a chave e se ver; a semana vira, a campeã abre o Início, lê a janela, vê a coroa e os 100 guizos no extrato, e o amigo vê a coroa no perfil; ela sai do ranking, e o lugar
  fica vago para outra pessoa; o painel troca um apelido, a carta chega, e a pessoa escolhe outro na hora.
- [ ] As medidas em 360 × 640, 390 × 844, 740 × 360, 768 × 1024 e 1366 × 768, nos dois temas, sem rolagem de lado e limpas no axe, ao lado do protótipo. Anotar aqui o que saiu diferente e mostrar ao autor.
- [ ] Advisor, push e PR. Esperado: `check` e `e2e` verdes. Merge.

---

# Entrega 3: no ar

### Tarefa 13: publicar, ligar e a primeira segunda-feira (com o sim do autor)

- [ ] Publicar com `pnpm deploy:server`, ainda desligado: nada muda, menos a `/privacidade`.
- [ ] `copia.yml`, verde. Ligar: `insert into private.game_values (key, value) values ('rank_on', '1');`. **A semana só começa na segunda-feira seguinte:** ligado até domingo, 03/01/2027, começa em 04/01; depois disso, em 11/01.
- [ ] Com a conta do autor: a porta na Jornada, a primeira visita, as três abas, ligar e desligar a chave, e a ficha no painel. Com a segunda conta dele: trocar o apelido pelo painel, a carta e a escolha de outro; tirar do ranking e pôr de volta.
- [ ] Outra `copia.yml` e o `ensaio.yml`, verdes.
- [ ] Na segunda-feira em que a primeira semana fechar: uma linha em `rank_weeks`, com a conta certa de quem jogou.
- [ ] Spec: a E7 fechada, e este plano com o que foi feito.
- Algo errado: `rank_on` em 0. As escolhas e os pódios ficam guardados.

**O que não se prova no ar:** com menos de 10 contas jogando, a lista da semana e o pódio só aparecem nos testes e na prova desfeita. Para vê-los antes, o autor pode baixar `rank_goal` por uma semana; a mudança vale também para o Geral e o Nível, que abrem e não fecham mais. Recomendação: não mexer, e esperar as 10.

## O que fica para depois

| O quê | Quando |
|---|---|
| A peça na mesa e na abertura | Pede `seat_card` e o servidor do jogo. Quando houver pódio de verdade |
| Pet no ranking e Coleira em uso | E8 |
| Pedido a um responsável, na compra de guizos | Com a venda (§4.6) |
| Guardar as somas prontas, em vez de contar a cada visita | Se `my_ranking` passar de 300 ms no banco de verdade |
