# Arte das aparências (decks e raças)

As **origens** das ilustrações dos decks e das raças do Coringa (`docs/superpowers/specs/2026-11-10-decks-e-racas-design.md`, §5). Ficam
fora do bundle: o jogo carrega os `.webp` de `packages/web/src/looks/`.

- **Desenho original do projeto**, feito em SVG por código, sem decalque nem imagem de terceiros. A direção de 2026-12-09
  (`docs/superpowers/specs/2026-12-09-arte-cartas-direcao.md`) refez as 23 cartas como peças de coleção; o deck Humano e a raça
  Corte Real (2026-12-11), o deck Egípcio (2026-12-25) e as raças Bestial e Celestial (2026-12-27) seguem a mesma direção. Uma versão pintada pode substituir os `.webp` com os mesmos nomes.
- Cada SVG tem 300 × 420 de `viewBox` e as camadas fixas da direção §2: `fundo`, `criatura` ou `artefato`, `primeiro-plano`, `efeitos`,
  `moldura` e `guia-valor` (escondida, com o número e o naipe só como guia). Os ids de `defs` levam o prefixo da carta (`b05-`, `c09-`,
  `ea-`, `g07-`…). As três zonas do valor e dos naipes vêm escuras; o Coringa não tem marcas nos cantos.
- Ao lado de cada SVG, um `.md` com a cena, as camadas e o pedido em inglês para uma versão pintada.
- `bestiario/`, `celestial/`, `humano/` e `egito/`: uma numérica por valor (`02` a `10`). `egipcio/`, `real/`, `bestial/` e
  `celeste/`: as especiais (`k`, `j`, `q`, `a`) e o Coringa. O deck Egípcio mora em `egito/` porque `egipcio` já é o id da raça, e deck e raça
  dividem o mapa de pacotes; pelo mesmo motivo, a raça Celestial é `celeste/`.

## O gerador

Fica em `gerador/` e roda em Node puro (nada disso entra no `pnpm check`):

```
node art/gerador/gerar.ts                       # grava todos os SVG (ou um prefixo: bestiario/05, egipcio)
node art/gerador/render.ts bestiario            # exporta um deck (ou cartas: celestial/10-arcanjo)
node art/gerador/render.ts --folha egipcio      # só a folha de contato
```

- `gerar.ts` lista as cartas; cada carta é um arquivo (`bestiario/05-urso.ts`…). `lib.ts` tem a moldura, as camadas e as formas comuns;
  `celestial/ceu.ts` só a máscara das zonas calmas (cada carta do Celestial pinta o próprio céu) e `egipcio/tumba.ts`, o cenário comum
  do Egípcio. `humano/comum.ts` tem as texturas, as partículas e a sombra das zonas calmas do Humano e da Corte Real; `real/salao.ts`, o
  salão comum das relíquias da Corte Real. `egito/comum.ts` tem o relevo do deck Egípcio e do Coringa Anúbis: um filtro que lê a silhueta de
  cada peça como altura e a ilumina (`relief`), e as contas que giram e espelham o caminho sem girar a luz (`place`, `move`, `mirror`).
- As matérias do Bestiário (2026-12-25), cada uma no seu módulo: `pelo.ts` (o corpo como relevo de massas, `bulk`, e o pelo mecha a mecha),
  `molhado.ts` (a pele lisa pintada ponto a ponto pela luz da cena, `hide`; também o basalto do Coringa Anúbis), `escama.ts` (couro de
  réptil), `pena.ts`, `fogo.ts`, `casca.ts` (madeira morta) e `natureza.ts` (rocha, serra nevada, pinheiros). Pelo e pena pesam no SVG (até
  1,3 MB); o WebP do jogo não passa de 42 KB.
- As matérias que o Celestial somou (2026-12-26): em `pelo.ts`, o pelo curto e assentado (`sleek`, com `hug` para ele seguir a beira e `contour`
  para recortá-lo), a crina em fitas (`tress`) e em tufos (`tufts`); `asa.ts`, a asa inteira, do osso às penas de voo; `nuvem.ts`, a nuvem com
  volume; `tecido.ts`, o pano em pregas. A Baleia usa a pele de `molhado.ts`.
- O que o Humano somou (2026-12-26): `armadura.ts`, a placa que reflete a cena da carta (`shine`, `forge`), o pano liso aceso pela mesma cena
  (`fabric`) e as mãos de luva fechadas num cabo (`gloves`; com `palm`, a mão do arco, vista pela palma); `dress` veste um corpo de massas
  (manga, bota, capuz) e `rod` arredonda uma vara (o arco, uma correia). As placas não leem o comando `A` do caminho: use `disc` para círculo.
  Com `bare`, a mão é nua, sem costura. `sleeve` é o caminho de um braço ou perna para o `barrel`, `thorn` é o espinho com o pé dele e
  `chain`, a malha de ferro. Peça de `plate` ou de `fabric` nasce antes de se montarem os `defs`, ou fica sem o recorte dela. `escultura.ts`
  modela ampliado o que é pequeno na carta (`clay`) e pinta (`flesh`): crânio, chifre, máscara e o rosto que fica no escuro (`faceParts`).
- O que as raças Bestial e Celestial somaram (2026-12-27): `talha.ts`, o entalhe de osso, couro, madeira, ferro velho, prata, ouro e porcelana. `bench`
  abre a bancada da carta; `carve` faz uma peça e `strap`, uma tira; o `tint` muda a cor de ponto para ponto, `glow` deixa a luz atravessar e
  `contour` dá a beira que as outras peças medem. Toda peça nasce antes de se montarem os `defs`, ou fica sem o recorte dela. `bestial/comum.ts` tem
  a clareira de noite, o âmbar e o capim; `celeste/comum.ts`, o céu, o mar de nuvens (`sea`), a pedra-da-lua e as matérias. As relíquias pesam
  no SVG (de 0,6 a 1,3 MB, como pelo e pena).
- `render.ts` desenha o SVG no Chromium do Playwright (dependência da web): grava o WebP do jogo (416 × 582, qualidade 0,82) em
  `src/looks/<deck>/`, o PNG 3× (1248 × 1746) e a folha de contato em `art/_render/` (fora do git). Ao exportar
  `egipcio/coringa-anubis`, grava também o retrato do placar (`src/looks/egipcio/retrato-anubis.webp`, 256 × 256, a cabeça do Ídolo); o mesmo com
  `real/coringa-bufao-real` (`src/looks/real/retrato-bufao-real.webp`, a cabeça do Bufão Real), `bestial/coringa-bode` (`retrato-bode.webp`) e
  `celeste/coringa-lua` (`retrato-lua.webp`).
- `insignias.ts` desenha as oito insígnias das patentes sem SVG: `insignias/forja.ts` é um pintor de relevo (cada peça é uma silhueta com um
  perfil, que vira altura e reflete um estúdio de mentira) e `insignias/patentes.ts`, os desenhos. Grava `src/assets/patentes/*.webp` (384 × 384,
  qualidade 0,85) e o PNG grande em `art/_render/insignias/`; `--rascunho` faz só o PNG, em 1 a 2 s por peça.
- `conquistas.ts` desenha com a mesma forja as medalhas das conquistas: `conquistas/medalhas.ts` tem os três fundos (bronze de corda, prata de
  gomos, ouro de raios: a forma também muda, para se distinguirem sem a cor) e as versões lisas, sem figura, para onde aparecem miúdas;
  `conquistas/figuras.ts`, as 32 figuras, a interrogação da secreta e a fita do título. A figura é a mesma nas três cores: a tela põe uma por
  cima da outra. Grava `src/assets/conquistas/*.webp` (240 × 240, qualidade 0,85) e o PNG de 600 px em `art/_render/conquistas/`; a fita, que é
  item da mochila, vai para `src/assets/guizos/titulo.webp`, recortada (`zoom`) para encher o quadro. `node art/gerador/conquistas.ts [--rascunho] [nomes]`.
- `guizos.ts` (E3 da progressão) usa a mesma forja para o guizo, o ovo surpresa e a Moldura do Almanaque (`guizos/pecas.ts`). Grava `src/assets/guizos/*.webp`
  (384 × 384, qualidade 0,85) e o PNG grande em `art/_render/guizos/`, que o protótipo lê. O guizo de até 24 px é vetor, no `Coin.tsx`.
- `molduras.ts` (E5) desenha com ela as molduras da loja (`molduras/pecas.ts`: Borboleta, Eclipse e Casa), no mesmo tamanho e na mesma pasta dos itens, com o
  PNG grande em `art/_render/molduras/`.
- `placas.ts` desenha com ela as três peças que acompanham a moldura do retrato (`placas/pecas.ts`): a placa do nível, o medalhão do correio e o contador das
  cartas, no metal e no esmalte de cada patente e de cada moldura de vestir. Grava `src/assets/placas/<peça>-<família>.webp`, recortadas. Patente ou moldura
  nova pede a família dela em `FAMILIES`. `node art/gerador/placas.ts [--rascunho] [famílias]`.
- A folha de contato monta cada carta como o `ArtFace` (Cinzel 900, cor de metal, aura da faixa) na mão, no campo, na mini e a 44 px.
  É ali que se confere a leitura do número e do naipe.

Os SVG usam filtros (`feGaussianBlur`, `feTurbulence`): por isso o jogo usa a imagem pronta, e não o SVG ao vivo (spec §9, desempenho).

## Levar esta arte para outra ferramenta ou outra pessoa

Estes arquivos são do repositório, em formatos abertos: nada neles depende de quem os desenhou. Abrem em qualquer editor de vetor
(Inkscape, Illustrator, Figma, Affinity) e em qualquer navegador; as camadas abrem como camadas. Para uma ferramenta de IA de desenho
ou um ilustrador, o que acompanha é o `.md` da carta e `docs/superpowers/specs/2026-11-11-biblia-de-arte.md`: o contrato de cada arquivo
(proporção, zonas escuras, nada escrito, o mesmo nome) e a descrição de cada carta.

O PNG 3× de `art/_render/` serve de referência de composição. Quando uma carta for refeita fora do gerador, a origem nova entra nesta
pasta com o mesmo nome (em vetor ou em imagem grande), e a procedência (ferramenta, modelo, data, pedido) em `PROCEDENCIA.md`.

## Credencial de conteúdo

Os SVG e os WebP gravados em 2026-11-11 levavam uma credencial de conteúdo (C2PA) embutida. Os de 2026-12-09 saem do gerador sem ela;
a procedência de cada carta está em `PROCEDENCIA.md`.
