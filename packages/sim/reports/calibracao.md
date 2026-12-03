# Calibração do simulador

1000 partidas por série; sementes pareadas entre variantes.

## Séries base (config padrão)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 7–12–23 · 27 · 51 | 50.7% | 1.2% | 74.7% | 1.96 · 5 · 14 · 29.0% | 100.0% | 0.0% (0.0%) | 3/4 |
| random × random | 11–20–38 · 43 · 73 | 50.3% | 12.0% | 61.3% | 1.26 · 3 · 10 · 17.3% | 100.0% | 0.0% (0.0%) | 1/4 |
| turtle × greedy | 9–19–43 · 54 · 144 | 50.3% | 5.6% | 85.0% | 3.66 · 8 · 24 · 50.6% | 100.0% | 0.0% (0.0%) | 1/4 |

### Metas — greedy × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 12 | 8–14 | sim |
| Vitória de quem começa com a iniciativa | 50.7% | 45–55% | sim |
| Exódia | 1.2% | 1–3% | sim |
| Fallen is Back | 74.7% | 10–25% | NÃO |

### Metas — random × random

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 20 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 50.3% | 45–55% | sim |
| Exódia | 12.0% | 1–3% | NÃO |
| Fallen is Back | 61.3% | 10–25% | NÃO |

### Metas — turtle × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 19 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 50.3% | 45–55% | sim |
| Exódia | 5.6% | 1–3% | NÃO |
| Fallen is Back | 85.0% | 10–25% | NÃO |

### Uso das mecânicas (média por partida)

| Série | BuffPlayed | GuardPlayed | TrapUsed | Sacrificed | ReflectPlayed | ReflectTriggered | ReflectCanceled | Resurrected | HandLimitPenalty | InitiativeCapPenalty | CardStolen | BuffStolen | StealDamage | Healed | DevastationCast | RowDevastated | DevastationCanceled | QuadFormed | AbsoluteAttack | AbsoluteDefenseStarted | GuardBroken |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 10.25 | 6.20 | 3.56 | 2.71 | 0.12 | 0.12 | 0 | 1.96 | 0.12 | 0 | 8.81 | 0.21 | 8.81 | 9.52 | 0.40 | 0.40 | 0 | 2.00 | 0.24 | 0.29 | 4.96 |
| random × random | 14.42 | 8.94 | 7.87 | 5.22 | 0.66 | 0.65 | 0.00 | 1.26 | 1.39 | 0 | 13.28 | 0.10 | 13.28 | 17.53 | 0.13 | 0.13 | 0 | 1.29 | 0.24 | 0.33 | 6.08 |
| turtle × greedy | 14.76 | 10.49 | 7.20 | 4.36 | 0.24 | 0.24 | 0 | 3.66 | 1.05 | 0 | 14.39 | 0.24 | 14.39 | 17.57 | 0.56 | 0.56 | 0 | 3.75 | 0.45 | 0.66 | 7.16 |

## Regras novas liga/desliga (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok | 1º escolhido |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| padrão | 7–12–23 · 27 · 51 | 50.7% | 1.2% | 74.7% | 1.96 · 5 · 14 · 29.0% | 100.0% | 0.0% (0.0%) | 3/4 | 32.9% |
| sem Escolha da iniciativa | 7–13–25 · 30 · 60 | 47.4% | 1.5% | 75.5% | 2.14 · 5 · 13 · 32.6% | 100.0% | 0.0% (0.0%) | 3/4 | n/a |
| sem Coringas Selvagens | 7–12–24 · 28 · 57 | 50.7% | 2.2% | 76.2% | 2.04 · 5 · 15 · 32.0% | 100.0% | 0.0% (0.0%) | 3/4 | 30.6% |
| sem a Ressurreição da quadra | 7–12–23 · 27 · 43 | 50.1% | 0.9% | 74.7% | 1.51 · 4 · 8 · 22.1% | 100.0% | 0.0% (0.0%) | 2/4 | 32.4% |

## Turtle na mesma situação (desenho pareado)

O Equipar só permite trocar/descartar com as duas fileiras cheias: com a Defesa cheia, a numérica vai para o Ataque à força. A própria regra já limita a tartaruga.

| Vantagem | Ramos | Líder turtle | Líder greedy | Diferença | Meta (≤ 0) | Fins do turtle |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 999 | 37.0% | 56.5% | -19.4% | sim | {"EXODIA":45,"LOSS":629,"HP":325} |
| 20 | 999 | 37.8% | 58.3% | -20.4% | sim | {"EXODIA":44,"LOSS":621,"HP":334} |

## Escolha da ordem (contrafactual)

| Pontos | Decisivos | 1º melhor (entre decisivos) | Diferença média | Tamanho médio (decisivos) | Greedy escolhe 1º (info) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 5.5% | 27.3% | -1.9% | 34.7% | 27.0% | NÃO |

## Varredura (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hp 300 | 4–8–15 · 18 · 35 | 50.2% | 0.6% | 50.6% | 0.95 · 3 · 9 · 10.5% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 400 | 6–10–20 · 24 · 42 | 50.7% | 1.0% | 63.7% | 1.43 · 4 · 13 · 19.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| hp 600 | 8–14–27 · 31 · 74 | 50.3% | 1.8% | 80.8% | 2.52 · 6 · 18 · 38.8% | 100.0% | 0.0% (0.0%) | 3/4 |
| hp 800 | 10–19–34 · 38 · 80 | 50.0% | 2.6% | 89.0% | 3.54 · 8 · 24 · 55.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 6 | 9–16–29 · 34 · 68 | 51.8% | 1.9% | 65.1% | 1.45 · 4 · 11 · 21.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 7 | 7–14–26 · 31 · 79 | 52.6% | 1.7% | 71.3% | 1.81 · 5 · 15 · 26.0% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 9 | 6–11–22 · 27 · 48 | 51.8% | 1.3% | 75.1% | 2.18 · 5 · 14 · 32.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 10 | 6–11–21 · 26 · 67 | 49.5% | 2.0% | 75.6% | 2.28 · 6 · 15 · 34.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| 6 Ás | 7–12–23 · 28 · 56 | 49.9% | 2.1% | 76.3% | 1.99 · 5 · 15 · 31.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| 4 de cada figura | 7–13–27 · 31 · 73 | 51.1% | 0.4% | 84.7% | 3.00 · 7 · 20 · 46.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| 8 de cada figura | 7–12–23 · 27 · 48 | 49.2% | 4.2% | 69.3% | 1.61 · 4 · 11 · 21.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| 6 de cada numérica | 7–13–23 · 28 · 52 | 49.6% | 1.4% | 61.0% | 1.27 · 3 · 9 · 17.2% | 100.0% | 0.0% (0.0%) | 3/4 |
| 7 de cada numérica | 7–13–23 · 29 · 58 | 52.3% | 1.2% | 71.5% | 1.75 · 4 · 12 · 25.7% | 100.0% | 0.0% (0.0%) | 3/4 |

