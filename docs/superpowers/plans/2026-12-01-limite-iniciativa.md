# O limite de 1 J e 1 Q da iniciativa (regra 9): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** ligar em toda partida o limite que hoje só a medição usa (`initiativeFaceCap`). O corte ganha um evento próprio, a mesa o
mostra igual à queimada do limite da mão, e o tutorial ganha uma dica.

**Arquitetura:** o motor já corta (`flow.ts`, `startEquipRound`). Este plano faz quatro coisas:
- põe a chave no `DEFAULT_CONFIG`;
- cria o evento `InitiativeCapPenalty`;
- regrava as partidas de referência e sobe as versões;
- leva o evento ao simulador, à web e ao tutorial, pelos mesmos caminhos do `HandLimitPenalty` com `BURN`.

**Tecnologias:** TypeScript no Node 24 puro (engine, protocol, sim, server); Vite, React e Vitest na web; Playwright nos E2E.

**Spec:** `docs/superpowers/specs/2026-12-01-limite-iniciativa-design.md` (aprovada, `decisoes.md` 2026-12-01 (5)).

## Restrições globais

- Imports relativos terminam em `.ts`; só sintaxe apagável; `import type` para tipos.
- Mensagens, comentários e textos do jogo em pt-BR; identificadores em inglês.
- `pnpm check` antes de cada commit (o pre-commit roda a versão rápida). **Nunca** use `--no-verify`.
- O evento novo: `{ type: 'InitiativeCapPenalty'; player: PlayerId; cards: SpecialCard[] }`.
- A ordem dos eventos na distribuição:
  - `CardsDealt` → `InitiativeCapPenalty` (se houve corte) → `HandLimitPenalty` (se houve queimada).
  - Os cortados entram no cemitério antes dos queimados.
- As versões: `RULES_VERSION` 9, `STATE_SCHEMA` 9, `PROTOCOL_VERSION` 4.
- Os textos (exatos, com o `cardText` e o `listText` da web, como no ramo `BURN`):
  - Faixa e histórico, para você: `Com a iniciativa, só 1 J e 1 Q por Equipar: ${lista} ${foi|foram} para o cemitério`.
  - Para o oponente: `${nome} tem a iniciativa: só 1 J e 1 Q por Equipar; ${lista} ${foi|foram} para o cemitério`.
  - A dica do tutorial: `Quem tem a iniciativa fica com só 1 J e 1 Q das cartas recebidas no Equipar; o J ou a Q a mais vai para o cemitério.`
- Os replays guardados antes (config sem a chave) continuam sem o corte: a chave segue opcional no `RulesConfig`, e só o
  `DEFAULT_CONFIG` a liga. **O `makeConfig` faz spread:** `{ initiativeFaceCap: undefined }` explícito desliga o corte. Não mude o
  `makeConfig`: é isso que mantém os replays antigos.
- **O contador do corte sobe para toda J ou Q recebida por quem tem a iniciativa, também a que a queimada leva** (no motor,
  `kept[card.kind]++` vem antes do ramo da queimada). A previsão do tutorial e o `keptOf` do `medir-especiais.ts` seguem a mesma conta.
- **Commits:** o typecheck do pre-commit é do repositório inteiro, e os `switch` exaustivos e o `Record<GameEvent['type'], …>` do
  `sound.test` acusam o tipo novo. Por isso, **as Tarefas 1 a 4 saem num commit único** (o motor, os golden, as versões, o sim e a web).
  O hook faz o typecheck da **árvore de trabalho**, então nem um commit só do `estado.md` passa no meio delas. Para cumprir a regra 2,
  **antes da Tarefa 1** sai um commit do `estado.md` dizendo "Tarefas 1 a 4 em curso, commit único; se a sessão cair, o código sem
  commit está na árvore do worktree, e o próximo passo é terminar a Tarefa 4 e commitar". As Tarefas 5 e 6 têm commits próprios.

## Foco da revisão

1. **A mão cheia recebendo J, J** (spec, regra 5): o 1º J é queimado (`HandLimitPenalty`), o 2º é cortado (`InitiativeCapPenalty`), e
   nenhum J fica. Teste na Tarefa 1.
2. **O oponente vê o corte:** a `view` não redige o evento (é o cemitério, público). Teste na Tarefa 1.
3. **Duas cartas cortadas na mesma rodada** (J, Q, J, Q): uma faixa só, com as duas cartas e "foram". Teste na Tarefa 4.
4. **Replay antigo:** uma config gravada sem a chave reproduz a partida sem o corte. Teste na Tarefa 1.
5. **A semente do tutorial:** a previsão da mão (`tutorial-seed.ts`) tem de bater com o motor também quando o corte acontece; senão a
   procura pode escolher uma semente cujo tutorial corta uma carta. Teste na Tarefa 3.

---

### Tarefa 1: o motor (regra ligada e evento)

**Arquivos:**
- Modificar:
  - `packages/engine/src/types.ts`: o evento novo na união `GameEvent`, perto do `HandLimitPenalty`; o comentário do `initiativeFaceCap`
    deixa de dizer "só para a medição".
  - `packages/engine/src/config.ts`: `initiativeFaceCap: true` no `DEFAULT_CONFIG`, com o comentário "regra 9, decisoes.md 2026-12-01 (3)".
  - `packages/engine/src/flow.ts`: emite o evento; atualizar o comentário.
- Testes: `packages/engine/test/initiative-face-cap.test.ts` (renomear o `describe` para "o limite da iniciativa (regra 9)").

**Interfaces:**
- Produz: `GameEvent` com `{ type: 'InitiativeCapPenalty'; player: PlayerId; cards: SpecialCard[] }`.

- [ ] **Passo 1: ajustar e acrescentar os testes** em `initiative-face-cap.test.ts`:
  - O `dealing` passa a **omitir** a chave quando `cap` é `undefined`: `config: cap === undefined ? {} : { initiativeFaceCap: cap }`.
  - O caso "sem a chave" vira **"com `initiativeFaceCap: false`, tudo vai à mão"**, e o `dealing` passa `false` explicitamente.
  - Novo, **"a regra vale no padrão"**: `dealing(undefined, { p1: ['J','Q','J','Q'], p2: [2,3,4,5] })` → a mão de P1 é `['J','Q']`.
  - Novo, **"um replay gravado sem a chave roda sem o corte"**: monte a config como um replay antigo, `const { initiativeFaceCap: _,
    ...old } = makeConfig({ hp: 100, rowLimit: 7 })`, use-a no lugar da do `setup` (com o mesmo deal) e confira que a mão de P1 é
    `['J','Q','J','Q']`.
  - Novo, **"o corte emite o evento, depois do CardsDealt"**: o mesmo deal. O índice do `InitiativeCapPenalty` é maior que o do
    `CardsDealt` de P1, e o evento é `{ type: 'InitiativeCapPenalty', player: P1, cards: [<o 2º J>, <a 2ª Q>] }`, comparando os `kind`:
    `['J','Q']`.
  - Novo, **"a mão cheia recebendo J, J"**: P1 começa com 4 especiais na mão (K, K, A, A) e recebe `['J','J',6,7]`.
    - Os dois J vão ao cemitério.
    - Sai `HandLimitPenalty` com `cards` igual ao 1º J e `InitiativeCapPenalty` com `cards` igual ao 2º J.
    - O `InitiativeCapPenalty` vem antes do `HandLimitPenalty`.
    - Use o `setup` com `p1: { hand: [...] }` (o mesmo formato do `hand-limit.test.ts`).
  - Novo, **"o oponente vê o corte"**: `viewEvents(events, P2)` (`view.ts`) mantém o
    `InitiativeCapPenalty` de P1 com as `cards`.
- [ ] **Passo 2: rodar e ver falhar**
  - Rodar: `pnpm --filter @coringa/engine exec vitest run test/initiative-face-cap.test.ts`
  - Esperado: FAIL no padrão, no evento e na vista.
- [ ] **Passo 3: implementar**
  - `flow.ts`: depois do `toGraveyard(s, capSpent)`, um `ev.push({ type: 'InitiativeCapPenalty', player: p.id, cards: capSpent })`, antes do
    bloco da queimada.
  - `config.ts`: a chave no padrão.
  - A `view` não precisa mudar (ela só redige o `CardsDealt`).
- [ ] **Passo 4: rodar a suíte do motor**
  - Rodar: `pnpm --filter @coringa/engine exec vitest run`
  - Esperado: os novos passam.
  - Podem falhar:
    - os snapshots golden: é a Tarefa 2; não aceite o `-u` aqui;
    - o `rules-version`;
    - cenários que distribuem 2 J ou 2 Q a quem tem a iniciativa.
  - Para cada cenário desses: se o teste não é sobre o limite, fixe `config: { initiativeFaceCap: false }` no `setup` dele, com um
    comentário curto; se for sobre a distribuição, ajuste o esperado à regra 9.
- [ ] **Passo 5:** sem commit (ver "Commits" nas restrições).

### Tarefa 2: as partidas de referência e as versões

**Arquivos:**
- Modificar:
  - `packages/engine/test/fixtures/golden-replays.json` (regravado);
  - `packages/engine/test/__snapshots__/golden/*`;
  - `packages/engine/src/version.ts`: `RULES_VERSION = 9`;
  - `packages/engine/test/rules-version.test.ts`: a linha `9` com o comentário "regra 9 (decisoes.md 2026-12-01 (3)): quem tem a iniciativa
    fica com 1 J e 1 Q por Equipar; o evento `InitiativeCapPenalty`. Os commits seguintes da mesma branch trocam só este digest.";
  - `packages/server/src/core/timers.ts`: `STATE_SCHEMA = 9`;
  - `packages/protocol/src/constants.ts`: `PROTOCOL_VERSION = 4`.

- [ ] **Passo 1:** `pnpm --filter @coringa/sim record-golden`.
- [ ] **Passo 2: revisar os snapshots**
  - Rodar: `pnpm --filter @coringa/engine exec vitest run`.
  - Esperado: mudam os resumos de `greedy-0`, `greedy-3`, `turtle-0`, `sem-escolha` e `sem-selvagens`. Na `greedy-3`, o vencedor passa de
    p1 a p2.
  - As outras 6 só podem mudar onde o resumo mostra a config (a chave nova).
  - Qualquer outra diferença é um defeito: pare.
  - Depois: `pnpm --filter @coringa/engine exec vitest run -u`.
- [ ] **Passo 3: as versões**
  - Subir as três versões.
  - Rodar o `rules-version.test.ts`, copiar o digest que a mensagem imprime para a linha `9` e rodar de novo.
  - Esperado: PASS.
- [ ] **Passo 4:** sem commit (ver "Commits" nas restrições).

### Tarefa 3: o simulador e a semente do tutorial

**Arquivos:**
- Modificar:
  - `packages/sim/src/play/text.ts`: case novo, `${who(e.player)} tem a iniciativa: só 1 J e 1 Q por Equipar; ${cardsText(e.cards)} ao
    cemitério`;
  - `packages/sim/src/metrics.ts`: `'InitiativeCapPenalty'` no `MECHANICS`, logo depois de `'HandLimitPenalty'`;
  - `packages/sim/scripts/medir-especiais.ts`: o argumento `variante` vira `sem-limite`, que passa `initiativeFaceCap: false`; o relatório
    padrão (`especiais.md`) passa a ser com a regra, e o outro, `especiais-sem-limite.md`; o cabeçalho e os textos dizem "sem o limite
    da iniciativa";
  - `packages/sim/reports/`: os dois relatórios trocam de nome para não mentir (`git mv especiais.md especiais-sem-limite.md` e
    `git mv especiais-variante.md especiais.md`, nessa ordem); os títulos dentro deles seguem os nomes; as referências em
    `docs/memoria/notas/medicao-especiais.md` acompanham;
  - `packages/sim/src/tutorial-seed.ts`: a previsão conhece o corte.
- Testes: `packages/sim/test/tutorial-seed.test.ts` e o teste de texto do sim, se houver um que liste os eventos.

**Interfaces:**
- Consome: o evento da Tarefa 1.
- Produz: `TutorialDeal.burnedByEquip2` passa a contar as especiais de `p1` que foram ao cemitério até o 2º Equipar, pela queimada **ou
  pelo corte**. O nome do campo fica; o comentário diz isso.

- [ ] **Passo 1: o teste da previsão**
  - Em `tutorial-seed.test.ts`: **"a previsão da mão bate com o motor até o 2º Equipar, também com o corte"**.
  - Para as sementes `tutorial-0` a `tutorial-399`:
    - Jogue o motor até a distribuição do 2º Equipar: no 1º, cada jogador manda todas as numéricas para `ATK`, por `legalActions` ou
      pela ação de Equipar que os testes do sim já usam.
    - Confira que a mão de `p1` ordenada é `tutorialHand(seed, 2, 'p1')`.
    - Confira que o número de especiais de `p1` no cemitério é `tutorialDeal(seed).burnedByEquip2`.
  - Afirme também que pelo menos uma das 400 sementes tem corte de `p1`, para o teste provar alguma coisa. Se nenhuma tiver, aumente a
    faixa.
- [ ] **Passo 2: rodar e ver falhar:** `pnpm --filter @coringa/sim exec vitest run test/tutorial-seed.test.ts`.
- [ ] **Passo 3: implementar o corte em `dealt()` e em `startOfGame()`**
  - No 1º Equipar (criação do jogo), os cortados de `p1` estão no cemitério do estado criado: some-os a `burned` quando
    `initiative === ME`.
  - Em cada Equipar seguinte em que `p1` tem a iniciativa, conte J e Q do bloco de `p1`. A partir do 2º do mesmo tipo, `burned += 1` e
    a carta não entra na mão.
  - O corte vem antes do teste do limite da mão, como no motor, e **o contador sobe também para a J ou a Q que a queimada leva**.
  - Acrescente um teste unitário à mão para isso, sem depender das 400 sementes: monte o caso da mão cheia recebendo J, J.
    - Se `dealt()` não aceitar um deck montado, extraia a conta de um bloco para uma função pura exportada:
      `keepFromBlock(hand: SpecialKind[], block: SpecialKind[], capped: boolean, max: number): { hand: SpecialKind[]; burned: number }`.
    - Teste nela: a mão `['K','K','A','A']`, o bloco `['J','J']` e `capped` dão `burned: 2` e a mesma mão.
- [ ] **Passo 4: rodar**
  - `pnpm --filter @coringa/sim exec vitest run`.
  - Esperado: PASS, com o `TUTORIAL_SEED` ainda `tutorial-381` (a medição da spec: sem corte nos dois primeiros Equipar).
  - Se o teste "é a de menor índice" falhar, pare e relate: o tutorial do autor mudaria.
- [ ] **Passo 5:** sem commit (ver "Commits" nas restrições).

### Tarefa 4: a web (faixa, histórico, voo e som)

**Arquivos:**
- Modificar:
  - `packages/web/src/model/effects.ts`: um case ao lado do `HandLimitPenalty`, com os textos exatos das restrições globais e o mesmo
    `foi`/`foram`;
  - `packages/web/src/model/timeline.ts`: `case 'InitiativeCapPenalty': return bannerMoving(event.cards.map((c) => c.id));`;
  - `packages/web/src/model/table-motion.ts`: o evento junto do `HandLimitPenalty` nos dois `switch` (as cartas saindo, `add(event.cards,
    false)`, e o lugar `hand`).
- Testes:
  - `packages/web/test/model/effects.test.ts`;
  - `packages/web/test/model/timeline.test.ts`: a linha da tabela, `kind: 'banner'` e as `cards`;
  - `packages/web/test/model/sound.test.ts`: a amostra do tipo novo; o "38 tipos" vira 39; o som sai igual ao da queimada.

- [ ] **Passo 1: os testes**
  - effects: a frase para `p1` com uma carta (J♠ → "foi"), a frase para o oponente e a frase com J e Q ("foram").
  - timeline: a classificação `banner` com as cartas.
  - sound: o evento novo dá o mesmo som que o `HandLimitPenalty` `BURN` com a mesma carta.
- [ ] **Passo 2: ver falhar:** `pnpm --filter @coringa/web exec vitest run test/model`.
- [ ] **Passo 3: implementar** os três cases.
- [ ] **Passo 4:** `pnpm --filter @coringa/web exec vitest run` e `pnpm --filter @coringa/web typecheck`. Esperado: PASS.
- [ ] **Passo 5: o commit único das Tarefas 1 a 4.** Antes, rode `pnpm check` (verde). Mensagem: `feat: regra 9, o limite de 1 J e 1 Q
  da iniciativa (evento InitiativeCapPenalty)`; o corpo diz qual regra mudou e quais partidas de referência mudaram (exigência do
  CLAUDE.md), e que sobem `RULES_VERSION` 9, `STATE_SCHEMA` 9 e `PROTOCOL_VERSION` 4. Inclua o `estado.md`.

### Tarefa 5: a dica do tutorial

**Arquivos:**
- Modificar:
  - `packages/web/src/model/tutorial.ts`: `HintId` ganha `'initiativeCap'`. Na `HINTS`, logo antes de `limit`, entra
    `{ id: 'initiativeCap', zone: 'hand', holds: ({ view, events }) => events.some((e) => e.type === 'InitiativeCapPenalty' && e.player === view.me) }`,
    com o comentário "o limite da iniciativa (regra 9): um J ou uma Q seus acabaram de ir ao cemitério".
  - `packages/web/src/model/tutorial-copy.ts`: `initiativeCap` com o texto exato das restrições globais.
- Testes:
  - `packages/web/test/model/tutorial.test.ts`: a lista de ids (linha 41) e o caso novo;
  - `packages/web/test/model/tutorial-copy.test.ts`: os parágrafos.

- [ ] **Passo 1: os testes**
  - O corte de P1 dá `{ id: 'initiativeCap', zone: 'hand' }`; o corte de P2 dá `null`. É o mesmo molde do teste `limit` (linha 185).
  - O texto da dica.
- [ ] **Passo 2: ver falhar.**
- [ ] **Passo 3: implementar.**
- [ ] **Passo 4:** `pnpm --filter @coringa/web exec vitest run test/model/tutorial*`. Esperado: PASS.
- [ ] **Passo 5: commit** (`feat(web): a dica do tutorial para o corte da iniciativa`).

### Tarefa 6: as regras escritas e a memória

**Arquivos:**
- Modificar:
  - `docs/JOGO-DO-CORINGA-4.0.md`: o 5.3 vira o texto da spec ("Limites ao receber", a) Iniciativa, b) Mão), sem renumerar;
  - `docs/memoria/diario.md`: uma entrada nova, com os `Ruling:` das tarefas;
  - `docs/memoria/estado.md`.

- [ ] **Passo 1:** o texto das regras, copiado da spec.
- [ ] **Passo 2:** procure no repositório citações do "5.3" e da "regra 5.3": `grep -rn "5\.3" docs packages/web/src`. Ajuste o que
  disser só "limite da mão" onde a referência mudou de sentido.
- [ ] **Passo 3: commit** (`docs: a regra 9 no texto das regras; diário e estado`).

### Tarefa 7: verificação final e PR

- [ ] **Passo 1:** commitar o `estado.md` com "rodando o check e o E2E" (regra 2 do CLAUDE.md, antes de job longo).
- [ ] **Passo 2: `pnpm check`.** Esperado: verde.
- [ ] **Passo 3: `pnpm e2e`.**
  - Os E2E que andam além do 2º Equipar podem ver a partida mudar: o `fluidez` (rodada 5), o `power` (J de nível 3) e o `replay` (o
    número de passos).
  - Só a semente `e2e2631-1` foi medida. Vários E2E abrem `/treino?semente=e2e2631`, sem o `-1`, e o servidor de teste usa
    `E2E_SEED=e2e2631`: nada foi conferido para eles.
  - Ajuste cada um à partida nova, conferindo pela tela que o que ele testa continua acontecendo. Nunca afrouxe uma asserção para passar.
- [ ] **Passo 4:** commitar o `estado.md` de novo, com "rodando o portão do Difícil e a calibração". Depois, `pnpm sim:dificil
  --recomecar` (a regra mudou) e `pnpm sim:calibrate`, em segundo plano.
  - Grave os relatórios.
  - Se o portão do Difícil reprovar, pare e relate ao autor.
- [ ] **Passo 5:** abrir o PR para a `main`, com o resumo e o que muda no deploy (salas encerradas, abas recarregadas). **Sem
  auto-merge e sem merge** até o "sim" do autor.
