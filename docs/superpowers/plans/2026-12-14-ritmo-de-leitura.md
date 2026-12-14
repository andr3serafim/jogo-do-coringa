# Ritmo de leitura e o cemitério que vira monte — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a fronteira dos turnos (golpe, dano, Guarda, revelação do Equipar, janela de reação do oponente, turno sem ataque, faixas, cemitério
que vira monte) toca com tempo de leitura, e o bot e o relógio online esperam esse tempo.

**Architecture:** o protocolo ganha a tabela do ritmo (`PACE_MS`) e `paceBeatsMs`/`paceMs`, somados à folga (`stepAllowanceMs`) fora do teto
das cenas. A web lê a duração de cada batida de ritmo dali e a tira do teto de decisão. Dois voos novos na mesa (a revelação do Equipar do
oponente e os versos do cemitério ao monte) reaproveitam a curva da saída ao cemitério.

**Tech Stack:** TypeScript (Node ≥ 24.2, type stripping), Vitest, React + Motion + Web Animations na web, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-ritmo-de-leitura-design.md`

## Global Constraints

- Nenhuma mudança de regra ou motor: `RULES_VERSION` e golden replays ficam como estão.
- Pacotes fora da web: imports relativos com `.ts`, `import type`, só sintaxe apagável.
- A web não calcula ritmo: lê `paceBeatsMs` do protocolo. Instantes de voo em `model/table-motion.ts`, nunca no CSS.
- `catchUp` e `resync` ficam como hoje. Movimento reduzido: mesmas durações, sem voo.
- Animação só com `translate`/`scale`/`opacity`; fotossensibilidade e seus testes intocados.
- Textos em pt-BR, em `model/copy.ts`. Texto à vista na mesa só para erro ou algo automático.
- `pnpm check` antes do push (mexe em protocolo e servidor); nunca `--no-verify`.
- Pontos de partida (ajustáveis com o autor no navegador, Tarefa 7): `RoundStarted` 900, `TurnStarted` 900, `OrderChosen` 1 100,
  `ReactionWindowOpened` 900, `AttackDeclared` 500, `DamageDealt` 1 100, `GuardBroken` 700, `DefenseBuffsBroken` 700, `RowCardKept` 900,
  `InitiativeDecided` 1 200, revelação 740 + 70 por carta além da primeira, reembaralhar 1 400; teto do ritmo `PACE_CAP_MS = 6_000`.

## Review Focus

- **Passo do servidor com o Equipar dos dois:** a folga é a de uma revelação, não duas (o maior dos lados). Teste na Tarefa 1.
- **O Ataque Absoluto:** o `DamageDealt` absorvido pela cena não ganha ritmo nem na web nem na folga. Testes nas Tarefas 1 e 3.
- **O passe da reação:** continua quieto; um passo só com `ReactionWindowClosed` não corta a linha do tempo em curso. Teste na Tarefa 3.
- **O seu próprio "encerrou sem atacar":** não mostra faixa de quem não atacou como se fosse o oponente (o `player` do `RowCardKept`
  `NO_ATTACK` é o dono da Defesa). Teste na Tarefa 4.
- **Reembaralhar no mesmo passo do golpe:** as cartas que acabaram de cair no cemitério aparecem na pilha até os versos saírem, e não
  somem antes. Teste na Tarefa 6.
- **Pulo no meio do voo** (toque/Esc) e `state` novo durante a revelação ou o reembaralhar: as cópias somem, as cartas de verdade aparecem,
  o monte e o cemitério mostram o estado novo. Teste na Tarefa 5 e 6, conferido no navegador na 7.

---

### Task 1: A tabela do ritmo no protocolo

**Files:**
- Modify: `packages/protocol/src/scenes.ts`
- Test: `packages/protocol/test/scenes.test.ts`

**Interfaces:**
- Produces:
  - `PACE_MS: Readonly<Partial<Record<GameEvent['type'], number>>>` com os valores do Global Constraints (sem `CardsPlaced` e `DeckReshuffled`).
  - `REVEAL_FLIGHT_MS = 740`, `REVEAL_STAGGER_MS = 70`, `RESHUFFLE_MS = 1_400`, `PACE_CAP_MS = 6_000`, `INITIATIVE_BANNER_MS = 1_200` (sai da web).
  - `paceBeatsMs(events: readonly GameEvent[], viewer: PlayerId | null): number[]`: mesmo tamanho de `events`, o ritmo de cada um (0 para
    quem não tem), já escalado para a soma caber em `PACE_CAP_MS` (`Math.floor(ms * PACE_CAP_MS / soma)`).
  - `paceMs(events, viewer): number`: a soma de `paceBeatsMs`.
  - `stepAllowanceMs(events, viewer, before)` passa a devolver `min(teto das cenas, o de hoje) + paceMs(events, viewer)`.

Regras de cada evento em `paceBeatsMs` (`viewer` não nulo):
- `CardsPlaced`: se `player !== viewer` e `placements.length > 0`, `REVEAL_FLIGHT_MS + REVEAL_STAGGER_MS * (placements.length - 1)`.
- `ReactionWindowOpened`: `PACE_MS` se `responder !== viewer`; senão 0.
- `RowCardKept`: `PACE_MS` só com `reason === 'NO_ATTACK'` e `player === viewer`; senão 0.
- `DamageDealt`: 0 se antes dele, no mesmo passo, houver `AbsoluteAttack` do mesmo `attacker`; senão `PACE_MS`.
- `DeckReshuffled`: `RESHUFFLE_MS`. Os demais: `PACE_MS[type] ?? 0`.
- `viewer === null`: o resultado do lado de maior soma entre `'p1'` e `'p2'` (os dois assentos, como `timeline.ts` já assume).

- [ ] **Step 1: Write the failing tests** (`describe('o ritmo de leitura (2026-12-14)')`)

```ts
it('cada evento da tabela rende o seu ritmo; o resto, 0', () => {
  expect(paceBeatsMs([turn('p2'), damage('p2', 'p1'), { type: 'EquipSubmitted', player: 'p1' } as GameEvent], 'p1')).toEqual([900, 1_100, 0]);
});
it('a revelação conta só a do outro lado, 740 + 70 por carta além da primeira', () => {
  const both = [placed('p1', 3), placed('p2', 8)];
  expect(paceMs(both, 'p1')).toBe(740 + 70 * 7);
  expect(paceMs(both, 'p2')).toBe(740 + 70 * 2);
  expect(paceMs(both, null)).toBe(740 + 70 * 7); // o maior, nunca a soma
  expect(paceMs([placed('p1', 0)], 'p2')).toBe(0);
});
it('a janela de reação conta só a do outro; com null, uma vez', () => {
  expect(paceMs([opened('p2')], 'p1')).toBe(900);
  expect(paceMs([opened('p2')], 'p2')).toBe(0);
  expect(paceMs([opened('p2')], null)).toBe(900);
});
it('encerrou sem atacar: conta para o dono da Defesa que fica', () => {
  expect(paceMs([kept('p1', 'NO_ATTACK')], 'p1')).toBe(900);
  expect(paceMs([kept('p1', 'NO_ATTACK')], 'p2')).toBe(0);
  expect(paceMs([kept('p1', 'NO_ATTACK')], null)).toBe(900);
  expect(paceMs([kept('p1', 'EMPTY_DEFENSE')], 'p1')).toBe(0);
});
it('o golpe absorvido pelo Ataque Absoluto não tem ritmo', () => {
  expect(paceBeatsMs([{ type: 'AbsoluteAttack', player: 'p2' } as GameEvent, damage('p2', 'p1')], 'p1')).toEqual([0, 0]);
});
it('a soma para em PACE_CAP_MS, encolhendo na proporção', () => {
  const many = Array.from({ length: 10 }, () => damage('p2', 'p1')); // 11 000 ms
  const beats = paceBeatsMs(many, 'p1');
  expect(beats.every((ms) => ms === Math.floor(1_100 * 6_000 / 11_000))).toBe(true);
  expect(paceMs(many, 'p1')).toBeLessThanOrEqual(PACE_CAP_MS);
});
it('a folga soma o ritmo fora do teto das cenas', () => {
  expect(stepAllowanceMs([{ type: 'Exodia' } as GameEvent, damage('p2', 'p1')], 'p1')).toBe(SCENE_MS.Exodia! + 1_100);
  expect(stepAllowanceMs([{ type: 'DeckReshuffled', count: 9 }], null)).toBe(RESHUFFLE_MS);
  expect(stepAllowanceMs([initiative()], null)).toBe(INITIATIVE_BANNER_MS);
});
```

(`turn`, `damage`, `placed(player, n)`, `opened(responder)`, `kept(player, reason)`, `initiative()` são fábricas locais do teste.)

- [ ] **Step 2:** `pnpm --filter @coringa/protocol exec vitest run test/scenes.test.ts` → FAIL (`paceBeatsMs` não existe).
- [ ] **Step 3:** implementar as exportações acima em `scenes.ts`, com o comentário de cabeçalho em pt-BR (por que o ritmo existe, a decisão
  do autor de 2026-12-14).
- [ ] **Step 4:** a mesma linha → PASS. Os testes antigos de `stepAllowanceMs` que usam eventos de ritmo mudam de valor: revisar um a um e
  ajustar o esperado somando o ritmo (nunca afrouxar para `toBeGreaterThan`).
- [ ] **Step 5:** commit `feat(protocol): a tabela do ritmo de leitura entra na folga do passo`.

### Task 2: Servidor e treino esperam o ritmo

**Files:**
- Test: `packages/server/test/core/timers.test.ts`, `packages/web/test/model/local-room.test.ts`
- Modify (só se um teste mostrar que precisa): `packages/server/src/core/timing.ts`, `packages/web/src/model/local-room.ts`

**Interfaces:**
- Consumes: `stepAllowanceMs`, `PACE_MS` (Tarefa 1). Nenhum código novo esperado: os dois já leem `stepAllowanceMs`.

- [ ] **Step 1: Write the failing tests**
  - servidor: `it('o prazo do turno começa depois do ritmo do golpe que fechou o turno do outro')`: o `clockRunsFrom`/`phaseDeadlineAt` do
    passo com `DamageDealt` + `TurnStarted` cresce `paceMs(events, null)`.
  - treino: `it('o bot espera o "pode reagir" antes de responder à janela')`: com relógio falso, depois do seu `ATTACK`, o bot não age antes
    de `PACE_MS.ReactionWindowOpened` ms e age logo depois.
- [ ] **Step 2:** `pnpm --filter @coringa/server exec vitest run test/core/timers.test.ts` e `pnpm --filter @coringa/web exec vitest run
  test/model/local-room.test.ts` → os novos passam ou falham; os antigos que fixam ms mudam de valor.
- [ ] **Step 3:** ajustar o que falhar, revisando cada valor (o novo esperado é o antigo + ritmo).
- [ ] **Step 4:** as duas linhas → PASS.
- [ ] **Step 5:** commit `test(server, web): o prazo e o bot esperam o ritmo`.

### Task 3: A linha do tempo toca o ritmo fora do teto

**Files:**
- Modify: `packages/web/src/model/timeline.ts`, `packages/web/src/ui/table/InitiativeSword.tsx` (o import de `INITIATIVE_BANNER_MS`)
- Test: `packages/web/test/model/timeline.test.ts`, Create: `packages/web/test/model/pace-guard.test.ts`

**Interfaces:**
- Consumes: `paceBeatsMs`, `INITIATIVE_BANNER_MS` (Tarefa 1).
- Produces: em `buildTimeline`, ao vivo (`mode === 'live'`), cada item com ritmo > 0 usa `baseMs = ritmo` e `uncapped = true`, exceto quem
  outra regra já toma (cena, momento, cura, saída de fileira, voo da especial, golpe final): essas mantêm a duração delas. `paceBeatsMs` é
  chamado sobre a lista já filtrada (`visibleEvents`): o que o `skipForcedReaction` tira é a sua própria janela, que tem ritmo 0, e a soma
  não muda. `INITIATIVE_BANNER_MS` deixa de ser exportado por `timeline.ts` (os testes importam do protocolo).
  - `Beat.held: boolean`: a batida ficou fora do teto de decisão (`item.uncapped`). Só a guarda da folga lê.
  - O número do dano (`DamageNumber`, `FightHud`) já dura `anim.beatMs`: esticar a batida estica a animação, sem código novo.

- [ ] **Step 1: Write the failing tests**

```ts
it('ao vivo, com decisão esperando, o golpe e as faixas tocam o ritmo inteiro', () => {
  const beats = buildTimeline([attack('p2'), damage('p2', 'p1'), turn('p1')], { ...LIVE_P1, decisionPending: true });
  expect(beats.map((b) => b.durationMs)).toEqual([500, 1_100, 900]);
});
it('o catchUp segue como hoje', () => { /* mesmos eventos em catchUp: durações de BEAT_MS / 2, dentro de CATCH_UP_CAP_MS */ });
it('o golpe do Ataque Absoluto segue absorvido (0 ms)', () => { /* AbsoluteAttack + DamageDealt: o DamageDealt é quiet, 0 */ });
it('o passe da reação segue quieto e não corta a linha em curso', () => {
  expect(quietOnly([{ type: 'ReactionWindowClosed', responder: 'p2', trigger: { type: 'GUARD' } } as GameEvent])).toBe(true);
});
```

`pace-guard.test.ts`: lê `packages/engine/test/fixtures/golden-replays.json` (como `engine/test/golden.test.ts`, via `readFileSync` e
`new URL`), reexecuta cada partida com `createGame`/`applyAction` e, para cada passo que não termina em `GameOver` e para `viewer` `'p1'` e
`'p2'`, monta a linha do tempo com as opções do treino no `Stage` (`mode: 'live'`, `reducedMotion: false`, `decisionPending: true`,
`skipForcedReaction: false`, `holdOwnMoments: false`, `viewer`, `momentsBefore` contado com `momentsMs` como o `local-room`) e confere que a
soma das batidas com `held` não passa de `stepAllowanceMs(events, viewer, momentsBefore)`. Sem folga de 1 s: uma batida de ritmo que a folga
não contou (lado errado, índice errado) tem de reprovar. Se falhar num passo cuja causa não é o ritmo (cenas, curas e saídas já dividem o
teto de 8 s), parar e levar ao autor com o passo e os números: não afrouxar, não subir teto.

Em `animation.test.tsx`: `it('o número do dano fica à vista até o fim da batida do golpe')`: com o golpe do oponente e decisão esperando,
`[data-dano]` existe a 1 000 ms do começo da batida do `DamageDealt`.

- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/timeline.test.ts test/model/pace-guard.test.ts` → FAIL.
- [ ] **Step 3:** implementar em `buildTimeline`. Os testes antigos que fixam `BEAT_MS` para eventos que agora têm ritmo ao vivo mudam de
  valor: revisar um a um.
- [ ] **Step 4:** a mesma linha, e depois `pnpm --filter @coringa/web exec vitest run test/model test/ui/animation.test.tsx` → PASS.
- [ ] **Step 5:** commit `feat(web): a fronteira dos turnos toca no ritmo de leitura`.

### Task 4: As faixas novas e o cemitério explicado

**Files:**
- Modify: `packages/web/src/model/timeline.ts` (campo `ribbon` na `Beat`), `packages/web/src/model/effects.ts`, `packages/web/src/model/copy.ts`
- Test: `packages/web/test/model/effects.test.ts`

**Interfaces:**
- Produces:
  - `Beat.ribbon?: true`: ligado em `buildTimeline` (ao vivo) no `RowCardKept` com `reason === 'NO_ATTACK'` e `player === viewer`.
    `hasBanner` (effects) passa a aceitar `beat.ribbon === true`.
  - `bannerText` do `RowCardKept` `NO_ATTACK` com `player === names.me`: `` `${names.of(outro)} encerrou a vez sem atacar` ``; com
    `player !== names.me`, `null`.
  - `bannerRibbon` do `DeckReshuffled`: `{ title: 'O cemitério virou o monte', reason: 'o monte acabou, e o cemitério foi embaralhado' }`.
  - `GRAVEYARD_EMPTY_TEXT = 'O cemitério está vazio. Quando o monte acaba, o cemitério é embaralhado e vira o monte novo.'`

**Decisão do autor (2026-12-14): as três.** A explicação do cemitério vazio vai no motivo da fita do reembaralhar, no estado vazio do diálogo
do cemitério (`GRAVEYARD_EMPTY_TEXT`, usado só em `GraveyardDialog`) e num `TipCard` na lápide vazia, no mesmo esquema da dica da coleta
bloqueada (`useBlockedTip`, que a lápide já usa), com o texto `GRAVEYARD_EMPTY_TIP = 'Quando o monte acaba, o cemitério é embaralhado e vira o
monte novo.'`. Mais um teste em `test/ui`: `it('a lápide vazia explica a regra na dica, e o clique segue abrindo o diálogo')`.
Arquivos a mais: `packages/web/src/ui/table/CenterBand.tsx` e o teste de UI do centro da mesa.

**Limite conhecido:** o motor só emite `RowCardKept` `NO_ATTACK` quando a sua Defesa tem carta na frente (`actions/main.ts:94`). Com a sua
Defesa vazia, o turno sem ataque do oponente segue sem faixa.

- [ ] **Step 1: Write the failing tests**

```ts
it('"encerrou sem atacar" só para quem teve a carta guardada', () => {
  expect(bannerText(kept('p1', 'NO_ATTACK'), names /* me: p1, p2: Duda */)).toBe('Duda encerrou a vez sem atacar');
  expect(bannerText(kept('p2', 'NO_ATTACK'), names)).toBeNull();
  expect(bannerText(kept('p1', 'EMPTY_DEFENSE'), names)).toBeNull();
});
it('a batida do turno sem ataque do oponente tem faixa ao vivo', () => {
  const beats = buildTimeline([kept('p1', 'NO_ATTACK')], LIVE_P1);
  expect(bannerBeatAt(beats, 0, false)).toBe(beats[0]);
});
it('a fita do reembaralhar diz o motivo', () => {
  expect(bannerRibbon({ type: 'DeckReshuffled', count: 9 }, names)).toEqual({ title: 'O cemitério virou o monte', reason: 'o monte acabou, e o cemitério foi embaralhado' });
});
```

- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/effects.test.ts` → FAIL.
- [ ] **Step 3:** implementar; o teste de `bannerText` do `DeckReshuffled` que já existe segue valendo (o título não muda).
- [ ] **Step 4:** a mesma linha → PASS; `test/ui` do diálogo do cemitério, se fixar o texto vazio, ajustado.
- [ ] **Step 5:** commit `feat(web): faixa do turno sem ataque e o cemitério vazio explicado`.

### Task 5: A revelação do Equipar do oponente voa

**Files:**
- Modify: `packages/web/src/model/table-motion.ts`, `packages/web/src/ui/anim/Leaving.tsx`, `packages/web/src/ui/anim/useBeatPlayer.ts`
  (`Run.reveals`), `packages/web/src/ui/table/PlayerField.tsx` (âncora `data-area-mao={player.id}` na `.area-mao`)
- Test: `packages/web/test/model/table-motion.test.ts`, `packages/web/test/ui/animation.test.tsx`

**Interfaces:**
- Consumes: `REVEAL_FLIGHT_MS`, `REVEAL_STAGGER_MS` (Tarefa 1); a curva `exitCurveFrames`.
- Produces:
  - `REVEAL = { staggerMs: REVEAL_STAGGER_MS, liftAtMs: 80, flightMs: 520, settleMs: 140 } as const` (descola, voa, assenta), com
    `liftAtMs + flightMs + settleMs ≤ REVEAL_FLIGHT_MS`.
  - `revealsOf(beats: readonly Beat[], me: PlayerId): ReadonlyMap<string, number>`: id da numérica colocada pelo outro → instante (ms) em
    que ela descola (`beat.startMs + i * REVEAL.staggerMs`). Só ao vivo e com movimento (quem decide é a máquina, como `arrivalsOf`). As
    trocadas (`replaced`) não entram: seguem como hoje.
  - No `Leaving`: depois do `state`, cada carta de `run.reveals` fica escondida (`visibility`) e chega sem mola (`instant`); uma cópia parte
    de `[data-area-mao="<id do outro>"]` (o centro dela, escala da carta mini) e faz a curva até a vaga, sem morcegos nem pulo de número; no
    fim do assentar a de verdade aparece com a poeira da mesa (`dustPerCard` das que pousam juntas). `cut` e `state` novo tiram as cópias e
    mostram as cartas, como na chegada da especial. As cópias levam `data-revelando`, nunca `data-saindo`.
  - `recoilsOf`/`landingsOf` não tocam nas cartas de `revealsOf` (o mesmo cuidado de `arrivalsOf`).

- [ ] **Step 1: Write the failing tests**

```ts
it('revealsOf: as do outro, escalonadas; as suas e as trocadas, não', () => {
  const beats = buildTimeline([placed('p1', 2), placed('p2', 3, { replaced: 1 })], LIVE_P1);
  const start = beats[1]!.startMs;
  expect([...revealsOf(beats, 'p1')]).toEqual([['p2-n0', start], ['p2-n1', start + 70], ['p2-n2', start + 140]]);
});
it('o voo da revelação cabe na batida dela', () => {
  expect(REVEAL.liftAtMs + REVEAL.flightMs + REVEAL.settleMs).toBeLessThanOrEqual(REVEAL_FLIGHT_MS);
});
it('com movimento reduzido ou no catchUp, nada voa', () => { /* revealsOf vazio */ });
```

Em `animation.test.tsx`: `it('a numérica do oponente na revelação voa da área da mão dele e aparece no fim')`: a cópia `[data-revelando]`
existe durante a batida, a carta de verdade está escondida, e depois da batida não há cópia e a carta está visível; com `cut`, idem na hora.

- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/table-motion.test.ts test/ui/animation.test.tsx` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** a mesma linha → PASS.
- [ ] **Step 5:** commit `feat(web): as numéricas do oponente voam às fileiras na revelação`.

### Task 6: O cemitério vira monte à vista

**Files:**
- Modify: `packages/web/src/model/table-motion.ts`, `packages/web/src/ui/anim/useBeatPlayer.ts` (`Run.reshuffle`), Create:
  `packages/web/src/ui/anim/Reshuffle.tsx` (a camada dos versos, dentro do `FxLayer`), Modify: `packages/web/src/ui/table/CenterBand.tsx`,
  `packages/web/src/ui/anim/Stage.tsx` (montar a camada)
- Test: `packages/web/test/model/table-motion.test.ts`, `packages/web/test/ui/animation.test.tsx`

**Interfaces:**
- Consumes: `RESHUFFLE_MS` (Tarefa 1); `exitCurveFrames`; o som `embaralhar` (já toca no `DeckReshuffled`).
- Produces:
  - `RESHUFFLE = { backs: 6, staggerMs: 90, liftAtMs: 100, flightMs: 700, settleMs: 150 } as const`, com
    `(backs - 1) * staggerMs + liftAtMs + flightMs + settleMs ≤ RESHUFFLE_MS`.
  - `reshuffleOf(beats: readonly Beat[]): { startMs: number; backs: number } | null`: a batida do `DeckReshuffled` (ao vivo, com movimento),
    `backs = Math.min(RESHUFFLE.backs, event.count)`.
  - `Reshuffle`: versos (só desenho, `aria-hidden`, sem `data-card-id`) saem de `[data-cemiterio]` e voam em curva a `[data-monte]`.
  - `reshuffleOf` devolve também `graveTop: Card | null` e `graveCount: number`: o cemitério como estava no instante do reembaralhar. O
    `DeckReshuffled` vem no mesmo passo do golpe que fecha a rodada, depois das saídas de fileira (conferido nos golden replays: `DamageDealt >
    CardsRemovedFromRow × 2 > InitiativeDecided > RoundStarted > DeckReshuffled > CardsDealt`), então `run.before` não serve: `graveCount =
    event.count`, e `graveTop` é a última carta que foi ao cemitério antes dele no passo (a última de `CardsRemovedFromRow` ou de outro evento
    que manda carta ao cemitério), ou o topo de `run.before.graveyard` se nenhuma foi.
  - `CenterBand`: enquanto a batida do reembaralhar não passou do descolar do último verso, a lápide mostra `graveTop` e `graveCount`. O
    número do monte não é segurado: mostra o de agora, e os versos voam para ele. Lido do contexto da animação (`useAnim`), sem regra de
    jogo. `cut`/`state` novo: mostra o de agora na hora.

- [ ] **Step 1: Write the failing tests**

```ts
it('reshuffleOf: a batida do reembaralhar, até 6 versos', () => {
  const beats = buildTimeline([{ type: 'DeckReshuffled', count: 40 }], LIVE_P1);
  expect(reshuffleOf(beats)).toMatchObject({ startMs: beats[0]!.startMs, backs: 6, graveCount: 40 });
});
it('reshuffleOf: o topo é a última carta que caiu no mesmo passo', () => {
  const beats = buildTimeline([exit('p2', 'ATK', 'n7'), exit('p1', 'DEF', 'n3'), { type: 'DeckReshuffled', count: 12 }], LIVE_P1);
  expect(reshuffleOf(beats)?.graveTop?.id).toBe('n3');
  expect(reshuffleOf(buildTimeline([{ type: 'DeckReshuffled', count: 2 }], LIVE_P1))?.backs).toBe(2);
});
it('o voo dos versos cabe na batida', () => {
  expect((RESHUFFLE.backs - 1) * RESHUFFLE.staggerMs + RESHUFFLE.liftAtMs + RESHUFFLE.flightMs + RESHUFFLE.settleMs).toBeLessThanOrEqual(RESHUFFLE_MS);
});
```

Em `animation.test.tsx`: `it('o cemitério segue cheio até os versos saírem, e o monte sobe no pouso')` e `it('o pulo mostra o estado novo na
hora')`.

- [ ] **Step 2:** a linha da Tarefa 5 → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** commit `feat(web): os versos do cemitério voam ao monte quando ele acaba`.

### Task 7: Ajuste com o autor, verificação e PR

- [ ] **Step 1:** `pnpm dev:web` e o treino (`/treino?semente=<texto>&nivel=medio`) no navegador: um turno inteiro do bot (especial, ataque,
  dano, Guarda, "pode reagir"), uma revelação do Equipar, um turno sem ataque e um reembaralhar (achar uma semente que chegue ao monte vazio:
  `e2e/medir-cena.ts` ou avançando rodadas), em 360 px, tablet e PC; o toque para pular. Movimento reduzido.
- [ ] **Step 2:** mostrar ao autor; ajustar os números só em `PACE_MS`/`REVEAL`/`RESHUFFLE` (os testes de "cabe na batida" seguem valendo).
- [ ] **Step 3:** online com dois navegadores (`pnpm dev:server` + `pnpm dev:web`): o relógio do turno só corre depois do ritmo.
- [ ] **Step 4:** `pnpm check` e `pnpm e2e` → verdes. Esperas fixas que quebrarem passam a esperar o estado, nunca o tempo.
- [ ] **Step 5:** revisão do advisor sobre a branch inteira; corrigir o que ele apontar.
- [ ] **Step 6:** push e PR para a `main` (`feat: ritmo de leitura na fronteira dos turnos e o cemitério que vira monte`), corpo com o que
  mudou, os números finais e a nota de que o PR 2 a 4 da missão vêm depois. Merge só com `check` e `e2e` verdes; depois, apagar o worktree.
