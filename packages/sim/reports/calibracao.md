# Calibração do simulador

1000 partidas por série; sementes pareadas entre variantes.

## Séries base (config padrão)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 7–13–23 · 28 · 60 | 51.1% | 1.4% | 75.6% | 2.07 · 5 · 15 · 30.1% | 100.0% | 0.0% (0.0%) | 3/4 |
| random × random | 11–20–36 · 42 · 74 | 47.6% | 11.8% | 61.2% | 1.25 · 3 · 9 · 17.5% | 100.0% | 0.0% (0.0%) | 1/4 |
| turtle × greedy | 8–19–42 · 52 · 121 | 49.6% | 7.2% | 85.4% | 3.46 · 8 · 28 · 49.2% | 100.0% | 0.0% (0.0%) | 1/4 |

### Metas — greedy × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 13 | 8–14 | sim |
| Vitória de quem começa com a iniciativa | 51.1% | 45–55% | sim |
| Exódia | 1.4% | 1–3% | sim |
| Fallen is Back | 75.6% | 10–25% | NÃO |

### Metas — random × random

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 20 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 47.6% | 45–55% | sim |
| Exódia | 11.8% | 1–3% | NÃO |
| Fallen is Back | 61.2% | 10–25% | NÃO |

### Metas — turtle × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 19 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 49.6% | 45–55% | sim |
| Exódia | 7.2% | 1–3% | NÃO |
| Fallen is Back | 85.4% | 10–25% | NÃO |

### Uso das mecânicas (média por partida)

| Série | BuffPlayed | GuardPlayed | TrapUsed | Sacrificed | ReflectPlayed | ReflectTriggered | ReflectCanceled | Resurrected | HandLimitPenalty | CardStolen | StealDamage | Healed | DevastationCast | RowDevastated | DevastationCanceled | QuadFormed | AbsoluteAttack | AbsoluteDefenseStarted | GuardBroken |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 10.46 | 6.32 | 3.70 | 2.73 | 0.11 | 0.11 | 0 | 2.07 | 0.12 | 9.34 | 9.34 | 10.08 | 0.41 | 0.41 | 0 | 2.12 | 0.28 | 0.32 | 5.05 |
| random × random | 14.41 | 8.84 | 7.86 | 5.14 | 0.61 | 0.61 | 0.00 | 1.25 | 1.32 | 13.07 | 13.07 | 17.40 | 0.15 | 0.15 | 0 | 1.27 | 0.31 | 0.37 | 5.82 |
| turtle × greedy | 14.59 | 10.39 | 6.98 | 4.16 | 0.23 | 0.23 | 0 | 3.46 | 1.02 | 14.64 | 14.64 | 17.80 | 0.55 | 0.55 | 0 | 3.54 | 0.56 | 0.64 | 7.00 |

## Regras novas liga/desliga (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok | 1º escolhido |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| padrão | 7–13–23 · 28 · 60 | 51.1% | 1.4% | 75.6% | 2.07 · 5 · 15 · 30.1% | 100.0% | 0.0% (0.0%) | 3/4 | 32.4% |
| sem Escolha da iniciativa | 7–13–24 · 29 · 48 | 47.9% | 1.2% | 75.1% | 2.12 · 5 · 13 · 31.7% | 100.0% | 0.0% (0.0%) | 3/4 | n/a |
| sem Coringas Selvagens | 7–12–23 · 28 · 73 | 50.1% | 2.8% | 75.1% | 2.06 · 5 · 19 · 30.8% | 100.0% | 0.0% (0.0%) | 3/4 | 30.4% |
| sem a Ressurreição da quadra | 7–13–24 · 28 · 81 | 52.9% | 1.1% | 75.6% | 1.60 · 4 · 20 · 22.9% | 100.0% | 0.0% (0.0%) | 3/4 | 32.3% |

## Turtle na mesma situação (desenho pareado)

O Equipar só permite trocar/descartar com as duas fileiras cheias: com a Defesa cheia, a numérica vai para o Ataque à força. A própria regra já limita a tartaruga.

| Vantagem | Ramos | Líder turtle | Líder greedy | Diferença | Meta (≤ 0) | Fins do turtle |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 999 | 35.9% | 57.1% | -21.1% | sim | {"HP":316,"LOSS":640,"EXODIA":43} |
| 20 | 999 | 38.3% | 57.2% | -18.8% | sim | {"HP":336,"LOSS":616,"EXODIA":47} |

## Escolha da ordem (contrafactual)

| Pontos | Decisivos | 1º melhor (entre decisivos) | Diferença média | Tamanho médio (decisivos) | Greedy escolhe 1º (info) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 8.5% | 58.8% | -0.4% | 30.9% | 28.5% | NÃO |

## Varredura (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hp 300 | 4–8–15 · 19 · 33 | 50.8% | 0.7% | 50.6% | 0.95 · 3 · 12 · 10.4% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 400 | 6–10–20 · 24 · 57 | 50.8% | 1.1% | 64.4% | 1.48 · 4 · 13 · 20.5% | 100.0% | 0.0% (0.0%) | 3/4 |
| hp 600 | 8–15–27 · 32 · 58 | 51.1% | 2.3% | 82.1% | 2.62 · 6 · 17 · 40.3% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 800 | 10–19–34 · 40 · 72 | 50.6% | 2.9% | 90.3% | 3.69 · 8 · 22 · 57.9% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 6 | 9–16–28 · 33 · 58 | 52.4% | 2.5% | 64.8% | 1.46 · 4 · 10 · 20.9% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 7 | 7–14–26 · 31 · 77 | 52.7% | 2.4% | 71.9% | 1.86 · 4 · 13 · 28.7% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 9 | 6–11–22 · 26 · 54 | 50.7% | 1.1% | 74.9% | 2.18 · 5 · 15 · 33.5% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 10 | 6–11–22 · 26 · 47 | 51.8% | 1.4% | 76.1% | 2.32 · 6 · 14 · 34.5% | 100.0% | 0.0% (0.0%) | 3/4 |
| 6 Ás | 7–12–23 · 28 · 73 | 49.6% | 2.5% | 75.1% | 2.03 · 5 · 18 · 30.5% | 100.0% | 0.0% (0.0%) | 3/4 |
| 4 de cada figura | 7–13–26 · 31 · 60 | 50.5% | 0.4% | 84.8% | 2.99 · 7 · 18 · 44.9% | 100.0% | 0.0% (0.0%) | 2/4 |
| 8 de cada figura | 7–12–23 · 26 · 74 | 48.5% | 3.3% | 69.0% | 1.56 · 4 · 11 · 20.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| 6 de cada numérica | 7–13–23 · 27 · 46 | 48.2% | 1.0% | 60.7% | 1.30 · 3 · 10 · 19.0% | 100.0% | 0.0% (0.0%) | 3/4 |
| 7 de cada numérica | 7–13–24 · 27 · 42 | 50.8% | 1.7% | 70.7% | 1.75 · 4 · 14 · 26.2% | 100.0% | 0.0% (0.0%) | 3/4 |

