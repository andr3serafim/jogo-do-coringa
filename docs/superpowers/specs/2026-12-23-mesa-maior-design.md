# A mesa maior: cartas que crescem com a tela e o acabamento do pano

Data: 2026-12-23. Só `packages/web` (estilos e componentes da mesa). Antes e depois aprovado pelo autor: `2026-12-23-mesa-maior.webp`.

## Intenção

O autor quer "apenas fazer um upgrade visual no que já existe hoje, sem partir para uma nova identidade". Numa tela de 1915 × 900 a carta da
fileira tinha 48 px, cerca de 40% do pano ficava vazio e a parte de baixo da mesa era quase toda preta. As cores, a arte, o Coringa, as fontes
e o arranjo da mesa não mudam.

## O desenho

- **As cartas crescem com a tela (PC).** No lugar de dois tamanhos fixos (48 e 56 px), `--card-w` vai de 48 a 98 px pela altura
  da janela e pela largura da mesa, a menor das duas. A mão, as cartas dos especiais, o vão entre as cartas e o selo do total crescem junto. A
  fileira de 8 segue inteira, e o vão dos efeitos ativos cabe sempre três medalhões por linha.

  | Janela | Antes | Depois |
  |---|---|---|
  | 1366 × 657 | 48 px | 48 px |
  | 1440 × 900 | 48 px | 71 px |
  | 1600 × 900 | 48 px | 79 px |
  | 1915 × 900 | 48 px | 84 px |
  | 1920 × 1080 | 56 px | 98 px |

- **A mesa compacta (`pc-baixo`) vai até 1059 px de altura**, e não mais 919: a altura vai para as cartas, e não para o respiro.
- **No replay as cartas são menores:** a faixa de baixo dele leva os controles e, no Equipar, as numéricas recebidas. A conta desconta 230 px da
  altura (`--altura-util`): 48 px a 1915 × 900, como antes, e 75 px a 1920 × 1080. Com o tamanho da partida, a mesa cortava a sua Defesa.
- **Com o Reflect ativo**, a coluna dos especiais tem quatro zonas: as cartas dela encolhem, para o campo não passar a rolar.
- **A sombra das cartas dos campos:** dura no celular, com um desfoque curto no PC. Parada, num `::before` da carta (o `box-shadow` dela é do foco
  e do anel de ouro); no alvo e no foco ela sai.
- **O pelo do feltro e o veio na bandeja da mão:** imagens paradas em data-URI, por cima dos gradientes de hoje.
- **As vagas:** só a próxima (a primeira vazia) fica com o tracejado da cor da fileira e a figura à vista; as outras recuam para o encaixe. Muda a
  decisão de 2026-12-10 e 2026-12-11 (o tracejado e a figura em todas), aprovado pelo autor.
- **Os textos pequenos da mesa** (as zonas, o monte, o cemitério, a vida, o placar da iniciativa) sobem 1 a 4 px no PC.

No celular e no tablet o tamanho das cartas e dos textos não muda: só a sombra, o pano e as vagas.

## A Devastação

A cena no limite (`medir-cena.ts`, `exodia-devastacao`, rodada 43, passo 210), arte dos dois lados, 360 × 640, CPU 4×, alternada, 4 repetições, num
Chromium sem placa de vídeo. Quadros por segundo: `main` 32, 48, 33, 45 (média 40); esta branch 36, 49, 39, 39 (média 41). Dentro do ruído.
A 1366 × 768, duas repetições: `main` 46 e 38; esta branch 41 e 34. A sombra com desfoque do PC custa um pouco sem placa de vídeo.

## Fora do escopo

O golpe com mais peso e o Reflect com a arte do jogador: cada um no seu PR.
