# Medição da Lâmina, a animação do Roubo S+ (2026-12-03)

A spec: `docs/superpowers/specs/2026-12-03-roubo-s-mais-design.md` §6, §8 e §8.1 (direção (a) Lâmina; ritmo e luz, D11). Medido na branch
`feat/roubo-s-mais`, com `e2e/medir-cena.ts` (CPU 4× mais lenta, build de produção). As fixtures são as do E2E, tiradas dos goldens de
RULES_VERSION 11:

- `roubo-s-mais` (greedy-1, rodada 23, passo 110): você rouba o J♦ do Bot com A♠ e Selvagem;
- `roubo-s-mais-vitima` (sem-selvagens, rodada 29, passo 134): o Bot rouba o seu J♥.

## 1ª versão (1 800 ms, `MEDIR_MS=1800`)

| Lado | Tela | fps | p95 (ms) | Pior intervalo (ms) | Chegada (ms) | Pico de partículas |
| --- | --- | --- | --- | --- | --- | --- |
| Quem rouba | 1366 × 768 | 59 | 17 | 33 | 100 | 6 |
| Quem rouba | 360 × 640 | 60 | 17 | 17 | 117 | 6 |
| A vítima | 1366 × 768 | 59 | 17 | 33 | 117 | 6 |
| A vítima | 360 × 640 | 59 | 17 | 33 | 100 | 6 |

## 2ª versão (D11: 2 800 ms, halo, raios, clarão, rastro e pulso)

O autor testou a 1ª e achou rápida demais da fusão ao equipar. No dia da 2ª medição a máquina estava cerca de 2× mais lenta que na 1ª (o A/B
do `sim:dificil` mostrou o mesmo na `main`), então os números das duas tabelas não se comparam. A comparação que vale é o A/B na mesma
máquina e na mesma hora, alternando as versões (anterior `e155366`, nova `73dffda`), duas rodadas de cada:

| Versão | Lado | Tela | fps | p95 (ms) | Pior intervalo (ms) | Chegada (ms) | Pico |
| --- | --- | --- | --- | --- | --- | --- | --- |
| anterior | A vítima | 1366 | 55 · 53 | 33 · 17 | 33 · 183 | 217 · 183 | 6 |
| nova | A vítima | 1366 | 49 · 55 | 33 · 17 | 233 · 183 | 233 · 183 | 5 |
| anterior | A vítima | 360 | 46 · 54 | 33 · 17 | 183 · 167 | 183 · 167 | 6 |
| nova | A vítima | 360 | 58 · 56 | 17 · 17 | 50 · 167 | 200 · 167 | 5 |
| anterior | Quem rouba | 1366 | 59 · 54 | 17 · 17 | 33 · 167 | 183 · 167 | 6 |
| nova | Quem rouba | 1366 | 55 · 59 | 17 · 17 | 167 · 33 | 167 · 150 | 6 · 5 |
| anterior | Quem rouba | 360 | 52 · 47 | 17 · 33 | 250 · 133 | 250 · 133 | 3 · 6 |
| nova | Quem rouba | 360 | 57 · 56 | 17 · 17 | 133 · 167 | 133 · 167 | 5 |

**[I]** A nova cabe na mesma faixa da anterior: a luz (CSS) e o rastro (um retângulo por quadro, 8 ecos reusados) não pesam. O pior
intervalo e a chegada variam de rodada para rodada nas duas versões, do mesmo tamanho: é o ruído da máquina naquele dia.

## A duração

As fases (`model/super-steal-motion.ts`): subir 510 ms (acaba no estalo do sopro `carta`), fundir 800 (o encaixe e o clarão aos 1 054), golpe
450 e a viagem da carta roubada 800, somando, com 240 de folga para o pulso, o `SUPER_STEAL_MS` de 2 800 ms. O golpe cai em 1 760 ms; a carta
roubada chega em 2 560 ms (no navegador, o voo foi de ~1 900 a ~2 650 ms depois do clique, contando a entrada da batida); o pulso acaba em
2 960, depois do fim da batida, como a poeira de toda carta que pousa.

As fotos da implementação (PC e celular, os dois lados) estão na pasta das direções, `implementado-*.png`, feitas por `fotos-implementado.mjs`.
