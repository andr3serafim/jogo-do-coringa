# Juízo Final (cinemática do Lusacan) — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:executing-plans (execução nesta sessão, a escolhida) ou superpowers:subagent-driven-development para executar este plano tarefa a tarefa. Os passos usam caixas de marcar (`- [ ]`). **Toda tarefa de implementação termina com a revisão do advisor** (pedido do autor), e o que ele apontar entra antes da tarefa seguinte.

**Objetivo:** trocar o nome da Exódia para Juízo Final e trocar a cena dela por uma cinemática de anime em tela cheia, renderizada fora do jogo em dois MP4 (16:9 e 9:16).

**Arquitetura:**
- Uma cena Three.js com sombreado toon mora em `packages/web/art/juizo-final/`. É uma função pura do tempo.
- Um roteiro em Node (Vite + Chromium do Playwright) fotografa a cena quadro a quadro, monta com o `ffmpeg` os MP4 e os WebP e passa os quadros **do MP4 já codificado** por um portão de fotossensibilidade antes de pô-los no lugar.
- O jogo só toca o vídeo, no relógio da cena:
  - a tela preta é um estágio "cheio" da cortina, governado pela `FlashLock`;
  - a inversão de tela que o jogo já faz vira o quadro de impacto.

**Tecnologia:** Three.js (`three` e `@types/three`, só em `devDependencies`), `EffectComposer`, `RenderPass`, `UnrealBloomPass` e `OutputPass` (de `three/addons/postprocessing/…`), `MeshToonMaterial` com `gradientMap` em `NearestFilter`, Playwright (já instalado), `ffmpeg` local, React 19 e Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-juizo-final-lusacan-design.md`. Foi aprovada pelo autor em 2026-12-09, com todas as propostas. O limite da pré-carga (2 ou 3 K) é decisão pendente dele: até lá, vale 2. Quem executa lê a spec e este plano.

## Restrições globais

- **Idioma:** textos, comentários e mensagens de commit em pt-BR; identificadores em inglês.
- **Nomes internos:** os que já existem ficam (o evento `Exodia`, o motivo `EXODIA`, `exodiaGuard`, a cena `EXODIA` da web e a pista de som `'exodia'`). O que é novo usa `FinalJudgment` / `finalJudgment`.
- **Node puro:** fora do Vite, tudo roda no Node ≥ 24.2 por type stripping. Imports relativos terminam em `.ts` (na web, `.ts`, `.tsx` ou `.css`, por regra do ESLint), só com sintaxe apagável, e nunca com `--preserve-symlinks`.
- **Arquivos binários:** entram por `import.meta.glob(…, { eager: true, query: '?url', import: 'default' })`, nunca por `import x from './a.mp4?url'`, que o lint reprova.
- **Hooks:** nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. O pre-push roda `pnpm check`.
- **Arte só original:**
  - o Lusacan descende do logo do projeto (`src/assets/lusacan/`, `scripts/lusacan-shapes.ts`);
  - Chrono Trigger e Digimon são só referência de formato;
  - nada é decalcado da imagem de referência;
  - as runas são glifos inventados.
- **Fotossensibilidade (inviolável):**
  - no máximo 1 inversão por cena, mantida por pelo menos 300 ms;
  - nunca mais de 3 trocas claro ↔ escuro em 1 s;
  - com movimento reduzido, nenhuma;
  - nenhum teste de flash existente se afrouxa.
- **JavaScript inicial ≤ 205 KB gzip** (`pnpm --filter @coringa/web smoke`). O `three` só é importado por `art/`; nada em `src/` o importa.
- **Vídeos:**
  - H.264, `yuv420p`, 24 quadros por segundo, `+faststart`, sem áudio;
  - 1280 × 720 (`16x9`) e 720 × 1280 (`9x16`);
  - cada MP4 com **≤ 1.200.000 bytes**;
  - os quadros parados em WebP com **≤ 120.000 bytes**.
- **O que não muda:** `SCENE_MS.Exodia = 5_800`, o motor, o protocolo, o servidor, as fixtures e os replays de referência.
- **Texto:** o carimbo diz `JUÍZO FINAL`, sem ponto de exclamação. O verbo é "invocar": "Você invocou o Juízo Final".

## Foco da revisão

1. **Vídeo atrasado:** com decodificador lento, o primeiro `playing` chega 150 a 300 ms tarde. O vídeo alcança o relógio da cena (`currentTime`), e a inversão cai na chama acesa. Teste na Tarefa 9.
2. **Pulo no meio do vídeo (toque ou Esc):** o vídeo some na hora e a cortina cheia desce pela trava, sem tela preta esquecida. Testes nas Tarefas 4 e 9.
3. **A orientação muda entre a pré-carga e a cena:** toca o outro corte ou o quadro parado, e a tela nunca fica vazia. Testes nas Tarefas 8 e 9.
4. **Duas cenas coladas:** a trava recusa a cortina cheia no começo da batida. A cena inteira fica no painel de reserva, e a cortina cheia não sobe atrasada. Teste na Tarefa 4.
5. **Movimento reduzido:** nenhum vídeo é baixado nem tocado. Fica o quadro parado, com esmaecimento e sem inversão. Testes nas Tarefas 8 e 9.

## Ordem e paradas

- **Sem arte:** as Tarefas 1 a 4 não dependem da arte.
- **Primeira parada:** a Tarefa 6 para no quadro de estilo, à espera da aprovação do autor.
- **Segunda parada:** a Tarefa 7 para nos MP4, à espera da aprovação. Enquanto o autor vê, as Tarefas 8 e 9 andam com os arquivos já gravados.
- **Depois de cada aprovação:** se o autor pedir ajustes, eles voltam à tarefa da parada.

---

### Tarefa 1: O nome novo em tudo o que o jogador lê

**Arquivos (modificar):**
- `packages/web/src/model/copy.ts`:
  - `SCENE_TITLE.EXODIA = 'JUÍZO FINAL'`;
  - `reasonText`, no caso `'EXODIA'`, devolve `` `${won ? 'Você' : names.opponent} invocou o Juízo Final` ``;
  - no objetivo, "ou monte a Exódia." vira "ou invoque o Juízo Final.";
  - a regra fica `'Juízo Final (4 K na Guarda): vence na hora, depois da janela de reação.'`;
  - em "…pela vida, pela Exódia ou por W.O.", "pela Exódia" vira "pelo Juízo Final".
- `packages/web/src/model/tutorial-copy.ts`: "ou quando alguém monta a Exódia: 4 K na Guarda" vira "ou quando alguém invoca o Juízo Final: 4 K na Guarda".
- `packages/web/src/ui/cards/Card.tsx`, linha 99: "Quatro K na Guarda dão a Exódia." vira "Quatro K na Guarda invocam o Juízo Final."
- `packages/sim/src/play/text.ts`: `REASON_TEXT.EXODIA = 'Juízo Final'`, e o evento `Exodia` passa a escrever `` `JUÍZO FINAL ${de(e.player)}!` ``.
- `packages/sim/src/metrics.ts`, linha 110: `metric: 'Juízo Final'`.
- `docs/JOGO-DO-CORINGA-4.0.md`: 1.2, 1.3, a linha 141, a 292 e a 11.7, com "invocar o **Juízo Final**".
- Os testes que conferem esses textos, em `packages/web/test/**`, `packages/sim/test/**` e `packages/web/e2e/**`.

**Não muda:**
- O detalhe "reuniu os quatro K e vence!" (`effects.ts`), que não tem o nome.
- As specs, os planos, as notas e os relatórios antigos (histórico).

- [ ] **Passo 1:** Rode `grep -rnE "EXÓDIA|Exódia" packages/*/test packages/web/e2e` e troque cada asserção pelo texto novo exato da lista.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web test` e `pnpm --filter @coringa/sim test`. Esperado: FALHAM nas asserções trocadas.
- [ ] **Passo 3:** Troque os textos no código e no `docs/JOGO-DO-CORINGA-4.0.md`.
- [ ] **Passo 4:** Rode os mesmos dois comandos. Esperado: PASSAM. Depois, `grep -rnE "Exódia|EXÓDIA" packages/web/src packages/sim/src` só acha comentários.
- [ ] **Passo 5:** Commit: `feat: a Exódia passa a se chamar Juízo Final no que o jogador lê`.
- [ ] **Passo 6:** Peça a revisão do advisor e aplique o que ele apontar.

### Tarefa 2: Os instantes do Juízo Final e o portão de flash (código puro)

**Arquivos:**
- Criar: `packages/web/src/model/final-judgment.ts` e `packages/web/art/juizo-final/flash-gate.ts`.
- Testes: `packages/web/test/model/final-judgment.test.ts` e `packages/web/test/model/flash-gate.test.ts`.
- Modificar: `packages/web/src/model/timeline.ts`, para exportar `SCENE_INVERT_HOLD_MS` (o valor continua 600).
- Modificar: `packages/web/tsconfig.json`, para incluir `"art"` no `"include"`.

**Interfaces (produz):**

```ts
// src/model/final-judgment.ts — puro, sem DOM. Instantes em ms desde o começo da cena (5.800 ms, SCENE_MS.Exodia).
export const FINAL_JUDGMENT_FPS = 24;
export const FINAL_JUDGMENT_FRAMES = 110;
export const FINAL_JUDGMENT_VIDEO_MS: number; // Math.round(110 * 1000 / 24) = 4_583
/** Uma Guarda com tantos K pede o vídeo (spec §6.2; decisão do autor entre 2 e 3). */
export const FINAL_JUDGMENT_PREFETCH_GUARD = 2;
export interface FinalJudgmentMoments {
  videoAt: number;   // o vídeo começa (a cortina cheia já subiu)
  kingsAt: readonly [number, number, number, number]; // cada K pousa no losango
  portalAt: number;  // o portal rasga
  emergeAt: number;  // o Lusacan sai do portal
  roarAt: number;    // o rugido: a mandíbula abre, a chama carrega
  titleAt: number;   // o nome carimba
  breathAt: number;  // o sopro sai da boca
  hitAt: number;     // a chama chega à câmera: a inversão
  videoEnd: number;  // o vídeo acaba: a cortina cheia passa à de baixo do placar
  drainAt: number;   // a vida do perdedor escorre
  crackAt: number;   // o retrato do perdedor racha
}
export const FINAL_JUDGMENT: FinalJudgmentMoments;
// iniciais: { videoAt: 220, kingsAt: [420, 570, 720, 870], portalAt: 1_120, emergeAt: 1_620, roarAt: 2_620, titleAt: 2_720,
//   breathAt: 3_120, hitAt: 3_470, videoEnd: 220 + FINAL_JUDGMENT_VIDEO_MS, drainAt: 5_000, crackAt: 5_500 }
export const FINAL_JUDGMENT_POSTER_FRAME: number; // o quadro parado: asas abertas, antes da chama
export type Cut = '16x9' | '9x16';
export const CUTS: Readonly<Record<Cut, { w: number; h: number }>>; // 1280×720 e 720×1280
export function cutFor(width: number, height: number): Cut;         // largura ≥ altura → '16x9'
export function videoTimeAt(sceneMs: number): number;               // s dentro do vídeo, presos em [0, VIDEO_MS / 1000]
```

```ts
// art/juizo-final/flash-gate.ts — puro (Node e navegador)
export interface FrameLuma { whole: number; cells: readonly number[] } // luminância relativa 0..1; 9 células em ordem de leitura
export interface GateInput {
  fps: number;
  frames: readonly { plain: FrameLuma; inverted: FrameLuma }[];
  inversion: { atMs: number; holdMs: number };   // ms desde o começo do vídeo
  outsideSwitchesMs: readonly number[];          // trocas da tela fora do vídeo, em ms desde o começo dele
}
export interface GateReport { ok: boolean; problems: string[]; transitionsMs: number[] }
export function checkFlashes(input: GateInput): GateReport;
```

**Regras do portão** (spec §7):
- **O que a tela mostra:** `plain` fora da janela da inversão, `inverted` dentro dela.
- **Troca:** variação monótona acumulada de 0,1 ou mais em que o lado escuro fica abaixo de 0,8. É medida em cada região: a tela toda e cada célula.
- **Bordas da inversão:** não contam como troca do vídeo (são o liga e o desliga). Nelas a conta recomeça.
- **O portão reprova** se houver qualquer um destes problemas:
  - alguma janela de 1 s com mais de 3 trocas, somando as do vídeo numa região, o liga e o desliga e `outsideSwitchesMs`;
  - um salto de mais de 0,25 entre quadros seguidos, fora das bordas da inversão;
  - `whole` abaixo de 0,25 no quadro do início da inversão.

- [ ] **Passo 1: Escreva `final-judgment.test.ts`:**
  - `os instantes vão em ordem e cabem na cena`: `videoAt < kingsAt[0] < … < kingsAt[3] < portalAt < emergeAt < roarAt <= titleAt < breathAt < hitAt < videoEnd < drainAt < crackAt < SCENE_MS.Exodia`;
  - `a inversão cabe inteira no vídeo`: `hitAt + SCENE_INVERT_HOLD_MS <= videoEnd`;
  - `a vida escorre por 500 ms`: `crackAt - drainAt === 500`;
  - `o vídeo tem a duração dos quadros`: `videoEnd - videoAt === FINAL_JUDGMENT_VIDEO_MS === 4_583`;
  - `cutFor`: `(1280, 720)` dá `'16x9'`, `(390, 844)` dá `'9x16'`, `(800, 800)` dá `'16x9'`;
  - `videoTimeAt`: `videoTimeAt(0) === 0`, `videoTimeAt(videoAt + 1_000) === 1` e `videoTimeAt(99_999) === FINAL_JUDGMENT_VIDEO_MS / 1000`;
  - `o quadro parado vem antes do sopro`: `FINAL_JUDGMENT_POSTER_FRAME * 1000 / FINAL_JUDGMENT_FPS + videoAt < breathAt`.
- [ ] **Passo 2: Escreva `flash-gate.test.ts`**, com sequências sintéticas a 24 quadros por segundo:
  - `escuro parado passa`: 48 quadros em 0,05 dão `ok` e 0 trocas;
  - `uma subida lenta é uma troca`: de 0,05 a 0,7 em 24 quadros dá `ok` e 1 troca;
  - `pisca-pisca reprova`: 0,05 e 0,6 alternando a cada 3 quadros por 1 s;
  - `pisca-pisca numa célula só reprova`: `whole` parado e `cells[4]` alternando;
  - `salto brusco fora da inversão reprova`: de 0,05 para 0,5 num quadro; o problema contém "salto";
  - `o mesmo salto na borda da inversão passa`;
  - `chama apagada na inversão reprova`: `whole` em 0,1 no início; o problema contém "chama";
  - `as trocas de fora contam`: `outsideSwitchesMs`, mais o liga e o desliga, mais 1 troca do vídeo dentro de 1 s, reprova.
- [ ] **Passo 3:** Rode `pnpm --filter @coringa/web exec vitest run test/model/final-judgment.test.ts test/model/flash-gate.test.ts`. Esperado: FALHA.
- [ ] **Passo 4:** Implemente os dois módulos, exporte `SCENE_INVERT_HOLD_MS` e inclua `"art"` no `tsconfig`.
- [ ] **Passo 5:** Rode o mesmo comando e depois `pnpm --filter @coringa/web typecheck`. Esperado: PASSAM.
- [ ] **Passo 6:** Commit: `feat(web): instantes do Juízo Final e portão de fotossensibilidade da cinemática`.
- [ ] **Passo 7:** Revisão do advisor.

### Tarefa 3: Os momentos novos na linha do tempo e no som (e a cena velha sai)

**Arquivos:**
- Modificar: `packages/web/src/model/scene-moments.ts`. Sai `interface ExodiaMoments`, e `EXODIA: FinalJudgmentMoments` recebe `FINAL_JUDGMENT`.
- Modificar: `packages/web/src/model/timeline.ts`, com `SCENE_INVERT_LEAD_MS.EXODIA = SCENE_MOMENTS.EXODIA.hitAt`.
- Modificar: `packages/web/src/sound/synth.ts`. A receita `exodia` nova, nos instantes de cena de `EXO`:
  - um baque grave em cada `kingsAt`;
  - o zumbido do portal em `portalAt`;
  - o ronco crescente de `emergeAt` a `roarAt`;
  - o rugido (ruído grave com glissando) em `roarAt`;
  - a sucção de `roarAt` a `breathAt`;
  - o sopro (ruído filtrado que cresce) de `breathAt` a `videoEnd`;
  - o estrondo em `hitAt`;
  - o acorde que desce em `drainAt`.
- Remover:
  - `packages/web/src/ui/scenes/Exodia.tsx` e `packages/web/test/ui/scene-exodia.test.tsx`;
  - `EXODIA` de `SCENES` (`scenes/index.ts`), que cai no painel até a Tarefa 9;
  - `EXODIA` de `FramedScene` e de `LOOK` (`SceneFrame.tsx`);
  - `EXODIA_AURA` (`aura.ts`), se nada mais o usar, e as partes dos testes que só existiam para eles (`scenes-aura.test.tsx`, `scene-frame.test.tsx`).
- Testes: `test/model/timeline.test.ts`, `test/model/synth.test.ts`, `test/model/sound.test.ts` e `test/ui/animation.test.tsx`.

- [ ] **Passo 1:** Atualize os testes:
  - a inversão da `EXODIA` cai em `startMs + SCENE_MOMENTS.EXODIA.hitAt`;
  - a receita `exodia` põe o estrondo em `hitAt / 1000` e o acorde em `drainAt / 1000`;
  - `drained` vale a partir de `drainAt`, e o retrato racha em `crackAt`.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web test`. Esperado: FALHAM onde os instantes mudaram.
- [ ] **Passo 3:** Faça as mudanças da lista.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web test` e `typecheck`. Esperado: PASSAM. `flash.test.ts` fica intacto.
- [ ] **Passo 5:** Commit: `feat(web): os instantes do Juízo Final na linha do tempo e no som`.
- [ ] **Passo 6:** Revisão do advisor.

### Tarefa 4: A cortina cheia, pela trava de flash

**Arquivos:**
- Modificar:
  - `packages/web/src/ui/anim/useBeatPlayer.ts`;
  - `packages/web/src/ui/anim/Scene.tsx` (`BeatOverlay` e `SceneLayer`);
  - `packages/web/src/ui/anim/Stage.tsx` (passa `curtainFull`).
- Teste: `packages/web/test/ui/animation.test.tsx`.

**Interfaces (produz):**
- `BeatPlayer.curtainFull: boolean`;
- `BeatOverlayProps.curtainFull?: boolean`;
- `<div data-cortina-cheia data-ativa="true"?>` (`absolute inset-0 bg-tinta`, opacidade com 220 ms `ease-out`), por cima da cortina de sempre e por baixo da cena.

**Comportamento:**
- **Só no começo da batida:** a cortina cheia só sobe no começo de uma batida com `scene === 'EXODIA'`, também com movimento reduzido.
  - Com a cortina parada, é a subida de sempre, já cheia.
  - Com a cortina já no ar (uma cena anterior a segura), virar cheia é uma troca (`lock.toggle`).
  - Recusada nesse instante, ela **não** sobe cheia depois: as novas tentativas (`tryRaise`) só sobem a cortina de sempre, e a cena inteira fica no painel.
- **Fim do vídeo:** em `beat.startMs + SCENE_MOMENTS.EXODIA.videoEnd`, a cortina cheia passa à de sempre. É uma troca pela trava: recusada, espera `lock.nextAllowed`.
- **Descida:** `lowerCurtain` (fim da batida ou pulo) também apaga a cheia, numa troca só.
- **Painel:** em `SceneLayer`, o desenho da `EXODIA` só aparece com `curtainFull`. Sem ele, vale o painel de reserva, com o título.

- [ ] **Passo 1: Escreva os testes** (harness de `test/ui/anim-harness.tsx`, timers falsos):
  - `a cortina cheia sobe com o Juízo Final e passa à de baixo do placar no fim do vídeo`: em `startMs`, `[data-cortina-cheia][data-ativa]`; em `startMs + videoEnd`, `[data-cortina-cheia]` sem `data-ativa`, e `[data-cortina][data-ativa]` continua;
  - `o pulo no meio do vídeo baixa as duas`;
  - `recusada no começo, a cortina cheia não sobe depois e a cena fica no painel`: uma cena que sobe e desce a cortina logo antes enche a conta. Confira que `[data-cortina-cheia][data-ativa]` não aparece em nenhum instante da batida e que o painel (`[data-cena="EXODIA"]` com "JUÍZO FINAL") aparece;
  - `as outras cenas não sobem a cortina cheia` (o Ataque Absoluto).
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web exec vitest run test/ui/animation.test.tsx`. Esperado: FALHAM nos novos.
- [ ] **Passo 3:** Implemente.
- [ ] **Passo 4:** Rode o teste e depois `pnpm --filter @coringa/web test`. Esperado: PASSAM. Os de flash, intactos.
- [ ] **Passo 5:** Commit: `feat(web): a cortina cheia do Juízo Final, pela trava de flash`.
- [ ] **Passo 6:** Revisão do advisor.

### Tarefa 5: O ateliê da cinemática (página, roteiro de renderização e esqueleto da cena)

**Arquivos:**
- Modificar: `packages/web/package.json`:
  - `pnpm --filter @coringa/web add -D three @types/three`;
  - script `"cinematica": "node scripts/render-juizo-final.ts"`.
- Modificar: `.gitignore` da raiz, com `packages/web/art/juizo-final/saida/`.
- Criar, em `packages/web/art/juizo-final/`:
  - `index.html`: um `<canvas>` e `<script type="module" src="./main.ts">`;
  - `main.ts`, `scene.ts`, `random.ts` e `toon.ts` (rodam no navegador);
  - `luma.ts` (puro, roda no Node: mede os quadros extraídos do MP4).
- Criar: `packages/web/scripts/render-juizo-final.ts`.
- Teste: `packages/web/test/model/flash-luma.test.ts`.

**Interfaces:**
- Consome: da Tarefa 2, `FINAL_JUDGMENT`, `FINAL_JUDGMENT_FPS`, `FINAL_JUDGMENT_FRAMES`, `FINAL_JUDGMENT_POSTER_FRAME`, `CUTS`, `Cut`, `checkFlashes` e `FrameLuma`; de `timeline.ts`, `SCENE_INVERT_HOLD_MS`.
- Produz:

```ts
// art/juizo-final/random.ts
export function mulberry32(seed: number): () => number;
// art/juizo-final/toon.ts
export function toonGradient(): THREE.DataTexture;                 // 3 tons, NearestFilter
export function toonMaterial(color: THREE.ColorRepresentation, emissive?: THREE.ColorRepresentation): THREE.MeshToonMaterial;
export function withOutline(mesh: THREE.Mesh, width: number): THREE.Group; // casco invertido preto (BackSide)
// art/juizo-final/scene.ts — `ms` desde o começo do VÍDEO (ms de cena − FINAL_JUDGMENT.videoAt)
export interface CinematicScene { scene: THREE.Scene; camera: THREE.PerspectiveCamera; update(ms: number): void }
export function buildScene(cut: Cut): CinematicScene;
// art/juizo-final/luma.ts — puro; `rgb` é um quadro 48×48 rgb24 (3 bytes por pixel), sRGB → linear
export const LUMA_SIZE = 48;
export function frameLuma(rgb: Uint8Array): { plain: FrameLuma; inverted: FrameLuma };
// art/juizo-final/main.ts
declare global { interface Window { cinematica: CinematicaApi } }
export interface CinematicaApi { frames: number; fps: number; render(frame: number): void; png(): string }
```

**`main.ts`:**
- Lê `?corte=16x9|9x16`.
- Importa `@fontsource/alfa-slab-one` e **só expõe `window.cinematica` depois de `await document.fonts.load('26px "Alfa Slab One"')` e `document.fonts.ready`.** Sem isso, os primeiros quadros sairiam com a fonte reserva, e duas renderizações seguidas não dariam o mesmo resultado.
- Cria `new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })` no tamanho de `CUTS[corte]`, com `ACESFilmicToneMapping`, e o `EffectComposer` com `RenderPass`, `UnrealBloomPass` e `OutputPass`.
- `render(i)` faz `update(i * 1000 / fps)` e depois `composer.render()`. `png()` devolve `canvas.toDataURL('image/png')`.
- Com `?previa`, há uma barra de 0 a `frames - 1` e um botão de tocar a 24 quadros por segundo.

**`scene.ts` (esqueleto):**
- o céu (degradê e estrelas em `Points` com `mulberry32`);
- a lua cheia toon com halo;
- os 4 K como placas com a face do K de Cordel desenhada em canvas, girando dos cantos até o losango nos instantes `kingsAt`;
- a câmera por corte;
- proibidos `Math.random`, `Date.now` e `performance.now`.

**`render-juizo-final.ts`:**
- Sobe o Vite pela API `createServer`, com `root` em `packages/web`. Abre o `chromium` do `@playwright/test` e, para cada corte, vai a `/art/juizo-final/index.html?corte=…` e espera `window.cinematica`.
- **Com `--quadro <n>`:** grava `art/juizo-final/saida/quadro-<n>-<corte>.png` e para.
- **Sem `--quadro`:**
  1. Grava os quadros de 0 a `FRAMES - 1` em `saida/<corte>/NNNN.png`.
  2. Codifica num arquivo provisório: `ffmpeg -y -framerate 24 -i saida/<corte>/%04d.png -c:v libx264 -preset veryslow -tune animation -crf <CRF> -pix_fmt yuv420p -movflags +faststart -an saida/<corte>.mp4`.
  3. **Mede o que vai ser entregue:** `ffmpeg -i saida/<corte>.mp4 -vf scale=48:48,format=rgb24 -f rawvideo -` em `pipe`. Fatia a saída em quadros de `48 × 48 × 3` bytes e passa cada um por `frameLuma`. O número de quadros tem que ser `FRAMES`; senão, erro.
  4. Chama `checkFlashes` com `inversion: { atMs: hitAt - videoAt, holdMs: SCENE_INVERT_HOLD_MS }` e `outsideSwitchesMs: [-videoAt, videoEnd - videoAt, 5_800 - videoAt]`.
  5. Grava o relatório dos dois cortes em `art/juizo-final/relatorio-flash.md`.
  6. Se o portão reprova, sai com código 1, e nada vai para `src/assets`.
  7. Se passa, move `saida/<corte>.mp4` para `src/assets/juizo-final/juizo-final-<corte>.mp4` e gera o quadro parado com `ffmpeg -y -i saida/<corte>/<POSTER>.png -c:v libwebp -quality 80 src/assets/juizo-final/juizo-final-<corte>.webp`.
  8. Imprime os tamanhos e sai com código 1 se algum passar do teto. O `CRF` começa em 26 e muda com `--crf`.

- [ ] **Passo 1:** Instale as dependências e acrescente o script e o `.gitignore`.
- [ ] **Passo 2:** Escreva `flash-luma.test.ts` antes de `luma.ts`: um quadro todo branco dá `plain.whole` ≈ 1 e `inverted.whole` ≈ 0; um todo preto, o contrário; um quadro com só o canto de cima à esquerda branco acende só a primeira célula. Rode e veja FALHAR; implemente `luma.ts`; rode e veja PASSAR.
- [ ] **Passo 2b:** Implemente `random.ts`, `toon.ts`, `scene.ts` (esqueleto), `main.ts` e `index.html`.
- [ ] **Passo 3:** Implemente `scripts/render-juizo-final.ts`.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web cinematica -- --quadro 20` duas vezes. Esperado:
  - os dois PNG, com céu, lua e K;
  - os da segunda vez idênticos aos da primeira (compare os bytes);
  - o 16:9 e o 9:16 enquadrando tudo (abra os PNG).
- [ ] **Passo 5:** Rode `pnpm --filter @coringa/web typecheck` e `pnpm lint`. Esperado: PASSAM. `grep -rn "from 'three" packages/web/src` não acha nada.
- [ ] **Passo 6:** Commit: `feat(web): ateliê da cinemática do Juízo Final (Three.js, renderização quadro a quadro)`.
- [ ] **Passo 7:** Revisão do advisor.

### Tarefa 6: Quadro de estilo do Lusacan (aprovação do autor)

**Arquivos:**
- Criar: `packages/web/art/juizo-final/lusacan.ts` e `packages/web/art/juizo-final/portal.ts`.
- Modificar: `scene.ts`.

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

**O Lusacan** (spec §5.2):
- de frente e simétrico;
- cores: corpo `#0d0a17`, asas `#1b1432`, veios e runas `#b48cff`; olhos violeta e chifres em coroa;
- hierarquia articulada: tronco, pescoço, cabeça, mandíbula, braços com garras, asas com ossos e membrana de borda recortada, cauda com espinhos;
- acabamento com `toonMaterial` e `withOutline`.

**O portal:** um disco com shader de redemoinho (miolo escuro, borda violeta) e um anel de runas entre os 4 K.

- [ ] **Passo 1:** Implemente e ligue em `scene.ts`, com a pose do plano de poder em `emergeAt + 600` (emerge 1, asas 1, olhos 1).
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web cinematica -- --quadro <q>`, com `q = Math.round((emergeAt + 600 - videoAt) * 24 / 1000)`.
- [ ] **Passo 3:** Revise os dois PNG contra a spec §5.2 (contorno, 3 tons, contraluz da lua, simetria, nada sob as tarjas) e refaça até ficar bom.
- [ ] **Passo 4:** Commit: `feat(web): Lusacan e o portal (quadro de estilo)`.
- [ ] **Passo 5:** Revisão do advisor.
- [ ] **Passo 6: PARE.** Envie os dois PNG ao autor (`SendUserFile`) e espere a aprovação. Nada se anima antes dela.

### Tarefa 7: A cinemática completa e os arquivos finais (aprovação do autor)

**Arquivos:**
- Criar, em `packages/web/art/juizo-final/`: `flame.ts`, `choreography.ts`, `LEIAME.md` e `relatorio-flash.md` (gerado).
- Modificar: `scene.ts` e `main.ts`, com os `ShaderPass` de linhas de velocidade e de granulação leve.
- Criar: `packages/web/src/assets/juizo-final/` (2 MP4 e 2 WebP, gerados).
- Teste: `packages/web/test/model/final-judgment-assets.test.ts`.

**Interfaces (produz):**

```ts
// art/juizo-final/flame.ts — ms do vídeo
export interface Flame { root: THREE.Group; update(ms: number): void }
export function buildFlame(): Flame;
// art/juizo-final/choreography.ts
export function onTwos(ms: number, fps: number): number; // a pose de 2 em 2 quadros
export function poseAt(ms: number): LusacanPose;
export function cameraAt(ms: number, cut: Cut): { position: THREE.Vector3Tuple; target: THREE.Vector3Tuple; fov: number };
```

**A animação:**
- **Roteiro:** o da spec §5.1, nos instantes de `FINAL_JUDGMENT`. Se a animação pedir outros instantes, ajuste `final-judgment.ts`: os testes de ordem da Tarefa 2 continuam valendo.
- **O sopro:** não é feixe.
  - É um cone que ondula e engrossa, com línguas que se enrolam em espiral.
  - As línguas são fitas ou tubos curvos instanciados, com shader de cores em degraus guiado por ruído.
  - Miolo branco-quente, corpo violeta, bordas lavanda e escuras.
  - Brasas em `Points` e anéis de fumaça.
  - Está aceso e tomando a tela em `hitAt`.
- **Ritmo:** o personagem anima em dois; os efeitos e a câmera, em 24.
- **Flash:** o vídeo não tem flash próprio.

- [ ] **Passo 1: Escreva `final-judgment-assets.test.ts`** (Node, `node:fs`), com o leitor da caixa `mvhd` no próprio teste. Para os cortes de `CUTS`:
  - `cada MP4 dura o vídeo`: `|duration / timescale * 1000 − FINAL_JUDGMENT_VIDEO_MS| ≤ 1000 / 24`, com a `mvhd` de versão 0 ou 1;
  - `cada MP4 pesa até 1.200.000 bytes`;
  - `cada WebP existe e pesa até 120.000 bytes`.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web exec vitest run test/model/final-judgment-assets.test.ts`. Esperado: FALHA.
- [ ] **Passo 3:** Implemente e revise os quadros-chave com `--quadro`: os K pousados, o portal aberto, o plano de poder, o rugido, o sopro no meio e o sopro em `hitAt`.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web cinematica`. Esperado: o portão passa nos dois cortes, saem os 2 MP4 e os 2 WebP, e eles cabem no peso.
  - Se o portão reprovar, corrija a animação. Nunca afrouxe o portão.
  - Se passar do peso, aumente o `--crf` ou diminua a granulação.
- [ ] **Passo 5:** Escreva o `LEIAME.md`:
  - a procedência: original, a partir do logo LUSACAN, com a imagem do autor como inspiração e nada decalcado;
  - Chrono Trigger e Digimon só como referência de formato;
  - como renderizar: os comandos, o `ffmpeg` local e a prévia em `pnpm dev:web`, em `/art/juizo-final/index.html?corte=16x9&previa`;
  - o portão e o relatório.
- [ ] **Passo 6:** Rode o teste do Passo 2. Esperado: PASSA.
- [ ] **Passo 7:** Commit: `feat(web): a cinemática do Juízo Final renderizada (16:9 e 9:16)`.
- [ ] **Passo 8:** Revisão do advisor.
- [ ] **Passo 9: PARE.** Envie os dois MP4 ao autor (`SendUserFile`). Enquanto ele vê, siga com as Tarefas 8 e 9.

### Tarefa 8: O vídeo baixado na hora certa

**Arquivos:**
- Criar: `packages/web/src/ui/scenes/final-judgment-media.ts`. É do chunk das cenas e pega os 4 arquivos por `import.meta.glob('../../assets/juizo-final/*.{mp4,webp}', { eager: true, query: '?url', import: 'default' })`.
- Modificar:
  - `packages/web/src/ui/scenes/index.ts` (exporta `prefetchFinalJudgment`);
  - `packages/web/src/ui/anim/scenes-loader.ts`;
  - `packages/web/src/ui/table/Table.tsx`;
  - `packages/web/src/ui/screens/ReplayViewer.tsx`.
- Testes, cada um no seu arquivo, para o `vi.mock` não vazar para outros testes:
  - `packages/web/test/ui/final-judgment-media.test.tsx`;
  - `packages/web/test/ui/final-judgment-prefetch.test.tsx`.

**Interfaces (produz):**

```ts
// src/ui/scenes/final-judgment-media.ts
export interface FinalJudgmentMedia { cut: Cut; video: string | null; poster: string } // video: URL do blob, ou null
export function prefetchFinalJudgment(cut: Cut, reduced: boolean): Promise<void>; // reduced: só o quadro parado (new Image), sem vídeo
export function finalJudgmentMedia(preferred: Cut): FinalJudgmentMedia; // o blob do preferido, senão o do outro (cut = o outro), senão video null
export function canPlayH264(): boolean; // canPlayType('video/mp4; codecs="avc1.640028"') !== ''
export function forgetFinalJudgmentMedia(): void; // testes: esquece e revoga os blobs
// src/ui/anim/scenes-loader.ts
export function prefetchFinalJudgmentVideo(cut: Cut, reduced: boolean): void; // loadScenes().then(m => m.prefetchFinalJudgment(cut, reduced))
// src/ui/table/Table.tsx (interno)
function useViewportCut(): Cut; // matchMedia('(min-aspect-ratio: 1/1)'), atualiza na troca
```

**Comportamento:**
- **`prefetchFinalJudgment`:** baixa com `fetch`, depois `.blob()`, depois `URL.createObjectURL`, uma vez por corte. Os pedidos repetidos reaproveitam a promessa, e uma falha a esquece.
- **A mesa (`Table`):** com `Math.max(view.self.guard.length, view.opponent.guard.length) >= FINAL_JUDGMENT_PREFETCH_GUARD`, chama `prefetchFinalJudgmentVideo(useViewportCut(), reducedMotion)`. Chama de novo quando o corte muda.
- **O `ReplayViewer`:** com `game.outcome.result?.kind === 'WIN' && game.outcome.result.reason === 'EXODIA'`, faz o mesmo ao montar.

- [ ] **Passo 1: Escreva `final-judgment-media.test.tsx`**, com `fetch` e `URL.createObjectURL`/`revokeObjectURL` falsos:
  - `baixa uma vez por corte`;
  - `prefere o corte pedido, senão o outro, senão nada`;
  - `falha deixa tentar de novo`;
  - `com movimento reduzido não baixa o vídeo`.
- [ ] **Passo 2: Escreva `final-judgment-prefetch.test.tsx`**, com `vi.mock` de `scenes-loader.ts` só nele e `matchMedia` falso:
  - `pede o vídeo quando uma Guarda chega ao limite`: com Guardas de 1 e 1, não pede; com a do oponente em 2, pede com o corte da janela;
  - `pede o outro corte quando a orientação muda`;
  - `o replay de partida que acabou no Juízo Final pede ao montar`.
- [ ] **Passo 3:** Rode os dois. Esperado: FALHAM.
- [ ] **Passo 4:** Implemente.
- [ ] **Passo 5:** Rode `pnpm --filter @coringa/web test` e `pnpm lint`. Esperado: PASSAM.
- [ ] **Passo 6:** Rode `pnpm --filter @coringa/web smoke`. Esperado: o JavaScript inicial ≤ 205 KB.
- [ ] **Passo 7:** Commit: `feat(web): o vídeo do Juízo Final baixado quando uma Guarda chega ao limite`.
- [ ] **Passo 8:** Revisão do advisor.

### Tarefa 9: A cena `FinalJudgment`

**Arquivos:**
- Criar: `packages/web/src/ui/scenes/FinalJudgment.tsx`.
- Modificar: `packages/web/src/ui/scenes/index.ts`, com `EXODIA: FinalJudgment`.
- Teste: `packages/web/test/ui/scene-final-judgment.test.tsx`.

**Interfaces:**
- Consome:
  - `SceneProps`;
  - `SCENE_MOMENTS.EXODIA` (`FINAL_JUDGMENT`), `cutFor` e `videoTimeAt`;
  - `finalJudgmentMedia` e `canPlayH264`;
  - `Stamp`, `CinemaBars` (`SceneFrame.tsx`) e `TITLE_MS`.
- Produz: `export function FinalJudgment(props: SceneProps): ReactNode`.

**DOM:**
- **A raiz:** `data-juizo-final`, `absolute inset-0` e **transparente**: o preto é o `data-cortina-cheia` da Tarefa 4, que esmaece e entra na conta da trava.
- **O vídeo:** `<video data-video-juizo muted playsInline preload="auto" className="size-full object-cover">`.
- **O quadro parado:** `<img data-quadro-juizo alt="">`, na reserva e no movimento reduzido, visível de `videoAt` a `videoEnd`, com esmaecimento de 220 ms.
- **As tarjas:** `<CinemaBars endMs={videoEnd} reduced={reduced} />`.
- **O carimbo:** `Stamp` com `kind="EXODIA"` entre `titleAt` e `titleAt + TITLE_MS`. A classe é a do carimbo da Exódia de antes (ouro sobre tinta, filete de ouro), com `[text-shadow:4px_4px_0_#b48cff]`.

**Relógio:** a cena monta junto com a batida, porque a cortina cheia só sobe no começo (Tarefa 4).
- `start = performance.now()` na montagem.
- Em `videoAt`, `play()`. Se recusar, vai para a reserva.
- Em `playing`: se `|currentTime − videoTimeAt(performance.now() − start)| > 1/24`, ajusta o `currentTime`.
- `error` vai para a reserva.
- Em `videoEnd`, o `<video>` sai do DOM.
- O corte é `cutFor(innerWidth, innerHeight)`, decidido na montagem.

**Reserva:** vale com `video === null`, com `!canPlayH264()`, com `play()` recusado ou com `error`. O movimento reduzido mostra o mesmo, sem `<video>`.

- [ ] **Passo 1: Escreva os testes** (timers falsos, `performance.now` falso; `play`, `pause` e `canPlayType` simulados; `finalJudgmentMedia` por `vi.mock`):
  - `toca o corte da orientação`: em 390 × 844, o corte é `'9x16'` e o `src` é o blob;
  - `chama play no instante do vídeo`: nada antes de `videoAt`;
  - `alcança o relógio da cena quando o vídeo começa atrasado`: avance até `videoAt + 300`, dispare `playing` com `currentTime = 0` e espere `currentTime ≈ 0.3`;
  - `cai no quadro parado`:
    - sem o blob;
    - quando o navegador não toca H.264 (`canPlayType` dá `''`, e `play` nunca é chamado);
    - quando `play` recusa;
  - `a raiz não pinta fundo`: `[data-juizo-final]` não tem classe `bg-`;
  - `carimba JUÍZO FINAL em titleAt`;
  - `o vídeo sai em videoEnd`;
  - `com movimento reduzido, só o quadro parado`;
  - `desmontar (o pulo) para o vídeo sem timers pendentes`.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web exec vitest run test/ui/scene-final-judgment.test.tsx`. Esperado: FALHA.
- [ ] **Passo 3:** Implemente e ligue em `SCENES.EXODIA`.
- [ ] **Passo 4:** Rode `pnpm --filter @coringa/web test`. Esperado: PASSAM.
- [ ] **Passo 5:** Commit: `feat(web): a cena do Juízo Final toca a cinemática em tela cheia`.
- [ ] **Passo 6:** Revisão do advisor.

### Tarefa 10: E2E e verificação no navegador

**Arquivos:**
- Modificar: `packages/web/e2e/scenes.spec.ts`, linhas 320 a 335. Sai `[data-faixa-cena="EXODIA"] [data-tarja]`.
  - **Antes de avançar ao passo do Juízo Final:** `page.waitForResponse(/juizo-final-.*\.mp4/)` e `await response.finished()`, para o blob existir quando a cena começar. Senão o teste cai na reserva por acaso.
  - **Depois:**
    - `[data-juizo-final]` visível;
    - `[data-cortina-cheia][data-ativa]`;
    - `[data-carimbo="EXODIA"]` com "JUÍZO FINAL";
    - o caminho decidido por `canPlayType` no navegador: `[data-video-juizo]` com `paused === false` depois de `videoAt + 500`, ou `[data-quadro-juizo]` visível.
- Modificar: `packages/web/e2e/power.spec.ts`, no que cita a Exódia.

- [ ] **Passo 1:** Atualize os dois specs.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web e2e -- scenes.spec.ts power.spec.ts`. Esperado: PASSAM. Há um limite de 10 salas por minuto: repita a execução inteira, nunca com `--repeat-each`.
- [ ] **Passo 3:** Verifique no navegador, com `preview_start` e a fixture `exodia-devastacao` (como em `e2e/medir-cena.ts`), em 1280 × 720 e em 390 × 844:
  - (a) o palco e o vídeo cobrem a janela;
  - (b) a inversão sobre o vídeo tocando não deixa quadro preto (fotos em `hitAt − 50`, `hitAt + 50` e `hitAt + 650`);
  - (c) a cortina cheia passa à de baixo do placar e a vida escorre;
  - (d) o pulo com Esc no meio.
  
  Envie as fotos principais ao autor.
- [ ] **Passo 4:** Commit: `test(web): e2e do Juízo Final`.
- [ ] **Passo 5:** Revisão do advisor.

### Tarefa 11: Fechamento

- [ ] **Passo 1:** Rode `pnpm check` na raiz. Esperado: verde.
- [ ] **Passo 2:** Rode `pnpm --filter @coringa/web smoke`. Esperado: ≤ 205 KB gzip.
- [ ] **Passo 3:** Revisão do advisor sobre a branch inteira. Corrija o que ele apontar.
- [ ] **Passo 4:** Siga superpowers:finishing-a-development-branch.
  - O PR vai para a `main`, em pt-BR, com as fotos e o relatório de flash.
  - O merge só acontece com `check` e `e2e` verdes.
  - Depois do merge, apague a worktree (`CLAUDE.md`).
