# O Coringa do deck Humano na abertura, e a numérica do Equipar no voo do oponente

Pedido do autor, 2026-12-16.

## Abertura

O autor viu três direções novas para a abertura (Embaralhar, A mesa se arma, Carimbo de cordel) e reprovou as três: a abertura fica como
está (as quatro cartas sobem em leque, juntam-se e o maço vira), e muda só a carta revelada. O Coringa que aparece na virada passa a ser a
arte do Coringa do deck Humano, entregue pelo autor.

- A arte cobre a carta inteira, com a moldura de ouro dela; o filete de ouro da carta sai, e fica um fio fino de ouro na borda.
- Origem em `packages/web/art/humano/coringa-humano.webp` (1248 × 1746); no jogo, `src/assets/abertura/coringa-humano.webp` (520 × 728,
  qualidade 82, ~40 KB), só no pedaço da abertura (fora do JavaScript inicial). Procedência em `art/PROCEDENCIA.md`.
- A imagem é pedida quando o pedaço da abertura chega, bem antes da virada (1,45 s). O Coringa desenhado fica por baixo, para o caso de ela
  ainda não ter chegado. É enfeite (`alt=""`), como o resto da cena.
- Tempos, som, pulo e a versão curta (movimento reduzido) não mudam.

## A sua numérica do Equipar voa como a do oponente

Até aqui, a numérica posta pelo toque no Equipar ia do painel à vaga numa linha reta de 300 ms (2026-12-15). Agora faz a curva da
numérica revelada do oponente (`REVEAL` e `exitCurveFrames`, spec do ritmo de leitura de 2026-12-14): descola, tomba, arqueia com o anel de
ouro, cresce ou encolhe do tamanho do painel ao da vaga, assenta achatando (1,06 × 0,9) e, no pouso, a carta de verdade aparece soltando a
poeira da mesa. São 740 ms (80 + 520 + 140). O resto fica: a cópia fixa fora dos campos que rolam, sem id nem nome; a soltura do arrasto
não voa; com movimento reduzido, nada voa. `TABLE_MOTION.equipFlightMs` sai.

## Abertura: as cartas dos naipes no mesmo estilo

Ao lado da arte nova, as quatro cartas de papel destoavam (pedido do autor, 2026-12-16). Elas ganham o estilo do Coringa Humano, só em CSS
e parado (só a carta se move): o fundo da própria carta do Coringa (quase preto, a treliça de losangos em ouro escuro, fraca, e o brilho quente
no centro); a moldura fina de ouro como a dele (o fio na borda e outro,
mais fraco, por dentro); e o naipe com o relevo dos carimbos (o fio de luz no alto, a face que clareia em cima, o pé mais escuro e o
contorno de tinta), sem a sombra dura embaixo. Marfim nos pretos, vermelho nos vermelhos. Uma primeira versão, com moldura grossa de
ouro e treliça clara, ficou acentuada demais.
