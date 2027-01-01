# Procedência da arte

De onde veio cada imagem das aparências. Uma linha por troca: quando uma carta for refeita (por outra ferramenta, um modelo de imagem ou
um ilustrador), a linha nova entra no topo da tabela do deck, com a ferramenta, o modelo, a data, o pedido usado e a página dos termos
de uso (bíblia de arte, §6).

## Estado atual (2026-12-27)

As 56 cartas e os quatro retratos do placar são desenho original do projeto, feito por código numa conversa com o Claude (Anthropic), sem
modelo de imagem, sem decalque e sem imagem de terceiros. A exceção é o Coringa do deck Humano que a
abertura revelava até 2027-01-01, de onde sai o fundo das cartas dos naipes: uma imagem entregue pelo autor do jogo, que não informou a ferramenta nem o modelo (a linha "Abertura" da tabela).

- **Origem:** os SVG de `bestiario/`, `celestial/`, `egipcio/`, `egito/`, `humano/`, `real/`, `bestial/` e `celeste/`, gravados por
  `gerador/gerar.ts`.
- **Referências (Humano e Corte Real):** imagens geradas pelo autor do jogo, usadas só como tema (o que cada carta mostra), nunca
  decalcadas nem copiadas; a coroa e a pose do Assassino seguem a ideia geral delas, com desenho próprio.
- **Imagens do jogo:** os WebP de `src/looks/`, exportados por `gerador/render.ts` no Chromium do Playwright.
- **Direção:** `docs/superpowers/specs/2026-12-09-arte-cartas-direcao.md`, aprovada pelo autor.
- **Fonte das marcas** (só na camada-guia escondida e na folha de contato): Cinzel, SIL OFL, já listada em `LICENSES.md`.

| Deck | Cartas | Como | Data |
|---|---|---|---|
| Abertura | o fundo das cartas dos naipes da abertura (`humano/fundo-carta-humano.webp`, 1248 × 1746; no jogo, `src/assets/abertura/fundo-carta.webp`, 520 × 728, qualidade 82) | derivado do Coringa Humano: a moldura original da arte (os fios, a coroinha e os ornamentos, entre 24 e 49 px da borda, remendada com trechos dela mesma onde a fita e a haste a cruzam) sobre o miolo refeito em SVG com a treliça (losangos de 150 × 200, vértice em 149, 100) e o brilho medidos na arte; montado com sharp | 2026-12-16 |
| Abertura | o Coringa do deck Humano revelado na abertura (`humano/coringa-humano.webp`, 1248 × 1746; fora do jogo desde 2027-01-01, quando a logo tomou o lugar dele) | imagem entregue pelo autor do jogo (ferramenta e modelo não informados), sem metadados além do perfil de cor | 2026-12-16 |
| Bestiário (Bestial, no jogo) | 2 a 10, refeitas na execução (a mesma criatura, a mesma cena, a mesma família de cor); no 10, só a matéria do corpo e a torre | gerador em código (`gerador/bestiario/`) | 2026-12-25 |
| Bestiário | 2 a 10 | gerador em código (`gerador/bestiario/`) | 2026-12-09 |
| Celestial | 2 a 10, refeitas na execução (a mesma criatura, a mesma cena, a mesma família de cor) | gerador em código (`gerador/celestial/`) | 2026-12-26 |
| Celestial | 2 a 10 | gerador em código (`gerador/celestial/`) | 2026-12-09 |
| Deck Egípcio | 2 a 10 | gerador em código (`gerador/egito/`) | 2026-12-25 |
| Raça Egípcia | o Coringa e o retrato, polidos: a pedra pintada pela luz, a peruca que cinge a cabeça, joias, vasos e chão novos | gerador em código (`gerador/egipcio/`) | 2026-12-25 |
| Raça Egípcia | o Coringa e o retrato, refeitos com o relevo do deck Egípcio | gerador em código (`gerador/egipcio/`) | 2026-12-25 |
| Raça Egípcia | K, J, Q, A, Coringa e o retrato | gerador em código (`gerador/egipcio/`) | 2026-12-09 |
| Humano | 2 a 10, refeitas na execução (a mesma personagem, a mesma cena, a mesma família de cor) | gerador em código (`gerador/humano/`) | 2026-12-26 |
| Humano | 2 a 10 | gerador em código (`gerador/humano/`) | 2026-12-11 |
| Raça Corte Real | o Coringa e o retrato, refeitos: o veludo em gomos, a touca que veste a cabeça, o rosto de porcelana, guizos e louros novos | gerador em código (`gerador/real/`) | 2026-12-26 |
| Raça Corte Real | K, J, Q, A, Coringa e o retrato | gerador em código (`gerador/real/`) | 2026-12-11 |
| Raça Bestial | K, J, Q, A, Coringa e o retrato | gerador em código (`gerador/bestial/`) | 2026-12-27 |
| Raça Celestial | K, J, Q, A, Coringa e o retrato | gerador em código (`gerador/celeste/`) | 2026-12-27 |
| Patentes | as oito insígnias dos níveis | gerador em código (`gerador/insignias/`) | 2026-12-26 |
| Patentes e molduras | a placa do nível, o medalhão do correio e o contador, em cada metal | gerador em código (`gerador/placas/`) | 2026-12-31 |
| Loja | as molduras da Borboleta, do Eclipse e da Casa | gerador em código (`gerador/molduras/`) | 2026-12-30 |
| Conquistas | a figura do Colecionador | gerador em código (`gerador/conquistas/`) | 2026-12-30 |
| Conquistas | os três fundos de medalha, os três lisos, as 31 figuras, a interrogação e a fita do título | gerador em código (`gerador/conquistas/`) | 2026-12-27 |

## Antes

- **2026-11-11:** a arte provisória, também em SVG por código, numa conversa com o Claude; o programa daquela vez não ficou no
  repositório. Os arquivos levavam uma credencial de conteúdo (C2PA). Substituída pela de 2026-12-09.
