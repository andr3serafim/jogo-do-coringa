# Arte das cartas como peça de coleção: auditoria e direção de arte

> 2026-12-09. Etapas 1 e 2 do pedido do autor ("elevar a arte de todas as cartas de todos os decks"). Direção **aprovada** (respostas
> no §4). O piloto do Bestiário (2, 6, 10) está feito e **aguarda aprovação** antes da produção (§7). O escopo é só a arte: nenhuma
> regra, lógica ou fluxo muda. A exceção é o Cordel (§6), que pede código e só entra se for aprovado à parte.

- **A arte de hoje:** `packages/web/art/` (origens SVG) e `packages/web/src/looks/` (os WebP que o jogo carrega).
- **O contrato de hoje:** `docs/superpowers/specs/2026-11-11-biblia-de-arte.md` (§2 o arquivo, §4 as cartas, §5 os pedidos).
- **Como a carta é montada no jogo:** `packages/web/src/ui/cards/ArtFace.tsx` (valor e naipe por cima, na cor de metal) e
  `packages/web/src/model/looks.ts` (`AURA` por faixa).

## 0. O teto, dito antes

Este trabalho produz **SVG desenhado à mão, em código**. Ele pode ficar muito mais rico que o de hoje: profundidade em camadas, luz de
recorte, brilho interno, textura por filtro, metal gravado, partículas. Mas **não chega ao realismo de uma pintura**. A ilustração
pintada, a de "peça de coleção" no sentido da Steam, sai de um ilustrador ou de um modelo de imagem. Para isso servem os `.md` de
prompt de cada carta e o SVG novo como referência de composição. Usar arte pintada por modelo de imagem pede duas decisões suas, já
anotadas na bíblia §6: a regra "Arte só original" e a declaração de IA no formulário da Steam. Isso não trava este trabalho.

## 1. Auditoria

### 1.1 O que existe

| Deck ou raça | Tem arte? | Cartas |
|---|---|---|
| **Cordel** (deck padrão do código) | Não: face tipográfica de cordel, desenhada por código (`Card.tsx`, `Face`) | as numéricas, sem pacote |
| **Bufão** (raça padrão, anda com o Cordel) | Não: o Coringa de chapéu de guizos (`Coringa.tsx`) e K/J/Q/A tipográficos | as especiais, sem pacote |
| **Bestiário** | Sim, SVG provisório | 9 numéricas (2 a 10) |
| **Celestial** | Sim, SVG provisório | 9 numéricas (2 a 10) |
| **Egípcio** (raça do Coringa Anúbis) | Sim, SVG provisório | K, J, Q, A, Selvagem e o retrato do placar |

São **23 ilustrações** e um recorte (o retrato). O Cordel e o Bufão não têm ilustração por desenho: o jogo os pinta por código, e a
regra do repositório diz que com eles "nada muda". A §4 traz isso como pergunta.

Como foi avaliado: uma folha de contato com cada carta montada como o `ArtFace` a monta (Cinzel 900, cor de metal, contorno do número,
traço do naipe, aura da faixa). Ela mostra a mão (81 px), o campo (48 px), a mini (34 px) e a carta ampliada a 300 px.

### 1.2 Problemas que pegam o conjunto todo

| Sev. | Problema | Onde |
|---|---|---|
| 🔴 | **A arte não aguenta ampliação.** O WebP tem 416 × 582, e ampliado fica mole e granulado. O SVG de origem é chapado: exportar maior não traz detalhe. | todas |
| 🔴 | **O contrato dos cantos está incompleto.** Na mão, o naipe fica **em cima à direita** (`ART_SIZE.hand`), não embaixo. A bíblia só protege dois cantos. Lua, asa ou halo claro nessa zona apagam o naipe. | Baleia, Pégaso, Arcanjo, Dragão, Leão Alado |
| 🟠 | **O banco de nuvens claras embaixo à direita** fica sob o naipe do campo. | Celestial 6 a 10, Dragão |
| 🟠 | **Fórmulas repetidas.** Figura central, simétrica e de frente em quase todas. Banco de nuvens no pé em 6 cartas. Halo de raios atrás em 6. "Busto sobre um triângulo" no Lobo, no Cervo e no Unicórnio. O mesmo grão por cima de tudo. | os dois decks |
| 🟠 | **Pouco contraste entre os decks.** O Bestiário 4, 6, 9 e 10 usa o mesmo azul-meia-noite do Celestial. Na mini, os dois decks se confundem. | Bestiário × Celestial |
| 🟠 | **A progressão de poder quase não aparece na arte.** As molduras das faixas 3 e 4 se parecem. "Colossal" quase não tem pista de escala: só a Águia e o Kraken trazem uma. | numéricas |
| 🟡 | **Sem camadas.** Cada SVG é um bloco só (um `<g>`). Os ids de filtro são genéricos (`b1`, `b2`…) e colidem se dois SVG entram na mesma página. | todas |
| 🟡 | **Moldura dupla.** A moldura desenhada na arte e o anel de 1,5 px do jogo correm lado a lado. | todas |

### 1.3 Carta a carta

**Bestiário**

| Carta | Sev. | Avaliação |
|---|---|---|
| 2 Morcego | 🟠 | Lê, mas as orelhas e o corpo lembram um coelho de asas; as estalactites são um zigue-zague cru; tudo simétrico. |
| 3 Aranha | 🟡 | A melhor silhueta do deck, legível a 34 px. Pernas de palito, sem volume; a teia é uma grade chapada. |
| 4 Lobo | 🟠 | Cabeça geométrica sobre um triângulo: a mesma encenação do Cervo e do Unicórnio. |
| 5 Urso | 🔴 | Cartum: cara de espanto, orelhas de pelúcia, garras soltas. Lê como piada, não como Dark Fantasy. |
| 6 Grifo | 🟠 | Lê como grifo, mas as asas saem das costas como um leque e o pescoço é um pau. |
| 7 Fênix | 🟡 | Boa cor e boa silhueta. A cauda são raios retos, e o mesmo leque volta no Leão e no Arcanjo. |
| 8 Hidra | 🟠 | Cinco cabeças iguais, coladas umas nas outras, com cara de jacaré de desenho; os pescoços parecem colunas. |
| 9 Kraken | 🔴 | Lê como um capuz rosa com máscara; os tentáculos são macarrão. A 44 px não é um kraken. |
| 10 Dragão Ancestral | 🔴 | A carta "quase divina" é uma máscara de frente com rabo de diabo. A borda corta as asas, e os chifres ficam sob o "10". |

**Celestial**

| Carta | Sev. | Avaliação |
|---|---|---|
| 2 Borboleta | 🟡 | Limpa e legível, mas chapada; as flores parecem pirulitos escuros. |
| 3 Beija-flor | 🟡 | Bom tema, mas o pássaro ocupa só ~25% da altura e a flor rosa disputa o olhar. |
| 4 Cervo Branco | 🟠 | Corpo em cone; a galhada é boa. É a mesma encenação do Lobo e do Unicórnio. |
| 5 Unicórnio | 🟠 | Corpo em cone, crina bonita. Divide com o Pégaso a silhueta de "cavalo branco". |
| 6 Pégaso | 🔴 | Pernas de fita (anatomia quebrada). Na mão, o naipe cai na lua clara; no campo, nas nuvens. |
| 7 Leão Alado | 🟠 | Cara de cartum e juba em estrela. O naipe do campo cai nas nuvens. |
| 8 Águia Gigante | 🟡 | Boa ideia de escala (o castelo minúsculo), mas a águia é chapada e pequena para "colossal". |
| 9 Baleia Celeste | 🔴 | Ideia linda, mas a lua crescente fica **exatamente** onde a mão põe o naipe. A baleia é uma silhueta chapada. |
| 10 Arcanjo | 🔴 | Boneco sem rosto, armadura que parece abajur, espada pequena. Asas e halo enchem a faixa de cima, e o "10" cai no ouro claro. |

**Raça Egípcia**

| Carta | Sev. | Avaliação |
|---|---|---|
| K Máscara do Faraó | 🟡 | Lê bem; o rosto é chapado. |
| J Khopesh de Rá | 🔴 | Lê como um "?" ou uma cobra: a forma de foice não diz "espada". O cabo é minúsculo. |
| Q Escudo de Hórus | 🟠 | Lê como escudo, mas na mini o Olho de Hórus vira um "R", e há uma letra por cima da carta (o Q). |
| A Adaga de Set | 🟡 | Boa silhueta, a melhor da raça. |
| Coringa Anúbis | 🟠 | Escuro sobre escuro, lê como cavalo ou cão, e a orelha parece um obelisco. É um retrato, não um artefato. |

**Total:** 🔴 7 (Urso, Kraken, Dragão, Pégaso, Baleia, Arcanjo, Khopesh) · 🟠 9 · 🟡 7. Nenhuma carta fica como está.

## 2. Contrato novo de cada arquivo (vale para os três)

Mantém tudo da bíblia §2. Muda ou acrescenta isto:

1. **Mesmos nomes e chaves.** O jogo troca as imagens sem mudar código. A cor de metal só muda em `catalog.ts`, e só se a paleta
   pedir. `AURA` e o número 10% menor já estão no código e não mudam.
2. **Três zonas calmas, não duas.** Em fração da carta:
   - **Valor**, em cima à esquerda: x 0–45%, y 0–30%. No **10**, x 0–65%, porque são dois dígitos.
   - **Naipe da mão**, em cima à direita: x 68–100%, y 0–28%.
   - **Naipe do campo e da mini**, embaixo à direita: x 58–100%, y 70–100%.

   "Calma" quer dizer tom escuro, abaixo de ~35% de luminância, e pouco detalhe, porque o metal é claro. Na prática, a faixa de cima é
   céu escuro. A cabeça da criatura fica entre y 30% e 45%, e o peso da figura desce para o centro e a esquerda.
3. **Camadas com nomes fixos**, iguais em todos os arquivos. São grupos de camada do Inkscape, que abrem como camadas no Inkscape, no
   Figma, no Illustrator e no Affinity:

   | id | O que tem |
   |---|---|
   | `fundo` | `fundo-longe` (céu, horizonte) e `fundo-meio` (paisagem, arquitetura) |
   | `criatura` ou `artefato` | `…-sombra`, `…-corpo`, `…-detalhe` (escama, pelo, gravura) e `…-luz` (recorte e brilho interno) |
   | `primeiro-plano` | o que passa na frente da figura e dá profundidade |
   | `efeitos` | partículas, névoa volumétrica, raios, brasas |
   | `moldura` | o metal gravado da faixa |
   | `guia-valor` | número e naipe de exemplo, em Cinzel, nas três posições. Vem `display="none"` e o export o tira. |

   Os ids de `defs` levam o prefixo da carta (`b10-brilho`, `c06-nevoa`…), para não colidirem.
4. **O número e o naipe não entram na imagem que o jogo carrega.** Uma imagem serve aos quatro naipes, e o jogo pinta o valor por
   cima. Eles existem só como camada-guia, para quem editar a arte ver onde ficam.
5. **Ampliação.** O SVG é a origem em vetor. Um script exporta PNG de 1248 × 1746 (3×) para ver ampliado e para servir de referência
   a outra ferramenta. O jogo segue com WebP de 416 × 582 (q 82): a mão tem no máximo 104 px de largura, então isso já é 4×. Hoje não
   existe tela de carta ampliada no jogo; a origem fica pronta para quando existir.

## 3. Direção por deck

### 3.1 Bestiário: "Noite selvagem" (Dark Fantasy)

- **Conceito:** um bestiário da noite. Em cada carta, uma fonte de luz que faz parte da cena (lua, brasa, relâmpago, bioluminescência)
  recorta a criatura contra o escuro. Anatomia de verdade: pelo, escama, membrana, garra.
- **Paleta:** a base é preto-musgo e carvão (`#0d1210`, `#17120f`). Os acentos variam por carta: verde de pântano, vinho-sangue
  `#6b1420`, brasa âmbar `#e08a2a`, luar prata `#c9d4dc`. **O azul-meia-noite sai do deck**: ele fica com o Celestial.
- **Metal (moldura) por faixa:**
  - 1: fio de ferro.
  - 2: ferro com rebites.
  - 3: bronze gravado com runas de garra.
  - 4: bronze e ouro velho, com cantoneiras em garra e gemas âmbar.
  - 5: ouro velho com filigrana e um olho de dragão no topo.

  A cor de metal do `catalog.ts` fica, salvo ajuste de contraste.
- **Aura dentro da arte**, somada à aura do código:
  - 1: só luz natural.
  - 2: recorte forte.
  - 3: brilho sobrenatural (runas, fogo vivo).
  - 4: o ambiente reage (tempestade, névoa tóxica).
  - 5: halo e partículas de ouro.

| Carta | Criatura | Composição |
|---|---|---|
| 2 | Morcego-vampiro | Em ¾, mergulhando para quem olha, com as asas assimétricas (uma em escorço). A lua vermelha fica baixa e atravessa a membrana. Estalactites gotejando em primeiro plano. Foco nas presas e nos olhos. |
| 3 | Viúva-negra | Vista de cima em ¾ numa teia entre galhos mortos. A ampulheta brilha fraco em vermelho; gotas de orvalho refletem o luar. Um fio desfocado passa em primeiro plano. |
| 4 | Lobo cinzento | Corpo inteiro numa rocha nevada, uivando para a lua, que fica à meia altura. Vapor do hálito, olhos âmbar, pelo com direção. Deixa de ser busto. |
| 5 | Urso-pardo, o Berserk | De frente e simétrico, erguido no meio do rio, os dois braços abertos com as palmas e as garras à mostra, rugindo, olhos em brasa sob a testa franzida, cicatrizes no peito. Luz de tocha por baixo, luar no recorte e um bafo vermelho de fúria atrás. Peso e ameaça. |
| 6 | Grifo | Pousando num penhasco, com as asas em V. As garras de águia agarram a rocha e o corpo é de leão. Um relâmpago faz o recorte; as pontas das penas brilham. |
| 7 | Fênix | Sobe de uma pira de cinzas, com as asas arqueadas em volta de uma coluna de fogo e o pescoço em S. As penas acabam em línguas de chama. Brasas e ar ondulando de calor. |
| 8 | Hidra | Cinco cabeças, cada uma num ângulo e com uma expressão: uma dá o bote para quem olha, uma ruge, uma se enrola, uma sibila, uma tem o chifre partido. Pântano bioluminescente. Escudo partido e lanterna de um guerreiro em primeiro plano, para dar escala. |
| 9 | Kraken | Câmera na linha do mar, na tempestade. Olho gigante, bico e tentáculos com ventosas em volta de um galeão maior que o de hoje, para a escala se ler. Relâmpago. Mar verde-abissal e kraken vinho. |
| 10 | Lusacan | O dragão ancestral da noite, deus antigo, que também dá o golpe do Juízo Final (decisão do autor, 2026-12-09). De frente e simétrico, agachado num pico entre ruínas góticas, de asas abertas diante de uma lua cheia de prata. Corpo de obsidiana com runas, veios e um selo no peito em violeta; céu de nebulosa. A cabeça fica abaixo do "10". Paleta e metal da marca LUSACAN (prata-lavanda `#e8e2ff`), a única carta fora do ouro da faixa 5. |

### 3.2 Celestial: "Céu da aurora" (Celestial Fantasy), refeito em 2026-12-09

A primeira versão foi reprovada. As nove cartas chamavam o mesmo céu (`sky()` de `celestial/ceu.ts`): a mesma névoa lilás, a mesma cúpula
e o mesmo véu. Com figuras pálidas e pequenas sobre esse fundo claro, o deck lia como a mesma carta nove vezes e perdia o contraste. O
Bestiário passa porque cada carta tem uma cor própria, uma fonte de luz forte e uma figura grande recortada contra ela. O Celestial novo
segue essa estrutura e troca a noite pela luz:

- **Cada carta desenha o próprio céu.** Do comum, ficam só a máscara das zonas calmas e o escurecimento delas.
- **Uma fonte de luz forte por carta,** baixa e no centro, atrás da figura. O zênite é profundo e saturado, e é isso que escurece as
  três zonas sem véu.
- **A figura ocupa de 55% a 70% da altura,** com luz de recorte quente e o lado da sombra frio e saturado.
- **Figura branca nunca sobre névoa clara.** O cervo, o unicórnio, o pégaso e o arcanjo ganham sombra azul ou violeta e borda de ouro
  contra um tom médio ou escuro. A conferência é pelo valor: a folha de contato em cinza.
- **Uma família de cor por carta,** para as nove se separarem a 44 px, como as do Bestiário.
- **Metal por faixa e aura:** como antes (prata; prata com pérolas; prata e ouro com estrelas; ouro branco com asas; ouro com raio).

| Carta | Criatura e composição | Família de cor | A luz |
|---|---|---|---|
| 2 | Morfo de frente e simétrica, asas abertas de ponta a ponta, sobre um lírio aceso num lago | azul-cobalto e ciano sobre verde-petróleo | o lírio, embaixo |
| 3 | Beija-flor grande de perfil, asas em V, o bico numa flor-trombeta acesa | coral e rosa da alvorada, corpo esmeralda | o sol nascente, atrás, e a boca da flor |
| 4 | Cervo branco de frente, cabeça e peito, galhada de luz aberta como asas | esmeralda profundo e ouro | raios de sol entre os troncos, atrás da cabeça |
| 5 | Unicórnio em retrato de perfil, cabeça e pescoço, crina em fitas, chifre aceso | magenta e menta de aurora boreal | a aurora e o chifre |
| 6 | Pégaso de corpo inteiro, de perfil, saltando para o alto, asas erguidas em V | safira de tempestade e âmbar | o sol nascendo atrás do mar de nuvens |
| 7 | Leão alado de corpo inteiro, sentado de perfil num rochedo, asa erguida | ametista e ouro | a lua cheia, atrás da figura |
| 8 | Águia em retrato de perfil, cabeça e pescoço enchendo a carta | cobre e bronze do poente | o sol baixo, à frente do bico |
| 9 | Jubarte nadando pelo céu, subindo para a esquerda, estrelas no dorso | azul-marinho e prata | a Via Láctea e a lua, à esquerda |
| 10 | Arcanjo inteiro, visto um pouco de baixo, asas abertas, espada de ponta para baixo | ouro intenso com azul-real nos cantos | um rasgo de luz nas nuvens, atrás do halo |

A tabela é a da arte aprovada (segunda revisão, §7.3). A Borboleta é a referência de qualidade do deck e dos próximos: figura
icônica, frontal ou de perfil limpo, detalhe em camadas e uma luz focal. Pose em ¾ com anatomia complexa saiu grosseira no vetor e
foi trocada por frente ou perfil.

### 3.3 Raça Egípcia: "Tesouro da tumba" (Mythic Fantasy)

- **Conceito:** a assinatura da raça fica: tumba de lápis-lazúli e ouro, hieróglifos apagados, feixe de luz de cima, pedestal. A
  **montagem** de cada artefato muda, para as cinco cartas serem um conjunto sem serem a mesma carta.
- **Paleta:** lápis `#1b2a6b`, turquesa `#2bb3a6`, ouro `#e2b04a`, cornalina `#b3362b`, obsidiana.
- **Metal:** ouro com lótus e papiro gravados, e um escaravelho no topo do Coringa. Todas na faixa 3 (`RACE_TIER`); a cor `#ffd98a` fica.

| Carta | Artefato | Composição |
|---|---|---|
| K | Máscara do Faraó | De frente, sobre o pedestal, com uma mesa de oferendas e fumaça de incenso. Ouro com volume, lápis nas listras, a naja com olhos de cornalina. |
| J | Khopesh de Rá | Inclinada num suporte, **grande e inconfundível como espada**: guarda, cabo, lâmina em foice com hieróglifos gravados e o fio aceso. O disco solar de Rá atrás. |
| Q | Escudo de Hórus | Encostado num sarcófago, com o Olho de Hórus em relevo e um falcão de asas abertas gravado em volta. Desenho fiel ao *udjat*, sem o traço que vira "R". |
| A | Adaga de Set | Flutua na vertical, de ponta para baixo, sobre um poço de luz vermelha. Duas serpentes se enrolam na guarda (o caos de Set). Lâmina de obsidiana com reflexo. |
| Selvagem | **Ídolo de Anúbis** | Busto-estátua de basalto e ouro num pedestal, ladeado por vasos canópicos. Olho de ouro aceso e orelhas de chacal certas. Passa de retrato a **artefato**. O retrato do placar sai da cabeça desse busto. |

## 4. Decisões que preciso de você antes do piloto

1. **Que deck é o "Padrão"?** No código, o padrão é o **Cordel**, uma face tipográfica sem ilustração, com a raça Bufão. Dar
   criaturas ao Cordel muda a identidade dele e pede código novo (`artOf`, `PackId`, um pacote novo), o que sai do "só arte".
   - **Recomendo:** o Cordel e o Bufão ficam de fora, e o escopo são Bestiário, Celestial e Egípcio.
   - Se por "Padrão" você quis dizer o Bestiário, é exatamente isso.
2. **Número e naipe como camada-guia escondida**, fora da imagem do jogo (§2.4). **Recomendo sim.** Gravar o valor na imagem
   multiplicaria cada deck por quatro (36 imagens) e quebraria o 10% menor que o jogo aplica.
3. **Unicórnio (5) × Pégaso (6).** Os dois são cavalos brancos. **Recomendo manter os dois**, separando pela encenação (§3.2): o
   unicórnio na terra, empinando, sem asas; o pégaso rompendo nuvens, visto de baixo. A 44 px, asa e chifre já são marcas fortes. A
   alternativa é trocar o 5 por um animal natural grande (por exemplo, um Tigre Branco).
4. **O Selvagem como Ídolo de Anúbis** (estátua), para cumprir "as especiais são artefatos". **Recomendo sim.**
5. **PNG grande fora do git:** o script os gera em `packages/web/art/_render/` (ignorado pelo git). No repositório entram só o SVG, o
   `.md` e o WebP do jogo. São ~23 PNG de 2–3 MB que se refazem a qualquer hora.
6. **Piloto:** **recomendo o Bestiário**, com o 2 Morcego (baixa), o 6 Grifo (média) e o 10 Dragão (topo).

**Respostas do autor (2026-12-09):**

1. O "Padrão" é o Cordel. Ele também ganha arte, com a proposta do §6.
2. Sim, número e naipe vão numa camada-guia escondida.
3. Sim, o Unicórnio e o Pégaso ficam os dois, separados pela encenação.
4. Sim, o Selvagem vira o Ídolo de Anúbis.
5. Sim, o PNG grande fica fora do git.
6. Sim, o piloto é o Bestiário com 2, 6 e 10.

## 5. Como será produzido (depois da aprovação)

- **Arquivos por carta**, em `packages/web/art/<deck>/`, com o nome de hoje:
  - `<nome>.svg`: a origem em camadas.
  - `<nome>.md`: o prompt, com criatura, pose, cena, luz, paleta e estilo. Traz o pedido em inglês no molde da bíblia §5 e o que evitar.
- **Gerador:** `packages/web/art/gerador/`, em Node puro.
  - `lib.ts` traz as camadas, a moldura por faixa, a camada-guia e os filtros comuns.
  - `<deck>/<nome>.ts` desenha uma carta.
  - `gerar.ts` grava os SVG. Uso: `node art/gerador/gerar.ts [prefixo…]`, a partir de `packages/web`.
- **Exportação:** `packages/web/art/gerador/render.ts`, script de Node puro com o Chromium do Playwright, que já é dependência da web.
  Fica fora do `src` e do `pnpm check`. Uso: `node art/gerador/render.ts bestiario/02-morcego …`, ou `bestiario`, ou
  `--folha bestiario`. Ele gera:
  - o WebP 416 × 582 q 82 em `src/looks/<deck>/`;
  - o PNG 1248 × 1746 em `art/_render/`;
  - o recorte `retrato-anubis.webp` (256 × 256);
  - uma folha de contato montada como o `ArtFace`, em mão, campo, mini, 44 px e ampliada.
- **Documentação:** a bíblia (§2 as zonas e as camadas, §4 as cenas, §5 os pedidos), o `art/LEIAME.md` e o `art/PROCEDENCIA.md` novo.
- **Verificação (etapa 5):**
  - A folha de contato de cada deck.
  - Número e naipe nas três zonas, nos quatro naipes.
  - Um script confere que todo SVG tem os seis grupos com os ids do §2.3 e nenhum id de `defs` repetido entre arquivos.
  - Um `git diff --stat` mostra que todo WebP antigo foi trocado.
  - Nenhum arquivo de código mexido, a não ser, se preciso, as cores de `catalog.ts`.

## 6. Proposta para o Cordel (pede aprovação à parte)

Hoje o Cordel é a aparência padrão: face tipográfica de papel e tinta, desenhada em código (`Card.tsx`), com a raça Bufão nas
especiais. Dar arte a ele é o único ponto deste trabalho que **mexe em código e numa regra da web**: "com a aparência padrão (Cordel)
nada muda" (`packages/web/CLAUDE.md`).

### 6.1 Direção: "Folheto de feira" (xilogravura)

- **Estilo:** xilogravura de capa de cordel. Tinta preta chapada sobre papel cru, talho de goiva visível e uma só cor de destaque
  (vermelho-urucum), que cresce com a faixa. É o que separa o Cordel dos três decks pintados e casa com a face de papel que ele já tem.
  O SVG faz isso bem: é forma chapada e talho, não pintura. É o deck em que o vetor chega mais perto do acabamento final.
- **Criaturas:** do sertão ao encantado, todas conhecidas no Brasil.
  - **Faixa 1:** 2 Calango, 3 Urubu.
  - **Faixa 2:** 4 Carcará, 5 Onça-pintada.
  - **Faixa 3:** 6 Lobisomem, 7 Mula-sem-cabeça.
  - **Faixa 4:** 8 Cobra-Grande (Boiúna), 9 Mapinguari.
  - **Faixa 5:** 10 Boitatá.
  - Fora do Brasil, os seres do folclore pedem a ficha da carta (nome + uma linha). Isso é texto de interface, fora deste escopo.
- **Metal:** tinta (`#1c140c`) no valor e no naipe, que é o que a face de hoje já usa. A aura das faixas 3–5 fica em vermelho-urucum.
- **Especiais do Bufão** (artefatos da raça do Coringa, como pede a regra):
  - **K:** a Coroa de Guizos.
  - **J:** o Cetro do Bobo (marotte).
  - **Q:** a Máscara de Duas Caras.
  - **A:** o Dado de Osso.
  - **Selvagem:** a Carta Primeira, o curinga original, num relicário.

### 6.2 O que muda no código

- `model/looks.ts`:
  - `PackId` passa a incluir `cordel` e `bufao`.
  - `artOf` deixa de devolver `null` para eles.
  - `packsOf` passa a carregar os dois.
- `looks/catalog.ts`:
  - `ART_META` ganha as 14 cartas.
  - `looks/load.ts` ganha os dois pacotes, com pastas `src/looks/cordel/` e `src/looks/bufao/`.
- `Card.tsx` passa a usar a `ArtFace` também no Cordel. A face tipográfica de hoje fica como reserva, enquanto o pacote carrega.
- **O custo de rede:** o padrão é a aparência de toda partida, então os ~14 WebP (~300 KB) passam a carregar sempre. Seguem por
  `import()`, fora do limite de 205 KB do JS inicial, mas pesam no primeiro jogo de quem nunca trocou de aparência.
- **Testes e regra:**
  - Os testes que assumem "Cordel = sem arte" mudam: `looks`, `ArtFace`, `Card` e o smoke de tamanho.
  - A frase do `packages/web/CLAUDE.md` é reescrita.
  - Pela regra do repositório, isso é "lógica/configuração" e pede `pnpm check`.

### 6.3 Recomendação

- Fazer o Cordel **num PR próprio, depois** dos três decks ilustrados. É o único com mudança de código e o que todo jogador vê
  primeiro, então merece revisão sozinho.
- O piloto dele seria o mesmo: 2, 6 e 10, mais a Coroa de Guizos.

## 7. Estado

### 7.1 O piloto (Bestiário 2, 6, 10)

- **Gerado:** `art/bestiario/{02-morcego,06-grifo,10-dragao}.{svg,md}` e os WebP do jogo em `src/looks/bestiario/`.
  - O PNG grande e a folha de contato ficam em `art/_render/`, fora do git.
- **Conferido:**
  - **Camadas e ids:** os seis grupos de camada em cada SVG. Entre os três arquivos, os únicos ids repetidos são os das camadas, que
    o contrato pede iguais; os de `defs` têm prefixo próprio.
  - **Arquivos e lint:** WebP de 416 × 582, PNG de 1248 × 1746, lint do gerador limpo.
  - **Legibilidade:** a folha de contato usa os tamanhos do `ArtFace`, que já trazem os 10% a menos. Nela, número e naipe leem em mão
    (81 px), campo (48 px) e mini (34 px), e a carta se reconhece sem marca a 44 px.
- **Ampliação:** o jogo não tem hoje vista ampliada de carta; o maior tamanho é a mão. A carta em tela cheia sai do SVG ou do PNG 3×.
  Se uma vista de zoom entrar, o WebP de 416 px fica mole acima de ~1,5×, e aí vale um WebP 2×, com o dobro do peso por carta.
- **Mudança na moldura da faixa 5:** o olho de dragão saiu do topo, onde ficava atrás do "10", e foi para o pé, no lugar da gema que
  a faixa 4 usa ali.
- **Lusacan no 10 (pedido do autor, depois do primeiro piloto):** o Dragão Ancestral dourado virou Lusacan, o dragão da noite da
  marca, que também dá o golpe do Juízo Final.
  - **Moldura:** a carta passa um metal próprio ao gerador (`CardSpec.metal`), prata e violeta no lugar do ouro.
  - **Catálogo:** em `src/looks/catalog.ts`, o nome vira "Lusacan" e o metal `#e8e2ff`; o teste do catálogo acompanha a mudança.
  - **Zona calma:** o luar e o halo da lua somem acima de y 126.
  - **Ponto fraco conhecido:** a lua ainda aparece numa lasca entre a raiz das asas e o quadril.

### 7.2 A produção (as 23 cartas, 2026-12-09)

- **Gerado:** os 23 SVG e os 23 `.md` de `art/{bestiario,celestial,egipcio}/`, os WebP do jogo em `src/looks/` e o retrato do placar.
  - O gerador fica no repositório (`art/gerador/`): uma carta por arquivo, mais o comum de cada deck (`celestial/ceu.ts`,
    hoje só a máscara das zonas calmas, e `egipcio/tumba.ts`). O `render.ts` grava também o retrato do Anúbis, recortado da cabeça do Ídolo.
  - Procedência em `art/PROCEDENCIA.md`; `art/LEIAME.md` e a bíblia (§1, §2, §4, §5) descrevem a arte nova.
- **Conferido:**
  - **Camadas e ids:** nos 23 SVG, as seis camadas na ordem, os quatro grupos da figura (`…-sombra`, `-corpo`, `-detalhe`, `-luz`) e os
    dois do fundo; os ids de `defs` com o prefixo da carta, sem repetição. Texto só na camada-guia, que vem escondida.
  - **Leitura:** as folhas de contato dos três decks, nos tamanhos do `ArtFace`: valor e naipe leem em mão, campo e mini, e cada carta se
    reconhece sem marca a 44 px.
  - **Código:** lint e tipos do gerador limpos; typecheck da web e os testes do catálogo e da interface passam.
- **Catálogo:** o Coringa Egípcio passa a se chamar "Ídolo de Anúbis" (só o nome da arte, que vai no `<title>` do SVG; o jogo não o
  mostra). O teste do catálogo acompanha.
- **Pontos fracos conhecidos:**
  - O Q do Egípcio, a 34 px (mini), ainda pode lembrar letras: a gota e a espiral do udjat são separadas, mas pequenas demais nesse
    tamanho.
  - O Arcanjo é simétrico e frontal por direção; a capa e as asas pendentes dão a massa, mas a pose segue parada.
  - Vetor por código tem um teto: a profundidade de pintura vem da versão pintada, com os pedidos dos `.md`.
- **Ajuste de luz (revisão do autor):** o Celestial tinha luz branca e brilho demais. Nas cartas 2 a 9, o centro do céu, as fitas de aurora,
  o bokeh, a poeira e os halos caíram a cerca de um quarto; o Arcanjo ficou com 90% do brilho e segue como a única carta acesa. No
  Ídolo de Anúbis, o feixe de cima ficou mais estreito e com 42% da força (`beamStrength` da tumba), e a auréola, a menos da metade.
- **Fora daqui:** o Cordel (§6) segue à espera de aprovação, num PR à parte.

### 7.3 Segunda revisão do Celestial e o Berserk (2026-12-09)

- **Reprovadas pelo autor:** as cartas 4, 5, 7, 8 e 9 do Celestial, abaixo do nível da Borboleta; depois o 7 de novo (a quimera precisa
  de corpo inteiro), com o pedido de levar a melhoria ao 3 e ao 6. Do Bestiário, o 5.
- **Refeito:**
  - **Celestial 3 a 9:** cada carta com o próprio céu e a própria família de cor (tabela do §3.2). O 7 é o leão de corpo inteiro,
    sentado, com o babado da cara e a juba cheia; o 6, o pégaso com anatomia de cavalo (cunha da cabeça, cernelha, garupa, jarrete) e
    o mar de nuvens em faixas.
  - **Bestiário 5:** o urso passou de ¾ para frontal e simétrico, o Berserk: braços abertos, palmas e garras, olhos em brasa, o tronco
    recortado na linha d'água.
  - **`celestial/ceu.ts`:** ficou só a máscara das zonas calmas; o céu, o bokeh e a poeira comuns saíram, porque nenhuma carta os usa.
- **O 10 do Bestiário:** uma prévia do Lusacan no mesmo estilo (asas de membrana em arcos, juntas, escamas no peito) foi mostrada e o
  autor manteve o original.
- **Conferido:** folhas de contato em cor e em cinza dos dois decks; lint e tipos do gerador.
