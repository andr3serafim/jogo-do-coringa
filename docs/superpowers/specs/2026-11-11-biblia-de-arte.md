# Bíblia de arte dos decks e das raças: como refazer a arte fora daqui

> Escrita em 2026-11-11 a pedido do autor (`decisoes.md` 2026-11-11 (3)): a arte de hoje é **provisória**, em SVG, e ele quer poder
> levá-la a uma ferramenta de IA de desenho ou a um ilustrador **sem depender de quem a fez**. Este documento é o que essa pessoa ou
> ferramenta precisa. Não muda código: é o contrato dos arquivos e a descrição de cada carta.

- **A spec do recurso:** `docs/superpowers/specs/2026-11-10-decks-e-racas-design.md` (§4 a face da carta, §5 os arquivos).
- **A arte de hoje, numa folha:** `docs/superpowers/specs/2026-11-10-decks-e-racas-arte.webp`.
- **As origens:** `packages/web/art/` (SVG, com o `LEIAME.md`). **O que o jogo carrega:** `packages/web/src/looks/` (WebP).

## 1. O que é de quem

- Os 23 SVG e os 24 WebP são arquivos comuns, em formatos abertos, **no repositório do autor**. Abrem em qualquer editor de vetor
  (Inkscape, Illustrator, Figma, Affinity) e em qualquer navegador. Nada neles depende de uma conta, de um serviço ou de um programa
  específico.
- Os SVG são desenhados por código: o gerador está em `packages/web/art/gerador/` (uma carta por arquivo, `gerar.ts` grava os SVG e
  `render.ts` exporta os WebP, o PNG 3× e as folhas de contato). O SVG continua sendo a origem: abre e se edita sem o gerador.
- Cada carta tem ao lado um `.md` com a cena, as camadas e o pedido pronto para uma versão pintada.
- Os arquivos gravados em 2026-11-11 levavam uma credencial de conteúdo (C2PA) embutida. A arte de 2026-12-09, saída do gerador, não
  leva: a procedência fica em `packages/web/art/PROCEDENCIA.md`.

## 2. O contrato de uma carta (vale para qualquer arte nova)

Quem refizer uma carta entrega um arquivo que obedece a isto, e o jogo o aceita sem mudar código:

1. **Proporção 5:7**, em pé. O jogo usa WebP de **416 × 582 px**, qualidade perto de 82. Guardar a origem maior (ou em vetor) em
   `packages/web/art/`.
2. **O mesmo nome de arquivo** da carta que substitui (a tabela da §4).
3. **Nada escrito na imagem:** nem número, nem letra, nem naipe, nem assinatura, nem marca d'água. O valor e o naipe são postos pelo
   jogo, por cima.
4. **Três zonas calmas e escuras** (desde 2026-12-09, `2026-12-09-arte-cartas-direcao.md` §2): o valor em cima à esquerda (x 0–45%,
   y 0–30%; no 10, x 0–65%), o naipe da mão em cima à direita (x 68–100%, y 0–28%) e o naipe do campo embaixo à direita (x 58–100%,
   y 70–100%). Ali ficam o número e o naipe, numa cor clara de metal: detalhe claro nessas zonas apaga o número. O Coringa não tem
   valor nem naipe, só o ornamento no topo da moldura.
5. **Uma figura só, no centro, reconhecida de relance.** A carta aparece com 44 a 56 px de largura na mesa: reduzir a imagem a 44 px e
   conferir se ainda se sabe o que é. Silhueta forte vale mais que detalhe.
6. **Uma criatura por valor:** os quatro naipes do 7 usam a mesma imagem.
7. **A moldura.** Hoje a moldura da faixa de raridade vem desenhada na imagem (um fio simples na faixa 1, cantos e gemas na 4, ouro
   com luz na 5). A arte nova mantém uma moldura do mesmo peso **ou** vem sem moldura nenhuma; nesse caso avisar, para o jogo desenhar
   a dele. Não misturar dentro de um deck.
8. **A cor de metal.** Cada carta tem uma cor clara (a tabela da §4) usada no número, no naipe, no anel e na aura. Se a paleta da arte
   nova mudar, escolher outra cor de metal que contraste com os dois cantos e avisar: ela mora em `packages/web/src/looks/catalog.ts`.
9. **A escada de raridade** se vê sem texto: da faixa 1 à 5 crescem o tamanho e a imponência da criatura, o ornamento, a luz.

| Faixa | Cartas | O que o autor pediu |
|---|---|---|
| 1 | 2 e 3 | Criaturas menores, anatomia simples |
| 2 | 4 e 5 | Criaturas maiores, formas mais elaboradas |
| 3 | 6 e 7 | Seres ancestrais, poderes sobrenaturais |
| 4 | 8 e 9 | Criaturas colossais e extraordinárias |
| 5 | 10 | Entidade única, visual quase divino |

## 3. A direção

- **As referências do autor:** Dark Fantasy, Celestial Fantasy, Mythic Fantasy. Ele pediu **mais detalhe e realismo** do que o vetor
  provisório alcança, e criaturas **intuitivas**: nada de ser inventado ("muito fantasioso e esquisito até de imaginar" foi o motivo de
  uma carta reprovada).
- **Bestiário:** sombrio, noturno, luz de lua, de fogo e de relâmpago.
- **Celestial:** azul, lilás e ouro sobre um céu índigo de crepúsculo, com a luz contida (pedido do autor em 2026-12-09: brilho
  branco em excesso cansa). Só o 10, o Arcanjo, acende de verdade; a força da luz do céu é um número só, `glow`, em
  `art/gerador/celestial/ceu.ts`.
- **Raça Egípcia:** não são personagens, são **artefatos lendários** sobre um pedestal, numa tumba de lápis-lazúli e ouro, com
  hieróglifos apagados ao fundo. As cinco cartas dividem fundo e moldura, para a raça ser reconhecida como conjunto.
- **A regra dos papéis, para qualquer raça futura:** J é a arma, Q é a proteção, K é a insígnia de realeza, A é o objeto da trapaça, e
  o Selvagem é o próprio Coringa da raça.
- **Coerência dentro de um deck:** as nove cartas com a mesma ferramenta, o mesmo modelo, a mesma referência de estilo e a mesma
  sessão. Um deck com nove estilos parece nove decks.

## 4. As cartas

A composição descrita é a da arte de 2026-12-09 (`2026-12-09-arte-cartas-direcao.md`). O `.md` de cada carta, ao lado do SVG, tem a
cena inteira, as camadas e o pedido em inglês.

### Bestiário (`bestiario/`), "Noite selvagem"

| Arquivo | Carta | Faixa | Metal | A cena |
|---|---|---|---|---|
| `02-morcego` | 2 | 1 | `#d9cdb8` | Morcego de frente, asas abertas, contra a lua, na boca de uma caverna |
| `03-aranha` | 3 | 1 | `#cfdad6` | Viúva-negra de cabeça para baixo no meio da teia, ampulheta vermelha, luar nos fios e no orvalho |
| `04-lobo` | 4 | 2 | `#d6e2f2` | Lobo cinzento de corpo inteiro numa rocha nevada, de perfil, uivando para a lua; serra e pinheiros |
| `05-urso` | 5 | 2 | `#ead9a8` | Urso-pardo em pé no rio, braços erguidos, rugindo; tocha na margem e luar de recorte |
| `06-grifo` | 6 | 3 | `#ffe9b8` | Grifo de perfil na beira de um penhasco na tempestade, asas erguidas, pontas das penas em ouro |
| `07-fenix` | 7 | 3 | `#ffe2b0` | Fênix subindo de uma pira, de frente, asas arqueadas, penas em línguas de fogo, coluna de chamas |
| `08-hidra` | 8 | 4 | `#f0e0a0` | Hidra de cinco cabeças em cinco poses num pântano bioluminescente; lanterna e escudo partido |
| `09-kraken` | 9 | 4 | `#f0d995` | Kraken atrás de um galeão adernado na tempestade, olho gigante, quatro tentáculos, raio |
| `10-dragao` | 10 | 5 | `#e8e2ff` | Lusacan, o dragão ancestral da noite (o do Juízo Final): de frente, asas abertas diante da lua cheia, em ruínas góticas; runas violeta |

### Celestial (`celestial/`), "Céu da aurora"

| Arquivo | Carta | Faixa | Metal | A cena |
|---|---|---|---|---|
| `02-borboleta` | 2 | 1 | `#d6e6ff` | Morfo azul em ¾ sobre uma flor que brilha; orvalho e bokeh |
| `03-beija-flor` | 3 | 1 | `#d9f2e6` | Beija-flor parado no ar, bico dentro de uma flor-trombeta acesa; garganta rubi e ouro |
| `04-cervo-branco` | 4 | 2 | `#f0e6b8` | Cervo branco de corpo inteiro na clareira com névoa; a galhada é de luz, com folhas e estrelas |
| `05-unicornio` | 5 | 2 | `#f2e0ff` | Unicórnio empinando numa colina; um feixe de luz sobe do chifre |
| `06-pegaso` | 6 | 3 | `#f2f6ff` | Pégaso subindo em diagonal acima das nuvens, rastro de luz, anel de nuvem rompida |
| `07-leao-alado` | 7 | 3 | `#ffe9a8` | Leão alado sentado num rochedo de cristal, sério; a juba tem fios de luz estelar |
| `08-aguia-gigante` | 8 | 4 | `#ffe9b8` | Águia gigante mergulhando de frente, asas passando das bordas; montanhas e castelo minúsculos; o céu se curva em volta |
| `09-baleia-celeste` | 9 | 4 | `#dfe9ff` | Jubarte num arco entre as nuvens, constelação nas costas; a lua à esquerda e um barquinho com lanterna |
| `10-arcanjo` | 10 | 5 | `#ffe27a` | Arcanjo de figura inteira sobre uma nuvem, armadura branca e ouro, capa azul, espada acesa de ponta para baixo; halo e raios divinos |

### Raça Egípcia (`egipcio/`), "Tesouro da tumba", metal `#ffd98a` nas cinco

| Arquivo | Carta | Papel | O artefato |
|---|---|---|---|
| `k-mascara` | K | Guarda | Máscara do Faraó de frente no pedestal: toucado de ouro e lápis, naja e abutre, barba trançada; mesa de oferendas e incensário |
| `j-khopesh` | J | Bônus de ataque | Khopesh de Rá inclinada num suporte de ébano, hieróglifos na lâmina, fio aceso; o disco solar de Rá atrás |
| `q-escudo` | Q | Bônus de defesa | Escudo de Hórus encostado num sarcófago: o udjat fiel em ouro e faiança, o falcão de asas abertas gravado |
| `a-adaga` | A | Armadilha ou Roubo | Adaga de Set flutuando de ponta para baixo sobre um poço de luz vermelha; lâmina de obsidiana, duas serpentes na guarda |
| `coringa-anubis` | Selvagem | o Coringa | Ídolo de Anúbis: busto de basalto e ouro, cabeça de chacal de perfil, olho de ouro aceso; vasos canópicos aos lados |
| `retrato-anubis` | (placar) | o retrato | Recorte quadrado (256 × 256) da cabeça do Ídolo, gravado pelo `render.ts` |

## 5. O caminho com uma ferramenta de IA de desenho

Serve para qualquer ferramenta que aceite uma imagem de referência (imagem para imagem, referência de composição ou de estilo).

1. **Tirar um PNG do SVG**, no tamanho que a ferramenta pedir. Três jeitos, do mais simples ao de linha de comando: abrir o `.svg` no
   navegador e salvar uma captura; abrir no Inkscape e exportar; ou `rsvg-convert -w 1248 -h 1746 carta.svg -o carta.png`.
2. **Dar o PNG como referência de composição** (a criatura, a pose, onde ficam os cantos escuros) e o texto da carta como pedido.
3. **Fixar o estilo do deck:** gerar primeiro uma carta (o 10 é a que mais pesa), aprová-la, e usá-la como referência de estilo das
   outras oito.
4. **Conferir o contrato da §2**, sobretudo os itens 3, 4 e 5. Reduzir a 44 px.
5. **Recortar em 5:7, exportar WebP de 416 × 582** e pôr no lugar, com o mesmo nome. Guardar a origem em `packages/web/art/`.
6. **Olhar no jogo** (o treino com o deck escolhido) e nas fotos de 360 px.
7. **Anotar a procedência** num arquivo `packages/web/art/PROCEDENCIA.md`: a ferramenta, o modelo, a data e o pedido de cada carta.

### O pedido, em inglês (as ferramentas respondem melhor)

O molde:

```
[SUBJECT, POSE AND SETTING], [PALETTE], fantasy trading card illustration, painterly, highly detailed, realistic anatomy,
dramatic rim lighting, volumetric light, single centered subject with a strong clear silhouette, vertical 5:7 composition,
dark empty top-left, top-right and bottom-right corners, no text, no numbers, no symbols, no border, no watermark
```

O que evitar (para as ferramentas que têm esse campo):

```
text, letters, numbers, playing card suit symbols, logo, watermark, signature, frame, border, multiple subjects,
extra limbs, deformed anatomy, blurry, low detail, photo collage, cartoon, chibi
```

O pedido completo de cada carta (sujeito, pose, cena, paleta e o que evitar) está no `.md` ao lado do SVG:
`packages/web/art/<deck>/<arquivo>.md`. Os da Raça Egípcia trocam `realistic anatomy` por `polished metal reflections`; o do Coringa
pede o topo do meio livre (o escaravelho da moldura) em vez dos três cantos.

## 6. O que decidir antes de publicar

- **A licença da ferramenta:** conferir se os termos dela permitem uso comercial das imagens, e guardar a página dos termos junto da
  procedência.
- **A Steam:** o formulário de conteúdo do Steamworks tem uma seção de IA generativa, e o conteúdo gerado antes do lançamento que o
  jogador vê entra nela. Conferir a redação em vigor na hora de publicar:
  `https://partner.steamgames.com/doc/gettingstarted/contentsurvey`. A procedência do item 7 da §5 é o que responde a esse formulário.
- **A regra "Arte original" do `CLAUDE.md`** (§10.6: desenho próprio, em código, nada decalcado) foi escrita para o cordel. A arte
  pintada por um modelo de imagem pede uma decisão do autor sobre essa regra, registrada no `decisoes.md`, antes de entrar.
- **Um ilustrador humano** recebe este mesmo documento, a folha da arte e os SVG: o contrato da §2 e as tabelas da §4 são os mesmos.
