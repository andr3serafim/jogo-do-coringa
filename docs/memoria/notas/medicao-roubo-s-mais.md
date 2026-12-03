# Medição da Lâmina, a animação do Roubo S+ (2026-12-03)

A spec: `docs/superpowers/specs/2026-12-03-roubo-s-mais-design.md` §6 e §8 (direção (a) Lâmina). Medido na branch `feat/roubo-s-mais`, com
`e2e/medir-cena.ts` (CPU 4× mais lenta, build de produção). As fixtures são as do E2E, tiradas dos goldens de RULES_VERSION 11:

- `roubo-s-mais` (greedy-1, rodada 23, passo 110): você rouba o J♦ do Bot com A♠ e Selvagem;
- `roubo-s-mais-vitima` (sem-selvagens, rodada 29, passo 134): o Bot rouba o seu J♥.

## Os números (`MEDIR_MS=1800`)

| Lado | Tela | fps | p95 (ms) | Pior intervalo (ms) | Chegada (ms) | Pico de partículas |
| --- | --- | --- | --- | --- | --- | --- |
| Quem rouba | 1366 × 768 | 59 | 17 | 33 | 100 | 6 |
| Quem rouba | 360 × 640 | 60 | 17 | 17 | 117 | 6 |
| A vítima | 1366 × 768 | 59 | 17 | 33 | 117 | 6 |
| A vítima | 360 × 640 | 59 | 17 | 33 | 100 | 6 |

## A duração

As fases (`model/super-steal-motion.ts`): subir 510 ms (acaba no estalo do sopro `carta`), fundir 340, golpe 280 e pousar 670, somando o
`SUPER_STEAL_MS` de 1 800 ms. O golpe cai em 1 130 ms; a carta roubada assenta em 1 550 ms (a mola de 420 ms) e o achatamento acaba perto de
1 710 ms; o Ás fundido chega ao cemitério em 1 490 ms. A poeira do pouso passa do fim da batida, como em toda carta que pousa. **[I]** O
tempo real cabe nos 1 800 ms do protocolo: `SUPER_STEAL_MS` fica como está.

As fotos da implementação (PC e celular, os dois lados) estão na pasta das direções, `implementado-*.png`, feitas por `fotos-implementado.mjs`.
