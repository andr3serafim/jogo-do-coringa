# Calibração do simulador

1000 partidas por série; sementes pareadas entre variantes.

## Séries base (config padrão)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 7–13–25 · 29 · 60 | 50.0% | 1.0% | 78.1% | 2.22 · 5 · 15 · 32.4% | 100.0% | 0.0% (0.0%) | 3/4 |
| random × random | 11–21–38 · 43 · 75 | 47.3% | 13.3% | 62.5% | 1.28 · 3 · 10 · 17.5% | 100.0% | 0.0% (0.0%) | 1/4 |
| turtle × greedy | 9–20–42 · 51 · 109 | 49.8% | 6.3% | 85.1% | 3.62 · 8 · 23 · 51.1% | 100.0% | 0.0% (0.0%) | 1/4 |

### Metas — greedy × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 13 | 8–14 | sim |
| Vitória de quem começa com a iniciativa | 50.0% | 45–55% | sim |
| Exódia | 1.0% | 1–3% | sim |
| Fallen is Back | 78.1% | 10–25% | NÃO |

### Metas — random × random

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 21 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 47.3% | 45–55% | sim |
| Exódia | 13.3% | 1–3% | NÃO |
| Fallen is Back | 62.5% | 10–25% | NÃO |

### Metas — turtle × greedy

| Métrica | Valor | Meta | Ok |
| --- | --- | --- | --- |
| Duração (mediana de rodadas de Ataque) | 20 | 8–14 | NÃO |
| Vitória de quem começa com a iniciativa | 49.8% | 45–55% | sim |
| Exódia | 6.3% | 1–3% | NÃO |
| Fallen is Back | 85.1% | 10–25% | NÃO |

### Uso das mecânicas (média por partida)

| Série | BuffPlayed | GuardPlayed | TrapUsed | Sacrificed | ReflectPlayed | ReflectTriggered | ReflectCanceled | Resurrected | HandLimitPenalty | InitiativeCapPenalty | CardStolen | StealDamage | Healed | DevastationCast | RowDevastated | DevastationCanceled | QuadFormed | AbsoluteAttack | AbsoluteDefenseStarted | GuardBroken |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| greedy × greedy | 10.51 | 6.69 | 3.94 | 2.85 | 0.11 | 0.11 | 0 | 2.22 | 0.09 | 0.50 | 9.82 | 9.82 | 10.57 | 0.43 | 0.43 | 0 | 2.26 | 0.20 | 0.28 | 5.37 |
| random × random | 14.38 | 9.16 | 8.13 | 5.19 | 0.62 | 0.62 | 0.00 | 1.28 | 1.17 | 0.77 | 13.52 | 13.52 | 18.14 | 0.15 | 0.15 | 0 | 1.30 | 0.24 | 0.31 | 6.02 |
| turtle × greedy | 14.62 | 10.55 | 7.25 | 4.19 | 0.24 | 0.24 | 0 | 3.62 | 0.90 | 0.68 | 14.81 | 14.81 | 17.85 | 0.57 | 0.57 | 0 | 3.71 | 0.44 | 0.60 | 7.28 |

## Regras novas liga/desliga (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok | 1º escolhido |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| padrão | 7–13–25 · 29 · 60 | 50.0% | 1.0% | 78.1% | 2.22 · 5 · 15 · 32.4% | 100.0% | 0.0% (0.0%) | 3/4 | 32.4% |
| sem Escolha da iniciativa | 7–13–26 · 31 · 68 | 47.2% | 1.9% | 77.5% | 2.28 · 5 · 19 · 34.8% | 100.0% | 0.0% (0.0%) | 3/4 | n/a |
| sem Coringas Selvagens | 7–12–24 · 29 · 47 | 49.5% | 3.2% | 75.9% | 2.12 · 5 · 13 · 32.2% | 100.0% | 0.0% (0.0%) | 2/4 | 30.5% |
| sem a Ressurreição da quadra | 7–13–25 · 29 · 67 | 50.6% | 1.2% | 78.1% | 1.71 · 4 · 10 · 25.5% | 100.0% | 0.0% (0.0%) | 3/4 | 32.6% |

## Turtle na mesma situação (desenho pareado)

O Equipar só permite trocar/descartar com as duas fileiras cheias: com a Defesa cheia, a numérica vai para o Ataque à força. A própria regra já limita a tartaruga.

| Vantagem | Ramos | Líder turtle | Líder greedy | Diferença | Meta (≤ 0) | Fins do turtle |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 999 | 35.0% | 55.1% | -20.0% | sim | {"LOSS":649,"HP":306,"EXODIA":44} |
| 20 | 999 | 37.5% | 56.5% | -18.9% | sim | {"LOSS":624,"HP":322,"EXODIA":53} |

## Escolha da ordem (contrafactual)

| Pontos | Decisivos | 1º melhor (entre decisivos) | Diferença média | Tamanho médio (decisivos) | Greedy escolhe 1º (info) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 5.0% | 40.0% | -1.7% | 31.9% | 30.0% | NÃO |

## Varredura (greedy × greedy)

| Série | Rodadas ATK (p10–med–p90 · p95 · máx) | Iniciativa vence | Exódia | Quadra | Ressurreições por partida (méd · p90 · máx · ≥3) | Terminam | No teto (com Def. Absoluta) | Metas ok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hp 300 | 4–8–16 · 19 · 41 | 48.6% | 0.5% | 53.2% | 1.03 · 3 · 12 · 10.7% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 400 | 6–10–21 · 24 · 49 | 49.8% | 0.4% | 66.6% | 1.59 · 4 · 18 · 22.2% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 600 | 8–15–29 · 33 · 60 | 49.2% | 1.6% | 84.0% | 2.79 · 6 · 17 · 42.7% | 100.0% | 0.0% (0.0%) | 2/4 |
| hp 800 | 10–20–36 · 41 · 94 | 49.7% | 2.3% | 90.8% | 3.90 · 8 · 21 · 60.8% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 6 | 9–16–29 · 34 · 65 | 51.4% | 2.9% | 65.8% | 1.53 · 4 · 10 · 22.5% | 100.0% | 0.0% (0.0%) | 2/4 |
| fileira 7 | 8–14–26 · 31 · 77 | 52.5% | 2.5% | 74.1% | 1.91 · 4 · 15 · 28.7% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 9 | 6–12–24 · 28 · 54 | 50.4% | 1.0% | 76.9% | 2.38 · 6 · 15 · 35.6% | 100.0% | 0.0% (0.0%) | 3/4 |
| fileira 10 | 6–11–23 · 27 · 53 | 49.8% | 1.1% | 77.4% | 2.39 · 6 · 13 · 35.7% | 100.0% | 0.0% (0.0%) | 3/4 |
| 6 Ás | 7–12–24 · 29 · 47 | 48.8% | 2.7% | 75.9% | 2.10 · 5 · 13 · 32.1% | 100.0% | 0.0% (0.0%) | 3/4 |
| 4 de cada figura | 7–14–27 · 31 · 60 | 50.7% | 0.5% | 85.3% | 3.13 · 7 · 18 · 47.3% | 100.0% | 0.0% (0.0%) | 2/4 |
| 8 de cada figura | 7–13–23 · 26 · 52 | 47.3% | 4.0% | 69.6% | 1.64 · 4 · 16 · 23.9% | 100.0% | 0.0% (0.0%) | 2/4 |
| 6 de cada numérica | 7–13–24 · 29 · 76 | 44.5% | 1.4% | 63.3% | 1.38 · 4 · 10 · 20.0% | 100.0% | 0.0% (0.0%) | 2/4 |
| 7 de cada numérica | 7–13–25 · 30 · 51 | 49.8% | 1.7% | 73.2% | 1.91 · 5 · 14 · 27.5% | 100.0% | 0.0% (0.0%) | 3/4 |

