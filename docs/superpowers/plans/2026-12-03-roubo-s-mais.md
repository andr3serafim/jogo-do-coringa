# Roubo S+ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma jogada nova do Ás: 2 Ases da mão roubam um J ou uma Q dos Bônus do oponente para o fim dos Bônus de quem rouba, no motor,
no protocolo, nos bots e na mesa (toque, animação Lâmina, som, textos e dica).

**Architecture:** O motor ganha a ação `SUPER_STEAL` e o evento `BuffStolen`, atrás da chave `superSteal` do `DEFAULT_CONFIG`. O protocolo
aceita a ação e trata o evento como um momento de duração própria. A web reaproveita o caminho das jogadas com alvo (`plays.ts`) e
ganha a animação da fusão.

**Tech Stack:** TypeScript em Node ≥ 24.2 sem bundler (engine, protocol, sim, server), Vitest, Zod (só servidor), React + Vite + Tailwind
(web), Playwright (E2E).

**Spec:** `docs/superpowers/specs/2026-12-03-roubo-s-mais-design.md` (decisões 1 a 10 do autor e D1 a D10).

## Global Constraints

- Imports relativos terminam em `.ts`; `import type` para tipos; nada de `enum`, `namespace` ou parameter properties; nunca `--preserve-symlinks`.
- Mensagens, comentários e textos do jogo em pt-BR; identificadores em inglês.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Regra, lógica, fluxo, servidor ou config pedem `pnpm check` (o pre-push roda).
- Branch `feat/roubo-s-mais` na pasta atual (sem worktree), PR para a `main`, merge só com `check` e `e2e` verdes. O deploy é do autor.
- A web não tem regra: jogadas e motivos vêm de `legalActions`/`blockedActions`. Nunca importar `@coringa/protocol/schemas` nem `node:*` em `web/src`.
- Fotossensibilidade: nenhuma inversão de tela, nada de mais de 3 transições claro ↔ escuro em 1 s; com movimento reduzido, nada voa.
- Textos fixados pelo autor: botão "Roubo S+"; dica "2 Ases para roubar J ou Q"; no Selvagem "como A: Roubo S+".
- `RULES_VERSION` 11, `PROTOCOL_VERSION` 6, `STATE_SCHEMA` 11.

## Review Focus

1. **Clique duplo** no mesmo Roubo S+: a segunda chegada recusa com `INVALID_TARGET`, e o estado não muda (Task 1).
2. **Selvagem + Selvagem** e **A + Selvagem** mandados pelo cliente, fora do par canônico da lista, são aceitos (Task 1).
3. **Uma zona cheia e a outra com vaga:** o botão vale e só os alvos do papel com vaga acendem; nada apagado aparece (Task 5).
4. **Replay e estado antigos** (config sem `superSteal`): não listam e recusam a ação (`INVALID_ACTION`); os goldens antigos rodam iguais (Task 1, Task 4).
5. **A vítima perde o 4º J ou o 4º Q:** a placa diz "o seu Ataque Absoluto se desfaz" / "a sua Fortaleza cai", e não "cai para N" (Task 5).

---

### Task 1: A regra no motor

**Files:**
- Modify: `packages/engine/src/types.ts` (config, `Action`, `GameEvent`), `packages/engine/src/config.ts` (`DEFAULT_CONFIG`, `validateConfig`),
  `packages/engine/src/actions/main.ts`, `packages/engine/src/apply-action.ts`
- Test: `packages/engine/test/super-steal.test.ts` (novo), `packages/engine/test/config.test.ts`

**Interfaces:**
- Produces:
  - `RulesConfig.superSteal?: boolean` (doc no estilo das outras chaves; `true` no `DEFAULT_CONFIG`, comentário citando a spec).
  - `Action`: `{ type: 'SUPER_STEAL'; aceIds: [string, string]; targetId: string }`.
  - `GameEvent`: `{ type: 'BuffStolen'; player: PlayerId; from: PlayerId; card: SpecialCard; as: 'J' | 'Q'; aces: [SpecialCard, SpecialCard] }`.
  - `superSteal(s: GameState, p: PlayerState, aceIds: [string, string], targetId: string, ev: GameEvent[]): void` em `actions/main.ts`.
  - `startShieldIfFull(s: GameState, p: PlayerState, ev: GameEvent[]): void` em `actions/main.ts`, usado por `playQ` e `superSteal`.

- [ ] **Step 1: Escrever os testes que falham** em `super-steal.test.ts` (com `setup`, `act`, `actErr`, `handId`, `player` de `helpers.ts`):
  - `leva o J dos Bônus de Ataque dele para o fim dos seus; os 2 Ases vão ao cemitério`: p1 `hand: ['A','A']`, `attackBuffs: ['J']`; p2
    `attackBuffs: ['J','J']`. Depois: p2 com 1 J, p1 com 2 J e o roubado em `attackBuffs[1]`; `graveyard` com 2 `A`; evento
    `BuffStolen { player: P1, from: P2, as: 'J' }`; `phase` segue `{ kind: 'ATTACK_MAIN', player: P1 }`.
  - `a Q vai para os seus Bônus de Defesa; a 4ª liga o escudo` (p1 com 3 Q): `absoluteDefense` true e `AbsoluteDefenseStarted`.
  - `não conta no limite da iniciativa`: p1 com a iniciativa, joga `PLAY_J`, rouba um J, e `turnBuffs` segue `{ J: true, Q: false }`;
    roubar antes de jogar J deixa o `PLAY_J` valer.
  - `não abre janela de reação, não mexe na vida nem no damageThisRound`.
  - `Selvagem + Selvagem e A + Selvagem roubam`; `um Selvagem roubado nos Bônus de Defesa dele entra nos seus Bônus de Defesa`.
  - Recusas, com o código: zona cheia (`BUFF_LIMIT`), escudo dele (`TARGET_PROTECTED`), zona cheia **e** escudo (`BUFF_LIMIT`), alvo na
    Guarda ou numérica (`INVALID_TARGET`), Ases repetidos (`DUPLICATE_CARDS`), carta que não é A nem Selvagem (`INVALID_CARD`), fora da
    fase principal (`WRONG_PHASE`), config sem a chave (`INVALID_ACTION`).
  - `clique duplo`: a mesma ação duas vezes, a segunda dá `INVALID_TARGET`.
  - `na Fortaleza vale` (p2 com 4 Q e `absoluteDefense: false`): rouba uma Q e p2 fica com 3.
  - `config.test.ts`: `superSteal` não booleano é `INVALID_CONFIG`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/engine exec vitest run test/super-steal.test.ts test/config.test.ts` → FAIL.
- [ ] **Step 3: Implementar.** Ordem de recusa da spec §4: fase (`requireMain`) → chave → zona do alvo sem tirá-lo (`INVALID_TARGET`) →
  sua zona do papel cheia (`BUFF_LIMIT`) → escudo (`TARGET_PROTECTED`) → `assertDistinct` → `takeFromHand(p, id, ['A','WILD'])` dos dois.
  Depois: Ases ao cemitério, alvo removido da zona dele e `push` na sua, evento, `startShieldIfFull` se for Q. Sem `turnBuffs`.
  `apply-action.ts` despacha `SUPER_STEAL`.
- [ ] **Step 3b: `pnpm typecheck`** logo depois de pôr os membros novos nas uniões. Os `switch` sem `default` que quebrarem (ao menos
  `roleKey` em `web/src/model/plays.ts`, `actionText`/`eventText` em `sim/src/play/text.ts`, e o par Zod × `PlayerAction` do protocolo)
  ganham o caso mínimo **neste commit** (o hook roda o typecheck; `--no-verify` é proibido). Os casos completos vêm nas Tasks 3 a 5.
- [ ] **Step 4: Rodar e ver passar** (mesmo comando) e a suíte do motor: `pnpm --filter @coringa/engine test` → PASS, com os goldens
  intactos (os replays gravados não têm a chave).
- [ ] **Step 5: Commit** `feat(motor): Roubo S+ — a regra (SUPER_STEAL, BuffStolen)`.

### Task 2: A lista de jogadas, as barradas e o motivo da carta

**Files:**
- Modify: `packages/engine/src/legal-actions.ts` (`mainOptions`), `packages/engine/src/blocked-actions.ts`, `packages/engine/src/no-play.ts`
- Test: `packages/engine/test/super-steal.test.ts`, `packages/engine/test/blocked-actions.test.ts`, `packages/engine/test/no-play.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `legalActions` lista `SUPER_STEAL` (um por alvo, par canônico); `blockedActions` lista as barradas com `BUFF_LIMIT` ou
  `TARGET_PROTECTED` (`SHIELDED` ganha `SUPER_STEAL`).

- [ ] **Step 1: Testes que falham:**
  - `lista um Roubo S+ por J e Q dele com vaga, com o par de menos Selvagens`: mão `['A','A','WILD']`, p2 com 2 J e 1 Q → 3 ações, todas
    com os 2 `A`; mão `['A','WILD']` → par A + Selvagem; mão `['WILD','WILD']` → os dois Selvagens; mão `['A']` → nenhuma.
  - `sem a chave, nada`; `zona J cheia: só as Q dele`; `escudo dele: nada na lista`.
  - `blockedActions`: J cheia e alvo J → `{ action: SUPER_STEAL, reason: 'BUFF_LIMIT' }`, também com o escudo ligado; com escudo e vaga →
    `TARGET_PROTECTED`; sem alvo do papel → nada.
  - `no-play`: com o Roubo S+ legal o A tem jogada (`null`).
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/engine exec vitest run test/super-steal.test.ts test/blocked-actions.test.ts test/no-play.test.ts`.
- [ ] **Step 3: Implementar.** Em `mainOptions`, depois do Roubo: o par `[A, A]`, senão `[A, WILD]`, senão `[WILD, WILD]` (primeiras
  cartas de cada tipo). Em `blockedActions`, a passagem da zona cheia por papel (spec §4), antes da do escudo, que já não lista o papel
  cheio. Em `no-play.ts`, `singleCardIds` devolve `action.aceIds`.
- [ ] **Step 4: Rodar e ver passar**, e `pnpm --filter @coringa/engine test`.
- [ ] **Step 5: Commit** `feat(motor): Roubo S+ na lista de jogadas e nas barradas`.

### Task 3: Protocolo e servidor

**Files:**
- Modify: `packages/protocol/src/schemas.ts`, `packages/protocol/src/scenes.ts`, `packages/protocol/src/constants.ts`, `packages/server/src/core/timers.ts`
- Test: `packages/protocol/test/schemas.test.ts`, `packages/protocol/test/scenes.test.ts`

**Interfaces:**
- Produces:
  - Zod: `z.strictObject({ type: z.literal('SUPER_STEAL'), aceIds: z.tuple([cardId, cardId]), targetId: cardId })`.
  - `SUPER_STEAL_MS = 1_800` (estimativa da spec §6.2; a Task 6 ajusta ao tempo real da animação).
  - `momentPlayer` reconhece `BuffStolen`; `momentsMs` soma `SUPER_STEAL_MS` para ele (no lugar de `SPECIAL_MOMENT_MS.first/next`, e ele
    conta como momento do turno); `MOMENT_TAIL_PLAYS` e `MOMENT_PLAYS` ganham `BuffStolen`.
  - `stepAllowanceMs(events, viewer)` soma também `SUPER_STEAL_MS` por `BuffStolen` **de quem vê** (`event.player === viewer`), fora da
    conta dos momentos: o servidor usa `viewer` `null` (os dois lados já contam pelo momento), mas o treino (`local-room.ts`) usa
    `LOCAL_ME`, e sem isso o relógio de quem rouba correria durante a própria animação (a spec prometeu que não).
  - `PROTOCOL_VERSION = 6`; `STATE_SCHEMA = 11` com a linha "11: o Roubo S+ (`superSteal`): salas abertas no deploy são encerradas."

- [ ] **Step 1: Testes que falham:** o schema aceita a ação e recusa `aceIds` com 1 ou 3 ids e campo a mais; com o `BuffStolen` de `p1`,
  `stepAllowanceMs(events, 'p2')`, `stepAllowanceMs(events, 'p1')` e `stepAllowanceMs(events, null)` dão `SUPER_STEAL_MS` (uma vez só no
  `null`); um `BuffStolen` depois de um momento no mesmo turno ainda dá `SUPER_STEAL_MS`.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/protocol test`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar e ver passar:** `pnpm --filter @coringa/protocol test` e `pnpm --filter @coringa/server test`.
- [ ] **Step 5: Commit** `feat(protocolo): Roubo S+ — ação, momento e versões`.

### Task 4: Bots, terminal, métricas e o portão das partidas fixas

**Files:**
- Modify: `packages/sim/src/bots/eval.ts`, `packages/sim/src/bots/greedy.ts`, `packages/sim/src/metrics.ts`, `packages/sim/src/play/text.ts`,
  `packages/engine/src/version.ts`, `packages/engine/test/rules-version.test.ts`, `packages/engine/test/fixtures/golden-replays.json` e os snapshots
- Test: `packages/sim/test/greedy.test.ts`, `packages/sim/test/hard.test.ts`, `packages/sim/test/metrics.test.ts`, `packages/sim/test/play.test.ts`

**Interfaces:**
- Produces: `superStealValue(view: PlayerView, action: Extract<Action, { type: 'SUPER_STEAL' }>): number` em `eval.ts`: a mudança em
  `boardScore` com a carta saindo dos Bônus dele e entrando nos seus (com `absoluteDefense` ligado se for a sua 4ª Q). `GREEDY.superSteal = 24`
  (gasta 2 A: o dobro do `trapMain`). `actionText`: "Roubo S+: J♦ do Bot"; `eventText(BuffStolen)`: a frase da faixa (spec §7.2).

- [ ] **Step 1: Testes que falham:** `superStealValue` de roubar o 4º J dele é maior que o de roubar um J com ele em 2; o greedy escolhe o
  Roubo S+ quando ele vale ≥ 24 e mais que a Armadilha e o Roubo; o difícil escolhe uma ação legal numa mesa com Roubo S+ (sem mudar
  `hard.ts`, que pega as candidatas da lista); `metrics` conta a jogada; `eventText` dá "Você roubou o J♦ de Bot com o Roubo S+".
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/sim test`.
- [ ] **Step 3: Implementar.** No `mainPhase` do greedy, o Roubo S+ entra no passo 4 (o A na fase principal): o melhor por `superStealValue`
  disputa com a Armadilha e o Roubo; vale se ≥ `GREEDY.superSteal`.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Portão das partidas fixas (spec §10.1).** Os goldens gravados não têm a chave e só mudam ao regravar: o `record-golden`
  monta a config com `makeConfig` (o `DEFAULT_CONFIG`, já com `superSteal: true`), e os bots `random` podem jogar o Roubo S+ desde a Task 2.
  O tutorial e o E2E rodam a config padrão ao vivo, então podem mudar já na Task 2 (rodar `pnpm --filter @coringa/sim test` lá também).
  `pnpm --filter @coringa/sim record-golden`; listar quais goldens mudam e se o
  vencedor muda; rodar o tutorial (`TUTORIAL_SEED`, `sim/test/tutorial-seed.test.ts`) e o E2E de semente (`e2e2631-1`) no motor novo.
  **Se a abertura do tutorial mudar, parar e perguntar ao autor.** Revisar o diff dos snapshots, aceitar com
  `pnpm --filter @coringa/engine exec vitest run -u`, `RULES_VERSION = 11`, a linha 11 em `RULES_DIGESTS` com o digest novo e o
  comentário da regra.
- [ ] **Step 6: `pnpm check`** → verde.
- [ ] **Step 7: Commit** `feat(sim): os bots jogam o Roubo S+; RULES_VERSION 11` (o corpo diz qual regra mudou e quais goldens mudaram).

### Task 5: A mesa — jogada, barrado, textos, dica e regras

**Files:**
- Modify: `packages/web/src/model/plays.ts`, `packages/web/src/ui/table/ActionBar.tsx` (lista sem prévia, `roleOfBlocked`),
  `packages/web/src/model/blocked-copy.ts`, `packages/web/src/model/copy.ts` (`PLAY_TEXT`, `momentPlate`, `RULES_SECTIONS`),
  `packages/web/src/model/effects.ts` (`bannerText`), `packages/web/src/model/tutorial.ts`, `packages/web/src/model/tutorial-copy.ts`,
  `docs/JOGO-DO-CORINGA-4.0.md`
- Test: os `*.test.ts` vizinhos de cada arquivo de `model/` e o teste do `ActionBar`

**Interfaces:**
- Consumes: Tasks 1 a 3.
- Produces: `CardPlay` de chave `SUPER_STEAL` no A e no Selvagem; `PLAY_TEXT.SUPER_STEAL = 'Roubo S+'`; `SUPER_STEAL_DETAIL = '2 Ases para roubar J ou Q'`;
  `HintId` `superSteal`.

- [ ] **Step 1: Testes que falham:**
  - `plays`: A com mão `[A, A]` e alvos J e Q → uma jogada `SUPER_STEAL` com 2 alvos; `make(alvo)` manda `aceIds` com o A tocado e o outro A;
    com `[A, WILD]` manda o Selvagem; com mão `[A, WILD]` (ou `[WILD, WILD]`) o Selvagem tem o rótulo `como A: Roubo S+` (com `[A, A, WILD]`
    o par canônico não usa o Selvagem, e ele não oferece o Roubo S+); `roleKey` de `[A, WILD]` = de `[WILD, A]`; `cardIdsOf` devolve os
    `aceIds` (o `isLegal` recusa Ases repetidos).
  - Zona J cheia com J e Q dele → a jogada vale só com as Q; nenhuma barrada da mesma chave. As duas cheias → barrada com `BUFF_LIMIT` e o
    texto "Seus Bônus já têm 4 J e 4 Q"; só J com alvo e J cheia → "Seus Bônus de ataque já têm 4 J"; escudo → o texto do escudo de hoje.
  - `blockedPlays` usa o `reason` do motor (um `SUPER_STEAL` com `BUFF_LIMIT` não vira `TARGET_PROTECTED`).
  - A lista de alvos do Roubo S+ não mostra prévia (`brokenEffectText`) ao apontar.
  - `drag`: soltar o A sobre `carta:<J dele>` tem `TRAP` e `SUPER_STEAL` → `resolvePlayDrop` dá `choose`.
  - `bannerText(BuffStolen)`: "Bot roubou o seu J♦ com o Roubo S+" / "Você roubou o J♦ de Bot com o Roubo S+".
  - `momentPlate(BuffStolen)`: título "Bot rouba o seu J♦ com o Roubo S+"; consequências da spec §7.3 nas quatro situações (4º J, J, 4º Q
    na Fortaleza, Q), com o N pelo `attackPower`/`defensePower` da sua mesa depois.
  - `tutorialHint` dá `superSteal` quando `legalActions` tem `SUPER_STEAL` no seu turno; o texto é o da spec §7.5.
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/web exec vitest run src/model src/ui/table`.
- [ ] **Step 3: Implementar.** Regras: 10.3, 6.3, 8.8, 9.2 e 11.1 com o texto da spec §2.2, e o `RULES_SECTIONS` igual.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** `feat(web): Roubo S+ na mesa — jogada, barrado, textos e dica`.

### Task 6: A animação Lâmina e o som

**Files:**
- Modify: `packages/web/src/model/table-motion.ts` (`handCards`, `leavingOf`, `landingsOf`, `vacated`: os 2 Ases saem da mão, a carta sai
  dos Bônus dele e pousa nos seus), `packages/web/src/model/timeline.ts` (fases do momento do `BuffStolen`), `packages/web/src/ui/anim/Moment.tsx`
  ou um componente novo `packages/web/src/ui/anim/SuperStealMoment.tsx` (a sequência, dos dois lados), `packages/web/src/ui/table/PlayArt.tsx`
  (ícone `SuperStealIcon`), `packages/web/src/model/sound.ts` (`Cue` `fusao`), `packages/web/src/sound/synth.ts`, e `SUPER_STEAL_MS` no
  protocolo se o tempo real mudar
- Test: `table-motion`, `timeline`, `sound` e o teste do componente

**Interfaces:**
- Consumes: Tasks 1, 3, 5.
- Produces: `SUPER_STEAL_MOTION` em `model/table-motion.ts` (ou arquivo próprio em `model/`) com os instantes das fases `rise`, `fuse`,
  `strike`, `land`, somando `SUPER_STEAL_MS`.

- [ ] **Step 1: Testes que falham:** os instantes somam `SUPER_STEAL_MS`; `leavingOf` leva os 2 Ases ao cemitério (do seu lado) e não
  estoura a carta roubada (ela pousa, não quebra); `landingsOf` pousa a carta nos seus Bônus no fim de `land`; `cueOf` dá `carta` na
  saída dos Ases, `fusao` na fusão e `pouso` na chegada; com movimento reduzido, o componente não anima (`translate` ausente).
- [ ] **Step 2: Rodar e ver falhar:** `pnpm --filter @coringa/web exec vitest run src/model src/ui/anim`.
- [ ] **Step 3: Implementar** a sequência da spec §8 (quadros `pc-a-*`, `celular-a-*`): subir, fundir com o selo S+, voar reto com as
  linhas de ouro, bater com traços de papel, a carta roubada atravessar e pousar. Só `translate`/`scale`/`opacity` e cor de borda. A
  vítima vê a placa (`momentPlate`) junto. O som `fusao`: curto, no `synth.ts`, no estilo dos que existem.
- [ ] **Step 4: Rodar e ver passar**; conferir na mesa com `pnpm dev:web` no treino (`/treino?semente=…`) e medir com
  `e2e/medir-cena.ts` (fps e duração); ajustar `SUPER_STEAL_MS` à duração real.
- [ ] **Step 5: Fotos do implementado** (`fotos-implementado.mjs` na pasta das direções, PC e celular) para o autor comparar com a (a).
- [ ] **Step 6: Commit** `feat(web): a animação Lâmina e o som do Roubo S+`.

### Task 7: Medição, PR e merge

- [ ] **Step 1:** `pnpm check` e `pnpm e2e` (repetir a execução inteira se bater no limite de salas) → verdes.
- [ ] **Step 2:** `pnpm sim:dificil --recomecar` e `pnpm sim:calibrate`; registrar os números no PR.
- [ ] **Step 3:** revisão final da branch (advisor) e correções.
- [ ] **Step 4:** push, PR para a `main` com o resumo e as fotos; CI `check` e `e2e` verdes; merge (squash) com o ok do autor.
- [ ] **Step 5:** apagar a branch local depois do merge; avisar o autor que o deploy é dele (o `STATE_SCHEMA` 11 encerra as salas abertas).
