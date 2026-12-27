# Corte Real Coringa: Bufão Real

- **Faixa:** 3; o Coringa da raça. **Metal:** `#f6d47e` (`ROYAL_GOLD`, `src/looks/catalog.ts`), só na coroa do topo da moldura.
- **Arquivos:** `coringa-bufao-real.svg` (origem em camadas, gerada por `art/gerador/real/coringa-bufao-real.ts`),
  `src/looks/real/coringa-bufao-real.webp` (jogo, 416 × 582) e o retrato do placar `src/looks/real/retrato-bufao-real.webp` (256 × 256, a
  cabeça com o chapéu, recortada pelo `render.ts`: x 48, y 52, lado 204).
- **Camadas do SVG:** `fundo` (`rw-fundo-longe`: o escuro com o damasco de ouro apagado, o clarão atrás da cabeça, a vela e o frio;
  `rw-fundo-meio`: o bokeh e o aro), `criatura` (`rw-artefato-sombra` e `rw-artefato-corpo`: os louros, o avesso da gola, o pescoço, o
  chapéu, os guizos, a touca, o rosto, o diadema, os pingentes e a gola), `efeitos` (poeira de ouro), `moldura` com a coroa no topo,
  `guia-valor` (escondida). Ids com o prefixo `rw-`.

## A cena

- **A figura:** é o Coringa do jogo (`src/ui/cards/Coringa.tsx`), **só a cabeça, sem corpo**, como no ícone: o chapéu de três pontas com
  guizos, o rosto redondo de olhos fechados e o sorriso, as bochechas coradas, a gola em zigue-zague. O traçado do rosto é o do ícone.
- **Roupa:** o chapéu de veludo em gomos cheios, carmim dos lados e negro no meio, com cordão de ouro na costura e na beira e flores-de-lis
  em relevo; a touca carmim franzida, que dá a volta no rosto até a gola e de onde as três pontas nascem; os guizos de ouro com aro e
  fendas, cada um no seu remate; o diadema que acompanha a curva da testa, com pérolas e rubis, e por baixo dele uma faixa escura, que solta
  o ouro do rosto no retrato pequeno; o rosto de porcelana, com pálpebra, bochecha e lábio modelados e o losango de ouro pintado; a gola de
  veludo negro em três pontas, com o avesso carmim atrás do pescoço.
- **Cena:** nada de cortina: o escuro, o damasco apagado e um clarão quente atrás da cabeça. Os três pingentes de rubi pendem da barra da
  gola, cada um na sua argola, e a coroa de louros, aberta e do mesmo ouro, nasce atrás dela e se fecha embaixo.
- **Luz:** uma vela, da esquerda e um pouco de baixo; do outro lado, por trás, um recorte frio.
- **Matérias:** veludo (`fabric`, com o brilho em duas barrigas por gomo), ouro (`forge`, com uma cena de luz só dele, mais forte: na do
  veludo ele fica fosco), porcelana (`clay` e `flesh`), rubi e pérola.
- **Contorno:** o traço preto do ícone em volta do rosto saiu; a constante `INK` o traz de volta.
- **Paleta:** carmim, negro, ouro e porcelana.
- **Leitura:** a silhueta de três pontas do chapéu e o rosto claro. É o Coringa: não tem valor nem naipe nos cantos; só o topo do meio fica
  livre para a coroa da moldura.

## Pedido para a versão pintada (inglês)

```
the head of a royal court jester, head only with no body, three-pointed jester hat of padded crimson and black velvet with twisted gold cord
on the seams and embossed gold fleurs-de-lis, a gathered crimson velvet cap wrapping the head, polished golden jingle bells on the tips, a
golden diadem with pearls and rubies curving around the forehead, round porcelain face with closed eyes and a wide smile, rosy cheeks with
ruby studs, black velvet three-pointed collar with gold trim, three ruby pendants hanging from the collar and a golden laurel wreath below,
dark background with a faint gold damask pattern, warm candlelight from the left and a cold rim light from behind, regal and playful,
crimson, black and gold, fantasy trading card illustration, painterly, highly detailed, single centered subject, vertical 5:7 composition,
top center left free, no text, no numbers, no symbols, no border, no watermark
```

O que evitar: `body, torso, arms, curtains, drapes, text, letters, numbers, playing card suit symbols, logo, watermark, frame, border,
scary clown, horror, blurry, low detail`.
