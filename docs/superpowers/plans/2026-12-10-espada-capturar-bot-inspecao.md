# Espada única, Capturar p/, nível do bot e inspeção de carta — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quatro polimentos da mesa: a espada única em pé no Equipar e no Capturar p/ Ataque, o botão do Roubo como "CAPTURAR P/", o
nível do bot no placar do treino, e a inspeção de qualquer carta aberta segurando o toque.

**Architecture:** Tudo em `packages/web`. As três primeiras são trocas locais (ícone, texto, prop do placar). A inspeção tem um núcleo puro
(`model/inspect.ts`: achar carta, dono e papel na `view`), um gancho de gesto por delegação em `[data-card-id]` (`useCardInspect`), a carta
grande num `Modal` (`InspectCard`) e a ligação no `Table`.

**Tech Stack:** React 19, TypeScript, Tailwind, Vitest + Testing Library (jsdom), Playwright (e2e na CI).

**Spec:** `docs/superpowers/specs/2026-12-10-espada-capturar-bot-inspecao-design.md`

## Global Constraints

- Textos em pt-BR; identificadores em inglês. Comentários no estilo do arquivo (pt-BR, com o porquê).
- Nada de regra de jogo na web; nenhum outro pacote muda.
- Botão de jogada: nome e detalhe `sr-only` + `title`; o rótulo à vista "CAPTURAR P/" é `aria-hidden`.
- Fotossensibilidade: o reflexo é gradiente translúcido movido com `translate`/`opacity`; com movimento reduzido, sem 3D, sem reflexo
  em movimento, sem entrada.
- `[data-card-id]` só nas cartas de verdade: a carta grande usa `ghost`.
- JS inicial ≤ 205 KB gzip (o smoke decide).
- Nunca `--no-verify`. Cada tarefa é um commit com a mensagem em pt-BR e `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Rodar testes a partir de `packages/web`: `pnpm exec vitest run <arquivo>`.
- Eventos de ponteiro nos testes: use o `POINTER = { pointerId: 1, button: 0, isPrimary: true }` e o jeito de disparar de
  `test/ui/card-drag.test.tsx` (sem eles o jsdom manda evento sem `isPrimary`/`button`, e a guarda do gancho ignora tudo em silêncio).
- `STEAL_TEXT` só alimenta o rótulo das jogadas (`model/plays.ts`): botão, `title` e "como A: …"; a troca não vaza para histórico nem regras.

## Review Focus

1. Toque curto numa carta da mão continua escolhendo/jogando como hoje (a inspeção não pode engolir o clique que não abriu nada) — Tarefa 5.
2. Segurar uma carta arrastável e só depois mexer o dedo: com a carta já aberta, o arrasto não pode começar por baixo — Tarefa 5 e 7.
3. Depois de abrir, o primeiro toque no X ou no fundo fecha (o engolidor desarmou no `pointerdown`) — Tarefa 5.
4. Selvagem nos Bônus/Reflect abre com o papel (J/Q), e uma carta do cemitério abre com o diálogo do cemitério aberto — Tarefas 4 e 7.
5. "BOT (DIFÍCIL)" no placar do celular: não quebra o layout (corta com reticências, no pior caso) — Tarefa 3 (conferência no navegador).

---

### Task 1: Espada única em pé no Equipar

**Files:**
- Modify: `packages/web/src/ui/table/icons.tsx` (novo `UprightSwordIcon`, junto do `AttackIcon`)
- Modify: `packages/web/src/ui/table/EquipPanel.tsx:76-90` (`DestinationIcon`)
- Test: `packages/web/test/ui/phases.test.tsx:239-247` e `:335`

**Interfaces:**
- Produces: `export function UprightSwordIcon({ className, marked }: { className?: string; marked?: boolean })` — `<svg data-arte="espada">`
  com um `Sword` sem rotação (lâmina prata com `marked`). Exporte também o miolo `function UprightSword({ blade }: { blade?: string })`
  (o `<g>` com o `Sword` centrado e escalado) para a Tarefa 2 reusar dentro do `StealIcon`.

- [ ] **Step 1: Atualizar os testes dos destinos.** Em `phases.test.tsx`, o teste "os destinos de fileira trazem a figura dela" espera
  `['espada', 'defesa']` no `data-arte`, `buttons[0]!.querySelectorAll('svg[data-arte="espada"] path[fill="var(--color-prata)"]')`
  com `length` 1 (uma lâmina só; o par tinha 2), e o nome do teste vira "(a espada em pé, o escudo)". O teste da troca espera
  `['espada', 'troca']` na primeira linha, e a espada da troca sem prata: `querySelector('svg[data-arte="espada"] path[fill="var(--color-prata)"]')`
  nulo.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/ui/phases.test.tsx` → FAIL (`ataque` ≠ `espada`).
- [ ] **Step 3: Implementar.** `UprightSwordIcon` em `icons.tsx`; no `DestinationIcon`, `ATK` → `<UprightSwordIcon className={figure} marked />`,
  `REPLACE_LAST_ATK` → `<UprightSwordIcon className={figure} />`. `AttackIcon`/`CrossedSwords` ficam como estão (Atacar, Ordem, Devastação).
  A espada tem 22 de altura na caixa de 24; alargue-a (ex.: `scale(1.15 1)` em volta do centro) só se no navegador ela pesar menos que o
  escudo — a conferência visual é da Tarefa 7.
- [ ] **Step 4: Rodar:** `pnpm exec vitest run test/ui/phases.test.tsx test/ui/action-bar.test.tsx test/ui/stamp-buttons.test.tsx` → PASS
  (o Atacar segue `data-arte="ataque"`).
- [ ] **Step 5: Commit** `feat(web): espada única em pé nos destinos de Ataque do Equipar`.

### Task 2: Botão do Roubo vira "CAPTURAR P/"

**Files:**
- Modify: `packages/web/src/model/copy.ts:61-65` (`STEAL_TEXT`; novo `STEAL_LABEL`)
- Modify: `packages/web/src/ui/table/icons.tsx:509-524` (`StealIcon`)
- Modify: `packages/web/src/ui/table/PlayArt.tsx:5` (comentário do topo)
- Modify: `packages/web/src/model/tutorial-copy.ts:38` ("escolha o Roubo para o seu Ataque ou para a sua Defesa" → "escolha Capturar para
  o seu Ataque ou para a sua Defesa")
- Test: `test/ui/play-art.test.tsx:46-54`, `test/model/plays.test.ts:129-147`, `test/ui/action-bar.test.tsx:156-305`,
  `test/ui/blocked-buttons.test.tsx:137`, e o que mais `grep -rn "Roubar para" test e2e` achar.

**Interfaces:**
- Consumes: `UprightSword` (Tarefa 1).
- Produces: `STEAL_TEXT = { ATK: 'Capturar para o seu Ataque', DEF: 'Capturar para a sua Defesa' }`; `STEAL_LABEL = 'CAPTURAR P/'`.

- [ ] **Step 1: Testes.** `play-art.test.tsx`: o teste do Roubo passa a se chamar 'o Roubo: o "CAPTURAR P/" acima da espada em pé de
  prata (Ataque) ou do escudo azul (Defesa)' e espera, para `STEAL:ATK`: um elemento HTML `[data-rotulo-captura]` com texto exato
  `'CAPTURAR P/'`, nenhum `<text>` no SVG, `svg[data-arte="roubo-ataque"] path[fill="var(--color-prata)"]` com `length` 1; para `STEAL:DEF`:
  o mesmo rótulo e `path[fill="var(--color-azul)"]` presente. Nos outros arquivos, troque "Roubar para" por "Capturar para" nas buscas
  por nome (o comportamento testado não muda).
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/ui/play-art.test.tsx test/model/plays.test.ts test/ui/action-bar.test.tsx test/ui/blocked-buttons.test.tsx` → FAIL.
- [ ] **Step 3: Implementar.** `StealIcon` devolve um `<span className="flex flex-col items-center gap-1">`: primeiro o
  `<span data-rotulo-captura>` com `STEAL_LABEL` (fonte `font-texto`, cor papel, caixa-alta, tamanho que caiba numa linha no quadrado
  do botão no celular e no pc), depois o `<Art name="roubo-ataque|roubo-defesa">` só com a figura (`UprightSword` prata ou `ShieldFace` azul),
  sem `Letter`. O `gap` é o respiro que descola o escudo do texto. O `PlayArt` já é `aria-hidden`. Ajuste o tamanho do `Art` para rótulo +
  figura caberem no `MAIN_ICON` sem estourar o botão.
- [ ] **Step 4: Rodar:** o comando do Step 2 + `test/model/tutorial-copy.test.ts test/model/tutorial.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat(web): o botão do Roubo diz "CAPTURAR P/" (nome e dica "Capturar para…")`.

### Task 3: Nível do bot no placar do treino

**Files:**
- Modify: `packages/web/src/model/copy.ts` (junto de `LEVEL_NAME`, ~linha 799)
- Modify: `packages/web/src/ui/table/FightHud.tsx` (prop nova, usada só no `<h2>` do oponente, linhas ~96 e ~266)
- Modify: `packages/web/src/ui/table/Table.tsx:258`
- Test: `packages/web/test/ui/table.test.tsx` (perto da linha 703-720, os testes do placar)

**Interfaces:**
- Produces: `export const botTitle = (name: string, level: TrainingLevel): string => \`${name} (${LEVEL_NAME[level]})\`` em `copy.ts`.
  `FightHudProps.opponentTitle?: string` — só o texto visível do `<h2>` do oponente; `name` (de `names`) segue para "Vida de …" e o resto.

- [ ] **Step 1: Testes** em `table.test.tsx`, no `describe` do placar:
  - `mount(DRAFT, { props: { training: 'medio' } })` → `placar().getByRole('heading', { name: 'Duda (Médio)' })` existe e
    `placar().getByRole('meter', { name: 'Vida de Duda' })` existe.
  - `mount(DRAFT, { props: { training: 'facil', tutorial: true } })` → heading `'Duda'`.
  - `mount(DRAFT)` (online) → heading `'Duda'`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/ui/table.test.tsx -t "nível do bot"` (os testes novos levam "nível do bot" no
  nome; confira que o filtro achou testes) → FAIL no primeiro.
- [ ] **Step 3: Implementar.** No `Table`, `opponentTitle={training !== undefined && !tutorial ? botTitle(names.opponent, training) : undefined}`;
  no `FightHud`, o `Side` do oponente recebe `title` e o `<h2>` mostra `title ?? name`. Online, tutorial e replay (sem `training`) não mudam.
- [ ] **Step 4: Rodar:** `pnpm exec vitest run test/ui/table.test.tsx test/ui/training.test.tsx test/ui/tutorial.test.tsx` → PASS.
- [ ] **Step 5: Commit** `feat(web): o placar do treino mostra o nível do bot`.

### Task 4: Achar a carta, o dono e o papel na `view`

**Files:**
- Create: `packages/web/src/model/inspect.ts`
- Test: `packages/web/test/model/inspect.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface Inspectable {
    card: Card;                 // de @coringa/engine
    owner: PlayerId | null;     // o dono da aparência: você, o oponente, ou null (cemitério, pendentes)
    as?: 'J' | 'Q';             // papel do Selvagem na zona
    inHand: boolean;            // a mão: a carta grande leva o roleText da mão (HAND_ROLE)
  }
  export function findInspectable(view: PlayerView, cardId: string): Inspectable | null;
  ```
  Ordem e regra: `self.hand` (owner você, `inHand`), `self.pending` (owner `null`); para `self` e depois `opponent`: `attackRow`,
  `defenseRow`, `attackBuffs` (Selvagem `as: 'J'`), `defenseBuffs` (`as: 'Q'`), `guard`, `reflect` (`k`; `j` com Selvagem `as: 'J'`; `q` com
  Selvagem `as: 'Q'`) com owner = id do jogador; por fim `view.graveyard` (owner `null`). Fora disso, `null`. `as` só existe quando a carta é
  `WILD`.

- [ ] **Step 1: Testes** (`describe('findInspectable')`), montando a `view` a partir de `scenarioAt(...)` de `test/fixtures.ts` e trocando
  zonas por cartas feitas no teste:
  - carta da mão → `{ owner: view.me, inHand: true }`, sem `as`;
  - numérica do Ataque do oponente → `owner: view.opponent.id`;
  - Selvagem nos `attackBuffs` do oponente → `as: 'J'`; nos `defenseBuffs` → `as: 'Q'`;
  - `reflect` com Selvagem no `q` → `as: 'Q'`;
  - carta do cemitério → `owner: null`; pendente → `owner: null`;
  - id inexistente → `null`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/model/inspect.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar** `findInspectable` em `model/inspect.ts` (puro, sem React).
- [ ] **Step 4: Rodar:** mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(web): núcleo da inspeção acha carta, dono e papel na view`.

### Task 5: O gesto de segurar (`useCardInspect`) e a barra

**Files:**
- Create: `packages/web/src/ui/table/useCardInspect.ts`
- Create: `packages/web/src/ui/table/InspectHoldBar.tsx`
- Modify: `packages/web/src/ui/table/useCardDrag.ts` (ouvir `CANCEL_DRAG_EVENT` durante o gesto e chamar `cancel()`; documentar no
  comentário do topo)
- Modify: `packages/web/src/model/copy.ts` (`INSPECT_HOLD_TEXT = 'Mantenha para inspecionar carta'`)
- Test: `packages/web/test/ui/card-inspect.test.tsx`; um caso novo em `test/ui/card-drag.test.tsx`

**Interfaces:**
- Consumes: `DRAG_THRESHOLD_PX` de `useCardDrag.ts`.
- Produces:
  ```ts
  export const INSPECT_SHOW_MS = 150;
  export const INSPECT_OPEN_MS = 600;
  export const CANCEL_DRAG_EVENT = 'coringa:cancelar-arrasto'; // em useCardDrag.ts
  export interface HoldState { rect: DOMRect; host: HTMLElement } // host: closest('dialog[open]') da carta, ou document.body
  export function useCardInspect(options: { enabled: boolean; canInspect: (cardId: string) => boolean; onOpen: (cardId: string) => void }): HoldState | null;
  export function InspectHoldBar({ hold, reduced }: { hold: HoldState; reduced: boolean }): ReactNode; // portal no host
  ```
- Comportamento (da spec): `pointerdown` em captura na janela, ponteiro primário, botão 0, `closest('[data-card-id]')` com
  `canInspect(id)`. Aos 150 ms devolve o `HoldState` (a barra aparece); aos 600 ms chama `onOpen(id)`, dispara
  `window.dispatchEvent(new Event(CANCEL_DRAG_EVENT))`, devolve `null` e arma o engolidor de clique (captura na janela; desarma no próximo
  `pointerdown` ou `keydown`, ou depois de 400 ms do `pointerup`). Cancela sem abrir: `pointerup`, `pointercancel`, movimento ≥
  `DRAG_THRESHOLD_PX`, `blur` da janela, `Escape`, `enabled` falso, a carta sair do DOM (`isConnected`) ou `canInspect` virar falso. Nas
  cartas, `contextmenu` com `preventDefault` (ouvinte em captura na janela, só em `[data-card-id]`).
- A barra: `[data-inspecao-barra]` posicionada pelo `rect` (fixa, dentro do `host`), com o texto `INSPECT_HOLD_TEXT` acima e o
  preenchimento indo de 0 a 100% em `INSPECT_OPEN_MS - INSPECT_SHOW_MS` (`scaleX` com `transform-origin: left`). É `aria-hidden`
  (o gesto é de ponteiro; o leitor de tela já tem o nome da carta).

- [ ] **Step 1: Testes** em `card-inspect.test.tsx` (timers falsos, um harness com dois `<button data-card-id>` e o gancho; `fireEvent`
  de `pointerDown`/`pointerMove`/`pointerUp` com `isPrimary: true`, `button: 0`):
  - toque de 100 ms: o `onClick` do botão roda, `onOpen` não, nenhuma barra;
  - aos 149 ms sem barra; aos 150 ms a barra com o texto "Mantenha para inspecionar carta";
  - aos 600 ms `onOpen('id')`, a barra some, e o `click` que vem depois do `pointerup` não chega ao `onClick`;
  - depois de abrir, `pointerDown` + `click` num outro botão chegam (o engolidor desarmou);
  - `pointerMove` de 8 px antes de 600 ms cancela (sem `onOpen`); de 7 px, não;
  - `pointerCancel`, `Escape` e `blur` cancelam;
  - `canInspect` falso: nada acontece;
  - ao abrir, um ouvinte de `CANCEL_DRAG_EVENT` na janela é chamado uma vez;
  - `contextmenu` numa carta tem `defaultPrevented`, e um `contextmenu` no meio da espera (aos 450 ms) não cancela: aos 600 ms abre (o
    Android dispara o menu do toque longo antes dos 600 ms).
  Em `card-drag.test.tsx`: com o gesto pendente (antes do limiar), `window.dispatchEvent(new Event(CANCEL_DRAG_EVENT))` e depois um
  movimento de 20 px não começam arrasto nem chamam `onTap`/`onDrop`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/ui/card-inspect.test.tsx test/ui/card-drag.test.tsx` → FAIL.
- [ ] **Step 3: Implementar** o gancho, a barra, a constante e o ouvinte no `useCardDrag`.
- [ ] **Step 4: Rodar:** mesmo comando + `test/ui/table-drag.test.tsx test/ui/hand-live.test.tsx` → PASS.
- [ ] **Step 5: Commit** `feat(web): segurar uma carta mostra a barra e pede a inspeção`.

### Task 6: A carta grande (`InspectCard`)

**Files:**
- Create: `packages/web/src/ui/table/InspectCard.tsx`
- Modify: `packages/web/src/styles.css` (o reflexo e a caixa, se não couber em classes)
- Test: `packages/web/test/ui/card-inspect.test.tsx` (outro `describe`)

**Interfaces:**
- Consumes: `Inspectable` (Tarefa 4), `Modal` (`framed={false}`, `closeOnBackdrop`), `LookZone`, `Card` com `size="hand" animated={false} ghost`,
  `cardName`, `HAND_ROLE`.
- Produces: `export function InspectCard({ target, onClose }: { target: Inspectable | null; onClose: () => void }): ReactNode` — aberto
  quando `target` não é `null`.
- Dentro: título `sr-only` com `cardName(card, as)` (o `labelledBy` do `Modal`); botão "Fechar" (X, `CancelIcon`); a carta dentro de
  `<LookZone owner={target.owner}>`, ampliada por `scale` (o fator do `Moment.tsx` como referência; caber em ~70% da menor dimensão da
  tela); `roleText={inHand ? HAND_ROLE[card.kind] : undefined}`, `as` do alvo. Camada de inclinação `[data-inspecao-giro]`: no
  `pointermove`, `perspective(600px) rotateX/rotateY` até 13° (reusar `useMenuTilt` de `ui/menu/useMenuTilt.ts` se a API servir); reflexo
  `[data-inspecao-reflexo]`, gradiente branco translúcido (opacidade ≤ 0,35) movido por `translate` conforme a inclinação; entrada curta
  de `scale` 0,9 → 1. Com `useAnim().reduced`: sem `transform` na camada, sem reflexo, sem entrada.

- [ ] **Step 1: Testes:**
  - com `target` de um 7 de copas: `getByRole('dialog')` com nome "7 de copas"; dentro dele nenhum `[data-card-id]`;
  - um Selvagem com `as: 'J'`: nome "Coringa Selvagem como J";
  - "Fechar" chama `onClose`; `Escape` chama `onClose`;
  - `pointerMove` na carta põe `transform` com `rotateX` em `[data-inspecao-giro]`; com `AnimContext` `reduced: true`, nenhum `transform` e
    nenhum `[data-inspecao-reflexo]`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/ui/card-inspect.test.tsx` → FAIL.
- [ ] **Step 3: Implementar** `InspectCard`.
- [ ] **Step 4: Rodar:** mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(web): a carta grande da inspeção, com giro e reflexo`.

### Task 7: Ligar na mesa e conferir no navegador

**Files:**
- Modify: `packages/web/src/ui/table/Table.tsx` (estado `inspected: Inspectable | null`; `useCardInspect`; `<InspectHoldBar>`;
  `<InspectCard>`)
- Modify: `packages/web/src/styles.css` (`[data-card-id] { -webkit-touch-callout: none; user-select: none; }`)
- Test: `packages/web/test/ui/table.test.tsx` (novo `describe('a inspeção')`)

**Interfaces:**
- Consumes: Tarefas 4, 5 e 6.
- No `Table`: `canInspect = (id) => findInspectable(view, id) !== null`; `onOpen = (id) => setInspected(findInspectable(view, id))` (a foto
  fica até fechar, mesmo que a `view` mude); `enabled` sempre verdadeiro com a mesa montada.

- [ ] **Step 1: Testes** (timers falsos):
  - segurar 600 ms uma carta da mão abre o diálogo com o nome dela e o `click` depois não manda jogada nem seleciona (nenhuma ação na
    `FakeConnection`, a carta não fica `aria-pressed`/selecionada);
  - toque curto na mesma carta segue selecionando como hoje;
  - com o diálogo do cemitério aberto, segurar uma carta dele abre a inspeção (dois `dialog` abertos, o da inspeção com o nome da carta);
  - uma numérica do oponente abre (dono oponente);
  - uma carta da mão com cadeado (controles travados) também abre.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm exec vitest run test/ui/table.test.tsx -t inspeção` → FAIL.
- [ ] **Step 3: Implementar** a ligação e o CSS.
- [ ] **Step 4: Rodar:** `pnpm exec vitest run test/ui` → PASS; e `pnpm check` (na raiz do repositório) → PASS, smoke incluído (orçamento de
  205 KB). Se o smoke estourar, a `InspectCard` entra por `React.lazy`, com o `import()` pedido quando a barra aparece (150 ms).
- [ ] **Step 5: Navegador** (`pnpm dev:web`, `/treino?semente=insp&nivel=dificil`), no pc e no preset de celular:
  - espada única no Equipar e no Capturar p/ Ataque com o mesmo peso do escudo; "CAPTURAR P/" numa linha, com respiro até a figura;
  - "BOT (DIFÍCIL)" no placar do celular;
  - segurar carta da mão, do campo dos dois, dos Bônus e do cemitério: barra aos 150 ms, abre aos 600 ms, sem menu do sistema; giro e
    reflexo; fechar no X, fora e `Esc`; arrastar uma carta da mão continua funcionando.
  - durante uma trava curta (envio ou batida), segurar uma carta da mão ainda abre (o `disabled` nativo pode não receber ponteiro no
    navegador, ao contrário do jsdom).
  Ajuste o que a conferência pedir (escala da espada, tamanho do rótulo) e rode os testes da tarefa de novo. O painel no preset de
  celular manda eventos de mouse: o toque longo de um aparelho de verdade (menu do Android, balão do iOS) **não** fica verificado aqui;
  o relatório final diz isso e pede ao autor para testar no celular.
- [ ] **Step 5b: E2E.** `grep -rn "pickUp\|mouse.down\|touchscreen\|Roubar para" e2e`: todo teste que aperta e espera ≥ 600 ms antes de
  mover (ou procura "Roubar para") é ajustado. Depois `pnpm e2e` uma vez inteira (nunca `--repeat-each`) → PASS. O merge depende do job
  `e2e` da CI.
- [ ] **Step 6: Commit** `feat(web): segurar qualquer carta aberta da mesa a inspeciona`.
