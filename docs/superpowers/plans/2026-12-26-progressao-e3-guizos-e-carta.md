# E3 da progressão: guizos e Carta do dia

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans. Os passos usam `- [ ]`.

**Objetivo:** quem está na conta ganha guizos ao jogar e ao subir de nível, vira uma carta por dia e vê o saldo e a mochila. Nada se gasta ainda.

**Arquitetura:** o banco faz tudo, em cima do que a E2 já grava. Uma tabela só, `private.wallet_log`, é o extrato e a mochila: cada linha é um movimento, com guizos,
itens ou os dois, e o saldo é a soma dela. Uma função só, `deliver`, escreve ali, e a chave da linha é o que impede pagar duas vezes. O servidor do jogo não
muda. A web ganha as telas depois do protótipo aprovado.

**Peças:** Supabase (Postgres 17, PostgREST), PGlite nos testes, React, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§4.1, §4.4, §5, §9.2, §10, §12.2 a §12.7 e a E3 no §15.3).

## O mapa

| Parte | O que põe no ar | Onde |
|---|---|---|
| **PR 1. Banco** | Extrato, mochila, guizos por partida e por nível, a Carta. Tudo desligado | Este plano, Tarefas 1 a 5 |
| **Protótipo** | As telas e os desenhos, aprovados pelo autor em 27/12/2026 | Este plano, Tarefa 6 |
| **PR 2. Web** | As telas e a `/privacidade`. Depois do deploy, liga | Este plano, Tarefas 7 a 14 |

## Antes de começar

| Portão | Para quê | Quando dá |
|---|---|---|
| Uma cópia de segunda saiu sozinha (o autor aceitou no lugar dela, em 28/12/2026, uma cópia feita à mão; a automática saiu no mesmo dia, horas depois) | A spec a exige antes da E3: daqui em diante há saldo a perder. Por isso trava a Tarefa 5, que cria a tabela no banco de verdade. Programar e testar (Tarefas 1 a 4) não toca nele | Desde 28/12/2026, 4h17 |
| Medição do Anexo B (**dispensada pelo autor em 27/12/2026**: ainda não havia quem medir) | Conferir quanto se joga antes de ligar os ganhos | Desde 31/12/2026. Trava só a virada. A spec pede uma para fechar a E0 e outra antes da E3; aqui as duas viram uma, porque os preços só nascem na E5 |
| O E2E da CI dividido em partes | Ele gastava 27 dos 31 minutos, e o PR 2 traz testes novos | Feito: PR 122, na `main` desde 27/12/2026 |

## O que o autor decide

O autor aprovou as onze em 26/12/2026, como recomendadas. Aplicar no banco, mesclar, publicar e ligar pedem um sim próprio, um a um.

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | O que a Carta paga até os pets existirem | Guizos no lugar da comida, pelo preço dela: 5, 3, 5, 3, 10, 3 e 30. São 59 por volta, e não 35. A tela mostra só guizos | A spec já troca comida por guizos; faltava ver a fila pronta |
| 2 | O prêmio a cada 28 cartas | Na primeira vez, a "Moldura do Almanaque", à vista desde a estreia. Depois, 60 e 40 guizos, alternados, no lugar do Banquete e da Melatonina | A primeira pessoa chega lá no mínimo 27 dias depois: dá tempo de desenhar bem. O nome vem do almanaque de cordel |
| 3 | O ovo do nível 5 | Aparece na mochila: "Ovo surpresa. Por enquanto, fechado." | Você decidiu que a pessoa o recebe antes dos pets. O §10 pede nada de "em breve", mas o ovo já é dela, e prêmio que não se vê parece defeito |
| 4 | Guizos acima do nível 50 | 20 por nível, como nos níveis comuns | A tabela da spec para no 50, mas o nível não |
| 5 | Onde fica a Carta | No alto da Jornada, com um ponto no item Jornada do Início enquanto houver carta para virar. Nunca abre sozinha, sem contagem regressiva | Quem só quer jogar não é interrompido, e a lei pede para não incentivar uso compulsivo (§13) |
| 6 | O fim da partida | "+100 XP" e "+13 guizos" juntos. Subiu de nível: os guizos do nível aparecem à parte. No treino, só quando sobe de nível | O treino não paga guizos, mas o nível que ele dá paga |
| 7 | O que a Jornada mostra | O saldo, a mochila, os 20 últimos movimentos e quanto dá o próximo nível | Saldo sem extrato gera dúvida que ninguém sabe responder |
| 8 | O convidado | Continua vendo só o XP que teria ganho | Mostrar guizos a ele pede mudar o servidor. Pode vir na E5, com a loja |
| 9 | Partida jogada antes de ligar os guizos, ou com eles desligados | Não paga guizos, nem depois. Os de nível são pagos ao ligar | A spec já exclui as antigas. Para um conserto, desligar vale para o que se joga dali em diante |
| 10 | O texto da `/privacidade` | O da seção "A `/privacidade`" | O texto é do autor |
| 11 | Criar a tabela no banco de verdade | Sim, com cópia antes e depois | Sem ela não há onde guardar |

**Já decidido, não se reabre [A]:** os ganhos do §4.1, os prêmios de nível do §10, a fila de sete cartas, e faltar um dia não perde nada.

**Não entra:** gastar, loja, preços, trocar de moldura, conquistas, ranking, o ovo do nível 30, chocar o ovo e aviso fora do jogo.

**Efeito para saber:** a conta da spec dá uns 117 guizos por semana a quem joga 10 partidas. A comida paga em guizos soma no máximo 24 a isso, para quem vira as sete cartas. Como não há
loja até a E5, o saldo só se acumula. Quando você pedir a limpeza do banco, os guizos e as cartas saem junto.

## Regras que valem em toda tarefa

- Só o projeto `ixzazahwpjkhyhbemieo`. Repositório público: nenhuma chave, e-mail, token ou identificador de conta em arquivo, log, erro ou commit.
- Todo valor mora em `private.game_values`. Nenhum fica no código, nem na web.
- O dia é o de Brasília e a hora é a do banco. Na partida, vale a hora em que ela **acabou**.
- Falha nos guizos nunca derruba o XP de um treino nem o recibo de uma partida.
- Nada na mesa, no menu ou no fim da partida espera o banco.
- `write_xp`, `record_receipt` e `record_training` mantêm a assinatura e a resposta. Os `reason` de `xp_log` não mudam. Em `my_progress`, só campos novos.
- Tabela nova: RLS ligada e `revoke all` de `public`, `anon`, `authenticated` e `service_role`. Função de `private` com `security definer` e `set search_path = ''`; a de
  `public` é uma casca `security invoker`. Toda função nova leva `revoke all … from public, anon, authenticated`, e só depois os `grant`.
- Nenhum gatilho em `auth.users`: ele reprovaria a cópia de segurança.
- Cada teste é visto falhar antes. Localmente, só os relacionados; o resto é do pre-push e da CI. Advisor antes de cada push de PR.
- Aplicar no banco, merge, deploy e ligar: só com o sim do autor, um a um.

## Foco da revisão

1. **Subir de nível no treino.** `record_training` escreve o XP sem passar por `apply_pending`: sem chamar os prêmios ali, o nível sobe e os guizos não vêm. Tarefa 2.
2. **Cair e subir de novo.** O nível 3 pago uma vez não paga outra. Quem salta do 2 ao 4 recebe os dois. Tarefa 2.
3. **Um prêmio novo num nível já pago.** O Cosmic entra no 15 só na E10. Se guizos e item dividissem a chave, quem já passou do 15 não o receberia. Tarefa 2.
4. **A meia-noite no meio do pedido.** A resposta se perde às 23h59, e a nova tentativa sai às 0h. Ela não pode virar a carta seguinte sem a pessoa ver. Tarefa 3.
5. **Duas abas ao mesmo tempo.** Viram uma carta só. O PGlite tem uma conexão, então a prova mora no repositório das cópias. Tarefa 4.
6. **O recibo que chega dias depois.** Paga os guizos pelos valores da hora em que a partida acabou. Tarefa 1.

## Arquivos do PR 1

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/<n>_guizos_e_carta.sql` | Valores, extrato e funções |
| `packages/server/test/bank/wallet.test.ts` (novo) | Guizos por partida e por nível |
| `packages/server/test/bank/card.test.ts` (novo) | A Carta do dia |
| `packages/server/test/bank/bank.ts` | `wallet(account)`: as linhas do extrato, da mais velha para a mais nova |
| `supabase/LEIAME.md` | O extrato, como mudar um valor, ligar, desligar e corrigir um saldo |

---

# PR 1: o banco (branch `progressao/guizos`)

### Tarefa 1: o extrato e os guizos da partida

**Arquivos:** a migração, `wallet.test.ts`, `bank.ts`.

**Entrega.** `private.wallet_log`, com chave `(account, source)` e índice `(account, at)`:

| Coluna | O que é |
|---|---|
| `account` | `auth.users`, `on delete cascade` |
| `source` | De onde veio, e a trava contra pagar duas vezes: `partida:<sala>:<número>`, `nivel:<n>`, `nivel:<n>:<item>`, `carta:<n>` ou `autor:<texto>` |
| `reason` | `GAME`, `LEVEL`, `CARD` ou `GIFT` (o autor, à mão) |
| `coins` | `int not null default 0`. A saída, na E5, será negativa |
| `items` | `jsonb not null default '{}'`: `{"ovo": 1}`. A linha precisa ter guizos ou item |
| `origin` | `EARNED` ou `BOUGHT`, com `EARNED` de padrão (§4.6) |
| `day`, `at` | O dia em Brasília e a hora de escrever, em milissegundos |

Índice único `(account, day) where reason = 'CARD'`. Só se acrescenta linha.

```sql
-- Escreve o movimento uma vez só; `false` se aquela fonte já foi paga. Sem guizos e sem item, não escreve nada e também devolve `false`: um prêmio
-- posto em zero não pode ser erro. Quem chama já travou o perfil.
private.deliver(player uuid, source text, reason text, coins integer, items jsonb default '{}') returns boolean
-- O saldo: a soma do extrato, nunca guardada em outro lugar.
private.coins_of(player uuid) returns integer
```

| Chave em `game_values` | Valor inicial |
|---|---|
| `coins_on`, `daily_on` | `0` e `0`: os interruptores |
| `coins_win`, `coins_loss` | `10` e `2` |
| `coins_hp` | `100`: a cada quantos pontos de vida que sobram vem mais 1 guizo |

Em `apply_receipt`, logo depois de `write_xp` e dentro do mesmo bloco: se o motivo é `WIN` ou `LOSS`, entrou algum XP e `coins_on` valia 1 em `ended_at`, entrega `coins_loss`, ou
`coins_win` mais `hp_left / coins_hp`, inteiro (`coins_hp` em 0: sem esse bônus). Os guizos vão sempre inteiros, mesmo quando o limite do dia cortou o XP (§3.2). Se um valor falta, o recibo todo espera, XP e guizos juntos.

- [x] **Testes que falham:** vitória com 320 de vida → 13; com 99 → 10; derrota → 2; Juízo Final → os mesmos 10 mais a vida; saída minha, saída do outro e sem resultado → nada; a que alcança o limite
  dos convidados com 40 de XP → guizos inteiros; a seguinte → nada; a quarta vitória sobre a mesma conta → nada para os dois; o mesmo recibo duas vezes → uma linha.
- [x] **Testes que falham, o tempo:** recibo de antes de ligar → XP e nenhum guizo; recibo que chega três dias depois, com `coins_win` mudado no meio → o valor da hora da partida; `coins_win` faltando →
  nem XP nem guizos, e os dois entram quando ele volta; `coins_loss` em 0 → o XP da derrota entra, sem linha no extrato.
- [x] **Testes que falham, acesso:** `anon` e `authenticated` recebem `42501` ao ler a tabela e ao chamar `deliver` e `coins_of`; excluir a conta apaga as linhas.
- [x] Rodar `test/bank/wallet.test.ts` e ver falhar; escrever; ver passar com `xp.test.ts`, que não muda. Commit.

### Tarefa 2: os prêmios de nível

**Usa:** `deliver`. **Entrega:** `private.apply_prizes(player uuid) returns void`.

| Chave em `game_values` | Valor inicial |
|---|---|
| `level_coins` | `20`, para todo nível fora da tabela, também acima do 50 |
| `level_prizes` | `{"3": 30, "5": 50, "6": 60, "10": 100, "12": 120, "15": 150, "20": 200, "30": 300, "40": 400, "50": 500}` |
| `level_items` | `{"5": {"ovo": 1}}` |

Com `coins_on` igual a 1 **agora**, percorre de 2 até o `top_level` do perfil (`level_prizes` ou `level_items` faltando ou de outro tipo é erro, e não o valor comum, que gastaria a fonte para sempre) e entrega os guizos em `nivel:<n>` e cada item em `nivel:<n>:<item>`, em chaves separadas. O que já foi pago é ignorado. É chamada
depois do laço de `apply_pending` e no fim de `record_training`, cada vez num bloco próprio que, se falhar, avisa só com o `sqlstate`.

- [x] **Testes que falham:** do nível 1 ao 2 → 20; do 2 ao 4 de uma vez, com dois recibos que esperavam → 30 e 20; chegar ao 5 → 50 e um ovo; cair do 3 ao 2 e voltar → nada de novo; conta no nível 7 ao ligar → 20, 30, 20, 50, 60 e 20, mais um
  ovo, uma vez só; nível 51 → 20; **subir de nível no treino → os guizos do nível, e nenhum pelo treino**.
- [x] **Testes que falham, isolamento:** com `level_prizes` estragado, o treino devolve o XP e a partida o paga; consertado, os guizos entram na pergunta seguinte. Com `level_coins` em 0, o nível 2 não dá nada e o 3 ainda paga 30. Item novo em `level_items` no nível 3, com a conta no 7
  → só o item, sem repetir os guizos.
- [x] Ver falhar, escrever, ver passar, commit.

### Tarefa 3: a Carta do dia e o que a web lê

**Arquivos:** a migração, `card.test.ts`; o caso novo de `my_progress` em `progress.test.ts`. **Entrega:**

| Chave em `game_values` | Valor inicial |
|---|---|
| `daily_cards` | `[{"coins": 5}, {"coins": 3}, {"coins": 5}, {"coins": 3}, {"coins": 10}, {"coins": 3}, {"coins": 30}]` |
| `daily_bonus` | `{"every": 28, "first": {"items": {"moldura-almanaque": 1}}, "then": [{"coins": 60}, {"coins": 40}]}` |

A E8 só insere outra linha, com `{"items": {"broa": 1}}` no lugar dos guizos: a função já entrega os dois.

`private.card_prize(n integer) returns jsonb`: a carta `(n - 1) % 7` da fila, somada ao prêmio extra quando `n` é múltiplo de `every`.

`public.turn_card(card integer) returns jsonb`. `card` é o número que a tela mostrava, contado desde a primeira de todas:

1. Trava o perfil; conta que não existe mais recebe `card` nulo. **Só depois** lê o dia, com `clock_timestamp()`: `now()` é a hora em que a transação começou, e quem esperou a trava pode ter cruzado a meia-noite.
2. Já existe `carta:<card>`: devolve aquela carta. É a resposta que se perdeu.
3. `daily_on` ou `coins_on` desligado, `card` que não é a próxima, ou já há carta de hoje: `card` nulo, sem erro.
4. Senão, entrega `carta:<card>`.

Resposta: `{ "card": { "number", "coins", "items" } | null, "wallet": <my_wallet> }`.

`public.my_progress()` ganha três campos, e os de hoje não mudam:

| Campo | O que é |
|---|---|
| `coins` | O saldo; nulo com os guizos desligados |
| `card` | `{ "open", "turned" }`: há carta para virar agora, e quantas já virou; nulo com a Carta **ou** os guizos desligados |
| `games[].coins` e `games[].prize` | Os guizos daquela partida, e o que ela deu ao subir de nível: `{ "coins", "items" }` ou nulo |

`prize` soma as linhas `nivel:` dos níveis que a partida foi a **primeira** a alcançar, na ordem em que o XP entrou. Comparar horas, como este plano dizia, não bastava: com três recibos
que esperavam, a vitória que sobe, a saída que derruba e a que sobe de novo, os prêmios saem depois das três, e apareceriam em duas partidas.

`public.my_wallet()`, pedida só na Jornada, também chama `apply_pending` antes de ler: a tela faz as duas perguntas quase juntas, e o saldo tem de ser o mesmo. Devolve `coins`; `items`, já somados; `log`, os 20 últimos movimentos (`reason`, `level` ou `card`, `won` nos de partida, `coins`, `items`, `at`), sem o código da sala; `card`, com `open`, `turned`,
`next` (a hora em que o dia vira), `row` (os sete prêmios da volta) e `bonus` (`every`, quantas cartas faltam em `in`, e `prize`); `worth` (`win`, `hp`, `loss`); e `nextLevel`, o prêmio do
próximo nível **ainda não pago**, com o número dele: quem caiu do 5 ao 4 já recebeu o do 5, e a tela não pode prometê-lo outra vez.

A volta que se vê em `row` e `bonus` é a da próxima carta; depois de virar a de hoje, a da que acabou de sair. Assim a 7ª e a 28ª ficam à vista até o dia seguinte.

- [x] **Testes que falham, a fila:** sete dias seguidos → 5, 3, 5, 3, 10, 3 e 30; faltar dez dias e voltar → a carta seguinte; a 8ª → 5 outra vez; a 28ª → 30 e a moldura; a 56ª → 30 mais 60; a 84ª → 30 mais 40; a 112ª → 30 mais 60.
- [x] **Testes que falham, uma por dia:** o mesmo pedido duas vezes → a mesma carta e uma linha; `card` + 1 no mesmo dia → nulo; carta virada às 23h59 de Brasília e pedida de novo à 0h → a mesma, sem gastar o dia novo; à 0h,
  `open` volta a ser verdadeiro. A hora do teste entra por linhas escritas com `day` e `at` de outros dias, e não por um relógio de mentira na função.
- [x] **Testes que falham, o resto:** `daily_on` ou `coins_on` desligado → `card` nulo nos dois lados; conta com recibo pendente que chama só `my_wallet` → a partida e o nível já estão lá; conta excluída com a sessão ainda
  aberta → `card` nulo, sem erro; visitante sem sessão → `42501`; o prêmio de nível de uma partida aparece nela, também quando as duas horas são iguais, e não na que subiu de novo; o `log` não traz sala nem conta;
  com tudo desligado, `my_progress` é igual ao de hoje, mais os campos nulos.
- [x] Ver falhar, escrever, ver passar, commit.

### Tarefa 4: a prova com duas conexões e o PR

- [x] `supabase/LEIAME.md`: `wallet_log` e a regra do saldo; os interruptores; mudar um prêmio; corrigir um saldo com `select private.deliver(<conta>, 'autor:<motivo>', 'GIFT', 50)`, nunca editando linha; prêmio de nível já pago não
  se paga de novo se o valor subir. Na spec: §12.3 (extrato e mochila numa tabela só, saldo sempre somado) e o estado da E3.
- [x] No repositório das cópias, numa branch (PR 3 de lá, que só entra junto com a migração): linhas de `wallet_log` em `test/origem.sql`, a tabela e os valores novos na lista de `test/copia.sh`, e em `test/disputa.sh` **duas conexões virando a mesma carta**. Esperado: as
  duas respostas trazem a mesma carta, há uma linha, e o saldo subiu uma vez. Rodar `testes.yml` com a branch da migração. Esperado: verde.
- [x] Advisor, push e PR para a `main` (PR 123). Esperado: `check` e `e2e` verdes.

### Tarefa 5: aplicar no banco de verdade (com o sim do autor)

- [x] A migração inteira num bloco que termina em erro e se desfaz, com contas de mentira e tudo ligado só ali dentro: uma vitória, um nível, uma carta e a permissão de cada papel. Conferir que a tabela não existe depois.
- [x] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: tabela vazia, interruptores em 0, `my_progress` igual ao de antes para a web que está no ar. Verificador de segurança: só "RLS ligada sem regra".
- [x] Outra `copia.yml` e, com ela verde, `ensaio.yml`. Merge dos dois PRs, com o sim do autor.

---

# O protótipo

### Tarefa 6: as telas, para o autor aprovar

Em `docs/superpowers/specs/2026-12-27-guizos-e-carta-direcoes/prototipo.html`, com os componentes do jogo, em 360 × 640, 390 × 844 e PC. Feito em 27/12/2026.

**O autor aprovou os oito itens em 27/12/2026, como estão:** o guizo, o verso da Carta, a Moldura do Almanaque, o ovo, a Carta do dia, a Jornada, o fim da partida e o Início. As telas seguem o
que o `prototipo.html` mostra; mudar o que ele mostra pede outro sim.

- [x] **A Carta do dia:** a fila com os prêmios à vista; pronta para virar; virando; virada, com "Volte amanhã"; a 7ª; a 28ª, com a moldura; já virada em outro aparelho; sem conexão; com movimento reduzido.
- [x] **A Jornada:** saldo, mochila com o ovo e a moldura, mochila vazia, os movimentos, quanto dá o próximo nível, e o ponto no Início.
- [x] **O fim da partida:** XP e guizos juntos; subindo de nível; com prêmio de item; no limite do dia; no treino que sobe de nível. O pior caso precisa caber em 360 × 640 com a Revanche e as saídas à vista.
- [x] **Os desenhos:** o guizo (um só, em três tamanhos), o verso da carta, a Moldura do Almanaque e o ovo fechado. Arte original.
- [x] Virar a carta segue a regra de fotossensibilidade.

---

# PR 2: a web (depois do protótipo)

O protótipo está aprovado. As tarefas rodam na branch `progressao/guizos-telas`, que sai da do banco (`progressao/guizos`), num PR próprio contra ela. A marcação, os textos e o estilo são
os de `montar.mjs` e `novo.css`, na pasta do protótipo: copie, não reinvente. O que segue é o que eles não dizem.

## Regras desta parte

- **Guizos desligados, ou um banco que ainda não os manda** (`progress.coins === null`): toda tela fica como hoje, e `my_wallet` nem é pedida.
- **Só a Carta desligada** (`card === null`): some o painel dela e o ponto; saldo, mochila e movimentos ficam.
- Se há carta para virar, quem diz é o banco. A hora do aparelho só serve para perguntar de novo quando o dia vira (`card.next`), uma vez.
- Nenhum valor na web: a fila, o prêmio extra, o próximo nível e quanto vale cada fim vêm de `my_wallet`. A tela não supõe 7 nem 28.
- Item desconhecido não aparece, em vez de quebrar a tela: a web velha encontra item novo.
- Dado de uma conta nunca aparece em outra. O pedido que saiu com uma e voltou com outra é jogado fora, e nenhuma carta se vira se a conta mudou antes de o pedido sair.
- O JavaScript inicial só cresce o ponto do Início e o guizo pequeno. A Carta, a mochila e os textos delas entram com a Jornada.
- Animação só com `translate`, `scale`, `rotate` e `opacity`; com movimento reduzido, nenhuma. Virar a carta não clareia nem escurece a tela.

## Foco da revisão desta parte

1. **A página aberta desde ontem.** A carta 10 foi virada no celular; o PC ainda a mostra. O banco devolve a 10 de novo, e a 11 está pronta. A tela não comemora a 10: diz que ela já tinha sido virada e mostra a fila de agora. Só comemora se `!wallet.card.open && wallet.card.turned === card.number`: o celular pode ter virado a 10 ontem e a 11 hoje. Tarefa 11.
2. **A resposta perdida.** Virou, e a rede caiu. Tentar de novo manda o mesmo número, e não o seguinte. Tarefa 11.
3. **O pior fim de partida.** Nível novo, patente nova, guizos, ovo, revanche pedida e falha ao guardar, em 360 × 640: a Revanche e as saídas seguem à vista. Tarefas 9 e 13.
4. **O saldo e a mochila discordando.** Os dois leem a mesma carteira e sobem juntos, depois que a carta vira. Tarefa 12.
5. **O teclado e o leitor de tela.** O botão some ao virar: o foco vai ao recado, que é lido. Se falhar, volta ao botão. Tarefa 11.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `src/assets/guizos/*.webp` | `guizo`, `ovo` e `moldura-almanaque`, 384 × 384 |
| `src/model/progress.ts` | Ganha `Prize`, `coins`, `card` e, por partida, `coins` e `prize` |
| `src/model/items.ts` | Os itens que a web conhece, e o prêmio por escrito |
| `src/model/wallet.ts` | A carteira: os tipos, o leitor tolerante e a fila da Carta, pura |
| `src/model/wallet-copy.ts` | Os textos da Carta e da mochila |
| `src/app/wallet.ts` | Pede a carteira e vira a carta, sem rejeitar e sem misturar contas |
| `src/ui/coins/Coin.tsx`, `coins.css` | O guizo pequeno e "+13 guizos" |
| `src/ui/coins/art.ts` | Os endereços das três imagens |
| `src/ui/coins/{useWallet,useCountUp}.ts` | A carteira da tela e o número que sobe |
| `src/ui/coins/{DailyCard,Backpack}.tsx`, `daily-card.css`, `backpack.css` | A Carta do dia e a mochila |

### Tarefa 7: os desenhos no jogo

**Arquivos:** `art/gerador/guizos.ts`, `art/gerador/insignias.ts`, criar `art/gerador/webp.ts`; `src/assets/guizos/`; `art/LEIAME.md`.

- [x] Tirar de `insignias.ts` o trecho que faz o WebP para `webp.ts`: `saveWebp(jobs: { png: string; webp: string }[], side = 384): Promise<void>`, com a mesma qualidade (0,85). As insígnias não mudam: `git status` sem nenhuma diferença nelas depois de rodar `insignias.ts` para uma.
- [x] `guizos.ts` grava também `src/assets/guizos/{guizo,ovo,moldura-almanaque}.webp`; `--rascunho` segue só com o PNG. O `guizo-mini` sai: até 24 px, o guizo é vetor.
- [x] Olhar as três na folha, a 74 px e a 32 px. Nenhuma passa de 60 KB.

### Tarefa 8: a carteira na web

**Arquivos:** `src/model/{progress,items,wallet}.ts`, `src/app/{account,supabase,wallet,progress}.ts`; `test/progress-fixtures.ts`, `test/wallet-fixtures.ts`, `test/ui/account-harness.tsx`, `e2e/helpers.ts`. Testes: `test/model/{progress,items,wallet,wallet-ask}.test.ts`.

**Entrega:**

```ts
// model/progress.ts
export interface Prize { coins: number; items: Record<string, number> }
export function parsePrize(value: unknown): Prize | null;
// Progress ganha. `null`: desligado, ou um banco que ainda não os manda.
coins: number | null;
card: { open: boolean; turned: number } | null;
// XpGame ganha:
coins: number;
prize: Prize | null;

// model/items.ts
export interface Item { id: string; name: string; short: string; note: string; onlyHere: boolean }
export function ownedItems(items: Record<string, number>): { item: Item; amount: number }[]; // só os conhecidos, na ordem da tabela
export const coinsText: (coins: number) => string; // "1 guizo", "1.200 guizos"
export function prizeText(prize: Prize): string; // "30 guizos e a Moldura do Almanaque"

// model/wallet.ts
export interface Move extends Prize { reason: 'GAME' | 'LEVEL' | 'CARD' | 'GIFT'; level: number | null; card: number | null; won: boolean | null; at: string }
export interface DailyCard { open: boolean; turned: number; next: string; row: Prize[]; bonus: { every: number; in: number; prize: Prize } }
export interface Wallet {
  coins: number; items: Record<string, number>; log: Move[]; card: DailyCard | null;
  worth: { win: number; hp: number; loss: number }; nextLevel: Prize & { level: number };
}
export interface Turn { card: (Prize & { number: number }) | null; wallet: Wallet }
export function parseWallet(value: unknown): Wallet | null; // `coins: null` também é null
export function parseTurn(value: unknown): Turn | null;
export type SlotState = 'virada' | 'agora' | 'hoje' | 'fechada';
export interface Deal { slots: { prize: Prize; state: SlotState }[]; wide: boolean; groups: { filled: boolean }[][]; count: number }
export function dealOf(card: DailyCard): Deal;

// AuthPort ganha. As duas respostas vêm por validar.
wallet(): Promise<unknown>;
turnCard(card: number): Promise<unknown>;

// app/wallet.ts: nenhum rejeita; `null` sem resposta, sem carteira ou se a conta mudou.
export function askWallet(controller: AccountController): Promise<Wallet | null>;
export function askTurn(controller: AccountController, card: number): Promise<Turn | null>;
// ProgressStore ganha: a carteira acerta o saldo e o ponto do Início, sem outra pergunta. O `refresh` que saiu antes dela entra com o `coins` e o `card` dela.
// Sem `progress` ainda, só guarda.
noteWallet(wallet: Wallet): void;
```

- [x] Testes de `progress`: a resposta de hoje, sem os campos, dá `coins: null`, `card: null` e, por partida, `coins: 0` e `prize: null`; `card` torta vira `null`; prêmio torto não derruba a linha.
- [x] Testes de `wallet`: a resposta inteira passa; movimento torto ou de motivo desconhecido sai e os bons ficam; `card` sem fila, com `open: false` e nenhuma virada, ou com `every` menor que 1 vira `null` e o resto fica; prêmio com número quebrado ou negativo é recusado, e o movimento de `GIFT` pode ser negativo.
- [x] Testes de `dealOf`: `open` e 9 viradas (2 viradas, a 3ª é a de hoje, 9 contas); fechada e 10 (a 3ª é `agora`); fechada e 28 (a 7ª é `agora`, 28 contas); `open` e 28 (fila nova, 0 contas); `open` e 0; uma fila de 5 cartas não quebra e não alarga a última.
- [x] Testes de `items`: "30 guizos e a Moldura do Almanaque", "1 guizo", só item, item desconhecido calado.
- [x] Testes de `askTurn`: manda o número pedido; a conta que mudou antes de o pedido sair não vira nada; a que mudou no caminho devolve `null`; 10 s sem resposta devolvem `null`.
- [x] Testes de `noteWallet`: nas duas ordens de chegada, o nível é o do `refresh` e o ponto é o da carteira; um `refresh` pedido depois dela vale inteiro; trocar de conta a esquece.
- [x] `supabase.ts`: `my_wallet` e `turn_card({ card })`. As contas de mentira ganham `wallet` e `turn`, desligadas por padrão.

### Tarefa 9: o fim da partida

**Arquivos:** `src/ui/table/{XpResult.tsx,xp-result.css}`, `src/model/{game-xp,progress-copy}.ts`, `src/ui/coins/{Coin.tsx,coins.css,art.ts}`. Testes: `test/ui/{game-xp,training-xp}.test.tsx`, `test/model/game-xp.test.ts`.

- [x] Testes: "+100 XP" e "+13 guizos" juntos; a derrota com "+2 guizos"; subiu de nível: os da partida ao lado do XP e "Pelo nível: +50 guizos e um ovo"; o treino que sobe só mostra os do nível; `prize` nulo não deixa linha vazia; com os guizos ligados, "Limite de hoje com Caio: esta não vale XP nem guizos" e "Partida incompleta não vale XP nem guizos"; desligados, as frases e a marcação de hoje.
- [x] `xpNote(line, outcome, opponent, coins: boolean)`. A nota da Jornada (`gameNote`) não muda.

### Tarefa 10: o Início

**Arquivos:** `src/ui/screens/Home.tsx`, `src/ui/menu/MiniCard.tsx`, `src/ui/coins/coins.css`, `src/model/progress-copy.ts`. Teste: `test/ui/home.test.tsx`.

- [x] Testes: com carta, "A carta de hoje está pronta" e o ponto; sem carta hoje, "Nível, guizos e Carta do dia" sem ponto; Carta desligada, "Nível e guizos"; guizos desligados ou sem resposta, a linha de hoje; o convidado não vê a Jornada.
- [x] `journeyLine(progress: Progress | null): string` em `progress-copy.ts`, usada também pela Jornada.

### Tarefa 11: a Carta do dia

**Arquivos:** `src/ui/coins/{DailyCard.tsx,daily-card.css,useWallet.ts}`, `src/model/wallet-copy.ts`. Teste: `test/ui/daily-card.test.tsx`.

**Entrega:** `useWallet(on: boolean): { status: 'loading' | 'ready' | 'failed'; wallet: Wallet | null; ask(): Promise<void>; turn(card: number): Promise<Turn | null>; keep(wallet: Wallet): void }` e
`<DailyCard card={…} onTurn={…} onTurned={…} />`. `FLIP_MS = 560` mora no componente e vai ao CSS por `--vira`.

- [x] Testes: a fila com nome e estado de cada carta; virar manda `turned + 1`, trava o botão, e só depois de `FLIP_MS` mostra "+5 guizos. Volte amanhã para virar a próxima."; a 7ª diz que a fila recomeça; a 28ª dá a moldura, "que já está na sua mochila"; já virada hoje, sem botão; falha: "Sem conexão agora. A carta continua sua, e nada se perdeu.", e "Tentar de novo" manda o mesmo número; a carta que já tinha sido virada em outro dia; o banco que diz que não era aquela; o foco no recado, e de volta ao botão na falha; movimento reduzido vira na hora; axe limpo.
- [x] A carta que vira é o mesmo elemento antes e depois (o `.cd-dentro` não remonta): trocado, ele nasceria virado, sem girar.
- [x] A espera: o painel já ocupa o lugar dele, com a fila fechada sem prêmios e "Buscando os seus guizos…".
- [x] `useWallet` numera os pedidos: o `ask` que saiu antes da virada não desfaz o `keep`. `noteWallet` corre assim que a resposta chega, e não depois do giro.
- [x] Um toque duplo, ou a carta e o botão juntos, mandam um pedido só.
- [x] Quando `card.next` chega, pergunta de novo, uma vez por valor de `next`: com o relógio do aparelho adiantado, perguntar sempre viraria laço.

### Tarefa 12: a Jornada

**Arquivos:** `src/ui/screens/Journey.tsx`, `src/ui/coins/{Backpack.tsx,backpack.css,useCountUp.ts}`, `src/ui/level/journey.css`. Teste: `test/ui/journey.test.tsx`.

- [x] Testes: a ordem dos painéis (Carta do dia, Seu nível, Mochila, Patentes, Últimas partidas, Quanto vale); o saldo no alto e na mochila, iguais, também depois de virar; o ovo e a moldura; mochila sem prêmios; os movimentos com nome, hora e valor; o próximo nível com o prêmio e o ovo; guizos por partida e por fim; carteira sem resposta: o nível aparece, e a Carta diz "Não deu para buscar os seus guizos agora"; desligados, a tela de hoje e nenhum pedido; trocar de conta não mostra o saldo da outra.
- [x] Movimento de guizos zero (só item) não entra em "De onde vieram os guizos". `GIFT` é "Presente"; negativo, "Acerto". Partida que não diz se foi vitória é "Partida".
- [x] "Mais 1 guizo a cada 100 de vida": o número vem de `worth.hp`, e com 0 a frase some.

### Tarefa 13: privacidade, limites e E2E

**Arquivos:** `src/ui/screens/Privacy.tsx`, `scripts/smoke.ts`, `packages/web/CLAUDE.md`, `e2e/nivel.spec.ts`, criar `e2e/guizos.spec.ts`.

- [x] A `/privacidade`, com os três trechos abaixo.
- [x] Smoke: marca da Carta (`cd-fila`) fora do JavaScript inicial, que segue ≤ 205 KB.
- [x] E2E `guizos.spec.ts`: o ponto no Início; a Jornada em 360 × 640, 390 × 844 e 1366 × 768, sem rolagem de lado e limpa no axe, nos dois temas; virar a carta, ver o saldo subir, voltar ao Início sem o ponto e recarregar sem virar outra.
- [x] E2E `nivel.spec.ts`: o fim da partida online passa a subir de patente com guizos e ovo, e as saídas seguem à vista em 360 × 640.

### O que a execução mudou

O autor aprovou em 27/12/2026 tudo o que saiu diferente do protótipo: a falta dos guizos sem a carteira, a espera e os textos novos.

- **A carta de hoje não é um botão.** Ela vira ao toque, mas o caminho do teclado e do leitor de tela é só o botão "Virar a carta": dois botões com o mesmo efeito confundiam quem ouve a tela, e a troca de elemento tirava o giro.
- **A espera guarda a altura exata do painel da Carta**, por virar ou já virada. Sem isso, o nível descia 101 px quando a carteira chegava. A mochila, mais abaixo, só entra com ela.
- **Sem a carteira, "Quanto vale" e o próximo nível ficam sem os guizos.** O protótipo os mostrava, mas os valores são do banco e vêm nela.
- **O contrato foi provado com o banco de verdade.** As migrações, num Postgres descartável, responderam da carta 1 à 29, e a web leu tudo sem perder nem mudar nada: guizos desligados, só a Carta desligada, prêmios de nível, a 28ª e um acerto negativo.
- **O que não estava no protótipo:**
  - a espera, com a fila em branco e "Buscando os seus guizos…";
  - "A fila já tinha andado. A carta de hoje é esta.", para a carta que outro aparelho virou;
  - com só a Carta desligada, a linha "Nível e guizos"; e, se a carteira não vier, o aviso com o título "Mochila";
  - no extrato, "Presente", "Acerto" e "Partida"; na mochila, "Ovo surpresa × 2" para mais de um.

### Tarefa 14: conferir e enviar

- [x] De verdade, ao lado do protótipo: a Jornada em 390 e 1366 (verde) e em 360 (rosa), o fim da partida em 360 e 390, o Início em 390 e a carta virando. Os outros cruzamentos de tamanho e tema, só pelo E2E (rolagem lateral e axe).
- [x] Advisor, push e PR contra `progressao/guizos`, sem mesclar: PR 125, com `check` e `e2e` verdes em 27/12/2026.

### A `/privacidade`

Muda no PR 2, antes de ligar. Os trechos novos:

- **O que guardamos**, depois do parágrafo do treino: "Também os seus guizos e prêmios: quanto entrou, por quê e quando, e cada Carta do dia que você virou."
- **Para quê**: "O registro das partidas serve para o seu XP, o seu nível e os seus guizos, e vai servir para as conquistas."
- **Quem vê**, no fim: "Os seus guizos e prêmios, só você e quem administra o jogo veem."

---

# A virada (só com o autor)

1. Medição do Anexo B anotada, e o banco com a migração.
2. Merge do PR 2 e `pnpm deploy:server`, na pasta principal.
3. Com a `/privacidade` nova no ar: `coins_on` e `daily_on` iguais a 1, com cópia antes e depois.
4. Com a conta do autor, que já autorizou os testes: abrir a Jornada (os guizos dos níveis já alcançados entram uma vez), virar a carta, recarregar e tentar de novo, e vencer um treino, que não paga guizos.
5. Uma partida online até o fim, com o autor: os guizos na tela, no extrato e no saldo.
6. Em `wallet_log`, só com totais: nenhuma conta com duas cartas no mesmo dia, e o saldo de `my_wallet` igual à soma das linhas.
