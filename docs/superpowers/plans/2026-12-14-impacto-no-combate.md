# Impacto no combate — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os quatro momentos do golpe (dano em você, dano nele, sua defesa, seu ataque defendido) ficam distintos à primeira vista, sem texto.

**Architecture:**
- Um modelo puro (`model/blow.ts`) diz qual momento é a batida, do ponto de vista de `view.me`.
- Outro modelo puro (`model/blow-motion.ts`) guarda os instantes e diz se cada peça cabe na batida.
- O `useBeatPlayer` pede à `FlashLock` a licença da luz do golpe, olhando as trocas de faixa já previstas.
- O `Stage` expõe tudo em `anim.blow`, e cada peça (as luzes da tela, as marcas no campo, a fileira, o número, a barra) lê de lá.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library (jsdom), Web Animations API, Tailwind/CSS do pacote web.

**Spec:** `docs/superpowers/specs/2026-12-14-impacto-no-combate-design.md`

**Base:** a branch `feat/impacto-combate` saiu da `main` sem o PR 1 (`feat/ritmo-leitura`, #63). Antes da Task 1, com o #63 mesclado:
`git fetch origin && git rebase origin/main`. Sem o #63 na `main`, **não comece**: o plano usa `PACE_MS`, `Run.reveals` e o `graveHold`, que
só existem lá.

## Global Constraints

- **Só web:** `packages/web`. Nada em `engine`, `protocol`, `sim` ou `server`; `RULES_VERSION` não muda.
- **Sem regra de jogo na interface:** o modelo lê o evento e a `view`; nada recalcula dano.
- **Instantes em `model/*.ts`, nunca no CSS.** O CSS guarda só a forma (os keyframes); a duração e o atraso vão por estilo ou WAAPI.
- **Animação só com `translate`/`scale`/`opacity`:** sem `filter` nem sombra com desfoque animada.
- **Fotossensibilidade inviolável:**
  - no máximo 3 trocas claro ↔ escuro em 1 s, somando tudo;
  - com movimento reduzido, nenhuma luz;
  - os testes existentes não se afrouxam.
- **A faixa tem prioridade:** uma luz que não cabe com as trocas de faixa previstas não toca e não espera.
- **Texto à vista na mesa** só para erro ou algo automático. As peças novas são `aria-hidden`, e o histórico já registra o golpe.
- **JS inicial ≤ 205 KB gzip** (o smoke mede).
- **Arte só original:** o escudo-fantasma é um SVG desenhado aqui.
- **Identificadores em inglês; comentários e textos em pt-BR.**
- **Commits** terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca `--no-verify`.

## Review Focus

1. **O golpe zerado de um Roubo** (`StealDamage` com `damage === 0` e `blocked: true`) nunca vira `guarded` nem `blocked`: só o
   `DamageDealt` conta (spec §0).
2. **Dois golpes seguidos na mesma linha do tempo** (o Ataque e o Roubo, ou dois `DamageDealt`) pedem luz cada um. O segundo é recusado se
   não couber, e o tremor de reserva do segundo dano em você acontece.
3. **Um `state` novo no meio da batida do golpe** (o bot responde): as peças somem como os voos, a licença concedida não vaza para a batida da
   linha nova, e a faixa não fica presa.
4. **O replay** com a perspectiva do outro jogador: os momentos se invertem (`hurt` ↔ `hit`, `guarded` ↔ `blocked`).
5. **A cena com golpe** (Ataque Absoluto, gatilho do Reflect, golpe final): nenhuma peça nova, e o tremor da mesa inteira como hoje.

Cada item tem o seu teste na task que o possui (marcados com **[RF n]**).

---

### Task 1: O momento do golpe no modelo

**Files:**
- Create: `packages/web/src/model/blow.ts`
- Modify: `packages/web/src/model/effects.ts` (campo `blow` em `BeatEffects`, `NO_EFFECTS`, `effectsOf`)
- Test: `packages/web/test/model/blow.test.ts`, `packages/web/test/model/effects.test.ts`

**Interfaces:**
- Produces:
  - `export type BlowKind = 'hurt' | 'hit' | 'guarded' | 'blocked'`
  - `export interface Blow { kind: BlowKind; attacker: PlayerId; defender: PlayerId; force: ImpactForce | null; sword: boolean }`:
    - `defender` é quem apanhou ou quem defendeu;
    - `force` é `null` só em `guarded`/`blocked`;
    - `sword` é `true` só no `DamageDealt`.
  - `export function blowOf(event: GameEvent, me: PlayerId): Blow | null`
  - `BeatEffects.blow: Blow | null`. É `null` em `NO_EFFECTS`, em batida de cena (`beat.scene !== null`) e na cura.

- [ ] **Step 1: Escrever os testes do `blowOf`**

  Em `test/model/blow.test.ts`, com `me = 'p1'`:
  - `DamageDealt` p2→p1, dano 50 → `{ kind: 'hurt', attacker: 'p2', defender: 'p1', force: 'medio', sword: true }`;
  - `DamageDealt` p1→p2, dano 120 → `kind: 'hit'`, `force: 'forte'`, `sword: true`;
  - `DamageDealt` p2→p1, dano 0 → `{ kind: 'guarded', force: null, sword: true }`;
  - `DamageDealt` p1→p2, dano 0 → `kind: 'blocked'`;
  - `StealDamage { player: 'p2', victim: 'p1', damage: 30 }` → `{ kind: 'hurt', attacker: 'p2', defender: 'p1', force: 'leve', sword: false }`;
  - **[RF 1]** `StealDamage` com `damage: 0, blocked: true` → `null`;
  - `ReflectTriggered`, `Healed`, `AttackDeclared` → `null`;
  - **[RF 4]** o mesmo `DamageDealt` p2→p1 com `me = 'p2'` → `hit`; zerado com `me = 'p2'` → `blocked`.

- [ ] **Step 2: Rodar e ver falhar**

  Run: `pnpm --filter @coringa/web exec vitest run test/model/blow.test.ts`
  Expected: FAIL, módulo `../../src/model/blow.ts` não existe.

- [ ] **Step 3: Implementar `blowOf` em `model/blow.ts`**

  Usa `impactForce` de `model/impact.ts`.

- [ ] **Step 4: Escrever os testes do `effectsOf`**

  Em `test/model/effects.test.ts`:
  - a batida comum de `DamageDealt` traz `blow` igual ao `blowOf(event, view.me)`;
  - **[RF 5]** a batida de cena `ABSOLUTE_ATTACK` com `hit` e `landed = true` traz `blow: null` (o `impact` forte segue como hoje);
  - a batida de cura traz `blow: null`.

- [ ] **Step 5: Rodar e ver falhar; implementar `blow` em `effects.ts`; rodar e ver passar**

  - Em `effectsOf`: `blow: beat.scene === null ? blowOf(beat.event, view.me) : null`.
  - `healEffects` devolve `blow: null`.

  Run: `pnpm --filter @coringa/web exec vitest run test/model/blow.test.ts test/model/effects.test.ts`
  Expected: PASS.

- [ ] **Step 6: Commit**

  `feat(web): o modelo diz qual dos quatro momentos é o golpe`

### Task 2: Os tempos do golpe

**Files:**
- Create: `packages/web/src/model/blow-motion.ts`
- Test: `packages/web/test/model/blow-motion.test.ts`

**Interfaces:**
- Produces:
  - `export type BlowPiece = 'vignette' | 'edge' | 'tear' | 'flash' | 'shake' | 'ghost' | 'glow' | 'ricochet' | 'zero'`
  - `export const BLOW_MS: Record<Exclude<BlowPiece, 'shake'>, { startMs: number; durationMs: number }>`:

    | Peça | `startMs` | `durationMs` |
    |---|---|---|
    | vignette | 0 | 620 |
    | edge | 0 | 170 |
    | tear | 90 | 420 |
    | flash | 70 | 110 |
    | ghost | 100 | 1000 |
    | glow | 0 | 760 |
    | ricochet | 0 | 620 |
    | zero | 200 | 900 |

  - `export const SHAKE_START_MS = 140`
  - `export const VIGNETTE_PEAK: Record<ImpactForce, number> = { leve: 0.45, medio: 0.75, forte: 1 }`
  - `export const FLASH_PEAK = 0.38`, `export const GHOST_PEAK = 0.55`, `export const GLOW_PEAK = 0.7`
  - `export type BlowLight = 'vignette' | 'flash' | 'glow'`
  - `export function lightOf(blow: Blow): BlowLight | null`:
    - `hurt` → `'vignette'`;
    - `hit` com `sword` → `'flash'`;
    - `guarded` → `'glow'`;
    - o resto → `null`.
  - `export function lightFits(light: BlowLight, beatMs: number): boolean`: o fim da luz (`startMs + durationMs`) cabe em `beatMs`.
  - `export function fitPiece(piece: Exclude<BlowPiece, BlowLight | 'shake'>, beatMs: number): { startMs: number; durationMs: number }`:
    - cabe → os valores da tabela;
    - não cabe → início e duração escalados pela mesma razão `beatMs / (startMs + durationMs)`.

- [ ] **Step 1: Escrever os testes**
  - `lightOf` para os quatro momentos e para `hit` sem `sword` (Roubo) → `null`;
  - `lightFits('vignette', 1100)` é `true`; `lightFits('vignette', 600)` é `false` (o Roubo: spec §5);
  - `fitPiece('ghost', 1100)` → `{ startMs: 100, durationMs: 1000 }`;
  - `fitPiece('ghost', 550)` → `{ startMs: 50, durationMs: 500 }`.

- [ ] **Step 2: Rodar e ver falhar; implementar; rodar e ver passar**

  Run: `pnpm --filter @coringa/web exec vitest run test/model/blow-motion.test.ts`
  Expected: primeiro FAIL (módulo ausente), depois PASS.

- [ ] **Step 3: Commit**

  `feat(web): os instantes e o encaixe das peças do golpe`

### Task 3: A licença da luz curta e as trocas de faixa previstas

**Files:**
- Modify: `packages/web/src/model/flash.ts`
- Modify: `packages/web/src/model/effects.ts` (exportar `hasBanner`, hoje interno)
- Test: `packages/web/test/model/flash.test.ts`

**Interfaces:**
- Produces:
  - `FlashLock.flash(atMs: number, holdMs: number, reserved: readonly number[]): boolean`:
    - concede se o par `[atMs, atMs + holdMs]` cabe em `withinFlashLimit` contando as trocas gravadas **e** as `reserved`;
    - concedida, grava só o par; recusada, não grava nada;
    - não mexe no resfriamento nem no fim da inversão (`#endAt`).
  - `export function plannedBannerSwitches(beats: readonly Beat[], fromIndex: number, runStartMs: number, now: { up: boolean; lingerEndMs: number | null }, readMs: (beat: Beat) => number): number[]`:
    - simula, batida a batida depois de `fromIndex`, o que a faixa vai querer:
      - a batida com faixa (`hasBanner`) quer a faixa no ar e reinicia `lingerEndMs` para `início + readMs(beat)`;
      - a batida de cena com cortina quer a faixa fora e zera o `lingerEndMs`;
      - nas outras, a faixa fica no ar até o `lingerEndMs`;
      - depois da última batida, ela fica até o `lingerEndMs`;
    - devolve os instantes (no relógio da trava: `runStartMs + startMs`) em que a vontade muda.
    - O nome e a casa (`flash.ts` ou um `model/banner-plan.ts`) ficam com o construtor.

- [ ] **Step 1: Escrever os testes do `flash`**
  - trava vazia: `flash(0, 620, [])` é `true` e grava `[0, 620]`;
  - com trocas gravadas em 0 e 100, `flash(150, 110, [])` é `false` (seriam 4 em 1 s) e `recentSwitches()` fica `[0, 100]`;
  - `flash(0, 620, [900])` com uma troca gravada em −50 é `false`: −50, 0, 620 e 900 seriam 4 numa janela;
  - uma inversão concedida por `request` segue com o resfriamento dela: `flash` não muda o que `request` devolve depois.

- [ ] **Step 2: Escrever os testes do `plannedBannerSwitches`**

  Use batidas sintéticas como as de `timeline.test.ts`:
  - `[dano 0–1100, faixa TurnStarted 1100–2000]`, a partir do índice 0, com a faixa fora → `[1100]`;
  - a mesma, com a faixa no ar e `lingerEndMs` já passado → `[runStart, 1100]`;
  - faixa → cena com cortina → nada: a faixa desce no começo da cena;
  - **o caminho mais frequente:** a faixa "X pode reagir" segue no ar (`lingerEndMs` no futuro) durante o golpe e é trocada pela "Sua vez" sem
    descer. Só o texto muda, então não há troca em 1100 (a lista não tem 1100, nem a descida no começo).

- [ ] **Step 3: Rodar e ver falhar; implementar; rodar e ver passar**

  Run: `pnpm --filter @coringa/web exec vitest run test/model/flash.test.ts`
  Expected: primeiro FAIL, depois PASS. Os testes antigos do arquivo seguem verdes, sem mudança.

- [ ] **Step 4: Commit**

  `feat(web): a trava concede a luz curta do golpe sem atrasar a faixa`

### Task 4: O palco decide a luz, o tremor e expõe `anim.blow`

**Files:**
- Modify: `packages/web/src/ui/anim/useBeatPlayer.ts`
- Modify: `packages/web/src/ui/anim/context.ts`
- Modify: `packages/web/src/ui/anim/Stage.tsx`
- Test: `packages/web/test/ui/animation.test.tsx` (os testes do tremor, ~linhas 1133–1230 e 1346–1415)

**Interfaces:**
- Consumes:
  - `blowOf` e `BeatEffects.blow` (Task 1);
  - `lightOf`, `lightFits` e `BLOW_MS` (Task 2);
  - `FlashLock.flash` e `plannedBannerSwitches` (Task 3).
- Produces:
  - `BeatPlayer.blowLight: { run: Run; index: number; light: BlowLight } | null`: a luz concedida para a batida `index` da linha `run`.
  - `Anim.blow: BlowView | null`, com
    `interface BlowView { kind: BlowKind; attacker: PlayerId; defender: PlayerId; force: ImpactForce | null; sword: boolean; layers: boolean; light: BlowLight | null; shake: PlayerId | null }`:
    - `layers` é `true` só ao vivo (nem `catchUp` nem `resync`), sem movimento reduzido e sem pulo;
    - `light` é a luz concedida desta batida, senão `null`;
    - `shake` é o campo que treme:
      - no `hit`: o `defender`;
      - no `hurt`: o `defender`, só quando `light === null`;
      - em `guarded`/`blocked`: `null`;
      - com movimento reduzido: `null`.
    - `anim.blow` existe com movimento reduzido também (o "0" riscado precisa dele), com `layers: false`, `light: null` e `shake: null`.
  - `IDLE_ANIM.blow = null`.

- [ ] **Step 1: Reescrever os testes do tremor e acrescentar os da luz**

  Use o `recordShakes`, trocando o seletor por `[data-placar], [data-campos], [data-campo]`.
  - **Golpe comum no oponente** (`MINE`, p1→p2, dano 50):
    - só `[data-campo="p2"]` treme, com o `translate` e a duração de hoje;
    - o placar e `[data-campos]` não tremem;
    - o palco não ganha `data-tremor`.
  - **Golpe comum em você, com a vinheta concedida,** sendo o `DamageDealt` a **primeira** batida do `state` (o golpe do bot depois da
    janela de reação): nada treme, e `[data-luz="vinheta"]` existe.
  - **O mesmo golpe com um momento do oponente logo depois** (véu na batida seguinte): sem luz, o seu campo treme, e o véu sobe no instante de
    hoje.
  - **Um efeito que roda duas vezes na mesma batida** (o `StrictMode` do teste, ou um novo desenho): a trava grava o par uma vez só.
  - **Golpe comum em você, com a luz recusada:**
    - prepare a recusa com uma faixa e uma cena antes, na mesma linha do tempo, que enchem a janela;
    - `[data-campo="p1"]` treme e não há `[data-luz]`.
  - **Roubo com dano em você:** sem `[data-luz]`, já que não cabe; `[data-campo="p1"]` treme.
  - **[RF 2]** Ataque e Roubo seguidos em você: a primeira batida tem vinheta e nenhum tremor; a segunda treme o seu campo.
  - **[RF 5]** A cena do golpe final segue tremendo o placar e os campos com o forte, e o palco mantém `data-tremor="forte"` (o teste da
    linha ~1346 fica como está).
  - **[RF 3]** `state` novo no meio da batida do golpe: a licença da batida velha não aparece na linha nova (`anim.blow?.light` é `null` na
    primeira batida dela, salvo um golpe novo que ganhe licença própria).
  - **Movimento reduzido:** nada treme, nenhuma luz, e `anim.blow.kind` existe.
  - **`catchUp`:** sem luz; o dano em você treme o seu campo.

  Os testes de hoje que provavam "a mesa treme" passam a provar "o campo certo treme". Nenhum some sem o substituto.

- [ ] **Step 2: Rodar e ver falhar**

  Run: `pnpm --filter @coringa/web exec vitest run test/ui/animation.test.tsx`
  Expected: FAIL nos testes novos e nos reescritos.

- [ ] **Step 3: Implementar**
  - **`useBeatPlayer`:**
    - **Onde pedir.** O pedido sai de um `useEffect` com dependências `(run, current.index)`, declarado **depois** do efeito da faixa. Assim, a
      descida ou a subida da faixa nesta batida já entrou na conta.
      - **Não** use o timer do `run.beats.forEach`: ele só agenda batidas com `startMs > 0`.
      - A primeira batida com duração entra pelo `makeMachine`, e o golpe do bot depois da janela de reação costuma ser justamente a primeira
        batida do `state` dele.
    - **Pedido idempotente.** Guarde num ref a dupla `(run, index)` já pedida: um efeito que roda duas vezes não pede o par de novo.
    - **Quando pedir.** Se a linha é ao vivo e sem movimento reduzido, a batida tem `blow`, `lightOf(blow)` cabe (`lightFits`) e nenhuma
      batida com cortina começa cedo demais (abaixo), pede
      `lock.flash(clock() + BLOW_MS[light].startMs, BLOW_MS[light].durationMs, plannedBannerSwitches(...))`. O instante é o real da peça: a
      piscada acende em 70 ms.
    - Use como `now` do `plannedBannerSwitches` o `bannerUp.current` e o fim da leitura da `lingering`.
    - **Guarda das cenas.** A luz não toca se uma batida com cortina (o `curtained` de hoje: cena fora de `FIELD_SCENES`, ou momento com véu)
      começar antes de `fim da luz + FLASH_WINDOW_MS`. Assim, a luz nunca derruba a cortina nem atrasa a inversão de uma cena seguida.
    - Grave o resultado em `blowLight`.
  - **`Stage`:**
    - monta `anim.blow` a partir de `anim.fx.blow`, `player.blowLight` (só se `run` e `index` batem), `reducedMotion`, `run.catchUp`, o
      `resync` e o `cut`/`jump`;
    - troca o tremor: batida de cena com golpe → `[data-placar], [data-campos]` como hoje (e `data-tremor` no palco);
      `anim.blow.shake` → só `[data-campo="<id>"]`, com `SHAKE_MS` do peso, começando em `SHAKE_START_MS`.
    - O `data-tremor` do palco fica só na cena.

- [ ] **Step 4: Rodar e ver passar**

  Run: `pnpm --filter @coringa/web exec vitest run test/ui/animation.test.tsx test/model`
  Expected: PASS.

- [ ] **Step 5: Commit**

  `feat(web): o tremor vai ao campo de quem apanhou e a luz do golpe pede licença`

### Task 5: As luzes da tela (a vinheta vermelha e o brilho azul)

**Files:**
- Create: `packages/web/src/ui/anim/BlowLights.tsx`
- Modify: `packages/web/src/ui/anim/Stage.tsx` (montar `<BlowLights />` no palco). A spec (§1) quer as luzes **abaixo da faixa e das
  cenas**. A faixa é desenhada pelo placar, dentro dos `children` do `FxLayer`, então a camada fica por cima dos campos e por baixo do
  placar e da faixa. O empilhamento exato é com o construtor, que confere a faixa legível por cima da vinheta no navegador.
- Modify: `packages/web/src/styles.css` (forma das camadas: degradês; nenhum tempo)
- Test: `packages/web/test/ui/blow.test.tsx` (novo)

**Interfaces:**
- Consumes: `Anim.blow` (Task 4), `BLOW_MS`, `VIGNETTE_PEAK`, `GLOW_PEAK` (Task 2).
- Produces: `[data-luz="vinheta"]` e `[data-luz="brilho"]`, com `aria-hidden`, `pointer-events: none` e `position: absolute; inset: 0`
  sobre a mesa.

- [ ] **Step 1: Escrever os testes**

  Monte com o `anim-harness` ou o padrão do `animation.test.tsx`, gravando as chamadas de `animate`:
  - com `blow.light === 'vignette'`:
    - uma `[data-luz="vinheta"]`;
    - o `animate` dela só mexe em `opacity`, com pico `VIGNETTE_PEAK[force]` e `duration: 620`;
  - com `blow.light === 'glow'`: uma `[data-luz="brilho"]`, com `duration: 760`;
  - com `light === null`: nenhuma `[data-luz]`;
  - no pulo: a luz some na hora.

- [ ] **Step 2: Rodar e ver falhar; implementar; rodar e ver passar**

  Run: `pnpm --filter @coringa/web exec vitest run test/ui/blow.test.tsx`

  - A camada anima pelo WAAPI, como o `InkSplat`, só com `opacity`.
  - A forma vem do CSS:
    - **vinheta:** degradê radial, transparente no centro e `--color-vermelho` nas bordas;
    - **brilho:** um anel azul espectral, `#7fd6ff`, nas bordas.

- [ ] **Step 3: Commit**

  `feat(web): a vinheta do dano em você e o brilho da sua defesa`

### Task 6: As marcas no campo (o corte, o rasgo, a piscada e o escudo-fantasma)

**Files:**
- Create: `packages/web/src/ui/anim/BlowMarks.tsx`
- Modify: `packages/web/src/ui/table/PlayerField.tsx` (montar `<BlowMarks player={player.id} />` dentro da `section` do campo, que já é
  `relative isolate`)
- Modify: `packages/web/src/styles.css` (forma do fio, do rasgo e da piscada; o SVG do escudo fica no componente)
- Test: `packages/web/test/ui/blow.test.tsx`

**Interfaces:**
- Consumes: `Anim.blow`, `BLOW_MS`, `fitPiece`, `FLASH_PEAK`, `GHOST_PEAK`.
- Produces, num invólucro `absolute inset-0 overflow-hidden pointer-events-none aria-hidden` (o recorte ao campo):
  - `[data-corte]` (fio) e `[data-rasgo]`: só no campo do `defender` quando `kind === 'hit' && sword && layers`, girados a −21°;
  - `[data-piscada]`: no mesmo campo, só quando `light === 'flash'`;
  - `[data-fantasma]`: no campo do `defender` quando `kind` é `guarded` ou `blocked` e `layers`;
  - nada mais.

- [ ] **Step 1: Escrever os testes**
  - `hit` com espada e a piscada concedida: o campo do oponente tem `[data-corte]`, `[data-rasgo]` e `[data-piscada]`; o seu, nada;
  - `hit` com espada e a piscada recusada: `[data-corte]` e `[data-rasgo]`, sem `[data-piscada]`;
  - Roubo `hit` (`sword: false`): nenhuma marca;
  - `guarded`: `[data-fantasma]` só no seu campo; `blocked`: só no dele;
  - `layers: false` (movimento reduzido ou `catchUp`): nenhuma marca;
  - os `animate` usam `fitPiece(piece, beatMs)`: numa batida de 550 ms, o fantasma dura 500;
  - **[RF 3]** um `state` novo no meio tira as marcas.

- [ ] **Step 2: Rodar e ver falhar; implementar; rodar e ver passar**

  Run: `pnpm --filter @coringa/web exec vitest run test/ui/blow.test.tsx`

  - **Fio:** lâmina clara, fina nas pontas, com `scaleX` de 0 a 1.
  - **Rasgo:** fenda escura em lente (`clip-path` estático, só na forma) com borda acesa, `scaleY` abre e fecha.
  - **Piscada:** papel com `opacity` até `FLASH_PEAK`.
  - **Fantasma:** SVG original de escudo, com miolo de fumaça escura (degradê radial) e contorno `#7fd6ff`. Centrado no campo, com `opacity`
    até `GHOST_PEAK` e `translate` de 6 px a −8 px. Ele não pulsa.

  Referência visual: `impacto-combate-v3.html` (local, no worktree do PR 1).

- [ ] **Step 3: Commit**

  `feat(web): o corte no campo dele e o escudo-fantasma da defesa`

### Task 7: O ricochete, o "0" riscado e o rastro claro

**Files:**
- Modify: `packages/web/src/ui/table/Row.tsx` (`data-golpe="ricocheteia"` e a duração por estilo)
- Modify: `packages/web/src/ui/anim/Effects.tsx` (`DamageNumber` com `blocked`)
- Modify: `packages/web/src/ui/table/FightHud.tsx` (o "0" no retrato de quem defendeu; o rastro do oponente)
- Modify: `packages/web/src/styles.css` (`@keyframes fileira-ricocheteia`; o `[data-rastro]` claro)
- Test: `packages/web/test/ui/animation.test.tsx`

**Interfaces:**
- Consumes: `Anim.blow`, `BLOW_MS.ricochet`, `BLOW_MS.zero`, `fitPiece`.
- Produces:
  - **A fileira de Ataque** do `attacker`, na batida de `guarded`/`blocked` com `layers`, troca `data-golpe="investe"` por
    `data-golpe="ricocheteia"`:
    - a `animation-duration` vem do `fitPiece('ricochet', beatMs)`;
    - a Defesa segue `apara`;
    - com movimento reduzido, segue `realce`.
  - **`DamageNumber`:**
    - ganha a prop `blocked?: true`, que desenha `0` riscado (`<s>`) em azul espectral com contorno de tinta, `data-defendido`;
    - aparece no retrato do `defender` em `guarded`/`blocked`, também com movimento reduzido (aí só esmaece).
  - **O rastro claro:** `HpBar` recebe `self`; no oponente, o `[data-rastro]` ganha `data-rastro-claro` e o CSS o pinta de papel. O tempo é o
    de hoje.

- [ ] **Step 1: Escrever os testes**
  - **Golpe zerado em você:**
    - a fileira de Ataque do oponente tem `data-golpe="ricocheteia"`, e a sua Defesa tem `apara`;
    - o seu retrato tem `[data-defendido]` com o texto `0`.
  - **Golpe zerado seu:** o mesmo, espelhado.
  - **Golpe com dano:** `investe`, como hoje; nenhum `[data-defendido]`.
  - **Movimento reduzido com golpe zerado:** `realce` e `[data-defendido]` presente.
  - **Declaração do ataque:** `investe`, como hoje.
  - **O rastro:** o `[data-rastro]` do oponente tem `data-rastro-claro`, e o seu não tem. O teste de hoje do rastro em "Vida de André"
    (~linha 1238) segue verde.
  - O teste de hoje "golpe de 0: nada de número, tremor ou respingo" (~linha 1387) muda: agora há o `0` riscado. Sem número de dano, sem
    tremor e sem respingo; a vida não mexe.

- [ ] **Step 2: Rodar e ver falhar; implementar; rodar e ver passar**

  Run: `pnpm --filter @coringa/web exec vitest run test/ui/animation.test.tsx`

- [ ] **Step 3: Commit**

  `feat(web): o ataque que ricocheteia, o zero riscado e o rastro claro na barra dele`

### Task 8: Fotossensibilidade, navegador e o portão

**Files:**
- Test: `packages/web/test/ui/animation.test.tsx` (ou o arquivo dos testes de flash do palco, se houver um mais próprio)

- [ ] **Step 1: O teste de sequência**

  Três linhas do tempo ao vivo:
  - faixa `ReactionWindowOpened` → `DamageDealt` em você → `RowCardKept` → faixa `TurnStarted`;
  - a faixa "pode reagir" ainda no ar quando chega o `state` com `DamageDealt` em você → faixa `TurnStarted`, trocada sem descer;
  - `DamageDealt` seu com espada → faixa.
  - Grave as trocas de `lock.recentSwitches()` (pela instância exposta para teste, ou contando as subidas e descidas de `[data-luz]`,
    `[data-piscada]` e da faixa com o relógio falso).
  - Afirme que nenhuma janela de 1 s passa de 3 trocas.
  - Afirme que a faixa `TurnStarted` sobe no início da batida dela, sem atraso.

- [ ] **Step 2: Rodar a suíte da web e o portão**

  Run: `pnpm check`
  Expected: verde. Os testes de fotossensibilidade de hoje passam sem mudança.

- [ ] **Step 3: No navegador**

  Use `pnpm dev:web` e o treino (`/treino?semente=<texto>&nivel=medio`):
  - **Ver cada momento** em 360 px, tablet e PC: o bot acerta você, você acerta o bot, você defende tudo e o bot defende tudo.
  - **Contar no golpe do bot antes de "Sua vez":** quantas vezes a vinheta acende e quantas o seu campo treme no lugar dela. Anote no
    ledger. Se a vinheta quase nunca acender, leve ao autor; nunca afrouxe a trava.
  - **Movimento reduzido ligado:** só número, vida e realce.
  - **fps do golpe:** medir com `e2e/medir-cena.ts` no celular emulado (CPU 4×). Compare com a `main` e anote.

- [ ] **Step 4: e2e**

  Run: `pnpm e2e`
  Expected: verde. Se algum spec ler `data-tremor` no palco num golpe comum, ajuste-o para `[data-campo]`, dizendo o porquê no commit.

- [ ] **Step 5: Commit**

  `test(web): o golpe e a faixa nunca passam de 3 trocas de luz por segundo`
