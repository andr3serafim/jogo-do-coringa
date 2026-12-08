# Regras 16: Reflect quebra os Q e Defender — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Reflect passa a quebrar todas as Q de quem atacou (1 K segura o dano devolvido; o Ataque Absoluto fura todos), e "Atacar em
segundo" vira Defender (DEF base × 2 × (1 + nQ), sem turno e sem reações na rodada).

**Architecture:** Duas chaves novas no `RulesConfig` (`reflectBreaksDefenseBuffs`, `defendChoice`), ligadas no `DEFAULT_CONFIG`; sem elas,
o motor faz o de hoje (replays antigos). A conta mora em `previewBetween`/`defensePower`, que motor, bots e mesa já compartilham. Defender é
a ação nova `DEFEND` e a marca `PlayerState.defending`.

**Tech Stack:** TypeScript em Node ≥ 24.2 (type stripping, só sintaxe apagável), Vitest, Zod (protocolo), React (web), pnpm.

**Spec:** `docs/superpowers/specs/2026-12-08-reflect-quebra-q-e-defender-design.md`

## Global Constraints

- Imports relativos terminam em `.ts`; `import type` para tipos; nada de `enum`, `namespace` ou parameter properties.
- Mensagens, comentários e textos em pt-BR; identificadores em inglês.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Mudança de motor pede `pnpm check`.
- Sem worktrees: tudo na branch `regras/reflect-quebra-q-defender`.
- Testes atuais que codificam a regra antiga fixam a chave em `false` (não mudam de expectativa); a regra nova ganha testes próprios.
- Campos novos de estado são opcionais (`defending?: boolean`) para os estados e replays gravados antes.

## Review Focus

1. Reflect com Ataque Absoluto **e** dano devolvido 0: nenhum K quebra, as Q quebram e o J do Absoluto ainda é gasto. (Task 1, teste
   `absoluto com dano 0`.)
2. Quem defende com o escudo da Defesa Absoluta: o escudo continua imune (salvo Ataque Absoluto) e acaba depois do ataque; o dobro não
   atrapalha. (Task 2, teste `defender com escudo`.)
3. Oponente de quem defende com o Ataque vazio: encerra o turno sem ataque e a rodada acaba (sem segundo turno, sem travar). (Task 2.)
4. K jogado pelo oponente com 4 K na Guarda enquanto o outro defende: o Exódia acontece sem janela. (Task 2.)
5. Replays/estados antigos sem `defending` e sem as chaves: as partidas de referência das configs antigas não mudam. (Task 5, golden.)

---

### Task 1: O Reflect quebra os Q (motor)

**Files:**
- Modify: `packages/engine/src/types.ts` (`RulesConfig.reflectBreaksDefenseBuffs?: boolean`; evento `DefenseBuffsBroken`)
- Modify: `packages/engine/src/config.ts` (`DEFAULT_CONFIG.reflectBreaksDefenseBuffs: true`, com comentário; validação booleana se
  as outras chaves booleanas forem validadas lá)
- Modify: `packages/engine/src/preview.ts` (`AttackPreview.breaks.attackerDefenseBuffs`; ramo do Reflect)
- Modify: `packages/engine/src/combat.ts` (`resolveAttack`, ramo `REFLECTED`)
- Test: `packages/engine/test/reflect-breaks-q.test.ts` (novo); `reflect.test.ts`, `combat.test.ts`, `preview.test.ts` e os outros
  que falharem por codificar a regra antiga passam a fixar `reflectBreaksDefenseBuffs: false` no `setup({ config })`

**Interfaces:**
- Produces: `AttackPreview.breaks: { defenderGuard: number; attackerGuard: number; attackerDefenseBuffs: number }` (o novo campo é 0 fora
  do Reflect novo); evento `{ type: 'DefenseBuffsBroken'; player: PlayerId; cards: SpecialCard[] }`.

- [ ] **Step 1: Escrever os testes que falham** em `reflect-breaks-q.test.ts`, reusando o `attacked()`/`reflectOf()` do `reflect.test.ts`
  (copie os dois helpers). Exemplo da spec: P2 ataca com `attack: [8, 6], attackBuffs: ['J']`, `defense: [5, 4, 3], defenseBuffs: ['Q','Q'],
  guard: 1`; P1 reflete e P2 passa.
  - `as Q quebram e 1 K segura`: eventos contêm `DefenseBuffsBroken` com 2 cartas de P2, `GuardBroken` com 1 carta, `ReflectTriggered`
    com `damage: 0`; `player(P2).hp` igual ao inicial; `defenseBuffs` e `guard` de P2 vazios.
  - `sem K, leva o dano e perde as Q`: mesmo cenário com `guard: 0` → `ReflectTriggered.damage === 16`, hp − 16, Q vazias.
  - `com 2 K, só 1 quebra`: `guard: 2` → sobra 1 K, dano 0.
  - `dano devolvido 0: as Q quebram, nenhum K`: ATK ≤ DEF base (ex.: `attack: [2]`, `defense: [9]`, `guard: 1`, 1 Q) → Q vazias, K fica.
  - `Ataque Absoluto fura todos os K`: `attackBuffs: ['J','J','J','J'], guard: 2` → os 2 K quebram, dano = ATK − DEF base, Q quebram,
    `BuffRemoved` com 1 J.
  - `absoluto com dano 0`: absoluto, ATK ≤ DEF base, `guard: 2` → nenhum K quebra, Q quebram, `BuffRemoved` com 1 J.
  - `escudo anula`: P2 com `absoluteDefense: true` e 4 Q → nada quebra, dano 0 (igual a hoje).
  - `prévia = motor`: `previewBetween(P2, P1 com reflect, config).breaks` dá `{ attackerDefenseBuffs: 2, attackerGuard: 1, defenderGuard: 0 }`
    e `reflected: 0` no exemplo.
  - `sem a chave, a regra 7`: `config: { reflectBreaksDefenseBuffs: false }` → todos os K quebram, Q ficam, dano 16 (regressão).
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/engine exec vitest run test/reflect-breaks-q.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Em `previewBetween`, ramo `defender.reflect`, com `config.reflectBreaksDefenseBuffs === true` (o `Pick` do
  config ganha a chave): fora do escudo, `attackerDefenseBuffs = attacker.defenseBuffs.length`; `net = max(0, attack − defenseBase)`;
  absoluto → `attackerGuard = guard.length`, `reflected = net`; senão, `net > 0 && guard > 0` → `attackerGuard = 1`, `reflected = 0`;
  senão `reflected = net`. `CombatSide.defenseBuffs` já existe. Em `resolveAttack`, ramo `REFLECTED`: `splice` das Q
  (`breaks.attackerDefenseBuffs`) ao cemitério com `DefenseBuffsBroken` (só se > 0), depois `breakGuards`, cartas do Reflect,
  `ReflectTriggered`, `loseHp`.
- [ ] **Step 4: Rodar a suíte do motor:** `pnpm --filter @coringa/engine exec vitest run`. Os testes antigos que falharem por esperar a
  regra 7 ganham `reflectBreaksDefenseBuffs: false` no config; os golden snapshots ficam para a Task 5 (se falharem aqui, só anote).
- [ ] **Step 5: Commit** `feat(engine): o Reflect quebra os Q de quem atacou e 1 K segura o dano (regras 16)`.

### Task 2: Defender (motor e protocolo)

**Files:**
- Modify: `packages/engine/src/types.ts` (`RulesConfig.defendChoice?: boolean`; `PlayerState.defending?: boolean`;
  `PublicPlayer.defending?: boolean`; `Action` `{ type: 'DEFEND' }`; `OrderChosen.defend?: true`)
- Modify: `packages/engine/src/config.ts` (`defendChoice: true` no padrão)
- Modify: `packages/engine/src/combat.ts` (`DefenseSide.defending?: boolean`; `defensePower` dobra a base)
- Modify: `packages/engine/src/preview.ts` (só tipos, se preciso)
- Modify: `packages/engine/src/view.ts` (copia `defending`), `create-game.ts` (não precisa: opcional)
- Modify: `packages/engine/src/actions/order.ts` (`handleDefend`), `apply-action.ts` (despacha `DEFEND`), `legal-actions.ts`
  (`ORDER_CHOICE`), `acting.ts` se ele listar ações por fase
- Modify: `packages/engine/src/flow.ts` (`endTurn`, `endAttackRound`, `openReaction`)
- Modify: `packages/engine/src/actions/reaction.ts` (extrair a continuação do passe)
- Modify: `packages/protocol/src/schemas.ts` (`z.strictObject({ type: z.literal('DEFEND') })`)
- Test: `packages/engine/test/defend.test.ts` (novo); `legal-actions.test.ts`/`turn-flow.test.ts` e outros que esperam as duas
  `CHOOSE_ORDER` fixam `defendChoice: false`; `packages/protocol/test/schemas.test.ts` (aceita `DEFEND`)

**Interfaces:**
- Consumes: nada da Task 1.
- Produces: `Action { type: 'DEFEND' }`; `PlayerState.defending?: boolean` e `PublicPlayer.defending?: boolean`;
  `DefenseSide { defenseRow; defenseBuffs; defending?: boolean }`; `OrderChosen { …; first: false; defend: true }`;
  `defensePower(p: DefenseSide): number` = `defenseBase(p) × (p.defending ? 2 : 1) × (1 + nQ)`.

- [ ] **Step 1: Testes que falham** em `defend.test.ts` (estado em `ORDER_CHOICE` de P1 com a iniciativa via `setup({ phase: { kind:
  'ORDER_CHOICE', player: P1 }, initiative: P1, roundKind: 'ATTACK' })`):
  - `legais`: `legalActions` de P1 = `[CHOOSE_ORDER first:true, DEFEND]`; com `defendChoice: false`, as duas `CHOOSE_ORDER`.
  - `DEFEND recusado sem a chave` → `INVALID_ACTION`; `de quem não tem a iniciativa` → `NOT_YOUR_TURN`.
  - `começa o turno do oponente`: após `DEFEND`, `phase = ATTACK_MAIN de P2`, `turnOrder = [P2, P1]`, `player(P1).defending === true`,
    evento `OrderChosen { player: P1, first: false, defend: true, turnOrder: [P2, P1] }`.
  - `DEF dobrada`: P1 `defense: [10, 20]`, 2 Q; `defensePower(player(P1)) === 180`; P2 ataca com ATK 200 → `DamageDealt.defense === 180`,
    `damage === 20`.
  - `sem janela no ataque`: após `DECLARE_ATTACK` de P2, nenhum `ReactionWindowOpened`; o ataque já resolveu (`DamageDealt` nos eventos) e
    a rodada acabou (`InitiativeDecided`, `RoundStarted` de Equipar), sem `TurnStarted` de P1.
  - `iniciativa`: dano > 0 → iniciativa vai a P2; dano 0 (DEF ≥ ATK) → fica com P1.
  - `sem janela no K`: P2 joga K → fase volta a `ATTACK_MAIN` de P2, sem `ReactionWindowOpened`.
  - `Exódia sem janela`: P2 com 3 K na Guarda joga o 4º → `GAME_OVER` com `reason: 'EXODIA'`.
  - `Devastação sem janela`: P2 devasta a Defesa de P1 → `RowDevastated` de P1 na hora, fase `ATTACK_MAIN` de P2.
  - `oponente com Ataque vazio`: P2 `END_TURN` → rodada acaba (`InitiativeDecided`).
  - `defender com escudo`: P1 `absoluteDefense: true`, 4 Q → ataque comum dá `ABSOLUTE_DEFENSE`, depois `AbsoluteDefenseEnded`.
  - `marca limpa`: no Equipar seguinte, `defending` falso nos dois.
  - `Ressurreição expira`: P1 com `resurrections` pendentes válidas no `ORDER_CHOICE` → após a rodada, `player(P1).resurrections` vazio.
  - `cura e Roubo não dobram`: `defenseHealOf` e `stealAmount` com `defending: true` dão o valor de sempre.
  - `TIMEOUT na ordem` continua atacando primeiro (`OrderChosen.first === true`, sem `defend`).
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/engine exec vitest run test/defend.test.ts`.
- [ ] **Step 3: Implementar.**
  - `handleDefend(s, playerId, ev)` em `actions/order.ts`: recusa sem `defendChoice` (`INVALID_ACTION`), fora de `ORDER_CHOICE`
    (`WRONG_PHASE`) e de quem não é `phase.player` (`NOT_YOUR_TURN`); marca `defending`, `setTurnOrder(s, false)`, emite `OrderChosen`
    com `defend: true`, `startTurn(s, 0, ev)`.
  - `endTurn`: depois de `expireEffects`, se `s.turnIndex === 0` e algum jogador `defending`, `endAttackRound`; senão como hoje.
  - `endAttackRound`: antes de decidir a iniciativa nada muda; depois, limpa `defending` dos dois (delete ou `false`) e, com
    `resurrectSameTurn`, zera `resurrections` de quem defendeu.
  - Em `reaction.ts`, extrair de `closeReaction` uma `continueAfterReaction(s, phase, ev)` exportada (tudo menos o `ReactionWindowClosed`).
    `openReaction` (flow.ts): se `getPlayer(s, responder).defending`, monta a fase como hoje e chama `continueAfterReaction` sem emitir
    `ReactionWindowOpened`. O ciclo flow ↔ reaction é só de funções (aceito pela spec).
  - `legal-actions.ts`: `ORDER_CHOICE` com `view.config.defendChoice === true` → `[CHOOSE_ORDER true, DEFEND]`.
  - `view.ts`: `defending: p.defending === true ? true : undefined` só se o campo existir (mantenha a forma das views antigas:
    inclua a chave apenas quando verdadeira).
  - `schemas.ts`: entrada `DEFEND`.
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/engine exec vitest run` e `pnpm --filter @coringa/protocol exec vitest run`; testes antigos
  que esperam `CHOOSE_ORDER first:false` na lista ou na partida fixam `defendChoice: false`.
- [ ] **Step 5: Commit** `feat(engine): escolha Defender na ordem da rodada de Ataque (regras 16)`.

### Task 3: Sim (bots, textos, contagens)

**Files:**
- Modify: `packages/sim/src/bots/greedy.ts` (`ORDER_CHOICE`)
- Modify: `packages/sim/src/play/text.ts` (`actionText` de `DEFEND` = `'Defender'`; `OrderChosen` com `defend` → `"<quem> escolheu
  defender"`; `DefenseBuffsBroken` → `"<quem> perdeu <n> Q no Reflect"`)
- Modify: `packages/sim/src/match.ts` (`orderChoices` ganha `defend`), `packages/sim/src/experiments/order.ts` (se ele forçar
  `first:false`, usa `DEFEND` quando a config tiver `defendChoice`), `packages/sim/src/metrics.ts` (lista de eventos, se for exaustiva)
- Test: `packages/sim/test/greedy.test.ts`, `match.test.ts`

**Interfaces:**
- Consumes: `Action { type: 'DEFEND' }`, `OrderChosen.defend`, `DefenseBuffsBroken` (Tasks 1 e 2).
- Produces: `prefersDefend(view: PlayerView): boolean` em `greedy.ts` = Ataque vazio ou `hpDamage(self, opponent, buffLimit) === 0`.

- [ ] **Step 1: Testes que falham:** greedy em `ORDER_CHOICE` com `defendChoice` → `DEFEND` quando `self.attackRow` vazio, e quando o ATK
  dele não passa a DEF do oponente; `CHOOSE_ORDER first:true` nos outros casos; sem a chave, o `prefersFirst` de hoje. `actionText`
  de `DEFEND` é `'Defender'`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/sim exec vitest run test/greedy.test.ts`.
- [ ] **Step 3: Implementar** `prefersDefend` e o ramo no `greedy` (só quando `legal` tiver `DEFEND`); textos; contagens. O `hard.ts` não
  muda (busca sobre a lista legal; o comentário sobre `CHOOSE_ORDER` continua valendo).
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/sim exec vitest run` e `pnpm typecheck` (os `switch` exaustivos acusam o que faltar).
  Testes presos a sementes que mudarem por causa do greedy novo: atualize os números/sementes, como no commit das Regras 15.
- [ ] **Step 5: Commit** `feat(sim): bots e textos para Defender e para as Q do Reflect`.

### Task 4: Web

**Files:**
- Modify: `packages/web/src/ui/table/OrderPanel.tsx` (`onChoose: (action: Extract<Action, { type: 'CHOOSE_ORDER' | 'DEFEND' }>) => void`;
  o segundo botão é o da ação legal que não é `CHOOSE_ORDER first:true`, com o texto de `actionText`)
- Modify: `packages/web/src/ui/table/PlayTable.tsx` (`ordering` aceita `DEFEND`; `onChoose={send}`)
- Modify: `packages/web/src/ui/table/labels.ts` (`initiativeText`: `"<quem>, defendendo"` quando `view.self.defending` ou
  `view.opponent.defending`; `orderReasonText` se citar "em segundo")
- Modify: `packages/web/src/model/plays.ts` (chave de `DEFEND`), `timeline.ts`, `table-motion.ts`, `sound.ts`, `effects.ts`
  (`DefenseBuffsBroken` tratado como o `GuardBroken`: as Q voam da zona de Bônus de Defesa ao cemitério, mesmo som)
- Modify: `packages/web/src/model/copy.ts` (`ORDER_QUESTION = 'Você tem a iniciativa: atacar primeiro ou defender?'`; `RULES_SECTIONS`
  "Rodadas" e o item do Reflect), `tutorial-copy.ts` (ordem e Reflect), `tutorial.ts` se depender de `CHOOSE_ORDER`
- Test: `packages/web/test/ui/*order*`/`table.test.tsx`, `test/model/rules-copy.test.ts`, `tutorial-copy.test.ts`, `timeline.test.ts`
  (o que o typecheck e os testes apontarem)

**Interfaces:**
- Consumes: Tasks 1–3 (`DEFEND`, `defending`, `DefenseBuffsBroken`, `actionText`).

- [ ] **Step 1: Testes que falham:** OrderPanel mostra "Defender" e envia `{ type: 'DEFEND' }`; `initiativeText` dá `"Você, defendendo"`
  quando você defende e `"Duda, defendendo"` quando o oponente defende; a linha do tempo de um `DefenseBuffsBroken` tira as Q da zona.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/web exec vitest run <arquivos>`.
- [ ] **Step 3: Implementar.** Textos novos de regra (literais):
  - Rodadas: `'Ataque: quem tem a iniciativa escolhe atacar primeiro ou defender. Cada jogador tem um turno: joga as especiais que quiser e declara o ataque, que é obrigatório se a fileira de Ataque tiver cartas. Quem defende abre mão do turno e das reações da rodada; em troca, a Defesa base dele dobra antes dos Q (30 com 2 Q: 30 × 2 × 3 = 180).'`
  - Reflect: `'Reflect (K + J + Q da mão): só na janela de reação, contra um ataque ou uma Devastação. Contra o ataque, quem atacou leva de volta o próprio ataque, com o multiplicador, menos a Defesa base dele, sem o multiplicador dos Q (o dano nunca fica abaixo de 0), e perde todos os Q. Se ele tiver K, 1 K segura o dano e quebra; o Ataque Absoluto quebra todos os K e o dano passa. Você não leva nada. Se ele estiver no escudo da Defesa Absoluta, o Reflect só segura o golpe. Contra a Devastação, ela volta para quem a lançou.'`
  - Tutorial (Reflect): `'Reflect é K + J + Q da mão, jogado quando o oponente ataca ou lança uma Devastação. O ataque volta para ele, menos a Defesa base dele; ele perde os Q, e 1 K dele segura o dano (o Ataque Absoluto fura todos); você não leva nada; a Devastação volta para quem a lançou. Se ele responder com outro Reflect, os dois se anulam.'`
  - Tutorial (ordem): troca "atacar primeiro ou em segundo" por "atacar primeiro ou defender".
  - A DEF dobrada aparece sozinha no `Row.tsx`, no HUD e nas prévias (todos via `defensePower` com a `PublicPlayer` que já traz
    `defending`).
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/web exec vitest run` e `pnpm typecheck`; conferir na mesa (preview do treino) a escolha
  Defender, a DEF 180 e um Reflect quebrando Q.
- [ ] **Step 5: Commit** `feat(web): botão Defender, DEF dobrada e as Q quebrando no Reflect`.

### Task 5: Versão, partidas de referência, regras e medição

**Files:**
- Modify: `packages/engine/src/version.ts` (`RULES_VERSION = 16`), `packages/engine/test/rules-version.test.ts` (digest novo em
  `RULES_DIGESTS`), `packages/engine/test/fixtures/golden-replays.json` e `test/__snapshots__/golden/*.json`
- Modify: `docs/JOGO-DO-CORINGA-4.0.md` (§6.2, §6.3, §10.1 com o exemplo novo, tabela de prazos "Escolha da ordem")
- Modify: `packages/sim/reports/dificil.{json,md}` (pela medição)
- Modify: testes presos a sementes na web/e2e/sim que mudarem (sementes novas, como nas Regras 15)

- [ ] **Step 1:** `pnpm --filter @coringa/sim record-golden`; `pnpm --filter @coringa/engine exec vitest run -u`; revisar o diff dos
  snapshots (as configs antigas sem as chaves não podem mudar de resultado).
- [ ] **Step 2:** `RULES_VERSION = 16` e o digest que o `rules-version.test.ts` pedir.
- [ ] **Step 3:** Atualizar o documento de regras: §6.2 "quem tem a iniciativa escolhe **atacar primeiro ou defender**" + o efeito; §10.1
  item 3 e o exemplo (as 2 Q quebram, o K segura os 16); a linha da tabela de prazos segue "Quem tem a iniciativa ataca primeiro".
- [ ] **Step 4:** `pnpm check` → verde (corrigir sementes/números presos que mudarem).
- [ ] **Step 5:** `pnpm sim:dificil --recomecar` (em segundo plano) → relatório aprovado; registrar os números no commit.
- [ ] **Step 6: Commit** `Regras 16: o Reflect quebra os Q e a escolha Defender` com a regra que mudou, os números do `sim:dificil` e o
  passo a passo (como `7058fb7`).
- [ ] **Step 7:** `git push -u origin regras/reflect-quebra-q-defender`, abrir o PR para a `main` e acompanhar `check` e `e2e`.
