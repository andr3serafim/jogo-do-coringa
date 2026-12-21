# Calibração do simulador

1000 partidas por série; sementes pareadas entre variantes.

## Séries base (config padrão)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Juízo Final | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 7–13–24 · 29 · 67 | 49.6% | 4.5% | 67.1% | 1.32 · 3 · 9 · 17.4% | 100.0% | 0.0% (0.0%) | 2/4 |
| random × random | 16–38–71 · 84 · 157 | 49.0% | 27.9% | 70.9% | 1.45 · 4 · 10 · 20.2% | 100.0% | 0.0% (0.0%) | 1/4 |
| turtle × greedy | 8–19–36 · 47 · 200 | 47.7% | 14.1% | 74.3% | 1.36 · 3 · 8 · 18.5% | 97.8% | 2.2% (1.3%) | 1/4 |

### Metas — greedy × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 13 | 8–14 | sim |
| Vitória de quem começa com a iniciativa | 49.6% | 45–55% | sim |
| Juízo Final | 4.5% | 1–3% | NÃO |
| Fallen is Back | 67.1% | 10–25% | NÃO |

### Metas — random × random

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 38 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 49.0% | 45–55% | sim |
| Juízo Final | 27.9% | 1–3% | NÃO |
| Fallen is Back | 70.9% | 10–25% | NÃO |

### Metas — turtle × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 19 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 47.7% | 45–55% | sim |
| Juízo Final | 14.1% | 1–3% | NÃO |
| Fallen is Back | 74.3% | 10–25% | NÃO |

### Uso das mecânicas (média por partida)

| Série | BuffPlayed | GuardPlayed | TrapUsed | Sacrificed | ReflectPlayed | ReflectTriggered | ReflectCanceled | Resurrected | HandLimitPenalty | InitiativeCapPenalty | CardStolen | BuffStolen | StealDamage | Healed | DevastationCast | RowDevastated | DevastationCanceled | QuadFormed | AbsoluteAttack | AbsoluteDefenseStarted | GuardBroken |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 9.92 | 5.75 | 3.86 | 2.33 | 0.10 | 0.10 | 0 | 1.32 | 7.39 | 0 | 7.44 | 0.10 | 7.44 | 8.95 | 0.27 | 0.27 | 0 | 1.65 | 0.19 | 0.26 | 4.31 |
| random × random | 19.75 | 12.84 | 9.72 | 8.49 | 0.40 | 0.39 | 0.00 | 1.45 | 47.22 | 0 | 20.86 | 0.29 | 20.86 | 32.28 | 0.18 | 0.18 | 0 | 1.85 | 0.52 | 0.57 | 9.28 |
| turtle × greedy | 11.48 | 7.01 | 4.61 | 2.87 | 0.13 | 0.13 | 0 | 1.36 | 22.90 | 0 | 9.19 | 0.10 | 9.19 | 11.98 | 0.32 | 0.32 | 0 | 1.82 | 0.24 | 0.41 | 4.75 |

## Regras novas liga/desliga (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Juízo Final | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok | 1º escolhido |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| padrão | 7–13–24 · 29 · 67 | 49.6% | 4.5% | 67.1% | 1.32 · 3 · 9 · 17.4% | 100.0% | 0.0% (0.0%) | 2/4 | 74.6% |
| sem Escolha da iniciativa | 7–12–23 · 28 · 66 | 51.0% | 2.2% | 68.0% | 1.40 · 3 · 11 · 19.4% | 100.0% | 0.0% (0.0%) | 3/4 | n/a |
| sem Coringas Selvagens | 7–13–24 · 29 · 75 | 52.2% | 6.6% | 70.2% | 1.34 · 3 · 8 · 17.2% | 100.0% | 0.0% (0.0%) | 2/4 | 75.7% |
| sem a Ressurreição da quadra | 7–13–25 · 30 · 54 | 50.8% | 4.5% | 67.7% | 1.04 · 3 · 8 · 10.9% | 100.0% | 0.0% (0.0%) | 2/4 | 74.0% |
| sem o Slot da Sorte | 7–13–25 · 29 · 67 | 49.5% | 4.5% | 67.1% | 1.32 · 3 · 9 · 17.7% | 100.0% | 0.0% (0.0%) | 2/4 | 74.4% |

## Turtle na mesma situação (desenho pareado)

O Equipar só permite trocar/descartar com as duas fileiras cheias: com a Defesa cheia, a numérica vai para o Ataque à força. A própria regra já limita a tartaruga.

| Vantagem | Ramos | Líder turtle | Líder greedy | Diferença | Meta (≤ 0) | Fins do turtle |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 1000 | 26.4% | 54.3% | -27.9% | sim | {"UNFINISHED":23,"LOSS":713,"EXODIA":57,"HP":207} |
| 20 | 1000 | 26.6% | 58.6% | -32.0% | sim | {"UNFINISHED":25,"LOSS":709,"EXODIA":56,"HP":210} |

## Escolha da ordem (contrafactual)

| Pontos | Decisivos | 1º melhor (entre decisivos) | Diferença média | Tamanho médio (decisivos) | Greedy escolhe 1º (info) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 11.5% | 91.3% | 7.7% | 37.8% | 83.0% | NÃO |

## Varredura (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Juízo Final | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hp 300 | 4–8–16 · 20 · 33 | 49.7% | 1.6% | 45.1% | 0.65 · 2 · 8 · 4.5% | 100.0% | 0.0% (0.0%) | 3/4 |
| hp 400 | 6–10–21 · 24 · 45 | 48.1% | 3.0% | 57.3% | 0.96 · 2 · 8 · 9.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 600 | 8–16–31 · 36 · 72 | 47.6% | 8.0% | 75.9% | 1.70 · 4 · 10 · 24.5% | 100.0% | 0.0% (0.0%) | 1/4 |
| hp 800 | 10–21–40 · 45 · 78 | 48.2% | 13.5% | 86.2% | 2.43 · 5 · 11 · 42.1% | 100.0% | 0.0% (0.0%) | 1/4 |
| fileira 6 | 8–17–32 · 36 · 82 | 48.0% | 8.5% | 61.1% | 1.02 · 3 · 7 · 10.8% | 100.0% | 0.0% (0.0%) | 1/4 |
| fileira 7 | 7–16–29 · 34 · 75 | 50.4% | 6.2% | 67.6% | 1.26 · 3 · 8 · 16.1% | 100.0% | 0.0% (0.0%) | 1/4 |
| fileira 9 | 6–11–22 · 26 · 49 | 49.8% | 3.9% | 70.0% | 1.35 · 3 · 7 · 16.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 10 | 6–10–21 · 24 · 74 | 49.4% | 2.9% | 70.0% | 1.36 · 3 · 14 · 17.5% | 100.0% | 0.0% (0.0%) | 3/4 |
| 6 Ás | 7–12–24 · 28 · 42 | 52.0% | 6.4% | 69.7% | 1.30 · 3 · 7 · 16.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| 4 de cada figura | 7–17–30 · 36 · 53 | 48.4% | 1.0% | 84.9% | 2.13 · 4 · 11 · 36.4% | 100.0% | 0.0% (0.0%) | 2/4 |
| 8 de cada figura | 6–11–22 · 25 · 200 | 51.7% | 7.4% | 55.8% | 0.86 · 2 · 6 · 7.8% | 99.7% | 0.3% (0.3%) | 2/4 |
| 6 de cada numérica | 7–12–22 · 25 · 38 | 49.2% | 5.5% | 49.9% | 0.67 · 2 · 5 · 4.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| 7 de cada numérica | 7–13–23 · 26 · 49 | 47.3% | 5.6% | 60.9% | 1.05 · 3 · 7 · 11.1% | 100.0% | 0.0% (0.0%) | 2/4 |

