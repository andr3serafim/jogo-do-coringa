# O limite de 1 J e 1 Q da iniciativa (regra 9): design curto

> **Substituída** pela regra 10 (`2026-12-01-iniciativa-no-bonus-design.md`, `decisoes.md` 2026-12-01 (25)): o limite vale ao pôr o J ou a Q nos
> Bônus, 1 de cada por turno. O corte ao receber descrito aqui só roda nos replays gravados na regra 9.

Origem: `docs/memoria/decisoes.md` 2026-12-01 (3) (a regra) e (4) (como a mesa mostra: "Igual ao limite da mão"). A medição que a
precede está em `docs/memoria/notas/medicao-especiais.md` (2026-11-30 (9)).

## Intenção

Diminuir a sorte de quem recebe muitas especiais seguidas, principalmente J. **O autor decidiu**: no Equipar, quem tem a iniciativa fica
com no máximo 1 J e 1 Q das cartas que recebe na rodada. O J ou a Q a mais vai direto ao cemitério.

A medição mostrou que o efeito é pequeno: o corte acontece em cerca de 2% das rodadas, e quem tem 3 J a mais vence 80,7% das partidas
(81,9% sem o limite). O autor escolheu a regra sabendo disso.

## A regra (o que o jogo faz)

1. Vale em toda rodada de Equipar, só para quem tem a iniciativa naquela rodada (o primeiro da ordem da distribuição).
2. O limite é **por tipo**: 1 J e 1 Q. O J e a Q que chegam primeiro ficam; os seguintes do mesmo tipo vão ao cemitério.
3. O Selvagem, o K e o A não contam. O outro jogador não tem limite.
4. **O limite da iniciativa vem antes do limite da mão (5.3)** (escolha minha). O J ou a Q cortados não ocupam vaga entre as 4
   especiais da mão. Uma carta que passa pelo limite da iniciativa ainda pode ser queimada pelo limite da mão.
5. **A mão cheia** (é o que o código de medição já faz): com a mão já tendo 4 especiais, você recebe J, J. O 1º J conta para o limite da
   iniciativa e é queimado pelo limite da mão; o 2º J é cortado pelo limite da iniciativa. Os dois vão ao cemitério, mas por motivos
   diferentes: a faixa da queimada e a do corte aparecem, uma depois da outra. Nesse caso, nenhum J "fica".

Exemplo: com a iniciativa, você recebe J, Q, J e 7, nessa ordem. O primeiro J e a Q vão para a mão; o segundo J vai ao cemitério; o 7
espera o destino.

### Texto das regras (`docs/JOGO-DO-CORINGA-4.0.md`, seção 5)

O 5.3 vira dois limites, sem renumerar o resto (o 5.8 e outros são citados em outros lugares):

> 5.3. **Limites ao receber:**
> a) **Iniciativa:** quem tem a iniciativa (6.1) fica com no máximo **1 J e 1 Q** das cartas recebidas na rodada; o J ou a Q a mais vai
> **direto para o cemitério**. O Selvagem não conta.
> b) **Mão:** a especial que chegaria com a mão já tendo 4 vai **direto para o cemitério**.

## Como a mesa mostra (o autor: "Igual ao limite da mão")

O mesmo tratamento do limite da mão (`HandLimitPenalty` com `BURN`):

- **Faixa e histórico:** a mesma frase nos dois. Proposta:
  - Para você: "Com a iniciativa, só 1 J e 1 Q por Equipar: o J♠ foi para o cemitério".
  - Para o oponente: "Bot tem a iniciativa: só 1 J e 1 Q por Equipar; o J♠ foi para o cemitério".
  - Com duas cartas: "o J♠ e a Q♥ foram".
- **Voo:** a carta sai da mão para o cemitério, como a queimada.
- **Som:** o mesmo som da queimada.
- **O que o oponente vê:** os dois veem a carta cortada, porque o cemitério é público, como na queimada. **Isso revela um pouco da sua
  mão:** se o 2º J foi cortado, o oponente fica sabendo que você ficou com um J nesta rodada (na distribuição comum, ele só vê quantas
  cartas você recebeu). É inerente à regra; a queimada do limite da mão já revela o mesmo tipo de coisa.

## Como fica no código

- **Motor:**
  - `initiativeFaceCap: true` entra no `DEFAULT_CONFIG`, como as outras regras (`specialLimit`, `keepAttackOnEmptyDefense`). Isso mantém o
    padrão e deixa o simulador medir sem o limite.
  - Evento novo, `InitiativeCapPenalty { player, cards }`, emitido depois do `CardsDealt` e antes do `HandLimitPenalty`. Ele não
    reaproveita o `HandLimitPenalty`, porque a dica `limit` do tutorial ensina a 5.3 por esse evento.
  - O evento não é redigido: o cemitério é público.
- **Versões:**
  - `RULES_VERSION` 9, com o digest novo em `RULES_DIGESTS`; as partidas de referência mudam e são revisadas antes do `-u`.
  - `STATE_SCHEMA` 9: um estado salvo da regra 8 não serve.
  - `PROTOCOL_VERSION` 4, por segurança: não conferi como a web velha trata um evento que não conhece, e o `STATE_SCHEMA` já sobe
    junto. A aba velha recarrega.
  - O deploy encerra as salas abertas e recarrega as abas velhas.
- **Web:** `effects.ts` (o texto), `timeline.ts` (a faixa com voo), `table-motion.ts` (a saída da mão) e `sound.ts`.
- **Relógio:** nada muda. A folga do relógio (`stepAllowanceMs`) conta as cenas, os momentos e a cura, não as faixas; a queimada também
  não ganha folga.
- **Tutorial (escolha minha, opcional):** uma dica nova, `iniciativa`, que aparece quando o corte é seu: "Quem tem a iniciativa fica com
  só 1 J e 1 Q das cartas recebidas no Equipar; o J ou a Q a mais vai para o cemitério." Ela soma um pouco de código; sem ela, a
  faixa e o histórico já explicam o corte.
  - A previsão da mão do tutorial (`tutorial-seed.ts`) passa a conhecer o corte, e o critério conta o corte como conta a queimada
    (nenhum até o 2º Equipar).
- **Simulador:**
  - O texto do evento em `play/text.ts` e a lista de `metrics.ts`.
  - O `medir-especiais.ts` troca a variante: em vez de "com o limite", passa a medir "sem o limite".
- **Depois do código:**
  - `pnpm sim:dificil --recomecar` (a regra mudou) e `pnpm sim:calibrate`, os dois fora do `pnpm check`.
  - `CLAUDE.md` e a memória atualizados.

## Impacto medido (antes do código)

Medi rodando o motor com o limite ligado e desligado:

- **Partidas de referência:** 5 das 11 mudam (`greedy-0`, `greedy-3`, `turtle-0`, `sem-escolha`, `sem-selvagens`). Na `greedy-3`, o
  vencedor muda (de p1 para p2). Elas são regravadas com `record-golden`, e o `RULES_VERSION` 9 ganha o digest novo.
- **Tutorial (`tutorial-381`):** o corte não acontece no 1º nem no 2º Equipar (você recebe A, K e depois J, Selvagem). A semente continua
  a mesma; o tutorial que você conhece não muda no começo.
- **E2E (`e2e2631-1`):** o corte não acontece no 1º nem no 2º Equipar. Os E2E que andam mais longe na partida (a rodada 5 do
  `fluidez`, o J de nível 3 do `power`, os passos do `replay`) só se confirmam rodando o `pnpm e2e`; se um mudar, ele é ajustado à
  partida nova.

## Fora do escopo

- Mudar o número de J no monte, ou outra variante.
- Mudar o limite da mão.
- Mudar a arte.

## Abordagens consideradas

1. **Evento próprio e o mesmo tratamento da queimada** (escolhida): o jogador entende por que a carta sumiu, e a animação já existe.
2. **Só no histórico** (recusada pelo autor): mais simples, mas a carta some da mão sem aviso na mesa.
3. **Reaproveitar o `HandLimitPenalty`** com outro motivo: menos código, mas a dica do limite da mão dispararia por engano e o texto
   misturaria duas regras (recusada por mim).
