# E4 da progressão: conquistas

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans. Os passos usam `- [ ]`.

**Objetivo:** quem está na conta ganha medalhas, guizos e títulos pelo que faz nas partidas, vê quanto falta para cada uma e é avisado no fim da partida.

**Arquitetura:** o banco faz tudo, em cima do que já grava. Uma consulta conta os feitos nos recibos, no extrato de XP e nas Cartas do dia; o catálogo diz as metas; quem alcança uma
recebe pela mesma `deliver` da E3. Conquista ganha é a linha paga no `wallet_log`, e nunca o resultado da conta. O servidor do jogo não muda.

**Peças:** Supabase (Postgres 17, PostgREST), PGlite nos testes, React, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§6, §3.2, §3.6, §12.2 a §12.7, §15.4 e a E4 no §15.3).

## O mapa

| Parte | O que põe no ar | Onde |
|---|---|---|
| **PR 1. Banco** | O catálogo, a contagem, a entrega e o que a web lê. Tudo desligado | Este plano, Tarefas 1 a 5 |
| **Protótipo** | As telas, os nomes, as frases e as medalhas. **Aprovado em 27/12/2026** | Este plano, Tarefa 6 |
| **PR 2. Web** | As telas e a `/privacidade`. Depois do deploy, liga | **Falta escrever as tarefas**: o protótipo já está aprovado |

**Antes de começar a programar:** a E3 na `main` e no banco. A migração desta etapa refaz seis funções dela. O protótipo não espera por isso.

**Entram 31 das 36 conquistas, com 1.725 dos 2.140 guizos.** As outras cinco chegam com o que contam: Nasceu!, Barriga cheia e Criado com carinho na E8, Colecionador na E5 e Conjunto completo na E10.

## O que o autor decide

O autor aprovou as dez em 27/12/2026, como recomendadas. Na aprovação do protótipo, no mesmo dia, a 8 mudou: "e mais 3" abre a lista por cima do painel (Tarefa 6). Aplicar no banco, mesclar, publicar e ligar pedem um sim próprio, um a um.

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | Última gargalhada: vencer pelo Juízo Final com 10% da vida ou menos | Subir para **25%** | Com 10%, sai 1 vez em 1.850 partidas: uns três anos e meio para quem joga 10 por semana. Com 25%, 1 em 340, uns oito meses. Segue a mais rara de todas |
| 2 | Troco a mais: 1 · 20 · 80 compras extras | Mudar para **1 · 40 · 160** | Não tinha sido medida. Com 80, o ouro sai em 53 partidas, e o das outras quatro jogadas, em 96 a 137. Com 160, em 107 |
| 3 | As metas das outras 29 | Ficam como no §6 | Simulei as jogadas, as proezas e as secretas (tabela no fim). Duas saíram diferentes da estimativa: o Espelho leva 32 partidas, e não 20, e o Juízo Final, 31, e não 45. As outras metas não foram simuladas. O ouro do Embalo destoa, como o §6 já dizia: 8 vitórias seguidas pedem umas 510 partidas, e 6 pediriam 126. Mantenho 8, porque é a única de sorte e constância, mas é o caso a rever se você quiser |
| 4 | O que conta em cinco jogadas | Terra arrasada vale também com a Devastação que você devolveu. De volta à mesa soma numéricas e especiais. Espelho pede dano devolvido maior que zero. O Slot da Sorte conta o giro que deu carta. Troco a mais conta a compra ganha, mesmo que ela se perca | A frase do §6 aceita mais de uma leitura, e o registro guarda as duas. Do giro sem carta, que é raro, não há registro |
| 5 | O que já foi feito antes de ligar | Paga tudo de uma vez, desde 25/12/2026, quando o registro começou. Aparece na Jornada, sem aviso no fim da partida seguinte | O §6 já diz que contam desde a E1. Dez avisos juntos numa partida que não os deu confundem |
| 6 | O placar | Conta **medalhas**: "12 de 51". Bronze, prata e ouro valem uma cada. A que se ganha uma vez só tem a cor do prêmio: até 20 guizos, bronze; de 25 a 40, prata; 60 ou mais, ouro | "7 de 31" não anda quando se passa do bronze à prata. As de três medalhas já seguem essas faixas. A cor fica no catálogo: mudar um prêmio depois não muda a cor |
| 7 | Onde ficam | Tela própria, `/conquistas`, aberta por um painel na Jornada com o placar e as três últimas | São 31 com barra: na Jornada, empurrariam o resto para longe |
| 8 | O aviso no fim da partida | Uma linha: o nome e os guizos dela. Se vierem várias, a de maior prêmio e "e mais 3", que leva à tela. Também no treino e na Carta do dia | O painel tem de caber em 360 × 640 com a Revanche à vista, e uma primeira partida pode dar oito |
| 9 | O convidado | Não vê conquistas. Continua vendo só o XP que teria ganho | O mesmo que você decidiu para os guizos |
| 10 | O texto da `/privacidade` | O da seção "A `/privacidade`" | O texto é do autor |

**Já decidido, não se reabre [A]:** a lista das 36, a faixa de 5 a 100 guizos, o treino só vale para as três dele, e partida que não valeu XP não conta. Por essa última, vencer o robô difícil com o limite
do dia já gasto não dá o "Domador de robôs": a tela diz isso.

**No protótipo, e não agora:** os nomes, as frases, a condição escrita na tela, os títulos e o desenho das medalhas. O §6 os traz; ali o autor os vê no lugar.

**Não entra:** usar título (E5), conquistas à vista dos amigos (E6), as cinco de cima, aviso fora do jogo.

**Aceito:** o extrato da Jornada mostra 20 movimentos. No dia de ligar, as conquistas antigas podem ocupar quase todos, uma vez só.

**Efeito para saber:** pela conta com robôs, quem joga 100 partidas ganha uns 850 guizos em conquistas e uns 700 nas próprias partidas. O §4.3 já avisa que elas adiantam o começo, mas a vitrine da E5
soma 540: ela precisa olhar para esse número. Quando você pedir a limpeza do banco, as conquistas saem junto, porque saem os recibos.

## Regras que valem em toda tarefa

- Só o projeto `ixzazahwpjkhyhbemieo`. Repositório público: nenhuma chave, e-mail, token ou identificador de conta em arquivo, log, erro ou commit.
- **Conquista ganha não volta atrás.** A conta pode cair depois: o adversário exclui a conta, chega um recibo atrasado, uma meta sobe. A linha paga fica, e a tela lê a linha.
- Metas, prêmios e porcentagens moram em `private.game_values`. Nome, frase e figura moram na web.
- Uma partida conta se o motivo é `WIN` ou `LOSS` e entrou algum XP. No Embalo, quebra a derrota que conta e a saída (`LEFT` e `LEFT_FREE`); a que não valeu XP nem soma nem quebra.
- Falha nas conquistas nunca derruba o recibo, o XP, os guizos da partida nem a Carta: bloco de exceção próprio, e a próxima pergunta tenta de novo.
- `record_receipt` e `record_training` mantêm a assinatura e a resposta. Em `my_progress`, `my_wallet` e `turn_card`, só campos novos.
- Não há tabela nova. O §12.3 [P] previa guardar o progresso; contar na hora leva 19 ms com 2.000 partidas e nunca discorda dos recibos.
- Função de `private` com `security definer` e `set search_path = ''`; a de `public` é uma casca `security invoker`. Toda função nova leva `revoke all`, e só depois os `grant`.
- Cada teste é visto falhar antes. Localmente, só os relacionados; o resto é do pre-push e da CI. Advisor antes de cada push de PR.

## Foco da revisão

1. **O adversário que exclui a conta.** A Roda grande cai de 10 para 9 pessoas. A medalha e os guizos ficam, e voltar a 10 não paga outra vez. Tarefa 2.
2. **A derrota que chega dias depois.** Ela parte ao meio um Embalo já pago. Nada sai. Tarefa 2.
3. **Ligar com gente que já jogou.** O que veio antes entra sem partida causadora: a primeira partida depois só mostra o que ela deu. Tarefa 2.
4. **O feito que falta no recibo.** Um campo ausente em `feats` vale zero, e não anula a soma inteira. Tarefa 1.
5. **Três recibos na mesma entrega.** O segundo dá a conquista: o aviso é dele, e não do último. Tarefa 2.

## Arquivos do PR 1

| Arquivo | O que faz |
|---|---|
| `supabase/migrations/<n>_conquistas.sql` | O catálogo, a contagem, a entrega e a leitura |
| `packages/server/test/bank/achievements.test.ts` (novo) | Cada condição, a entrega e o que a web lê |
| `packages/server/test/bank/bank.ts` | `achievements(account)`: o que foi pago, por `id` e grau |
| `supabase/LEIAME.md` | Mudar uma meta, ligar e desligar |

---

# PR 1: o banco (branch `progressao/conquistas`)

### Tarefa 1: o catálogo e a contagem

**Arquivos:** a migração, `achievements.test.ts`, `bank.ts`.

| Chave em `game_values` | Valor inicial |
|---|---|
| `achievements_on` | `0`: o interruptor. Só paga com `xp_on` e `coins_on` ligados também |
| `achievement_rules` | `{"por-um-fio": 10, "virada-de-mesa": 50, "ultima-gargalhada": 25}`: porcentagens da vida inicial |
| `achievements` | Uma lista, na ordem da tela: `{ "id", "secret"?, "steps": [{ "goal", "medal", "coins", "items"? }] }`, com a tabela de baixo. `medal` é `bronze`, `prata` ou `ouro`, pela decisão 6 |

| `id` | O que conta, só em partida que conta | Metas | Guizos |
|---|---|---|---|
| `estreia` | partidas | 1 | 10 |
| `primeiro-riso` | vitórias | 1 | 15 |
| `roupa-nova` | `look.deck` presente e diferente de `cordel` (o Cordel só anda com o Bufão) | 1 | 5 |
| `me-da-outra` | `game_no > 1`: depois da primeira partida, ninguém troca de lugar na sala | 1 | 5 |
| `achei-alguem` | `origin = 'QUEUE'` | 1 | 10 |
| `aquecimento`, `treino-puxado`, `domador-de-robos` | linhas `TRAINING` com `full_xp` igual ao do nível `facil`, `medio`, `dificil` em `value_of('xp_training', ended_at)` | 1 | 5, 10, 20 |
| `fregues-da-feira` | partidas | 10 · 50 · 200 | 15 · 40 · 100 |
| `riso-solto` | vitórias | 5 · 25 · 100 | 15 · 40 · 100 e `titulo-cem-risos` |
| `embalo` | a maior sequência de vitórias, pela hora em que a partida acabou | 3 · 5 · 8 | 20 · 40 · 75 |
| `roda-grande` | adversários com conta, diferentes | 3 · 10 · 30 | 15 · 40 · 100 e `titulo-dono-da-roda` |
| `tres-tamanhos` | vidas iniciais diferentes entre as vitórias, só 300, 500 e 800 | 3 | 25 |
| `quatro-na-mesa` | soma de `quads` | 1 · 25 · 100 | 5 · 25 · 60 |
| `mao-leve` | soma de `steals` | 10 · 100 · 500 | 5 · 25 · 60 |
| `armadilheiro` | soma de `traps` | 5 · 50 · 200 | 5 · 25 · 60 |
| `de-volta-a-mesa` | soma de `resurrections` e `specialResurrections` | 1 · 20 · 80 | 5 · 25 · 60 |
| `troco-a-mais` | soma de `extraDrawsEarned` | 1 · 40 · 160 | 5 · 25 · 60 |
| `terra-arrasada` | `devastations` ou `reflectedDevastations` | 1 | 20 |
| `muralha` | `absoluteDefenses` | 1 | 20 |
| `com-tudo` | `absoluteAttacks` | 1 | 20 |
| `espelho-espelho-meu` | `reflectedDamage` | 1 | 30 |
| `roubo-do-seculo` | `buffSteals` | 1 | 30 |
| `quinta-igual` | `luckSlots` | 1 | 20 |
| `guardiao-do-mausoleu` | `mausoleums` | 1 | 30 |
| `por-um-fio` | vitória com `hp_left` até 10% de `hp` | 1 | 30 |
| `virada-de-mesa` | vitória com `largestDeficit` de 50% de `hp` ou mais | 1 | 40 |
| `juizo-final` | vitória com `final_blow = 'EXODIA'` | 1 | 75 e `titulo-arauto-do-juizo` |
| `ultima-gargalhada`, secreta | a de cima, com `hp_left` até 25% de `hp` | 1 | 100 e `titulo-quem-ri-por-ultimo` |
| `dois-raios`, secreta | `luckSlots` de 2 ou mais na mesma partida | 1 | 40 |
| `da-casa` | linhas `CARD` do `wallet_log` | 7 · 30 · 100 | 10 · 30 · 75 |

As de meta 1 contam quantas partidas a cumprem, e não o feito somado.

**Entrega:**

```sql
-- Quanto a conta já fez de cada uma. `best` decide a medalha; `current` é o que a barra mostra. Só diferem no Embalo: a maior sequência e a de agora.
private.achievement_counts(player uuid) returns table (id text, best integer, current integer)
```

Uma consulta só: `xp_log` com o recibo ao lado (`left join`, porque o treino não tem) e `jsonb_to_record` nos feitos, cada um com `coalesce(…, 0)`. A sonda que a mediu está em
`.superpowers/sdd/2026-12-27-progressao-e4-conquistas/sonda.mjs`.

- [ ] **Testes que falham, uma por conquista:** o recibo que a dá; o do limite que não dá; e o primeiro outra vez com XP 0, que não conta: `pair_wins` em 0 contra conta e
  `guest_cap` em 0 contra convidado, para nenhuma partida anterior já ter somado. Limites, com 500 de vida: Por um fio com 50 dá
  e com 51 não; Virada com 250 dá e com 249 não; Última gargalhada com 125 dá e com 126 não, e por ataque comum com 10 não.
- [ ] **Testes que falham, o Embalo:** três vitórias → 3; vitória, derrota, duas vitórias → `best` 2; vitória, vitória sem XP, vitória → 2; vitória, saída do oponente, vitória → 2; vitória, saída minha, vitória → 1, com a
  punição ligada e desligada; quatro vitórias e uma derrota → `best` 4 e `current` 0; treino no meio não quebra.
- [ ] **Testes que falham, o resto:** `feats` vazio → tudo zero, sem erro; dois adversários, um deles duas vezes → 2; convidado não entra na Roda grande e entra nas outras; vitórias só com 500 → 1 de 3; `xp_training` mudado
  no meio → a vitória antiga segue no nível dela; todo `id` do catálogo tem contagem, e toda contagem está no catálogo.
- [ ] Rodar `test/bank/achievements.test.ts` e ver falhar; escrever; ver passar. Commit.

### Tarefa 2: a entrega

**Usa:** `achievement_counts` e, da E3, `deliver`, `apply_pending`, `record_training` e `turn_card`. **Entrega:**

```sql
-- wallet_log: `reason` aceita também 'ACHIEVEMENT', e há uma coluna nova.
-- O que deu a conquista: `partida:<source>:<game_no>` (também no treino) ou `carta:<n>`. Nula: já estava cumprida antes de ligar.
cause text

private.deliver(player uuid, source text, reason text, coins integer, items jsonb default '{}', cause text default null) returns boolean
private.apply_achievements(player uuid, cause text default null) returns void
```

- **Armadilha:** `create or replace` com um parâmetro a mais cria uma segunda `deliver`, e a chamada antiga fica ambígua. Apague a de cinco parâmetros antes, e refaça o `revoke`.
- Fontes: `conquista:<id>:<grau>` para os guizos e `conquista:<id>:<grau>:<item>` para o título, como nos níveis: um título novo chega a quem já tem a medalha.
- A linha é a prova da conquista, e `deliver` não escreve linha vazia: grau com `coins` de zero ou menos é catálogo estragado, e dá erro.
- `apply_achievements` paga todo grau cuja meta coube em `best`. Um bloco de exceção só; no aviso, só o código do erro.
- **Quando se avalia:** em `apply_pending`, uma vez antes do laço, sem causa, e uma depois de cada recibo aplicado, com a dele. Em `record_training`, o mesmo em volta de `write_xp`. Em `turn_card`, antes de entregar a carta, sem causa, e
  depois, com `carta:<n>`: quem estava com a Jornada aberta na hora de ligar veria as antigas como se fossem da carta. Os prêmios de nível seguem no fim, como hoje.

- [ ] **Testes que falham, pagar uma vez:** alcançar → uma linha com os guizos do grau; a partida seguinte → nenhuma a mais; saltar de 0 a 5 no Embalo → bronze e prata; o ouro do Riso solto → 100 guizos e o título, em duas linhas.
- [ ] **Testes que falham, não volta atrás:** excluir um adversário da Roda grande; receber uma derrota de dois dias atrás no meio do Embalo; subir a meta → nada sai, e alcançar de novo não paga. Baixar a meta → paga na próxima pergunta.
- [ ] **Testes que falham, a causa:** três recibos pendentes, em que o segundo dá a conquista → a causa é a dele; ligar com partidas antigas → causa nula, e ligar depois paga o mesmo que ligar desde o começo; a 7ª carta → `carta:7`; ligar e virar a
  carta sem outra pergunta antes → as antigas com causa nula, e a resposta só com o que a carta deu; o treino → a partida dele; o mesmo recibo duas vezes → uma linha.
- [ ] **Testes que falham, desligar e errar:** `achievements_on` ou `coins_on` em 0 → nada; catálogo estragado → o XP, os guizos, o nível e a carta entram, há um aviso sem conta, e tudo é pago quando ele volta.
- [ ] Ver falhar, escrever, ver passar com `xp`, `wallet`, `card` e `progress.test.ts`, que não mudam. Commit.

### Tarefa 3: o que a web lê

**Entrega:**

| Função | O que traz |
|---|---|
| `public.my_achievements()` (nova) | Antes, chama `apply_pending`, como `my_wallet`. `null` com elas desligadas. Senão, a lista na ordem do catálogo: `id`, `secret`, `have` (o `current`, sem passar da maior meta) e `steps`, cada um com `goal`, `medal`, `coins`, `items` e `at`, a hora em que foi ganho ou nulo. No grau já ganho, `coins` e `items` são os da linha paga, e não os do catálogo de hoje. Da secreta ainda não ganha vem só `{ "secret": true }` |
| `my_progress`, em cada partida | `achievements`: `id`, `step` e `coins` das que ela deu; vazia se nenhuma |
| `turn_card` | `achievements`, do mesmo jeito, das que a carta deu; a resposta repetida as traz de novo |
| `my_wallet`, no `log` | `achievement` com `id` e `step` nas linhas de motivo `ACHIEVEMENT`; nunca a causa, que tem a sala |

A web da E3 pula motivo e item que não conhece (`parseWallet`, `ownedItems`): o banco pode ir ao ar antes. O saldo já sobe com as conquistas, então elas só se ligam depois do deploy da web.

- [ ] **Testes que falham:** `my_achievements` de conta nova → 31 linhas, duas só com `secret`; a secreta ganha → inteira; medalha paga cuja conta caiu → `at` continua; grau ganho com `have` menor que a meta não some; a primeira partida → a lista
  dela em `my_progress`, e não na seguinte; `turn_card` repetida → a mesma lista; o `log` sem sala nem conta; com tudo desligado, `my_progress` igual ao da E3, mais a lista vazia.
- [ ] **Testes que falham, acesso:** visitante sem sessão → `42501`; conta excluída com a sessão ainda aberta → resposta nula, sem erro; `authenticated` não chama nenhuma função de `private` além da casca; excluir a conta apaga tudo.
- [ ] Ver falhar, escrever, ver passar, commit.

### Tarefa 4: os documentos, a prova e o PR

- [ ] `supabase/LEIAME.md`: ligar e desligar; mudar uma meta (subir não tira, baixar paga na próxima pergunta); `id` e ordem dos graus nunca mudam, porque são a chave do que já foi pago, e nenhum prêmio pode ser zero; os três valores de `xp_training` têm de ser diferentes entre si, porque é por eles que se sabe que robô foi vencido.
- [ ] Spec: §6 com o que o autor aprovou: Troco a mais 1 · 40 · 160; Última gargalhada com 25%; A quinta igual, "Ganhar uma carta no Slot da Sorte"; Dois raios, "Ganhar duas cartas no Slot da Sorte na mesma partida"; "bot" no
  lugar de "robô" nas condições do treino (o nome Domador de robôs fica); no §15.4, as 31 figuras são novas; §12.3 sem a tabela de progresso; o estado da E4.
- [ ] `supabase/consultas/numeros-do-jogo.sql`: quantas contas têm cada medalha, só totais.
- [ ] Repositório das cópias, numa branch: uma linha `ACHIEVEMENT` com causa em `test/origem.sql` e os valores novos em `test/copia.sh`; em `test/disputa.sh`, duas entregas ao mesmo tempo da mesma conquista. Esperado: uma linha paga. Rodar
  `testes.yml` com a branch da migração. Esperado: verde.
- [ ] Advisor, push e PR para a `main`. Esperado: `check` e `e2e` verdes.

### Tarefa 5: aplicar no banco de verdade (com o sim do autor)

- [ ] A migração inteira num bloco que termina em erro e se desfaz, com contas de mentira e tudo ligado só ali dentro: uma vitória que dá três conquistas, uma carta e a permissão de cada papel. Conferir depois que `cause` não existe.
- [ ] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: `achievements_on` em 0, nenhuma linha `ACHIEVEMENT`, saldos iguais aos de antes. Verificador de segurança: só "RLS ligada sem regra".
- [ ] Outra `copia.yml` e, com ela verde, `ensaio.yml`. Merge dos dois PRs, com o sim do autor.

---

# O protótipo

### Tarefa 6: as telas, para o autor aprovar

Em `docs/superpowers/specs/2026-12-27-conquistas-direcoes/prototipo.html`, com os componentes do jogo, em 360 × 640, 390 × 844 e PC. Pode andar junto com o PR 1.

- [x] **A tela `/conquistas`:** o placar, os grupos do §6, cada uma com figura, nome, frase, condição, barra e prêmio; bloqueada em cinza; com uma, duas e três medalhas; secreta com "???" e depois de ganha; conta nova, tudo por
  ganhar; tudo ganho; carregando e sem conexão.
- [x] **O painel da Jornada:** com três, com uma e com nenhuma.
- [x] **O fim da partida:** uma, várias, junto com nível novo e item, no treino e no treino com o limite gasto. O pior caso precisa caber em 360 × 640 com a Revanche e as saídas à vista.
- [x] **A Carta do dia** que completa a 7ª, e a mochila com um título: "Título “Cem Risos”. Por enquanto, guardado."
- [x] **As medalhas:** três fundos (bronze, prata e ouro) e 31 figuras. Treze já existem no jogo: as das cinco jogadas e as de oito proezas; as outras 18 se desenham. Arte original, sem copiar nem traçar.
- [x] **Os textos:** nomes, frases e condições das 31, e os quatro títulos.

**Aprovado pelo autor em 27/12/2026, os 15 itens, sem ajuste:** os textos dos sete grupos com os quatro títulos, as medalhas, a tela, o painel da Jornada, a mochila e a 7ª Carta do dia, o aviso no fim da partida, e as mudanças em
relação ao plano. O texto que vale é o de `conquistas.mjs`, ao lado do protótipo; as telas seguem o `prototipo.html`. Conferido em 360 × 640, 390 × 664, 390 × 844, 1366 × 650 e 1366 × 768.

O que o protótipo mudou ou acrescentou:

- **"e mais 3"** abre a lista "4 medalhas nesta partida" por cima do painel, em vez de levar a `/conquistas` (decisão 8): a saída pelo link tiraria a pessoa da sala e da Revanche. Com oito, só a lista rola.
- **A história da partida** dá lugar à medalha onde os dois não cabem: primeiro "A virada", depois o resto dela.
- **No PC com menos de 700 px de altura**, "A virada" some também sem medalha. E, no PC, o painel do fim com XP pode ir até 96% da altura, e não mais 85%, como já é no celular. As duas mudam uma tela que já existe.
- **As 31 figuras são novas.** O plano previa aproveitar 13 do jogo.
- **Dois raios** diz "Ganhar duas cartas no Slot da Sorte na mesma partida", e **A quinta igual**, "Ganhar uma carta no Slot da Sorte": é o que o registro guarda (decisão 4). O §6 falava em girar.
- **O placar** diz quantas medalhas há de cada cor, sem "de quantas": o total por cor revelaria a cor das secretas.

---

# PR 2: a web (depois do protótipo)

O protótipo está aprovado: o próximo passo daqui é escrever estas tarefas, para o autor ver, como na E3 (Tarefas 7 a 14 do plano dela). O que já se sabe:

- Nome, frase, condição e figura moram num módulo que só `/conquistas` e o fim da partida importam, por `import()`. O JavaScript inicial tem teto de 205 KB.
- Um teste lê o catálogo da migração e exige que a web conheça os 31. Conquista que ela não conhece não aparece nem entra no placar: a web velha encontra catálogo novo.
- Desligadas (`my_achievements` nulo), a Jornada fica como na E3, e `/conquistas` leva a ela.
- Os quatro títulos entram em `model/items.ts` com uma figura só; sem isso, não apareceriam na mochila.
- O aviso entra na região viva do fim da partida (`XpResult`), e é lido junto do XP.

O que o protótipo ensinou, e as tarefas precisam levar:

- **Imagens:** 39 WebP de 240 × 240, qualidade 0,85, 229 KB no total: 31 figuras, a interrogação, a fita, três fundos e três fundos lisos. O gerador (`art/gerador/conquistas.ts`) só grava PNG: falta gravar o WebP, como faz o
  `insignias.ts` com `webp.ts`. A fita do título é recortada com ampliação de 1,4. A medalha é o fundo e a figura, um sobre o outro; os fundos lisos só entram onde ela aparece miúda (o placar e as metas).
- **CSS:** as regras `cq-` de `novo.css` são o ponto de partida, com as da altura: "A virada" some abaixo de 760 px de altura com medalha (900, com nível novo) e o resto da história, abaixo de 700 px com nível novo ou no PC. No PC abaixo de
  700 px, "A virada" some sempre. Com XP, o painel do fim vai até 96dvh em qualquer tela (no PC, hoje, 85).
- **A lista por cima do painel** usa o `Modal`, que traz `max-h-[85dvh]` e rolagem próprias: aqui a altura é 90dvh, e só a lista rola, com o título ("8 medalhas nesta partida") e o Voltar parados.
- **O toque:** o aviso inteiro abre a lista, não só as palavras "e mais 3", que têm 24 px de altura.
- **Textos que a E3 já tem e mudam:** o limite com a mesma pessoa e o do treino passam a dizer que a partida também não vale conquista; o subtítulo da Jornada vira "Nível, conquistas e Carta do dia".
- **Leitor de tela:** a cor da medalha e "ganha" ou "por ganhar" vão em `sr-only`: à vista, só a figura diz.
- **Secreta por ganhar:** nenhum nome, frase, condição, cor nem prêmio chega à tela; o placar também não pode deduzir a cor dela.

## A `/privacidade`

O registro das partidas já está descrito. Mudam três frases:

- **O que guardamos:** "Também os seus guizos, prêmios e conquistas: quanto entrou, por quê e quando, e cada Carta do dia que você virou."
- **Para quê:** "O registro das partidas serve para o seu XP, o seu nível, os seus guizos e as suas conquistas."
- **Quem vê:** "Os seus guizos, prêmios e conquistas, só você e quem administra o jogo veem."

## A virada (com o sim do autor)

- [ ] Com a web no ar: `copia.yml`, ligar `achievements_on`, abrir a Jornada com a conta do autor e conferir as medalhas do que ele já fez, contra a conta feita à parte nos recibos.
- [ ] Uma partida até o fim e uma vitória no treino: o aviso, o saldo e o extrato batem. Outra `copia.yml`.
- [ ] Algo errado: `achievements_on` em 0. O que foi pago fica no saldo.

## As metas, medidas

Robô médio contra robô médio, 500 de vida, 24 mil partidas vistas de um dos lados, em 27/12/2026, com o contador do servidor (`countFeats`). Quantas partidas uma pessoa leva, em média:

| Jogada | Bronze · prata · ouro | Proeza ou secreta | 1 vez em |
|---|---|---|---|
| Quatro na mesa | 1 · 28 · 111 | Muralha | 8 |
| Mão leve | 3 · 27 · 137 | Terra arrasada | 9 |
| Armadilheiro | 2 · 24 · 96 | A quinta igual | 11 |
| De volta à mesa | 1 · 24 · 96 | Guardião do Mausoléu | 11 |
| Troco a mais, com 1 · 20 · 80 | 1 · 13 · 53 | Com tudo | 12 |
| Troco a mais, com 1 · 40 · 160 | 1 · 27 · 107 | Virada de mesa | 14 |
| | | Roubo do século | 15 |
| | | Juízo Final | 31 |
| | | Espelho, espelho meu | 32 |
| | | Por um fio | 65 |
| | | Dois raios | 70 |
| | | Última gargalhada, com 25% | 340 |
| | | Última gargalhada, com 10% | 1.850 (13 vezes em 24 mil: ordem de grandeza) |

Na sala de 300, tudo é mais raro (o Juízo Final, 1 em 98); na de 800, mais comum (1 em 13). Gente não joga como robô: quem está perdendo procura o Juízo Final de propósito. Os recibos de verdade corrigem as metas
depois, pelo catálogo, sem deploy.
