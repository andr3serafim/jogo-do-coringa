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
- **Celestial:** a luz do céu, com a luz contida (pedido do autor em 2026-12-09: brilho branco em excesso cansa). Cada carta pinta o
  próprio céu numa família de cor (cobalto, coral, esmeralda, magenta, safira, ametista, cobre, marinho, ouro) e tem uma fonte de luz
  forte atrás da figura. Só o 10, o Arcanjo, acende de verdade. A Borboleta (2) é a referência de qualidade: figura icônica, de frente
  ou de perfil limpo, detalhe em camadas.
- **Rostos:** nenhuma carta mostra rosto humano às claras (pedido do autor em 2026-12-11). O rosto fica no capuz, sob o véu, na sombra
  do elmo ou da coroa, ou na contraluz, sem olhos nem boca desenhados; no máximo um brilho nos olhos, como brasa. O Bufão (cabeça de
  boneco do Coringa) fica de fora da regra. São duas as exceções, aceitas pelo autor em 2026-12-27, e valem só para estas cartas: a Alta
  Sacerdotisa (Humano 7), com olhos fechados e lábios através do véu, sempre com as pregas por cima (sem eles, o véu lê como um cilindro
  de pano); e a Lua Bufona (Coringa do Celestial), uma lua de porcelana de perfil, com o olho fechado e os lábios à vista.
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
| `05-urso` | 5 | 2 | `#ead9a8` | O Berserk: urso-pardo de frente no rio, braços abertos com as garras, rugindo, olhos em brasa; tocha na margem e luar de recorte |
| `06-grifo` | 6 | 3 | `#ffe9b8` | Grifo de perfil na beira de um penhasco na tempestade, asas erguidas, pontas das penas em ouro |
| `07-fenix` | 7 | 3 | `#ffe2b0` | Fênix subindo de uma pira, de frente, asas arqueadas, penas em línguas de fogo, coluna de chamas |
| `08-hidra` | 8 | 4 | `#f0e0a0` | Hidra de cinco cabeças em cinco poses num pântano bioluminescente; lanterna e escudo partido |
| `09-kraken` | 9 | 4 | `#f0d995` | Kraken atrás de um galeão adernado na tempestade, olho gigante, quatro tentáculos, raio |
| `10-dragao` | 10 | 5 | `#e8e2ff` | Lusacan, o dragão ancestral da noite (o do Juízo Final): de frente, asas abertas diante da lua cheia, em ruínas góticas; runas violeta |

### Celestial (`celestial/`), "Céu da aurora"

| Arquivo | Carta | Faixa | Metal | A cena |
|---|---|---|---|---|
| `02-borboleta` | 2 | 1 | `#d6e6ff` | Morfo azul de frente, asas abertas de ponta a ponta, sobre um lírio aceso num lago à noite |
| `03-beija-flor` | 3 | 1 | `#d9f2e6` | Beija-flor de perfil, asas em V, bico numa flor-trombeta acesa; garganta rubi; o sol nasce atrás |
| `04-cervo-branco` | 4 | 2 | `#f0e6b8` | Cervo branco de frente, cabeça e peito; a galhada de luz aberta como asas; sol na névoa da floresta |
| `05-unicornio` | 5 | 2 | `#f2e0ff` | Unicórnio de perfil, cabeça e pescoço, chifre aceso, crina em fitas sob a aurora boreal |
| `06-pegaso` | 6 | 3 | `#f2f6ff` | Pégaso de corpo inteiro saltando de perfil, asas em V; o sol nasce atrás do mar de nuvens, céu safira |
| `07-leao-alado` | 7 | 3 | `#ffe9a8` | Leão alado de corpo inteiro, sentado de perfil num rochedo, asa erguida, diante da lua cheia |
| `08-aguia-gigante` | 8 | 4 | `#ffe9b8` | Águia gigante de perfil, cabeça e pescoço de penas de cobre e bronze, encarando o sol do poente |
| `09-baleia-celeste` | 9 | 4 | `#dfe9ff` | Jubarte nadando pelo céu da noite, estrelas no dorso; Via Láctea atrás, lua à esquerda, mar embaixo |
| `10-arcanjo` | 10 | 5 | `#ffe27a` | Arcanjo de figura inteira diante de um rasgo de luz nas nuvens, armadura de bronze e ouro, capa azul, espada acesa de ponta para baixo |

### Raça Egípcia (`egipcio/`), "Tesouro da tumba", metal `#ffd98a` nas cinco

| Arquivo | Carta | Papel | O artefato |
|---|---|---|---|
| `k-mascara` | K | Guarda | Máscara do Faraó de frente no pedestal: toucado de ouro e lápis, naja e abutre, barba trançada; mesa de oferendas e incensário |
| `j-khopesh` | J | Bônus de ataque | Khopesh de Rá inclinada num suporte de ébano, hieróglifos na lâmina, fio aceso; o disco solar de Rá atrás |
| `q-escudo` | Q | Bônus de defesa | Escudo de Hórus encostado num sarcófago: o udjat fiel em ouro e faiança, o falcão de asas abertas gravado |
| `a-adaga` | A | Armadilha ou Roubo | Adaga de Set flutuando de ponta para baixo sobre um poço de luz vermelha; lâmina de obsidiana, duas serpentes na guarda |
| `coringa-anubis` | Selvagem | o Coringa | Ídolo de Anúbis: busto de basalto e ouro, cabeça de chacal de perfil, olho de ouro aceso, escaravelho alado no peito; vasos canópicos aos lados (refeito em 2026-12-25 com o relevo do deck Egípcio e polido no mesmo dia: a peruca listrada cinge a testa e cai na frente do colar) |
| `retrato-anubis` | (placar) | o retrato | Recorte quadrado (256 × 256) da cabeça do Ídolo, gravado pelo `render.ts` |

### Humano (`humano/`), "Lendas dos homens"

Figuras humanas de fantasia medieval sombria, do soldado ao rei que venceu a morte. Nada de céu, auréola ou asa: o que é do Celestial
fica lá. Cada carta tem o detalhe de material (couro, malha, pele, tecido) e as partículas da Borboleta (2 do Celestial), a referência
de acabamento.

| Arquivo | Carta | Faixa | Metal | A cena |
|---|---|---|---|---|
| `02-guerreiro` | 2 | 1 | `#ead8c2` | Guerreiro de couro e capa com a espada cravada à frente, aceso por baixo por uma fogueira no campo de batalha |
| `03-arqueiro` | 3 | 1 | `#dcdcc4` | Arqueiro em três quartos, de capuz azul cobrindo o rosto, capa e cachecol azuis sobre a armadura chumbo, puxando o arco longo escuro para a direita |
| `04-assassino` | 4 | 2 | `#d4dde8` | Assassino encapuzado de olhos vermelhos, curvado para o bote, uma lâmina curva ensanguentada em cada mão, contra a lua de sangue |
| `05-cavaleiro-negro` | 5 | 2 | `#e2dad2` | Cavaleiro de armadura negra e carmim, fenda do elmo acesa, montante atravessado, sob a tempestade |
| `06-rei-barbaro` | 6 | 3 | `#ffdfb0` | Rei bárbaro visto de baixo no trono de pedra, coroa de chifres, mãos no pomo do machado duplo |
| `07-alta-sacerdotisa` | 7 | 3 | `#fff0c8` | Sacerdotisa de cabelo platinado, coroa fina e véu sobre o rosto, auréola em disco de ouro, vestido de véus e cajado de orbe-sol, sob o arco do templo |
| `08-arquimago` | 8 | 4 | `#f4e6c0` | Arquimago sem rosto sob o capuz, manto marfim com espirais de ouro, palma erguida, diante dos anéis arcanos como rodas de relógio |
| `09-paladino` | 9 | 4 | `#ffe6a0` | Paladino veterano de cabelo prateado e rosto na contraluz, armadura de prata com sóis de ouro, espada acesa de ponta para baixo diante do sol |
| `10-imortal` | 10 | 5 | `#ffd98c` | O Imortal: armadura negra rachada de ouro, máscara mortuária, de pé sobre crânios e coroas caídas |

### Egípcio (`egito/`), "O livro dos mortos"

Do bicho da tumba ao deus sol. Cada carta tem uma cor e uma fonte de luz só dela (veneno, brasa, linho e ciano, carmim, turquesa, violeta,
prata, azul, ouro). O volume é de objeto, de metal e quitina, pelo relevo de `gerador/egito/comum.ts`: por isso mão, pescoço e pé precisam
estar certos, porque o relevo mostra todo erro de anatomia. O id é `egito`; `egipcio` é o da raça.

| Arquivo | Carta | Faixa | Metal | A cena |
|---|---|---|---|---|
| `02-escaravelho` | 2 | 1 | `#d6ecc4` | Escaravelho visto de cima, carapaça esmeralda partida, empurrando uma esfera morta que queima em verde sobre um selo gravado |
| `03-escorpiao-negro` | 3 | 1 | `#f6dcb8` | Escorpião de obsidiana visto de cima na areia, a cauda enrolada para o lado, aceso por uma lamparina caída |
| `04-mumia` | 4 | 2 | `#efe4cc` | Múmia de frente saindo do sarcófago, crânio entre as faixas, olhos e amuleto em ciano |
| `05-apofis` | 5 | 2 | `#ffd6bc` | A serpente do caos de perfil, erguida do rio, com o sol em brasa na boca; a barca solar minúscula |
| `06-isis` | 6 | 3 | `#d2f6ea` | Ísis no templo alagado, asas em três fileiras de penas, rosto na contraluz, o disco aceso entre os chifres |
| `07-escorpiao-rei` | 7 | 3 | `#ffe2a6` | Escorpião de frente, pinças erguidas em ouro, coroa de duas plumas, ferrão de ametista na tempestade violeta |
| `08-anubis` | 8 | 4 | `#e8edf2` | O juiz dos mortos, colossal, de frente, em negro e prata, pesando o coração contra a pena |
| `09-horus` | 9 | 4 | `#ffe9b0` | O falcão do céu de asas abertas, coroa dupla, o sol e a lua nas garras, entre o dia e a noite |
| `10-ra` | 10 | 5 | `#ffe07a` | Rá de pé na barca solar, gancho e mangual cruzados, o disco aceso cercado pela naja atrás da cabeça |

### Raça Corte Real (`real/`), "Relíquias da corte", metal `#f6d47e` nas cinco

| Arquivo | Carta | Papel | O artefato |
|---|---|---|---|
| `k-coroa` | K | Guarda | Coroa aberta de ouro maciço, pontas de esfera, medalhões cravejados de brilhantes, numa almofada sob o feixe |
| `j-espada` | J | Bônus de ataque | Espada do Paladino de guarda em asas de ouro e pomo de safira, cravada num bloco de mármore rachado e aceso |
| `q-escudo` | Q | Bônus de defesa | Escudo do Paladino de esmalte branco e ouro, faixa carmim com flores-de-lis, cruz pátea e rubi |
| `a-laminas` | A | Armadilha ou Roubo | Lâminas do Assassino: duas adagas curvas cruzadas sob o feixe vermelho, sangue pingando, a vela e o veneno |
| `coringa-bufao-real` | Selvagem | o Coringa | Bufão Real: o Coringa do jogo, só a cabeça (sem corpo, sem cortina), com chapéu de veludo bordado a ouro e diadema |
| `retrato-bufao-real` | (placar) | o retrato | Recorte quadrado (256 × 256) da cabeça do Bufão Real, gravado pelo `render.ts` |

### Raça Bestial (`bestial/`), "Relíquias da matilha", metal `#f2dcb0` nas cinco

| Arquivo | Carta | Papel | O artefato |
|---|---|---|---|
| `k-coroa` | K | Guarda | Coroa do Alfa: presas amarradas com couro num aro de osso entalhado, forro de pelo de lobo, âmbar entre garras; numa pedra com limo |
| `j-presa` | J | Bônus de ataque | Presa do Ancestral: sabre curvo de marfim com guarda de garras, encostado numa pedra com pintura rupestre |
| `q-carapaca` | Q | Bônus de defesa | Escudo de Carapaça: placas de casco claro num aro de couro, com a pata da fera em cinco âmbares; no pé de uma árvore |
| `a-armadilha` | A | Armadilha ou Roubo | Armadilha do Caçador: arcadas de ferro velho abertas no chão da mata, corrente, estaca e um âmbar de isca |
| `coringa-bode` | Selvagem | o Coringa | Bode Bufão: a cabeça de um bode, com um guizo na ponta de cada chifre, o chapéu de pano entre eles, um raminho na boca e o cincerro |
| `retrato-bode` | (placar) | o retrato | Recorte quadrado (256 × 256) da cabeça do Bode, gravado pelo `render.ts` |

### Raça Celestial (`celeste/`), "Tesouros do céu", metal `#dfe8ff` nas cinco

| Arquivo | Carta | Papel | O artefato |
|---|---|---|---|
| `k-coroa` | K | Guarda | Coroa da Aurora: esmalte branco e friso de ouro, estrelas nas pontas, gemas rosa e uma pedra-da-lua num crescente; num ninho de nuvens |
| `j-lanca` | J | Bônus de ataque | Lança do Amanhecer: folha de aço polido num sol de ouro, haste branca e flâmula de seda branca; o sol nasce por trás |
| `q-egide` | Q | Bônus de defesa | Égide da Lua: escudo alado de prata e azul, com o crescente e as fases da lua, sobre as nuvens |
| `a-adaga` | A | Armadilha ou Roubo | Adaga do Eclipse: um sol negro com a coroa de luz na guarda, sulco de obsidiana com estrelas, ametista no pomo |
| `coringa-lua` | Selvagem | o Coringa | Lua Bufona: um crescente de porcelana, de perfil e de olho fechado, com o gorro de três pontas e uma estrela pendurada num fio |
| `retrato-lua` | (placar) | o retrato | Recorte quadrado (256 × 256) do rosto da Lua, gravado pelo `render.ts` |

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
