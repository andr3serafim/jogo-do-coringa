# Egípcio Coringa: Ídolo de Anúbis

- **Faixa:** 3 (ser ancestral, com poder sobrenatural); artefato lendário da raça do Coringa. **Metal do valor e do naipe:** `#ffd98a`
  (`src/looks/catalog.ts`).
- **Arquivos:** `coringa-anubis.svg` (origem em camadas, gerada por `art/gerador/egipcio/coringa-anubis.ts`),
  `src/looks/egipcio/coringa-anubis.webp` (jogo, 416 × 582).
- **Camadas do SVG:** `fundo` (`ew-fundo-longe`: a parede em blocos, acesa atrás da cabeça, o feixe e a sombra do ídolo;
  `ew-fundo-meio`: o chão de lajes com o reflexo, o pedestal e os dois vasos canópicos), `artefato` (sombra; corpo com o tronco, os
  braços, a cabeça, as orelhas, as costas da peruca, o colar, a aba da peruca, o peitoral e os recortes de luz; detalhe com o olho e os
  traços de ouro; luz com o brilho do olho), `efeitos` (poeira no feixe e o grão), `moldura` com o escaravelho no topo, `guia-valor`
  (escondida). Ids com o prefixo `ew-`.

## A cena

- **O artefato:** um busto-estátua de Anúbis, de basalto negro e ouro, sobre o pedestal: cabeça de chacal de perfil, olhando para a
  esquerda, sobre ombros de frente (a convenção egípcia). Orelhas altas, pontudas e curvas, com ouro por dentro; focinho longo e fino,
  nariz negro; olho de ouro aceso, contornado em ouro à egípcia. A peruca de lápis listrada de ouro nasce na testa, com uma faixa de
  ouro, e as orelhas saem de dentro dela; as costas descem por trás do ombro e uma aba cai na frente do colar. O colar largo tem o meio
  de ouro liso e três fileiras de contas (lápis, cornalina e turquesa), e dá a volta nos dois ombros; dele pende o escaravelho alado, o
  mesmo da moldura, com as asas em células de esmalte. O pedestal é de granito, com cornija de folhas esmaltadas, friso de ouro e um
  cartucho só com o disco alado.
- **Cena:** a tumba de lápis-lazúli; aos lados, dois vasos canópicos de alabastro, um de tampa com cabeça de chacal e outro com cabeça de
  falcão, virados para o ídolo.
- **Luz e poder:** a parede atrás da cabeça é acesa e um contorno de luz quente recorta o basalto na frente e um azul, nas costas: escuro
  sobre claro, nunca escuro sobre escuro. O basalto, a concha de ouro das orelhas e os vasos são formas pintadas pela luz da sala
  (`gerador/pelo.ts` e `gerador/molhado.ts`): o feixe do alto à esquerda, o azul à direita e o ouro que volta de baixo. Joias, pano e
  pedestal usam o relevo por peça do deck Egípcio (`gerador/egito/comum.ts`). O chão polido devolve o pedestal e os vasos. O olho de ouro
  brilha.
- **Paleta:** basalto negro-azulado, ouro, turquesa, cornalina, lápis, alabastro.
- **Leitura:** o perfil de chacal (orelhas e focinho) contra a parede acesa. É o Coringa: não tem valor nem naipe nos cantos; só o topo
  do meio fica livre para o escaravelho da moldura. O retrato do placar (`src/looks/egipcio/retrato-anubis.webp`) é o recorte da cabeça.

## Pedido para a versão pintada (inglês)

```
an ancient Egyptian statue bust of Anubis in black basalt and gold on a stone pedestal, jackal head in profile facing left on frontal
shoulders in the Egyptian convention, tall pointed curved ears lined with gold, long narrow muzzle with a black nose, a glowing golden
eye, a striped gold and lapis nemes headdress with a gold headband wrapping the
head, one lappet falling over the chest, a broad beaded collar of lapis, carnelian and turquoise on the chest, a winged
scarab pectoral, flanked by two alabaster canopic jars with a jackal-headed lid and a falcon-headed lid, the tomb wall behind the head lit with warm light
so the dark basalt stands out with a golden rim light, a shaft of light from above, faint carved hieroglyph columns on a lapis lazuli
wall, mythic fantasy, legendary artifact, black basalt, gold, turquoise and carnelian, fantasy trading card illustration, painterly,
highly detailed, polished stone reflections, single centered object with a strong clear silhouette, vertical 5:7 composition, empty top
center for the frame crest, no text, no numbers, no symbols, no border, no watermark
```

O que evitar: `text, letters, readable inscriptions, hieroglyphs that spell words, numbers, playing card suit symbols, logo,
watermark, signature, frame, border, people, hands, modern objects, plastic look, blurry, low detail, cartoon`.
