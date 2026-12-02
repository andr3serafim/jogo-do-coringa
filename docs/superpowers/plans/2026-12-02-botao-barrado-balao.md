# Botão barrado, dica e balão Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Botão barrado por regra aparece apagado e explica (dica no mouse, balão com gelatina no toque), e todo botão apagado do jogo explica do mesmo jeito.

**Architecture:** O motor ganha duas funções puras (`buffBlock`, `blockedActions`) sem mudar o `legalActions`. A web ganha um só cartão de dica/balão (`TipCard`) sobre o `useMarkTip` de hoje, um gancho `useBlockedTip` para os botões, listas separadas de jogadas barradas em `model/plays.ts` e um terceiro estado da carta na mão.

**Tech Stack:** TypeScript (Node 24 sem bundler no motor), React 19 + Vite + Tailwind na web, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-botao-barrado-balao-design.md` (leia antes; os textos e o visual são dela).

## Global Constraints

- Sem mudança de regra: a lista do `legalActions` não muda **nem de conteúdo nem de ordem**; `RULES_VERSION`, `STATE_SCHEMA` e `PROTOCOL_VERSION` não mudam; partidas de referência idênticas (nunca `vitest -u`).
- Sem regra na interface: barrada e motivo vêm do motor.
- Textos exatos da spec §4 e §4.1; o texto longo de `noPlayReasonText` continua só para o leitor de tela.
- Trava curta (batidas, envio, reconexão, prazo) continua no `disabled` nativo, sem dica; quando as duas valem, ela ganha.
- `byCard`, `liveHandIds`, arrasto e zonas de soltar não mudam.
- A barra de ações e a mão **não** ganham `data-sem-pulo`; marcas, recusa do Equipar e cadeado da carta que fica continuam com ele.
- Animação só `transform` e `opacity`; movimento reduzido (sistema ou menu): só esmaecimento de 120 ms. Sombra dura e parada.
- JavaScript inicial ≤ 205 KB gzip (o smoke confere).
- Imports relativos terminam em `.ts`/`.tsx`; sem `enum`; `import type` para tipo; identificadores em inglês, textos em pt-BR.
- Branch `feat/botao-barrado-balao` no checkout principal (sem worktree). `.claude/` e `docs/superpowers/specs/2026-12-02-botao-barrado-direcoes/` ficam fora do git.
- Regras do repositório de 2026-12-02 (PR #39, ainda aberto; substituem o parágrafo final da spec §8): `pnpm check`, `pnpm e2e`, o rótulo `testar` e o disparo manual da CI **só com o aval do autor**. Cada tarefa fecha com os testes pontuais do que mudou (`vitest run`) e um commit; não se escreve mais em `docs/memoria/{estado,diario,decisoes}.md`, e decisão técnica nova vai na mensagem do commit. Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS`; nada é editado enquanto um hook roda.
- Antes da Tarefa 1: se o PR #39 já estiver na `main`, a branch incorpora a `main`. Esta branch editou arquivos de `docs/memoria` que o #39 apaga: o conflito modify/delete se resolve com `git rm` (o texto fica no histórico).
- Um teste existente só muda onde o desenho aprovado muda o comportamento, sem afrouxar o que ele cobra.

## Review Focus

1. **Selvagem no pior caso** (4 J e 4 Q nos Bônus e oponente no escudo, ou o contrário): até 7 botões; a 360 px a lista quebra linha e o Cancelar segue alcançável. Teste: Tarefa 3; foto: Tarefa 6.
2. **Esc com balão aberto** sobre uma carta escolhida, ou dentro do menu: o 1º Esc fecha só o balão; o 2º cancela a escolha ou fecha o menu. Testes: Tarefas 4 e 5.
3. **`state` novo ou batida com o balão aberto:** o balão some e nenhum botão fica meio apagado. Teste: Tarefa 3.
4. **Enter ou Espaço no botão barrado:** abre o balão e nada é mandado. Teste: Tarefa 3.
5. **Carta barrada não arrasta** nem acende zona de soltar. Teste: Tarefa 4.

---

### Task 1: Motor — `buffBlock` e `blockedActions`

**Files:**
- Create: `packages/engine/src/buff-block.ts`, `packages/engine/src/blocked-actions.ts` (dois arquivos para o `legal-actions` e o novo não se importarem em círculo)
- Modify: `packages/engine/src/legal-actions.ts` (exportar `sources`; `mainOptions` lê o `buffBlock`), `packages/engine/src/no-play.ts`, `packages/engine/src/index.ts`
- Test: `packages/engine/test/blocked-actions.test.ts`

**Interfaces:**
- Produces:
  - `type BuffBlock = 'BUFF_LIMIT' | 'INITIATIVE_LIMIT'`
  - `buffBlock(view: PlayerView, role: 'J' | 'Q'): BuffBlock | null`
  - `type BlockReason = BuffBlock | 'TARGET_PROTECTED'`
  - `interface BlockedAction { action: Action; reason: BlockReason }`
  - `blockedActions(view: PlayerView): BlockedAction[]`
  - tudo exportado por `@coringa/engine`.

- [ ] **Step 1: Testes que falham** (`setup`, `act`, `actErr`, `handId` de `./helpers.ts`; `playout` de `./playout.ts`)

```ts
const blocked = (s: GameState, who: PlayerId = P1) => blockedActions(viewFor(s, who));

it('com a iniciativa e a Q do turno posta, a 2ª Q é barrada por INITIATIVE_LIMIT e o motor recusa igual', () => {
  const first = setup({ p1: { hand: ['Q', 'Q'] } });
  const s = act(first, P1, { type: 'PLAY_Q', cardId: handId(first, P1, 'Q') }).state;
  const action = { type: 'PLAY_Q', cardId: handId(s, P1, 'Q') } as const;
  expect(blocked(s)).toEqual([{ action, reason: 'INITIATIVE_LIMIT' }]);
  expect(actErr(s, P1, action)).toBe('INITIATIVE_LIMIT');
});

it('Bônus cheios vêm antes da iniciativa; o J e o Selvagem aparecem os dois', () => {
  const s = setup({ p1: { hand: ['J', 'W'], attackBuffs: ['J', 'J', 'J', 'J'] } });
  s.turnBuffs.J = true; // a iniciativa também barraria: o motivo tem de ser o dos Bônus cheios
  expect(blocked(s).filter((b) => b.action.type === 'PLAY_J').map((b) => b.reason)).toEqual(['BUFF_LIMIT', 'BUFF_LIMIT']);
});
```

Mais três casos, com asserções:
  - Escudo na fase principal (`p2: { absoluteDefense: true, attack: [5], defense: [6], attackBuffs: ['J'], defenseBuffs: ['Q'], guard: 1 }`, `p1.hand: ['K','J','Q','A']`): os tipos presentes são `TRAP`, `SACRIFICE`, `STEAL` e `DEVASTATE`, todos `TARGET_PROTECTED`; sem numéricas e sem especiais no oponente, `blocked(s)` é `[]` (falta de alvo não é barrada).
  - Janela de reação sob o escudo (`phase: { kind: 'REACTION', responder: P2, trigger: 'ATTACK' }`, atacante `p1` com `absoluteDefense: true` e `guard: 1`, `p2.hand: ['A']`): uma `TRAP` barrada para `P2`.
  - Fora da vez, Equipar, escolha da ordem e fim: `[]`.
- Propriedade com `playout` (fast-check, como no `no-play.test.ts`): em todo passo e para os dois jogadores, nenhuma `action` de `blockedActions` está em `legalActions` e `applyAction(estado, who, action)` falha com `error.code === reason`.

- [ ] **Step 2:** `pnpm --filter @coringa/engine exec vitest run test/blocked-actions.test.ts` — falha por módulo ausente.

- [ ] **Step 3: Implementar.**
  - `buffBlock`: `BUFF_LIMIT` se os Bônus do papel têm `config.buffLimit`; senão `INITIATIVE_LIMIT` se `initiativeBlocks(view, view.me, role)`; senão `null`.
  - `blockedActions`: `[]` fora da sua `ATTACK_MAIN` ou da sua `REACTION`. Na `ATTACK_MAIN`, para cada papel com `buffBlock`, um `PLAY_J`/`PLAY_Q` por carta de `sources(hand, role)`. Com `view.opponent.absoluteDefense`, acrescenta o `legalActions` de `{ ...view, opponent: { ...view.opponent, absoluteDefense: false } }` filtrado em `TRAP`, `SACRIFICE`, `STEAL`, `DEVASTATE`, com `TARGET_PROTECTED`.
  - `mainOptions`: as duas condições viram `buffBlock(view, 'J') === null` e `buffBlock(view, 'Q') === null`.
  - `noPlayReason`, ramo J/Q: `return buffBlock(view, card.kind) ?? 'BUFF_LIMIT';`.

- [ ] **Step 4:** `pnpm --filter @coringa/engine exec vitest run` — tudo verde, golden sem `-u`. Acrescente os dois nomes à lista do `exports.test.ts`.

- [ ] **Step 5: Prova de que as partidas não mudaram.**
  Run: `pnpm --filter @coringa/sim record-golden`, depois `git diff --exit-code packages/engine/test/fixtures packages/engine/test/__snapshots__`
  Expected: saída vazia, código 0. O motor mudou: no fim, proponha ao autor **não** remedir o `sim:dificil`, porque replays e resumos saíram idênticos (a decisão é dele). Se houver diff, pare: a lista mudou.

- [ ] **Step 6:** Commit `feat(engine): lista as jogadas barradas por regra (buffBlock, blockedActions)`.

---

### Task 2: Um cartão só de dica e balão, com a gelatina

**Files:**
- Create: `packages/web/src/ui/tip/TipCard.tsx`
- Modify: `ui/table/useMarkTip.ts`, `ui/table/MarkFigure.tsx` (sai o `MarkTipCard`), `ui/table/KeptLock.tsx`, `ui/table/EquipArt.tsx` (`RejectedNotice`), `ui/table/Hand.tsx`, `ui/table/PlayTable.tsx`, `ui/table/context.ts`, `ui/table/Table.tsx`, `src/styles.css` (caminhos a partir de `packages/web/src`)
- Test: `packages/web/test/ui/tip-card.test.tsx`

**Interfaces:**
- Produces:
  - `type TipKind = 'dica' | 'balao'`
  - `TipCard(props: { anchor: RefObject<HTMLElement | null>; kind: TipKind; text: string; name?: string; prefer?: 'acima' | 'abaixo' }): ReactNode` — já faz o próprio portal. `prefer` padrão `'abaixo'` (as marcas de hoje); troca de lado quando não cabe.
  - `useDismiss(open: boolean, anchor: RefObject<HTMLElement | null>, close: () => void): void` (em `useMarkTip.ts`): toque fora, Esc (com `preventDefault`), rolagem que contém, redimensionar.
  - `useMarkTip(id, ref): { open: boolean; kind: TipKind; handlers: MarkTipHandlers }`

- [ ] **Step 1: Testes que falham**, com a `MarkFigure` como hospedeira; `card = () => document.querySelector('[data-dica-marca]')`:

```ts
fireEvent.pointerEnter(button, { pointerType: 'mouse' });
expect(card()).toHaveAttribute('data-tipo', 'dica');
await user.click(button);
expect(card()).toHaveAttribute('data-tipo', 'balao');
fireEvent.pointerEnter(button, { pointerType: 'mouse' }); // o mouse que volta não rebaixa o balão
expect(card()).toHaveAttribute('data-tipo', 'balao');
await user.click(button);
expect(card()).toBeNull();
```

  E: foco pelo teclado dá `dica`, `{Enter}` dá `balao`; dentro de um `<dialog open>`, `card().closest('dialog')` não é nulo; lendo o `styles.css`, o `@keyframes tip-gelatina` só declara `opacity` e `transform`. E o balão da mão (na mesa, no molde do `action-bar.test.tsx`, fora da sua vez): toque na carta abre, `pointerDown` no `document.body` fecha, e **um** toque na mesma carta abre de novo; o mesmo com `{Escape}`.

- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/ui/tip-card.test.tsx` — falha.

- [ ] **Step 3: Implementar o gancho.** `how` vira estado (o cartão redesenha na troca). `kind = how === 'tap' ? 'balao' : 'dica'`. No clique: aberta e `how !== 'tap'` → vira `'tap'`; senão alterna. No `pointerenter`: se `currentTip() === id`, não faz nada.

- [ ] **Step 4: Implementar o `TipCard`.** Portal em `anchor.current?.closest('dialog') ?? document.body` (o menu é `<dialog>` modal: no `body`, o cartão ficaria atrás dele). Mantém `data-dica-marca=""` e `aria-hidden`; ganha `data-tipo`, `data-lado` (`acima`/`abaixo`) e `data-parado` com `useAnim().reduced || useMenuMotion().reduced`. Mede com `offsetWidth`/`offsetHeight` (a escala da animação não pode entrar na conta) e refaz a conta quando `kind` ou `text` mudam. Dica: 12 px, sem bico. Balão: borda de tinta 2 px, sombra `3px 3px 0`, cantos 4 px, negrito 14 px centrado, `max-width: 230px`, bico no lado do botão em `--bico-x` (o centro da âncora, mesmo com o cartão preso à borda da tela). `name` continua o título em caixa alta. A classe `tip-balao` só entra depois de o lugar estar calculado.

- [ ] **Step 5: CSS** (copiar):

```css
.tip-balao { animation: tip-gelatina 500ms ease-out both; transform-origin: var(--bico-x, 50%) 0; }
.tip-balao[data-lado='acima'] { transform-origin: var(--bico-x, 50%) 100%; }
@keyframes tip-gelatina {
  0% { opacity: 0; transform: scale(0.5); }
  30% { opacity: 1; transform: scale(1.18, 0.84); }
  50% { transform: scale(0.9, 1.12); }
  68% { transform: scale(1.07, 0.95); }
  84% { transform: scale(0.98, 1.02); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes tip-surge { from { opacity: 0; } to { opacity: 1; } }
.tip-balao[data-parado] { animation: tip-surge 120ms ease-out both; }
@media (prefers-reduced-motion: reduce) { .tip-balao { animation: tip-surge 120ms ease-out both; } }
```

- [ ] **Step 6: Migrar os quatro.** Marcas, cadeado da carta que fica e recusa: `<TipCard anchor kind={kind} …/>`. Balão da mão: o `<p role="status" data-motivo={cardId}>` fica, com o texto, agora `sr-only`; o desenho é um `TipCard kind="balao" prefer="acima"` renderizado pela `HandCard` tocada, ancorado no `li`. O estado continua **só** no `explained` do `PlayTable` (com o tempo de leitura, o segundo toque e a época de hoje): o balão da mão **não** entra na loja `openTip` (seriam duas fontes de verdade, e o toque seguinte falharia). Para fechar como os outros (spec §6.2: toque fora, Esc, rolagem, redimensionar), a `HandCard` tocada usa `useDismiss(open, liRef, close)` com um `close` que zera o `explained` (prop `onCloseNote` no contexto da mesa).

- [ ] **Step 7:** `pnpm --filter @coringa/web exec vitest run` — verde, sem mudar asserção de `mark-figure`, `kept-lock`, `equip-art`, `heal`, `action-bar`, `phases` e `animation`. Commit `feat(web): um cartão só de dica e balão, com a gelatina`.

---

### Task 3: Mesa — os botões barrados

**Files:**
- Create: `packages/web/src/model/blocked-copy.ts`, `ui/tip/useBlockedTip.tsx`
- Modify: `model/plays.ts`, `model/resurrection-copy.ts`, `ui/table/controls.tsx`, `ui/table/ActionBar.tsx`, `ui/table/GraveyardDialog.tsx`, `ui/table/PlayTable.tsx`, `src/styles.css`, `test/fixtures.ts` (`ViewSpec.turnBuffs?: { J?: boolean; Q?: boolean }`)
- Test: `test/model/blocked-copy.test.ts`, `test/model/plays.test.ts`, `test/ui/blocked-buttons.test.tsx`, `test/ui/action-bar.test.tsx`, `test/ui/resurrection-window.test.tsx`

**Interfaces:**
- Consumes: `blockedActions`, `buffBlock`, `BlockReason` (Tarefa 1); `TipCard`, `useMarkTip`, `openTip`, `currentTip` (Tarefa 2).
- Produces:
  - `blockedText(reason: BlockReason, role: 'J' | 'Q' | null, opponent: string, buffLimit: number): string`
  - `RESURRECT_BOTH_PROTECTED_TEXT = 'As quadras protegem as duas fileiras.'`
  - `type BlockedPlay = CardPlay & { reason: BlockReason }`; `TablePlays.blockedByCard: Map<string, BlockedPlay[]>`; `TablePlays.devastateBlocked: PlayerAction[]` (a de menos Selvagens por fileira)
  - `useBlockedTip<E extends HTMLElement>(reason: string | null): { ref: RefObject<E | null>; open: boolean; handlers: MarkTipHandlers | null; tip: ReactNode }` — id começa em `barrado-`; `prefer="acima"`; com `reason` nulo fecha e não devolve nada. E `BlockedSeal()`, o disco do cadeado.
  - `TileButton` ganha `blocked?: string` e `blockedIn?: 'nome' | 'descricao'` (padrão `'nome'`).

- [ ] **Step 1: Textos e listas (testes que falham).** `blockedText`, com `('BUFF_LIMIT','J','Bot',4)` → `'Ataque Absoluto: os 4 J já estão nos Bônus.'`; `('BUFF_LIMIT','Q',…)` → `'Os 4 Q já estão nos Bônus.'`; `('INITIATIVE_LIMIT','J',…)` → `'Com a iniciativa: só 1 J por turno.'`; idem `Q`; `('TARGET_PROTECTED',null,'Bot',4)` → `'Bot está com o escudo.'`. No `plays.test.ts`: Selvagem com 4 J e 4 Q nos próprios Bônus e oponente no escudo com J, Q e numéricas nas duas fileiras → `byCard` sem a carta e `blockedByCard.get(wild)` com as chaves `PLAY_J, PLAY_Q, TRAP, SACRIFICE:J, SACRIFICE:Q, STEAL:ATK, STEAL:DEF` (7, nenhuma repetida em `byCard`); `liveHandIds` não inclui a carta.

- [ ] **Step 2:** Implementar `blocked-copy.ts` e, no `tablePlays`, `blockedByCard` com o mesmo `playsOf` sobre as ações de `blockedActions(view)` (motivo: `PLAY_J`/`PLAY_Q` → `buffBlock`; o resto → `TARGET_PROTECTED`). Rodar os dois arquivos: verde.

- [ ] **Step 3: Testes de componente que falham** (`blocked-buttons.test.tsx`, no molde de `mount` do `action-bar.test.tsx`):

```ts
// iniciativa com a Q do turno posta, Duda com uma Q nos Bônus: Sacrifício aceso, depois o Bônus apagado
const items = within(inBar().getByRole('list', { name: 'Jogadas' })).getAllByRole('button');
expect(items.at(-1)).toHaveAttribute('aria-disabled', 'true');
expect(items.at(-1)).toHaveAccessibleName(/^Bônus de defesa Com a iniciativa: só 1 Q por turno\.$/);
expect(items[0]).toHaveFocus();
items.at(-1)!.focus();
await user.keyboard('{Enter}');
expect(document.querySelector('[data-tipo="balao"]')).toHaveTextContent('Com a iniciativa: só 1 Q por turno.');
await user.keyboard(' ');
expect(m.connection.sent).toHaveLength(0);
```

  E:
  - carta só com barradas: a lista existe, o foco vai ao `Cancelar` e nenhum cartão abre sozinho;
  - oponente no escudo, A tocado: Armadilha e Roubo apagados com `'Duda está com o escudo.'`;
  - balão aberto e chega um `state` de época nova: `[data-dica-marca]` some; com `locked` (jogada em voo) o botão volta a `disabled` nativo, sem `data-barrado`;
  - `action-bar.test.tsx:183` (J com 4 J): o texto longo continua na barra e a lista "Jogadas" agora tem um botão `aria-disabled`;
  - `resurrection-window.test.tsx:118`: o clique em Ressuscitar não abre `dialog` e o balão diz `RESURRECT_BOTH_PROTECTED_TEXT`.

- [ ] **Step 4: Implementar.**
  - `TileButton`: com `blocked` e sem `disabled`: `aria-disabled`, `data-barrado`, sem `title`, sem o `onClick` de fora, tratadores do `useBlockedTip`, `aria-expanded`, o `BlockedSeal` e o motivo num `span sr-only` (no `aria-labelledby` com `blockedIn='nome'`; no `aria-describedby` com `'descricao'`). Com `disabled`, tudo como hoje.
  - `ActionBar`: a lista "Jogadas" aparece com `cardPlays.length + cardBlocked.length > 0`, barradas depois; em `OwnPlays`, as acesas e depois as barradas (Devastação de `devastateBlocked`; Ressuscitar com `blocked` quando `resurrect.length === 0 && resurrectBlocked.length === 2`). O Cancelar ganha `data-cancelar`.
  - `PlayTable`: o seletor do foco vira ``[data-step="${step}"] button:not(:disabled):not([aria-disabled])`` com o `[data-cancelar]` de reserva; num efeito de `state.epoch`, `if (currentTip()?.startsWith('barrado-')) openTip(null)`.
  - `GraveyardDialog` e `resurrection-copy.ts`: saem o ramo e o `RESURRECT_ALL_PROTECTED_TEXT`; o teste importa o novo.

- [ ] **Step 5: CSS do visual A** (`.carimbo[data-barrado]`, depois das regras de `.carimbo:active`): face `#6f6a62`, sem sombra, `translate: 0 2px`, inclusive em `:active`; os filhos que não são o selo nem `sr-only` com `filter: grayscale(1)` parado e `opacity: 0.45`. `BlockedSeal`: disco de papel com borda de tinta, 22 px, `top`/`right` de −7 px, o `LockIcon` dentro, `aria-hidden`, `data-selo-barrado`; o botão fica `relative`.

- [ ] **Step 6:** `pnpm --filter @coringa/web exec vitest run`: verde; commit `feat(web): botão barrado por regra aparece apagado e explica`.

---

### Task 4: Mesa — os três estados da carta e o balão no cadeado

**Files:**
- Modify: `ui/table/context.ts`, `ui/table/Table.tsx`, `ui/table/Hand.tsx`, `ui/table/TableCard.tsx`, `ui/cards/Card.tsx`, `ui/table/PlayTable.tsx`, `model/blocked-copy.ts`, `src/styles.css`
- Test: `test/ui/hand-live.test.tsx`, `test/ui/table.test.tsx:478`, `test/model/blocked-copy.test.ts`, `test/ui/blocked-buttons.test.tsx`

**Interfaces:**
- Consumes: `TablePlays.blockedByCard` (Tarefa 3), `useDismiss`/`TipCard` e o balão da mão no `explained` (Tarefa 2).
- Produces: `cardBalloonText(card: SpecialCard, reason: NoPlayReason | null, opponent: string, buffLimit: number): string`; prop `barredCards: ReadonlySet<string>` (contexto da mesa); `Card` ganha `barred?: boolean`; `handNote: { cardId: string; text: string; balloon: string }`.

- [ ] **Step 1: Testes que falham.**
  - `cardBalloonText`: cada linha da spec §4.1, com os textos de lá (`EQUIP_ROUND` → `'Especiais só nas rodadas de Ataque.'`, `OPPONENT_TURN` → `'Espere a sua vez.'`, `NO_TARGET` com `'Bot'` → `'Bot não tem alvo.'`, …); `BUFF_LIMIT` e `INITIATIVE_LIMIT` = o `blockedText`; `GAME_OVER` e `null` (sem balão na mesa) caem no `noPlayReasonText`.
  - Carta barrada: `li[data-barrada]`, sem `data-joga`, `data-respira`, `data-sem-jogada` nem cadeado; nome acessível termina em `jogada barrada por regra`; o toque marca `aria-pressed="true"`; não tem `cursor-grab`, e um arrasto por cima do limiar não acende nenhum `[data-soltar]`.
  - Carta com cadeado na sua vez (A sem alvo, sem escudo): o toque abre o balão `'Duda não tem alvo.'`, o `[data-motivo]` (leitor de tela) mantém o texto longo, o botão não tem `aria-pressed` e a lista "Jogadas" não aparece.
  - Depois do passe: nenhuma `li[data-barrada]` e o toque não abre nada.
  - Esc: com uma carta escolhida e o balão de um botão barrado aberto, o 1º `{Escape}` tira o cartão e a carta segue `aria-pressed="true"`; o 2º cancela.

- [ ] **Step 2:** Rodar: falha.

- [ ] **Step 3: Implementar.** `PlayTable`: `barredCards` = chaves de `plays.blockedByCard` (vazio depois do passe, como o `liveCards`; vazio no fim); `selectCard` de carta que não está em `liveCards` nem em `barredCards` chama `explainCard` e não mexe na escolha; `handNote` passa a valer também na sua vez (continua nulo depois do passe e no fim) e leva `balloon: cardBalloonText(…)`. `HandCard`: `barred = !live && barredCards.has(id)`; `idle` exclui a barrada; a barrada não respira (spec §3), `data-barrada`; carta com cadeado não recebe `selected`. CSS: `li[data-barrada]` sem deslocamento, filtro nem fio.

- [ ] **Step 4:** Atualizar `table.test.tsx:478-498` e `hand-live.test.tsx` para os três estados, sem tirar asserção das cartas que jogam e das de cadeado. `pnpm --filter @coringa/web exec vitest run`: verde; commit `feat(web): a mão ganha o estado barrada e explica a carta com cadeado`.

---

### Task 5: Os outros botões apagados

**Files:**
- Modify: `ui/table/EquipPanel.tsx`, `ui/screens/ReplayControls.tsx`, `ui/LookChoice.tsx`, `ui/parts.tsx`, `ui/menu/parts.tsx`, `ui/table/GameMenu.tsx`, `ui/screens/Options.tsx`, `ui/table/Modal.tsx`, `model/blocked-copy.ts`, `src/styles.css`, `ui/menu/menu.css`
- Test: `test/ui/phases.test.tsx:449`, `test/ui/replay-screen.test.tsx`, `test/ui/look-choice.test.tsx`, `test/ui/end-and-menu.test.tsx`

**Interfaces:**
- Consumes: `useBlockedTip`, `BlockedSeal`, `TileButton blocked/blockedIn` (Tarefa 3).
- Produces: `NOTHING_TO_UNDO_TEXT = 'Nada para desfazer ainda.'`, `NOTHING_TO_RESET_TEXT = 'Nada para recomeçar ainda.'`, `REPLAY_AT_START_TEXT = 'Você está no início.'`, `REPLAY_AT_END_TEXT = 'O replay chegou ao fim.'`; `Switch`/`MenuSwitch` ganham `why?: string`.

- [ ] **Step 1: Testes que falham.**
  - Equipar sem rascunho: Desfazer e Recomeçar com `aria-disabled="true"`, nome igual ao de hoje, descrição = o texto novo; o clique abre o balão e o rascunho segue vazio; com jogada em voo, `toBeDisabled()` e sem cartão.
  - Replay no primeiro passo: Início e Anterior abrem `'Você está no início.'`; no último, Próximo e Tocar abrem `'O replay chegou ao fim.'`; o foco fica no botão; saindo da ponta, o cartão some.
  - Deck Cordel: o rádio Egípcio segue `toBeDisabled()`; o clique no `label` dele abre o balão com `LOOK_LOCK_NOTE`; a linha à vista continua.
  - Movimento reduzido do sistema, no menu da partida: a chave segue `toBeDisabled()`; o clique no `label` abre `REDUCE_MOTION_SYSTEM_HINT` **dentro do `dialog`**; o 1º `{Escape}` fecha só o balão e o menu continua aberto; o 2º fecha o menu.

- [ ] **Step 2:** Rodar: falha.

- [ ] **Step 3: Implementar.**
  - `EquipPanel`: `disabled={disabled}` + `blocked={draft.length === 0 ? … : undefined}` + `blockedIn="descricao"`.
  - `ReplayControls`: o `Control` ganha `why: string | null` (o `aria-disabled` e o clique mudo continuam), com `aria-describedby`; sai o `aria-disabled:opacity-50`, entra o `data-barrado`.
  - `LookChoice` e `Switch`/`MenuSwitch`: com travado e motivo, o `label` leva `data-barrado`, os tratadores e o `BlockedSeal`; o `input` ganha `pointer-events-none`; o `disabled` nativo fica.
  - `Modal.onKeyDown`: `if (event.key !== 'Escape' || event.defaultPrevented) return;` (o cartão já tratou o Esc).
  - CSS: a face do visual A em `.menu-opcao[data-barrado]` e `.menu-chave[data-barrado]`, no lugar do hachurado e do esmaecido de `:has(:disabled)`; o texto em papel, legível (a opacidade de 45% é só do desenho).

- [ ] **Step 4:** `phases.test.tsx:449` passa a cobrar `aria-disabled`. `pnpm --filter @coringa/web exec vitest run`: verde; commit `feat(web): os outros botões apagados explicam o motivo`.

---

### Task 6: Fechamento

**Files:** `packages/web/CLAUDE.md` (um item em "Interface": botão barrado, `TipCard`, os três estados da carta, o seletor de foco; se o #39 ainda não tiver entrado, o item vai no `CLAUDE.md` da raiz), E2E em `packages/web/e2e/`

- [ ] **Step 1: Varredura.** Grep em `packages/web/test` e `packages/web/e2e` por `data-motivo`, `data-dica-marca`, `li[data-sem-jogada]`, e `toBeDisabled` de Desfazer/Recomeçar; grep em `copy.ts`, `tutorial-copy.ts` e `RULES_SECTIONS` por `cadeado`, `não aparece`, `some`. Grep em `src/ui` por `disabled=`: botão apagado fora da tabela da spec §4 entra nela e vai dito ao autor.
- [ ] **Step 2: E2E do Esc dentro do menu** (`packages/web/e2e/blocked.spec.ts`; o jsdom não simula o `cancel` nativo do `<dialog>`). Com `page.emulateMedia({ reducedMotion: 'reduce' })`, num treino: abre o menu; clica no `label` de "Reduzir movimento" (o balão aparece dentro do `dialog`); `Escape` → o balão some e o menu continua visível; `Escape` → o menu fecha. Se o menu fechar já no 1º Esc, o conserto é um `onCancel` no `Modal` que chama `preventDefault()` enquanto houver dica aberta (`currentTip() !== null`). Aqui só se escreve; rodar é no Step 5, com o aval.
- [ ] **Step 3: Fotos para o autor** (dev server): botão barrado na barra (360 × 640 e PC), o Selvagem com 7 botões a 360 px, o balão sobre a carta com cadeado, Replay, raça travada e movimento reduzido. Enviar com `SendUserFile`.
- [ ] **Step 4:** `advisor` sobre o código inteiro da branch; corrigir; `vitest run` dos pacotes mexidos.
- [ ] **Step 5: Pedir o aval do autor** para `pnpm check`, `pnpm e2e` e o rótulo `testar` no PR. Com o aval, rodar; esperado: verde. `layout.spec.ts:139` e `moment.spec.ts:108` contam cartas com cadeado **no Equipar**, onde `blockedActions` é `[]`: se ficarem verdes, não mexa; se quebrarem, é regressão a consertar no código, não ajuste de contagem. Sem o aval, o PR fica com `check` e `e2e` pulados, e dizer a ele que isso **não** conta como testado.
- [ ] **Step 6:** o item no `CLAUDE.md`; commit, push, PR para a `main`. **Merge só com o "sim" do autor** (squash). Deploy é dele.
