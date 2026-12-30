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
| **PR 2. Web** | As telas e a `/privacidade`. Depois do deploy, liga | Este plano, Tarefas 7 a 14. Os textos estão todos aprovados |

**Antes de começar a programar:** a E3 na `main` e no banco. A migração desta etapa refaz seis funções dela. O protótipo não espera por isso.
Em 28/12/2026 as duas coisas estão feitas (migração `20261228161607_guizos_e_carta`), e a `main` já está nesta branch.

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
- Não há tabela nova. O §12.3 [P] previa guardar o progresso; contar na hora leva 6 ms com 200 partidas e 22 ms com 2.000 (39 com mais 500 treinos), e nunca discorda dos recibos.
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

**Arquivos:** a migração, com número provisório até aplicar, e `achievements.test.ts`. O `bank.ts` só muda na Tarefa 2: aqui nada é pago.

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

Uma consulta só: `xp_log` com o recibo ao lado e `jsonb_to_record` nos feitos, cada um com `coalesce(…, 0)`. O treino, que não tem recibo, é contado à parte. Faltar uma
porcentagem em `achievement_rules` é erro (`achievement_rule`), como os outros números do jogo. A sonda que a mediu está em
`.superpowers/sdd/2026-12-27-progressao-e4-conquistas/sonda.mjs`.

- [x] **Testes que falham, uma por conquista:** o recibo que a dá; o do limite que não dá; e o primeiro outra vez com XP 0, que não conta: `pair_wins` em 0 contra conta e
  `guest_cap` em 0 contra convidado, para nenhuma partida anterior já ter somado. Limites, com 500 de vida: Por um fio com 50 dá
  e com 51 não; Virada com 250 dá e com 249 não; Última gargalhada com 125 dá e com 126 não, e por ataque comum com 10 não.
- [x] **Testes que falham, o Embalo:** três vitórias → 3; vitória, derrota, duas vitórias → `best` 2; vitória, vitória sem XP, vitória → 2; vitória, saída do oponente, vitória → 2; vitória, saída minha, vitória → 1, com a
  punição ligada e desligada; quatro vitórias e uma derrota → `best` 4 e `current` 0; treino no meio não quebra.
- [x] **Testes que falham, o resto:** `feats` vazio → tudo zero, sem erro; dois adversários, um deles duas vezes → 2; convidado não entra na Roda grande e entra nas outras; vitórias só com 500 → 1 de 3; `xp_training` mudado
  no meio → a vitória antiga segue no nível dela; todo `id` do catálogo tem contagem, e toda contagem está no catálogo.
- [x] Rodar `test/bank/achievements.test.ts` e ver falhar; escrever; ver passar. Commit.

### Tarefa 2: a entrega

**Usa:** `achievement_counts` e, da E3, `deliver`, `apply_pending`, `record_training` e `turn_card`. **Entrega:**

```sql
-- wallet_log: `reason` aceita também 'ACHIEVEMENT', e há uma coluna nova.
-- O que deu a conquista: `partida:<source>:<game_no>` (também no treino) ou `carta:<n>`.
-- Nula: nada a deu na hora (já cumprida ao ligar, meta que baixou, item posto depois, catálogo consertado).
cause text

private.deliver(player uuid, source text, reason text, coins integer, items jsonb default '{}', cause text default null) returns boolean
private.apply_achievements(player uuid, cause text default null) returns void
```

- **Armadilha:** `create or replace` com um parâmetro a mais cria uma segunda `deliver`, e a chamada antiga fica ambígua. Apague a de cinco parâmetros antes, e refaça o `revoke`.
- Fontes: `conquista:<id>:<grau>` para os guizos e `conquista:<id>:<grau>:<item>` para o título, como nos níveis: um título novo chega a quem já tem a medalha.
- A linha é a prova da conquista, e `deliver` não escreve linha vazia: grau com `coins` de zero ou menos é catálogo estragado, e dá erro.
- `apply_achievements` paga todo grau cuja meta coube em `best`. Um bloco de exceção só; no aviso, só o código do erro. Pede `achievements_on`, `coins_on` e `xp_on` ligados: a Carta não olha o XP, e pagaria conquistas que a tela não mostra.
- Catálogo estragado é erro mesmo no grau que a pessoa ainda não alcançou: lista vazia, conquista sem graus, meta ou guizos faltando, `id` sem contagem.
- **Quando se avalia:** em `apply_pending`, uma vez antes do laço, sem causa, e uma depois de cada recibo aplicado, com a dele. Em `record_training`, o mesmo em volta de `write_xp`. Em `turn_card`, antes de entregar a carta, sem causa, e
  depois, com `carta:<n>`: quem estava com a Jornada aberta na hora de ligar veria as antigas como se fossem da carta. Os prêmios de nível seguem no fim, como hoje.

- [x] **Testes que falham, pagar uma vez:** alcançar → uma linha com os guizos do grau; a partida seguinte → nenhuma a mais; saltar de 0 a 5 no Embalo → bronze e prata; o ouro do Riso solto → 100 guizos e o título, em duas linhas.
- [x] **Testes que falham, não volta atrás:** excluir um adversário da Roda grande; receber uma derrota de dois dias atrás no meio do Embalo; subir a meta → nada sai, e alcançar de novo não paga. Baixar a meta → paga na próxima pergunta.
- [x] **Testes que falham, a causa:** três recibos pendentes, em que o segundo dá a conquista → a causa é a dele; ligar com partidas antigas → causa nula, e ligar depois paga o mesmo que ligar desde o começo; a 7ª carta → `carta:7`; ligar e virar a
  carta sem outra pergunta antes → as antigas com causa nula; o treino → a partida dele; o mesmo recibo duas vezes → uma linha.
- [x] **Testes que falham, desligar e errar:** `achievements_on` ou `coins_on` em 0 → nada; catálogo estragado → o XP, os guizos, o nível e a carta entram, há um aviso sem conta, e tudo é pago quando ele volta.
- [x] Ver falhar, escrever, ver passar com `xp`, `wallet`, `card` e `progress.test.ts`, que não mudam. Commit.

### Tarefa 3: o que a web lê

**Entrega:**

| Função | O que traz |
|---|---|
| `public.my_achievements()` (nova) | Antes, chama `apply_pending`, como `my_wallet`. `null` com elas desligadas. Senão, a lista na ordem do catálogo: `id`, `secret`, `have` (o `current`, sem passar da maior meta) e `steps`, cada um com `goal`, `medal`, `coins`, `items` e `at`, a hora em que foi ganho ou nulo. No grau já ganho, `coins` e `items` são os da linha paga, e não os do catálogo de hoje. Da secreta ainda não ganha vem só `{ "secret": true }` |
| `my_progress` | No alto, `achievements`: verdadeiro com elas ligadas (e `xp_on` e `coins_on` também). Em cada partida, `achievements`: `id`, `step`, `medal`, `coins` e `items` das que ela deu; vazia se nenhuma |
| `turn_card` | `achievements`, do mesmo jeito, das que a carta deu; a resposta repetida as traz de novo |
| `my_wallet`, no `log` | `achievement` com `id` e `step` nas linhas de motivo `ACHIEVEMENT`; nunca a causa, que tem a sala |

Em `my_progress` e `turn_card`, cada grau é **uma** entrada, com o título dentro de `items`, embora sejam duas linhas pagas: sem juntar, o título contaria como outra medalha em "e mais 3".
`step` é a posição do grau, a partir de 1. A cor vem do catálogo. A lista vem com a de maior prêmio primeiro.

- **Catálogo estragado:** sem a lista, ou sem uma porcentagem, `my_achievements` dá erro (`22000`), porque nula quer dizer desligadas, e a tela oferece "Tentar de novo". Um grau torto no meio da lista não dá erro aqui: sai como está, a web o pula, e só o aviso "conquistas pendentes" diz que a entrega parou. `my_progress`, `my_wallet` e `turn_card` respondem do mesmo jeito; as medalhas só saem sem a cor.
- **Desligadas depois de pagas:** as listas voltam vazias, e o saldo e o extrato ficam.
- **No extrato, na mesma hora:** a conquista fica acima da partida ou da carta que a deu.
- **Conta bloqueada:** `my_achievements` recusa com `BLOCK`, como as outras (`private.me`, do painel).

A web da E3 pula motivo e item que não conhece (`parseWallet`, `ownedItems`): o banco pode ir ao ar antes. O saldo já sobe com as conquistas, então elas só se ligam depois do deploy da web.

- [x] **Testes que falham:** `my_achievements` de conta nova → 31 linhas, duas só com `secret`; a secreta ganha → inteira; medalha paga cuja conta caiu → `at` continua; grau ganho com `have` menor que a meta não some; a primeira partida → a lista
  dela em `my_progress`, e não na seguinte; `turn_card` repetida → a mesma lista; ligar e virar a 7ª carta sem outra pergunta antes → a resposta traz só a Da casa; o `log` sem sala nem conta; com tudo desligado, `my_progress` igual ao da E3, mais `achievements` falso no alto e a lista vazia em cada partida; o ouro do Riso solto → uma entrada, com a cor, os 100 guizos e o título.
- [x] **Testes que falham, acesso:** visitante sem sessão → `42501`; conta excluída com a sessão ainda aberta → resposta nula, sem erro; `authenticated` não chama nenhuma função de `private` além da casca; excluir a conta apaga tudo.
- [x] Ver falhar, escrever, ver passar, commit.

### Tarefa 4: os documentos, a prova e o PR

- [x] `supabase/LEIAME.md`: ligar e desligar; depois de mexer no catálogo, conferir que não há o aviso "conquistas pendentes", porque um grau torto para a entrega de todos sem nada mudar na tela; mudar uma meta (subir não tira, baixar paga na próxima pergunta); `id` e ordem dos graus nunca mudam, porque são a chave do que já foi pago, e nenhum prêmio pode ser zero; os três valores de `xp_training` têm de ser diferentes entre si, porque é por eles que se sabe que robô foi vencido.
- [x] Spec: §6 com o que o autor aprovou: Troco a mais 1 · 40 · 160; Última gargalhada com 25%; A quinta igual, "Ganhar uma carta no Slot da Sorte"; Dois raios, "Ganhar duas cartas no Slot da Sorte na mesma partida"; "bot" no
  lugar de "robô" nas condições do treino (o nome Domador de robôs fica); no §15.4, as 31 figuras são novas; §12.3 sem a tabela de progresso; o estado da E4.
- [x] `supabase/consultas/numeros-do-jogo.sql`: quantas contas têm cada medalha, só totais.
- [x] Repositório das cópias, numa branch: uma linha `ACHIEVEMENT` com causa em `test/origem.sql` e os valores novos em `test/copia.sh`; em `test/disputa.sh`, duas entregas ao mesmo tempo da mesma conquista. Esperado: uma linha paga. Rodar
  `testes.yml` com a branch da migração. Esperado: verde.
- [x] Advisor, push e PR para a `main`. Esperado: `check` e `e2e` verdes.

### Tarefa 5: aplicar no banco de verdade (com o sim do autor)

- [x] A migração inteira num bloco que termina em erro e se desfaz, com contas de mentira e tudo ligado só ali dentro: uma vitória que dá três conquistas, uma carta e a permissão de cada papel. Conferir depois que `cause` não existe.
- [x] `copia.yml`, verde. Aplicar, e renomear o arquivo com o número do banco. Conferir: `achievements_on` em 0, nenhuma linha `ACHIEVEMENT`, saldos iguais aos de antes. Verificador de segurança: só "RLS ligada sem regra".
- [x] Outra `copia.yml` e, com ela verde, `ensaio.yml`. Merge dos dois PRs, com o sim do autor.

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

# PR 2: a web (branch `progressao/conquistas-telas`)

O protótipo está aprovado. As tarefas rodam numa branch que sai da `main`, onde o banco já está desde 28/12/2026, num PR próprio contra ela. A marcação e o estilo são os de `montar.mjs` e `novo.css`, e os textos, os de `conquistas.mjs`, na pasta do
protótipo: copie, não reinvente. O que segue é o que eles não dizem.

## O que o autor aprovou além do protótipo

O protótipo não mostrou estes seis. O autor aprovou todos em 28/12/2026, como estão.

- [x] **Limite contra convidados, já sem XP:** "Você chegou ao limite de hoje contra convidados: esta não vale XP, guizos nem conquista". Hoje a frase para em "convidados". Se ainda entrou algum XP, a partida conta, e a frase não muda.
- [x] **Partida incompleta:** "Partida incompleta não vale XP, guizos nem conquista".
- [x] **A linha da Jornada no Início** muda junto com o subtítulo dela: "Nível, conquistas e Carta do dia". Com carta por virar, segue "A carta de hoje está pronta".
- [x] **Com a Carta do dia desligada**, essa linha diz "Nível e conquistas".
- [x] **O painel da Jornada, à espera e sem resposta,** usa as frases já aprovadas da tela: "Buscando as suas conquistas…", e "Não deu para buscar as suas conquistas agora. O que você ganhou está guardado.", com "Tentar de novo".
- [x] **No extrato,** uma conquista que a página aberta ainda não conhece aparece só como "Conquista".

## Regras desta parte

**Uma sessão por tarefa extensa (regra do autor, 29/12/2026).** Ela tem a sua sessão, a sua branch e o seu PR, mesclado com a CI verde antes de a sessão fechar; tarefas pequenas podem dividir uma sessão e um PR. Não fica branch nem worktree esperando a Tarefa 14. As Tarefas 7, 8 e 9 foram juntas no
primeiro PR; a 10 e a 11, no segundo; a 12, no terceiro; a 13, no quarto. Até a virada, as conquistas seguem desligadas no banco, e nada disto aparece.

- **Conquistas desligadas, ou um banco que ainda não as manda** (`progress.achievements` falso): toda tela fica como na E3, e `my_achievements` nem é pedida. `/conquistas` leva à Jornada, com `replace`; o convidado também, e lá está o convite para entrar.
- **Desligado não é falha.** `my_achievements` nula quer dizer desligadas; sem resposta é outra coisa, e mostra "Tentar de novo".
- A meta, a cor, os guizos, o título e o que já foi ganho vêm do banco. Da web são o nome, a frase, a condição, o grupo e a figura. Ganha é a que tem `at`, e nunca a que tem `have` maior que a meta.
- Conquista desconhecida não aparece nem entra no placar: a web velha encontra catálogo novo.
- **Secreta por ganhar** chega sem `id`: vai para o grupo Secretas como "???" e conta uma medalha no total. Nenhum nome, frase, cor ou prêmio dela chega à tela, e o placar não diz quantas há de cada cor no total.
- Os textos e as figuras ficam fora do JavaScript inicial: só `/conquistas`, a Jornada e a mesa os importam, e as três já chegam por `import()`. O `progress.ts` e o `progress-copy.ts`, que são do inicial, não os conhecem.
- Dado de uma conta nunca aparece em outra, como na carteira.
- Animação só com `scale` e `opacity`; com movimento reduzido, nenhuma. O `[data-reduzido]` do protótipo não existe no jogo: aqui são `data-parado`, no `.xp-fim`, e `data-movimento-reduzido`, no `.menu`.

## Foco da revisão desta parte

1. **O pior fim de partida.** Oito medalhas, nível novo, ovo, apelidos de 20 letras, revanche pedida e falha ao guardar: a Revanche e as saídas à vista em 360 × 640, 390 × 664 e 1366 × 650. Tarefas 9 e 13.
2. **A lista por cima do painel.** O Esc fecha só ela, o foco volta ao aviso, e a revanche que começa a leva embora. Ela é irmã do `EndPanel`, como manda o `Modal.tsx`: dentro do `XpResult`, seria um diálogo numa região viva. Tarefa 9.
3. **A medalha cuja conta caiu.** Roda grande com 9 pessoas e a prata, que pede 10, já ganha: a prata continua, e a barra é a do ouro, 9 de 30. Tarefa 10.
4. **A Jornada depois da 7ª Carta.** O saldo, o extrato, o aviso e o painel dizem a mesma coisa sem recarregar. Tarefa 12.
5. **A web velha com banco novo, e o contrário.** Tarefa 8.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `src/assets/conquistas/*.webp` | 38 imagens de 240 × 240: 31 figuras, a interrogação, três fundos e três lisos |
| `src/assets/guizos/titulo.webp` | A fita, que é a figura dos quatro títulos |
| `src/model/progress.ts` | Ganha `Medal`, `Won`, `Progress.achievements` e, por partida, `achievements` |
| `src/model/achievements.ts` | Os tipos, o leitor tolerante e as contas, puros: o placar, as três últimas, o estado de cada uma |
| `src/model/achievements-copy.ts` | Os sete grupos e os textos das 31 |
| `src/model/items.ts` | Os quatro títulos, e que imagem cada item usa |
| `src/app/achievements.ts` | Pede as conquistas, sem rejeitar e sem misturar contas |
| `src/ui/achievements/{Medal,MedalNotice,MedalList,AchievementsPanel}.tsx` | A medalha, o aviso, a lista por cima do painel e o painel da Jornada |
| `src/ui/achievements/{medal,notice,screen}.css` | As regras `cq-` do `novo.css`, por quem as usa |
| `src/ui/achievements/{art,useAchievements}.ts` | Os endereços das imagens; o pedido da tela |
| `src/ui/screens/Achievements.tsx` | A tela `/conquistas` |

### Tarefa 7: os desenhos no jogo

**Arquivos:** `art/gerador/{conquistas,webp}.ts`, `art/LEIAME.md`, `src/assets/{conquistas,guizos}/`, `src/ui/achievements/art.ts`.

- [x] `saveWebps` ganha `zoom` por imagem (padrão 1), que recorta o meio antes de reduzir. Rodar `guizos.ts` e `insignias.ts` de novo não muda nenhum arquivo deles: `git status` vazio.
- [x] `conquistas.ts` grava também o WebP, a 240 px; a fita, com `zoom` 1,4. `--rascunho` segue só com o PNG. Nenhum passa de 20 KB, e as 39 somam perto de 229 KB.
- [x] **Armadilha:** sete figuras têm menos de 4 KB, e o Vite embute as pequenas no JavaScript, em base64. Conferir no `dist`; se acontecer, `art.ts` pede com `?url&no-inline`. Esperado: nenhuma imagem de conquista dentro de um `.js`.
- [x] Olhar as 31 a 84 px, as lisas a 28 px e a fita a 30 px, ao lado do protótipo. Commit.

### Tarefa 8: o que o banco manda

**Arquivos:** `src/model/{progress,achievements,achievements-copy,items,wallet}.ts`, `src/app/{account,supabase,achievements}.ts`; `test/{progress,wallet,achievements}-fixtures.ts`, `test/ui/account-harness.tsx`, `e2e/helpers.ts`. Testes:
`test/model/{progress,items,wallet,achievements,achievements-ask,achievements-catalog}.test.ts`.

**Entrega:**

```ts
// model/progress.ts
export type Medal = 'bronze' | 'prata' | 'ouro';
/** Uma medalha que uma partida ou uma carta deu, com o título junto, se ela o traz. */
export interface Won extends Prize { id: string; step: number; medal: Medal }
export function parseWon(value: unknown): Won[]; // a torta sai, as boas ficam
// Progress ganha `achievements: boolean`: ligadas. Faltando, falso. XpGame e Turn (model/wallet.ts) ganham `achievements: Won[]`. Faltando, vazia.

// model/achievements.ts
export interface Step extends Prize { goal: number; medal: Medal; at: string | null }
export interface Achievement { id: AchievementId; have: number; steps: Step[] }
/** Só as que a web conhece, na ordem dela. `hidden`: quantas secretas faltam ganhar. */
export interface Achievements { list: Achievement[]; hidden: number }
export function parseAchievements(value: unknown): Achievements | null;
export function scoreOf(all: Achievements): { won: number; total: number; colors: Record<Medal, number> };
/** Até três conquistas, da mais nova para a mais velha, cada uma com a medalha mais alta. Na mesma hora, a de maior prêmio primeiro. */
export function latestOf(all: Achievements): { id: AchievementId; medal: Medal; at: string }[];
/** `next`: o primeiro grau por ganhar. `medal`: a do último ganho ou, sem nenhum, a do primeiro. `at`: quando veio a última medalha. */
export function stateOf(achievement: Achievement): { state: 'falta' | 'andando' | 'feita'; medal: Medal; next: Step | null; at: string | null };
/** As conhecidas, a de maior prêmio primeiro; no empate, a ordem da tabela. */
export function knownWon(won: readonly Won[]): (Won & { id: AchievementId })[];

// model/achievements-copy.ts: os textos de `conquistas.mjs`, sem metas, cores nem guizos
export interface AchievementCopy { id: AchievementId; name: string; line: string; todo: (goal: number) => string; now?: true }
export const GROUPS: readonly { name: string; note?: string; list: readonly AchievementCopy[] }[];

// model/items.ts: Item ganha `art: Piece`, o nome da imagem. Os quatro títulos usam 'titulo', e `pieceUrl` recebe `item.art`.
// model/wallet.ts: Move ganha o motivo 'ACHIEVEMENT' e `achievement: { id: string; step: number } | null`.
// AuthPort ganha `achievements(): Promise<unknown>`, que chama `my_achievements`.

// app/achievements.ts: não rejeita. `off`: o banco respondeu nulo. `failed`: sem resposta, resposta que não se lê, ou a conta mudou.
export type AchievementsAnswer = { kind: 'ready'; achievements: Achievements } | { kind: 'off' } | { kind: 'failed' };
export function askAchievements(controller: AccountController): Promise<AchievementsAnswer>;
```

- [x] Testes do contrato, com o arquivo `*_conquistas.sql` lido do disco: os 31 `id` do catálogo são os da web, na mesma ordem; todo título dele está em `items.ts`; toda secreta tem um grau só; as porcentagens de `achievement_rules` são as escritas nas condições.
- [x] Testes de `progress`: a resposta da E3 dá `achievements: false` e, por partida, lista vazia; medalha de cor desconhecida sai sem derrubar a partida.
- [x] Testes de `parseAchievements`: a resposta inteira passa; `id` desconhecido sai do placar também; secreta sem `id` conta em `hidden`; secreta ganha vem inteira; uma linha torta sai e as outras ficam; o que não é lista vira `null`.
- [x] Testes de `scoreOf`, `latestOf` e `stateOf`: conta nova, 0 de 51; tudo ganho, 51 de 51; bronze e prata na mesma hora aparecem uma vez, com a prata; Roda grande com a prata paga e `have` 9 → "andando", com a prata e a meta 30; Embalo com a prata e `have` 0 → a meta 8.
- [x] Testes de `knownWon`: quatro medalhas, a de maior prêmio primeiro; duas iguais, a ordem da tabela; desconhecida calada.
- [x] Testes de `items` e `wallet`: "100 guizos e o título “Cem Risos”"; o título na mochila, com "Por enquanto, guardado."; o movimento de conquista passa, e o de motivo desconhecido segue de fora.
- [x] Testes de `askAchievements`: os três resultados; a conta que mudou no caminho dá `failed`; 10 s sem resposta, também.
- [x] As contas de mentira ganham `achievements`, desligadas por padrão. Ver falhar, escrever, ver passar. Commit.

### Tarefa 9: o fim da partida

**Arquivos:** `src/ui/table/{XpResult,PlayTable}.tsx`, `src/ui/table/xp-result.css`, `src/model/{game-xp,progress-copy}.ts`, `src/ui/achievements/{Medal,MedalNotice,MedalList}.tsx`, `medal.css`, `notice.css`. Testes: `test/ui/{game-xp,training-xp}.test.tsx`, `test/model/game-xp.test.ts`.

**Entrega:** `<MedalNotice won={…} onMore={…} />`, `<MedalList open={…} won={…} onClose={…} />` e `XpResult` com `onMedals?: () => void`. Quem guarda se a lista está aberta é o `PlayTable`, sob a mesma condição do painel do fim.

- [x] Testes do aviso: uma medalha, "Nova medalha de prata" e os guizos dela; com título, "E o título “Cem Risos”" e a cor só para quem ouve; quatro, a de maior prêmio e "e mais 3"; só desconhecidas, nada; no treino; na derrota; ao subir de nível. Está na região viva do XP e é lido junto.
- [x] Testes da lista: o título "4 medalhas nesta partida"; cada uma com nome, frase, guizos e título; dois graus da mesma conquista são duas linhas; o Esc e "Voltar" fecham só ela, com o painel ainda aberto e o foco de volta no botão; a revanche que começa a fecha.
- [x] O aviso inteiro abre a lista ao toque; para o teclado e o leitor de tela, o botão é um só.
- [x] Testes das frases: "Limite de hoje com Caio: esta não vale XP, guizos nem conquista"; treino com o limite gasto, "Você chegou ao limite de hoje no treino: esta vitória não vale XP nem conquista"; **treino que alcança o limite e ainda paga algum XP conta**, e fica com a
  frase de hoje; conquistas desligadas, todas as de hoje. Mais as duas aprovadas lá em cima: convidados sem XP e partida incompleta.
- [x] `xp-result.css`: o painel com XP vai a 96dvh em qualquer largura. "A virada" e a história saem pelas quatro regras de altura do `novo.css`, que valem junto com a que já existe para menos de 660 px. A lista, a 90dvh, com só o meio rolando.
- [x] **A comemoração do nível (PR 126, na `main` desde 28/12/2026, depois deste plano).** A região do XP agora é a `XpRegion`, a barra cresce e, ao subir de nível, a cena `LevelUp` cobre a tela por uns três segundos. Pela regra que a E3 já segue com o prêmio do
  nível (`LevelPrize`), o que a partida deu não aparece antes dela: ao subir, o aviso entra em `<Turn old={null}>`, no lugar dele desde o começo, para nada se mexer. Sem subir de nível, aparece logo.
  - `Turn` só o deixa transparente (`opacity: 0`), e o "e mais 3" é um botão: enquanto espera, não pode receber foco nem toque. Use `inert` ou `disabled` enquanto `useGrowing()?.old`, e teste as duas coisas.
  - `old` cai na batida da cena, e a `LevelUp` ainda fica uns dois segundos por cima, engolindo Tab, Enter, espaço e Esc: a lista só abre depois que ela sai. Teste o Esc que pula a cena: ele não pode abrir nem fechar a lista.
  - Com movimento reduzido, ou reabrindo o painel, não há cena: o aviso já está lá.
  - As fotos do protótipo são de antes disso e mostram o fim já parado, que é como a tela termina. O que o autor aprovou não muda.
- [x] Ver falhar, escrever, ver passar. Commit.

**Saiu diferente do escrito aqui (29/12/2026):**

- A lista não abre enquanto `partyAhead` (`model/xp-growth.ts`) disser que a comemoração vem ou está na tela. `useGrowing()?.old` não basta: sem saber como o nível de antes estava, ele já nasce falso, e a cena só começa 700 ms depois. O botão fica `disabled`, e não `inert`, para o texto
  seguir lido na região viva.
- Uma quinta regra de altura, no celular: com medalha e o aviso de que a partida não foi guardada, a história sai inteira. Sem ela, com apelidos longos e a revanche pedida, "Nova sala" e "Voltar ao início" ficavam fora da tela em 360 × 640 e em 390 × 844. O protótipo não tinha esse caso.

### Tarefa 10: a tela `/conquistas`

**Arquivos:** `src/app/{router.ts,App.tsx}`, `src/ui/screens/Achievements.tsx`, `src/ui/achievements/{useAchievements.ts,screen.css}`. Testes: `test/ui/{achievements,router}.test.tsx`.

**Entrega:** `useAchievements(on: boolean): { status: 'loading' | 'ready' | 'off' | 'failed'; achievements: Achievements | null; ask(): Promise<void> }`. A rota é `{ name: 'achievements' }`, e a tela remonta por conta (`key`), como a Jornada.

- [x] Testes da tela: os sete painéis na ordem do protótipo; por ganhar, em cinza, com a condição e os guizos; andando, com a medalha ganha, a próxima meta e a barra; Embalo, "2 de 8 agora"; completa, "Completa: ontem, 22h31", e a de uma vez só, "Ganha: …"; meta 1, sem barra; o título, "No ouro, o título “Cem Risos”"
  antes e "Título “Cem Risos”" depois.
- [x] Testes da secreta: por ganhar, só "???" e "Secreta: só se mostra depois de ganha."; o HTML inteiro não traz o nome dela; ganha, como as outras.
- [x] Testes dos estados: carregando; sem resposta, com "Tentar de novo", que pergunta outra vez; desligadas, vai à Jornada sem deixar rastro no histórico; o convidado, idem; trocar de conta não mostra as da outra.
- [x] A cor da medalha e "ganha" ou "por ganhar" vão em `sr-only` em toda linha, também nas de uma medalha só. Axe limpo.
- [x] Ver falhar, escrever, ver passar. Commit.

**Saiu diferente do escrito aqui (29/12/2026):**

- A conta bloqueada vê o `BlockedPanel`, em vez de ir à Jornada, como manda o `packages/web/CLAUDE.md`. Nada é pedido por ela.
- A secreta por ganhar não diz cor nenhuma, nem a quem ouve: dela o banco não a manda.
- A de várias medalhas não repete a cor no alto da linha: a lista das medalhas dela já diz cada cor, e se foi ganha.

### Tarefa 11: a Jornada, a mochila e o Início

**Arquivos:** `src/ui/screens/Journey.tsx`, `src/ui/achievements/AchievementsPanel.tsx`, `src/ui/coins/Backpack.tsx`, `src/model/{progress-copy,wallet-copy}.ts`. Testes: `test/ui/{journey-wallet,home,home-journey}.test.tsx`.

- [x] Testes do painel: entre "Seu nível" e "Mochila"; com três, com uma e com nenhuma; "Hoje", "Ontem" ou "14/02"; "12 de 51" e "Ver todas", que leva a `/conquistas`; desligadas, nem painel nem pedido; sem resposta, só ele diz, e o resto da Jornada segue.
- [x] A espera guarda a altura do painel com três medalhas: nada abaixo pula quando a resposta chega. Com menos de três, ele encolhe uma vez só, e isso se aceita.
- [x] Testes do extrato e da mochila: "Conquista: Quatro na mesa"; o título ganho, com a fita. A linha que só tem o título, com zero guizos, não entra no extrato: é a regra que já existe.
- [x] Testes da linha, em `journeyLine`: conquistas ligadas, "Nível, conquistas e Carta do dia"; desligadas, a de hoje. Em 360 px, no Início, ela cabe numa linha.
- [x] Ver falhar, escrever, ver passar. Commit.

**Saiu diferente do escrito aqui (29/12/2026):**

- Com três medalhas, o painel guarda sempre o lugar de duas linhas de nome, mesmo que os três caibam numa: é o que faz a espera ter a altura certa em qualquer caso. Medido em 360, 390, 768 e 1366 px: 350 px nos quatro.
- Com duas medalhas, são duas colunas: o protótipo só tinha três, uma e nenhuma, e a terceira coluna ficava vazia.
- À espera, "Ver todas" já funciona.
- Com os guizos desligados e as conquistas ligadas, a linha diz "Nível e conquistas".

### Tarefa 12: a 7ª Carta do dia

**Arquivos:** `src/ui/coins/DailyCard.tsx`, `src/ui/screens/Journey.tsx`. Teste: `test/ui/daily-card.test.tsx`, `test/ui/journey-wallet.test.tsx`.

- [x] Testes: a carta que dá "Da casa" mostra o aviso embaixo do recado, só depois de `FLIP_MS`; o foco segue no recado, e o aviso é lido; a carta repetida, que outro aparelho virou noutro dia, não o mostra; se vierem dois graus, dois avisos, um embaixo do outro, sem lista.
- [x] A Jornada pergunta pelas conquistas outra vez quando a carta deu alguma, assim que ela acaba de girar. O painel velho fica à vista até a resposta.
- [x] Ver falhar, escrever, ver passar. Commit.

**Saiu diferente do escrito aqui (29/12/2026):**

- A região viva que recebe o foco passou a ser a caixa que tem o recado e os avisos: assim tudo é lido junto.
- O painel das conquistas pergunta de novo também quando a carta foi virada por outro aparelho noutro dia: o aviso não aparece, mas o extrato novo já traz a medalha.
- Medido em 360, 390, 768 e 1366 px, nos dois temas. Sem medalha, o painel da Carta não muda de altura; com uma, cresce uns 19 px no celular e nada de 768 px para cima; com duas, até 95 px.

### Tarefa 13: privacidade, limites e E2E

**Arquivos:** `src/ui/screens/Privacy.tsx`, `scripts/smoke.ts`, `packages/web/CLAUDE.md`, `e2e/nivel.spec.ts`, criar `e2e/conquistas.spec.ts`.

- [x] A `/privacidade`, com as três frases da seção abaixo.
- [x] Smoke: a marca da tela (`cq-placar`) e a dos textos (`domador-de-robos`) fora do JavaScript inicial, que segue ≤ 205 KB; e nenhuma imagem de conquista embutida em `.js`.
- [x] E2E `conquistas.spec.ts`: a tela, da conta nova à completa, e o painel da Jornada em 360 × 640, 390 × 844 e 1366 × 768, nos dois temas, sem rolagem de lado e limpos no axe; Jornada → "Ver todas" → voltar; abrir `/conquistas` direto.
- [x] E2E `nivel.spec.ts`: o pior caso do foco 1 em 360 × 640, 390 × 664, 390 × 844, 1366 × 650 e 1366 × 768, com os quatro botões à vista, e a lista das oito com o título e "Voltar" parados.
- [x] `packages/web/CLAUDE.md`: o que é do banco e o que é da web; o módulo de textos fora do inicial; a lista irmã do painel. Commit.

**Saiu diferente do escrito aqui (29/12/2026):**

- A vitória por W.O. ganhou uma regra de altura. Nela o motivo fica à vista ("Fulano desistiu") e, com as conquistas ligadas, a frase da partida incompleta ocupa duas linhas em 360 px: com apelidos compridos, "Nova sala" e "Voltar ao início" saíam da tela em 360 × 640, 664 e 680. Ali, o maior golpe e o dano total agora dão lugar aos botões, em toda vitória ou derrota por W.O., também com apelidos curtos. Nada
  muda de 360 × 700 nem de 375 × 660 para cima. Parte disso já acontecia sem as conquistas, quando o oponente estourava o tempo três vezes.
- O `nivel.spec.ts` ganhou dois testes, e não um: o fim mais alto e a vitória por W.O. No primeiro, a desistência chega à mesa como se fosse o golpe final, porque o W.O. nunca dá medalha e uma partida inteira levaria minutos. A história da partida não entra nele: com ela, o fim foi medido à parte, com os componentes do jogo.
- O `conquistas.spec.ts` cobre também o que o plano não pedia: as conquistas desligadas, que é como elas vão ao ar; a altura da espera; e a 7ª Carta do dia, com o saldo, o extrato e o painel dizendo a mesma coisa.
- O smoke procura as imagens inteiras das medalhas dentro de cada `.js`, e não só o começo de uma imagem embutida: assim ele diz qual entrou.

### Tarefa 14: conferir e enviar

- [x] O contrato com o banco de verdade: as migrações num Postgres descartável, com uma conta que ganha as 31, e a web lê `my_achievements`, `my_progress`, `turn_card` e `my_wallet` sem perder nem mudar nada; também com as conquistas desligadas e com o banco da E3.
- [x] De verdade, ao lado do protótipo: a tela em 390 e 1366 (verde) e em 360 (rosa), a Jornada em 390, o fim da partida com uma, quatro e oito em 360 e 1366, e a 7ª Carta. Anotar aqui o que saiu diferente, para o autor aprovar.
- [x] Advisor, push e PR contra a `main`, sem mesclar. Esperado: `check` e `e2e` verdes.

**Feito em 29/12/2026. Nada precisou de conserto.** O PR desta tarefa só marca o plano e segue a regra do autor: mesclado com a CI verde.

- **O contrato:** 200 partidas, três treinos e três Cartas dão as 31, com 51 medalhas, 1.725 guizos e os quatro títulos, e cada medalha aparece uma vez, na partida, no treino ou na carta que a deu. A web lê tudo sem perder nem mudar nada; do que o banco manda, só não usa
  `topLevel`, que é da E2, e `secret`, que ela já sabe. Desligadas, as respostas são as do banco da E3, e ligar depois paga o mesmo que ligar desde o começo.
- **Ao lado do protótipo,** com os mesmos dados e a mesma data: 125 painéis comparados peça a peça (texto, lugar, tamanho, letra e cor), 111 idênticos. Nos outros 14: os itens 3 e 5 abaixo; a miniatura e a cor da linha do título, que o PR 132 mudou em todo o menu; e o que não se vê, os invólucros da comemoração do nível e a região viva da Carta (Tarefa 12). A letra do retrato saiu vazia porque a conferência roda sem o nome da conta. Fora dos painéis, só o pano novo do menu (PR 132).

**O que saiu diferente do protótipo, aprovado pelo autor em 29/12/2026, os oito itens:**

1. No celular, com medalha e "Não deu para guardar esta partida.", a história da partida dá lugar aos botões (Tarefa 9).
2. Ao subir de nível, "e mais 3" só abre a lista depois da comemoração (Tarefa 9).
3. A secreta já ganha vem antes da "???"; no protótipo valia a ordem do catálogo, e quem só tinha "Dois raios" via a "???" primeiro. Achado nesta tarefa.
4. Em `/conquistas`, a conta bloqueada vê o aviso do bloqueio (Tarefa 10).
5. O painel da Jornada com três medalhas guarda sempre o lugar de nomes em duas linhas: até 19 px a mais (Tarefa 11).
6. Com duas medalhas, duas colunas (Tarefa 11).
7. "Ver todas" já funciona durante a espera (Tarefa 11).
8. Com os guizos desligados e as conquistas ligadas, a linha do Início diz "Nível e conquistas" (Tarefa 11).

A regra de altura do W.O. (Tarefa 13) já tinha sido aprovada no mesmo dia. O painel da 7ª Carta com uma medalha tem a mesma altura do protótipo; com duas, que o protótipo não tinha, ele cresce mais (Tarefa 12).

## A `/privacidade`

O registro das partidas já está descrito. Mudam três frases:

- **O que guardamos:** "Também os seus guizos, prêmios e conquistas: quanto entrou, por quê e quando, e cada Carta do dia que você virou."
- **Para quê:** "O registro das partidas serve para o seu XP, o seu nível, os seus guizos e as suas conquistas."
- **Quem vê:** "Os seus guizos, prêmios e conquistas, só você e quem administra o jogo veem."

## A virada (com o sim do autor)

- [x] Com a web no ar: `copia.yml`, ligar `achievements_on`, abrir a Jornada com a conta do autor e conferir as medalhas do que ele já fez, contra a conta feita à parte nos recibos.
- [x] Uma partida até o fim e uma vitória no treino: o aviso, o saldo e o extrato batem. Outra `copia.yml`.
- Algo errado: `achievements_on` em 0. O que foi pago fica no saldo. Não foi preciso.

**Feita em 29 e 30/12/2026, com um sim para publicar e outro para ligar:**

- **Publicada** em 29/12, às 23h42, em `44eef0f8`, ainda desligada: a `/privacidade` nova vem antes das medalhas.
- **A conta à parte,** feita à mão e por uma consulta própria sobre os recibos e o extrato de XP, deu o mesmo que a contagem do banco, medalha por medalha: 24 medalhas e 280 guizos, em 3 contas.
- **Ligada** em 30/12, às 0h09, com a cópia de antes verde.
- **Com a conta do autor:** as medalhas da primeira abertura foram as da conta à parte. Uma vitória online deu o bronze de Riso solto, e uma contra o bot médio, Treino puxado, as duas com o aviso no fim e a partida certa no banco.
  O saldo é o mesmo na tela, no extrato e no banco, nenhuma medalha saiu repetida, e os logs não têm "conquistas pendentes".
- **Depois:** a cópia e o ensaio de restauração, verdes.
- **Por ver:** as outras duas contas com medalhas a receber ganham as delas quando abrirem o jogo, pelo mesmo caminho.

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
