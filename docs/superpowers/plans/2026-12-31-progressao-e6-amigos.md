# E6 da progressão: amigos

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans. Os passos usam `- [ ]`.

**Objetivo:** quem está na conta adiciona quem conhece, vê o perfil dessas pessoas e as chama para uma partida num toque, sem ficar exposto a estranhos.

**Arquitetura:** o banco decide tudo: quem acha quem, quem pode pedir, o limite de 100 e o que cada um vê. Uma amizade é uma linha só para os dois, e nenhuma resposta traz o identificador da conta do outro. O fim da partida
descobre o oponente pelo recibo que o servidor do jogo já grava. O convite abre a sala por link de hoje e avisa o amigo por uma pergunta periódica. **O servidor do jogo não muda.**

**Peças:** Supabase (Postgres 17, PostgREST), PGlite nos testes, React, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§7, §12.3 a §12.7, §13 e a E6 no §15.3). **Protótipo aprovado:** `docs/superpowers/specs/2026-12-31-amigos-direcoes/` (abra o `prototipo.html`).

## O mapa

| Entrega | O que põe no ar | Tarefas |
|---|---|---|
| **1. Banco** | Código, busca, pedidos, amizades, bloqueios, limites, perfil e o fim da partida. **Feita em 31/12/2026:** no banco de verdade, pela migração `20261231195652`, ligada com a Entrega 2 | 1 a 6 |
| **2. Telas** | Medalhão no Início, `/amigos`, adicionar, perfil e o botão no fim da partida. **Feita em 31/12/2026:** PR 166, no ar e ligada | 7 a 14 |
| **3. Convite** | Desafiar um amigo, o aviso dentro do jogo e "Caio aceitou!". **Feita em 01/01/2027:** PR 171, migração `20270101201922`, no ar | 15 a 20 |

**Uma sessão, uma branch e um PR por entrega**, mesclado com a CI verde antes de a sessão fechar. Aplicar no banco, publicar e ligar pedem um sim do autor, um a um.

## O que o autor decidiu em 31/12/2026

| Tema | Decisão |
|---|---|
| Como a conta nasce | **Fechada a estranhos.** Pede amizade só quem tem o código ou jogou com ela numa sala por link. Na primeira visita, a tela pergunta se quer abrir as duas chaves |
| As duas chaves | "Achar pelo apelido" e "Pedidos de quem veio da Busca", desligadas de início. **Não há chave geral:** para cortar o código, gera-se outro; para cortar alguém, bloqueia-se |
| Código | 8 letras e números. Gerar outro mata o antigo e os links na hora; amigos e pedidos continuam |
| Pedidos | Até 20 por dia. Sem resposta, somem em 30 dias. Recusa em silêncio: quem pediu segue vendo "enviado". Novo pedido à mesma pessoa só chega depois de 30 dias |
| Busca pelo apelido | Só o apelido inteiro, nunca uma lista. Mostra apelido, nível e patente. "Não existe", "não deixou" e "bloqueou você" dão a mesma resposta: "Ninguém apareceu" |
| Remover | Sem aviso, sai dos dois lados; para voltar, é só pedir de novo |
| Bloquear | Desfaz a amizade. O outro não acha, não pede, não convida e não fica sabendo. A Busca ainda pode juntar os dois |
| Limite | 100. Se um dos dois já tem 100, aceitar não funciona, a tela diz de quem é o limite, e o pedido continua ali |
| Fim da partida | Sala por link: sempre que os dois têm conta. Busca: só se o outro ligou a chave. Convidado, nunca. Entre amigos, o botão some |
| O que o amigo vê | Nível, patente, molduras, insígnia, títulos, conquistas, vitórias online e **todos os decks e Coringas que a pessoa tem**, com "Em uso". Pet, só na E8. Nunca derrotas, sequência, placar entre os dois, guizos nem foto |
| Conquista secreta | "???" para a que quem olha ainda não ganhou |
| Convite | Aviso em qualquer tela de menu, nunca durante a partida. Vale enquanto a sala estiver aberta, até 24 h. "Agora não" some só para quem recebeu, e quem convidou não é avisado. Aceitar já entra pronto |
| "Caio aceitou!" | Regra nova: se quem convidou saiu da sala, recebe o mesmo cartão, com "Entrar na sala" |
| Chat | Sem filtro na sala aberta por convite, como em toda sala por link |
| Entrada | Medalhão no alto do Início, ao lado do correio |

Os textos que valem são os do protótipo, em `app.tsx`. **Copie, não reinvente.**

## O que falta o autor aprovar

O protótipo não mostrou estes. **Os itens 1 a 9 foram aprovados pelo autor em 31/12/2026, e os itens 10 a 12, em 01/01/2027.** **Os quatro primeiros viram regra no banco: a sessão da Entrega 1 abre por eles, antes da migração.** A da Entrega 2 abre pelos itens 5 a 9, e a da Entrega 3, pelos outros.

| # | O quê | Recomendação |
|---|---|---|
| 1 | Conta sem apelido em `/amigos` | "Escolha o seu apelido para ter amigos.", com o campo de Jogar online. Sem apelido não há código, pedido nem busca |
| 2 | Teto de buscas, contra quem testa apelidos sem parar | 100 por dia: "Você já procurou 100 vezes hoje. Amanhã dá para procurar de novo." |
| 3 | Pedir amizade no fim da partida só vale por 1 dia, e o botão some com a lista cheia ou os 20 pedidos gastos | Assim |
| 4 | A vitória porque o outro saiu entra nas "vitórias online" do perfil? | Não. O jogo já não paga por ela (§3.3) |
| 5 | Um botão que ficou sem resposta | "Não deu para guardar agora. Tente de novo." |
| 6 | O pedido que o outro cancelou, ou que venceu, com a tela aberta | "Este pedido não está mais aqui." |
| 7 | Endereço do perfil de quem já não é amigo | "Só amigos veem este perfil.", com "Voltar aos amigos" |
| 8 | Link do código aberto sem conta | "Alguém quer jogar com você" e "Entre com a sua conta para pedir amizade.", com "Entrar com Google". Depois do Google, volta ao link. E, até a Entrega 3, `/amigos` sem conta diz: "Entre com a sua conta para ter amigos e ver o perfil deles. Sem conta, você segue chamando quem quiser pelo link da sala." |
| 9 | Amigos desligado | O medalhão e o botão do fim somem, e `/amigos` leva ao Início |
| 10 | O convite não chegou ao amigo (sem rede, ou a amizade acabou) | A sala abre do mesmo jeito: "O convite não chegou a Caio. Mande o link da sala." |
| 11 | "Caio aceitou!" em outro aparelho | Só aparece no aparelho que criou a sala: nos outros, ela diria "sala cheia" |
| 12 | Aviso durante a Busca | Aparece: aceitar sai da fila |

**Não entra:** conversa entre amigos, ver quem está jogando, ranking de amigos, pedido de comida (E8), aviso fora do jogo.

**Decidido também em 01/01/2027, na abertura da Entrega 3:**

- **O título "Quem Ri por Último" sai da coleção no perfil do amigo** enquanto quem olha não ganhou a conquista secreta que o dá. Em uso, continua na fita do palco: todo oponente já o vê.
- **Desbloquear apaga também a recusa antiga.** O pedido parado do outro volta à lista, um novo chega, e ele não percebe nada.

## Regras que valem em toda tarefa

- Só o projeto `ixzazahwpjkhyhbemieo`. Repositório público: nenhuma chave, e-mail, token ou identificador de conta em arquivo, log, erro ou commit.
- **O identificador da conta do outro nunca sai do banco.** A web só conhece o id da amizade, do pedido, do bloqueio ou do convite.
- **Quem foi bloqueado ou recusado não pode perceber.** Toda resposta a ele é igual, campo por campo, à que uma causa inocente daria: código trocado, chave desligada, amizade só removida, pedido ainda sem resposta.
- `private.blocks` é o bloqueio do painel. O de uma pessoa a outra é `private.barred`. Não misture.
- Função de `private` com `security definer` e `set search_path = ''`; a de `public` é uma casca `security invoker`. Toda função nova leva `revoke all`, e só depois os `grant`. Tabela nova liga a RLS e perde toda permissão.
- `create or replace` só com a mesma assinatura.
- Quem escreve entre duas contas trava os dois perfis com `private.lock_pair`, **antes de qualquer outra trava e de qualquer `update` em `profiles`**. Nem `apply_pending` nem contar a busca vêm antes dela: os dois seguram o perfil de quem pede, e dois pedidos cruzados travariam um ao outro. O PGlite tem uma conexão só e não
  mostra isso; quem mostra é a `disputa.sh`.
- Toda resposta de quem escreve traz a lista inteira como ficou. A tela não faz conta.
- Com `friends_on` em 0, toda função pública de amigos devolve nulo, e a web trata nulo como desligado.
- Convidado não vê nada disto, e nada na mesa, no menu ou no fim da partida espera pelos amigos.
- JavaScript inicial ≤ 205 KB (194,5 em 31/12/2026). `/amigos` e o aviso entram por `import()`; no inicial, só o medalhão e a contagem.
- Retrato de amigo é a inicial do apelido na moldura dele, nunca a foto. Quem ainda não é amigo aparece com a insígnia.
- Apelido em título ou botão pede `overflow-wrap: anywhere`. Animação só com `translate`, `scale` e `opacity`; com movimento reduzido, nenhuma.
- Cada teste é visto falhar antes. Localmente, só os relacionados; o resto é da CI. Advisor antes de cada push de PR.

## Foco da revisão

1. **A resposta do aceite se perdeu.** A pessoa toca em "Aceitar" de novo e lê "agora são amigos", nunca um erro. Tarefa 3.
2. **Quem foi bloqueado compara os caminhos.** Procura pelo código, pede no fim de uma partida por link e procura de novo; tenta bloquear de volta: tudo tem uma explicação inocente. Tarefas 2, 3 e 4.
3. **Alguém registra como apelido o código de outra pessoa.** Quem digita o código acha o dono dele, nunca o impostor. Tarefa 2.
4. **A pessoa sai da conta e outra entra na mesma aba.** Nem a contagem nem a lista da primeira aparecem para a segunda, mesmo com uma resposta atrasada. Tarefa 7.
5. **A sala fechou com o aviso na tela.** "Aceitar" diz "Esse desafio já fechou", e nunca põe a pessoa numa sala de desconhecido que recebeu o mesmo código. E "Caio aceitou!" nunca aparece depois de a partida ter sido jogada. Tarefas 16 e 18.

---

# Entrega 1: o banco (branch `progressao/amigos-banco`)

Começa pelos itens 1 a 4 de "O que falta o autor aprovar".

## Arquivos

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/<n>_amigos.sql` | Tudo desta entrega. Número provisório até aplicar |
| `packages/server/test/bank/friends.test.ts` (novo) | Busca, pedidos, amizades, bloqueios e limites |
| `packages/server/test/bank/friend-profile.test.ts` (novo) | O perfil e o fim da partida |
| `packages/server/test/bank/progress.test.ts` | `my_progress` ganha `friends` |
| `supabase/LEIAME.md`, `supabase/consultas/numeros-do-jogo.sql` | As tabelas, ligar e desligar; quantas amizades e pedidos há, só totais |

### Tarefa 1: as tabelas, o código e as chaves

**Entrega:**

```sql
-- private.profiles ganha:
friend_code text unique, by_nickname boolean not null default false, from_queue boolean not null default false,
doors_at timestamptz,                 -- quando a pessoa respondeu à primeira visita; nulo: ainda não
friend_day date, friend_finds integer not null default 0, friend_asks integer not null default 0   -- o que já gastou em friend_day

private.friendships (id uuid primary key, low uuid, high uuid, since timestamptz)       -- low < high; único (low, high); índice em high
private.friend_requests (id uuid primary key default gen_random_uuid(), sender uuid, target uuid,
  origin text,                        -- 'CODE', 'NICKNAME', 'INVITE' ou 'QUEUE'
  muted boolean, sent_at timestamptz, refused_at timestamptz, cancelled_at timestamptz)  -- índices em sender e em target
private.barred (account uuid, other uuid, id uuid, since timestamptz)                    -- chave (account, other); único (account, id); índice em other
-- Toda conta referencia auth.users com `on delete cascade`.

private.friends_open() returns boolean
private.lock_pair(one uuid, two uuid) returns boolean   -- trava os dois perfis em ordem de uuid; falso se uma das contas já não existe
private.new_code() returns text
public.set_doors(nickname boolean, queue boolean) returns jsonb
public.new_friend_code() returns jsonb
```

| Chave em `game_values` | Valor inicial |
|---|---|
| `friends_on` | `0` |
| `friend_limit` | `100` |
| `friend_asks_day` | `20` |
| `friend_finds_day` | `100` |
| `friend_days` | `30` |

- O código usa o alfabeto das salas (`CODE_ALPHABET`, sem 0, O, 1, I nem L). `new_code` sorteia cada letra de um byte de `gen_random_uuid()`, só dos quatro primeiros bytes de cada um (dois uuids por código): os outros têm bits fixos. `random()`, não: dá para
  adivinhar. Repete se já existe.
- **O código nasce na primeira `my_friends` de quem já tem apelido.** Sem apelido, `code` é nulo. Quem está na conta e nunca jogou online pode não ter apelido, e um pedido sem nome não diz de quem é.
- `set_doors` e `new_friend_code` devolvem `{"result": "OK", "friends": <my_friends()>}`, e a primeira marca `doors_at`.

- [x] **Testes que falham:** código com 8 letras de `CODE_ALPHABET`, importado de `@coringa/protocol`; o mesmo em duas chamadas; outro depois de `new_friend_code`, e o antigo não acha ninguém; conta sem apelido → `code` nulo; conta nova → `doors` com as duas em falso e `asked` falso;
  `set_doors(false, false)` → `asked` verdadeiro; visitante → `42501`; bloqueada no painel → `BLOCK`; `friends_on` em 0 → nulo em todas.
- [x] Rodar `pnpm --filter @coringa/server exec vitest run test/bank/friends.test.ts`. Esperado: falha, "function public.my_friends() does not exist". Escrever, com a `my_friends` da Tarefa 3 já respondendo as listas vazias; ver passar. Commit.

### Tarefa 2: procurar e pedir

**Entrega:**

```sql
private.reach(handle text) returns table (account uuid, origin text)   -- só lê, e não trava nada; nenhuma linha: ninguém
public.find_friend(handle text) returns jsonb
-- { "result": "FOUND" | "FRIEND" | "SENT" | "RECEIVED" | "SELF" | "NOBODY" | "WAIT" | "NO_NICKNAME",
--   "id": <amizade, em FRIEND; pedido, em SENT e RECEIVED>, "person": { "nickname", "level" } }
public.ask_friend(handle text) returns jsonb
-- { "result": "SENT" | "FRIENDS" | "FRIEND" | "SELF" | "NOBODY" | "WAIT" | "DAY" | "FULL" | "FULL_OTHER" | "NO_NICKNAME", "friends": <my_friends()> }
private.ask(player uuid, other uuid, origin text) returns text   -- o miolo, que o fim da partida também usa. Já com o par travado
```

**Quem se acha.** `handle` sem espaço nem hífen, em maiúsculas: se são 8 letras do alfabeto e é o código de alguém, é essa pessoa, e **o apelido nem é olhado**. Senão, a chave do apelido (`nickname_key`), só o que está em uso. Depois, nesta ordem:

1. A própria pessoa: `SELF`.
2. **Foi pelo código, e o dono dele bloqueou quem procura: `NOBODY`, haja pedido vivo ou não.** É a mesma resposta de um código trocado. Sem esta regra, o bloqueado pediria no fim de uma partida por link, digitaria de novo o código que dava "ninguém", leria "enviado" e saberia que o código sempre
   valeu.
3. Já há amizade, pedido vivo meu ou pedido dele à vista: `FRIEND`, `SENT` ou `RECEIVED`, com as chaves desligadas ou não. Quem já me pediu, ou já está na minha lista, não é segredo.
4. Um dos dois bloqueou o outro, a conta está bloqueada no painel, ou foi pelo apelido e a chave dela está desligada: `NOBODY`.
5. `FOUND`.

**Pedido vivo** é o que não foi cancelado e tem menos de `friend_days`, mesmo recusado ou surdo. **À vista de quem recebeu** é o vivo que não é surdo nem recusado.

**A ordem das travas em `ask_friend`:** achar a pessoa só lendo; `lock_pair`; achar de novo, com o par parado, e só então conferir os limites, contar a busca e pedir. Se não achou ninguém, trava só o próprio perfil e conta. `find_friend` trava só o próprio, para contar.

**`private.ask`, nesta ordem:** já amigos, `FRIEND`; pedido meu vivo, `SENT`, sem linha nova; pedido **dele** vivo, mesmo surdo ou recusado por mim, vira amizade (`FRIENDS`, `FULL` ou `FULL_OTHER`), porque os dois quiseram; minha lista cheia, `FULL`; 20 pedidos hoje,
`DAY`; senão, grava e conta um pedido, `SENT`. A lista cheia do outro não aparece aqui: quem diz é o aceite. **O surdo passa pelos mesmos limites:** um "enviado" onde todos leriam `DAY` ou `FULL` contaria do bloqueio.

**O pedido nasce surdo** (`muted`: quem pediu vê "enviado", quem recebeu não vê nada) se o outro bloqueou quem pede, ou recusou um pedido dele há menos de `friend_days`, contados da recusa. Pedido surdo gasta um dos 20, como qualquer outro.

- O dia é o de `private.game_day`. `ask_friend` também gasta uma busca: sem isso, pedir serviria para testar apelidos sem limite.
- `level` é o de `seat_card`: nulo com o XP desligado.

- [x] **Testes que falham, achar:** pelo código com espaço no meio e em minúsculas; pelo apelido com outra caixa, acento e espaço; só um pedaço do apelido → `NOBODY`; chave desligada → `NOBODY`; apelido solto, ainda reservado → `NOBODY`; `SELF` pelos dois caminhos; amigo com a chave desligada → `FRIEND` com o id; a 101ª busca do dia → `WAIT`, e no dia
  seguinte volta a achar.
- [x] **Testes que falham, o impostor:** Bia registra como apelido o código do Caio; quem procura por ele acha o Caio, e o pedido vai ao Caio.
- [x] **Testes que falham, bloqueio sem rastro:** a resposta ao bloqueado, pelo código, é igual (`toEqual`) à de um código trocado, sem pedido, com um pedido vivo de antes do bloqueio e com um pedido surdo; pelo apelido, à de uma chave desligada, nos mesmos três casos (com pedido vivo, `SENT` nas duas); nenhuma resposta traz um uuid de conta (procurar os dois no JSON).
- [x] **Testes que falham, pedir:** o pedido aparece dos dois lados, com a origem; o repetido não gasta outro; o 21º do dia → `DAY`, também para quem foi bloqueado ou recusado; cancelar não devolve o gasto; com 100 amigos → `FULL`; Bia pede a Caio e Caio pede a Bia → uma amizade e nenhum pedido; recusado → Caio não vê, Bia vê "enviado", e o pedido de Caio a Bia vira amizade na hora.
- [x] **Testes que falham, o tempo:** 29 dias, vivo; 30, sumiu dos dois lados; recusado no dia 29 e refeito no 31 → surdo; refeito 30 dias depois da recusa → chega.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 3: a lista, a resposta e o bloqueio

**Entrega:**

```sql
public.my_friends() returns jsonb
-- { "code", "asked": bool, "doors": { "nickname": bool, "queue": bool }, "limit": 100,
--   "friends":  [{ "id", "nickname", "level", "frame" }],
--   "received": [{ "id", "nickname", "level", "origin", "at" }],     o mais novo primeiro
--   "sent":     [{ "id", "nickname", "level", "at" }],
--   "barred":   [{ "id", "nickname", "level" }] }
public.answer_friend(request uuid, accept boolean) returns jsonb   -- FRIENDS, REFUSED, FULL, FULL_OTHER ou GONE
public.cancel_request(request uuid) returns jsonb                  -- OK, FRIENDS ou GONE
public.remove_friend(friendship uuid) returns jsonb                -- OK, também se já não eram
public.bar_friend(id uuid) returns jsonb                           -- OK ou GONE. O id é o da amizade ou o de um pedido recebido, também o recusado
public.unbar(id uuid) returns jsonb                                -- OK, também se já não estava
-- Todas: { "result", "friends": <my_friends()> }
```

- **A amizade nasce com o id do pedido que a fez**, e o bloqueio, com o id que o pediu. É o que faz a repetição achar o que a primeira já fez: aceitar de novo dá `FRIENDS`, bloquear de novo dá `OK`.
- **Com o par travado, `answer_friend` confere primeiro o bloqueio:** havendo um, em qualquer sentido, `GONE`. Bloquear recusa o pedido, e a regra de aceitar o recusado faria amizade com quem se acabou de bloquear, por uma tela velha noutro aparelho.
- Aceitar conta as duas listas com o par travado, apaga os pedidos dos dois sentidos e grava a amizade. Com a de quem aceita cheia, `FULL`; com a do outro, `FULL_OTHER`; o pedido fica.
- Aceitar um pedido que a própria pessoa recusou em outro aparelho funciona, enquanto ele estiver vivo.
- `cancel_request` de um pedido já aceito dá `FRIENDS`. A linha cancelada fica até vencer, porque guarda a recusa.
- Bloquear apaga a amizade, recusa os pedidos dele e cancela os meus a ele. **O `OK` da repetição sai só do bloqueio que a própria pessoa fez.** Quem tenta bloquear por uma amizade que o outro já desfez lê `GONE`, tenha sido removido ou bloqueado: um `OK` só para o bloqueado contaria do bloqueio.
- `my_friends` apaga antes, de todas as contas, os pedidos em que o envio e a recusa já passaram de `friend_days`, com `for update skip locked`: é a promessa da `/privacidade`, e nada roda de madrugada.

- [x] **Testes que falham, responder:** aceitar → os dois se veem, com a moldura; repetir → `FRIENDS`; recusar e repetir → `REFUSED`; id de outra pessoa, inventado ou cancelado → `GONE`; quem pediu não aceita o próprio pedido → `GONE`; aceitar o recusado → `FRIENDS`.
- [x] **Testes que falham, o limite:** 99 amigos aceitam o 100º; o 101º → `FULL`, e o pedido segue na lista; quem pediu com 100 → `FULL_OTHER`; removido um, o mesmo pedido entra.
- [x] **Testes que falham, sair:** remover some dos dois lados, e um novo pedido chega; bloquear pela amizade e pelo pedido recusado; bloqueado, o pedido dele não aparece, nem depois de desbloquear; bloquear e, por outro aparelho, aceitar o pedido → `GONE`, nenhuma amizade; Caio removeu a Bia ou bloqueou a Bia → `bar_friend`, `remove_friend` e `friend_profile` dela pela amizade velha dão respostas iguais (`toEqual`) nos dois casos.
- [x] **Testes que falham, excluir a conta:** some da lista, dos pedidos e dos bloqueados do outro, e nada dela sobra nas três tabelas.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 4: o fim da partida

**Entrega:**

```sql
public.game_friend(room text, game_no integer) returns text   -- 'WAIT', 'NONE', 'ASK', 'SENT' ou 'RECEIVED'. Só lê
public.ask_rival(room text, game_no integer) returns text      -- o que `private.ask` disse, ou 'WAIT' ou 'NONE'
```

`room` é o código que a web conhece; o recibo guarda código e hora de criação. Vale o recibo de quem pede com esse código e esse número, o mais novo, de até 1 dia. Sem recibo ainda, `WAIT`.

`NONE`: convidado, amigo, sem apelido de um dos lados, conta bloqueada no painel, **bloqueado por mim**, origem `QUEUE` sem a chave do outro, minha lista cheia ou os 20 gastos. O pedido vivo, meu ou à vista, vem antes da chave: `SENT` ou `RECEIVED`.

**Quem me bloqueou, numa sala por link, continua `ASK`**, e o pedido nasce surdo: sumir com o botão contaria do bloqueio. Pela Busca, `NONE`: é o mesmo que a chave desligada.

- [x] **Testes que falham:** `save_receipt` dos dois lados e `ASK` → `SENT` → no outro, `RECEIVED` → `ask_rival` → `FRIENDS` → `NONE`; antes do recibo → `WAIT`; convidado → `NONE`; `QUEUE` com a chave desligada, ligada e desligada depois do pedido; o mesmo código em duas salas → vale a mais nova; recibo de 25 horas → `NONE`; a partida de outros → `WAIT`.
- [x] **Testes que falham, bloqueio:** por link, `ASK`, depois `SENT`, e nada chega; pela Busca com a chave ligada, `NONE`; bloqueado por mim, `NONE` nas duas.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 5: o perfil e a contagem

**Entrega:**

```sql
public.friend_profile(friendship uuid) returns jsonb   -- id nulo: o próprio, como os amigos veem. Quem não é amigo: { "result": "GONE" }
-- { "result": "OK", "nickname", "level", "worn": { "frame", "title" }, "look": { "deck", "race" } ou nulo,
--   "wins": 128, "items": ["moldura-casa", …], "medals": 31,
--   "achievements": [{ "id", "secret", "steps": [{ "medal", "at" }] } | { "secret": true }] }
public.friend_news() returns jsonb                     -- { "requests": 2 }. Nulo: desligado
```

- `wins`: recibos com `result = 'WIN'` e `left_by` nulo. Vitória porque o outro saiu não é vitória no jogo (§3.3). Contra convidado conta.
- `items`: o que `private.owned` diz que é dela, só `moldura-…` e `titulo-…`, em ordem de nome. Ovo e guizos, não.
- `look` vem de `raw_user_meta_data -> 'coringa_look'`, que a própria pessoa pode forjar: só `deck` e `race`, só se forem texto de até 40 letras. A web normaliza o resto. **Os decks e Coringas que ela tem não vêm:** hoje todos têm todos. Quando abrirem por nível (§10), entra aqui a lista `decks`.
- `achievements` na ordem do catálogo: as ganhas e as por ganhar (`at` nulo), sem `have`, guizos nem itens. A secreta que **quem olha** não ganhou é só `{"secret": true}`, tenha o amigo ganhado ou não. `medals` soma os graus ganhos, com os secretos: quem compara o total com o que vê descobre quantas secretas o amigo tem, mas não quais. É aceito: o total está no protótipo aprovado.
- Ler o perfil de alguém não escreve nada na conta dele: nada de `apply_pending`. As medalhas são as já pagas (`medals_of`).
- `my_progress` ganha `friends` (`friends_open()`).

- [x] **Testes que falham, o perfil:** amigo com tudo; conta nova, tudo vazio; quem pediu, quem foi removido e quem bloqueou → `GONE`; o próprio com id nulo; vitória por W.O. fora da conta; item devolvido fora da lista; `look` com número, com texto de 41 letras e ausente → nulo; o JSON não tem uuid de conta, e-mail, guizos nem derrota.
- [x] **Testes que falham, a secreta:** o amigo ganhou e eu não → `{"secret": true}`, igual à de um amigo que não ganhou; eu ganhei → vem o id, com ou sem `at`.
- [x] **Testes que falham, a contagem:** só os pedidos à vista; surdo, recusado e vencido não contam. `my_progress` igual ao da E5, mais `friends`.
- [x] Ver falhar, escrever, ver passar com `progress.test.ts`. Commit.

### Tarefa 6: os documentos, a prova e o banco de verdade

- [x] `supabase/LEIAME.md`: as três tabelas e a diferença entre `barred` e `blocks`; `friends_on`; o limite e os prazos, que mudam por `game_values`. `numeros-do-jogo.sql`: amizades, pedidos vivos por origem e contas com cada chave ligada, só totais.
- [x] Repositório das cópias, numa branch: uma amizade, um pedido e um bloqueio em `test/origem.sql`, os valores novos em `test/copia.sh` e, em `test/disputa.sh`, estas quatro ao mesmo tempo: A pede a B e B pede a A; dois aceites para a vaga de número 100; aceitar e cancelar; bloquear e aceitar. Os
  pedidos da primeira vão por `ask_friend`, com o código. Esperado, caso a caso, e nenhum `deadlock detected`:
  - pedidos cruzados: **exatamente uma** amizade e nenhum pedido vivo. Zero também é defeito: os dois leram antes da trava;
  - dois aceites para a vaga 100: **exatamente um** entra, e o outro lê `FULL` ou `FULL_OTHER`;
  - aceitar e cancelar: uma ou nenhuma, de acordo com as duas respostas;
  - bloquear e aceitar: **nenhuma**.

  Rodar `testes.yml` com a branch da migração. Esperado: verde.
- [x] Advisor, push e PR para a `main`. Esperado: `check` e `e2e` verdes.
- [x] **Com o sim do autor:** a migração inteira num bloco que termina em erro e se desfaz, com duas contas de mentira que pedem, aceitam, se veem, se bloqueiam e somem. Conferir depois que `private.friendships` não existe.
- [x] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: `friends_on` em 0, as três tabelas vazias, nenhum `friend_code`, e o site no ar abrindo o Início e a Jornada como antes. Verificador de segurança: só "RLS ligada sem regra".
- [x] Outra `copia.yml` e, com ela verde, `ensaio.yml`. Merge dos dois PRs, com o sim do autor.

---

# Entrega 2: as telas (branch `progressao/amigos-telas`)

Começa pelos itens 5 a 9 de "O que falta o autor aprovar".

**Esta entrega vai ao ar sem o convite.** "Desafiar" não existe até a Tarefa 17: nada de botão apagado na lista nem no perfil, embora as cenas do protótipo o mostrem. E o texto de quem está sem conta não promete o que não há: é o do
item 8. A Entrega 3 volta ao do protótipo.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `packages/web/src/model/friends.ts`, `model/friend-code.ts` | As respostas do banco conferidas; o código como se digita e como se lê |
| `packages/web/src/model/friends-copy.ts` | Os textos das telas, que só elas importam |
| `packages/web/src/app/{account,supabase}.ts`, `app/friend-news.ts`, `app/friends.ts` | A porta, a contagem do Início e os pedidos das telas |
| `packages/web/art/gerador/placas/pecas.ts`, `src/assets/placas/amigos-*.webp` | O medalhão, nas doze famílias |
| `packages/web/src/ui/menu/FriendsButton.tsx`, `ui/friend-news-context.ts` | O medalhão no Início |
| `packages/web/src/ui/screens/{Friends,AddFriend,FriendProfile}.tsx`, `ui/friends/{PersonRow,Doors,FriendDialogs}.tsx`, `ui/friends/useFriends.ts`, `ui/friends/friends.css` | As três telas |
| `packages/web/src/ui/table/{FriendAsk.tsx,useGameFriend.ts}` | O botão no fim da partida |
| `packages/web/e2e/amigos.spec.ts` (novo) | Duas contas, contra as migrações de verdade |

### Tarefa 7: a porta, o modelo e a contagem

**Entrega:**

```ts
// app/account.ts: uma porta só para as funções de amigos, em vez de um método para cada uma.
export interface FriendCalls {
  my_friends: Record<never, never>; friend_news: Record<never, never>; new_friend_code: Record<never, never>;
  set_doors: { nickname: boolean; queue: boolean };
  find_friend: { handle: string }; ask_friend: { handle: string };
  answer_friend: { request: string; accept: boolean }; cancel_request: { request: string };
  remove_friend: { friendship: string }; bar_friend: { id: string }; unbar: { id: string };
  friend_profile: { friendship: string | null };
  game_friend: { room: string; game_no: number }; ask_rival: { room: string; game_no: number };
}
// AuthPort ganha:
friends<K extends keyof FriendCalls>(call: K, args: FriendCalls[K]): Promise<unknown>;

// model/friends.ts: cada leitor devolve null se a resposta não serve.
export interface Person { nickname: string; level: number | null }
export interface Friend extends Person { id: string; frame: string | null }
export interface Received extends Person { id: string; origin: 'CODE' | 'NICKNAME' | 'INVITE' | 'QUEUE'; at: string }
export interface Sent extends Person { id: string; at: string }
export interface Barred extends Person { id: string }
export interface FriendList {
  code: string | null; asked: boolean; doors: { nickname: boolean; queue: boolean }; limit: number;
  friends: Friend[]; received: Received[]; sent: Sent[]; barred: Barred[];
}
export function readFriends(value: unknown): FriendList | null;      // `friends` em ordem de apelido, com localeCompare('pt-BR')
export function readFound(value: unknown): Found | null;
export function readProfile(value: unknown): FriendProfile | 'gone' | null;

// app/friends.ts: não rejeitam. 'off' é desligado, e null, sem resposta.
export function askFriends<K extends keyof FriendCalls>(controller: AccountController, call: K, args: FriendCalls[K]): Promise<unknown | 'off' | null>;

// app/friend-news.ts, no molde do MailStore: um por controlador, zera quando a conta muda, ignora a resposta mais velha.
export class FriendNews { refresh(): Promise<void>; noteRequests(count: number): void; subscribe; getSnapshot(): { requests: number | null } }

// model/friend-code.ts
export function normalizeFriendCode(input: string): string | null;   // 8 letras de CODE_ALPHABET, sem espaço nem hífen, em maiúsculas
export const friendCodeText: (code: string) => string;               // 'K7RT 2MXP'
```

`Progress` ganha `friends: boolean` (faltando, falso).

- [x] **Testes que falham** (`friends-model.test.ts`, `friend-news.test.ts`, `progress.test.ts`): cada resposta da Entrega 1; uma pessoa torta sai da lista sem derrubar o resto; resposta que não é objeto → nulo; conta A pergunta, sai, entra a B, e a resposta da A chega → a contagem da B fica nula; duas perguntas fora de ordem → vale a mais nova; `noteRequests` vence a
  pergunta que já tinha saído; 10 s sem resposta → nulo; `friends` ausente em `my_progress` → falso.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 8: o medalhão no Início

**Entrega:** `<FriendsButton count={number | null} level frame />`, irmão do `MailButton`, e `pieceUrl` aceita `'amigos'`.

- [x] Levar o desenho de `medalhao.ts` do protótipo para `PIECES`, como quarta peça, a 192 px, sem mudar o traço. Rodar `node art/gerador/placas.ts`: só aparecem os doze `amigos-*.webp`, e `git status` não acusa nenhuma das outras três peças.
- [x] As medidas são as do `novo.css` do protótipo: `right` 150 px, 138 no celular baixo e 194 no PC. A 360 × 640 ele fica a 6 px do chapéu do emblema.
- [x] **Testes que falham** (`level.test.tsx`, `home-friends.test.tsx`): as doze famílias têm a peça; "Amigos" sem novidade, "Amigos, 1 novidade" e "Amigos, 2 novidades"; não aparece ao convidado, à conta bloqueada, nem com `progress.friends` falso; o Início pergunta de novo a cada volta.
- [x] Ver falhar, escrever, `vitest --clearCache`, ver passar. Commit.

### Tarefa 9: a tela `/amigos`

**Entrega:** rota `{ name: 'friends' }`, a tela e `useFriends()`, que guarda a lista e deixa **um pedido que escreve por vez**, como o `useAdmin`. Toda resposta troca a lista inteira e chama `noteRequests`.

| O que aparece | Regra |
|---|---|
| "Quem pode te achar?" | Só com `asked` falso. "Pronto" manda `set_doors` com as duas como estão; mexer numa chave antes do "Pronto" não manda nada. O painel de baixo some enquanto este está ali |
| Pedidos | Aceitar e Recusar. A nota sai da origem e do dia: "Pelo seu código, hoje", "Pelo seu apelido, ontem", "Vocês jogaram ontem" (`INVITE` e `QUEUE`), "há 5 dias" |
| Recado depois de recusar | "Pedido recusado. Nina não recebe aviso.", com "Bloquear Nina" |
| Seus amigos | Acima de 12, dez à vista e "Ver todos". A linha abre o perfil |
| Chaves | Uma troca por vez, com a resposta do banco; sem resposta, a chave volta |
| Limite | "Você já tem 100 amigos. Para aceitar Nina, remova alguém antes." em `FULL`; "Nina já tem 100 amigos. O pedido fica aqui: tente de novo outro dia." em `FULL_OTHER` |

- O foco: depois de aceitar ou recusar, vai para o recado (`tabindex="-1"`), porque o botão some. Nas janelas, a ordem do `PlayerSheet`: janela antes do recado.
- Carregando, sem conexão, sem conta e bloqueada seguem o protótipo; sem apelido e desligada, os itens 1 e 9.

- [x] **Testes que falham, a tela** (`friends.test.tsx`): cada cena de "Amigos" do protótipo, menos as de convite; 12 e 13 amigos; axe limpo; o foco.
- [x] **Testes que falham, os pedidos:** dois toques em "Aceitar" → um pedido; `GONE` → o texto do item 6 e a lista nova; sem resposta → o do item 5, a lista de antes, e o botão de volta; a conta que mudou no caminho não recebe a resposta da outra.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 10: adicionar e o link do código

**Entrega:** rotas `{ name: 'addFriend' }` (`/amigos/adicionar`) e `{ name: 'friendLink'; code: string | null }` (`/amigo/<CÓDIGO>`), que abre a mesma tela já com a busca feita.

- Digitar no campo apaga a resposta de antes. Procurar usa `find_friend`; "Pedir amizade" manda **o mesmo texto procurado**, nunca o que está no campo agora.
- `NOBODY` com 6 letras de código de sala → `api.info`: sala aberta e com vaga mostra "Este código é de uma sala, não de um amigo." e "Entrar na sala"; senão, "Ninguém apareceu". **Primeiro as pessoas:** "Duda77" é apelido.
- "Mandar o código" usa o `useSend` do convite: "Quer jogar o Jogo do Coringa comigo? Me adicione:" e o link. No PC, copiar.
- Sem conta, o código do link fica na `sessionStorage` (`marks`), e o `SignIn` leva de volta a ele, uma vez. Código fora do formato → "Ninguém apareceu".

- [x] **Testes que falham** (`add-friend.test.tsx`, `router.test.tsx`, `sign-in.test.tsx`): cada cena de "Adicionar" do protótipo; mudar o campo depois de achar e pedir → vai o texto procurado; `Duda77` acha a pessoa sem perguntar da sala; sala cheia → "Ninguém apareceu"; os itens 2 e 8; volta do Google ao link, e na vez seguinte ao Início; axe limpo.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 11: o perfil

**Entrega:** rota `{ name: 'friend'; id: string | null }`: `/amigos/<id da amizade>`, e `/amigos/eu`, com id nulo. Id fora do formato de uuid é `notFound`.

- O palco é o da coleção (`stage.css`, `Who`). "Decks e Coringas" mostra todos os `DECK_IDS`, cada Coringa pelo `DECK_RACE`, com "Em uso" em dourado, vindos do `normalizeLook`. "Coleção" começa pela insígnia da patente.
- As três últimas medalhas são as de `at` mais novo, sem as secretas de `{"secret": true}`. "Ver todas" usa os grupos e os textos de `achievements-copy.ts`; a que a web não conhece não aparece.
- Remover e Bloquear abrem a janela do protótipo e, com a resposta, voltam a `/amigos` com o recado. O recado passa pela memória, como o `wear-intent.ts`.
- No próprio perfil não há Remover, Bloquear nem Desafiar.

- [x] **Testes que falham** (`friend-profile.test.tsx`): cada cena de "Perfil", menos a trava por nível; `gone` → item 7; carregando e sem conexão; deck desconhecido → Cordel; vitória no singular, no plural e `1.204`; a secreta escondida → "???"; o retrato mostra a inicial, nunca uma `img` de foto; axe limpo.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 12: o fim da partida

**Entrega:**

```ts
// ui/table/useGameFriend.ts. null: nenhum botão.
export type FriendStep = 'ask' | 'accept' | 'sent' | 'friends' | 'failed';
export function useGameFriend(snapshot: SessionSnapshot, options: { me: PlayerId; store: KeyValueStore | undefined; training: boolean }): { step: FriendStep; press: () => void } | null;
// EndPanel ganha `friend?: ReactNode`, na linha do placar.
```

- Pergunta quando a sala vira `FINISHED`, repete em `WAIT` nos tempos de `GAME_WAITS_MS` e desiste depois do último: sem botão. Só se o assento é da conta de agora (`useSeatOwner`), fora do treino, do tutorial e do replay, e com `progress.friends`.
- **O foco ao abrir o painel continua na Revanche.** No protótipo, ele caía em "Pedir amizade", e um Enter apressado pediria. O botão chega depois e não pega o foco de ninguém.
- Um toque com outro no ar não faz nada. Resposta que não é `SENT`, `FRIENDS` nem sem resposta tira o botão.
- O botão tem 28 px na linha e 44 de alvo (`::before`). O que não cabe segue saindo na ordem de sempre: "A virada", depois a história.

- [x] **Testes que falham** (`game-friend.test.tsx`, `end-and-menu.test.tsx`): as cenas de "Fim da partida"; `WAIT` três vezes e depois `ASK`; revanche → a pergunta é da partida nova, e a resposta da velha não aparece; convidado, treino, replay e assento de outra conta → nenhuma pergunta; dois toques → um pedido; o foco na Revanche com o botão já ali.
- [x] `nivel.spec.ts` mede com o botão: o fim mais alto e o W.O., com apelidos de 20 letras. **A 360 × 640, no painel mais cheio, "Não deu para guardar esta partida" fica abaixo da dobra no protótipo:** os botões, nunca.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 13: fechar a Entrega 2

- [x] `/privacidade`, com os textos da seção "A `/privacidade`". `packages/web/CLAUDE.md`, seção "Amigos": o que é do banco; quem foi bloqueado não percebe; o foco no fim da partida; onde entra a lista de decks do §10. Smoke: a marca da tela (`am-lista`) e uma dos textos fora do inicial, e o inicial abaixo de 205 KB.
- [x] `ACCOUNT_RPC`, em `e2e/helpers.ts`, passa a cobrir as funções novas. E2E `amigos.spec.ts`, com **duas contas em dois contextos** no mesmo banco: Bia manda o código, Caio pede, Bia aceita e os dois se veem; recusar em silêncio; bloquear, e Caio procura e lê "Ninguém apareceu"; o 101º; a resposta do aceite cortada pela rede e tentar de novo; uma partida
  por link até o fim, com os recibos postos no banco pelo teste, e o botão até "Agora vocês são amigos".
- [x] As medidas em 360 × 640, 390 × 844 e 1366 × 768, nos dois temas, sem rolagem de lado e limpas no axe, ao lado do protótipo. Anotar aqui o que saiu diferente e mostrar ao autor.
- [x] Advisor, push e PR. Esperado: `check` e `e2e` verdes. Merge.

**O que saiu diferente do protótipo** (tudo aprovado pelo autor em 31/12/2026, item por item):

- Sem "Desafiar", convite nem aviso, em nenhuma tela: é a Entrega 3. A janela de bloquear perde "nem te convidar".
- "Adicionar": "Mandar o código" só aparece onde há a folha de compartilhar do aparelho; no resto, "Copiar o link" fica dourado. O aviso dos 20 pedidos só vem
  depois do toque, porque antes dele a tela não sabe. Textos novos: "Não deu para procurar agora. Tente de novo." e "X já tem 100 amigos. Tente de novo outro dia.".
- O pedido que acabou de sair diz "Enviado hoje", e não "Enviado agora".
- Sem apelido, o painel se chama "O seu apelido"; sem conta, sai "chamar para uma partida num toque".
- O perfil tem a espera e a falha, que o protótipo não mostrava: "Abrindo o perfil…" e "Não deu para abrir o perfil agora.".
- No fim da partida, o toque que o banco recusa tira o botão, sem frase. O foco volta à Revanche também ao reabrir o painel com o pedido já enviado.
- Com apelidos compridos, a linha do placar quebra e, no protótipo, o último par de botões saía do painel (7 px a 1366 × 650; até 42 ao subir de nível no
  celular). O jogo mede (`useEndFit.ts`): se os botões não cabem, sai "A virada", depois a história, e os botões ficam. Se cabem, nada muda.

### Tarefa 14: a virada (com o sim do autor)

- [x] Publicar com `pnpm deploy:server`, ainda desligado: nada muda, menos a `/privacidade`.
- [x] `copia.yml`, verde. Ligar: `insert into private.game_values (key, value) values ('friends_on', '1');`.
- [x] Com a conta do autor: a primeira visita, o código, as chaves, o perfil próprio, e o Início com o medalhão. **A segunda conta é de outra pessoa, ou dele, num segundo aparelho:** pedir, aceitar, recusar, remover, bloquear, procurar bloqueado e o botão no fim de uma partida por link. Combinar com ele antes; sem ela, dizer o que ficou sem prova.
- [x] Outra `copia.yml` e o `ensaio.yml`, verdes. Spec e este plano com o que foi feito.
- Algo errado: `friends_on` em 0. O que as pessoas fizeram fica guardado.

**Como foi a virada, em 31/12/2026, com duas contas do autor em dois navegadores, no site no ar:**

- O link do código achou a pessoa; pedir pôs "1 novidade" no medalhão do outro; aceitar pôs um na lista do outro; o perfil abriu dos dois lados.
- Remover valeu para os dois, sem aviso. Foi feito por cada um dos lados.
- Recusar: quem pediu continuou a ler "Enviado hoje". Bloquear: a busca do bloqueado devolveu, letra por letra, a mesma tela de um código que não existe, e o pedido antigo seguiu como "Enviado hoje".
- Uma sala por link, encerrada por desistência: o botão no fim dos dois lados, com o foco na Revanche. Um pediu, o outro pediu também, e os dois viraram amigos na hora.
- "Achar pelo apelido" ligada achou a conta; desligada, "Ninguém apareceu".
- Ficou só nos testes: bloquear quem já é amigo, gerar outro código, o link aberto sem conta, o 101º amigo, os 20 pedidos do dia, as 100 buscas, a Busca com a chave ligada e o botão numa partida jogada até o fim.
- No fim, o banco ficou sem amizade, pedido vivo, bloqueio nem chave ligada. A recusa fica guardada por 30 dias, como é a regra, mesmo com o pedido cancelado e o
  bloqueio desfeito: nesse prazo, um pedido da conta recusada não chega. Por isso, "Fulano pode te pedir amizade de novo.", ao desbloquear, só vale de todo para quem não tinha sido recusado. Decidir na Entrega 3, junto da migração.

---

# Entrega 3: o convite (branch `progressao/amigos-convite`)

Começa pelos itens 10 a 12 de "O que falta o autor aprovar". **O que mudou desde que este plano foi escrito:** o guia da primeira partida (PR 159) entrou, e `saveSeat` leva também o `guided`, como no `PlayOnline`. E o fim da partida já tem "Desafiar outro amigo" (PR 157, `requestChallenge`), que cria a sala por link e não escolhe o amigo: veja como os dois convivem.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/<n>_convites.sql`, `packages/server/test/bank/friend-invites.test.ts` | O convite no banco |
| `packages/web/src/app/friend-news.ts`, `model/friends.ts` | Os convites, junto da contagem, e a pergunta periódica |
| `packages/web/src/app/challenge-friend.ts` | Criar a sala e avisar; abrir, aceitar e desfazer |
| `packages/web/src/ui/friends/{ChallengeDialog,InviteNotice,InvitePanels,InviteSent}.tsx` | A janela, o aviso, os painéis de `/amigos` e o recado na sala |
| `packages/web/src/ui/screens/{RoomGate,Lobby,PlayOnline,Friends,FriendProfile}.tsx`, `app/App.tsx` | Onde tudo isso entra |
| `packages/web/e2e/amigos-convite.spec.ts` (novo) | Do "Desafiar" à mesa, com duas contas |

### Tarefa 15: o convite no banco

**Entrega:**

```sql
private.friend_invites (id uuid primary key default gen_random_uuid(), friendship uuid, sender uuid, room text, host text, hp integer,
  sent_at timestamptz, accepted_at timestamptz, declined_at timestamptz, seen_at timestamptz)   -- único (friendship, sender)
-- `friendship` com `on delete cascade`: remover, bloquear ou excluir a conta leva os convites junto.

public.invite_friend(friendship uuid, room text, hp integer) returns jsonb   -- SENT ou GONE
public.accept_invite(invite uuid) returns jsonb                              -- OK ou GONE. Só quem recebeu
public.dismiss_invite(invite uuid) returns jsonb                             -- OK. Quem recebeu: "Agora não". Quem mandou: já viu o aceite
public.undo_invite(invite uuid) returns jsonb                                -- OK. Só quem mandou
-- Todas: { "result", "news": <friend_news()> }

-- friend_news ganha, com a mesma assinatura:
"invites": [{ "id", "friend", "nickname", "level", "frame", "room", "host", "hp", "at" }],      -- recebidos, por responder, o mais novo primeiro
"mine":    [{ "id", "friend", "nickname", "level", "frame", "room", "hp", "at", "accepted", "seen" }]
```

- `friend_invite_hours`, em `game_values`, começa em `24`: depois disso o convite não sai em lugar nenhum, e a próxima `friend_news` o apaga.
- **Um convite por amigo:** o novo apaga o anterior de quem manda e nasce com outro id. É proposta deste plano, para o mesmo amigo não ficar com dois avisos da mesma pessoa. O do outro para mim continua.
- `host` é o apelido de quem mandou, na hora: é com ele que a web confere se a sala ainda é aquela. `room` são 6 letras de `CODE_ALPHABET`, e `hp`, de 1 a 1.000; fora disso, `22023`.
- O banco não sabe se a sala existe: quem confere é a web, com o servidor do jogo. O pior que um amigo consegue é mandar um convite que diz "já fechou".
- `invite_friend` lê a amizade com `for key share`: removida no mesmo instante, `GONE`, e nunca um erro.
- Quem mandou nunca recebe sinal do "Agora não": `mine` segue igual.

- [x] **Testes que falham:** o convite aparece só para o amigo; segundo convite → um só, com id novo, também depois de "Agora não"; os dois se convidam → um de cada lado; aceito → some dos recebidos, e `accepted` em `mine`; visto → `seen`; 23 h, vale; 24 h, some; remover, bloquear e excluir a conta → some dos dois lados; quem não é amigo, ou é outro, → `GONE`;
  `mine` igual (`toEqual`) antes e depois do "Agora não"; aceitar o próprio convite → `GONE`; `friends_on` em 0 → nulo.
- [x] Ver falhar, escrever, ver passar com `friends.test.ts`. Commit.
- [x] A subida ao banco segue a Tarefa 6, passo a passo, com os mesmos sins. **O site no ar ignora os campos novos**, então o banco vai antes. Na `disputa.sh`: convidar e remover ao mesmo tempo.

### Tarefa 16: a pergunta periódica e o aviso

**Entrega:**

```ts
// FriendNews: getSnapshot(): { requests: number | null; invites: Invite[]; mine: SentInvite[] }
/** Pergunta agora, a cada 20 s com a aba à vista, e ao voltar para ela. Devolve como parar. */
watch(): () => void;
// app/challenge-friend.ts
/** A sala do convite ainda espera? Fechada: 404, cheia, já começou, ou quem está nela não é `host`. */
export function roomOf(api: RoomApi, invite: Invite): Promise<'open' | 'closed' | 'unknown'>;
```

- `watch` roda no `App`, para quem está na conta, com `progress.friends`, em toda tela **menos** a sala (`/s/…`), o treino, o tutorial, o replay e `/entrar`. Ao sair de uma delas, pergunta na hora: é o "espera acabar". A sala de espera pergunta uma vez, ao abrir (Tarefa 17).
- Depois de 10 min sem toque nem tecla, a cada 60 s. Aba escondida, nunca. Sem resposta, a próxima vez é a de sempre.
- **Antes de mostrar, confere a sala**, uma vez por convite, e de novo ao sair de uma partida. Fechada: não aparece, não conta no medalhão e chama `dismiss_invite`. Sem resposta: mostra, e quem diz é o toque.
- O medalhão conta pedidos e convites por responder.
- `InviteNotice` chega por `import()`, só quando há um. Fica no pé de toda tela de menu, menos `/amigos`, que tem o painel, e a tela ganha 214 px de folga embaixo. O mais novo à vista e, com outros, "E mais 1 convite". Região viva `status`; **não pega o foco**.
- "Caio aceitou o desafio!" sai de `mine` com `accepted`, sem `seen`, só no aparelho que tem o assento da sala (`loadSeat`) **e só se `api.info` diz que ela ainda está em `LOBBY`**. No caminho normal, a Bia espera na sala, os dois jogam e ela volta ao menu: sem essa conferência, o cartão
  apareceria ali, depois da partida. "Entrar na sala" e "Agora não" chamam `dismiss_invite`. Vem antes dos convites recebidos.

- [x] **Testes que falham** (`friend-news.test.ts`, `invite-notice.test.tsx`, com relógio falso): 20 s, 60 s depois de parado, aba escondida e de volta; nenhuma pergunta periódica na sala nem no treino, e uma ao sair; sala fechada → nada na tela e contagem sem ele; cada cena do aviso do protótipo; "Agora não" some na hora e não volta com a resposta atrasada; o aceite sem o
  assento → nada; o aceite de uma sala que já jogou → nada, e `dismiss_invite`; o foco fica onde estava; axe limpo.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 17: desafiar e a sala

**Entrega:**

```ts
// app/challenge-friend.ts
export type Challenged = { room: string; told: boolean };
/** Cria a sala, guarda o assento e só então avisa. `told` falso: a sala existe, e o aviso não chegou. Rejeita só se a sala não nasceu. */
export function challengeFriend(deps: ChallengeDeps, friend: Friend, hp: number): Promise<Challenged>;
/** Desfaz o convite e, se o assento está neste aparelho, sai da sala. */
export function undoChallenge(deps: ChallengeDeps, invite: SentInvite): Promise<void>;
```

- A janela é a do protótipo, com `HpChoice` em 300. O `saveSeat` guarda a conta (`owner`), como no `PlayOnline`. "Desafiar" aparece na lista, no perfil e na janela de volta.
- Na sala, "Convite enviado a Caio" lê de `mine` o convite daquele código. O lobby chama `refresh()` uma vez ao abrir: é o que o mantém ali depois de recarregar.
- **O amigo chegou com a sala aberta na tela: `dismiss_invite`.** Quem convidou já viu. `told` falso → item 10.
- **"Sair da sala" chama `undo_invite`**: sem isso, o amigo aceitaria e acharia a sala vazia. Fechar a aba, não: a sala espera, e é a regra das 24 h.
- "Convite que você mandou", em `/amigos`, lista só os sem `accepted` e sem `seen`.
- `undoChallenge` abre a conexão com o assento guardado, manda `leave` e fecha. "Convite desfeito, e a sala, fechada."; sem o assento aqui, só "Convite desfeito."
- Em Jogar online, "Escolher na sua lista de amigos", só para quem tem amigos ligado.

- [x] **Testes que falham** (`challenge-friend.test.ts`, `friends.test.tsx`, `lobby.test.tsx`, `play-online.test.tsx`): a ordem sala, assento, aviso; dois toques → uma sala; sala que não nasceu → o erro de Jogar online, e nenhum convite; aviso que falhou → a sala abre com o recado; sair da sala → `undo_invite`; o amigo que chega → `dismiss_invite`, uma vez; recarregar a sala → o recado continua, com uma pergunta só; "Abrir a sala" e "Desfazer" em `/amigos`; conta bloqueada →
  `BlockedPanel`; o texto de quem está sem conta volta ao do protótipo.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 18: aceitar

**Entrega:** `requestAccept(invite)` e `takeAccept(code)`, na memória, como o `challenge-intent.ts`. O `RoomGate` que acha a intenção entra direto, já pronto (`accepted`), sem mostrar o formulário.

1. `roomOf`. `closed` → a tela "Esse desafio já fechou" do protótipo, com "Desafiar Caio de volta" e "Voltar ao início", e `dismiss_invite`. `unknown` → não entra: o recado do item 5, e o botão de volta para tentar de novo. Entrar sem conferir o `host` poderia
   dar na sala de um desconhecido.
2. `navigate('/s/<código>', { replace: true })` se a pessoa vem de `/buscar`; senão, empilha.
3. O `RoomGate` entra com `accepted` verdadeiro.
4. A sala encheu ou começou no meio do caminho: a mesma tela de `closed`, e não "Sala cheia".

**`accept_invite` não depende da intenção.** Sai depois de qualquer entrada cujo código é o de um convite recebido, também a de quem abriu o link ou recarregou, com o `refresh()` do lobby para saber disso. Só com o assento garantido, e até três vezes: "Caio aceitou!" nunca mente.

Recarregar perde a intenção, e a tela volta a ser a do link: "Caio te desafiou", com "Aceitar o desafio".

- [x] **Testes que falham** (`room-gate.test.tsx`): entra sem formulário e já pronto; `accept_invite` só depois do assento, e também pelo link; sala de quem não é amigo → nenhum `accept_invite`; o mesmo código, com outra pessoa na sala → "já fechou", e nenhum `join`; sem resposta do servidor → o recado, nenhum `join`, e o segundo toque pergunta de novo; 404; cheia entre a pergunta e a entrada; apelido por escolher → o formulário aparece, e aceitar segue valendo; o convite aceito num aparelho some no outro; a tela do link de
  hoje não muda.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 19: fechar a Entrega 3

- [x] `/privacidade`, os trechos do convite. `packages/web/CLAUDE.md`: a ordem sala, assento, aviso; onde o aviso não aparece; tela nova de partida entra na lista do `watch`; aceitar só depois do assento. Smoke: o aviso e os textos dele fora do inicial.
- [x] E2E `amigos-convite.spec.ts`, duas contas, banco e servidor do jogo de verdade: Bia desafia, o aviso chega ao Caio no Início, ele aceita e os dois chegam à mesa com 300 de vida; Bia vai ao menu sem sair da sala e lê "Caio aceitou!"; os dois jogam até o fim, e a volta ao menu não mostra aviso nenhum; "Agora não", e nada muda para a Bia; Bia desfaz, e o toque atrasado do Caio dá "já fechou"; convite durante um treino só aparece ao sair.
- [x] O `convite.spec.ts` e o `busca.spec.ts` seguem verdes. As medidas do aviso nos três tamanhos e nos dois temas: nada fica embaixo dele sem poder rolar.
- [x] Ao lado do protótipo, anotar o que saiu diferente e mostrar ao autor. Advisor, push e PR. Esperado: `check` e `e2e` verdes. Merge.

**Como ficou, em 01/01/2027** (PR 171; no banco, a migração `20270101201922`):

- O quadro das novidades e o vigia viraram duas peças: `app/friend-news.ts`, no JavaScript inicial, só guarda e avisa; `app/friend-watch.ts`, sob demanda, pergunta e confere a sala. `roomOf` mora em `app/invite-room.ts`, e criar a sala com o assento, em `app/open-room.ts`, que Jogar online também usa.
- `accept_invite` sai da Sala de espera (`FriendWatch.arrive`): vale para quem veio pelo aviso, pelo link ou recarregando.
- Quem já tem o assento daquela sala volta a ela, mesmo que a partida tenha começado.
- O que a página sempre carrega virou um arquivo só: o inicial foi de 205,6 KB a 191,9 KB.

**O que saiu diferente do protótipo** (tudo aprovado pelo autor em 01/01/2027, item por item):

- "Convites que você mandou", no plural, quando há mais de um.
- "Abrir a sala" só no aparelho que tem o assento; em outro, só "Desfazer". Sem o assento, o recado é "Convite desfeito.".
- "Aceitar" sem rede: o recado vem no próprio aviso, e a pessoa fica onde está. O plano o punha na tela da sala.
- A janela de desafiar não fecha enquanto a sala nasce.
- O formulário do apelido só aparece para quem ainda não tem um.
- "Desafiar Caio de volta" abre a janela em `/amigos`, para escolher a vida.
- A hora do convite: "agora há pouco" até 4 minutos, depois "há N min" e "há N h".

### Tarefa 20: no ar (com o sim do autor)

- [x] Publicar com `pnpm deploy:server`. Não há interruptor novo: o convite vale assim que a web chega.
- [x] Com as duas contas em dois aparelhos: desafiar, aceitar e jogar até o fim; "Agora não"; fechar o jogo depois de convidar e receber "aceitou"; bloquear com um convite aberto; um convite de sala já fechada.
- [ ] Olhar por um dia, no painel do Supabase, quantas chamadas de `friend_news` chegam. Se pesarem, os 20 s sobem num deploy. **Espera haver gente jogando:** na prova foram 59 em 10 minutos, com duas pessoas e muitas recargas; fora dela, quase nenhuma.
- [x] Spec: a E6 fechada, e este plano com o que foi feito.

**Como foi a prova, em 01/01/2027, com duas contas do autor em dois navegadores, no site no ar:**

- O desafio de 300 de vida chegou sozinho ao Início do outro, sem tirar o foco. Aceito, entrou já pronto, e a partida foi até o fim: 9 rodadas, XP, guizos e medalhas dos dois lados, nenhuma pergunta ao banco
  durante a mesa e nenhum aviso na volta ao menu.
- "Agora não": não volta ao recarregar, e quem convidou segue a ler "Convite enviado", na sala e na lista. Desfazer: "Convite desfeito, e a sala, fechada.".
- Com o jogo de quem convidou fechado, o outro viu "Fora da sala"; ao reabrir, o primeiro leu "… aceitou o desafio!".
- Sala fechada com o aviso ainda na tela do outro: "Esse desafio já fechou".
- Bloquear com um convite aberto: o convite some do banco e da tela do outro, e a busca dele dá "Ninguém apareceu". Desbloquear: a recusa de 31/12 saiu, e o pedido que estava mudo chegou na hora.
  Recusado e bloqueado de novo, quem pediu seguiu a ler "Esperando resposta"; ao desbloquear, o pedido voltou à lista.
- **O que a prova achou:** depois de bloquear pelo perfil, "Convite que você mandou" ficava até 20 segundos em `/amigos`. A lista chegava antes das novidades, e o vigia jogava fora a resposta inteira, quando a
  lista só sabe dos pedidos. Consertado com um teste; vai ao ar na próxima publicação.
- Ficou só nos testes: o convite que vence em 24 horas, dois convites cruzados, "Aceitar" sem rede e o convite que chega durante um treino ou a Busca.
- No fim, o banco ficou sem amizade, convite nem bloqueio, com as chaves desligadas.

## A `/privacidade`

O texto inteiro está em `Privacidade`, no `app.tsx`, aprovado em 31/12/2026. Ele entra em dois tempos, para nunca falar do que não existe:

- **Entrega 2:** tudo, menos o convite. Em "O que guardamos", sai "os convites para jogar"; em "Como apagar", fica "e os pedidos somem dos dois lados".
- **Entrega 3:** voltam os dois trechos, e o texto fica igual ao aprovado.

## O que fica para depois

| O quê | Quando |
|---|---|
| A lista `decks` em `friend_profile`, com só os abertos | Com os decks por nível (§10). O protótipo já mostra como fica |
| Pet no perfil e pedido de comida | E8 |
| Conta de até 16 anos ligada à de um responsável (§13) | Antes do ranking, com um advogado |
