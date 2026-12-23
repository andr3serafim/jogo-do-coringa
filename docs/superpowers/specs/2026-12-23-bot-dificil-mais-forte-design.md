# O Difícil mais forte, e a Fortaleza

Pedido do autor, 2026-12-23: no treino, o Difícil não quebra a Fortaleza (4 Q) "por nada, mesmo perdendo"; elevar a inteligência dele. Não muda
regra: `RULES_VERSION`, protocolo, replays, Fácil e Médio ficam como estão.

## A causa

- No Ataque, a busca avaliava só 4 jogadas: a escolha do `greedy` e as 3 primeiras de `legalActions`. A lista começa por J, Q, K e Armadilha e
  termina em Roubo, Roubo S+ e atacar. Guardar o Ás e atacar quase nunca era avaliado, nem o Sacrifício com a mão cheia.
- Na ordem do ataque e na reação não havia busca. O `greedy` só reflete pelo dano que volta, e não vê que o Reflect quebra as 4 Q de quem atacou.
- Contra um bot forte que persegue a Fortaleza, o Difícil perdeu as 47 partidas em que ela ficou completa.

## O que muda

1. **Candidatas por efeito** (`orderCandidates`): a escolha do `greedy`, encerrar o turno, os combos, o melhor Roubo, a melhor Ressurreição e uma
   jogada de cada tipo. Toda Q dos Bônus é o mesmo alvo. Até 12.
2. **Rollouts em etapas:** 96 por decisão; depois de cada etapa só a metade melhor segue. Uma jogada ruim custa pouco.
3. **Busca também na ordem do ataque e na reação**, com 3 rodadas de Ataque de horizonte.
4. **Rollout sem cópia** (`applyInPlace` e `liveView`, no motor): copiar o estado e a visão a cada passo custava mais da metade do tempo. O passo
   ficou cerca de 6 vezes mais rápido, com partidas idênticas. Só para quem é dono do estado e o descarta: servidor e mesa seguem no
   `applyAction`.
5. **A demora não entrega a mão:** quando só resta passar na reação, a busca gasta os mesmos rollouts e passa. Sem isso, a espera diria ao jogador
   que o bot tem um Ás ou um Reflect.

## Quebrar a Q só quando compensa (decisão do autor, 2026-12-23)

Forçar a quebra de 1 Q foi medido em sete cenários, com a Fortaleza de pé e a carta na mão, contra jogar livre. Nunca ajudou:

| Carta na mão | Quem joga | Quebrar já, em pontos de vitória |
| --- | --- | --- |
| Ás | `greedy` dos dois lados | −17,3 ± 2,8 |
| Ás | busca dos dois lados | −10,9 ± 5,3 |
| Ás | busca × quem persegue a Fortaleza | −5,0 ± 2,8 |
| Q (Sacrifício) | `greedy` dos dois lados | −3,3 ± 1,8 |
| Q (Sacrifício) | busca dos dois lados | −5,4 ± 6,3 |
| Q (Sacrifício) | busca × quem persegue a Fortaleza | −3,1 ± 3,0 |
| 2 Ases (Roubo S+) | `greedy` dos dois lados | −2,3 ± 3,2 |

O Roubo da Defesa leva a carta × 5 e ainda baixa a Defesa; tirar uma Q leva o multiplicador de 5 para 4 e, sozinho, raramente deixa o ataque passar.
Por isso não há regra especial para a Fortaleza: a busca quebra quando a simulação diz que vale. Os testes (`hard.test.ts`) prendem os três casos: quebra
a Q que ganha a partida, usa o Reflect que derruba as 4 e não gasta o Ás à toa.

## Medidas

Nas regras 21, mesmas sementes nos dois, com assentos trocados:

| Medida | Antes | Agora |
| --- | --- | --- |
| Contra o Médio (200 partidas, sementes do portão) | 71,5% | 88,0% |
| Contra um bot forte que persegue a Fortaleza (80 partidas) | 19% | 58% |
| Só as partidas em que ele fecha os 4 Q | 0 de 47 | 42% de 36 |

O adversário da Fortaleza é um bot de laboratório: põe toda Q nos Bônus assim que pode e, no resto, joga com a busca nova (48 rollouts). Ele não
está no repositório. O portão completo, com o tempo por decisão (p95 de 130 ms), está em `packages/sim/reports/dificil.md`.

## Tentado e descartado

- Horizonte maior (4 e 5 rodadas de Ataque): 78% contra o `greedy`, pior que os 82% do horizonte de 2 e 3 na mesma medida.
- Avaliação aprendida por regressão (23 pesos): igual à de hoje (vida e mesa), com mais uma tabela para manter a cada regra nova.
- O dobro de rollouts sem a busca na ordem e na reação: não melhorou.

## Fica para depois

- O tempo num celular de verdade não foi medido. O portão aceita p95 até 300 ms no Node, e um celular modesto é de 3 a 5 vezes mais lento.
