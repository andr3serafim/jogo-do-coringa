# Regras 16: Reflect quebra os Q e Defender — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Reflect passa a quebrar todas as Q de quem atacou (1 K segura o dano devolvido; o Ataque Absoluto fura todos), e "Atacar em
segundo" vira Defender (DEF base × 2 × (1 + nQ), sem turno e sem reações na rodada).

**Architecture:** Duas chaves novas no `RulesConfig` (`reflectBreaksDefenseBuffs`, `defendChoice`). Nas Tasks 1–4 elas existem mas ficam
**fora** do `DEFAULT_CONFIG` (os testes novos as ligam no `setup({ config })`), então nenhuma partida de referência muda e cada commit passa
no hook. A Task 5 as liga no padrão, junto com `RULES_VERSION`, golden, sementes e medição. A conta mora em `previewBetween`/`defensePower`,
que motor, bots e mesa compartilham. Defender é a ação `DEFEND` e a marca `PlayerState.defending`.

**Tech Stack:** TypeScript em Node ≥ 24.2 (type stripping), Vitest, Zod (protocolo), React (web), Playwright (e2e), pnpm.

**Spec:** `docs/superpowers/specs/2026-12-08-reflect-quebra-q-e-defender-design.md`

## Global Constraints

- Imports relativos terminam em `.ts`; `import type` para tipos; nada de `enum`, `namespace` ou parameter properties.
- Mensagens, comentários e textos em pt-BR; identificadores em inglês.
- O pre-commit roda lint e **typecheck do repositório inteiro** e os testes relacionados: todo membro novo de `GameEvent` ou `Action` ganha
  o seu `case` nos `switch` exaustivos (sim e web) **no mesmo commit**. Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`.
- Sem worktrees: tudo na branch `regras/reflect-quebra-q-defender`.
- Estado sem chave nova: `defending` só existe quando verdadeiro (limpar com `delete`, nunca gravar `false`); `breaks.attackerDefenseBuffs`
  é opcional e só aparece no ramo novo do Reflect.

## Review Focus

1. Reflect com Ataque Absoluto e dano devolvido 0: as Q quebram, **todos os K quebram** (como no ataque normal, onde o Absoluto quebra a
   Guarda inteira mesmo com dano 0) e o J do Absoluto é gasto. (Task 1, teste `absoluto com dano 0`.)
2. Quem defende sob o escudo da Defesa Absoluta: imune (salvo Ataque Absoluto), e o escudo acaba depois do ataque. (Task 2.)
3. Oponente de quem defende com o Ataque vazio: encerra sem ataque e a rodada acaba, sem segundo turno. (Task 2.)
4. K jogado pelo oponente com a 4ª K enquanto o outro defende: Exódia sem janela. (Task 2.)
5. Replays gravados com config própria (`packages/web/e2e/fixtures/*.json`, `packages/sim/replays/*.json`) seguem com o mesmo resultado
   depois de ligar as chaves no padrão. (Task 5, os testes que os reproduzem.)

---

### Task 1: O Reflect quebra os Q (motor + consumidores do evento)

**Files:**
- Modify: `packages/engine/src/types.ts` (`RulesConfig.reflectBreaksDefenseBuffs?: boolean` com doc; evento
  `{ type: 'DefenseBuffsBroken'; player: PlayerId; cards: SpecialCard[] }`)
- Modify: `packages/engine/src/config.ts` (validação booleana, se as chaves booleanas opcionais forem validadas)
- Modify: `packages/engine/src/preview.ts` (`breaks.attackerDefenseBuffs?: number`; ramo do Reflect)
- Modify: `packages/engine/src/combat.ts` (`resolveAttack`, ramo `REFLECTED`)
- Modify (o `case` do evento novo, igual ao de `GuardBroken`): `packages/sim/src/play/text.ts` (`"<quem> perdeu <n> Q no Reflect"`),
  `packages/sim/src/metrics.ts` (se a lista for exaustiva), `packages/web/src/model/timeline.ts` (inclusive o laço de `:394-402`, que pula
  `GuardBroken` entre a cena e o golpe: pula também `DefenseBuffsBroken`), `table-motion.ts` (as Q voam da zona de Bônus de Defesa ao
  cemitério), `sound.ts` (mesmo som do `GuardBroken`)
- Modify: `packages/sim/src/bots/eval.ts` (`reflectedDamage(attacker, config)`: com a chave, 0 se não absoluto e houver K)
- Test: `packages/engine/test/reflect-breaks-q.test.ts` (novo), `packages/web/test/model/timeline.test.ts`, `packages/sim/test/greedy.test.ts`

**Interfaces:**
- Produces: `AttackPreview.breaks: { defenderGuard: number; attackerGuard: number; attackerDefenseBuffs?: number }`; evento
  `DefenseBuffsBroken`; `reflectedDamage(attacker: PublicPlayer, config: Pick<RulesConfig, 'buffLimit' | 'reflectBreaksDefenseBuffs'>): number`.

- [ ] **Step 1: Testes que falham** em `reflect-breaks-q.test.ts`, todos com `config: { reflectBreaksDefenseBuffs: true }` e os helpers
  `attacked()`/`reflectOf()` copiados de `reflect.test.ts`. Exemplo da spec: P2 com `attack: [8, 6], attackBuffs: ['J'], defense: [5, 4, 3],
  defenseBuffs: ['Q', 'Q'], guard: 1`; P1 reflete e P2 passa.
  - `as Q quebram e 1 K segura`: `DefenseBuffsBroken` com 2 cartas de P2, `GuardBroken` com 1, `ReflectTriggered.damage === 0`; hp de P2
    inalterado; `defenseBuffs` e `guard` vazios.
  - `sem K, leva o dano e perde as Q`: `guard: 0` → `damage === 16`, hp − 16, Q vazias.
  - `com 2 K, só 1 quebra`: `guard: 2` → sobra 1 K, dano 0.
  - `dano devolvido 0: as Q quebram, nenhum K`: `attack: [2]`, `defense: [9]`, 1 Q, `guard: 1` → Q vazias, K fica, sem `GuardBroken`.
  - `Ataque Absoluto fura todos os K`: 4 J, `guard: 2`, ATK > DEF base → 2 K quebram, `damage === ATK − DEF base`, Q quebram, `BuffRemoved`
    com 1 J.
  - `absoluto com dano 0`: 4 J, ATK ≤ DEF base, `guard: 2` → os 2 K quebram, Q quebram, dano 0, `BuffRemoved` com 1 J.
  - `escudo anula`: P2 `absoluteDefense: true`, 4 Q → nada quebra, dano 0.
  - `prévia = motor`: no exemplo, `previewBetween(...).breaks` é `{ defenderGuard: 0, attackerGuard: 1, attackerDefenseBuffs: 2 }` e
    `reflected === 0`.
  - `sem a chave, a regra 7`: sem o override → todos os K quebram, Q ficam, dano 16.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/engine exec vitest run test/reflect-breaks-q.test.ts`.
- [ ] **Step 3: Implementar.** `previewBetween` (o `Pick` do config ganha a chave), ramo `defender.reflect` com a chave, fora do escudo:
  `attackerDefenseBuffs = attacker.defenseBuffs.length`; `net = max(0, attack − defenseBase(attacker))`; absoluto →
  `attackerGuard = guard.length`, `reflected = net`; senão `net > 0 && guard > 0` → `attackerGuard = 1`, `reflected = 0`; senão
  `reflected = net`. `resolveAttack`, ramo `REFLECTED`: as Q (`splice` de `attackerDefenseBuffs`) ao cemitério com `DefenseBuffsBroken`
  (só se > 0), depois `breakGuards`, cartas do Reflect, `ReflectTriggered`, `loseHp`. Consumidores do evento como em Files.
  `reflectedDamage` recebe o config; atualizar as duas chamadas do `greedy.ts`.
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/engine exec vitest run`, `pnpm --filter @coringa/sim exec vitest run`,
  `pnpm --filter @coringa/web exec vitest run test/model`, `pnpm typecheck`, `pnpm lint` → tudo verde (o padrão não mudou).
- [ ] **Step 5: Commit** `feat(engine): o Reflect quebra os Q de quem atacou e 1 K segura o dano (regras 16, desligado)`.

### Task 2: Defender (motor, protocolo e o mínimo dos consumidores)

**Files:**
- Modify: `packages/engine/src/types.ts` (`RulesConfig.defendChoice?: boolean`; `PlayerState.defending?: boolean`;
  `PublicPlayer.defending?: boolean`; `Action` `{ type: 'DEFEND' }`; `OrderChosen.defend?: true`)
- Modify: `packages/engine/src/combat.ts` (`DefenseSide.defending?: boolean`; `defensePower`)
- Modify: `packages/engine/src/view.ts` (copia `defending` só quando verdadeiro)
- Modify: `packages/engine/src/actions/order.ts` (`handleDefend`; `handleChooseOrder` recusa `first: false` com `defendChoice`),
  `apply-action.ts`, `legal-actions.ts`, `acting.ts` (se listar ações por fase)
- Modify: `packages/engine/src/flow.ts` (`endTurn`, `endAttackRound`, `openReaction`), `packages/engine/src/actions/reaction.ts`
- Modify: `packages/protocol/src/schemas.ts` (`z.strictObject({ type: z.literal('DEFEND') })`)
- Modify (o `case` de `DEFEND` e do `OrderChosen.defend`): `packages/sim/src/play/text.ts` (`actionText` → `'Defender'`; `OrderChosen`
  com `defend` → `"<quem> escolheu defender"`), `packages/web/src/model/plays.ts` (`'DEFEND'`), `effects.ts:396` e `timeline.ts:207`
  (texto "escolheu defender")
- Test: `packages/engine/test/defend.test.ts` (novo), `packages/protocol/test/schemas.test.ts`

**Interfaces:**
- Produces: `Action { type: 'DEFEND' }`; `defending?: boolean` em `PlayerState`/`PublicPlayer`/`DefenseSide`;
  `OrderChosen { player; first: false; defend: true; turnOrder }`; `defensePower(p)` = `defenseBase(p) × (p.defending ? 2 : 1) × (1 + nQ)`;
  `continueAfterReaction(s: GameState, ev: GameEvent[]): void` exportada de `actions/reaction.ts` (o `closeReaction` sem o
  `ReactionWindowClosed`).

- [ ] **Step 1: Testes que falham** em `defend.test.ts`, todos com `config: { defendChoice: true }`; P1 com a iniciativa em
  `setup({ phase: { kind: 'ORDER_CHOICE', player: P1 }, initiative: P1, roundKind: 'ATTACK' })`:
  - `legais`: `[CHOOSE_ORDER first:true, DEFEND]`; sem a chave, as duas `CHOOSE_ORDER` de hoje.
  - `recusas`: `DEFEND` sem a chave → `INVALID_ACTION`; de P2 → `NOT_YOUR_TURN`; `CHOOSE_ORDER first:false` com a chave → `INVALID_ACTION`.
  - `começa o turno do oponente`: fase `ATTACK_MAIN` de P2, `turnOrder` `[P2, P1]`, `defending` de P1, `OrderChosen { player: P1,
    first: false, defend: true, turnOrder: [P2, P1] }`.
  - `DEF dobrada`: P1 `defense: [10, 20]`, 2 Q → `defensePower(player(P1)) === 180`; P2 ataca com ATK > 180 e sem K do lado de P1 →
    `DamageDealt.defense === 180`.
  - `sem janela no ataque`: após `DECLARE_ATTACK` de P2, nenhum `ReactionWindowOpened`/`Closed`; há `DamageDealt`, `InitiativeDecided` e
    `RoundStarted` de Equipar; nenhum `TurnStarted` de P1.
  - `iniciativa`: dano > 0 → P2; DEF ≥ ATK → fica com P1.
  - `sem janela no K`: P2 joga K → `ATTACK_MAIN` de P2, sem `ReactionWindowOpened`.
  - `Exódia sem janela`: P2 com 3 K joga o 4º → `GAME_OVER`, `reason: 'EXODIA'`.
  - `Devastação sem janela`: P2 devasta a Defesa de P1 → `RowDevastated` de P1, fase `ATTACK_MAIN` de P2.
  - `oponente com Ataque vazio`: `END_TURN` de P2 → `InitiativeDecided`.
  - `defender com escudo`: P1 `absoluteDefense: true`, 4 Q → `ABSOLUTE_DEFENSE` (dano 0) e `AbsoluteDefenseEnded` de P1.
  - `marca limpa`: no Equipar seguinte, `'defending' in player(P1)` é falso.
  - `Ressurreição expira`: P1 com Ressurreição pendente válida e `resurrectSameTurn` → depois da rodada, `resurrections` vazio.
  - `cura e Roubo não dobram`: `defenseHealOf` e `stealAmount` com `defending: true` dão o valor de sempre.
  - `TIMEOUT na ordem`: `OrderChosen.first === true`, sem `defend`.
  - `schemas.test.ts`: `{ type: 'DEFEND' }` passa; `{ type: 'DEFEND', x: 1 }` não.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/engine exec vitest run test/defend.test.ts`.
- [ ] **Step 3: Implementar.**
  - `handleDefend(s, playerId, ev)` em `order.ts`: recusa sem a chave (`INVALID_ACTION`), fora de `ORDER_CHOICE` (`WRONG_PHASE`), de quem não
    é `phase.player` (`NOT_YOUR_TURN`); `p.defending = true`, `setTurnOrder(s, false)`, `OrderChosen` com `defend: true`,
    `startTurn(s, 0, ev)`.
  - `endTurn`: depois de `expireEffects`, `s.turnIndex === 0` e alguém `defending` → `endAttackRound`.
  - `endAttackRound`: depois do `InitiativeDecided`, `delete p.defending` nos dois e, com `resurrectSameTurn`, `resurrections = []` de
    quem defendeu (antes de `startRound`).
  - `reaction.ts`: `continueAfterReaction(s, ev)` com o corpo do `closeReaction` menos o `ReactionWindowClosed`; `closeReaction` emite o
    evento e chama ela. `openReaction`: se o responder `defending`, monta a fase igual e chama `continueAfterReaction`, sem
    `ReactionWindowOpened`.
  - `legal-actions.ts`, `apply-action.ts`, `view.ts`, `schemas.ts` como em Files.
- [ ] **Step 4: Rodar** engine, protocol, sim e web (`vitest run`), `pnpm typecheck`, `pnpm lint` → verde (o padrão não mudou).
- [ ] **Step 5: Commit** `feat(engine): escolha Defender na ordem da rodada de Ataque (regras 16, desligado)`.
- [ ] **Step 6: Revisão do advisor** sobre as Tasks 1 e 2 antes de seguir.

### Task 3: Bot greedy

**Files:**
- Modify: `packages/sim/src/bots/greedy.ts` (`ORDER_CHOICE`)
- Modify: `packages/sim/src/match.ts` (`orderChoices` ganha `defend`), `packages/sim/src/experiments/order.ts` (onde força
  `first: false`, usa `DEFEND` se a config tiver `defendChoice`)
- Test: `packages/sim/test/greedy.test.ts`, `match.test.ts`

**Interfaces:**
- Consumes: `DEFEND`, `OrderChosen.defend` (Task 2); `net(attacker, defender)` de `eval.ts`.
- Produces: `prefersDefend(view: PlayerView): boolean` = `self.attackRow.length === 0 || net(self, opponent) === 0` (o net bruto, sem
  descontar K, Reflect ou escudo).

- [ ] **Step 1: Testes que falham:** com `DEFEND` na lista legal, o greedy devolve `DEFEND` com o Ataque vazio e com ATK ≤ DEF do
  oponente; `CHOOSE_ORDER first:true` quando ATK > DEF, **mesmo com K na Guarda do oponente**; sem `DEFEND` na lista, o `prefersFirst` de
  hoje.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/sim exec vitest run test/greedy.test.ts`.
- [ ] **Step 3: Implementar** `prefersDefend` e o ramo (só quando a lista legal tiver `DEFEND`); contagens. O `hard.ts` não muda.
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/sim exec vitest run`, `pnpm typecheck`.
- [ ] **Step 5: Commit** `feat(sim): o greedy defende com o Ataque vazio ou sem dano`.

### Task 4: Web (Defender na mesa e os textos)

**Files:**
- Modify: `packages/web/src/ui/table/OrderPanel.tsx` (`onChoose: (action: Action) => void`, recebe a lista legal da ordem; o segundo
  botão é `DEFEND` quando legal, senão `CHOOSE_ORDER first:false`; rótulos por `actionText`)
- Modify: `packages/web/src/ui/table/PlayTable.tsx` (`ordering` aceita `DEFEND`; `onChoose={send}`)
- Modify: `packages/web/src/ui/table/labels.ts` (`initiativeText`: `"<quem>, defendendo"` quando quem tem a iniciativa está `defending`)
- Modify: `packages/web/src/model/copy.ts` (`ORDER_QUESTION`, `RULES_SECTIONS`), `tutorial-copy.ts`
- Test: `packages/web/test/ui/` (o teste do OrderPanel/mesa), `test/model/rules-copy.test.ts`, `tutorial-copy.test.ts`, o teste de
  `labels`

**Interfaces:**
- Consumes: Tasks 1–3.

- [ ] **Step 1: Testes que falham:** com `defendChoice` na config da view, o painel mostra "Defender" e envia `{ type: 'DEFEND' }`;
  `initiativeText` dá `"Você, defendendo"` e `"Duda, defendendo"`; sem a chave, o painel de hoje.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/web exec vitest run <arquivos>`.
- [ ] **Step 3: Implementar.** Textos literais:
  - `ORDER_QUESTION = 'Você tem a iniciativa: atacar primeiro ou defender?'`
  - Rodadas: `'Ataque: quem tem a iniciativa escolhe atacar primeiro ou defender. Cada jogador tem um turno: joga as especiais que quiser e declara o ataque, que é obrigatório se a fileira de Ataque tiver cartas. Quem defende abre mão do turno e das reações da rodada; em troca, a Defesa base dele dobra antes dos Q (30 com 2 Q: 30 × 2 × 3 = 180).'`
  - Reflect: `'Reflect (K + J + Q da mão): só na janela de reação, contra um ataque ou uma Devastação. Contra o ataque, quem atacou leva de volta o próprio ataque, com o multiplicador, menos a Defesa base dele, sem o multiplicador dos Q (o dano nunca fica abaixo de 0), e perde todos os Q. Se ele tiver K, 1 K segura o dano e quebra; o Ataque Absoluto quebra todos os K e o dano passa. Você não leva nada. Se ele estiver no escudo da Defesa Absoluta, o Reflect só segura o golpe. Contra a Devastação, ela volta para quem a lançou.'`
  - Tutorial (Reflect): `'Reflect é K + J + Q da mão, jogado quando o oponente ataca ou lança uma Devastação. O ataque volta para ele, menos a Defesa base dele; ele perde os Q, e 1 K dele segura o dano (o Ataque Absoluto fura todos); você não leva nada; a Devastação volta para quem a lançou. Se ele responder com outro Reflect, os dois se anulam.'`
  - Tutorial (ordem): "atacar primeiro ou em segundo" → "atacar primeiro ou defender".
  - A DEF dobrada aparece sozinha (Row, HUD, prévias via `defensePower` com `defending` na `PublicPlayer`).
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/web exec vitest run`, `pnpm typecheck`; ver na mesa do treino (com as chaves ligadas
  à mão num teste local) a escolha Defender, a DEF 180 e um Reflect quebrando Q.
- [ ] **Step 5: Commit** `feat(web): botão Defender e textos das regras 16`.

### Task 5: Ligar no padrão, versão, golden, regras, e2e e medição

**Files:**
- Modify: `packages/engine/src/config.ts` (`reflectBreaksDefenseBuffs: true`, `defendChoice: true` no `DEFAULT_CONFIG`, com comentário)
- Modify: testes antigos que codificam a regra antiga (Reflect que quebra os K, `CHOOSE_ORDER first:false`): fixam a chave em `false`
- Modify: `packages/engine/src/version.ts` (`16`), `test/rules-version.test.ts` (digest), golden (`fixtures/golden-replays.json`,
  `__snapshots__/golden/*.json`), `packages/engine/test/config.test.ts` se ele listar o padrão
- Modify: `docs/JOGO-DO-CORINGA-4.0.md` (§6.2, §6.3, §10.1 com o exemplo novo)
- Modify: sementes e números presos que mudarem (sim, web, e2e, `tutorial-seed`), como no commit `7058fb7`
- Modify: `packages/sim/reports/dificil.{json,md}`

- [ ] **Step 1:** Ligar as chaves; `pnpm --filter @coringa/engine exec vitest run` e fixar `false` nos testes da regra antiga que falharem.
- [ ] **Step 2:** `pnpm --filter @coringa/sim record-golden`; `pnpm --filter @coringa/engine exec vitest run -u`; revisar o diff dos
  snapshots (mudam as partidas com a config padrão; um replay com config própria gravada não pode mudar).
- [ ] **Step 3:** `RULES_VERSION = 16` e o digest pedido.
- [ ] **Step 4:** Documento de regras: §6.2 "quem tem a iniciativa escolhe **atacar primeiro ou defender**" com o efeito; §6.3 diz que quem
  defende não tem turno; §10.1 item 3 e o exemplo (as 2 Q quebram, o K segura os 16).
- [ ] **Step 5:** `pnpm check` → verde, corrigindo sementes e números presos.
- [ ] **Step 6:** `pnpm e2e` → verde (o passo `order` do tutorial, `training.spec.ts`, `tutorial.spec.ts`, `reflect.json`).
- [ ] **Step 7:** `pnpm sim:dificil --recomecar` em segundo plano → relatório aprovado.
- [ ] **Step 8: Commit** `Regras 16: o Reflect quebra os Q e a escolha Defender`, com a regra que mudou, o passo a passo e os números do
  `sim:dificil` (modelo: `7058fb7`).
- [ ] **Step 9:** Revisão final do advisor; `git push -u origin regras/reflect-quebra-q-defender`; PR para a `main`; acompanhar `check` e
  `e2e`.
