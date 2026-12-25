# Bestiário 2: Morcego-vampiro

- **Faixa:** 1 (criatura menor). **Metal do valor e do naipe:** `#d9cdb8` (`src/looks/catalog.ts`).
- **Arquivos:** `02-morcego.svg` (origem em camadas, gerada por `art/gerador/bestiario/02-morcego.ts`),
  `src/looks/bestiario/02-morcego.webp` (jogo, 416 × 582).
- **Camadas do SVG:** `fundo` (`b02-fundo-longe`: céu, lua, nuvens, morcegos distantes; `b02-fundo-meio`: serra, pinheiros,
  paredes, teto e chão da caverna, estalactites, estalagmites e a sombra das asas na pedra), `criatura` (sombra, corpo, detalhe, luz),
  `primeiro-plano` (vazia), `efeitos` (poeira no luar), `moldura` (fio de ferro), `guia-valor` (escondida).

## A cena

- **Criatura e pose:** um morcego-vampiro de frente, mergulhando na direção de quem olha, com as asas abertas e assimétricas (a da
  direita um pouco em escorço). As orelhas são largas, com pregas na concha, e abrem para os lados. Nariz em folha, olhos acesos em
  brasa, boca aberta num chiado, presas à mostra, gola de pelo no pescoço. O braço peludo vira osso no cotovelo; no pulso, o polegar com
  a garra; nos pés, cinco dedos com unha.
- **Cena:** a boca de uma caverna à noite. Estalactites gotejando no teto, paredes de pedra dos dois lados, chão com estalagmites. Lá
  fora, uma serra de pinheiros na névoa.
- **Luz:** uma lua de sangue, grande e baixa, bem atrás do morcego. Ela atravessa a membrana das asas, que fica translúcida perto dela e
  cor de vinho nas pontas, mostra as pregas, as veias e os ossos dos dedos, e acende uma franja de pelo em volta do corpo escuro. Só a
  beira da pedra voltada para a boca da caverna recebe o luar vermelho.
- **Matéria:** o pelo é de `gerador/pelo.ts`; a membrana é pintada ponto a ponto (`hide`, de `gerador/molhado.ts`); a caverna, de
  `gerador/natureza.ts`.
- **Paleta:** preto-musgo e carvão na rocha; violeta do crepúsculo no céu; vermelho, laranja e creme na lua.
- **Leitura:** a silhueta escura do morcego contra o disco vermelho. Os três cantos ficam na rocha escura: em cima à esquerda, em cima
  à direita e embaixo à direita.

## Pedido para a versão pintada (inglês)

```
a vampire bat diving toward the viewer with wings fully spread and asymmetric, translucent wing membranes backlit by a huge low blood-red
full moon showing the finger bones and membrane fibers, glowing ember eyes, open mouth with fangs, fur ruff, framed by a cave mouth with
dripping stalactites and dark rock walls, misty pine ridge far below, dark fantasy, moody night atmosphere, charcoal black, dusk violet
and blood red, fantasy trading card illustration, painterly, highly detailed, realistic anatomy, dramatic rim lighting, volumetric light,
single centered subject with a strong clear silhouette, vertical 5:7 composition, dark empty top-left, top-right and bottom-right
corners, no text, no numbers, no symbols, no border, no watermark
```

O que evitar: `text, letters, numbers, playing card suit symbols, logo, watermark, signature, frame, border, multiple subjects, rabbit
ears, cute, cartoon, chibi, extra limbs, deformed anatomy, blurry, low detail`.
