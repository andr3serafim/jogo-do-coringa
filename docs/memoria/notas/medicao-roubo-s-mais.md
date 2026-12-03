# Medição da Lâmina, a animação do Roubo S+ (2026-12-03)

A spec: `docs/superpowers/specs/2026-12-03-roubo-s-mais-design.md` §6, §8 e §8.1 (direção (a) Lâmina; ritmo e golpe, D11). Medido na branch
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

## 3ª versão (D11, 2ª rodada: 2 400 ms, sem luz, golpe em arco com tremor e raio)

O autor reprovou a luz da 2ª. Sai o CSS da luz (halo, raios, clarão, contorno, pulso) e o rastro (`requestAnimationFrame`); entram o
tremor das cenas nos campos (`shakeFrames`, 6 px morrendo em 300 ms) e um raio pequeno em SVG. Medida no mesmo dia, uma rodada:

| Lado | Tela | fps | p95 (ms) | Pior intervalo (ms) | Chegada (ms) | Pico |
| --- | --- | --- | --- | --- | --- | --- |
| A vítima | 1366 | 60 | 17 | 33 | 150 | 3 |
| A vítima | 360 | 55 | 17 | 183 | 183 | 3 |
| Quem rouba | 1366 | 57 | 17 | 117 | 117 | 3 |
| Quem rouba | 360 | 60 | 17 | 33 | 100 | 3 |

**[I]** Na mesma faixa das anteriores; o pico de partículas cai de 5–6 para 3 (sem os ecos do rastro). O pior intervalo de 183 ms segue o
padrão da chegada, como nas outras: é o quadro da montagem da camada, não do golpe.

## 4ª versão (D11, 3ª rodada: o Carrossel, 2 400 ms)

O autor reprovou a fusão lenta; das 3 direções do giro (protótipo `prototipo-fusao.html`), escolheu o Carrossel. Os Ases dão 2 voltas
em 48 quadros (`transform` e `z-index`), afastam e colidem; o tremor passa para a colisão; o raio do golpe ganha o contorno. Uma rodada:

| Lado | Tela | fps | p95 (ms) | Pior intervalo (ms) | Chegada (ms) | Pico |
| --- | --- | --- | --- | --- | --- | --- |
| A vítima | 1366 | 58 | 17 | 33 | 200 | 3 |
| A vítima | 360 | 51 | 17 | 267 | 267 | 3 |
| Quem rouba | 1366 | 60 | 17 | 17 | 133 | 3 |
| Quem rouba | 360 | 56 | 17 | 133 | 133 | 3 |

**[I]** O giro não pesa: o p95 segue em 17 ms nos 4 casos. O pior intervalo é a chegada, como nas outras versões (o quadro da montagem da
camada). A da vítima no celular (267 ms) pedia outra conta: remedida 3 vezes depois, deu 200, 183 e 183 ms (fps 54, 54 e 55; no PC, chegada
de 167 a 183 ms e fps de 55 a 59), como na 3ª versão (183). Os 267 ms eram ruído de uma rodada só.

## A duração

As fases (`model/super-steal-motion.ts`): subir 420 ms, girar 360 (2 voltas), afastar 280, colidir 110 (o encontro aos 1 170: o selo e o
tremor até 1 470), pausa 120, golpe 250 (em arco, acelerando; o raio aos 1 540) e a viagem da carta roubada 800, somando, com 60 de folga,
o `SUPER_STEAL_MS` de 2 400 ms. No navegador (headless, sem a captura das fotos), o encontro foi ~1 296 ms depois do clique, contando a
entrada da batida, e o voo do J de ~1 660 a ~2 400.
