# Humano 3: Arqueiro

- **Faixa:** 1 (soldado comum). **Metal do valor e do naipe:** `#dcdcc4` (`src/looks/catalog.ts`).
- **Arquivos:** `03-arqueiro.svg` (origem em camadas, gerada por `art/gerador/humano/03-arqueiro.ts`), `src/looks/humano/03-arqueiro.webp`
  (jogo, 416 × 582).
- **Camadas do SVG:** `fundo` (`h03-fundo-longe`: o céu encoberto com o clarão, os pinheiros em três distâncias na névoa e o campo;
  `h03-fundo-meio`: os riscos de vento e as zonas calmas), `criatura` (sombra; corpo; detalhe, com os braços, o cachecol, a flecha, o arco e as
  mãos; e o clarão que transborda), `primeiro-plano` (a névoa rente ao chão e o capim deitado pelo vento), `efeitos` (folhas e grão),
  `moldura`, `guia-valor` (escondida). Ids com o prefixo `h03-`.
- **Feita com:** `art/gerador/armadura.ts` (placas, couro e mangas em `dress`, os panos em `fabric`, o arco em `rod` e as mãos em `gloves`),
  pintada pela cena que ela reflete.

## A cena

- **Figura e pose:** de corpo inteiro, em três quartos, virado para a direita, no instante antes do disparo: o arco longo todo vergado, o braço
  do arco esticado, a flecha na horizontal, da corda à ponta, e a corda puxada até o queixo. O braço da corda se segue do ombro ao cotovelo, um
  pouco acima da flecha, e dele à mão. O capuz azul veste a cabeça, com a ponta caída na nuca; dentro dele o cachecol sobe até o nariz, e o resto
  do rosto some na sombra. A perna da frente dobra, a de trás estica, e as duas botas pisam no campo.
- **Roupa:** capa azul de barra de ouro, que nasce no ombro, levanta em ondas no vento e mostra o forro cinza na beira de dentro, e a ponta do
  cachecol, que torce no vento;
  o peitoral cinza-chumbo com a quina e os filetes de ouro, a barriga em lâminas, a saia de escamas sobre a túnica azul, ombreiras em
  lâminas, cotoveleiras e joelheiras de aço, braçadeiras de couro com tiras, luvas escuras, a correia que cruza o peito, o cinto com a
  fivela e a bolsa, botas de cano dobrado e a aljava nas costas.
- **Cena:** a planície cinza na névoa, com os pinheiros apagados, sem nada que dispute com a figura.
- **Luz:** clara e fria: o clarão do céu encoberto, atrás da figura, do lado do arco. Ele acende a beira direita de cada parte (`h03-beira1` a
  `h03-beira3`), sempre por dentro da silhueta; as costas e a capa caem na sombra azul, e a sombra no campo vem para a frente e a esquerda.
- **Paleta:** azul e chumbo com o ouro, sobre o cinza.
- **Leitura:** a diagonal do braço e da flecha para a direita e o arco em meia-lua. Os três cantos ficam escuros: em cima à esquerda, em
  cima à direita e embaixo à direita.

## Pedido para a versão pintada (inglês)

```
an archer in three-quarter view facing right, drawing a dark longbow to full draw, the arrow aimed off the right edge, string hand at the
jaw with the elbow raised behind, a deep blue hood pulled forward over the head, the face completely hidden in its shadow, a blue
scarf pulled up over the nose, blue cloak and blue scarf blowing back in the wind, gunmetal grey plate armor with thin gold trim, steel
pauldron, leather bracer on the bow arm, leather glove, belt with a pouch, quiver on the back, tall
buckled leather boots standing on the grass, misty flat grey plain with faded pine trees, leaves and dust
carried by the wind, cool light from the right, blue, gunmetal and gold on grey, fantasy trading card illustration, painterly, highly
detailed, single subject with a strong clear silhouette, vertical 5:7 composition, dark empty top-left, top-right and bottom-right corners,
no text, no numbers, no symbols, no border, no watermark
```

O que evitar: `text, letters, numbers, playing card suit symbols, logo, watermark, signature, frame, border, modern objects, guns, plastic
look, blurry, low detail, cartoon, anime`.
