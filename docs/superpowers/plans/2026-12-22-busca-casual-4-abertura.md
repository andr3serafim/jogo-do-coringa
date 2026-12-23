# Busca casual, etapa 4 (abertura com os decks) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement
> this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a primeira partida de cada sala online abre com uma cena de 4,45 s em que os decks e os Coringas dos dois se enfrentam, sem gastar o
relógio de ninguém.

**Architecture:**
- O servidor decide: na partida 1, soma `OPENING_MS` à folga de cena do Equipar e marca o `state` ao vivo com `opening: true`. Quem reconecta
  recebe outro `state`, sem a marca, e por isso vai direto à mesa.
- A `Session` expõe `opening`; o `RoomGate` desenha a cena **no lugar** da mesa enquanto ele vale. A mesa monta depois, como hoje, com o último
  `state`.
- Os tempos moram em `model/opening.ts` e chegam ao CSS por variáveis; a cena vem num pedaço à parte, no molde da intro do Início.

**Tech Stack:** TypeScript, React 19, CSS com `transform`/`opacity`, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-busca-casual-design.md` (§2.4 e §7)

**Referência visual aprovada:** `docs/superpowers/specs/2026-12-22-busca-casual-direcoes/fonte.html`: a função `abertura()`, o CSS de `.abertura`, e
as tabelas `LEQUE`, `DECKS` e `RACAS`. Tempos, distâncias e curvas saem dali.

**Depende de:** etapa 3 na `main` (usa o `NameStamp`). Não trava o lançamento da busca.

## Global Constraints

- Mensagens, comentários e textos em pt-BR; identificadores em inglês. Imports relativos com extensão.
- **Não confundir com a intro do Início** (`model/intro.ts`, `ui/intro/`, pista `abertura-titulo`), que o código também chama de abertura. Aqui os
  nomes são `opening` no código e `peleja` no CSS e no som.
- Duração: **4450 ms**; com movimento reduzido, quadro parado de **2600 ms**. A folga do servidor é sempre 4450.
- Vale na partida 1 de toda sala online, da busca e por link. Nunca na revanche, no treino, no tutorial nem no replay.
- Campo novo **opcional** no `state`. `PROTOCOL_VERSION`, `STATE_SCHEMA` e `RULES_VERSION` não mudam.
- Nenhuma inversão nem clarão. Animação só com `transform`, `translate`, `scale`, `rotate` e `opacity`; nada de `filter` animado.
- JavaScript inicial ≤ **205 KB** gzip: a cena e o CSS dela ficam fora.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Branch `feat/abertura-decks`, em worktree próprio a partir da `main`.

## Ajustes na execução

- **O CSS do carimbo** do apelido saiu do `search.css` para o `ui/versus/name-stamp.css`, importado pelo `NameStamp`: sem isso, na sala por link,
  que não passa pela busca, ele ficaria sem estilo.
- **O texto visível** é o do protótipo, sem a palavra "Deck": "Celestial · Coringa Egípcio". Ela fica só na frase do leitor de tela.
- **A faixa** diz "Fight!", com a letra maior, no lugar de "Começa a peleja!" (pedido do autor, 2026-12-22).
- **O 10 trocou de lugar no leque** (à esquerda do Coringa): à direita, com o "1" coberto, lia-se "0".
- **O layout lateral** vale para toda tela deitada, o celular inclusive (no protótipo, só a partir de 900 px): em pé, o leque não cabe na altura.
- **Tocar ou não** é decidido no ouvinte da sessão, antes do primeiro desenho do `state`; num efeito, a mesa piscaria antes da cena.
- **O pedaço da cena** é pedido ao abrir a sala, antes do apelido: pedido só no lobby, quem largava em 1 s ficava sem ela.
- **Flashes**, medidos quadro a quadro (30 por segundo) pelo portão do Juízo Final, a 390×844 e 1440×900, com Celestial × Humano e Cordel ×
  Bestiário: uma troca só (o escuro que vira pano, em ~270 ms), nenhum salto.

## Review Focus

1. **Um pula e confirma o Equipar enquanto o outro ainda assiste:** a cena do outro segue, e a mesa dele abre no estado mais novo (Task 2).
2. **A conexão cai no meio:** a cena some e a volta é direto na mesa, sem recomeçar (Task 2).
3. **O oponente desiste durante a cena:** ela acaba na hora e o fim da partida aparece (Task 2).
4. **A arte chega no meio da cena:** as cartas não aparecem do nada; o lado que não estava pronto fica só com o nome (Task 3).
5. **A aba está em segundo plano na largada:** o relógio não espera por quem não vê; ao voltar, a pessoa já está na mesa (Task 2).

## Arquivos

| Arquivo (em `packages/`) | Papel |
|---|---|
| `protocol/src/{scenes,messages}.ts` | `OPENING_MS` e `StateMessage.opening` |
| `server/src/core/{game,timing,views}.ts` | A folga e a marca na partida 1 |
| `web/src/model/opening.ts` (novo) | Tempos, pistas de som e cartas do leque |
| `web/src/model/session.ts` | `snapshot.opening` e `endOpening()` |
| `web/src/ui/opening/{Opening.tsx,opening.css,opening-loader.ts}` (novos) | A cena e o carregador |
| `web/src/ui/screens/{RoomGate,Search}.tsx` | Onde a cena entra e a pré-carga |
| `web/src/model/sound.ts`, `web/src/sound/synth.ts` | Pistas `peleja-pano` e `peleja-choque` |

---

### Task 1: O relógio espera a abertura

**Files:**
- Modify: `packages/protocol/src/scenes.ts`, `packages/protocol/src/messages.ts`, `packages/server/src/core/game.ts`,
  `packages/server/src/core/timing.ts`, `packages/server/src/core/views.ts`
- Test: `packages/server/test/core/opening.test.ts`; ajustar `lobby.test.ts`, `presence.test.ts` e `timers.test.ts`

**Interfaces — Produces:**

```ts
// scenes.ts
export const OPENING_MS = 4_450;
// messages.ts
StateMessage.opening?: true        // só no `state` ao vivo que começa a partida 1
// timing.ts: `extraMs` soma à folga dos eventos
export function schedulePhase(record: RoomRecord, prev: PhaseSnapshot, events: GameEvent[], now: number, extraMs = 0): void
```

- [ ] **Step 1: Testes que falham**, em `opening.test.ts`:
  - `a partida 1 espera a cena`: o primeiro `state` dos dois tem `opening: true`, `deadline.at === now + OPENING_MS + TIMERS.equipMs` e
    `deadline.runsFrom === now + OPENING_MS`;
  - `corte da iniciativa`: com `InitiativeCapPenalty` nos eventos da criação, as folgas somam;
  - `quem volta no meio`: `hello` 2 s depois, com e sem `lastSeq` → `state` sem `opening`, com o `runsFrom` que restar;
  - `a revanche não tem`: na partida 2, sem `opening` e com `deadline.at === now + TIMERS.equipMs`;
  - `quem pulou joga`: um `EQUIP` enviado 1 s depois da largada é aceito, e o `state` seguinte não tem `opening`;
  - `ninguém confirma`: o `TIMEOUT` só vem depois de `OPENING_MS + TIMERS.equipMs + TIMERS.graceMs`;
  - `sala da busca`: igual à por link.
- [ ] **Step 2:** `pnpm --filter @coringa/server exec vitest run test/core/opening.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Em `startGame`, `record.gameNo === 1` (já somado) passa `OPENING_MS` ao `schedulePhase` e marca as duas mensagens do passo.
  O `state` do passo e o da volta já saem de lugares diferentes (`makeStep` e `hello`): só o primeiro leva a marca.
- [ ] **Step 4:** rodar o teste novo e os três ajustados → PASS. Nos ajustados, some `OPENING_MS` **só** onde o prazo é o do Equipar da partida 1; qualquer
  outra diferença é defeito.
- [ ] **Step 5:** `git grep -n "equipMs\|40_000" packages/server/test packages/server/scripts packages/web/e2e` e conferir quem mais conta com a largada
  imediata. **Step 6: Commit** `feat(server): o relógio da primeira partida espera a abertura`.

---

### Task 2: A sessão e a sala

**Files:**
- Create: `packages/web/src/model/opening.ts`, `packages/web/src/ui/opening/opening-loader.ts`
- Modify: `packages/web/src/model/session.ts`, `packages/web/src/model/storage.ts`, `packages/web/src/ui/screens/RoomGate.tsx`,
  `packages/web/src/ui/screens/Search.tsx`, `packages/web/test/setup-ui.ts`
- Test: `packages/web/test/model/opening.test.ts`, `packages/web/test/model/session.test.ts`, `packages/web/test/ui/room-gate.test.tsx`

**Interfaces — Produces:**

```ts
// session.ts
SessionSnapshot.opening: boolean
Session.endOpening(): void
// opening.ts
export const OPENING = {
  clothMs: 420, railAt: 340, railMs: 260,
  cardsAt: 460, cardStepMs: 90, cardFlyMs: 420, cardFlipMs: 640, myLagMs: 110,
  nameAt: 1350, deckAt: 1600,
  clashAt: 2350, impactAt: 2900, clashEndAt: 3250, shakeMs: 260,
  bannerAt: 3050, leaveAt: 4050, total: OPENING_MS,
} as const;
export const OPENING_REDUCED_MS = 2_600;
export interface OpeningPlan { variant: 'full' | 'still'; total: number; cues: readonly { at: number; cue: Cue }[] }
export function openingPlan(reduced: boolean): OpeningPlan
/** As cinco cartas do leque, na ordem desenhada: [n0, n2, 'WILD', n3, n1]. */
export function openingFan(look: Look): readonly (Rank | 'WILD')[]
// opening-loader.ts (molde: intro-loader.ts)
export function loadOpening(): Promise<ComponentType<OpeningProps>>
export function loadedOpening(): ComponentType<OpeningProps> | null
export function forgetOpening(): void
```

- [ ] **Step 1: Testes que falham, do modelo:** `openingPlan(false).total === OPENING_MS`, com dez pistas `carta`, uma `peleja-pano` e uma `peleja-choque` em
  `impactAt - 10`, em ordem de tempo e todas antes do fim; `openingPlan(true)` é `{ variant: 'still', total: 2600, cues: [] }`;
  `openingFan({ deck: 'celestial', race: 'egipcio' })` é `[2, 8, 'WILD', 10, 7]`; todo deck de `DECK_IDS` tem leque.
- [ ] **Step 2: Testes que falham, da sessão:**
  - `state` com `opening: true` → `snapshot().opening` é `true`; um `state` seguinte, sem a marca, na mesma conexão, o mantém `true`;
  - `endOpening()`, evento `closed` (final ou não), `state` com `catchUp` ou `resync`, e `room` com `status` diferente de `PLAYING` → `false`;
  - o `LocalRoom` (treino) nunca o liga.
- [ ] **Step 3: Testes que falham, da sala** (com `Opening` falso):
  - com `opening`, a cena aparece e a mesa **não** está montada; no `onDone`, a mesa monta com o último `state`, inclusive se chegou outro no meio;
  - `loadedOpening()` nulo, `document.hidden` ou a marca dos testes de ponta a ponta (`introSkipped`) → a mesa abre direto e `opening` volta a `false`;
  - a cena que quebra ao desenhar cai na `IntroBoundary` e a mesa abre;
  - na sala por link, o `RoomChat` some durante a cena e volta com a mesa, com as mensagens não lidas contadas;
  - `loadOpening()` é pedido ao montar a sala e na espera de `/buscar`.
- [ ] **Step 4:** rodar os três arquivos → FAIL.
- [ ] **Step 5: Implementar.** A decisão de tocar é tomada uma vez, quando `opening` liga: a cena que chega atrasada não entra por cima da mesa. No
  `storage.ts`, só o comentário do `introSkipped` muda, para dizer que a marca vale para as duas cenas. O `setup-ui.ts` carrega o pedaço antes.
- [ ] **Step 6:** rodar → PASS. **Step 7: Commit** `feat(web): a sala abre pela abertura dos decks`.

---

### Task 3: A cena

**Files:**
- Create: `packages/web/src/ui/opening/Opening.tsx`, `packages/web/src/ui/opening/opening.css`
- Modify: `packages/web/src/model/sound.ts`, `packages/web/src/sound/synth.ts`, `packages/web/src/dev/audicao.ts`
- Test: `packages/web/test/ui/opening.test.tsx`, `packages/web/test/model/synth.test.ts`

**Interfaces:**
- Consumes: `openingPlan`, `openingFan`, `OPENING` (Task 2); `NameStamp` (etapa 3); `Card`, `LooksProvider`, `loadPack`; `DECK_LABEL`, `RACE_LABEL`;
  `skipsIntro` de `model/intro.ts`.
- Produces:

```ts
export interface OpeningSide { nickname: string; look: Look }
export interface OpeningProps {
  me: OpeningSide; opponent: OpeningSide; reduced: boolean; onDone(): void;
  /** Resolve quando as cinco imagens do leque estão decodificadas. O padrão usa `loadPack` e `Image.decode()`; os testes trocam. */
  fanReady?: (look: Look) => Promise<void>;
}
```

- [ ] **Step 1: Testes que falham:**
  - mostra os dois apelidos, "Deck Celestial · Coringa Egípcio" (os rótulos do catálogo) e "Começa a peleja!"; o leitor de tela recebe uma frase só, "André,
    deck Celestial, contra Duda, deck Humano", e as cartas são `aria-hidden`;
  - cinco cartas por lado, com a aparência daquele lado; o lado cujo `fanReady` não resolveu até `OPENING.cardsAt` (ou
    rejeitou) não desenha carta nenhuma até o fim, mesmo que resolva depois; o Cordel com o Bufão está sempre pronto. `readyState()` não serve de
    critério: ele só diz que as URLs chegaram, e não as imagens;
  - `#textura-aspera` existe no documento durante a cena, uma vez só: o filtro mora no `MenuScreen` e na mesa, e aqui nenhum dos dois está montado;
  - `onDone` uma vez só: aos 4450 ms, aos 2600 ms com `reduced`, no clique, no botão "Toque para pular" pelo teclado, ou numa tecla que
    `skipsIntro` aceita; Ctrl+R não pula;
  - as pistas tocam nos instantes do plano, e nenhuma depois do pulo; com `reduced`, nenhuma;
  - desmontar no meio não deixa timer.
- [ ] **Step 2: Teste que falha, do CSS** (lendo o arquivo): nenhum `invert(`, `mix-blend-mode` nem `filter` dentro de `@keyframes`, e nenhum tempo em
  ms escrito à mão: todos vêm das variáveis `--peleja-*`.
- [ ] **Step 3:** rodar → FAIL.
- [ ] **Step 4: Implementar** o visual da função `abertura()`. O fim é um timer do `total`, nunca o `onfinish` de uma animação. Só uma origem de luz por vez: as
  faíscas do choque são traços pequenos, sem área clara grande.
- [ ] **Step 5: Som.** `peleja-pano` (o sopro do pano) e `peleja-choque` (a batida), com as receitas `pano` e `choque` do protótipo; as cartas usam a pista `carta` que
  já existe. Completar as tabelas por pista de `audicao.ts` e `synth.test.ts`.
- [ ] **Step 6:** `pnpm --filter @coringa/web exec vitest run test/ui/opening.test.tsx test/model/synth.test.ts` → PASS.
- [ ] **Step 7: Commit** `feat(web): cena de abertura com os decks e os Coringas`.

---

### Task 4: E2E, conferência e PR

**Files:**
- Create: `packages/web/e2e/peleja.spec.ts`
- Modify: `packages/web/playwright.config.ts` (o `testMatch`), `packages/web/CLAUDE.md`, a spec

- [ ] **Step 1: Testes E2E**, com a marca `coringa:abertura` apagada só neste arquivo (os outros seguem pulando, sem mudar):
  - `dois jogadores por link`: a cena aparece nos dois; um pula e chega ao Equipar com o relógio parado; o outro chega sozinho; os dois jogam;
  - `recarregar no meio`: volta direto à mesa;
  - `movimento reduzido` (`reducedMotion: 'reduce'`): quadro parado, `document.getAnimations()` vazio, e a mesa depois;
  - `medidas`: `expectNoHorizontalScroll` em 360×640 e 1440×900, com dois apelidos de 20 letras `W`.
- [ ] **Step 2:** rodar só este arquivo e o `online.spec.ts` → PASS.
- [ ] **Step 3: Fotossensibilidade.** Capturar a cena a 24 quadros por segundo em 390×844 e 1440×900, com Celestial contra Humano e Cordel contra
  Bestiário, e passar os quadros pelo `checkFlashes` de `art/juizo-final/flash-gate.ts` (`curtain: null`, `inversion: null`). Esperado: `ok: true`.
  Se reprovar, muda a cena, nunca o portão.
- [ ] **Step 4: O autor confere ao vivo.** Mandar um vídeo curto com som das duas larguras. O ritmo e o som só foram vistos em quadros parados: o PR **não
  é mesclado** antes do "ok" dele.
- [ ] **Step 5:** no `CLAUDE.md` da web, uma linha: a duração da abertura mora no protocolo (`OPENING_MS`), porque o servidor para o relógio por ela. Na spec,
  estado "etapa 4 implementada".
- [ ] **Step 6:** advisor, `git push` (o pre-push roda o `pnpm check`) e PR para a `main`. Esperado: `check` e `e2e` verdes, e o smoke dentro de 205 KB.
