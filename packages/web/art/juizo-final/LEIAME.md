# Juízo Final: a cinemática do Lusacan

O ateliê da cinemática do Juízo Final (`docs/superpowers/specs/2026-12-09-juizo-final-lusacan-design.md`). É uma cena 3D com
sombreado de anime em Three.js, renderizada quadro a quadro em vídeo. O jogo não roda esta cena: carrega só os MP4 e os WebP de
`src/assets/juizo-final/`. O `three` é dependência de desenvolvimento, e só `art/` o importa.

## Procedência

- Original deste projeto, modelada em código: nenhuma malha, textura ou imagem de terceiros.
- O Lusacan parte do logo LUSACAN (`src/assets/lusacan/`).
- A imagem que o autor enviou (um dragão negro-violeta, de frente, agachado diante da lua cheia) serviu só de inspiração para as
  características do dragão. Nada foi decalcado.
- Chrono Trigger e Digimon são só referência de formato: cinemática curta de anime, pose segurada, linhas de velocidade, cores chapadas.
  Nada foi copiado deles.

## Os arquivos

- `scene.ts` monta a cena e a põe no instante pedido. A cena é uma função pura dos ms do vídeo, e os sorteios usam semente fixa
  (`random.ts`).
- `choreography.ts` guarda os instantes do roteiro, as poses (em dois), a câmera de cada corte, o portal e o acabamento.
- Os elementos da cena:
  - `lusacan.ts`: o dragão;
  - `portal.ts`: o portal;
  - `flame.ts`: o sopro;
  - `toon.ts` e `shapes.ts`: o sombreado e as formas.
- `main.ts` é a página. Tem o renderizador, o bloom e o passe de acabamento: as linhas de velocidade e o esmaecimento de entrada e saída.
- `flash-gate.ts` e `luma.ts` são o portão de flash. `safe-area.ts` é a área segura de cada corte.

## Como renderizar

- **Precisa de:**
  - `ffmpeg` no `PATH`, com libx264 e libwebp. Só quem renderiza precisa dele: nada disto roda no `pnpm check`.
  - O Chromium do Playwright, que fotografa os quadros. Na primeira vez, instale com
    `pnpm --filter @coringa/web exec playwright install chromium`.
- **`pnpm --filter @coringa/web cinematica`:**
  - renderiza os 110 quadros de cada corte;
  - monta o MP4 (H.264, crf 26);
  - passa os dois MP4 pelo portão e grava `relatorio-flash.md`.
  - Só se os dois passam no portão e no peso, move os MP4 e os WebP para `src/assets/juizo-final/`. O WebP é o quadro 48, o plano
    de poder.
- **Opções**, depois de `--`:
  - `--quadro 48` (ou uma lista, `--quadro 48,60,72`) fotografa só esses quadros dos dois cortes em `saida/` e para;
  - `--corte 16x9` faz um corte só e não move nada;
  - `--crf 28` muda a compressão.
- **Prévia no navegador:** rode `pnpm dev:web` e abra `http://localhost:5173/art/juizo-final/index.html?corte=16x9&previa` (ou
  `corte=9x16`). A prévia tem barra de tempo e botão de tocar.
- **Não edite `art/` com a renderização rodando:** o Vite embutido recarrega a página, e a corrida cai.
- **Os quadros e o MP4 provisório** ficam em `saida/`, que é ignorada pelo git.

## O portão de flash

O portão mede o MP4 já comprimido, que é o que vai ser entregue. Simula o que a tela mostra: o vídeo, a inversão do palco (600 ms a
partir de quando a chama chega à câmera) e as trocas da cortina antes e depois do vídeo.

Reprova o vídeo, na tela toda ou em qualquer célula da grade 3 × 3, quando há:

- mais de 3 trocas claro ↔ escuro num segundo;
- um salto de mais de 0,25 entre quadros seguidos;
- a chama apagada em volta da inversão.

O vídeo também precisa passar sem a inversão (quando a trava de flash a pula). O resultado de cada corte fica em `relatorio-flash.md`.

Se o portão reprovar, corrija a animação, nunca o portão. Por isso:

- o túnel da chama, visto de dentro, tem faixas finas com tons de luz parecida e um eixo que quase não balança;
- a frente da chama passa da câmera antes da inversão;
- o vídeo se desfaz numa queda só até o preto.
