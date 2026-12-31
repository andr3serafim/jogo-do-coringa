# Calibração do simulador

1000 partidas por série; sementes pareadas entre variantes.

## Séries base (config padrão)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Juízo Final | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 6–14–25 · 29 · 60 | 48.8% | 6.5% | 72.7% | 1.35 · 3 · 8 · 17.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| random × random | 16–36–70 · 82 · 158 | 46.2% | 15.9% | 74.3% | 1.58 · 4 · 11 · 22.9% | 100.0% | 0.0% (0.0%) | 1/4 |
| turtle × greedy | 8–18–30 · 35 · 200 | 51.0% | 16.3% | 75.5% | 1.30 · 3 · 8 · 17.3% | 99.5% | 0.5% (0.2%) | 1/4 |

### Metas — greedy × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 14 | 8–14 | sim |
| Vitória de quem começa com a iniciativa | 48.8% | 45–55% | sim |
| Juízo Final | 6.5% | 1–3% | NÃO |
| Fallen is Back | 72.7% | 10–25% | NÃO |

### Metas — random × random

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 36 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 46.2% | 45–55% | sim |
| Juízo Final | 15.9% | 1–3% | NÃO |
| Fallen is Back | 74.3% | 10–25% | NÃO |

### Metas — turtle × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 18 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 51.0% | 45–55% | sim |
| Juízo Final | 16.3% | 1–3% | NÃO |
| Fallen is Back | 75.5% | 10–25% | NÃO |

### Uso das mecânicas (média por partida)

| Série | BuffPlayed | GuardPlayed | TrapUsed | Sacrificed | ReflectPlayed | ReflectTriggered | ReflectCanceled | Resurrected | HandLimitPenalty | InitiativeCapPenalty | CardStolen | BuffStolen | StealDamage | Healed | DevastationCast | RowDevastated | DevastationCanceled | QuadFormed | AbsoluteAttack | AbsoluteDefenseStarted | GuardBroken |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 10.22 | 5.92 | 3.95 | 2.25 | 0.09 | 0.09 | 0 | 1.35 | 6.01 | 0 | 6.98 | 0.13 | 6.98 | 8.53 | 0.15 | 0.15 | 0 | 1.67 | 0.18 | 0.29 | 4.22 |
| random × random | 18.32 | 11.02 | 9.22 | 7.37 | 0.30 | 0.30 | 0 | 1.58 | 41.77 | 0 | 19.77 | 0.28 | 19.77 | 28.54 | 0.15 | 0.15 | 0 | 2.04 | 0.38 | 0.51 | 8.17 |
| turtle × greedy | 11.03 | 6.83 | 4.26 | 2.52 | 0.10 | 0.10 | 0 | 1.30 | 13.68 | 0 | 7.72 | 0.12 | 7.72 | 10.44 | 0.15 | 0.15 | 0 | 1.75 | 0.21 | 0.47 | 4.42 |

## Regras novas liga/desliga (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Juízo Final | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok | 1º escolhido |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| padrão | 6–14–25 · 29 · 60 | 48.8% | 6.5% | 72.7% | 1.35 · 3 · 8 · 17.2% | 100.0% | 0.0% (0.0%) | 2/4 | 69.4% |
| sem Escolha da iniciativa | 6–13–26 · 30 · 50 | 49.4% | 3.0% | 75.1% | 1.59 · 4 · 8 · 24.4% | 100.0% | 0.0% (0.0%) | 2/4 | n/a |
| sem Coringas Selvagens | 7–14–25 · 29 · 46 | 48.3% | 9.3% | 73.2% | 1.43 · 3 · 8 · 19.3% | 100.0% | 0.0% (0.0%) | 2/4 | 68.9% |
| sem a Ressurreição da quadra | 6–14–25 · 28 · 42 | 50.6% | 6.9% | 72.2% | 1.04 · 3 · 8 · 11.3% | 100.0% | 0.0% (0.0%) | 2/4 | 69.1% |
| sem o Slot da Sorte | 6–14–25 · 29 · 60 | 49.3% | 6.2% | 72.7% | 1.36 · 3 · 7 · 17.4% | 100.0% | 0.0% (0.0%) | 2/4 | 69.6% |

## Turtle na mesma situação (desenho pareado)

O Equipar só permite trocar/descartar com as duas fileiras cheias: com a Defesa cheia, a numérica vai para o Ataque à força. A própria regra já limita a tartaruga.

| Vantagem | Ramos | Líder turtle | Líder greedy | Diferença | Meta (≤ 0) | Fins do turtle |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 1000 | 35.1% | 51.7% | -16.6% | sim | {"HP":271,"LOSS":644,"EXODIA":80,"UNFINISHED":5} |
| 20 | 1000 | 34.9% | 54.3% | -19.4% | sim | {"HP":267,"LOSS":646,"EXODIA":82,"UNFINISHED":5} |

## Escolha da ordem (contrafactual)

| Pontos | Decisivos | 1º melhor (entre decisivos) | Diferença média | Tamanho médio (decisivos) | Greedy escolhe 1º (info) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 13.5% | 88.9% | 7.9% | 36.8% | 79.0% | NÃO |

## Varredura (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Juízo Final | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hp 300 | 4–8–16 · 19 · 31 | 48.0% | 2.4% | 50.8% | 0.73 · 2 · 5 · 5.6% | 100.0% | 0.0% (0.0%) | 3/4 |
| hp 400 | 5–11–21 · 24 · 39 | 48.9% | 4.6% | 62.4% | 1.03 · 3 · 5 · 11.0% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 600 | 7–16–28 · 34 · 65 | 49.8% | 9.7% | 79.3% | 1.68 · 4 · 10 · 25.7% | 100.0% | 0.0% (0.0%) | 1/4 |
| hp 800 | 10–21–37 · 42 · 71 | 47.7% | 17.0% | 87.6% | 2.22 · 4 · 11 · 36.8% | 100.0% | 0.0% (0.0%) | 1/4 |
| fileira 6 | 8–17–31 · 36 · 63 | 47.9% | 9.9% | 56.8% | 0.90 · 2 · 7 · 8.4% | 100.0% | 0.0% (0.0%) | 1/4 |
| fileira 7 | 7–16–27 · 31 · 56 | 47.7% | 7.8% | 66.6% | 1.18 · 3 · 9 · 14.0% | 100.0% | 0.0% (0.0%) | 1/4 |
| fileira 9 | 6–12–23 · 26 · 42 | 47.4% | 6.7% | 75.1% | 1.45 · 3 · 8 · 18.8% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 10 | 5–11–21 · 23 · 46 | 49.9% | 5.2% | 77.4% | 1.52 · 3 · 8 · 20.3% | 100.0% | 0.0% (0.0%) | 2/4 |
| 6 Ás | 6–13–24 · 29 · 52 | 49.7% | 7.2% | 73.2% | 1.35 · 3 · 7 · 17.4% | 100.0% | 0.0% (0.0%) | 2/4 |
| 4 de cada figura | 7–17–29 · 33 · 49 | 46.7% | 1.3% | 83.9% | 2.02 · 4 · 10 · 33.3% | 100.0% | 0.0% (0.0%) | 2/4 |
| 8 de cada figura | 6–11–21 · 23 · 53 | 49.3% | 9.7% | 58.4% | 0.88 · 2 · 7 · 7.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| 6 de cada numérica | 6–12–21 · 24 · 37 | 47.4% | 7.6% | 51.5% | 0.71 · 2 · 5 · 4.3% | 100.0% | 0.0% (0.0%) | 2/4 |
| 7 de cada numérica | 6–13–23 · 26 · 36 | 47.9% | 7.6% | 64.9% | 1.10 · 3 · 6 · 12.5% | 100.0% | 0.0% (0.0%) | 2/4 |

