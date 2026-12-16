# Slot da Sorte — PR 1 (a regra) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement
> this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a quina numérica e o Slot da Sorte na engine, nos bots, no servidor e numa exibição mínima da web, com `RULES_VERSION` 18.

**Architecture:**
- A detecção da quina fica ao lado da quadra (`reevaluateQuads`) e só enfileira Slots.
- O sorteio roda num gancho único no fim de `applyAction` (`settleLuckSlots`). Isso dá "ao fim da jogada" por construção.
- A especial que pede escolha abre a fase `LUCK_SLOT`, que guarda a fase a retomar.
- O prêmio numérico é uma zona nova por jogador (`luckPrizes`), somada na base da fileira.

**Tech Stack:** TypeScript no Node ≥ 24.2 sem bundler (imports `.ts`, só sintaxe apagável), Vitest, React na web.

**Spec:** `docs/superpowers/specs/2026-12-16-slot-da-sorte-design.md`

## Global Constraints

- Mensagens, comentários e textos em pt-BR; identificadores em inglês.
- Imports relativos terminam em `.ts`; `import type` para tipos; nada de `enum`, `namespace` ou parameter properties.
- Sem a chave `luckSlot` (replays antigos e salas em andamento no deploy), o comportamento é idêntico ao de hoje.
- Campos novos de estado são **opcionais** (`?`), como `defending?` e `numericResurrectionProgress?`. O Durable Object guarda
  `GameState` entre deploys, e uma sala antiga não tem os campos.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Regra, lógica e servidor pedem `pnpm check`.
- Branch `feat/slot-da-sorte`, já criada no worktree `.claude/worktrees/slot-da-sorte`. Os comandos rodam a partir dele.
- O PR 1 não tem roleta nem `spin`: a cena do Slot dura `SLOT_MOMENT_MS = 1_600`.
- **Cada commit fica verde.** O hook de commit roda o check completo para a engine. Por isso `luckSlot: true` só entra no
  `DEFAULT_CONFIG` na Task 4, junto com a regravação das partidas de referência. Até lá, os testes novos ligam a chave pela config do
  cenário, e a visão só expõe `luckPrizes` com a chave ligada, sem mudar os snapshots.
- Todo evento novo entra também na §2.5 de `docs/superpowers/specs/2026-10-15-jogo-coringa-regras-motor-design.md`. O
  `spec-events.test.ts` exige a mesma lista.

## Review Focus

1. **Cartas conservadas:** o prêmio preso e a especial da fase `LUCK_SLOT` estão fora de toda pilha conhecida. `allCards` e os testes
   de propriedade precisam contá-las, ou a conservação quebra (Task 4).
2. **Janela da Ressurreição sem jogada:** o Slot pode levar a única numérica elegível do cemitério depois de a janela abrir. A janela
   tem de fechar sozinha (Task 2).
3. **Prévia do Equipar sem o prêmio:** `web/src/model/equip.ts:112` monta `attackPower({ attackRow, attackBuffs })` à mão e perderia o
   prêmio. Todo literal assim precisa passar `luckPrizes` (Task 7).
4. **K sorteado fora do turno de Ataque**, na revelação do Equipar: a reação precisa voltar à fase certa (`ORDER_CHOICE`, `EQUIP` ou a
   janela da Ressurreição), não a `ATTACK_MAIN` (Task 3).
5. **Sala antiga no deploy**, com estado sem `luckPrizes` nem `quinas` e config sem `luckSlot`: nada pode ler esses campos sem
   `?? []` (Tasks 1 e 5).

---

### Task 1: Quina, prêmio e a conta

**Files:**
- Create: `packages/engine/src/luck-slot.ts`
- Modify: `packages/engine/src/types.ts`, `packages/engine/src/config.ts`, `packages/engine/src/quads.ts`,
  `packages/engine/src/combat.ts`, `packages/engine/src/create-game.ts`, `packages/engine/src/view.ts`,
  `packages/engine/src/index.ts`, `packages/engine/test/helpers.ts`, §2.5 da spec do motor
- Test: `packages/engine/test/luck-slot.test.ts`

**Interfaces:**
- Produces, em `types.ts`:
  - `RulesConfig.luckSlot?: boolean`;
  - `interface LuckPrize { row: RowName; value: Rank; card: NumCard }`;
  - `interface LuckTicket { player: PlayerId; row: RowName; value: Rank }`;
  - `PlayerState.quinas?: Quad[]` e `PlayerState.luckPrizes?: LuckPrize[]`;
  - `GameState.luckQueue?: LuckTicket[]`;
  - `PublicPlayer.luckPrizes?: LuckPrize[]`, que o `viewFor` só preenche com `s.config.luckSlot === true` (com `?? []`);
  - `AttackSide.luckPrizes?` e `DefenseSide.luckPrizes?`, ambos `readonly LuckPrize[]`;
  - eventos `LuckPrizeLost { player: PlayerId; row: RowName; value: Rank; card: NumCard }`.
- Produces, em `luck-slot.ts`:
  - `quinaValues(cards: readonly NumCard[]): Rank[]`;
  - `currentQuinas(p: Pick<PlayerState, 'attackRow' | 'defenseRow'>): Quad[]`;
  - `luckBonus(prizes: readonly LuckPrize[] | undefined, row: RowName, cards: readonly NumCard[]): number`. Soma só o prêmio da
    fileira `row` cujo `value` está em `quinaValues(cards)`. Assim a conta fica certa mesmo num estado ainda não reavaliado: a prévia do
    Equipar que desmonta a quina e as vistas;
  - `reevaluateQuinas(s: GameState, p: PlayerState, ev: GameEvent[]): void`.

- [ ] **Step 1: Escrever os testes que falham** em `luck-slot.test.ts`, com `setup` e `config: { luckSlot: true }`:
  - `quinaValues([7,7,7,7,7,3])` → `[7]`; `quinaValues([7,7,7,7])` → `[]`;
  - **'a quina nova entra na fila e a sexta igual não'**, chamando `reevaluateQuinas` direto num estado montado:
    - P1 com Ataque `[7,7,7,7,7]` e `quinas` vazio → `s.luckQueue` = `[{ player: P1, row: 'ATK', value: 7 }]`;
    - chamado de novo sem mudança, a fila não cresce;
    - com um sexto 7 empurrado na fileira e chamado de novo, a fila continua com um ticket.
  - **'o prêmio soma antes dos J'**:
    - P1 com Ataque `[7,7,7,7,7]`, 2 J e `luckPrizes = [{ row: 'ATK', value: 7, card: <um 9 tirado do monte> }]`;
    - `attackPower(player(s, P1))` = `(35 + 7 + 9) × 3 = 153`.
  - **'o prêmio da Defesa soma antes do Defender e dos Q'**:
    - Defesa `[5,5,5,5,5]`, 1 Q, `defending: true` e prêmio 6;
    - `defensePower` = `(25 + 5 + 6) × 2 × 2 = 144`.
  - **'a quina desfeita devolve o prêmio ao cemitério, sem cura'**:
    - P1 com Defesa `[5,5,5,5,5]`, 2 K na Guarda, prêmio 6 e `quinas` em dia;
    - tira um 5 da fileira e chama `reevaluateQuinas`;
    - o 6 está em `s.graveyard`, `luckPrizes` vazio, evento `LuckPrizeLost` e nenhum `Healed`.
  - **'sem a chave, nada muda'**: o mesmo cenário de formação com `luckSlot: false` não cria `luckQueue` nem `quinas`, e `viewFor` não
    tem `luckPrizes`.
  - **'o prêmio de uma quina que já não existe não soma'**: `luckBonus` com prêmio 9 em `ATK:7` e a fileira `[7,7,7,7]` → `0`.
  - **'a Devastação desfaz a quina e devolve o prêmio'**: P2 com Ataque `[7,7,7,7,7]`, prêmio 9 e `quinas` em dia. P1 lança a
    Devastação no Ataque de P2 e P2 passa → o 9 está no cemitério e há `LuckPrizeLost`.
- [ ] **Step 2:** `pnpm --filter @coringa/engine exec vitest run test/luck-slot.test.ts`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 3: Implementar.**
  - `reevaluateQuinas` compara `p.quinas ?? []` com `currentQuinas(p)`, com a mesma chave `row:value` das quadras:
    - quina nova: `luckQueue` recebe o ticket. A ordem é ATK antes de DEF, porque `currentQuinas` percorre `['ATK','DEF']`;
    - quina desfeita: o prêmio dela vai para `toGraveyard`, com o evento `LuckPrizeLost`.
  - `reevaluateQuads` chama `reevaluateQuinas` no fim, só com `s.config.luckSlot === true`.
  - `attackBase` e `defenseBase` somam `luckBonus(p.luckPrizes, 'ATK', p.attackRow)` e o equivalente da Defesa.
  - Confira que todo lugar que muda uma fileira chama `reevaluateQuads` depois: os `pop` do Equipar (`equip.ts:134` e `:138`, reavaliados
    na revelação), os `splice` do ataque (`combat.ts:165` e `:172`, reavaliados em `:182`), a Devastação (`devastateRow`, `main.ts:199`),
    o Roubo (`main.ts:250`) e a troca da Ressurreição. Se achar um caminho sem a chamada, acrescente-a.
  - `createGame` não precisa iniciar os campos; tudo lê com `?? []`.
  - `viewFor` expõe `luckPrizes` dos dois jogadores.
  - `helpers.setup` zera `luckPrizes` e calcula `quinas` como faz com `quads`.
  - `allCards` passa a incluir `...(p.luckPrizes ?? []).map((x) => x.card)`.
- [ ] **Step 4:** o mesmo comando. Esperado: PASS. Depois `pnpm --filter @coringa/engine exec vitest run`. Esperado: PASS, com as
  partidas de referência intactas, porque a chave ainda está desligada no padrão.
- [ ] **Step 5: Commit** `feat(engine): quina numérica e o prêmio do Slot na conta`.

### Task 2: O sorteio

**Files:**
- Modify: `packages/engine/src/luck-slot.ts`, `packages/engine/src/apply-action.ts`, `packages/engine/src/actions/equip.ts`,
  `packages/engine/src/types.ts`, §2.5 da spec do motor
- Test: `packages/engine/test/luck-slot.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `luckPool(s: GameState, p: PlayerState): Card[]`;
  - `settleLuckSlots(s: GameState, ev: GameEvent[]): void`;
  - `orderLuckQueue(s: GameState): void`;
  - eventos `LuckSlotDrawn { player: PlayerId; row: RowName; value: Rank; card: Card; pool: string[] }` e
    `LuckSlotEmpty { player: PlayerId; row: RowName; value: Rank }`.

- [ ] **Step 1: Escrever os testes que falham:**
  - **'a numérica sorteada sai do cemitério e fica presa'**:
    - Ataque `[7,7,7,7]`, `resurrections` válidas como em `withQuad` de `mausoleum.test.ts`, cemitério `[7, 9]`, `RESURRECT` do 7 para
      `ATK`;
    - o 9 sai do cemitério e vai para `luckPrizes`;
    - o último evento é `LuckSlotDrawn`;
    - `LuckSlotDrawn.pool` = `[id do 9]`. A pool tem uma carta só, então o sorteio é determinístico.
  - **'sem Mausoléu, especial não entra'**: cemitério `[7, 'Q']` → `LuckSlotEmpty`, fila vazia, Q no cemitério.
  - **'com o Mausoléu do dono, especial entra; o do oponente não'**: `temporaryMausoleumThroughRound` em P1 → a Q entra no pool; o
    mesmo só em P2 → `LuckSlotEmpty`.
  - **'funciona durante a trava'**: `collectionBlockedThroughRound` de P1 = round + 2. A quina formada por Roubo (`STEAL` de um 7 do
    oponente para o Ataque) sorteia mesmo assim, e a trava não muda.
  - **'não conta coleta'**: `numericResurrectionProgress` igual antes e depois do sorteio.
  - **'S+ que forma quina sorteia depois da especial escolhida'**:
    - P1 dono do Mausoléu, Ataque `[7,7,7,7]`, cemitério `[7, 'J']`;
    - `RESURRECT_PLUS` com o 7 em `ATK` e o J;
    - o J vai aos Bônus e o Slot dá `LuckSlotEmpty`, porque o J já saiu do pool.
  - **'Equipar: todos os Slots antes da Ressurreição, iniciativa primeiro'**:
    - revelação em que P2 (sem iniciativa) e P1 formam quina;
    - os `LuckSlotDrawn` saem P1 e depois P2, antes de a fase `RESURRECTION` aceitar jogada.
  - **'a janela da Ressurreição fecha se o Slot levou a última numérica'**: revelação com quadra + quina nova e uma única numérica no
    cemitério → depois do passo, a fase não é `RESURRECTION` de quem ficou sem jogada.
  - **'Slot na fila com a quina desfeita é cancelado'**: monte `luckQueue` com um ticket cuja quina não existe mais e chame
    `settleLuckSlots` → nenhum evento, fila vazia.
- [ ] **Step 2:** rodar o arquivo. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - **`luckPool`:** as numéricas do cemitério, mais as especiais se `ownsMausoleum(s, p)`, na ordem do cemitério.
  - **`settleLuckSlots`**, enquanto `s.luckQueue` tiver itens e a fase for `ATTACK_MAIN`, `RESURRECTION`, `ORDER_CHOICE` ou `EQUIP`:
    - tira o primeiro ticket; se a quina dele já não está em `p.quinas`, segue para o próximo;
    - com pool vazio, emite `LuckSlotEmpty`;
    - senão sorteia `pool[nextInt(s.rng, pool.length)]`, remove a carta do cemitério e emite `LuckSlotDrawn`;
    - se a carta for numérica, vai para `p.luckPrizes`;
    - se for especial, chama `resolveLuckSpecial` (Task 3; até lá, a especial volta ao cemitério);
    - **antes de sair**, se a fase for `RESURRECTION` sem `source` e `!hasResurrectPlay`, chama `advanceResurrection`.
  - **`applyAction`:** chama `settleLuckSlots(s, ev)` depois de `applySystem` ou `applyPlayer`, se `s.config.luckSlot === true`.
  - **`equip.ts`, na revelação:** depois do laço `reevaluateQuads`, `orderLuckQueue(s)`, uma ordenação estável que põe os tickets de
    `s.initiative` primeiro.
- [ ] **Step 4:** rodar o arquivo. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(engine): o sorteio do Slot da Sorte no fim da jogada`.

### Task 3: A especial sorteada

**Files:**
- Modify: `packages/engine/src/luck-slot.ts`, `packages/engine/src/actions/resurrection.ts`, `packages/engine/src/actions/main.ts`,
  `packages/engine/src/flow.ts`, `packages/engine/src/actions/reaction.ts`, `packages/engine/src/apply-action.ts`,
  `packages/engine/src/legal-actions.ts`, `packages/engine/src/types.ts`, `packages/engine/src/acting.ts`, §2.5 da spec do motor
- Test: `packages/engine/test/luck-slot.test.ts`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `Phase` ganha `{ kind: 'LUCK_SLOT'; player: PlayerId; card: SpecialCard; resume: Phase }`;
  - a fase `REACTION` ganha `luckResume?: Phase`;
  - `Action` ganha `{ type: 'USE_LUCK_SPECIAL'; special: SpecialResurrectionChoice }`. O `cardId` tem de ser o da carta sorteada;
  - evento `LuckSpecialUsed { player: PlayerId; card: SpecialCard; role: ResurrectionRole; outcome: 'EQUIPPED' | 'USED' | 'RETURNED' }`;
  - `resolveLuckSpecial(s, p, card, ev)`, `useLuckSpecial(s, playerId, special, ev)` e `timeoutLuckSlot(s, ev)`, todas `void`;
  - em `resurrection.ts`: `applyCollectedSpecial(s, p, card, choice, ev, report: (role: ResurrectionRole, outcome: 'EQUIPPED' | 'USED' | 'RETURNED') => void): void`.
    É o miolo atual de `collectSpecial`, sem `takeFromGraveyard`. `collectSpecial` passa a chamá-la com um `report` que emite
    `SpecialResurrected`;
  - `equipGuard(s, p, cards, ev, luckResume?: Phase)` e `openReaction(..., devastation?, luckResume?: Phase)`.

- [ ] **Step 1: Escrever os testes que falham** (dono com Mausoléu e pool de uma especial):
  - **J com Bônus livres:** vai para `attackBuffs`, com `LuckSpecialUsed` `EQUIPPED`, e não marca `turnBuffs.J`;
  - **Q com 4 Q:** `RETURNED`, e a carta volta ao cemitério;
  - **4ª Q:** liga `absoluteDefense`;
  - **K no turno de Ataque:** vai à Guarda e abre `REACTION` `K_PLAYED` do oponente. No `PASS`, volta a `ATTACK_MAIN` de P1;
  - **K na revelação do Equipar, com a fase seguinte `ORDER_CHOICE`:** no `PASS` da reação, a fase volta a `ORDER_CHOICE`;
  - **K que completa a Exódia:** o `PASS` termina a partida em `EXODIA`;
  - **Ás sem alvo:** `RETURNED`, sem fase nova;
  - **Ás com alvo:**
    - a fase vira `LUCK_SLOT` com `resume` = a fase anterior;
    - `legalActions` lista um `USE_LUCK_SPECIAL` por jogada de `resurrectionAceActions`;
    - aplicar uma Armadilha restaura `resume`;
    - `actErr` com o `cardId` de outra carta → `INVALID_CARD`;
  - **Selvagem:** abre `LUCK_SLOT` com escolhas `wildAs` J, Q e A;
  - **TIMEOUT em `LUCK_SLOT`:** a carta volta ao cemitério (`RETURNED`) e a fase volta a `resume`;
  - **Fila depois da escolha:** duas quinas na mesma jogada e a primeira sorteia Ás com alvo. Depois do `USE_LUCK_SPECIAL`, o segundo
    Slot sorteia no mesmo passo.
- [ ] **Step 2:** rodar. Esperado: FAIL.
- [ ] **Step 3: Implementar `resolveLuckSpecial` e o resto.**
  - **`resolveLuckSpecial`:**
    - J, Q, ou Ás sem alvo: `applyCollectedSpecial` com `choice = { cardId }`;
    - K: `equipGuard(..., luckResume = s.phase)` e `LuckSpecialUsed` `EQUIPPED`;
    - Ás com alvo ou Selvagem: `s.phase = { kind: 'LUCK_SLOT', player, card, resume: s.phase }`.
  - **`useLuckSpecial`:** confere a fase e o dono, restaura `resume` e chama `applyCollectedSpecial`. O Selvagem como K é recusado,
    como hoje.
  - **`continueAfterReaction`:** um ramo `K_PLAYED && phase.luckResume`, logo **depois** do ramo da Exódia e **antes** do ramo
    `resurrection`, restaura `luckResume` sem `advanceResurrection`.
  - **`applySystem`:** `TIMEOUT` em `LUCK_SLOT` chama `timeoutLuckSlot`.
  - **`applyPlayer`:** `USE_LUCK_SPECIAL` chama `useLuckSpecial`.
  - **`legalActions`, em `LUCK_SLOT`:** só para o dono, as escolhas de `specialResurrectionChoices([card], opponent)`, cada uma
    embrulhada em `USE_LUCK_SPECIAL`.
  - **`acting.ts`:** em `LUCK_SLOT`, quem age é `phase.player`. Sem isso, o servidor, a sala local e o bot não sabem de quem é a vez,
    e a partida espera até o TIMEOUT. Teste: o ator de uma fase `LUCK_SLOT` é o dono.
  - **`settleLuckSlots`** já para quando a fase é `LUCK_SLOT` ou `REACTION`, porque elas não estão na lista da Task 2.
  - **`allCards`** (helpers) inclui `s.phase.card` quando a fase é `LUCK_SLOT`.
- [ ] **Step 4:** rodar. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(engine): a especial do Slot usada na hora`.

### Task 4: Invariantes, partidas de referência e `RULES_VERSION` 18

**Files:**
- Modify: `packages/engine/src/config.ts`, `packages/engine/test/invariants.ts`, `packages/engine/src/version.ts`,
  `packages/engine/test/rules-version.test.ts`, `packages/engine/test/fixtures/golden-replays.json`,
  `packages/engine/test/__snapshots__/golden/*`

- [ ] **Step 0:** `luckSlot: true` no `DEFAULT_CONFIG`, com um comentário de uma linha (regras 18, spec
  2026-12-16-slot-da-sorte-design.md). A partir daqui, os testes de propriedade passam a exercitar o Slot.
- [ ] **Step 1:** em `checkInvariants`, acrescentar: a fase `LUCK_SLOT` só existe com ao menos um `USE_LUCK_SPECIAL` legal; e todo
  `luckPrizes` aponta para uma quina presente em `currentQuinas`.
- [ ] **Step 2:** `pnpm --filter @coringa/engine exec vitest run test/properties.test.ts test/biased.test.ts`. Esperado: PASS. Se falhar,
  a causa está nas Tasks 1 a 3: corrija lá, sem relaxar o invariante.
- [ ] **Step 3:** `pnpm --filter @coringa/sim record-golden`. Depois `pnpm --filter @coringa/engine exec vitest run -u`. Revise o diff
  dos snapshots: só podem mudar partidas em que aparece `LuckSlotDrawn`, `LuckSlotEmpty` ou `LuckPrizeLost`. Anote quais mudaram.
- [ ] **Step 4:** `RULES_VERSION = 18` e a linha nova em `RULES_DIGESTS`. `pnpm --filter @coringa/engine exec vitest run`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(engine): regras 18 — Slot da Sorte` (nome da regra e das partidas que mudaram no corpo).

### Task 5: Protocolo e servidor

**Files:**
- Modify: `packages/protocol/src/scenes.ts`, `packages/protocol/src/schemas.ts`, `packages/protocol/src/messages.ts`,
  `packages/server/src/core/timers.ts`, `packages/server/src/core/timing.ts`, `packages/server/src/core/epoch.ts`,
  `packages/server/test/core/harness.ts` (se ele conta cartas)
- Test: `packages/protocol/test/scenes.test.ts`, `packages/server/test/core/timers.test.ts`

- [ ] **Step 1: Escrever os testes que falham:**
  - `sceneAllowanceMs([{ type: 'LuckSlotDrawn' }])` = `1_600` (`SLOT_MOMENT_MS`, exportado de `scenes.ts`).
  - Em `timers.test.ts`:
    - `LUCK_SLOT` aberto a partir de `ATTACK_MAIN` com 12 s restantes ganha `TIMERS.luckSlotMs` = `15_000`;
    - ao voltar a `ATTACK_MAIN` (sem `TurnStarted`), o turno retoma os 12 s;
    - o `TIMEOUT` de `LUCK_SLOT` leva ao `resume`.
- [ ] **Step 2:** `pnpm --filter @coringa/protocol exec vitest run` e `pnpm --filter @coringa/server exec vitest run test/core`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - `SCENE_MS.LuckSlotDrawn = SLOT_MOMENT_MS`.
  - `schemas.ts`: o esquema `zod` aceita `USE_LUCK_SPECIAL` com o mesmo `resurrectSpecial` do `RESURRECT_PLUS`. Sem isso, o servidor
    recusa a ação. Teste no `protocol`: a ação válida passa e uma com campo a mais é recusada.
  - `messages.ts`: `DeadlineKind` ganha `'LUCK_SLOT'`. `epoch.ts` e o mapeamento da fase para o prazo tratam a fase nova.
  - `TIMERS.luckSlotMs = 15_000`.
  - Em `schedulePhase`, o caso `LUCK_SLOT`: guarda `pausedTurnMs` quando `prev.phase.kind === 'ATTACK_MAIN'`, como a coleta da fusão.
  - Os `switch` exaustivos que o `tsc` apontar recebem o caso.
  - Se `harness.ts` ou `properties.test.ts` do servidor contam cartas, incluem `luckPrizes` e a carta de `LUCK_SLOT`.
- [ ] **Step 4:** os mesmos comandos. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(server): prazo e folga do Slot da Sorte`.

### Task 6: Bots

**Files:**
- Modify: `packages/sim/src/bots/greedy.ts`, `packages/sim/src/bots/hard.ts`, `packages/sim/src/bots/turtle.ts`, os demais que o `tsc`
  apontar; `packages/sim/src/play/text.ts` e `packages/sim/src/play/board.ts`, para o jogo no terminal
- Test: `packages/sim/test/greedy.test.ts`

- [ ] **Step 1: Escrever o teste que falha:** **'greedy escolhe a melhor jogada do Ás sorteado'**. Em `LUCK_SLOT` com um Ás, o greedy
  devolve a Armadilha de maior `targetValue`.
- [ ] **Step 2:** `pnpm --filter @coringa/sim exec vitest run test/greedy.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - Tirar `specialGain` de dentro de `bestMausoleum` para o nível do módulo, com a mesma assinatura e `view` como parâmetro.
  - O `greedyBot`, em `LUCK_SLOT`, devolve o `USE_LUCK_SPECIAL` de maior `specialGain(action.special)`.
  - `hard.ts`: `horizon.LUCK_SLOT` igual ao de `RESURRECTION`.
  - Terminal: uma linha "Slot da Sorte: saiu {carta} (+{valor} no Ataque/na Defesa)" e o prêmio ao lado da fileira.
- [ ] **Step 4:** `pnpm --filter @coringa/sim exec vitest run`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(sim): os bots usam a especial do Slot`.
- [ ] **Step 6:** `pnpm sim:dificil --recomecar` e `pnpm sim:calibrate`, com os relatórios commitados.
  - Se o portão do Difícil **cair**: **pare e pergunte ao autor**, sem ajustar o bot.

### Task 7: Web mínima

**Files:**
- Modify:
  - `packages/web/src/model/equip.ts`, `packages/web/src/model/plays.ts`;
  - `packages/web/src/model/copy.ts`, `packages/web/src/model/timeline.ts`;
  - `packages/web/src/ui/table/Row.tsx`, `packages/web/src/ui/table/PlayTable.tsx`, `packages/web/src/ui/table/GraveyardDialog.tsx`;
  - `packages/web/src/model/local-room.ts`;
  - as cópias de regra e guia (`specials-guide-copy.ts`, `rules-copy` e o que o teste de regras listar).
- Test: `packages/web/test/ui/luck-slot.test.tsx`, `packages/web/test/model/equip.test.ts` (ou o teste da prévia que já exista)

- [ ] **Step 1: Escrever os testes que falham:**
  - **'a prévia do Equipar soma o prêmio'**: `view.self.luckPrizes` com prêmio 9 na quina do Ataque → o total previsto inclui o 9.
  - **'a fileira mostra a carta presa e o +X'**: `Row` com quina e prêmio 9 mostra "+9" e o nome da carta, para o dono e para o oponente.
  - **'LuckSlotDrawn vira um momento com o texto'**: o texto contém "Slot da Sorte" e a carta, para os dois lados.
  - **'LUCK_SLOT abre a escolha da especial'**: com um Ás sorteado, a mesa mostra a escolha de alvos (reusando o `SpecialPicker`) e
    envia `USE_LUCK_SPECIAL`.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/ui/luck-slot.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - Todo literal `attackPower({…})`, `defensePower({…})`, `attackBase({…})` e `defenseBase({…})` na web passa `luckPrizes` (achar
    com `rg "(attack|defense)(Power|Base)\(\{" packages/web/src`).
  - `Row` mostra a carta presa, pequena, e o selo "+X" junto do total.
  - `LuckSlotDrawn` e `LuckSlotEmpty` entram como momento na linha do tempo, com `SLOT_MOMENT_MS`, e com texto em `copy.ts`:
    - sorteio: "Slot da Sorte: {nome} tirou {carta}";
    - prêmio: "+{valor} no Ataque" ou "+{valor} na Defesa";
    - cemitério vazio: "Slot da Sorte: o cemitério não tem carta para sortear".
  - `PlayTable`, na fase `LUCK_SLOT` do jogador, abre o `SpecialPicker` com as escolhas de `legalActions`.
  - **A pilha da mesa e a linha do tempo:** `LuckSlotDrawn` é uma saída do cemitério e `LuckPrizeLost` é uma entrada. Confira em
    `timeline.ts`, `pile.ts` e `Leaving.tsx` se a contagem ou o voo das cartas é montado a partir dos eventos. Se for, trate os dois.
    Teste: depois de um `LuckSlotDrawn`, o número da pilha mostrado é o do `view.graveyard`.
  - A sala local trata a fase nova como as outras: TIMEOUT e o bot decidindo.
  - As cópias de regra e guia ganham a seção do Slot.
- [ ] **Step 4:** `pnpm --filter @coringa/web exec vitest run`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(web): o Slot da Sorte na mesa, sem a roleta`.

### Task 8: Documento de regras e portão final

**Files:**
- Modify: `docs/JOGO-DO-CORINGA-4.0.md`

- [ ] **Step 1:** acrescentar a seção 11.8 com os itens 1 a 8 de "A regra" da spec, e o exemplo.
- [ ] **Step 2:** `pnpm check`. Esperado: verde.
- [ ] **Step 3:** `pnpm e2e`. Esperado: verde.
- [ ] **Step 4:** revisar a mudança com o advisor antes do push. Corrigir o que ele apontar.
- [ ] **Step 5: Commit** `docs: regra 11.8, o Slot da Sorte`.
- [ ] **Step 6:** pedir ao autor a autorização para o push e o PR para a `main`. O corpo do PR diz que a roleta vem no PR 2.
