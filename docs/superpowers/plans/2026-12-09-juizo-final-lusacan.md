# Juízo Final (cinemática do Lusacan) — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar este plano tarefa a tarefa. Os passos usam caixas de marcar (`- [ ]`).

**Objetivo:** trocar o nome da Exódia para Juízo Final e trocar a cena dela por uma cinemática de anime em tela cheia. A cinemática é renderizada fora do jogo em dois MP4 (16:9 e 9:16).

**Arquitetura:**
- Uma cena Three.js com sombreado toon mora em `packages/web/art/juizo-final/`. Ela é uma função pura do tempo.
- Um roteiro em Node (Vite + Chromium do Playwright) fotografa a cena quadro a quadro, passa os quadros por um portão de fotossensibilidade e monta os MP4 e os WebP com o `ffmpeg`.
- O jogo só toca o vídeo, no relógio da cena:
  - a tela preta é um estágio "cheio" da cortina, governado pela `FlashLock`;
  - a inversão de tela que o jogo já faz vira o quadro de impacto.

**Tecnologia:** Three.js (`three` e `@types/three`, só como `devDependencies`), `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass` (de `three/addons/postprocessing/…`), `MeshToonMaterial` com `gradientMap` em `NearestFilter`, Playwright (já instalado), `ffmpeg` local, React 19 e Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-juizo-final-lusacan-design.md`. Ela foi aprovada pelo autor em 2026-12-09, com todas as propostas. Quem executa lê as duas.

## Restrições globais

- Textos, comentários e mensagens de commit em pt-BR; identificadores em inglês. Os identificadores que já existem ficam: o evento `Exodia`, o motivo `EXODIA`, `exodiaGuard`, a cena `EXODIA` da web e a pista de som `'exodia'`. O que é novo usa `FinalJudgment` / `finalJudgment`.
- Fora do Vite, tudo roda no Node ≥ 24.2 por type stripping. Imports relativos terminam em `.ts`, e só se usa sintaxe apagável: nada de `enum`, `namespace` ou parameter properties. Nunca `--preserve-symlinks`.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. O pre-push roda `pnpm check`: a tarefa só termina com ele verde.
- **Arte só original.** O Lusacan descende do logo do projeto (`src/assets/lusacan/`, `scripts/lusacan-shapes.ts`). Chrono Trigger e Digimon são só referência de formato. Nada é decalcado da imagem de referência. As runas são glifos inventados.
- **Fotossensibilidade (inviolável):**
  - no máximo 1 inversão por cena, mantida por pelo menos 300 ms;
  - nunca mais de 3 trocas claro ↔ escuro em 1 s;
  - com movimento reduzido, nenhuma troca;
  - nenhum teste de flash existente se afrouxa.
- **JavaScript inicial ≤ 205 KB gzip** (`pnpm --filter @coringa/web smoke`). O `three` só é importado por `art/`; nada em `src/` o importa.
- **Os vídeos:** H.264, `yuv420p`, 24 quadros por segundo, `+faststart`, sem áudio. Os cortes têm 1280 × 720 (`16x9`) e 720 × 1280 (`9x16`), e cada MP4 pesa **≤ 1.200.000 bytes**. Os quadros parados são WebP de **≤ 120.000 bytes**.
- O que não muda: `SCENE_MS.Exodia = 5_800`, o motor, o protocolo, o servidor, as fixtures e os replays de referência.
- O carimbo diz `JUÍZO FINAL`, sem ponto de exclamação. O verbo é "invocar": "Você invocou o Juízo Final".

## Foco da revisão

1. **O vídeo começa atrasado.** É o decodificador lento do celular, com o primeiro `playing` chegando 150 a 300 ms tarde. O vídeo tem que alcançar o relógio da cena (`currentTime`), para a inversão cair na chama acesa. Teste na Tarefa 9.
2. **Pulo (toque ou Esc) no meio do vídeo.** O vídeo some na hora, e a cortina cheia desce pela trava, sem tela preta esquecida. Testes nas Tarefas 7 e 9.
3. **A orientação muda entre a pré-carga e a cena.** A cena toca o outro corte ou mostra o quadro parado. A tela nunca fica vazia. Testes nas Tarefas 8 e 9.
4. **Duas cenas coladas,** por exemplo uma inversão ou uma cortina logo antes da jogada de K. A trava recusa a cortina cheia, e a cena cai no painel de reserva, sem nenhum preto que a trava não contou. Teste na Tarefa 7.
5. **Movimento reduzido.** Nenhum vídeo é baixado nem tocado. Fica o quadro parado com esmaecimento, sem inversão. Testes nas Tarefas 8 e 9.

---

### Tarefa 1: O nome novo em tudo o que o jogador lê

**Arquivos:**
- Modificar:
  - `packages/web/src/model/copy.ts`:
    - `SCENE_TITLE.EXODIA` vira `'JUÍZO FINAL'`;
    - `reasonText`, no caso `'EXODIA'`, vira `` `${won ? 'Você' : names.opponent} invocou o Juízo Final` ``;
    - na linha do objetivo, "ou monte a Exódia." vira "ou invoque o Juízo Final.";
    - a linha da regra vira `'Juízo Final (4 K na Guarda): vence na hora, depois da janela de reação.'`;
    - em "…pela vida, pela Exódia ou por W.O.", troca-se "pela Exódia" por "pelo Juízo Final".
  - `packages/web/src/model/tutorial-copy.ts`: "ou quando alguém monta a Exódia: 4 K na Guarda" vira "ou quando alguém invoca o Juízo Final: 4 K na Guarda".
  - `packages/web/src/ui/cards/Card.tsx`, linha 99: "Quatro K na Guarda dão a Exódia." vira "Quatro K na Guarda invocam o Juízo Final."
  - `packages/sim/src/play/text.ts`: `REASON_TEXT.EXODIA` vira `'Juízo Final'`, e o evento `Exodia` vira `` `JUÍZO FINAL ${de(e.player)}!` ``.
  - `packages/sim/src/metrics.ts`, linha 110: `metric: 'Juízo Final'`.
  - `docs/JOGO-DO-CORINGA-4.0.md`: 1.2, 1.3, a linha 141, a 292 e a 11.7, com o mesmo verbo ("invocar o **Juízo Final**").
  - Os testes que conferem esses textos, em `packages/web/test/**` (por exemplo `effects`, `rules-copy`, `tutorial-copy`, `end-and-menu`, `table`, `past-games-record` e `scene-frame`), em `packages/sim/test/**` e em `packages/web/e2e/**`.
- O detalhe da cena em `effects.ts` ("reuniu os quatro K e vence!") não tem o nome, e não muda. As specs, planos, notas e relatórios antigos também não mudam: são histórico.

- [ ] **Passo 1:** Ache todas as asserções com os textos velhos: `grep -rnE "EXÓDIA|Exódia|montou a Exódia|monte a Exódia" packages/*/test packages/web/e2e`. Troque cada uma pelo texto novo exato da lista acima.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web test` e `pnpm --filter @coringa/sim test`. Esperado: FALHAM nas asserções trocadas, porque o código ainda tem o texto velho.
- [ ] **Passo 3:** Troque os textos nos arquivos de código e no `docs/JOGO-DO-CORINGA-4.0.md`, como na lista.
- [ ] **Passo 4:** Rode os mesmos comandos. Esperado: PASSAM. Depois, `grep -rnE "Exódia|EXÓDIA" packages/web/src packages/sim/src` devolve só comentários.
- [ ] **Passo 5:** Commit: `feat: a Exódia passa a se chamar Juízo Final no que o jogador lê`.

### Tarefa 2: Os instantes do Juízo Final e o portão de flash (código puro)

**Arquivos:**
- Criar: `packages/web/src/model/final-judgment.ts`
- Criar: `packages/web/art/juizo-final/flash-gate.ts`
- Testes: `packages/web/test/model/final-judgment.test.ts`, `packages/web/test/model/flash-gate.test.ts`
- Modificar: `packages/web/src/model/timeline.ts` (exporta `SCENE_INVERT_HOLD_MS`, que hoje é privado; o valor continua 600)
- Modificar: `packages/web/tsconfig.json` (`"include"` ganha `"art"`)

**Interfaces (produz):**

```ts
// src/model/final-judgment.ts — puro, sem DOM. Instantes em ms desde o começo da cena (5.800 ms, SCENE_MS.Exodia).
export const FINAL_JUDGMENT_FPS = 24;
export const FINAL_JUDGMENT_FRAMES = 110;
export const FINAL_JUDGMENT_VIDEO_MS: number; // Math.round(110 * 1000 / 24) = 4_583
export interface FinalJudgmentMoments {
  videoAt: number;            // o vídeo começa (a cortina cheia já subiu)
  kingsAt: readonly [number, number, number, number]; // cada K pousa no losango
  portalAt: number;           // o portal rasga
  emergeAt: number;           // o Lusacan sai do portal
  roarAt: number;             // o rugido: a mandíbula abre, a chama carrega
  titleAt: number;            // o nome carimba
  breathAt: number;           // o sopro sai da boca
  hitAt: number;              // a chama chega à câmera: a inversão
  videoEnd: number;           // o vídeo acaba: a cortina cheia passa à de baixo do placar
  drainAt: number;            // a vida do perdedor escorre
  crackAt: number;            // o retrato do perdedor racha
}
export const FINAL_JUDGMENT: FinalJudgmentMoments;
// valores iniciais (a Tarefa 5 pode ajustá-los; os testes de ordem continuam valendo):
// { videoAt: 220, kingsAt: [420, 570, 720, 870], portalAt: 1_120, emergeAt: 1_620, roarAt: 2_620, titleAt: 2_720,
//   breathAt: 3_120, hitAt: 3_470, videoEnd: 220 + FINAL_JUDGMENT_VIDEO_MS, drainAt: 5_000, crackAt: 5_500 }
export const FINAL_JUDGMENT_POSTER_FRAME: number; // o quadro do vídeo usado como quadro parado: asas abertas, antes da chama
export type Cut = '16x9' | '9x16';
export const CUTS: Readonly<Record<Cut, { w: number; h: number }>>; // 1280×720 e 720×1280
export function cutFor(width: number, height: number): Cut; // largura ≥ altura → '16x9'
export function videoTimeAt(sceneMs: number): number; // segundos dentro do vídeo, presos em [0, FINAL_JUDGMENT_VIDEO_MS / 1000]
```

```ts
// art/juizo-final/flash-gate.ts — puro (Node e navegador)
export interface FrameLuma { whole: number; cells: readonly number[] } // luminância relativa média 0..1; 9 células, em ordem de leitura
export interface GateInput {
  fps: number;
  frames: readonly { plain: FrameLuma; inverted: FrameLuma }[];
  inversion: { atMs: number; holdMs: number };   // em ms desde o começo do vídeo
  outsideSwitchesMs: readonly number[];          // trocas da tela fora do vídeo, em ms desde o começo dele
}
export interface GateReport { ok: boolean; problems: string[]; transitionsMs: number[] }
export function checkFlashes(input: GateInput): GateReport;
```

**Regras do portão** (spec §7):
- **O que a tela mostra:** o quadro `plain` fora da janela da inversão e o `inverted` dentro dela.
- **Troca:** é a variação monótona acumulada de 0,1 ou mais em que o lado escuro fica abaixo de 0,8. Ela é medida em cada região: na tela toda e em cada célula.
- **As bordas da inversão** não contam como troca do vídeo, porque já são o liga e o desliga. Nelas, a conta recomeça.
- **Problemas** (o portão reprova se houver qualquer um):
  - alguma janela de 1 s com mais de 3 trocas, somando as do vídeo numa região, o liga e o desliga da inversão e `outsideSwitchesMs`;
  - salto de mais de 0,25 entre quadros seguidos, fora das bordas da inversão;
  - `whole` abaixo de 0,25 no quadro do início da inversão (a chama não está acesa).

- [ ] **Passo 1: Escreva os testes de `final-judgment.test.ts`**
  - `os instantes vão em ordem e cabem na cena`: `videoAt < kingsAt[0] < … < kingsAt[3] < portalAt < emergeAt < roarAt <= titleAt < breathAt < hitAt < videoEnd < drainAt < crackAt < SCENE_MS.Exodia`, com `SCENE_MS` de `@coringa/protocol`;
  - `a inversão cabe inteira no vídeo`: `hitAt + SCENE_INVERT_HOLD_MS <= videoEnd`;
  - `a vida escorre por 500 ms`: `crackAt - drainAt === 500`;
  - `o vídeo tem a duração dos quadros`: `videoEnd - videoAt === FINAL_JUDGMENT_VIDEO_MS` e `FINAL_JUDGMENT_VIDEO_MS === 4_583`;
  - `cutFor`: `(1280, 720)` dá `'16x9'`, `(390, 844)` dá `'9x16'`, `(800, 800)` dá `'16x9'`;
  - `videoTimeAt`: `videoTimeAt(0) === 0`, `videoTimeAt(FINAL_JUDGMENT.videoAt + 1_000) === 1`, e `videoTimeAt(99_999) === FINAL_JUDGMENT_VIDEO_MS / 1000`;
  - `o quadro parado é anterior ao sopro`: `FINAL_JUDGMENT_POSTER_FRAME / FINAL_JUDGMENT_FPS * 1000 + FINAL_JUDGMENT.videoAt < FINAL_JUDGMENT.breathAt`.
- [ ] **Passo 2: Escreva os testes de `flash-gate.test.ts`**, com sequências sintéticas a 24 quadros por segundo e a inversão num ponto que não interfira, salvo onde dito:
  - `escuro parado passa`: 48 quadros em 0,05 dão `ok` e 0 trocas;
  - `uma subida lenta é uma troca`: de 0,05 a 0,7 em 24 quadros, depois parado, dá `ok` e 1 troca;
  - `pisca-pisca reprova`: 0,05 e 0,6 alternando a cada 3 quadros por 1 s dá `ok === false`;
  - `pisca-pisca numa célula só reprova`: `whole` parado e `cells[4]` alternando;
  - `salto brusco fora da inversão reprova`: de 0,05 para 0,5 de um quadro para o outro; o problema contém "salto";
  - `o mesmo salto na borda da inversão passa`;
  - `chama apagada na inversão reprova`: `whole` em 0,1 no quadro do início; o problema contém "chama";
  - `as trocas de fora contam`: `outsideSwitchesMs` mais o liga e o desliga mais 1 troca do vídeo dentro de 1 s reprova.
- [ ] **Passo 3:** Rode `pnpm --filter @coringa/web exec vitest run test/model/final-judgment.test.ts test/model/flash-gate.test.ts`. Esperado: FALHA, porque os módulos não existem.
- [ ] **Passo 4:** Implemente os dois módulos com as interfaces e as regras acima, exporte `SCENE_INVERT_HOLD_MS` em `timeline.ts` e acrescente `"art"` ao `tsconfig.json` da web.
- [ ] **Passo 5:** Rode o mesmo comando e depois `pnpm --filter @coringa/web typecheck`. Esperado: PASSAM.
- [ ] **Passo 6:** Commit: `feat(web): instantes do Juízo Final e portão de fotossensibilidade da cinemática`.

### Tarefa 3: O ateliê da cinemática (página, roteiro de renderização e esqueleto da cena)

**Arquivos:**
- Modificar: `packages/web/package.json`:
  - `devDependencies` ganha `three` e `@types/three` (`pnpm --filter @coringa/web add -D three @types/three`);
  - `scripts` ganha `"cinematica": "node scripts/render-juizo-final.ts"`.
- Modificar: `.gitignore` (raiz), com `packages/web/art/juizo-final/saida/`.
- Criar, em `packages/web/art/juizo-final/`:
  - `index.html`: só um `<canvas>` e `<script type="module" src="./main.ts">`;
  - `main.ts`: o renderizador, a composição e `window.cinematica`;
  - `scene.ts`: a cena;
  - `luma.ts`: a medição da luminância;
  - `random.ts`: o PRNG com semente;
  - `toon.ts`: material toon, contorno e degradê de 3 tons.
- Criar: `packages/web/scripts/render-juizo-final.ts`.

**Interfaces:**
- Consome: `FINAL_JUDGMENT`, `FINAL_JUDGMENT_FPS`, `FINAL_JUDGMENT_FRAMES`, `FINAL_JUDGMENT_POSTER_FRAME`, `CUTS`, `Cut` (Tarefa 2); `checkFlashes` e `FrameLuma` (Tarefa 2); `SCENE_INVERT_HOLD_MS` (`timeline.ts`).
- Produz:

```ts
// art/juizo-final/random.ts
export function mulberry32(seed: number): () => number;
// art/juizo-final/toon.ts
export function toonGradient(): THREE.DataTexture;                 // 3 tons, NearestFilter
export function toonMaterial(color: THREE.ColorRepresentation, emissive?: THREE.ColorRepresentation): THREE.MeshToonMaterial;
export function withOutline(mesh: THREE.Mesh, width: number): THREE.Group; // casco invertido preto (BackSide)
// art/juizo-final/scene.ts — `ms` em ms desde o começo do VÍDEO (ms de cena menos FINAL_JUDGMENT.videoAt)
export interface CinematicScene { scene: THREE.Scene; camera: THREE.PerspectiveCamera; update(ms: number): void }
export function buildScene(cut: Cut): CinematicScene;
// art/juizo-final/luma.ts
export function measure(canvas: HTMLCanvasElement): { plain: FrameLuma; inverted: FrameLuma }; // reduz a 48×48, sRGB → linear
// art/juizo-final/main.ts
declare global { interface Window { cinematica: CinematicaApi } }
export interface CinematicaApi { frames: number; fps: number; render(frame: number): { plain: FrameLuma; inverted: FrameLuma }; png(): string }
```

**Como cada peça funciona:**
- **`main.ts`:**
  - lê `?corte=16x9|9x16` da URL;
  - cria `new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })` no tamanho de `CUTS[corte]`, com `toneMapping = ACESFilmicToneMapping`;
  - monta `EffectComposer` com `RenderPass`, `UnrealBloomPass` e `OutputPass`;
  - em `render(i)`: `update(i * 1000 / fps)`, depois `composer.render()`, depois `measure(canvas)`;
  - em `png()`: `canvas.toDataURL('image/png')`;
  - com `?previa`, acrescenta uma barra (`<input type=range>` de 0 a `frames - 1`) e um botão que toca a 24 quadros por segundo.
- **`scene.ts`, só o esqueleto nesta tarefa:**
  - o céu de noite (degradê e estrelas em `Points`, sorteadas por `mulberry32`);
  - a lua cheia toon com halo;
  - os 4 K: placas com a face do K de Cordel desenhada num canvas, com a letra em Alfa Slab One já carregada pela página, girando dos cantos até o losango nos instantes `kingsAt`;
  - a câmera por corte. Nada de dragão ainda.
  - Proibidos `Math.random`, `Date.now` e `performance.now`: tudo é função de `ms`.
- **`render-juizo-final.ts`, em Node:**
  - abre o servidor do Vite pela API `createServer` com `root` em `packages/web`;
  - abre o `chromium` do `@playwright/test` e, para cada corte, vai a `/art/juizo-final/index.html?corte=…` e espera `window.cinematica`.
  - **Com `--quadro <n>`:** grava só os PNG do quadro `n` em `art/juizo-final/saida/quadro-<n>-<corte>.png` e para.
  - **Sem `--quadro`:**
    - percorre de 0 a `FINAL_JUDGMENT_FRAMES - 1`, grava `saida/<corte>/NNNN.png` e junta as luminâncias;
    - chama `checkFlashes` com `inversion: { atMs: hitAt - videoAt, holdMs: SCENE_INVERT_HOLD_MS }` e `outsideSwitchesMs: [-videoAt, videoEnd - videoAt, 5_800 - videoAt]`;
    - grava `art/juizo-final/relatorio-flash.md` com o relatório dos dois cortes;
    - se algum corte reprova, sai com código 1 sem gerar os vídeos;
    - se passa, gera os vídeos com `ffmpeg -y -framerate 24 -i saida/<corte>/%04d.png -c:v libx264 -preset veryslow -tune animation -crf <CRF> -pix_fmt yuv420p -movflags +faststart -an src/assets/juizo-final/juizo-final-<corte>.mp4`;
    - e os quadros parados com `ffmpeg -y -i saida/<corte>/<POSTER>.png -c:v libwebp -quality 80 src/assets/juizo-final/juizo-final-<corte>.webp`;
    - imprime os tamanhos e sai com código 1 se algum passar do teto. O `CRF` começa em 26 e pode ser passado por `--crf`.

- [ ] **Passo 1:** Instale as dependências e acrescente o script e o `.gitignore`.
- [ ] **Passo 2:** Implemente `random.ts`, `toon.ts`, `luma.ts`, `scene.ts` (o esqueleto), `main.ts` e `index.html`.
- [ ] **Passo 3:** Implemente `scripts/render-juizo-final.ts`.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web cinematica -- --quadro 20`. Esperado: dois PNG em `art/juizo-final/saida/` com o céu, a lua e os K. Abra-os (a ferramenta Read mostra imagens) e confira que o 16:9 e o 9:16 enquadram tudo.
- [ ] **Passo 5:** Rode `pnpm --filter @coringa/web typecheck` e `pnpm lint`. Esperado: PASSAM. Confira também que `grep -rn "from 'three" packages/web/src` não acha nada.
- [ ] **Passo 6:** Commit: `feat(web): ateliê da cinemática do Juízo Final (Three.js, renderização quadro a quadro)`.

### Tarefa 4: Quadro de estilo do Lusacan (ponto de aprovação do autor)

**Arquivos:**
- Criar, em `packages/web/art/juizo-final/`:
  - `lusacan.ts`: o dragão;
  - `portal.ts`: o portal.
- Modificar: `scene.ts`, para usar os dois.

**Interfaces (produz):**

```ts
// art/juizo-final/lusacan.ts
export interface LusacanPose {
  emerge: number;   // 0 dentro do portal … 1 fora
  wings: number;    // 0 fechadas … 1 abertas
  jaw: number;      // 0 fechada … 1 aberta
  headBack: number; // 0 … 1 (o rugido)
  eyes: number;     // 0 apagados … 1 acesos
  runes: number;    // 0 … 1, as runas das asas acendendo em sequência
}
export interface Lusacan { root: THREE.Group; pose(p: LusacanPose): void }
export function buildLusacan(): Lusacan;
// art/juizo-final/portal.ts
export interface Portal { root: THREE.Group; update(open: number, ms: number): void } // open 0 … 1
export function buildPortal(): Portal;
```

**O Lusacan (spec §5.2):**
- **Forma:** de frente e simétrico. Corpo `#0d0a17`, asas `#1b1432`, veios e runas `#b48cff`, olhos violeta e chifres em coroa.
- **Construção:** em hierarquia articulada (tronco, pescoço, cabeça, mandíbula, braços com garras, asas com ossos e membrana de borda recortada, cauda com espinhos), com `toonMaterial` e `withOutline`.
- **Portal:** um disco com shader de redemoinho (miolo escuro, borda violeta) e um anel de runas entre os 4 K.

- [ ] **Passo 1:** Implemente `buildLusacan`, `buildPortal` e a ligação deles em `scene.ts`, com a pose do plano de poder no instante `emergeAt + 600` (emerge 1, asas 1, olhos 1).
- [ ] **Passo 2:** Calcule o quadro com `Math.round((FINAL_JUDGMENT.emergeAt + 600 - FINAL_JUDGMENT.videoAt) / 1000 * 24)` e rode `pnpm --filter @coringa/web cinematica -- --quadro <esse quadro>`. Esperado: os dois PNG.
- [ ] **Passo 3:** Revise você mesmo os dois PNG contra a spec §5.2: contorno, 3 tons, contraluz da lua, simetria e nada cortado pelas tarjas. Refaça até ficar bom.
- [ ] **Passo 4:** Commit: `feat(web): Lusacan e o portal (quadro de estilo)`.
- [ ] **Passo 5: PARE.** Envie os dois PNG ao autor (`SendUserFile`) e espere a aprovação. Nada se anima antes dela. Os ajustes que ele pedir entram aqui, e o quadro volta para ele.

### Tarefa 5: A cinemática completa e os arquivos finais (ponto de aprovação do autor)

**Arquivos:**
- Criar, em `packages/web/art/juizo-final/`:
  - `flame.ts`: o sopro;
  - `choreography.ts`: as curvas de pose e as chaves de câmera por corte, "em dois";
  - `LEIAME.md`;
  - `relatorio-flash.md` (gerado).
- Modificar: `scene.ts`, `main.ts` (os passes de linhas de velocidade e granulação leve como `ShaderPass`).
- Criar: os arquivos de `packages/web/src/assets/juizo-final/` (os dois MP4 e os dois WebP, gerados).
- Teste: `packages/web/test/model/final-judgment-assets.test.ts`.

**Interfaces (produz):**

```ts
// art/juizo-final/flame.ts — ms do vídeo
export interface Flame { root: THREE.Group; update(ms: number): void }
export function buildFlame(): Flame;
// art/juizo-final/choreography.ts
export function onTwos(ms: number, fps: number): number; // arredonda para a pose de 2 em 2 quadros
export function poseAt(ms: number): LusacanPose;
export function cameraAt(ms: number, cut: Cut): { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple; fov: number };
```

**O que a animação tem que ter:**
- **O roteiro da spec §5.1**, nos instantes de `FINAL_JUDGMENT`. Se a animação pedir outros instantes, ajuste os valores em `final-judgment.ts`: os testes de ordem da Tarefa 2 continuam valendo.
- **O sopro não é feixe:** é um cone que ondula e engrossa, com línguas de fogo que se enrolam em espiral (fitas ou tubos curvos instanciados, com um shader de cores em degraus guiado por ruído), miolo branco-quente, corpo violeta, bordas lavanda e escuras, brasas em `Points` e anéis de fumaça. Ele está aceso e tomando a tela no instante `hitAt`.
- **O personagem anima em dois** (`onTwos`); os efeitos e a câmera, em 24.
- **Sem flash próprio:** a única inversão é a do jogo (spec §7).

- [ ] **Passo 1: Escreva `final-judgment-assets.test.ts`** (Node, `node:fs`):
  - `cada MP4 dura o vídeo`: leia a caixa `mvhd` de `moov`, versão 0 ou 1, calcule `duration / timescale * 1000` e confira `Math.abs(ms - FINAL_JUDGMENT_VIDEO_MS) <= 1000 / FINAL_JUDGMENT_FPS`;
  - `cada MP4 pesa até 1.200.000 bytes`;
  - `cada WebP existe e pesa até 120.000 bytes`.
  - O leitor da `mvhd` mora no próprio teste. Os dois cortes vêm de `CUTS`.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web exec vitest run test/model/final-judgment-assets.test.ts`. Esperado: FALHA, porque os arquivos não existem.
- [ ] **Passo 3:** Implemente `flame.ts`, `choreography.ts`, os passes, e ligue tudo em `scene.ts`. Revise os quadros-chave com `--quadro`: os K pousados, o portal aberto, o plano de poder, o rugido, o sopro no meio e o sopro em `hitAt`.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web cinematica`. Esperado: o portão passa nos dois cortes, saem os 2 MP4 e os 2 WebP, e os tamanhos cabem. Se o portão reprovar, corrija a animação: nunca afrouxe o portão. Se o peso passar, suba o `--crf` ou baixe a granulação.
- [ ] **Passo 5:** Escreva o `LEIAME.md`:
  - a procedência: desenho original do projeto, a partir do logo LUSACAN, e a imagem do autor como inspiração, nada decalcado;
  - a nota de que Chrono Trigger e Digimon são só referência de formato;
  - como renderizar (comandos, `ffmpeg` local, a página de prévia em `pnpm dev:web` → `/art/juizo-final/index.html?corte=16x9&previa`);
  - o portão e o relatório.
- [ ] **Passo 6:** Rode o teste do Passo 2. Esperado: PASSA.
- [ ] **Passo 7:** Commit: `feat(web): a cinemática do Juízo Final renderizada (16:9 e 9:16)`.
- [ ] **Passo 8: PARE.** Envie os dois MP4 ao autor (`SendUserFile`) e espere a aprovação. Os ajustes que ele pedir voltam ao Passo 3. As Tarefas 6 a 9 podem andar com o vídeo provisório enquanto ele vê.

### Tarefa 6: Os momentos novos na linha do tempo e no som (e a cena velha sai)

**Arquivos:**
- Modificar: `packages/web/src/model/scene-moments.ts`. Sai a `interface ExodiaMoments`, e `EXODIA: FinalJudgmentMoments`, com o valor `FINAL_JUDGMENT` (importado de `final-judgment.ts`).
- Modificar: `packages/web/src/model/timeline.ts`. `SCENE_INVERT_LEAD_MS.EXODIA` vira `SCENE_MOMENTS.EXODIA.hitAt`.
- Modificar: `packages/web/src/sound/synth.ts`. A receita `exodia` nova, nos instantes de cena de `EXO`:
  - um baque grave em cada `kingsAt`;
  - o zumbido do portal em `portalAt`;
  - o ronco crescente de `emergeAt` a `roarAt`;
  - o rugido (ruído grave com glissando) em `roarAt`;
  - a sucção de `roarAt` a `breathAt`;
  - o sopro (ruído filtrado que cresce) de `breathAt` a `videoEnd`;
  - o estrondo em `hitAt`;
  - o acorde que desce em `drainAt`.
- Remover: `packages/web/src/ui/scenes/Exodia.tsx` e `packages/web/test/ui/scene-exodia.test.tsx`; a entrada `EXODIA` de `SCENES` (`scenes/index.ts`), que até a Tarefa 9 cai no painel de reserva; `EXODIA` de `FramedScene` e de `LOOK` (`SceneFrame.tsx`); `EXODIA_AURA` (`aura.ts`), se nada mais o usar, e as partes dos testes que só existiam para eles (`scenes-aura.test.tsx`, `scene-frame.test.tsx`).
- Testes: `test/model/timeline.test.ts`, `test/model/synth.test.ts`, `test/model/sound.test.ts`, `test/ui/animation.test.tsx` (a vida escorre e o retrato racha em `drainAt` e `crackAt`).

- [ ] **Passo 1:** Atualize os testes:
  - a inversão da cena `EXODIA` cai em `startMs + SCENE_MOMENTS.EXODIA.hitAt`;
  - a receita `exodia` agenda o estrondo em `hitAt / 1000` e o acorde em `drainAt / 1000`;
  - em `animation.test.tsx`, `drained` vale a partir de `drainAt` e o retrato racha em `crackAt`, com os valores novos.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web test`. Esperado: FALHAM onde os instantes mudaram.
- [ ] **Passo 3:** Faça as mudanças da lista.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web test` e `pnpm --filter @coringa/web typecheck`. Esperado: PASSAM. Os testes de `flash.test.ts` não mudam.
- [ ] **Passo 5:** Commit: `feat(web): os instantes do Juízo Final na linha do tempo e no som`.

### Tarefa 7: A cortina cheia, pela trava de flash

**Arquivos:**
- Modificar: `packages/web/src/ui/anim/useBeatPlayer.ts`
- Modificar: `packages/web/src/ui/anim/Scene.tsx` (`BeatOverlay` e `SceneLayer`)
- Modificar: `packages/web/src/ui/anim/Stage.tsx` (passa `curtainFull`)
- Teste: `packages/web/test/ui/animation.test.tsx`

**Interfaces:**
- Produz:
  - `BeatPlayer.curtainFull: boolean`, a cortina cheia no ar;
  - `BeatOverlayProps.curtainFull?: boolean`;
  - no DOM, `<div data-cortina-cheia data-ativa="true"?>` (`absolute inset-0 bg-tinta`, opacidade com 220 ms `ease-out`), por cima da cortina de sempre e por baixo da cena.

**Comportamento:**
- **Quem sobe cheia:** uma batida com `scene === 'EXODIA'` sobe a cortina cheia, também com movimento reduzido, quando aparece o quadro parado.
- **Cortina já no ar:** se uma cena anterior a segura, passar a cheia é uma troca (`lock.toggle`). Recusada, ela tenta de novo em `lock.nextAllowed`, enquanto faltar pelo menos `CURTAIN_RETRY_LEFT_MS` de cena.
- **Fim do vídeo:** em `beat.startMs + SCENE_MOMENTS.EXODIA.videoEnd`, a cortina cheia passa à de sempre. É uma troca pela trava: recusada, espera `lock.nextAllowed`.
- **Descida (`lowerCurtain`):** a de sempre, no fim da batida ou no pulo, também apaga a cheia, numa troca só.
- **`SceneLayer`:** o desenho da cena `EXODIA` só aparece com `curtainFull`. Sem ele, vale o painel de reserva, com o título.

- [ ] **Passo 1: Escreva os testes**, com o harness de `test/ui/anim-harness.tsx` e timers falsos:
  - `a cortina cheia sobe com o Juízo Final e passa à de baixo do placar no fim do vídeo`: em `startMs`, `[data-cortina-cheia][data-ativa]` existe; em `startMs + videoEnd`, `[data-cortina-cheia]` sem `data-ativa` e `[data-cortina][data-ativa]` existe;
  - `o pulo no meio do vídeo baixa as duas`;
  - `sem licença da trava, o Juízo Final cai no painel`: monte um `state` com uma cena que sobe e desce a cortina logo antes, para encher a conta, e confira que `[data-cortina-cheia][data-ativa]` não aparece enquanto a trava recusa e que o painel (`[data-cena="EXODIA"]` com o título "JUÍZO FINAL") aparece;
  - `as outras cenas não sobem a cortina cheia`, por exemplo o Ataque Absoluto.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web exec vitest run test/ui/animation.test.tsx`. Esperado: FALHAM nos testes novos.
- [ ] **Passo 3:** Implemente o comportamento acima.
- [ ] **Passo 4:** Rode o teste e depois `pnpm --filter @coringa/web test`. Esperado: PASSAM. Os de flash, intactos.
- [ ] **Passo 5:** Commit: `feat(web): a cortina cheia do Juízo Final, pela trava de flash`.

### Tarefa 8: O vídeo baixado na hora certa

**Arquivos:**
- Criar: `packages/web/src/ui/scenes/final-judgment-media.ts`, no chunk das cenas, com os `?url` dos 4 arquivos.
- Modificar: `packages/web/src/ui/scenes/index.ts` (exporta `prefetchFinalJudgment`)
- Modificar: `packages/web/src/ui/anim/scenes-loader.ts`
- Modificar: `packages/web/src/ui/table/Table.tsx`, o gatilho das 2 K
- Modificar: `packages/web/src/ui/screens/ReplayViewer.tsx`, o gatilho do replay
- Testes: `packages/web/test/ui/final-judgment-media.test.tsx` e um caso em `packages/web/test/ui/table.test.tsx`

**Interfaces (produz):**

```ts
// src/ui/scenes/final-judgment-media.ts
export interface FinalJudgmentMedia { cut: Cut; video: string | null; poster: string } // video: URL do blob, ou null
export function prefetchFinalJudgment(cut: Cut, reduced: boolean): Promise<void>; // reduced: só o quadro parado (new Image), sem vídeo
export function finalJudgmentMedia(preferred: Cut): FinalJudgmentMedia; // o blob do preferido, senão o do outro corte (com cut = o outro), senão video null
export function canPlayH264(): boolean; // canPlayType('video/mp4; codecs="avc1.640028"') !== ''
export function forgetFinalJudgmentMedia(): void; // só para os testes: esquece os blobs (revoga as URLs)
// src/ui/anim/scenes-loader.ts
export function prefetchFinalJudgmentVideo(cut: Cut, reduced: boolean): void; // loadScenes().then(m => m.prefetchFinalJudgment(cut, reduced))
// src/ui/table/Table.tsx — interno
function useViewportCut(): Cut; // matchMedia('(min-aspect-ratio: 1/1)'), atualiza na troca
```

**Comportamento:**
- **`prefetchFinalJudgment`:**
  - baixa com `fetch(url)`, depois `.blob()`, depois `URL.createObjectURL`, uma vez por corte;
  - pedidos repetidos reaproveitam a mesma promessa;
  - uma falha esquece a promessa, para tentar de novo.
- **A mesa (`Table`):** com `Math.max(view.self.guard.length, view.opponent.guard.length) >= 2`, chama `prefetchFinalJudgmentVideo(useViewportCut(), reducedMotion)`. Faz isso de novo quando o corte muda (efeito com o corte nas dependências).
- **O `ReplayViewer`:** com `game.outcome.result?.kind === 'WIN' && game.outcome.result.reason === 'EXODIA'`, faz o mesmo ao montar.

- [ ] **Passo 1: Escreva os testes de `final-judgment-media.test.tsx`**, com `fetch` simulado e `URL.createObjectURL` e `revokeObjectURL` falsos:
  - `baixa uma vez por corte`;
  - `prefere o corte pedido, senão o outro, senão nada`: `finalJudgmentMedia('9x16')` antes de qualquer baixa dá `video === null`; só com o 16x9 baixado dá `{ cut: '16x9', video: 'blob:…' }`;
  - `falha deixa tentar de novo`;
  - `com movimento reduzido não baixa o vídeo`: `fetch` não é chamado.
- [ ] **Passo 2: Escreva o caso de `table.test.tsx`** `pede o vídeo quando uma Guarda chega a 2 K`, com `prefetchFinalJudgmentVideo` espiado por `vi.mock` de `scenes-loader.ts`:
  - com Guardas de 1 e 1, não chama;
  - com a do oponente em 2, chama com o corte de `window.innerWidth/innerHeight` (`matchMedia` falso).
- [ ] **Passo 3:** Rode os dois testes. Esperado: FALHAM.
- [ ] **Passo 4:** Implemente. O jsdom não tem `matchMedia`: siga o padrão que os testes da mesa já usam para ele.
- [ ] **Passo 5:** Rode `pnpm --filter @coringa/web test`. Esperado: PASSAM.
- [ ] **Passo 6:** Rode `pnpm --filter @coringa/web smoke`. Esperado: o JavaScript inicial continua dentro de 205 KB, porque os `?url` ficam no chunk das cenas.
- [ ] **Passo 7:** Commit: `feat(web): o vídeo do Juízo Final baixado quando uma Guarda chega a 2 K`.

### Tarefa 9: A cena `FinalJudgment`

**Arquivos:**
- Criar: `packages/web/src/ui/scenes/FinalJudgment.tsx`
- Modificar: `packages/web/src/ui/scenes/index.ts` (`EXODIA: FinalJudgment`)
- Teste: `packages/web/test/ui/scene-final-judgment.test.tsx`

**Interfaces:**
- Consome:
  - `SceneProps` (`scenes-loader.ts`);
  - `FINAL_JUDGMENT` (via `SCENE_MOMENTS.EXODIA`), `cutFor` e `videoTimeAt` (Tarefa 2);
  - `finalJudgmentMedia` e `canPlayH264` (Tarefa 8);
  - `Stamp`, `CinemaBars` e `STAMP_SIZE` (`SceneFrame.tsx`);
  - `TITLE_MS` (`scene-moments.ts`).
- Produz: `export function FinalJudgment(props: SceneProps): ReactNode`.

**O DOM:**
- uma raiz `data-juizo-final` (`absolute inset-0`, fundo `bg-tinta`);
- `<video data-video-juizo muted playsInline preload="auto" src={media.video}>` com `object-fit: cover` (`object-cover size-full`);
- `<img data-quadro-juizo alt="" src={media.poster}>` na reserva e no movimento reduzido;
- `<CinemaBars endMs={M.videoEnd} reduced={reduced} />`;
- o `Stamp` com `kind="EXODIA"` entre `titleAt` e `titleAt + TITLE_MS`. A classe é a do carimbo da Exódia de antes (ouro sobre tinta, filete de ouro), com a sombra `[text-shadow:4px_4px_0_#b48cff]`.

**O relógio:**
- `start = performance.now()` na montagem;
- em `videoAt`: `video.play()`, e se a promessa recusar, a reserva;
- em `playing`: se `Math.abs(video.currentTime - videoTimeAt(performance.now() - start)) > 1 / 24`, `currentTime` recebe o tempo de cena que já passou;
- `error` leva à reserva;
- em `videoEnd`: o `<video>` sai do DOM;
- o corte vem de `cutFor(window.innerWidth, window.innerHeight)` na montagem.

**A reserva** vale quando `media.video === null`, quando `!canPlayH264()`, quando `play()` recusa ou no `error`. Ela é o `<img>` visível de `videoAt` a `videoEnd`, com esmaecimento de 220 ms. No movimento reduzido acontece o mesmo, sem `<video>`.

- [ ] **Passo 1: Escreva os testes**, com timers falsos e `performance.now` falso. `HTMLMediaElement.prototype.play`, `pause` e `canPlayType` são simulados, e `finalJudgmentMedia` vem de `vi.mock`:
  - `toca o corte da orientação`: `window.innerWidth/innerHeight` em 390 × 844 faz a cena pedir `'9x16'`, e o `src` é o blob;
  - `chama play no instante do vídeo`: nada antes de `videoAt` e uma chamada em `videoAt`;
  - `alcança o relógio da cena quando o vídeo começa atrasado`: avance até `videoAt + 300` e dispare `playing` com `currentTime = 0`; espere `currentTime ≈ 0.3`;
  - `cai no quadro parado sem o blob` (`video: null`), `quando o navegador não toca H.264` (`canPlayType` → `''`, e `play` nunca chamado) e `quando play recusa`: aparece `[data-quadro-juizo]` e não aparece `[data-video-juizo]`;
  - `carimba JUÍZO FINAL em titleAt`;
  - `o vídeo sai em videoEnd`;
  - `com movimento reduzido, só o quadro parado`;
  - `desmontar (o pulo) para o vídeo`: desmonta sem erro e sem timers pendentes.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web exec vitest run test/ui/scene-final-judgment.test.tsx`. Esperado: FALHA.
- [ ] **Passo 3:** Implemente `FinalJudgment.tsx` e ligue em `SCENES.EXODIA`.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web test`. Esperado: PASSAM.
- [ ] **Passo 5:** Commit: `feat(web): a cena do Juízo Final toca a cinemática em tela cheia`.

### Tarefa 10: E2E e verificação no navegador

**Arquivos:**
- Modificar: `packages/web/e2e/scenes.spec.ts`, linhas 320 a 335. Sai o `[data-faixa-cena="EXODIA"] [data-tarja]` e entram:
  - `[data-juizo-final]` visível;
  - `[data-carimbo="EXODIA"]` com "JUÍZO FINAL";
  - `[data-tarja]` contando 2 dentro da raiz da cena;
  - o caminho do vídeo ou do quadro parado, conforme `page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'))`. Com H.264, `[data-video-juizo]` tem `paused === false` depois de `videoAt + 500`. Sem ele, `[data-quadro-juizo]` está visível.
- Modificar: `packages/web/e2e/power.spec.ts`, no que cita a Exódia.

- [ ] **Passo 1:** Atualize os dois specs.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web e2e -- scenes.spec.ts power.spec.ts`. Esperado: PASSAM. Há um limite de 10 salas por minuto: se bater nele, repita a execução inteira, nunca com `--repeat-each`.
- [ ] **Passo 3:** Verifique no navegador, com `pnpm dev:web` pelo `preview_start` e a fixture `exodia-devastacao` (como `e2e/medir-cena.ts` faz), em 1280 × 720 e em 390 × 844. Confira:
  - (a) o palco cobre a janela inteira nos dois tamanhos, e o vídeo também;
  - (b) a inversão sobre o vídeo tocando não deixa nenhum quadro preto (fotos em `hitAt - 50`, `hitAt + 50` e `hitAt + 650`);
  - (c) a cortina cheia passa à de baixo do placar e a vida escorre;
  - (d) o pulo com Esc no meio.
  
  Guarde as fotos e envie as principais ao autor.
- [ ] **Passo 4:** Commit: `test(web): e2e do Juízo Final`.

### Tarefa 11: Fechamento

- [ ] **Passo 1:** Rode `pnpm check` na raiz. Esperado: verde.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web smoke`. Esperado: JavaScript inicial ≤ 205 KB gzip.
- [ ] **Passo 3:** Peça a revisão do advisor sobre a branch inteira e corrija o que ele apontar.
- [ ] **Passo 4:** Siga superpowers:finishing-a-development-branch. O PR vai para a `main`, com o corpo em pt-BR, as fotos e o relatório de flash. O merge só acontece com `check` e `e2e` verdes na CI. Depois do merge, apague a worktree (`CLAUDE.md`).
