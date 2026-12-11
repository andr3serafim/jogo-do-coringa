# Corte Real Coringa: Bufão Real

- **Faixa:** 3; o Coringa da raça. **Metal:** `#f6d47e` (`ROYAL_GOLD`, `src/looks/catalog.ts`), só na coroa do topo da moldura.
- **Arquivos:** `coringa-bufao-real.svg` (origem em camadas, gerada por `art/gerador/real/coringa-bufao-real.ts`),
  `src/looks/real/coringa-bufao-real.webp` (jogo, 416 × 582) e o retrato do placar `src/looks/real/retrato-bufao-real.webp` (256 × 256, a
  cabeça com o chapéu, recortada pelo `render.ts`).
- **Camadas do SVG:** `fundo` (o escuro com o damasco de ouro apagado e o foco quente), `criatura` (sombra, a cabeça, luz), `efeitos`
  (poeira de ouro), `moldura` com a coroa no topo, `moldura`, `guia-valor` (escondida). Ids com o prefixo `rw-`.

## A cena

- **A figura:** é o Coringa do jogo (`src/ui/cards/Coringa.tsx`), **só a cabeça, sem corpo**, como no ícone: o chapéu de três pontas com
  guizos, o rosto redondo de olhos fechados e o sorriso torto, as bochechas coradas, a gola em zigue-zague. Vestido de realeza: o chapéu de
  veludo carmim e negro bordado a ouro com flores-de-lis, guizos de ouro gravado, um diadema de ouro, pérolas e rubis, o rosto de porcelana,
  a gola de veludo negro com ziguezague e cravos de ouro.
- **Cena:** nada de cortina: o escuro, um damasco de ouro apagado e um foco quente atrás da cabeça. Embaixo, três pingentes de rubi e a
  coroa de louros.
- **Luz:** o foco de trás recorta o chapéu; o ouro brilha nos guizos e no diadema.
- **Paleta:** carmim, negro, ouro e porcelana.
- **Leitura:** a silhueta de três pontas do chapéu. É o Coringa: não tem valor nem naipe nos cantos; só o topo do meio fica livre para a
  coroa da moldura.

## Pedido para a versão pintada (inglês)

```
the head of a royal court jester, head only with no body, three-pointed jester hat of crimson and black velvet embroidered with gold
fleurs-de-lis, engraved golden bells on the tips, a golden diadem with pearls and rubies, round porcelain face with closed eyes and a
crooked smile, rosy cheeks, black velvet zigzag collar with gold studs, three ruby pendants and a laurel wreath below, dark background with
a faint gold damask pattern and a warm spotlight behind the head, regal and playful, crimson, black and gold, fantasy trading card
illustration, painterly, highly detailed, single centered subject, vertical 5:7 composition, top center left free, no text, no numbers, no
symbols, no border, no watermark
```

O que evitar: `body, torso, arms, curtains, drapes, text, letters, numbers, playing card suit symbols, logo, watermark, frame, border,
scary clown, horror, blurry, low detail`.
