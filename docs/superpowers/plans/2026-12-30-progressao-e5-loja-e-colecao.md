# E5 da progressão: loja e coleção

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans. Os passos usam `- [ ]`.

**Objetivo:** quem está na conta gasta guizos em molduras e títulos, escolhe o que usa, e o oponente vê a moldura e o título na abertura da partida.

**Arquitetura:** o banco decide preço, saldo e posse. A compra é mais uma linha do `wallet_log`, escrita pela `deliver` da E3, e a posse é a soma dos itens ali. O que a pessoa usa mora em `profiles`, e só
sai do banco enquanto o item for dela. O servidor do jogo recebe a moldura e o título no cartão que já traz o nível (`seat_card`) e os põe na cadeira.

**Peças:** Supabase (Postgres 17, PostgREST), PGlite nos testes, Cloudflare Workers, React, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§3.5, §4, §6, §12.3 a §12.7 e a E5 no §15.3). **Protótipo aprovado:** `docs/superpowers/specs/2026-12-30-loja-direcoes/`.

## O mapa

| Entrega | O que põe no ar | Tarefas |
|---|---|---|
| **1. Banco** | Catálogo, compra, uso, e a conquista Colecionador. A loja nasce desligada | 1 a 5 |
| **2. Coleção** | A moldura em todo retrato, o título na abertura e na Jornada, e a tela `/colecao` | 6 a 11 |
| **3. Loja** | A tela `/loja`, a compra e a virada | 12 a 16 |

**Uma sessão, uma branch e um PR por entrega**, mesclado com a CI verde antes de a sessão fechar. Aplicar no banco, publicar e ligar pedem um sim do autor, um a um.

A Entrega 2 já vale sozinha: quem ganhar um título de conquista ou a Moldura do Almanaque passa a usá-los antes de a loja abrir. Em 30/12/2026, nenhuma conta tinha item.

## O que o autor decidiu em 30/12/2026

| Tema | Decisão |
|---|---|
| Preços | A vitrine soma **1.350 guizos, em degraus**: títulos a 100, 150 e 200; molduras a 200, 300 e 400 |
| Molduras | Borboleta 200, Eclipse 300 e **Casa 400**, o emblema do Início em joia, a mais cara de todas. Serpente e Ametista ficam prontas para uma vitrine futura |
| Títulos | Cara de Pau 100, Carta na Manga 150, Lenda de Cordel 200. Em fita vermelha: na abertura, acima da patente, dos dois lados; na Jornada, abaixo do nível |
| Lugar da moldura | **Em todo retrato** (muda o §3.5): cobre a insígnia no Início, na Jornada, no fim da partida, na abertura e no seu retrato na mesa. O nome da patente segue escrito na abertura e na Jornada. A lista das patentes e a comemoração do nível mostram sempre a insígnia. Sem moldura, fica a insígnia |
| Telas | `/loja`, a janela de compra, `/colecao` e as duas portas na Jornada, entre "Seu nível" e "Conquistas". O Início não ganha botão |
| Deck e Coringa | Também se trocam na Coleção, e continuam em Opções |
| Colecionador | 3, 8 e 15 itens; 15, 40 e 75 guizos. A medalha sai na própria compra |
| Mochila | "Em uso." e "Na sua coleção."; o extrato se chama "Por onde andaram os guizos" |
| Testar no treino | Adiado até o primeiro deck ou Coringa à venda |

Os textos que valem são os do protótipo: nomes, frases e preços em `vitrine.mjs`; o resto, em `montar.mjs`. **Copie, não reinvente.**

## O que falta o autor aprovar

O protótipo não mostrou estes. A sessão da Entrega 2 abre mostrando os cinco primeiros, e a da Entrega 3, os outros.

| # | O quê | Recomendação |
|---|---|---|
| 1 | Conferir a posse de deck e Coringa ao montar a cadeira, como diz o §4.4 | **Adiar, com o "testar no treino".** Os de hoje são livres para todos, e não há o que conferir. Uma trava agora só serviria para trancar por engano o que é livre. O lugar é o `seatLook`, no `room-core.ts` |
| 2 | `/colecao` sem conta | "A coleção é de quem tem conta. Sem conta, você troca o deck e o Coringa em Opções." e "Entrar com Google" |
| 3 | Coleção carregando e sem conexão | "Abrindo a coleção…"; "Não deu para abrir a coleção agora. O que é seu está guardado.", com "Tentar de novo" |
| 4 | Outros dois retratos com a moldura | O aviso de quem saiu da partida, no Início, e o sorteio da iniciativa. O painel de quem administra fica com a insígnia |
| 5 | `/privacidade`, na Entrega 2 | Ver a seção "A `/privacidade`" |
| 6 | O item que saiu da loja com a janela aberta | "Este item saiu da loja. Nada foi cobrado.", no aviso da janela, só com "Voltar" |
| 7 | Loja desligada | A porta da Loja some da Jornada, a da Coleção ocupa a largura toda, e "Ir à loja" some da Coleção. `/loja` leva à Jornada |
| 8 | `/privacidade`, na Entrega 3 | Ver a seção "A `/privacidade`" |

**Não entra:** comida, ovo, venda por dinheiro real, presente entre jogadores, nível mínimo, limite por semana e item de gastar. Chegam com o primeiro item que precisar deles.

## Regras que valem em toda tarefa

- Só o projeto `ixzazahwpjkhyhbemieo`. Repositório público: nenhuma chave, e-mail, token ou identificador de conta em arquivo, log, erro ou commit.
- O preço vem do banco. O que o navegador manda é só o preço que a pessoa **viu**, para recusar se mudou.
- O saldo é sempre a soma do `wallet_log`, e nunca fica negativo por uma compra. Só a `deliver` escreve ali.
- Preços, catálogo e interruptor moram em `private.game_values`. Nome, frase e desenho moram na web.
- Convidado segue com todos os decks e Coringas de hoje, e nada na mesa, no menu ou no fim da partida espera pelo banco.
- A moldura e o título do oponente só aparecem fora do lobby, como o nível: na busca, ninguém recusa adversário pelo que ele usa.
- Id que a web não conhece vira a insígnia, no caso da moldura, e nada, no do título. Nunca uma imagem quebrada.
- Função de `private` com `security definer` e `set search_path = ''`; a de `public` é uma casca `security invoker`. Toda função nova leva `revoke all`, e só depois os `grant`.
- `create or replace` só com a mesma assinatura: um parâmetro a mais cria uma segunda função, e a chamada antiga fica ambígua.
- JavaScript inicial ≤ 205 KB. `/loja` e `/colecao` entram por `React.lazy`; os textos da loja, só com ela.
- Animação só com `translate`, `scale` e `opacity`; com movimento reduzido, nenhuma.
- Cada teste é visto falhar antes. Localmente, só os relacionados; o resto é da CI. Advisor antes de cada push de PR.

## Foco da revisão

1. **A resposta da compra se perdeu.** A pessoa toca em "Tentar de novo", e o preço até mudou no meio: ela lê "É sua!", e o saldo caiu uma vez só. Tarefa 2.
2. **A moldura em uso deixa de ser da pessoa.** Um presente desfeito leva o item: a insígnia volta no Início, na mesa e na cadeira, sem ninguém clicar em nada. Tarefa 3.
3. **Dois toques rápidos na coleção.** Borboleta e logo Eclipse, com a primeira resposta atrasada: fica a Eclipse, na tela e no banco. Tarefa 10.
4. **O oponente usa uma moldura que esta aba velha não conhece.** Aparece a insígnia da patente dele. Tarefa 8.
5. **Uma pergunta do Início que saiu antes da compra.** Ela chega depois com o saldo velho, e o saldo novo continua na tela. Tarefa 12.

---

# Entrega 1: o banco (branch `progressao/loja-banco`)

## Arquivos

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/<n>_loja.sql` | Catálogo, `buy`, `wear`, o que se usa e a contagem do Colecionador. Número provisório até aplicar |
| `packages/server/test/bank/shop.test.ts` (novo) | A compra, o uso e o que cada um lê |
| `packages/server/test/bank/achievements.test.ts` | O Colecionador, no mesmo molde das outras |
| `supabase/LEIAME.md`, `supabase/consultas/numeros-do-jogo.sql` | Mudar um preço, ligar e desligar; quantas contas têm cada item |

### Tarefa 1: o catálogo e o que se tem

**Entrega:**

```sql
-- wallet_log: `reason` aceita também 'BUY'. profiles: duas colunas novas, nulas.
frame text, title text

private.shop_open() returns boolean          -- coins_on e shop_on ligados
private.shop_items() returns jsonb           -- o catálogo de agora, conferido
private.owned(player uuid, item text) returns boolean   -- a soma do item no extrato é maior que zero
```

| Chave em `game_values` | Valor inicial |
|---|---|
| `shop_on` | `0` |
| `shop` | `[{"id": "moldura-borboleta", "price": 200}, {"id": "moldura-eclipse", "price": 300}, {"id": "moldura-casa", "price": 400}, {"id": "titulo-cara-de-pau", "price": 100}, {"id": "titulo-carta-na-manga", "price": 150}, {"id": "titulo-lenda-de-cordel", "price": 200}]`, na ordem da tela |

`shop_items` dá erro `22000` se o catálogo falta, não é lista, está vazio, repete um `id` ou tem preço que não é inteiro maior que zero. Uma vitrine futura entra com a data dela: `game_values` já escolhe a linha pela hora.

- [x] **Testes que falham:** `shop_open` só com os dois interruptores em 1; `owned` com o item dado, dado e tirado, e nunca dado; cada catálogo estragado da frase acima → `22000`; um preço novo com `since` no futuro não vale agora.
- [x] Rodar `pnpm --filter @coringa/server exec vitest run test/bank/shop.test.ts`. Esperado: falha, "function private.shop_open() does not exist". Escrever; ver passar. Commit.

### Tarefa 2: comprar

**Entrega:**

```sql
-- `price`: o preço que a pessoa viu.
public.buy(item text, price integer) returns jsonb
-- { "result": "YOURS" | "PRICE" | "SHORT" | "GONE", "price": <o de agora, ou nulo>, "achievements": [...], "wallet": <my_wallet()> }
```

A ordem importa:

1. `private.me()`, `private.apply_pending` e `private.lock_profile`, que segura o resto até o fim. Conta que já não existe: `GONE`. Depois da trava, `private.apply_achievements(player)` sem causa, como na
   `turn_card`: a medalha já devida soma ao saldo e não passa por prêmio da compra. O `apply_pending` não basta: com o XP desligado ele nada faz, e o título
   que um recibo acabou de dar só conta para o Colecionador na passada seguinte.
2. Já é dela: `YOURS`, sem cobrar. **Vem antes do preço e do interruptor**: é o que faz a resposta perdida voltar igual.
3. Loja fechada ou item fora do catálogo: `GONE`.
4. Preço diferente do visto, ou nulo: `PRICE`, com o de agora.
5. Saldo menor: `SHORT`.
6. `deliver(player, 'compra:<item>:<n>', 'BUY', -preço, {"<item>": 1})`, em que `n` é um a mais que as compras já feitas daquele item, e `apply_achievements(player, 'compra:<item>:<n>')`. `YOURS`.

`achievements` é `won_by` com a fonte da última compra daquele item, também na repetida, e vazia se ele não veio de compra. **O `n` existe por causa da devolução à mão:** com a fonte fixa, quem devolveu e comprou de novo leria "É sua!" sem receber nada.

- [x] **Testes que falham, pagar uma vez:** 500 guizos, `buy('moldura-borboleta', 200)` → `YOURS`, saldo 300, uma linha `compra:moldura-borboleta:1` de −200 com o item; o mesmo pedido de novo → `YOURS`, saldo 300, uma linha; de novo com o preço já em 250 → `YOURS`, saldo 300; com a loja já
  desligada → `YOURS`, saldo 300; o item ganho por presente → `YOURS`, sem linha `BUY`.
- [x] **Testes que falham, recusar:** preço mudado para 250 → `PRICE` com `price` 250, e nada escrito; 199 guizos → `SHORT`; exatos 200 → `YOURS` e saldo 0; loja desligada, `ovo`, `titulo-cem-risos` e `nada` → `GONE`; catálogo estragado → `22000`, e o saldo igual.
- [x] **Testes que falham, o resto:** com as conquistas desligadas, 195 guizos e um recibo de vitória de 13 por aplicar → compra de 200 dá `YOURS`, e sobram 8; devolvida à mão (`autor:devolucao`, +200 e o item −1) → comprar de novo cobra e escreve `compra:moldura-borboleta:2`; visitante → `42501`; bloqueada → `BLOCK`; conta excluída com a
  sessão aberta → `GONE`, sem linha; uma medalha já devida antes da compra sai com causa nula, soma ao saldo e não está no `achievements` da resposta.
- [x] Ver falhar, escrever, ver passar com `wallet.test.ts` e `card.test.ts`, que não mudam. Commit.

### Tarefa 3: usar

**Entrega:**

```sql
private.worn(player uuid) returns jsonb        -- { "frame": <id ou nulo>, "title": <id ou nulo> }, só o que ainda é da pessoa
public.wear(slot text, item text) returns jsonb -- slot: 'frame' ou 'title'; item nulo tira. Devolve `worn`, como ficou
```

`wear` só troca se o item é da pessoa e do lugar certo: `moldura-…` em `frame`, `titulo-…` em `title`. Senão, não muda nada e devolve o que está em uso: a web vê que não é o que pediu. Outro `slot` é erro `22023`. Vale com a loja e os guizos desligados.

`my_progress` ganha `worn` e `shop` (`shop_open()`). `seat_card` passa a ser o de hoje com `|| private.worn(account)`. **O servidor do jogo no ar ignora os campos novos**, então o banco pode ir antes.

- [x] **Testes que falham, `wear`:** a moldura que é dela → em uso; a que não é, um título no lugar da moldura e um id inventado → fica a de antes; nulo → sem moldura; a moldura não mexe no título; `slot` `deck` → `22023`; bloqueada → `BLOCK`.
- [x] **Testes que falham, o item que foi embora:** moldura em uso e presente desfeito (−1) → `frame` nulo em `my_progress` e em `seat_card`; o título continua.
- [x] **Testes que falham, quem lê:** `seat_card` com o XP desligado → `level` nulo e a moldura presente; conta sem perfil → tudo nulo, sem erro; `authenticated` não chama `seat_card` nem as de `private`; `my_progress` igual ao da E4, mais `worn` e `shop`.
- [x] Ver falhar, escrever, ver passar com `progress.test.ts`. Commit.

### Tarefa 4: o extrato e o Colecionador

**Entrega:** `my_wallet` ganha `shop`: o catálogo de `shop_items()`, ou nulo com a loja fechada. No `log`, a linha `BUY` vem com `coins` e `items`, e sem a fonte. Na mesma hora, a conquista fica **acima** da compra que a deu: `'BUY'` entra na lista de `place`, com `GAME` e `CARD`.

`achievement_counts` ganha `colecionador`: quantos itens **diferentes** que começam por `moldura-`, `titulo-`, `deck-` ou `coringa-` a pessoa tem agora. O catálogo ganha a linha dele, no fim, com uma versão nova da lista:

```sql
insert into private.game_values (key, value)
select 'achievements', private.value_of('achievements') || '[{"id": "colecionador", "steps": [
  {"goal": 3, "medal": "bronze", "coins": 15}, {"goal": 8, "medal": "prata", "coins": 40}, {"goal": 15, "medal": "ouro", "coins": 75}]}]';
```

**A conquista já fica valendo ao aplicar**, porque `achievements_on` está em 1. A web de hoje ignora o `id` que não conhece, e em 30/12/2026 nenhuma conta tinha item. A web passa a mostrá-la na
Entrega 2, com a figura e o texto juntos. O ouro só se alcança quando houver 15 itens: hoje são 11, contando a do Almanaque e os quatro títulos de conquista.

- [x] **Testes que falham, o Colecionador:** dois títulos e uma compra → a resposta de `buy` traz o bronze, o saldo já soma os 15, a causa é a compra, e a repetida traz o bronze de novo; o ovo não conta; dois do mesmo item contam um; item devolvido depois → a medalha fica; o terceiro item vindo de conquista → pago na pergunta seguinte, com causa nula.
- [x] **Testes que falham, a carteira:** `shop` nulo com a loja fechada e na ordem do catálogo com ela aberta; a linha da compra sem fonte, sala nem conta; o bronze acima da compra; catálogo da loja estragado → `my_wallet` responde, com `shop` nulo e um aviso "loja fechada" no log, porque a Jornada não pode cair por causa dele.
- [x] O teste que casa o catálogo com a contagem (`achievements.test.ts`) passa com 32. Ver falhar, escrever, ver passar. Commit.

### Tarefa 5: os documentos, a prova e o banco de verdade

- [x] `supabase/LEIAME.md`: `buy`, `wear` e as duas colunas; ligar e desligar por `shop_on`; mudar um preço insere a lista inteira de novo; tirar um item da lista não o tira de quem comprou; **o `id` nunca muda**; devolver uma compra à mão são os guizos de volta e o item −1, no mesmo `deliver`.
- [x] `numeros-do-jogo.sql`: quantas contas têm cada item e quantos guizos ele tirou de circulação, só totais.
- [x] Repositório das cópias, numa branch: uma linha `BUY` e um perfil com moldura e título em `test/origem.sql`, os valores novos em `test/copia.sh` e, em `test/disputa.sh`, duas compras ao mesmo tempo do mesmo item e duas de itens diferentes com saldo para uma só. Esperado: uma linha paga em cada caso, e saldo nunca
  negativo. Rodar `testes.yml` com a branch da migração. Esperado: verde.
- [x] Advisor, push e PR para a `main`. Esperado: `check` e `e2e` verdes.
- [x] **Com o sim do autor:** a migração inteira num bloco que termina em erro e se desfaz, com uma conta de mentira que compra, repete, usa e devolve. Conferir depois que `profiles.frame` não existe.
- [x] Contar, só lendo, as contas com três itens ou mais: elas ganham o bronze na próxima pergunta. Esperado: nenhuma; se houver, dizer ao autor antes.
- [x] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: `shop_on` em 0, nenhuma linha `BUY`, saldos iguais aos de antes, nenhum "conquistas pendentes" no log. Verificador de segurança: só "RLS ligada sem regra".
- [x] Outra `copia.yml` e, com ela verde, `ensaio.yml`. Merge dos dois PRs, com o sim do autor.

---

# Entrega 2: a coleção (branch `progressao/colecao`)

Começa pelos itens 1 a 5 de "O que falta o autor aprovar".

## Arquivos

| Arquivo | O que faz |
|---|---|
| `packages/protocol/src/messages.ts` | `SeatInfo` ganha `frame` e `title` |
| `packages/server/src/{core/types,core/room-core,core/views,worker/bank}.ts` | O cartão os traz, a cadeira os guarda, e a mensagem os mostra fora do lobby |
| `packages/web/art/gerador/{molduras.ts,molduras/pecas.ts,conquistas.ts}` | As três molduras e a figura do Colecionador, vindas do `molduras.ts` do protótipo |
| `packages/web/src/assets/{guizos,conquistas}/` | `moldura-{borboleta,eclipse,casa}.webp`, a 384 px, e `colecionador.webp`, a 240 px |
| `packages/web/src/model/{items,progress,opening}.ts` | Os itens novos, o que se usa e os dois na abertura |
| `packages/web/src/model/achievements-copy.ts`, `test/achievements-fixtures.ts` | O texto do Colecionador, no grupo Casa; os contratos leem o catálogo mais novo |
| `packages/web/src/app/wear.ts` | O pedido de troca |
| `packages/web/src/ui/level/LevelFrame.tsx`, `ui/level/TitleRibbon.tsx` | O retrato com a moldura; a fita do título |
| `packages/web/src/ui/screens/Collection.tsx`, `ui/collection/{collection.css,Doors.tsx}` | A tela e as portas da Jornada |
| `packages/web/src/model/collection-copy.ts` | Os textos da tela, que só ela importa |

### Tarefa 6: a cadeira

**Entrega:**

```ts
// protocol: SeatInfo
/** A moldura e o título que a conta usa (progressão, E5), pelo nome no banco. Fora do lobby, como o nível; faltam em quem não usa. */
frame?: string;
title?: string;

// server: Card ganha `frame: string | null; title: string | null`; SeatRecord, `frame?: string; title?: string`.
```

- `seatCard` aceita os dois ausentes (banco de antes) como nulos; de outro tipo, ou com mais de 60 letras, é `BAD_REPLY`, como hoje.
- **Armadilha:** o `setCard` volta cedo quando o nível e o apelido são os mesmos. Os dois campos novos entram nessa comparação, ou a troca nunca chega à cadeira.
- Campos opcionais: `PROTOCOL_VERSION` e o `schema` da sala não mudam.

- [x] **Testes que falham** (`test/core/room.test.ts`, `test/worker/card.test.ts`): cartão com moldura e título → fora do lobby, a mensagem `room` traz os dois; no lobby, nenhum; só a moldura mudou → grava e avisa; voltou nula → a chave some da cadeira; cartão de outra conta → nada muda, e o alarme volta; resposta sem os campos → a sala corre
  como hoje; `frame: 5` → `BAD_REPLY`.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 7: os desenhos, os itens e o Colecionador

**Entrega:**

```ts
// model/items.ts
export type ItemKind = 'egg' | 'frame' | 'title';
// Item ganha `kind`, `label` ("Casa", "Cara de Pau") e `from`: 'shop' | 'card' | 'achievement' | null (o ovo). `note` sai: passa a depender do uso.
/** A moldura ou o título conhecido com este nome; nulo se não há, se a web não o conhece ou se é do outro tipo. */
export function itemOf(id: string | null | undefined, kind: ItemKind): Item | null;

// model/progress.ts
export interface Worn { frame: string | null; title: string | null }
// Progress ganha `worn: Worn` (faltando, os dois nulos) e `shop: boolean` (faltando, falso).
```

- [x] Levar `borboleta`, `eclipse`, `casa` e `colecionador` do `molduras.ts` do protótipo para o gerador, sem mudar o desenho. Serpente e Ametista ficam na pasta do protótipo. Rodar `guizos.ts` e `insignias.ts` de novo não muda nenhum arquivo deles: `git status` vazio.
- [x] Olhar as três a 72, 52 e 44 px nos fundos verde, rosa e papel, ao lado do protótipo. Nenhum WebP passa de 45 KB.
- [x] **Testes que falham:** `items.test.ts`: os seis do catálogo e os cinco ganhos têm nome, `label` e imagem que existe em `src/assets/guizos/`; `itemOf('titulo-cem-risos', 'frame')` é nulo; `prizeText` com moldura diz "a Moldura da Casa". `progress.test.ts`: resposta da E4 → `worn` vazio e `shop` falso; `worn` torto → vazio, sem derrubar o resto.
- [x] O contrato, com `*_loja.sql` lido do disco: todo `id` do catálogo da loja está em `items.ts`, com `from: 'shop'`.
- [x] O Colecionador, figura e texto no mesmo commit: `bankCatalog()` soma o que o `*_loja.sql` acrescenta. `achievements-catalog.test.ts` casa as 32, com ele no fim do grupo Casa, e o placar passa a 54 medalhas; `achievements-art.test.ts` acha as 32 figuras, e nada
  sobrando. Os textos: "A prateleira já está pequena." e "Ter 3 itens para sempre", com a meta de cada grau.
- [x] Ver falhar, escrever, `vitest --clearCache`, ver passar. Commit.

### Tarefa 8: a moldura em todo retrato

**Entrega:** `LevelFrame` ganha `frame?: string | null`. Conhecida: a imagem dela, com `data-moldura` no lugar de `data-patente`. Nula ou desconhecida: a insígnia, como hoje. `useOwnPhoto` devolve também `frame`.

| Recebe `frame` | Fica com a insígnia |
|---|---|
| `UserMenu` (Início), `LeaveNotice`, `Journey` ("Seu nível"), `XpResult` (fim), `FightHud` (seu lado), `InitiativeDraw` (seu lado) | `Journey` (lista das patentes), `LevelUp` (comemoração), `AdminPanel` |

- [x] **Testes que falham** (`level.test.tsx` e o de cada tela da tabela): com moldura, sem moldura e com um id desconhecido; as três da direita, com a insígnia mesmo com moldura em uso; o nome do botão do Início segue "Sua conta: nível 11, Cavaleiro"; subir de nível no fim da partida mostra a insígnia nova na comemoração e a moldura no painel.
- [x] O retrato da mesa rachado, com a insígnia da Defesa Absoluta e com a aura da iniciativa: conferir no navegador, com a Casa e a Borboleta, em 360 × 640 e 1366 × 768. Nada cobre a placa do nível.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 9: a abertura e a Jornada

**Entrega:** `OpeningSide` ganha `frame?: string` e `title?: string`, que o `openingSides` do `RoomGate` lê do assento. `<TitleRibbon title={string | null} />` mostra a fita, ou nada se o id é nulo ou desconhecido.

- Na abertura, a fita fica acima da patente, e o leitor de tela ouve o título depois do apelido: "Bia, Carta na Manga, Cavaleiro, nível 11, deck Humano, contra Caio…".
- Sem nível na cadeira (convidado, XP desligado, banco sem resposta), a abertura fica como hoje: sem retrato e sem fita.

- [x] **Testes que falham** (`opening.test.ts`, `opening.test.tsx`, `room-opening.test.tsx`, `journey.test.tsx`): os dois com tudo; só um; contra convidado; id desconhecido; a frase inteira; na Jornada, a fita embaixo de "Nível 11".
- [x] Apelidos de 20 letras e "Lenda de Cordel" dos dois lados em 360 × 640, 390 × 844 e 1366 × 768: nada cortado, nada empurra o leque. Ver falhar, escrever, ver passar. Commit.

### Tarefa 10: a tela `/colecao`

**Entrega:**

```ts
// app/wear.ts: não rejeita; nulo é sem resposta ou conta que mudou.
export function askWear(controller: AccountController, slot: 'frame' | 'title', item: string | null): Promise<Worn | null>;
// ProgressStore: o que acabou de ser trocado vale sobre a pergunta que saiu antes, como já faz `noteWallet`.
noteWorn(worn: Worn): void;
// AuthPort ganha `wear(slot, item): Promise<unknown>`.
```

- A troca aparece na hora. **Um pedido por vez, por lugar:** o toque que chega com outro no ar espera, e só o último vale. Pedidos soltos podem chegar ao banco fora de ordem.
- Sem resposta, ou com uma resposta que não é a pedida, a tela volta ao que o banco disse por último e mostra "Não deu para guardar a troca agora. Você continua com a de antes."
- Deck e Coringa usam o `LookChoice` e o `useKeep` de Opções. A frase é a do protótipo, "O que você trocar aqui vale a partir da próxima sala."; a de Opções (`LOOK_ONLINE_NOTE`) não muda.
- Bloqueada (`BlockedPanel`), guizos desligados (à Jornada, com `replace`) e troca de conta (`key`) seguem a tela das conquistas. **O convidado, não:** lá ele vai para a Jornada, e aqui lê o texto do item 2 de "O que falta o autor aprovar".
- "Ir à loja" e a porta da Loja só com `progress.shop`. A mochila diz "Em uso." e "Na sua coleção." em molduras e títulos; o ovo segue "Por enquanto, fechado."

- [x] **Testes que falham, a tela** (`collection.test.tsx`): conta nova, só "Insígnia" e "Sem título"; com cinco itens, só eles, com "Da loja", "Da Carta do dia" ou "De conquista"; a em uso marcada; o palco com o apelido, a moldura, o título, a patente e o deck; o teclado anda nos rádios; axe limpo.
- [x] **Testes que falham, trocar:** toque → muda na hora e pede uma vez; Borboleta e logo Eclipse, com a primeira resposta presa → depois dela sai só o pedido da Eclipse, e a tela nunca volta à Borboleta; sem resposta → volta, com o aviso; o Início e a Jornada já mostram a nova sem recarregar.
- [x] **Testes que falham, os estados:** carregando, sem conexão com "Tentar de novo", convidado, bloqueada, guizos desligados e loja desligada, também na Jornada (uma porta e duas).
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 11: fechar a Entrega 2

- [x] `/privacidade`; `packages/web/CLAUDE.md` (o que é do banco e o que é da web; a lista de quem recebe `frame`); smoke com a marca da tela (`co-palco`) fora do JavaScript inicial.
- [x] `mockAccount` ganha `worn` e `shop`. E2E `colecao.spec.ts`, contra as migrações de verdade (`e2e/bank-rpc.ts`): trocar moldura e título, recarregar e continuar; as medidas em 360 × 640, 390 × 844 e 1366 × 768, nos dois temas, sem rolagem de lado e limpas no axe. No `peleja.spec.ts`, a abertura com a moldura e o título dos dois.
- [x] Advisor, push e PR. Esperado: `check` e `e2e` verdes. Merge.
- [x] **Com o sim do autor:** publicar com `pnpm deploy:server`. Conferir com a conta dele: `/colecao` abre, o deck se troca, e o Início, a mesa e a abertura seguem com a insígnia. Se a conta já tiver um item, usá-lo e vê-lo na abertura; se não, essa prova fica para a virada.

---

# Entrega 3: a loja (branch `progressao/loja`)

Começa pelos itens 6 a 8 de "O que falta o autor aprovar". O 7 foi aprovado com a Entrega 2; o 6 e o 8, em 31/12/2026. No item 6, a janela perde também a conta de preço e saldo e a frase "É sua para sempre".

## Arquivos

| Arquivo | O que faz |
|---|---|
| `packages/web/src/model/{wallet,wallet-copy,shop-copy}.ts` | O catálogo na carteira, o movimento `BUY` e os textos da loja |
| `packages/web/src/app/shop.ts` | O pedido de compra |
| `packages/web/src/ui/screens/Shop.tsx`, `ui/shop/{ShopItem,BuyDialog}.tsx`, `shop.css` | A tela e a janela |
| `packages/web/e2e/loja.spec.ts` (novo) | A compra de ponta a ponta |

### Tarefa 12: a compra na web

**Entrega:**

```ts
// model/wallet.ts: Wallet ganha `shop: readonly { id: string; price: number }[] | null`; Move, o motivo 'BUY'.
// AuthPort ganha `buy(item, price): Promise<unknown>`.

// app/shop.ts: não rejeita; nulo é sem resposta.
export type Bought =
  | { kind: 'yours'; achievements: Won[]; wallet: Wallet }
  | { kind: 'price'; price: number; wallet: Wallet }
  | { kind: 'short' | 'gone'; wallet: Wallet };
export function askBuy(controller: AccountController, item: string, price: number): Promise<Bought | null>;
```

`useWallet` ganha `buy(item, price)`, que chama `noteWallet` assim que a resposta chega. Resposta `GONE` com a carteira nula (os guizos foram desligados) é sem resposta para a janela, e a tela vai à Jornada.

- [x] **Testes que falham** (`shop-ask.test.ts`, `wallet.test.ts`, `use-wallet.test.tsx`, `progress-store.test.ts`): os quatro resultados; resultado desconhecido → nulo; a conta que mudou no caminho → nulo; 10 s sem resposta → nulo; `shop` torto → nulo, e o resto da carteira fica; o movimento "Compra: Moldura da Casa", −400; a pergunta do Início que saiu antes da
  compra e chega depois não traz o saldo velho.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 13: a tela `/loja` e a janela

**Entrega:** `<ShopItem item price state onOpen onWear />`, com `state` em `'price' | 'short' | 'yours' | 'worn'`, e `<BuyDialog item price wallet onBuy onWear onClose />`.

- A loja mostra só o que o catálogo do banco traz e a web conhece, na ordem dele. Com o saldo à mão, preço em ouro; sem ele, em papel com "Faltam N", e a janela abre do mesmo jeito.
- **Enquanto compra, a janela não fecha** e o botão fica `disabled`: um segundo toque não faz outro pedido. "Tentar de novo" manda o mesmo item e o mesmo preço.
- `price` → a janela fica aberta, com o preço de antes riscado e o novo no botão. `short` → vira a janela de "Faltam". `gone` → o aviso do item 6. `yours` → "É sua!" ou "É seu!", com a medalha, se houver, e "Usar agora", que leva à coleção já com ele em uso.
- "Usar", na lista, equipa na hora, pelo mesmo caminho da Tarefa 10. O som `guizos` toca só na resposta `yours`.
- Fechada a janela, o foco volta ao botão que a abriu; se ele virou "Usar", vai para esse.

- [x] **Testes que falham, a tela** (`shop.test.tsx`): primeira visita, algumas compradas, pouco guizo, tudo comprado ("Tudo o que está à venda já é seu."), item que a web não conhece, carregando, sem conexão, sem conta, bloqueada, loja desligada; axe limpo.
- [x] **Testes que falham, a janela:** os oito momentos do protótipo em "Compra"; dois toques seguidos → um pedido; o Esc no meio da compra não fecha; sem resposta e "Tentar de novo" → o mesmo pedido, e "É sua!"; preço que mudou e deixou de caber no saldo → "Faltam"; "Usar agora" → `/colecao`, com ele marcado; o foco.
- [x] Ver falhar, escrever, ver passar. Commit.

### Tarefa 14: a medalha da compra e o extrato

- [x] **Testes que falham:** a compra que dá o Colecionador mostra o aviso na janela, uma vez, e a Jornada pergunta de novo pelas conquistas; o extrato se chama "Por onde andaram os guizos", com a compra negativa em vermelho.
- [x] O aviso segue o protótipo ("Compra"). Ver falhar, escrever, ver passar. Commit.

### Tarefa 15: fechar a Entrega 3

- [x] `/privacidade`; `packages/web/CLAUDE.md` (item novo na loja: linha no catálogo, nome em `items.ts`, frase em `shop-copy.ts` e imagem); smoke com a marca da tela (`lj-lista`) e a dos textos fora do inicial.
- [x] E2E `loja.spec.ts`, contra as migrações de verdade: comprar, recarregar, usar e ver no Início; comprar em duas abas ao mesmo tempo → uma cobrança; a resposta cortada pela rede e "Tentar de novo" → uma cobrança; o preço mudado no banco com a janela aberta → recusa e novo preço. Medidas em 360 × 640, 390 × 844 e 1366 × 768, nos dois temas.
- [x] Ao lado do protótipo, os mesmos dados: anotar aqui o que saiu diferente. **O autor aprovou os três em 31/12/2026.**
  - Na compra que dá medalha, ela fica **ao lado** do nome, como no fim da partida e na Carta do dia. O protótipo a mostrava em cima, porque montava o aviso sem a folha de estilo dele.
  - No extrato, fica em vermelho **tudo o que sai** (a compra e o "Acerto" negativo), e não só a compra.
  - Quando falta um guizo só, a loja diz "Falta 1", e não "Faltam 1".
- [x] Advisor, push e PR. Esperado: `check` e `e2e` verdes. Merge.

### Tarefa 16: a virada (com o sim do autor)

Feita em 31/12/2026, com um sim para publicar e outro para ligar.

- [x] Publicar, ainda com a loja desligada: nada muda para ninguém, menos a `/privacidade` e, na Jornada, o extrato: o nome dele e o que saiu, em vermelho.
- [x] `copia.yml`, verde. Ligar: `insert into private.game_values (key, value) values ('shop_on', '1');`.
- [x] Com a conta do autor: comprar um título de 100, conferir o saldo na tela, no extrato e no banco; tocar de novo; usar; jogar uma partida e vê-lo na abertura. Mudar um preço no banco com a janela aberta e ver a recusa; voltar o preço.
  - O Cara de Pau, comprado em duas abas com a janela aberta nas duas: "É seu!" nas duas, e uma cobrança só.
  - A Borboleta foi de 200 a 210 com a janela aberta: recusa sem cobrar, o preço velho riscado e o novo no botão. Ficou assim por 14 segundos.
  - Numa partida online até o fim, a fita apareceu na abertura, e o oponente recebeu o título no assento.
  - A soma do extrato bate com o saldo na tela, e o Postgres não registrou "loja fechada".
- [x] Outra `copia.yml` e o `ensaio.yml`, verdes. Spec e este plano com o que foi feito.
- Algo errado: `shop_on` em 0. O que foi comprado fica com quem comprou.

## A `/privacidade`

- **Entrega 2, em "O que guardamos":** a lista das escolhas passa a "apelido, deck, Coringa, moldura, título, tema, som…".
- **Entrega 2, em "Quem vê":** a frase do oponente passa a "O oponente vê o seu apelido, o seu nível, a moldura e o título que você usa e, na busca, o seu país e estado."
- **Entrega 3, em "O que guardamos":** "Também os seus guizos, prêmios, conquistas e compras: quanto entrou ou saiu, por quê e quando, e cada Carta do dia que você virou." Em "Quem vê": "Os seus guizos, prêmios, conquistas e compras, só você e quem administra o jogo veem."

## Os preços, medidos

Conta própria em 30/12/2026, com o que o jogo já paga (partidas, Carta do dia, níveis e conquistas), sem gastar em mais nada. Semana em que o total ganho passa do preço:

| Quem | 100 | 200 | 400 | A vitrine, 1.350 |
|---|---|---|---|---|
| Regular (10 partidas por semana) | 1ª | 1ª | 1ª | 4ª para a 5ª |
| Assíduo (35) | 1ª | 1ª | 1ª | 2ª |
| Casual (4) | 1ª | 1ª | 3ª | 10ª |

Antes, com 540, o assíduo esgotava a vitrine em dias. O ovo (2.000), o Coringa (400) e o deck (600) não mudaram. Depois de dois meses no ar, rever com a consulta nova do `numeros-do-jogo.sql`.
