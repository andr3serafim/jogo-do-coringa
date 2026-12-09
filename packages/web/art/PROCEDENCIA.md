# Procedência da arte

De onde veio cada imagem das aparências. Uma linha por troca: quando uma carta for refeita (por outra ferramenta, um modelo de imagem ou
um ilustrador), a linha nova entra no topo da tabela do deck, com a ferramenta, o modelo, a data, o pedido usado e a página dos termos
de uso (bíblia de arte, §6).

## Estado atual (2026-12-09)

As 23 cartas e o retrato do placar são desenho original do projeto, feito por código numa conversa com o Claude (Anthropic), sem
modelo de imagem, sem decalque e sem imagem de terceiros.

- **Origem:** os SVG de `bestiario/`, `celestial/` e `egipcio/`, gravados por `gerador/gerar.ts`.
- **Imagens do jogo:** os WebP de `src/looks/`, exportados por `gerador/render.ts` no Chromium do Playwright.
- **Direção:** `docs/superpowers/specs/2026-12-09-arte-cartas-direcao.md`, aprovada pelo autor.
- **Fonte das marcas** (só na camada-guia escondida e na folha de contato): Cinzel, SIL OFL, já listada em `LICENSES.md`.

| Deck | Cartas | Como | Data |
|---|---|---|---|
| Bestiário | 2 a 10 | gerador em código (`gerador/bestiario/`) | 2026-12-09 |
| Celestial | 2 a 10 | gerador em código (`gerador/celestial/`) | 2026-12-09 |
| Raça Egípcia | K, J, Q, A, Coringa e o retrato | gerador em código (`gerador/egipcio/`) | 2026-12-09 |

## Antes

- **2026-11-11:** a arte provisória, também em SVG por código, numa conversa com o Claude; o programa daquela vez não ficou no
  repositório. Os arquivos levavam uma credencial de conteúdo (C2PA). Substituída pela de 2026-12-09.
