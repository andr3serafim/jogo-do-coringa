# Calibração do simulador

1000 partidas por série; sementes pareadas entre variantes.

## Séries base (config padrão)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 7–13–24 · 28 · 65 | 49.5% | 1.2% | 76.1% | 2.08 · 5 · 15 · 29.8% | 100.0% | 0.0% (0.0%) | 3/4 |
| random × random | 12–20–38 · 44 · 70 | 48.2% | 12.0% | 62.7% | 1.38 · 3 · 10 · 19.6% | 100.0% | 0.0% (0.0%) | 1/4 |
| turtle × greedy | 9–19–42 · 51 · 135 | 48.7% | 5.7% | 84.9% | 3.56 · 8 · 23 · 50.2% | 100.0% | 0.0% (0.0%) | 1/4 |

### Metas — greedy × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 13 | 8–14 | sim |
| Vitória de quem começa com a iniciativa | 49.5% | 45–55% | sim |
| Exódia | 1.2% | 1–3% | sim |
| Fallen is Back | 76.1% | 10–25% | NÃO |

### Metas — random × random

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 20 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 48.2% | 45–55% | sim |
| Exódia | 12.0% | 1–3% | NÃO |
| Fallen is Back | 62.7% | 10–25% | NÃO |

### Metas — turtle × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 19 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 48.7% | 45–55% | sim |
| Exódia | 5.7% | 1–3% | NÃO |
| Fallen is Back | 84.9% | 10–25% | NÃO |

### Uso das mecânicas (média por partida)

| Série | BuffPlayed | GuardPlayed | TrapUsed | Sacrificed | ReflectPlayed | ReflectTriggered | ReflectCanceled | Resurrected | HandLimitPenalty | InitiativeCapPenalty | CardStolen | StealDamage | Healed | DevastationCast | RowDevastated | DevastationCanceled | QuadFormed | AbsoluteAttack | AbsoluteDefenseStarted | GuardBroken |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 10.52 | 6.40 | 3.79 | 2.79 | 0.12 | 0.12 | 0 | 2.08 | 0.12 | 0 | 9.45 | 9.45 | 10.28 | 0.41 | 0.41 | 0 | 2.12 | 0.27 | 0.31 | 5.10 |
| random × random | 14.54 | 9.06 | 7.97 | 5.36 | 0.67 | 0.67 | 0.00 | 1.38 | 1.44 | 0 | 13.60 | 13.60 | 18.02 | 0.14 | 0.14 | 0 | 1.40 | 0.24 | 0.36 | 6.05 |
| turtle × greedy | 14.60 | 10.42 | 7.16 | 4.20 | 0.25 | 0.25 | 0 | 3.56 | 1.06 | 0 | 14.78 | 14.78 | 17.99 | 0.56 | 0.56 | 0 | 3.65 | 0.48 | 0.64 | 7.08 |

## Regras novas liga/desliga (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok | 1º escolhido |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| padrão | 7–13–24 · 28 · 65 | 49.5% | 1.2% | 76.1% | 2.08 · 5 · 15 · 29.8% | 100.0% | 0.0% (0.0%) | 3/4 | 32.4% |
| sem Escolha da iniciativa | 7–13–25 · 30 · 55 | 48.2% | 1.3% | 76.0% | 2.15 · 5 · 13 · 32.1% | 100.0% | 0.0% (0.0%) | 3/4 | n/a |
| sem Coringas Selvagens | 7–12–24 · 29 · 66 | 49.6% | 2.6% | 75.5% | 2.06 · 5 · 14 · 32.2% | 100.0% | 0.0% (0.0%) | 3/4 | 30.3% |
| sem a Ressurreição da quadra | 7–13–24 · 29 · 60 | 51.0% | 1.4% | 76.1% | 1.61 · 4 · 11 · 23.5% | 100.0% | 0.0% (0.0%) | 3/4 | 32.6% |

## Turtle na mesma situação (desenho pareado)

O Equipar só permite trocar/descartar com as duas fileiras cheias: com a Defesa cheia, a numérica vai para o Ataque à força. A própria regra já limita a tartaruga.

| Vantagem | Ramos | Líder turtle | Líder greedy | Diferença | Meta (≤ 0) | Fins do turtle |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 999 | 36.5% | 58.0% | -21.4% | sim | {"HP":322,"LOSS":634,"EXODIA":43} |
| 20 | 999 | 37.9% | 57.9% | -19.9% | sim | {"HP":333,"LOSS":620,"EXODIA":46} |

## Escolha da ordem (contrafactual)

| Pontos | Decisivos | 1º melhor (entre decisivos) | Diferença média | Tamanho médio (decisivos) | Greedy escolhe 1º (info) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 6.0% | 66.7% | 0.0% | 32.3% | 28.5% | NÃO |

## Varredura (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hp 300 | 4–8–16 · 19 · 53 | 49.9% | 0.6% | 50.5% | 0.97 · 3 · 12 · 10.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 400 | 6–10–20 · 25 · 54 | 49.5% | 0.8% | 63.9% | 1.49 · 4 · 13 · 20.3% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 600 | 8–15–27 · 31 · 54 | 48.9% | 1.8% | 82.5% | 2.59 · 6 · 17 · 39.5% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 800 | 10–19–34 · 41 · 84 | 48.8% | 2.4% | 90.3% | 3.67 · 8 · 22 · 56.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 6 | 9–16–29 · 34 · 99 | 51.5% | 2.4% | 65.9% | 1.51 · 4 · 10 · 22.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 7 | 7–14–26 · 31 · 77 | 52.8% | 2.5% | 71.4% | 1.81 · 4 · 12 · 27.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 9 | 6–11–23 · 28 · 54 | 51.6% | 1.6% | 75.4% | 2.28 · 5 · 18 · 34.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 10 | 6–11–23 · 26 · 45 | 50.8% | 1.3% | 75.8% | 2.40 · 6 · 23 · 35.8% | 100.0% | 0.0% (0.0%) | 3/4 |
| 6 Ás | 7–12–24 · 28 · 66 | 49.1% | 2.3% | 75.6% | 2.03 · 5 · 14 · 32.2% | 100.0% | 0.0% (0.0%) | 3/4 |
| 4 de cada figura | 7–14–26 · 30 · 60 | 51.2% | 0.4% | 84.9% | 3.07 · 7 · 18 · 46.5% | 100.0% | 0.0% (0.0%) | 2/4 |
| 8 de cada figura | 7–12–23 · 27 · 50 | 49.9% | 4.6% | 69.9% | 1.59 · 4 · 11 · 22.6% | 100.0% | 0.0% (0.0%) | 2/4 |
| 6 de cada numérica | 7–13–23 · 27 · 45 | 47.9% | 1.2% | 60.3% | 1.30 · 3 · 10 · 18.9% | 100.0% | 0.0% (0.0%) | 3/4 |
| 7 de cada numérica | 7–13–24 · 28 · 47 | 51.4% | 1.4% | 72.8% | 1.80 · 4 · 14 · 26.9% | 100.0% | 0.0% (0.0%) | 3/4 |

