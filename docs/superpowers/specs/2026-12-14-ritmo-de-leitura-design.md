# Ritmo de leitura e o cemitério que vira monte — design

Data: 2026-12-14. Tamanho: projeto (protocolo, servidor, treino e web). É o PR 1 da missão "o jogador novo entende a mesa" (abaixo).

## A missão

O primeiro jogador novo desistiu: "Não conseguia entender nada, tudo estava muito confuso, fiquei perdida e não sabia o que estava
acontecendo". O autor viu o mesmo no treino: o bot ataca, cartas vão ao cemitério, efeitos acontecem, e quando chega a vez dele ele não sabe o
que houve. A missão foi quebrada em quatro PRs, nesta ordem (autor, 2026-12-14):

1. **Ritmo de leitura + o cemitério que vira monte** (esta spec).
2. **Defender ×2:** algo à vista diz que a Defesa de quem escolheu Defender dobrou na rodada. Só web. Spec própria.
3. **O voo da numérica no rascunho do Equipar:** ao escolher o destino (tocar ou arrastar), a numérica voa até a fileira no movimento da
   saída ao cemitério, um pouco mais rápido (autor). Não trava toques seguidos; com movimento reduzido, não voa. Só web. Spec própria.
4. **A consulta da mão:** um botão na área da mão abre a consulta de tudo o que a mão faz: as especiais sozinhas (J, Q, K, A como Armadilha ou
   Roubo, Selvagem, Sacrifício) e os combos (Reflect, Devastação, Roubo S+, Fusão de três Ases), com receita e efeito. O combo que o motor
   libera agora (no seu turno ou na sua janela de reação, só pelas jogadas legais) ganha o selo "pode usar". Máximo capricho visual: direção
   em quadro de opções antes de codar. Só web, carregada sob demanda. Spec própria.

## Intenção

Quero ver a jogada que o oponente fez, em detalhes, sem parecer entediante: se usou especial, quando equipou numéricas, os efeitos, se passou
a vez, se defendeu, se capturou, o dano que recebi, as curas (autor). E as minhas jogadas também não devem ser instantâneas (autor). Sobre o
passe: "quero saber quando o oponente passou a vez sem atacar e quando está agindo na reação. Quero estar ciente de quando ele estiver
reagindo" (autor, 2026-12-14).

## O que acontece hoje

- **O teto de decisão.** Quando há uma decisão do jogador esperando (`decisionPending`, `legal.length > 0`), a linha do tempo inteira é
  espremida para caber em 1 s (`DECISION_CAP_MS`, `model/timeline.ts`). Ficam de fora só as cenas raras, os momentos das especiais do oponente,
  a cura, a saída de fileira, o voo da sua especial e a faixa da iniciativa. Resultado: o golpe do bot, a Guarda que quebra, "Sua vez" e
  "Rodada N" passam em frações de segundo justamente quando chega a vez de quem vê.
- **A faixa já tem tempo de leitura, mas só a última.** Depois que as batidas acabam, a faixa da última batida com faixa fica no ar até
  completar `bannerReadMs` (3 a 6 s, `model/reading.ts`, `useBeatPlayer`). Só o visual espera. Duas faixas seguidas no mesmo passo ("Rodada N ·
  Ataque" e depois "Sua vez") se trocam no ritmo espremido, e a primeira mal aparece. As batidas sem faixa (o golpe, a Guarda) não têm esse
  socorro.
- **A reação do oponente.** "X pode reagir" (`ReactionWindowOpened`) é uma faixa de 400 ms no teto. No treino, o bot responde à janela sem
  pensar (0 ms, `local-room.ts`): o jogador nem percebe que o oponente teve a chance de reagir. O passe dele (`ReactionWindowClosed`) é quieto.
- **O turno sem ataque.** Quando o oponente encerra a vez com a fileira de Ataque vazia, a mesa só liga o cadeado da carta que fica
  (`RowCardKept`, `NO_ATTACK`), sem faixa.
- **A folga.** O bot do treino (`local-room.ts`) e o prazo do servidor (`server/src/core/timing.ts`) só esperam o que `stepAllowanceMs`
  (`protocol/src/scenes.ts`) conta: cenas, momentos, o seu Roubo S+, o voo da sua especial, curas e saídas de fileira. Alongar outra batida só
  na web faz o bot cortá-la (600 ms de "pensar") e, online, a animação comeria o relógio do turno.
- **O cemitério que vira monte.** Com o monte vazio, o cemitério inteiro é embaralhado e vira o monte (regra 2.4, `DeckReshuffled`). A mesa
  mostra a faixa "O cemitério virou o monte" numa batida `move` de 300 ms, espremida no teto, e nada voa: a pilha some e o número do monte
  salta. O autor ficou perdido ("o cemitério ficou vazio, por quê?").

## Objetivos

- O que acontece na fronteira dos turnos (o golpe, o dano, a Guarda, a revelação do Equipar, a janela de reação do oponente, o turno
  dele sem ataque, as faixas de vez e rodada, o cemitério que vira monte) ganha tempo de leitura, sem espremer.
- O bot e o relógio online esperam esse tempo: nada é cortado, ninguém perde tempo de turno.
- Um teto total segura o trecho, para não ficar entediante. O toque ou o Esc continuam pulando.

## Fora do escopo

- Os itens 2, 3 e 4 da missão.
- Mudar regra ou motor (`RULES_VERSION` não muda; nenhum evento novo).
- Mudar as cenas raras, os momentos das especiais, a cura e a saída de fileira (já têm tempo próprio).
- O `catchUp` (reconexão) e o `resync`: seguem como hoje (teto de 3 s, cenas viram faixa).
- Painel de resumo em texto do turno do oponente: descartado (abaixo).

## Anti-objetivos

- Ficar lento por igual: o "entediante" que o autor não quer.
- Cortar animação pela próxima jogada do bot, ou descontar animação do relógio online.
- Regressão nas cenas, nos momentos, na fotossensibilidade ou no orçamento de JS inicial.

## Abordagens

- **A — Ritmo de leitura, com folga no protocolo (escolhida pelo autor).** Uma tabela de durações de leitura mora no protocolo; essas batidas
  saem do teto de decisão, têm um teto próprio para o trecho e entram na folga (bot e servidor esperam).
- B — Só subir o teto de 1 s para 3 s na web. Barato, mas o bot corta, o online perde tempo e um turno cheio segue espremido. Descartada.
- C — Painel com o resumo do turno do oponente em texto. Não resolve a velocidade e fere a regra da mesa (texto à vista só para erro ou algo
  automático); o histórico continua sendo o lugar do texto. Descartada.

## O desenho

### 1. A tabela do ritmo (protocolo)

Em `packages/protocol/src/scenes.ts` (ou um arquivo vizinho exportado pelo índice), a tabela `PACE_MS` e o teto `PACE_CAP_MS = 6_000`. O nome
é "ritmo" (`pace`) e não "leitura", porque a web já tem `readingMs`/`bannerReadMs` (`model/reading.ts`) para o tempo em que a faixa fica no ar;
os dois convivem: o ritmo dá o tempo da batida, e a faixa da última batida continua no ar até o tempo de leitura dela, como hoje. Pontos de
partida, ajustados com o autor no navegador antes do PR:

| Evento | Hoje | Ritmo |
| --- | --- | --- |
| `RoundStarted`, `TurnStarted` (faixas "Rodada N · …", "Sua vez", "Vez de X") | 400 ms, no teto | 900 ms |
| `OrderChosen` (atacar primeiro / Defender) | 400 ms, no teto | 1 100 ms |
| `ReactionWindowOpened` do oponente ("X pode reagir") | 400 ms, no teto | 900 ms (item 4) |
| `AttackDeclared` | 300 ms, no teto | 500 ms |
| `DamageDealt` (o golpe comum: investida, número, tremor) | 600 ms, no teto | 1 100 ms |
| `GuardBroken`, `DefenseBuffsBroken` | 300 ms, no teto | 700 ms |
| `CardsPlaced` do oponente (a revelação do Equipar) | 300 ms, no teto | ≈ 1 200 ms (o voo, item 3) |
| `RowCardKept` `NO_ATTACK` do oponente (encerrou sem atacar) | 300 ms, no teto, sem faixa | 900 ms, com faixa (item 4) |
| `DeckReshuffled` | 300 ms, no teto | ≈ 1 400 ms (o voo, item 5) |
| `InitiativeDecided` | 1 200 ms, fora do teto, **sem folga** | 1 200 ms, agora com folga |

- **Uma fonte só.** O protocolo exporta `paceBeatsMs(events, viewer)`: a duração de ritmo de cada evento do passo (0 para quem não é de
  ritmo), já encolhida na proporção se a soma passar de `PACE_CAP_MS`, e `paceMs(events, viewer)`, a soma. A web lê a duração de cada batida
  dali; não refaz a conta.
- **Quem vê.** Três eventos contam só do lado de quem vê a jogada do outro: o `CardsPlaced` quando `player` ≠ `viewer`; o
  `ReactionWindowOpened` quando `responder` ≠ `viewer`; o `RowCardKept` `NO_ATTACK` quando `player` = `viewer` (no motor, `player` é o dono
  da carta da Defesa que fica, `actions/main.ts`; quem encerrou sem atacar é o outro). Os outros
  eventos valem igual para os dois lados (o seu golpe também: "as minhas jogadas não devem ser instantâneas"). Com `viewer` `null` (o
  servidor), o ritmo é o **maior** dos dois lados, nunca a soma: a revelação traz o `CardsPlaced` dos dois, e cada cliente toca só o do outro.
  Como o servidor descobre os dois ids (dos eventos ou passados por quem chama) fica com o construtor.
- `stepAllowanceMs` passa a somar `paceMs` **fora** do teto das cenas (`SCENE_ALLOWANCE_CAP_MS`): o ritmo tem o teto dele. Ver Riscos.
- Os `DamageDealt` absorvidos por uma cena (Ataque Absoluto, golpe final) não contam: a cena já dá o tempo.
- `INITIATIVE_BANNER_MS` sai da web e entra na tabela: hoje ela toca fora do teto sem folga, e o bot ou a próxima jogada podem cortá-la (o
  mesmo defeito, menor).

### 2. A linha do tempo (web)

Em `buildTimeline` (`model/timeline.ts`), ao vivo:

- As batidas de ritmo usam a duração de `paceBeatsMs` e ficam fora do `DECISION_CAP_MS` (`uncapped`), como a cura e a saída de fileira. As
  cenas, os momentos, a cura e as saídas seguem inteiros.
- O resto (as batidas que não são de ritmo) segue no teto de decisão como hoje.
- `catchUp` e `resync`: como hoje. Movimento reduzido: as durações são as mesmas (a folga não sabe do movimento), sem deslocamento nos voos.
- `BEAT_MS` segue sendo o tempo do `catchUp` e de quem não é de ritmo.
- O que cada batida faz por dentro (investida, número, tremor, faixa) se estica no tempo dela: o número do dano assenta e fica no ar, em vez
  de a batida acabar mais cedo. Onde a animação tem instantes fixos em ms, o construtor os escala ou os segura no fim (decisão do construtor,
  dizendo qual).
- **A guarda da folga.** Um teste percorre todos os passos dos golden replays, para cada lado, e confere que tudo o que a web toca ao vivo
  fora do teto de decisão (ritmo, cenas, momentos, curas, saídas, voos) não passa de `stepAllowanceMs(events, lado)`. É o que garante que o
  bot nunca corta uma batida. Se um passo falhar por algo anterior a este PR (cenas, curas e saídas já dividem o teto de 8 s, 16 s com
  Mausoléu, e a web as toca inteiras), o construtor leva ao autor: não afrouxa o teste nem sobe o teto do servidor por conta própria.

### 3. A revelação do Equipar do oponente

As numéricas do oponente não ficam no monte depois da compra (o monte já descontou) nem ficam desenhadas em lugar nenhum: na compra, os
versos voam do monte em leque para a área da mão dele (`dealsOf`, `PlayerField`), mas a mão mostra só as especiais (`handCount`). **Decisão
minha:** na revelação, as numéricas do `CardsPlaced` dele partem da área da mão dele (`.area-mao`), para onde a compra as levou, e voam, uma atrás da outra, à vaga delas na fileira, no movimento da
saída ao cemitério ao contrário (descola, curva, assenta com poeira, sem morcegos), mais curto. Escalonadas, cabem em ≈ 1 200 ms até 8 cartas.
A carta trocada que vai ao cemitério segue o voo de saída de hoje. As suas, já desenhadas pelo rascunho, não voam aqui (o voo delas é o PR 3).
Com movimento reduzido, aparecem como hoje. O ponto de partida exato é conferido no navegador.

### 4. A reação e o turno sem ataque do oponente

- **"X pode reagir".** A faixa da janela do oponente ganha o ritmo (900 ms) e entra na folga: no treino, o bot passa a esperar esse tempo
  antes de responder (hoje responde na hora), e o jogador vê que o oponente teve a vez de reagir. Online, a janela dura o que o oponente
  levar (até 8 s) e a faixa fica no ar pelo tempo de leitura, como hoje.
- **A reação em si.** O Ás e o Reflect do oponente já são momento e cena; nada muda.
- **O passe da reação** segue quieto (`quietOnly` depende disso, decisoes.md 2026-11-03 (1), ponto 17): o golpe que segue mostra que ele não
  reagiu, e a mesa não distingue o passe escolhido do forçado.
- **"X encerrou a vez sem atacar".** O `RowCardKept` `NO_ATTACK` em que a carta que fica é sua (o oponente encerrou sem atacar) ganha faixa com esse texto (em `model/copy.ts`; texto à vista
  para algo automático, que a regra da mesa permite), além do cadeado de hoje. O seu segue como hoje.

### 5. O cemitério que vira monte

- A batida do `DeckReshuffled` dura ≈ 1 400 ms: versos de carta (até 6, só desenho) saem da lápide (`data-cemiterio`), voam em curva ao monte
  (`data-monte`) e assentam, com a faixa "O cemitério virou o monte" no ar a batida inteira. O som de embaralhar (`embaralhar`) já existe.
- A pilha do cemitério segue desenhada cheia até os versos saírem, e o número do monte sobe quando eles pousam (como o `useLandingHold` faz com
  os totais). Decisão do construtor: como segurar a vista sem regra de jogo na interface.
- A pilha vazia do cemitério ganha um `TipCard` ao tocar/passar o mouse: "Quando o monte acaba, o cemitério é embaralhado e vira o monte
  novo." (texto em `model/copy.ts`).
- Com movimento reduzido: sem voo, a faixa no ar o mesmo tempo.

## O que fica com o construtor

- O arquivo exato da tabela no protocolo e os nomes.
- Como esticar as animações internas de cada batida (escalar ou segurar).
- Os instantes do voo da revelação e do reembaralhar, em `model/table-motion.ts` (nunca no CSS), testados como `ROW_EXIT`.
- Os sons: só os que já existem (`embaralhar`, `carta`, `assenta`); nenhum sample novo.

## Riscos

- **Pior caso da folga.** Um passo com cenas no teto, curas, saídas e ritmo chega a 14 s de relógio parado (22 s com Mausoléu). É raro (cenas no teto
  já são raras) e só para enquanto a mesa toca; aceito. Se o servidor tiver teste de teto, ele muda junto.
- **Golden replays e testes de tempo.** As linhas do tempo mudam; os testes de `timeline`, `effects`, `animation` e do servidor que fixam ms
  mudam junto, de forma revisada (não afrouxar os de fotossensibilidade). O resultado das partidas não muda.
- **Bot mais lento.** Ele espera o ritmo também depois das suas jogadas, e ~0,9 s antes de responder a cada janela sua. É o que se quer, mas conferir no treino que não fica arrastado.
- **e2e.** Esperas fixas podem quebrar; ajustar para esperar o estado, nunca o tempo.

## Como conferir

- Testes de unidade: `paceBeatsMs`/`paceMs` (soma, teto, quem vê, o maior dos lados com `null`), `stepAllowanceMs` com ritmo, `buildTimeline`
  (fora do teto de decisão, teto próprio, `catchUp` igual), a guarda da folga nos golden replays, as faixas "pode reagir" e "encerrou sem
  atacar", a batida do reembaralhar.
- Treino no navegador com o autor: um turno inteiro do bot (especial, ataque, dano, Guarda, janela de reação dele, turno sem ataque), uma revelação do Equipar e um
  reembaralhar (`/treino?semente=…` que chegue ao monte vazio), nas três larguras; e o toque para pular.
- Online (dois navegadores): o relógio do turno só começa a contar depois do ritmo.
- `pnpm check` (mexe em protocolo e servidor) e `pnpm e2e`.
