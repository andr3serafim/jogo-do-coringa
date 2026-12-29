# Painel, correio e bloqueio, PR 1: o banco

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans, na própria sessão, sem subagentes. Os passos usam `- [ ]`.

**Objetivo:** o banco passa a saber quem administra, guardar cartas, bloqueios e acessos, e responder ao painel e ao correio. Nada muda para quem joga hoje.

**Arquitetura:** uma migração. Quatro tabelas em `private`, fechadas à API, e funções `security definer` com uma casca `security invoker` em `public`, como na E2 e na E3. Presente e
devolução entram por `private.deliver`, que já impede pagar duas vezes. A única função de hoje que muda é `private.me()`, que passa a recusar a conta bloqueada.

**Peças:** Supabase (Postgres 17, PostgREST), PGlite e Vitest.

**Especificação:** `docs/superpowers/specs/2026-12-28-painel-jogadores-design.md` (§3, §4, §5, §8 e a parte 1 do §9). Ponto de partida: `banco-rascunho.sql` e `banco-prova.test.ts.txt`, na
pasta do protótipo.

**Estado:** aprovado pelo autor em 28/12/2026, com as três recomendações do quadro abaixo. **Aplicada no banco de verdade em 28/12/2026**, como `20261228204724`, depois do ensaio desfeito e da cópia de segurança. Mesclada na `main` no mesmo dia (#128), com o repositório das cópias. Conferido contra a `main` `ee8b8ebc` em 28/12/2026: o rascunho passa em cima das migrações de hoje (187 testes atuais e os 2 dele), e a última migração do
banco de verdade é a da E3, `20261228161607`.

## O que o autor decide

Item sem marca está recusado. Aplicar, mesclar e publicar pedem um sim próprio, um a um.

| # | O que não bate | Recomendação | Por quê |
|---|---|---|---|
| 1 | O §5 diz que por `private.me()` passa tudo o que a pessoa pede. **O apelido não passa:** quem o troca é o servidor do jogo, por `claim_nickname`. Sem mais nada, a conta bloqueada troca de apelido | Recusar no servidor, no PR 2, com o mesmo `is_blocked` das salas. O banco não muda por isso | O §4.2 lista o que continua, e trocar apelido não está lá. As partidas anteriores também não passam por `me()`, e aí está certo: elas continuam |
| 2 | O §9 pede a cópia e o ensaio, mas não diz que os testes do repositório das cópias conferem a lista exata das tabelas e quantos números do jogo há: **com esta migração, reprovam**, e o `LEIAME` manda rodá-los antes de aplicar | Uma branch e um PR lá, junto deste (Tarefa 6) | É também o único lugar com duas conexões, onde dá para provar "pegar" e "desfazer" ao mesmo tempo. A E3 fez igual |
| 3 | O §9 pede que o verificador de segurança "não acuse nada". Ele já acusa hoje: uma nota "RLS ligada sem regra" por tabela fechada, e o aviso de senha vazada, que não vale para quem só entra com o Google | A parte 1 está pronta quando ele não acusar **nada além disso**. As quatro tabelas novas somam quatro notas | A nota é a consequência de fechar a tabela à API, que é o que se quer |

**Para o PR 2, sem travar este:** a mochila da Jornada só lista movimento com guizos (`Backpack.tsx`). Carta que leva só o ovo não aparece como "Presente", nem desfazê-la como "Acerto",
ao contrário do §3.5 e do §4.1. O item em si entra e sai certo. A proposta vem no plano do PR 2.

## O que muda do rascunho

Visto em 28/12/2026 com o rascunho num banco descartável, menos a segunda e a quarta linhas, que vêm da leitura do código. Cada linha ganha um teste.

| O rascunho | Fica |
|---|---|
| Id de carta repetido com outro texto, outro presente ou outra pessoa responde como se tivesse mandado, e nada vai | Recusa com `23505`. Igual em tudo: responde como na primeira vez |
| A repetição passa de novo pelas recusas. Se os guizos forem desligados ou a conta bloqueada no meio, a carta que **já foi** volta como erro | A repetição é reconhecida antes das recusas que mudam com o tempo |
| O banco aceita carta para conta bloqueada; só o botão some | Recusa com `NMAIL`, que não se confunde com `BLOCK` (quem pede está bloqueado) nem com `55000` (guizos desligados) |
| Abrir o correio marca como lidas também as cartas que não vieram na resposta: a que chegou naquele instante e as de antes das 50 | Marca só as que devolve |
| O envelope conta todas as cartas, e a tela mostra 50. Com 55, ele nunca zera | As duas contas usam as mesmas 50, e presente por pegar tem lugar garantido entre elas: ele não vence (§4.1) |
| Sem a linha `letter_items`, qualquer item passa | Erro, e nada é mandado |
| Item escrito `1.0` (só à mão: a tela manda 1) é aceito, e depois a carteira da pessoa não abre mais (`22P02`) | O banco grava sempre o inteiro 1 |
| Mensagem só com quebras de linha é aceita; desbloquear conta que não existe responde vazio | `22023` e `P0002` |

## Regras que valem em toda tarefa

- Repositório público: nenhum id, e-mail, chave ou número real de conta em arquivo, teste, commit ou PR. Nos testes, contas sorteadas.
- Só o projeto `ixzazahwpjkhyhbemieo`. **Nada no banco de verdade** até a Tarefa 7.
- Não mudam: `my_progress`, `my_wallet`, `turn_card`, `apply_pending`, `record_training` e `deliver`. A E4 refaz as seis.
- **Uma migração de cada vez.** Antes de começar, antes do PR e antes de aplicar: a lista de migrações do banco e a branch `progressao/conquistas`. Se a E4 entrar primeiro, trazer a `main`, dar a este
  arquivo um número maior e refazer a prova inteira em cima dela. Aquela branch não é nossa: só ler.
- Tabela: RLS ligada e `revoke all` de `public`, `anon`, `authenticated` e `service_role`. Função: `set search_path = ''`, `revoke all` dos quatro e só depois os `grant`. Nenhum gatilho em `auth.users`.
- `create or replace` em `private.me()` mantém as permissões dela: não refazer.
- O dia é o de Brasília (`private.game_day`), e a hora é a do banco. Nos testes, os dias saem de `private.game_day(now())`, nunca de `current_date` (UTC) nem da data fixa de `Bank.account()`.
- Cada teste é visto falhar antes. Localmente, só `test/bank`; o resto é do pre-push e da CI.

## Foco da revisão

1. **A resposta se perde, e algo muda antes de tentar de novo.** A carta que já foi responde como mandada, mesmo com os guizos desligados ou a conta bloqueada no meio. Tarefa 4.
2. **Mais de 50 cartas.** O envelope zera depois de abrir, a que não apareceu não vira lida, e um presente velho por pegar continua à vista. Tarefa 4.
3. **Desfazer um presente já gasto, com o ovo junto.** O saldo para em zero, o item sai só se ainda houver, e desfazer de novo não tira mais nada. Tarefa 4.
4. **A virada do dia.** 23:59:59 de ontem e 00:00:00 de hoje, em Brasília, caem em dias diferentes na partida, no treino, na conta nova e no acesso. Tarefa 3.
5. **Bloqueada no meio de uma sala.** O recibo que chega depois paga o XP e os guizos de sempre (§4.2). Tarefa 5.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/20261228204724_painel_correio_e_bloqueio.sql` (novo) | Tudo. O número é o que o banco deu ao aplicar |
| `packages/server/test/bank/admin.test.ts` (novo) | Acesso, jogadores, histórico, acessos e bloqueio |
| `packages/server/test/bank/letters.test.ts` (novo) | Mandar, ler, pegar e desfazer |
| `packages/server/test/bank/bank.ts` | `admin(): Promise<string>`, uma conta que administra; `reset()` também esvazia `private.visits`, que não sai com as contas |
| `supabase/LEIAME.md` | As tabelas novas e o que se faz à mão |

---

### Tarefa 1: as tabelas, quem administra e os acessos

**Entrega:**

| Tabela | Colunas |
|---|---|
| `private.admins` | `account`. Nasce vazia |
| `private.blocks` | `account`, `reason` (1 a 100), `at` |
| `private.letters` | `id`, `account`, `body` (1 a 300), `coins` (0 a 1000), `items`, `sent_at` em milissegundos, `read_at`, `taken_at`, `undone_at`. Índice `(account, sent_at desc)` |
| `private.visits` | `day`, `signed`, `total`. Chave `(day, signed)`. Sem conta nenhuma |

As três primeiras: `account` aponta para `auth.users`, com `on delete cascade`. Em `private.game_values`, `letter_items` = `["ovo"]`, desde `-infinity`.

```sql
private.is_blocked(account uuid) returns boolean       -- public.is_blocked: só service_role
private.count_visit(signed boolean) returns void       -- public.count_visit: só service_role; nulo conta como sem conta
private.me() returns uuid                              -- a de antes, mais: bloqueada → BLOCK
private.admin() returns uuid                           -- me(), e fora de private.admins → 42501
```

- [x] **Testes que falham, as tabelas:** ler cada uma das quatro como `anon`, `authenticated` (também quem administra) e `service_role` → `42501`; `private.admins` nasce vazia; excluir a conta esvazia `admins`, `blocks` e `letters`.
- [x] **Testes que falham, `me()`:** sem sessão → `42501`; bloqueada (linha posta à mão) → `BLOCK` em `my_progress`, `my_wallet`, `turn_card(1)`, `record_training('a', 'facil')` e `dismiss_losses(now())`; sem o bloqueio, as cinco voltam a responder; bloqueada, `delete_my_account()` apaga a conta e a linha do bloqueio.
- [x] **Testes que falham, o servidor:** `is_blocked` → `true` e `false` para `service_role`, e `42501` para `anon` e `authenticated`; `count_visit(true)` uma vez e `(false)` duas → 1 e 2 no dia de hoje; `anon` e `authenticated` → `42501`.
- [x] Rodar `pnpm --filter @coringa/server exec vitest run test/bank/admin.test.ts` e ver falhar; escrever; ver passar com os testes de hoje, que não mudam. Commit.

### Tarefa 2: os jogadores

**Usa:** `private.admin()`. **Entrega:**

```sql
private.letter_json(letter private.letters) returns jsonb   -- { id, body, coins, items, sentAt, read, taken }
private.player_json(player uuid) returns jsonb              -- nulo se a conta não existe
public.admin_players(page integer) returns jsonb            -- { page, pages, total, letterItems, players }
```

| Campo da conta | O que é |
|---|---|
| `id`, `me`, `nickname`, `createdAt`, `level` | `nickname` é só o reservado: sem ele, nulo |
| `coins` | O saldo; nulo com os guizos desligados |
| `games`, `wins` | Recibos com vitória ou derrota, e as vitórias |
| `minutes` | A soma de todas as partidas online, também as sem resultado |
| `trainings` | Linhas `TRAINING` do `xp_log` |
| `lastPlayed` | A última partida ou treino; nulo se nenhum |
| `blocked` | `{ reason, at }` ou nulo |
| `letters` | As 5 últimas não desfeitas, por `sent_at desc, id` |

Vinte por página. Ordem: quem jogou por último; sem partida, a conta mais nova; por fim o `id`. Página nula ou menor que 1 vale 1; acima da última vale a última.

- [x] **Testes que falham, acesso:** `admin_players(1)` para conta comum, sem sessão, `anon` e `service_role` → `42501`; quem administra e foi bloqueado por outro → `BLOCK`.
- [x] **Testes que falham, a ficha:** vitória, derrota e abandonada de 10 min cada, mais um treino → `games` 2, `wins` 1, `minutes` 30, `trainings` 1; `lastPlayed` é o mais novo entre recibo e treino; conta sem nada → zeros e `lastPlayed` nulo; conta com nome nos dados do Google e sem apelido reservado → `nickname` nulo, e a resposta não traz aquele nome; guizos desligados → `coins` nulo; só a de quem pede traz `me` verdadeiro.
- [x] **Testes que falham, as páginas:** 45 contas criadas na mesma hora → 20, 20 e 5, sem repetir nem faltar nenhum `id`, `pages` 3, `total` 45, `letterItems` `["ovo"]`; páginas 0, nula e 99 → 1, 1 e 3; uma conta só → `pages` 1; quem jogou hoje vem antes de quem jogou ontem, e quem nunca jogou, no fim.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 3: o histórico

**Usa:** `private.visits`, `private.admin()`. **Entrega:**

```sql
private.history_of(days integer) returns jsonb   -- nulo: tudo
public.admin_history() returns jsonb             -- { day, week, month, all, visitsSince }; visitsSince é nulo sem nenhum acesso
```

Cada período: `visits`, `signedVisits`, `newAccounts`, `active` (jogaram), `earlier` e `back` (de quem jogou no período anterior, quantos voltaram; em `all`, todos os que jogaram e os que jogaram em mais de um dia),
`games` (cada partida uma vez, pela sala e pelo número) e `left` (as com `left_by`). `day` é hoje; `week`, hoje e os 6 antes; `month`, hoje e os 29 antes.

- [x] **Testes que falham, as contas:** partida entre duas contas ontem, uma em que o outro saiu anteontem, uma há 10 dias, um treino hoje → `day` com `games` 0 e `active` 1; `week` com `games` 2, `left` 1, `earlier` 1 e `back` 1; `month` com `games` 3 e `active` 2; `all` com `back` 2 de `earlier` 2.
- [x] **Testes que falham, os acessos:** 3 hoje (1 com conta), 5 há 6 dias, 7 há 7, 11 com conta há 29, 13 há 30 → `[visits, signedVisits]` de `[3, 1]`, `[8, 1]`, `[26, 12]` e `[39, 12]`; `visitsSince` é o dia mais velho.
- [x] **Testes que falham, a virada:** partida, treino e conta criada às 23:59:59 de ontem → fora de `day` e dentro de `week`; às 00:00:00 de hoje → dentro de `day`. Sempre em Brasília.
- [x] **Teste que falha, acesso:** os quatro de `admin_players`.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 4: as cartas

**Usa:** `player_json`, `letter_json`, `deliver`, `lock_profile`, `coins_of`. **Entrega:**

```sql
private.mail_of(player uuid) returns setof private.letters        -- até 50 não desfeitas: primeiro as com presente por pegar, depois as mais novas
public.admin_send_letter(player uuid, letter uuid, body text, coins integer, items jsonb) returns jsonb   -- player_json
public.admin_undo_letter(letter uuid) returns jsonb               -- player_json
public.my_mail() returns integer                                  -- de mail_of: por ler, ou com presente por pegar
public.my_letters() returns jsonb                                 -- { letters, coins }
public.take_gift(letter uuid) returns jsonb                       -- o mesmo de my_letters
```

- **Mandar, nesta ordem:** `admin()`; a forma (`22023`); `lock_profile` de quem recebe; a carta de mesmo id (igual → responde; diferente → `23505`); quando leva item, a lista `letter_items` (`22000` se a lista falta, `22023` se o item não está nela); guizos desligados com presente (`55000`); conta que não existe (`P0002`); conta bloqueada (`NMAIL`); gravar. A mensagem é aparada de espaço, tabulação e quebra de linha.
- **As travas:** `my_letters`, `take_gift` e `admin_undo_letter` chamam `lock_profile` antes de tocar em carta. Sem isso, abrir o correio e pegar ao mesmo tempo podem travar um ao outro.
- **`my_letters`** marca como lidas só as que devolve, e a resposta ainda diz o que era novo (`read` falso).
- **Por que a trava vem antes de procurar o id:** a tela desiste em 10 s e tenta de novo com o primeiro pedido ainda correndo. Sem ela, o segundo não acharia a carta e voltaria com `23505`, que quer dizer outra coisa.
- **A ordem das cartas** é sempre `sent_at desc, id`: a hora é em milissegundos, e duas podem empatar.
- **As fontes no extrato:** `correio:<id>` e `correio:<id>:volta`, motivo `GIFT`.

- [x] **Testes que falham, mandar:** com 50 guizos e o ovo → a carta em `letters`, o saldo igual e `my_mail` 1; a mesma duas vezes → uma carta; a mesma depois de desligar os guizos, e depois de bloquear a conta → responde como mandada; o mesmo id com outro texto, outro valor ou outra conta → `23505`, e nada muda.
- [x] **Testes que falham, recusar:** id nulo; −1, 1001 e nulo de guizos; `moldura-almanaque`; `{"ovo": 2}`; `items` que não é objeto; mensagem nula, `' '`, `'\n\n'` e com 301 letras → `22023`; `{"ovo": 1.0}` → vai, é pega, e `my_wallet` responde com o ovo; sem `letter_items` → `22000` com item, e vai sem item; conta que não existe → `P0002`; bloqueada → `NMAIL`; guizos desligados → `55000` com presente, e vai sem.
- [x] **Testes que falham, ler:** a primeira leitura traz `read` falso, e a segunda, verdadeiro; carta sem presente lida → `my_mail` 0; com presente por pegar → segue 1; 55 cartas sem presente → `my_mail` 50; ao abrir, 50 na resposta e `my_mail` 0, e as 5 de fora seguem por ler no banco; as mesmas 55, com um presente por pegar na mais velha → ela aparece, no fim da lista.
- [x] **Testes que falham, pegar:** 50 guizos e o ovo → o saldo sobe 50, `taken` verdadeiro, uma linha `GIFT`; de novo → nada muda; a carta de outra pessoa, a desfeita e a que não existe → nada muda, sem erro; guizos desligados depois de mandar → `55000`, e a carta segue por pegar.
- [x] **Testes que falham, desfazer:** antes de pegar → some, e pegar não paga; depois de pegar → o saldo volta ao de antes; com 20 dos 50 na conta → saldo 0, nunca negativo; o ovo que já não está lá → não fica negativo; duas vezes → igual a uma; com os guizos desligados depois de pegar → a carta some e a volta entra no extrato; carta que não existe → `P0002`.
- [x] **Teste que falha, acesso:** as duas do painel, os quatro casos de `admin_players`; as três do jogador, `42501` para `anon`, sem sessão e `service_role`, e `BLOCK` para a conta bloqueada.
- [x] Ver falhar, escrever, ver passar com `wallet.test.ts` e `card.test.ts`. Commit.

### Tarefa 5: bloquear e desbloquear

**Entrega:** `public.admin_block(player uuid, reason text) returns jsonb` e `public.admin_unblock(player uuid) returns jsonb`, as duas com o `player_json`.

- [x] **Testes que falham:** bloquear → `blocked.reason`, `is_blocked` verdadeiro e `BLOCK` para a pessoa; bloquear de novo com outro motivo → troca o motivo e mantém o `at`; a si mesmo, motivo nulo, `' '` e com 101 letras → `22023`; conta que não existe → `P0002` nas duas; desbloquear → `blocked` nulo, e nível, guizos e cartas como estavam; desbloquear quem não está bloqueado → a conta, sem erro; acesso, os quatro casos de `admin_players`.
- [x] **Teste que falha, a sala em que ela já estava:** bloqueada, chega o recibo de uma vitória → o XP e os guizos entram, e aparecem ao desbloquear.
- [x] Ver falhar, escrever, ver passar com `test/bank` inteiro. Commit.

### Tarefa 6: os documentos, as cópias e o PR

- [x] **Estragar de propósito**, um por vez, e ver um teste reprovar: tirar `admin()` de cada função do painel; tirar o desempate por `id`; trocar `game_day` por `::date`; tirar o `greatest` da volta dos guizos; marcar todas como lidas. Desfazer cada um. As travas não entram aqui: quem as prova é o repositório das cópias.
- [x] `supabase/LEIAME.md`: as quatro tabelas; pôr quem administra (`insert into private.admins select id from auth.users where email = '<e-mail>';`, no editor do Supabase, nunca no repositório); **limpar o banco também apaga essa linha**, e é preciso pô-la de novo; `letter_items`; a carta se desfaz pelo painel, nunca apagando a linha.
- [x] O desenho: §5 e §9 com o que o autor aprovar da tabela do alto, e o que mudou do rascunho.
- [x] **Repositório das cópias** (decisão 2), numa branch: em `test/origem.sql`, quem administra, um bloqueio, uma carta pega, uma por pegar e um acesso; em `test/copia.sh`, as quatro tabelas e `game_values` com um a mais; em `test/disputa.sh`, a mesma carta mandada duas vezes ao mesmo tempo → as duas respondem como mandada, e há uma; pega em duas abas → um presente; pegar contra desfazer → ou nada entrou, ou entrou e voltou, com o saldo igual ao de antes.
- [x] Trazer a `main`, conferir a E4, advisor e push de `painel/banco`. Só então o push da branch das cópias e o `testes.yml` dela com `-f branch=painel/banco`, que lê as migrações do GitHub. Esperado: verde. O push de lá também dispara uma execução contra a `main` do jogo, que ainda não tem as tabelas: essa sai vermelha, e é o esperado.
- [x] Os dois PRs, com "(não mesclar ainda)" no título. Esperado aqui: `check` e `e2e` verdes. **Parar e esperar o autor.**

### Tarefa 7: aplicar no banco de verdade (só com o sim do autor, um por passo)

- [x] Nenhuma migração nova no banco, nenhuma da E4 a caminho, e ninguém ligando a E3 naquela hora.
- [x] A migração inteira num bloco que termina em erro e se desfaz, com contas de mentira: uma carta mandada, pega e desfeita, um bloqueio, um acesso e a permissão de cada papel. Conferir depois que `private.letters` não existe e que `private.me()` é a de antes.
- [x] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: quatro tabelas vazias, saldos e XP iguais aos de antes, o verificador como na decisão 3.
- [x] Outra `copia.yml` e, com ela verde, `ensaio.yml`. O autor põe a linha dele em `private.admins`.
- [x] Com o sim dele, mesclar o PR do jogo; `testes.yml` da branch das cópias contra a `main`, verde; mesclar o das cópias. Conferir a ponta e apagar o worktree e a branch: o PR 2 ganha os seus.

Até o PR 2 estar no ar, ninguém escreve carta nem bloqueio à mão no banco de verdade: não há correio para recebê-los, e a `/privacidade` ainda não fala deles.
