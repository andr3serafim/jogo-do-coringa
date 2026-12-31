# Portão do Difícil

**Veredito da rodada 2, a mais recente: APROVADO.** (a) 85.5% (limiar 58.0%), (b) 89.5% (limiar 65.0%), p95 91 ms (limiar 300 ms).

## Como foi medido

- Config: a padrão, `makeConfig()`: `{"hp":500,"rowLimit":8,"buffLimit":4,"cardsPerEquip":4,"exodiaGuard":4,"resurrectMinRounds":3,"deck":{"numericCopies":8,"faceCopies":6,"aceCopies":8},"initiativeChoice":true,"wildJokers":true,"defenseHealGuard":2,"specialLimit":{"max":4,"penalty":"RETURN"},"resurrectOnQuad":true,"resurrectSameTurn":true,"stealBuffed":true,"keepAttackOnEmptyDefense":true,"initiativeBuffCap":true,"superSteal":true,"reflectBreaksDefenseBuffs":true,"defendChoice":true,"kingReactionAnyTarget":true,"luckSlot":true,"openingSpecials":true,"openingOnePerKind":true,"openingWild":true,"extraDraw":true,"extraDrawFromEquip":true,"extraDrawWindow":true,"lifeSteal":{"base":20,"perKing":10}}`.
- Sementes: `dificil-0 … dificil-99` (100 sementes), cada uma jogada duas vezes com os assentos trocados: 200 partidas por medida. O mesmo monte e a mesma iniciativa sorteada em cada par: o bot medido fica com a iniciativa em exatamente uma das duas.
- Bots da rodada 2 (os `HARD_DEFAULTS` e o `EASY_BLUNDER` de então): Difícil `{"rollouts":96,"maxCandidates":12,"horizon":{"EQUIP":2,"ORDER_CHOICE":3,"ATTACK_MAIN":3,"REACTION":3}}`; Fácil erra com probabilidade `0.7`.
- Máquina: Node v24.24.0, linux x64, Intel(R) Xeon(R) Processor @ 2.30GHz (4 núcleos). O tempo por decisão depende dela.
- Pontuação: vitória 1, derrota ou partida sem fim 0. Erro-padrão (EP) da taxa: sqrt(p(1−p)/n), com as partidas tratadas como independentes; a margem diz a quantos EP a taxa está do limiar. O veredito usa só os limiares.
- Tempo por decisão: do Difícil, nas partidas de (a), só nas decisões com 2 ou mais ações legais (as de uma ação só são instantâneas e puxariam o p95 para baixo). Mede a ação inteira de um passo (visão, ações legais, busca, motor). Percentil pelo posto mais próximo. O limiar vale para todas as fases; a segunda linha da tabela mostra só as fases em que há busca, que são as que o jogador espera.

## Resultado

| Medida | Valor | EP | Limiar | Margem | Passa |
| --- | --- | --- | --- | --- | --- |
| (a) hard × greedy: pontuação do hard | 85.5% | 2.5% | ≥ 58.0% | 11.0 EP | sim |
| (b) greedy × easy: pontuação do greedy | 89.5% | 2.2% | ≥ 65.0% | 11.3 EP | sim |
| (c) p95 do tempo por decisão do hard | 91 ms |  | ≤ 300 ms |  | sim |

- (a) hard: vitórias/derrotas/sem fim 171/29/0; com a iniciativa 84.0% (100 partidas), sem ela 87.0% (100).
- (b) greedy: vitórias/derrotas/sem fim 179/21/0; com a iniciativa 89.0% (100 partidas), sem ela 90.0% (100).

### Tempo por decisão do hard

| Decisões com 2 ou mais ações | Nº | p50 | p95 | Máx |
| --- | --- | --- | --- | --- |
| todas as fases | 7611 | 47 ms | 91 ms | 365 ms |
| só as fases com busca (EQUIP, ORDER_CHOICE, ATTACK_MAIN, REACTION) | 6990 | 49 ms | 93 ms | 365 ms |

## Rodadas

| Rodada | O que mudou | Rollouts por decisão | Candidatas (máx.) | Horizonte | Fácil (erro) | (a) | (b) | p95 | Veredito |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | inicial | 96 | 12 | EQUIP 2, ORDER_CHOICE 3, ATTACK_MAIN 3, REACTION 3 | 0.70 | 85.5% ± 2.5% | 89.5% ± 2.2% | 76 ms | aprovado |
| 2 | robôs lançam efeitos | 96 | 12 | EQUIP 2, ORDER_CHOICE 3, ATTACK_MAIN 3, REACTION 3 | 0.70 | 85.5% ± 2.5% | 89.5% ± 2.2% | 91 ms | aprovado |

Horizonte: por fase da decisão, as rodadas de Ataque que terminam no rollout, contando a atual quando a decisão é na fase principal do Ataque; a fase que não consta não busca (vale a escolha do greedy). Fácil (erro): o `EASY_BLUNDER`, a chance de jogar uma ação legal qualquer em vez da escolha do greedy.

## Por que estes valores

A rodada 1 já aprovou os três limiares; nenhum ajuste foi necessário. Rodada 2 (robôs lançam efeitos): o Difícil igual ao da rodada 1; aprovou os três limiares.

Para medir de novo (leva alguns minutos): `pnpm sim:dificil --ajuste "<o que mudou>"` acrescenta uma rodada a este relatório; `pnpm sim:dificil --recomecar` joga o histórico fora e mede do zero. Sem uma das duas, o script se recusa a sobrescrever este relatório.
