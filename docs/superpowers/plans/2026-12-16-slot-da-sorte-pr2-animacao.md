# Slot da Sorte — PR 2 (a animação) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement
> this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a roleta do Slot da Sorte na mesa, com o GIRAR do dono, o giro sincronizado pelo servidor (`spin`), os sons, a vibração e as
duas correções que o autor viu na prévia do PR 1.

**Architecture:**
- **O motor sorteia antes de a rodada seguinte começar.** A ordem errada da prévia (o Slot depois de "Rodada 5 · Ataque") vem do motor, e
  não da linha do tempo. Conferido com o `slotdemo.json`: o passo 14 (`RESURRECT`) emite `Resurrected RoundStarted LuckSlotDrawn`. O
  `advanceResurrection` começa a rodada, e o gancho de `applyAction` só sorteia depois. Além da ordem, a pool fica errada: a compra da
  rodada pode reembaralhar o cemitério antes do sorteio. A correção já foi feita na onda do PR 1 (`cfe1dafd`, Task 1).
- **A folga do Slot fica fora do teto**, como o ritmo de leitura: `slotsMs(events)` soma, para cada `LuckSlotDrawn`, abertura + espera +
  giro (+ o extra da especial). Por construção, o teto dos passos com Slot é "a soma dos Slots mais o teto atual".
- **O Slot é uma barreira no player.**
  - A linha do tempo continua montada com a duração máxima de cada Slot (o `pace-guard` e a folga continuam valendo).
  - O `useBeatPlayer` toca em segmentos cortados depois de cada Slot. O segmento seguinte só é agendado quando o Slot termina: no fim do
    giro, ou no salto do pular.
  - Nada já agendado é deslocado. O único reagendamento são os três timers internos do Slot, no pular.
- **O `spin` é um aviso sem ack**, como o `ready`:
  - o servidor confere o dono, a ordem e o passo;
  - encurta o relógio, sem nunca alongá-lo;
  - manda o prazo novo aos dois assentos.
- **A roleta é uma cena do chunk das cenas** (`SCENES.LUCK_SLOT`). O botão GIRAR e o texto do oponente moram fora da sobreposição
  `aria-hidden`, num controle pequeno do bundle inicial (`SlotControl`). Assim o botão funciona mesmo sem o chunk.

**Tech Stack:** TypeScript no Node ≥ 24.2 sem bundler (fora da web), Vitest, React + Motion (`LazyMotion`) na web, Web Audio sintetizado,
Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-slot-da-sorte-design.md` ("Protocolo e servidor", "Web", "Entrega em dois PRs", item 2).
**PR 1:** `docs/superpowers/plans/2026-12-16-slot-da-sorte-pr1-regra.md`.

## Global Constraints

- Mensagens, comentários e textos em pt-BR; identificadores em inglês.
- Imports relativos com `.ts`; `import type` para tipos; nada de `enum`, `namespace` ou parameter properties. **Nunca**
  `--preserve-symlinks`.
- Nunca `--no-verify` nem `SKIP_SIMPLE_GIT_HOOKS=1`. Motor, protocolo, servidor e lógica da web pedem `pnpm check` (o pre-push roda);
  componentes e estilos passam pelos hooks.
- **Nenhuma regra na web.** O sorteio, a pool e o prêmio vêm dos eventos e da `view`. A animação nunca decide nem altera o resultado.
- **Durações no protocolo.** Os tempos que o relógio e o Bot esperam (`SLOT_*_MS`) moram em `packages/protocol/src/scenes.ts`, lidos pelo
  servidor, pelo treino e pela web. Os instantes finos dentro do giro moram em `web/src/model/slot-motion.ts`, nunca no CSS. Um teste
  amarra o fim deles às constantes do protocolo.
- **Fotossensibilidade:**
  - `LUCK_SLOT` entra em `NO_INVERT`;
  - a cortina sobe e desce uma vez por Slot, pela `FlashLock`;
  - a explosão da especial fica contida na moldura (opacidade e escala, sem clarão de tela);
  - com movimento reduzido, nada pisca.
- **JS inicial ≤ 205 KB gzip.** A cena, o rolo e o voo entram no chunk das cenas. No bundle inicial ficam só `SlotControl` (o botão e o
  texto) e `haptics.ts`.
- **Deploy:**
  - o servidor anuncia `spin?: true` no `RoomMessage`, como o `chat`. O cliente novo só manda `spin` a um servidor que anuncia, e o cliente
    antigo nunca manda;
  - o servidor novo repassa `{ t: 'spin' }` também a uma aba antiga aberta. Ela o ignora: o `switch` de `#onMessage` em `client.ts`
    não tem `default`, e um `t` desconhecido não fecha nem reconecta;
  - `PROTOCOL_VERSION` não sobe;
  - `GameRecord.slotSpins?` é opcional: registro sem ele ignora o `spin`;
  - salas abertas antes do deploy não têm `luckSlot` na config e não sorteiam.
- **Cada commit fica verde.** A Task 2 tira `SLOT_MOMENT_MS` e já ajusta quem o importa. Entre a Task 4 e a Task 7, a batida do Slot toca
  com o painel de título (o fallback da `BeatOverlay`), sem quebrar nada.
- A branch é `feat/slot-da-sorte`, em cima do PR 1 (ainda não publicado: o autor quer ver tudo junto na prévia antes de qualquer PR).

## Decisões deste plano (o que a spec deixou ao construtor)

| Decisão | Valor | Por quê (uma linha) |
|---|---|---|
| Abertura | `SLOT_INTRO_MS = 1_600` | O tempo da tabela da spec; o mesmo `SLOT_MOMENT_MS` de antes, que já está no ritmo da mesa. |
| Espera | `SLOT_WAIT_MS = 5_000` | É a da spec ("até 5 s"), contada de quando o botão aparece. |
| Giro (numérica) | `SLOT_SPIN_MS = 5_000` | Do clique ao fim da entrega, como pede a tabela. |
| Extra da especial | `SLOT_SPECIAL_EXTRA_MS = 600` | A câmera lenta e o carimbo "CARTA ESPECIAL!" (spec: "cerca de 0,6 s"). |
| Espera do Bot e do replay | `SLOT_BOT_WAIT_MS = 1_000` | O Bot "gira depois de cerca de 1 s". O replay usa o mesmo valor (gira 1 s depois de o botão apareceria), para quem assiste ver a moldura aberta antes do giro. Padrão; o autor confere na prévia. |
| Folga por Slot | `slotAllowanceMs(e, wait = SLOT_WAIT_MS) = 1_600 + wait + 5_000 (+600)` | Pior caso de 11,6 s (12,2 s na especial), fora do `min(cap, …)`. |
| Teto com vários Slots | sem teto próprio: `stepAllowanceMs = min(cap, cenas…) + slotsMs + paceMs` | Cada Slot precisa da entrega inteira, e o número de Slots por passo já é limitado pela regra (no máximo 2 quinas por jogador, mais a cadeia). |
| `SLOT_MOMENT_MS` | sai; `SCENE_MS.LuckSlotDrawn` sai | Ficaria contado duas vezes; o Slot tem a conta dele (`slotsMs`). |
| Mensagem | cliente → servidor `{ t: 'spin'; seq; slot }`; servidor → cliente `{ t: 'spin'; seq; slot; deadline }` | O `seq` evita aplicar um `spin` atrasado ao Slot de outro passo; o `deadline` acerta o relógio dos dois. |
| `slot` | o índice do `LuckSlotDrawn` entre os `LuckSlotDrawn` do passo (0, 1, …), `LIMITS.slotsPerStep = 8` | É o que os dois lados contam igual a partir dos mesmos eventos. |
| Ack | nenhum (fire-and-forget) | O `#request` dá o socket por morto sem ack em `ACK_TIMEOUT_MS`, e um aviso visual não justifica isso. |
| Validação | `seq === slotSpins.seq`, `slot === spunAt.length` (estrita ordem), dono do `LuckSlotDrawn` = quem mandou | "Só do dono, uma vez, só o Slot da vez" (spec). Repetido, fora de ordem ou atrasado: ignorado, sem strike nem `maxMalformed`. |
| Piso | `floor_0 = stepAt + lead_0 + INTRO`; `floor_k = spunAt[k−1] + spin_{k−1} + lead_k + INTRO` | O dono não adianta o relógio do outro mandando `spin` antes de a roleta abrir. |
| Encurtar | `runsFrom' = min(runsFrom, max(now, floor) + remaining_k)`; prazo, `passHeldUntil` e itens `reactionMin` andam o mesmo delta | Nunca alonga; só encurta se nenhum passo veio depois (`record.seq === slotSpins.seq`). |
| Quem manda | o cliente do dono, no clique **e** no giro automático aos 5 s | Mantém a ordem estrita no servidor quando o dono não clica. O oponente nunca manda. |
| Repasse | para os dois assentos (a todo socket com assento), sempre que válido | O dono usa só o `deadline`; o oponente começa o giro. |
| Treino | `LocalRoom.spin` encurta `#sceneUntil` com a mesma conta; o Slot do Bot conta a espera de 1 s | O Bot não espera 5 s à toa, e a folga bate com o que a mesa toca. |
| Ordem do rolo | `reelOrder(event)`: `seedRng('slot|player|row|value|card.id|pool')`, embaralhamentos da pool até 30 posições, parando na sorteada | Os dois lados veem a mesma sequência, sem mensagem a mais. |
| Faces do rolo | `buildDeck(view.config)` indexado por id | Os ids da pool são do baralho, e o cemitério de antes pode já não ter a carta (o 2º Slot do passo). |
| Pular no Slot | só depois do giro. 1º toque (ou Esc) vai à trava; 2º, à entrega. Antes do giro, toque e Esc não fazem nada | "Vale só no aparelho de quem tocou" (spec); antes do giro, pular apagaria o GIRAR. Padrão; o autor confere na prévia. |
| Pular antes do Slot | o pulo geral (toque ou Esc numa batida anterior, como a cena da Ressurreição) para na espera do próximo Slot do passo, em vez de encerrar a linha do tempo | Senão um toque na Ressurreição some com a roleta, que é justamente o que o autor não viu. Padrão; o autor confere na prévia. |
| Movimento reduzido | ao girar: esmaecer de 1 s, a entrega em 1 s (contador direto e selo), a batida acaba localmente em 2 s | A spec pede "cerca de 1 s"; o relógio segue a folga do servidor, como no pular. |
| Vibração | GIRAR: 15 ms, só para quem clicou. Desaceleração: 8 ms por carta, dos dois. Especial: `[60, 40, 90]`, dos dois. Só ao vivo; nada no replay e no `catchUp`; com movimento reduzido, só o GIRAR | Segue a spec; o replay não é jogada. |

## Review Focus

1. **Problema 1 da prévia: o contador e o "+X" antes da entrega.** O total do ATK já vinha com o prêmio e o selo aparecia na cena da
   Ressurreição, antes do sorteio. Agora `anim.prizeHeld(cardId)` tira o prêmio de `counted.luckPrizes` até o pouso do número
   (`SLOT_AT.flyEnd`). Só então o total conta e o selo surge (Task 5, teste
   **'o prêmio só entra no total e no selo na entrega do Slot'**).
2. **Problema 2 da prévia: o Slot depois da faixa da rodada seguinte.** É a ordem do motor, já corrigida em `cfe1dafd` (Task 1), com o
   teste do motor **'na produção, a coleta na janela sorteia o Slot antes da rodada seguinte'**. Neste PR fica o teste da linha do tempo
   **'o Slot da Ressurreição toca antes de "Rodada N · Ataque"'** (Task 4) e o e2e da Task 9.
3. **A barreira do Slot.**
   - Sem Slot no passo, o player é exatamente o de hoje (um segmento só): os testes atuais do player não mudam.
   - Com Slot, o segmento seguinte só é agendado no fim do Slot, a partir dali.
   - `sinceBeat` e a luz do golpe usam `anchorOf(beat)`, e não `runStart.at + beat.startMs`.
   - Os atrasos de movimento continuam absolutos: valem porque nenhuma carta com atraso vem depois de um Slot no mesmo passo. A guarda
     `afterSlotMoves = []` (Task 5) prova isso nas partidas de referência e na fixture; a rede de segurança é `instant`.
   - O pulo geral para na espera do GIRAR, e o `state` novo cancela a barreira.
   - O `pace-guard` segue sem margem.
   - **Comportamento sabido, sem correção aqui:** o oponente que pula localmente pode agir antes, e o `state` novo corta o giro do dono
     no meio, como já acontece nas outras cenas.
4. **Relógio do servidor.**
   - O `spin` nunca alonga o relógio e é ignorado fora da ordem ou do passo.
   - O prazo novo chega aos dois. Sem isso, o relógio mostrado passaria do `TIMEOUT` real.
   - `reactionMin` e `passHeldUntil` acompanham o delta.
5. **Fotossensibilidade.**
   - Sem inversão no Slot, uma subida e uma descida de cortina por Slot, e a explosão da especial contida.
   - Com movimento reduzido: sem giro, tremor nem partículas.
   - Os testes de flash não são afrouxados.
6. **Acessibilidade e toque.**
   - O GIRAR fica fora da camada `aria-hidden`, com `data-sem-pulo`, foco automático para o dono e um nome acessível.
   - O `Stage` não engole o clique dele.
   - O `LuckPanel` (Ás e Selvagem) só abre com a mesa quieta, depois da cena.
7. **Bundle:** cena, rolo e voo no chunk das cenas; o smoke de 205 KB segue verde.
8. **Texto à vista é pedido da spec.** "GIRAR", "{nome} vai girar…", "CARTA ESPECIAL!" e "USE AGORA!" ficam à vista. É uma exceção
   explícita à regra "texto à vista na mesa só para erro" (`packages/web/CLAUDE.md`), como os títulos das cenas.
9. **Outros totais.** Só a `Row` mostra o total na mesa durante as batidas. As prévias (`previewAttack` no `ActionBar` e no
   `ReactionPanel`) aparecem só com a mesa quieta, e então o prêmio já foi entregue. Confira com
   `rg "attackPower\(|defensePower\(|previewAttack" packages/web/src/ui`. Um total novo que apareça durante as batidas passa pelo
   mesmo `prizeHeld`.

---

### Task 1: O Slot sorteia antes de a janela da Ressurreição passar a vez (motor) — feito

**Feito na onda de correção do PR 1 (commit `cfe1dafd`, "fix(engine): o Slot da coleta na janela sorteia antes da rodada seguinte").**
Não há passo a executar neste PR. O que as tasks seguintes usam dele:

- **O que mudou:**
  - com um Slot em `luckQueue`, fora da fusão, o `advanceResurrection` não avança a janela do Equipar;
  - o gancho de `applyAction` sorteia;
  - o rabo de `settleLuckSlots` fecha a janela e segue a rodada.

  Nenhuma assinatura nova.
- **Teste do motor:** **'na produção, a coleta na janela sorteia o Slot antes da rodada seguinte'**
  (`packages/engine/test/luck-slot.test.ts`). O teste da linha do tempo da Task 4 (**'o Slot da Ressurreição toca antes de "Rodada N ·
  Ataque"'**) usa o mesmo cenário.
- **Partidas de referência sem mudança;** `RULES_VERSION` e o digest seguem em 18.
- **O `.superpowers/slotdemo.json` tem a ordem antiga.** A fixture da Task 9 é gerada depois de `cfe1dafd`.
- A nova medição (`sim:dificil` e `sim:calibrate`) fica com o controlador, fora deste plano.

### Task 2: Protocolo — os tempos do Slot, a folga e a mensagem `spin`

**Files:**
- Modify: `packages/protocol/src/scenes.ts`, `packages/protocol/src/messages.ts`, `packages/protocol/src/schemas.ts`,
  `packages/protocol/src/constants.ts`, `packages/protocol/src/client.ts`; quem importa `SLOT_MOMENT_MS`
  (`packages/web/src/model/timeline.ts`, `packages/server/test/core/timers.test.ts`)
- Test: `packages/protocol/test/scenes.test.ts`, `packages/protocol/test/schemas.test.ts`, `packages/protocol/test/client.test.ts`

**Interfaces:**
- Produces, em `scenes.ts`:
  - `SLOT_INTRO_MS = 1_600`, `SLOT_WAIT_MS = 5_000`, `SLOT_SPIN_MS = 5_000`, `SLOT_SPECIAL_EXTRA_MS = 600`, `SLOT_BOT_WAIT_MS = 1_000`;
  - `type SlotEvent = { type: string; player?: PlayerId; card?: { kind: string } }`. É o tipo dos eventos das funções abaixo, e
    `sceneAllowanceMs` passa a aceitá-lo;
  - `slotSpinMs(event: SlotEvent): number` = `SLOT_SPIN_MS + (event.card?.kind !== 'NUM' ? SLOT_SPECIAL_EXTRA_MS : 0)`;
  - `slotAllowanceMs(event: SlotEvent, waitMs = SLOT_WAIT_MS): number` = `SLOT_INTRO_MS + waitMs + slotSpinMs(event)`;
  - `type SlotWait = (owner: PlayerId) => number`;
  - `slotsMs(events, waitMs?: SlotWait): number`;
  - `slotLeadMs(events, slot: number): number`: a folga sem Slot dos eventos entre o Slot anterior (ou o começo do passo) e o
    `slot`-ésimo `LuckSlotDrawn`;
  - `slotRemainingMs(events, slot: number): number` = `slotSpinMs(k)` + Σ dos Slots seguintes (lead + folga cheia) + a folga sem Slot
    dos eventos depois do último Slot;
  - `stepAllowanceMs(events, viewer, before = 0, slotWait?: SlotWait)` = `min(cap, cenas + momentos + curas + saídas) +
    slotsMs(events, slotWait) + paceMs(events, viewer)`. "Folga sem Slot" é essa fórmula sem o termo `slotsMs`, numa fatia dos eventos.
- Produces, em `messages.ts`:
  - `ClientMessage` ganha `{ t: 'spin'; seq: number; slot: number }`;
  - `SpinMessage { t: 'spin'; seq: number; slot: number; deadline: Deadline | null }` entra em `ServerMessage`;
  - `RoomMessage.spin?: true`.
- Produces, em `constants.ts`: `LIMITS.slotsPerStep = 8`.
- Produces, em `client.ts`:
  - `ConnectionEvent` ganha `{ type: 'spin'; spin: SpinMessage }`;
  - `RoomConnection.spin?(seq: number, slot: number): void`;
  - `RoomClient.spin` manda o frame só com `room.spin === true` e o socket aberto, sem `#request` e sem ack.

- [ ] **Step 1: Escrever os testes que falham:**
  - `scenes.test.ts`:
    - **'a folga do Slot é abertura + espera + giro, e a especial soma 600 ms'**: `slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind:
      'NUM' } })` = `11_600`; com `kind: 'A'` = `12_200`; com `waitMs = SLOT_BOT_WAIT_MS` = `7_600`.
    - **'o Slot fica fora do teto'**: `stepAllowanceMs([Resurrected, LuckSlotDrawn(NUM), RoundStarted], null)` =
      `4_600 + 11_600 + 900 = 17_100`. Com uma Exódia junto, o teto (8 000) só corta as cenas.
    - **'o Slot do Bot conta a espera de 1 s'**: o mesmo passo com `slotWait = (p) => (p === 'p2' ? 1_000 : 5_000)` e o Slot de `p2` dá
      `4_600 + 7_600 + 900`.
    - **'o lead e o resto de cada Slot'**: em `[Resurrected, LuckSlotDrawn(p1, NUM), LuckSlotDrawn(p2, A), LuckSpecialUsed, RoundStarted]`:
      - `slotLeadMs(…, 0)` = `4_600` e `slotLeadMs(…, 1)` = `0`;
      - `slotRemainingMs(…, 0)` = `5_000 + 12_200 + 900`;
      - `slotRemainingMs(…, 1)` = `5_600 + 900`.
    - Atualizar a tabela de `SCENE_MS` (linha 159 de hoje): sem `LuckSlotDrawn`. O teste do `SLOT_MOMENT_MS` (linhas 109 a 118) vira o
      dos novos valores.
  - `schemas.test.ts`: **'o spin válido passa; slot 8, seq negativo e campo a mais são recusados'**.
  - `client.test.ts`:
    - **'spin manda o frame sem esperar ack, e só a servidor que anuncia'**: sem `room.spin`, nada sai;
    - **'o spin do servidor vira o evento spin'**.
- [ ] **Step 2:** `pnpm --filter @coringa/protocol exec vitest run`. Esperado: FAIL.
- [ ] **Step 3: Implementar** as assinaturas acima.
  - O `zod` do `spin` é `z.strictObject({ t: z.literal('spin'), seq: counter, slot: z.number().int().min(0).max(LIMITS.slotsPerStep - 1) })`.
  - **Ajuste mínimo da web** para ficar verde: em `timeline.ts`, o ramo `slot` usa `slotAllowanceMs(event)` no lugar de `SLOT_MOMENT_MS`.
    A faixa dura a folga inteira até a Task 4.
  - **Ajuste mínimo do servidor:** em `timers.test.ts`, `SLOT_MOMENT_MS` vira `slotAllowanceMs`.
- [ ] **Step 4:** `pnpm --filter @coringa/protocol exec vitest run`; `pnpm --filter @coringa/web exec vitest run test/model/pace-guard.test.ts test/model/timeline.test.ts`;
  `pnpm --filter @coringa/server exec vitest run test/core/timers.test.ts`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(protocol): os tempos do Slot da Sorte e a mensagem spin`.

### Task 3: Servidor — `spin` validado, relógio encurtado, repasse aos dois

**Files:**
- Modify: `packages/server/src/core/types.ts` (`GameRecord.slotSpins?`), `packages/server/src/core/game.ts` (`commitStep`, `spin`),
  `packages/server/src/core/timing.ts` (exportar `armPhaseAlarm`), `packages/server/src/core/room-core.ts` (`#dispatch`),
  `packages/server/src/core/views.ts` (o `deadline` de um assento como função: `deadlineFor(record, now)`, que o `stateFor` passa a usar),
  `packages/server/src/core/lobby.ts` ou onde o `RoomMessage` é montado (`spin: true`)
- Test: `packages/server/test/core/spin.test.ts` (novo, com o `harness.ts`)

**Interfaces:**
- `GameRecord.slotSpins?: { seq: number; stepAt: number; spunAt: number[] }`. O `commitStep` o grava quando os eventos do passo têm
  `LuckSlotDrawn`, e o mantém nos outros passos.
- `game.spin(record: RoomRecord, seat: SeatId, msg: { seq: number; slot: number }, now: number): SpinMessage | null`:
  - devolve `null` para "ignorar";
  - senão devolve a mensagem a repassar, já com o `deadline` atualizado;
  - o `#dispatch` a manda a todo socket com assento.

- [ ] **Step 1: Escrever os testes que falham** (`spin.test.ts`). Um passo do harness forma a quina do Ataque de P1 com o cemitério `[9]`
  e `now = T`; a folga do passo é `A = stepAllowanceMs(events, null)`.
  - **'o spin do dono encurta o prazo e o relógio e chega aos dois'**:
    - `spin { seq, slot: 0 }` em `T + lead + 1_600 + 1_000`;
    - os dois sockets recebem `{ t: 'spin', seq, slot: 0, deadline }`;
    - `deadline.runsFrom = now + slotRemainingMs(events, 0)`;
    - `deadline.at` caiu `4_000` em relação ao do `state`;
    - o item `phase` da agenda acompanha.
  - **'spin de quem não é dono é ignorado'**: nenhuma mensagem, prazo igual, `strikes` e contagem de malformadas iguais.
  - **'spin repetido é ignorado'**.
  - **'spin de outro passo é ignorado'**: um `seq` antigo não faz nada.
  - **'o segundo Slot só depois do primeiro'**: dois Slots no passo. `slot: 1` antes do 0 é ignorado. Depois do 0, o 1 vale, e o piso
    dele parte de `spunAt[0] + slotSpinMs(0)`.
  - **'spin cedo demais encurta só até o piso'**: o `spin` em `T` dá `runsFrom = T + lead + 1_600 + slotRemainingMs(events, 0)`.
  - **'spin nunca alonga o relógio'**: um `spin` depois do giro automático (`T + lead + 1_600 + 5_500`) não muda `runsFrom`, mas é
    repassado.
  - **'com um passo depois do Slot, repassa sem encurtar'**: o oponente agiu antes; o `spin` válido do passo do Slot chega, e o prazo
    da fase nova fica igual.
  - **'passHeldUntil e reactionMin andam o mesmo delta'**: o Slot é o K na janela, com `REACTION`, e o PASS do respondente está guardado.
  - **'registro sem slotSpins ignora o spin'**: sala de antes do deploy.
  - **'o room anuncia spin: true'**.
- [ ] **Step 2:** `pnpm --filter @coringa/server exec vitest run test/core/spin.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `game.spin`:
  1. Sem partida `PLAYING` ou sem `slotSpins` → `null`.
  2. `msg.seq !== slotSpins.seq` → `null`.
  3. Os eventos do passo são `game.recent.find((r) => r.seq === slotSpins.seq)`, ou `null` se saiu do anel. Neles, o
     `msg.slot`-ésimo `LuckSlotDrawn` precisa existir, ter `player === seat` e `msg.slot === spunAt.length`. Senão → `null`.
  4. Calcule `floor` como na tabela de decisões. `at = Math.max(now, floor)`; `spunAt.push(at)`; `persist = true` (o `spunAt` muda
     mesmo quando o relógio não encurta).
  5. Só com `record.seq === slotSpins.seq`, `game.clockRunsFrom` no futuro e `next = at + slotRemainingMs(events, slot)` menor que ele:
     - `delta = old − next`;
     - `phaseDeadlineAt −= delta`; `clockRunsFrom = next`;
     - `passHeldUntil −= delta`, se houver;
     - os itens `reactionMin` da agenda com `at === old` passam a `next`;
     - `armPhaseAlarm`.
  6. Devolva `{ t: 'spin', seq, slot, deadline: deadlineFor(record, now) }`.

  Sem ack. Uma recusa do esquema segue o caminho de malformada de hoje; uma recusa de regra, não.
- [ ] **Step 4:** `pnpm --filter @coringa/server exec vitest run`. Esperado: PASS (também `timers.test.ts` e `properties.test.ts`).
- [ ] **Step 5: Commit** `feat(server): o spin do Slot encurta o relógio e chega ao oponente`.

### Task 4: Web (modelo) — a batida do Slot, o rolo e a entrega

**Files:**
- Create: `packages/web/src/model/slot-motion.ts`
- Modify: `packages/web/src/model/timeline.ts`, `packages/web/src/model/effects.ts`, `packages/web/src/model/copy.ts` (`SCENE_TITLE.LUCK_SLOT`
  e os textos), `packages/web/src/model/scene-moments.ts` (se o registro exaustivo pedir)
- Test: `packages/web/test/model/slot-motion.test.ts` (novo), `packages/web/test/model/timeline.test.ts`,
  `packages/web/test/model/effects.test.ts`

**Interfaces:**
- **Em `timeline.ts`:**
  - `SceneKind` ganha `'LUCK_SLOT'`, e ele entra em `NO_INVERT`;
  - `Beat.slot?: { index: number; owner: PlayerId; introMs: number; waitMs: number; spinMs: number; special: boolean }`. A duração da
    batida ao vivo é `introMs + waitMs + spinMs`, fora do teto e `held`;
  - no `catchUp`, o `LuckSlotDrawn` segue faixa (como as cenas).
- **Em `slot-motion.ts`** (instantes em ms desde o começo da batida, para a abertura, ou desde o giro):
  - `SLOT_INTRO_AT = { pulseStepMs: 160, beamAt: 800, curtainAt: 1_100, frameOpenAt: 1_200, buttonAt: 1_600 }`. O `buttonAt` é igual a
    `SLOT_INTRO_MS` (teste);
  - `SLOT_AT = { fastEnd: 1_200, decelEnd: 2_800, pauseEnd: 3_100, lockAt: 3_400, revealEnd: 4_000, flyEnd: 4_450, countEnd: 4_900, end: 5_000 }`;
  - `SLOT_SPECIAL_AT = { fastEnd: 1_200, decelEnd: 2_800, pauseEnd: 3_400, lockAt: 3_700, revealEnd: 4_600, flyEnd: 5_300, end: 5_600 }`.
    "CARTA ESPECIAL!" carimba em `lockAt` e "USE AGORA!" entra em `revealEnd`;
  - `SLOT_REDUCED = { fadeMs: 1_000, end: 2_000 }`;
  - `REEL = { cards: 30, decelCards: 6, nearMiss: 0.15, overshoot: 0.2, accelMs: 150 }`;
  - `SLOT_HAPTICS = { lever: 15, tick: 8, special: [60, 40, 90] }`;
  - `slotTimes(special: boolean)`: `SLOT_AT` ou `SLOT_SPECIAL_AT`;
  - `reelOrder(event: LuckSlotDrawnEvent, length = REEL.cards): string[]`. Devolve `length + 1` ids: a posição `length − 1` é a
    sorteada, e a última é a fração de baixo;
  - `poolCards(ids: readonly string[], config: RulesConfig): Card[]`, por `buildDeck(config)`;
  - `reelOffset(t: number, stop: number, special: boolean): number`, em cartas, fracionário;
  - `reelTicks(stop: number, special: boolean): number[]`: os instantes em que cada carta cruza o centro;
  - `slotStage(t: number, special: boolean, reduced: boolean): 'spinning' | 'decel' | 'pause' | 'lock' | 'reveal' | 'deliver' | 'done'`;
  - `slotSkipTo(t: number, special: boolean): number | null`. Antes de `lockAt` → `lockAt`; antes de `revealEnd` → `revealEnd`; depois → `null`.
- **Em `effects.ts`:**
  - `slotIndexOf(beats: readonly Beat[], index: number): number`;
  - `prizeHeld(beats: readonly Beat[], index: number, cardId: string, delivered: ReadonlySet<Beat>): boolean`. O prêmio numérico de um
    `LuckSlotDrawn` desta linha do tempo é segurado em batidas anteriores à dele e na dele, até ela entrar em `delivered`;
  - `slotDelivery(beats, index): 'ROW' | 'ATK_BUFFS' | 'DEF_BUFFS' | 'GUARD' | 'CHOICE' | 'GRAVEYARD'`. Lê o `LuckSpecialUsed` seguinte
    da mesma carta: J nos Bônus do Ataque, Q nos da Defesa, K na Guarda, `RETURNED` ao cemitério. Sem ele, com a carta especial, é a
    escolha (`LUCK_SLOT`);
  - `slotQuinaGlow(beat): { key: string; value: number } | null`: a fileira e o valor que acendem na abertura.

- [ ] **Step 1: Escrever os testes que falham:**
  - `slot-motion.test.ts`:
    - **'os tempos acabam nas constantes do protocolo'**: `SLOT_AT.end === SLOT_SPIN_MS`;
      `SLOT_SPECIAL_AT.end === SLOT_SPIN_MS + SLOT_SPECIAL_EXTRA_MS`; `SLOT_INTRO_AT.buttonAt === SLOT_INTRO_MS`.
    - **'reelOrder é determinístico e para na sorteada'**:
      - o mesmo evento dá a mesma lista; o tamanho é 31; `ids[29] === card.id`;
      - com pool de 3 cartas, `ids[28]` e `ids[30]` não são a sorteada;
      - todo id está na pool;
      - pool de 1 → todos iguais;
      - outra carta sorteada → outra lista.
    - **'as faces vêm do baralho da config'**: `poolCards(['b1-ouros-9', 'selvagem-1'], DEFAULT_CONFIG)` dá a numérica 9 de ouros e o
      Selvagem.
    - **'o rolo acelera, desacelera carta a carta, quase alinha, passa e volta'**:
      - `reelOffset(0) = 0`;
      - em `fastEnd`, `stop − decelCards`;
      - não decresce até `pauseEnd`;
      - na pausa, `stop − nearMiss`;
      - o máximo entre `pauseEnd` e `lockAt` é `stop + overshoot`;
      - de `lockAt` em diante, `stop`.
    - **'os tiques se espaçam na desaceleração'**: os intervalos de `reelTicks` depois de `fastEnd` crescem estritamente, e o último
      tique é `≤ pauseEnd`.
    - **'pular vai à trava e depois à entrega'**: `slotSkipTo(500)` = `lockAt`, `slotSkipTo(3_500)` = `revealEnd` e `slotSkipTo(4_200)` =
      `null`.
    - **'com movimento reduzido não há giro'**: `slotStage(t, false, true)` é `reveal` em `[0, 1_000)`, `deliver` em `[1_000, 2_000)` e
      `done` depois.
  - `timeline.test.ts`:
    - **'o LuckSlotDrawn ao vivo é a cena LUCK_SLOT, fora do teto'**: durações `11_600` (NUM) e `12_200` (A); `held`; `invert === null`;
      `slot.index` 0 e 1 com dois Slots; `slot.owner`.
    - **'no catchUp o Slot é faixa'**.
    - **'o Slot da Ressurreição toca antes de "Rodada N · Ataque"'**: os eventos saem do motor, com o cenário do teste
      'na produção, a coleta na janela sorteia o Slot antes da rodada seguinte' (`cfe1dafd`). O índice da batida `LUCK_SLOT` é menor que o do `RoundStarted`.
    - **'o Slot não troca claro e escuro sozinho'**: `luminanceSwitches` de uma linha do tempo só com Slots é `[]`.
  - `effects.test.ts`:
    - **'prizeHeld segura o prêmio até a entrega'**: com as batidas `[Resurrected, LuckSlotDrawn(9)]`:
      - no índice 0, `true`;
      - no 1 sem `delivered`, `true`;
      - no 1 com a batida em `delivered`, `false`;
      - para outra carta, `false`.
    - **'slotDelivery lê o destino da especial'**: J → `ATK_BUFFS`; Q `RETURNED` → `GRAVEYARD`; K → `GUARD`; Ás sem `LuckSpecialUsed` →
      `CHOICE`; NUM → `ROW`.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/slot-motion.test.ts test/model/timeline.test.ts test/model/effects.test.ts`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - `classify`: `LuckSlotDrawn` vira `scene('LUCK_SLOT')`, e o `LuckSlotEmpty` segue faixa.
  - `buildTimeline`: o ramo `slot` usa `slotAllowanceMs(event)`; `Beat.slot` vem de um contador de Slots e de `slotSpinMs`.
  - `RARE_SCENE_MS.LUCK_SLOT` é só o registro exaustivo: `slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } })`.
  - Ponha `LUCK_SLOT` nos registros exaustivos que o `tsc` apontar (`SCENE_INVERT_LEAD_MS: 0`, `SCENE_TITLE: 'Slot da Sorte'`).
  - `reelOffset`: aceleração em `accelMs`, velocidade constante até `fastEnd`, desaceleração cúbica de saída nas últimas `decelCards`,
    pausa quase alinhada, passa e volta, assenta.
  - `pace-guard.test.ts` não muda e segue verde.
- [ ] **Step 4:** o mesmo comando e `pnpm --filter @coringa/web exec vitest run test/model`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(web): o Slot da Sorte vira cena na linha do tempo, com o rolo determinístico`.

### Task 5: Web (palco) — a barreira do Slot, o GIRAR, o pular e o prêmio na entrega

**Files:**
- Create: `packages/web/src/model/slot-segments.ts`, `packages/web/src/ui/anim/SlotControl.tsx`
- Modify: `packages/web/src/ui/anim/useBeatPlayer.ts`, `packages/web/src/ui/anim/Stage.tsx`, `packages/web/src/ui/anim/context.ts`
  (`prizeHeld`), `packages/web/src/ui/anim/Scene.tsx` e `scenes-loader.ts` (`SceneProps.slot`), `packages/web/src/ui/table/Row.tsx`
- Test: `packages/web/test/model/slot-segments.test.ts` (novo), `packages/web/test/ui/slot-player.test.tsx` (novo, com o
  `anim-harness.tsx`), `packages/web/test/ui/luck-slot.test.tsx`

**A barreira em uma frase:** a linha do tempo é a mesma (com a duração máxima de cada Slot, para o `pace-guard` e a folga). O player
toca **em segmentos**, cortados depois de cada batida de Slot. Cada segmento é agendado quando o anterior termina, a partir desse
instante. Nada que já foi agendado é deslocado.

**Por que dá (conferido no código):**
- **Os timers.** Só o efeito das batidas do `useBeatPlayer` (`run.beats.forEach` → `at(beat.startMs, …)`) usa o `startMs` absoluto. Ele
  passa a agendar só o segmento corrente, com `at(beat.startMs − segment.originMs, …)` a partir de `segment.at`.
- **Os timers presos a batidas no `Stage`** (Exódia, Devastação, revelação do Mausoléu, som da batida) já são relativos: disparam no
  `useEffect` de quando a batida vira a de agora. A barreira não mexe neles.
- **Os atrasos de movimento.** `delays`, `landings`, `leaving`, `arrivals`, `reveals`, `deals`, `flights` e `reshuffle` são absolutos e
  chegam ao Motion na montagem. Mas, depois de um `LuckSlotDrawn`, o mesmo passo só tem:
  - a especial sorteada (`LuckSpecialUsed` + `BuffPlayed`/`GuardPlayed` com `fromGrave`, já `instant` pelo `collected` do `Stage`);
  - cenas (Defesa Absoluta, Exódia), que são relativas;
  - faixas e ritmo (`ReactionWindowOpened`, `RoundStarted`, `TurnStarted`);
  - outro Slot.

  Os Slots sorteiam no fim da jogada, e nenhuma jogada que forma quina dá cartas depois. Então o segmento seguinte não traz carta com
  atraso. A guarda pura abaixo prova isso nas partidas de referência e na fixture. Se um dia trouxer, a carta vira `instant` (assenta
  no lugar, sob a cortina), sem atraso velho.
- **As âncoras.** As únicas contas com `runStart.at + beat.startMs` (`sinceBeat` e o `start` da luz do golpe) passam a usar
  `anchorOf(beat)` (o `at` do segmento dela menos o `originMs`).

O SlotCut com reescrita retroativa dos mapas e dos timers do `Stage` fica descartado: mexia em oito mapas e em todo leitor deles.

**Interfaces:**
- **Em `slot-segments.ts` (puro):**
  - `interface Segment { from: number; to: number; originMs: number; slot: number | null }`. As batidas `[from, to]`; `originMs` é o
    `startMs` da primeira; `slot` é o índice da batida de Slot que fecha o segmento, ou `null` no último;
  - `segmentsOf(beats: readonly Beat[]): Segment[]`;
  - `slotPhaseMs(beat: Beat, autoMs: number, reduced: boolean): { waitAt: number; autoAt: number; spinEnd: number; deliverAt: number;
    curtainDownAt: number }`. São os instantes internos do Slot: os dois primeiros desde o começo da batida, os outros desde o giro
    (`slotTimes`; no reduzido, `SLOT_REDUCED`);
  - `afterSlotMoves(run: Pick<Run, 'beats' | 'delays' | 'landings' | 'leaving' | 'arrivals' | 'reveals' | 'deals' | 'flights'>, instant:
    ReadonlySet<string>): string[]`. Devolve os ids das cartas com atraso que pertencem a batidas depois de um Slot e não são
    `instant`. A guarda espera `[]`.
- **Em `useBeatPlayer` (`BeatPlayer` ganha):**
  - `slot: { beat: Beat; stage: 'intro' | 'wait' | 'spin'; spunAt: number | null; source: 'click' | 'auto' | 'relay' | null } | null`;
  - `spin(slot: number, source: 'click' | 'auto' | 'relay'): boolean`. Devolve `true` só no giro que começou agora;
  - `skipSlot(): void`;
  - `delivered: ReadonlySet<Beat>`.
- **`BeatPlayerOptions` ganha:** `slotAutoMs?: (owner: PlayerId) => number` (padrão `SLOT_WAIT_MS`) e
  `relayedSpins?: { seq: number; slots: readonly number[] } | null`.
- **`StageProps` ganha:**
  - `slotAutoMs?`;
  - `relayedSpins?`;
  - `onSpin?: (seq: number, slot: number) => void`;
  - `spinnable?: boolean` (o dono vê o GIRAR; `false` no replay).
- `Anim` ganha `prizeHeld(cardId: string): boolean`.
- `SlotControl({ slot, mine, ownerName, spinnable, onSpin, onSkip })`:
  - uma `section` com `aria-label="Slot da Sorte"`, fora da `BeatOverlay`;
  - o botão "GIRAR", com o nome acessível "Girar o Slot da Sorte", `data-sem-pulo` e foco automático para o dono;
  - para o oponente, `role="status"` com "{nome} vai girar…";
  - depois do giro, uma superfície de toque transparente, também `data-sem-pulo`, que chama `onSkip`.

- [ ] **Step 1: Escrever os testes que falham:**
  - `slot-segments.test.ts`:
    - **'os segmentos fecham em cada Slot'**: `[Resurrected, Slot, LuckSpecialUsed, BuffPlayed, Slot, RoundStarted]` → três segmentos,
      com `slot` 0, 1 e `null`;
    - **'sem Slot, um segmento só'**: o player se comporta exatamente como hoje;
    - **'os instantes do Slot'**: `slotPhaseMs` NUM com `autoMs = 5_000` → `waitAt = 1_600`, `autoAt = 6_600`, `deliverAt = flyEnd`,
      `curtainDownAt = revealEnd`, `spinEnd = 5_000`; reduzido → `deliverAt = 1_000`, `spinEnd = 2_000`;
    - **'nada com atraso depois de um Slot'** (a guarda): para cada passo das partidas de referência com `LuckSlotDrawn` (e, a partir da
      Task 9, da fixture `slot-da-sorte.json`), `afterSlotMoves(makeMachine(...).run, instantDoStage) = []`.
  - `slot-player.test.tsx` (timers falsos; o `state` tem `[LuckSlotDrawn(p1, NUM), RoundStarted]`, e `me = p1`):
    - **'sem clique, gira sozinho em 5 s'**: o `slot.stage` vai de `intro` a `wait` em 1 600 ms e a `spin` em 6 600 ms. `onSpin` é chamado
      uma vez, com `source` `auto`. A batida do `RoundStarted` começa em 11 600 ms.
    - **'o clique abre a barreira mais cedo'**: `spin(0, 'click')` em 2 600 ms → a batida do `RoundStarted` começa em 7 600 ms, e o
      `sinceBeat` dela conta de lá. A cortina desce em `2 600 + revealEnd`. Nenhum timer do primeiro segmento foi reagendado: o espião
      de `setTimeout`/`clearTimeout` não vê `clearTimeout` no clique.
    - **'o spin repassado antes da espera gira quando o botão apareceria'**: `relayedSpins = { seq, slots: [0] }` em 500 ms → o giro
      começa em 1 600 ms.
    - **'o Bot e o replay giram em 1 s'**: `slotAutoMs = () => 1_000` → o giro começa em 2 600 ms.
    - **'pular antes do giro não faz nada; depois, trava e entrega'**:
      - `skipSlot()` em 1 000 ms não muda nada;
      - depois do giro, o 1º `skipSlot()` leva a cena a `lockAt` e o 2º a `revealEnd`;
      - o segmento seguinte começa em `spunAt + (spinEnd − salto)`.
    - **'o pulo antes do Slot para na espera do GIRAR'**: com `[Resurrected, LuckSlotDrawn, RoundStarted]`, `skip()` durante a
      Ressurreição encerra o segmento (as cartas dele com `release`, como hoje) e abre a batida do Slot já em `stage === 'wait'`, com o
      giro automático armado a partir de agora. A linha do tempo não termina.
    - **'o pulo dentro ou depois do Slot e o state novo cancelam a barreira e o giro automático'**: nenhum `onSpin` depois deles.
    - **'dois Slots no passo, um GIRAR cada, em sequência'**: o segundo segmento só começa no `spinEnd` do primeiro Slot, e o 2º Slot
      tem o seu `intro` e o seu `wait`.
  - `luck-slot.test.tsx`:
    - **'o prêmio só entra no total e no selo na entrega do Slot'** (Problema 1). Com as batidas `[Resurrected, LuckSlotDrawn(9 na quina
      de 7)]` e a `view` depois do passo:
      - durante a Ressurreição, o total do ATK é o de sem prêmio e não há `[data-premio-slot]`;
      - na abertura e no giro, o mesmo;
      - na entrega, o selo "+9" aparece e o total conta até o valor do motor.
    - **'com movimento reduzido, o selo e o total mudam em 1 s, direto'**.
    - **'o GIRAR do dono: foco, data-sem-pulo e um clique só'**: o segundo clique não chama `onSpin`.
    - **'o oponente vê "{nome} vai girar…" e nenhum botão'**.
    - **'no replay não há botão nem texto de espera'**.
    - **'o LuckPanel do Ás sorteado só abre depois da cena'**: fase `LUCK_SLOT` → o painel fica fechado enquanto a batida toca e abre com
      a mesa quieta.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/slot-segments.test.ts test/ui/slot-player.test.tsx test/ui/luck-slot.test.tsx`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - **`makeMachine`:**
    - `Run` ganha `segments: Segment[]`;
    - as cartas de `afterSlotMoves` entram num conjunto `afterSlot`, que o `instant` do `Stage` também lê (a rede de segurança da guarda);
    - o `Machine` ganha `segment: number` (o corrente) e `segmentAt: number` (o relógio da trava em que ele começou).
  - **`useBeatPlayer`, efeito das batidas:**
    - depende de `[run, machine.segment]` e agenda só as batidas do segmento corrente, em `beat.startMs − originMs`:
      - o índice, a inversão, o golpe, a cura e a cortina, como hoje;
    - se o segmento fecha num Slot:
      - `stage = 'wait'` em `waitAt`;
      - o giro automático em `waitAt + slotAutoMs(owner)`;
      - um giro guardado (repassado antes) gira em `waitAt`;
    - `done` só no fim do último segmento (`run.totalMs − originMs` dele).
  - **`spin()`:** vale só com o Slot do segmento corrente em `stage === 'wait'`, com o índice certo. Em `intro`, guarda o giro; depois da
    batida, ignora. No giro, agenda três instantes desde agora:
    - `delivered.add(beat)` em `deliverAt`;
    - a descida da cortina em `curtainDownAt`;
    - a abertura do segmento seguinte em `spinEnd`, que faz `segment + 1` e `segmentAt = clock()`.
  - **`skipSlot()`:** depois do giro, limpa só esses três timers e os reagenda a partir do salto (`slotSkipTo`). É o único reagendamento
    do player, e fica dentro da batida do Slot.
  - **`skip()`:**
    - com um Slot à frente no passo, encerra o segmento corrente (o `release` das cartas dele, os timers, a inversão e a faixa, como hoje)
      e abre o segmento do Slot direto em `wait`;
    - dentro ou depois do Slot, ou sem Slot, é o de hoje: termina tudo.
  - **`anchorOf(beat)`** substitui `runStart.at + beat.startMs` no `sinceBeat` e no `start` da luz do golpe (`curtainSoon` e
    `plannedBannerSwitches` recebem o `start` do segmento).
  - **A cortina da batida do Slot:** sobe em `curtainAt` (`curtained` com um atraso por cena: as cartas da quina pulsam à vista antes) e
    desce em `curtainDownAt`, desde o giro. Assim o contador e as vagas ficam à vista na entrega.
  - **`Stage`:**
    - repassa `relayedSpins` ao `useBeatPlayer`. Quem o liga a `snapshot.slotSpins` é a Task 6; até lá, o automático cobre;
    - chama `onSpin(run.state.seq, slot)` quando `spin` devolve `true` e a fonte é `click` ou `auto` do dono;
    - o pulo do palco (toque e Esc) na batida do Slot vai a `skipSlot()`; numa batida antes dele, a `skip()`, que para na espera;
    - `anim.prizeHeld(id) = busy && !cut && prizeHeld(run.beats, index, id, delivered)`;
    - o `count` vira `'count'` a partir da entrega, com `countMs = countEnd − flyEnd`, para o `useCountedNumber` contar número a número;
    - **na mesma renderização:** o `prizeHeld` que vira `false` e o `count` que vira `'count'` saem do mesmo `delivered`. Com
      `count === 'idle'`, o `useCountedNumber` salta direto ao valor novo, e o total pularia sem contar.
  - **`Row`:** `counted` também tira de `luckPrizes` os prêmios com `anim.prizeHeld(card.id)`, antes de `attackPower`, `defensePower` e
    `livePrizes`. Durante a abertura, as cartas da quina (`fx.luckQuina`) ganham `data-quina-acesa` e `--ordem`, para o pulso dourado em
    cascata (só `opacity` e `scale`).
  - **`SlotControl`:** montado pelo `Stage` acima da `BeatOverlay`, só na batida do Slot ao vivo e no replay (sem botão).
  - **`SceneProps.slot`:** leva à cena o que ela desenha: `stage`, `spunAt`, `order`, `pool`, `special`, `delivery`, `reduced` e o
    salto do pular.
- [ ] **Step 4:** o mesmo comando, depois `pnpm --filter @coringa/web exec vitest run`. Esperado: PASS, com os testes de hoje do
  player intactos (sem Slot, um segmento só).
- [ ] **Step 5: Commit** `feat(web): a barreira do Slot no palco, o GIRAR e o prêmio na entrega`.

### Task 6: Web (sessão) — `spin` online, no treino e no relógio

**Files:**
- Modify: `packages/web/src/model/session.ts`, `packages/web/src/model/local-room.ts`, `packages/web/src/ui/table/Table.tsx`,
  `packages/web/src/ui/table/PlayTable.tsx`, a tela do treino e a da sala (onde o `Stage` é montado), `packages/web/src/ui/screens/ReplayViewer.tsx`
- Test: `packages/web/test/model/session.test.ts`, `packages/web/test/model/local-room.test.ts`, `packages/web/test/ui/play-online.test.tsx`

**Interfaces:**
- `SessionSnapshot` ganha:
  - `slotSpins: { seq: number; slots: readonly number[] } | null` (os repassados);
  - `deadlineOverride: { seq: number; deadline: Deadline | null } | null`.
- `Session.spin(seq: number, slot: number): void` chama `connection.spin?.(seq, slot)`.
- `liveDeadline(snapshot: SessionSnapshot): Deadline | null`, em `session.ts`. Devolve o `deadlineOverride` quando o `seq` dele é o do
  `state`; senão, `state.deadline`. Table, PlayTable e `useDeadlineExpired` passam a lê-lo.
- **`LocalRoom`:**
  - `spin(seq: number, slot: number): void`;
  - `#lastEvents` guarda os eventos do último passo;
  - o `stepAllowanceMs` do `#commit` recebe `slotWait = (p) => (p === BOT_SEAT ? SLOT_BOT_WAIT_MS : SLOT_WAIT_MS)`.
- **`Stage`:**
  - online: `onSpin = session.spin`, `spinnable`, `slotAutoMs = () => SLOT_WAIT_MS`, `relayedSpins = snapshot.slotSpins`;
  - treino: `slotAutoMs = (p) => (p === me ? SLOT_WAIT_MS : SLOT_BOT_WAIT_MS)`;
  - replay: `spinnable={false}`, `slotAutoMs = () => SLOT_BOT_WAIT_MS`, sem `onSpin`.

- [ ] **Step 1: Escrever os testes que falham:**
  - `session.test.ts`:
    - **'o spin repassado vai a slotSpins e o prazo novo vale para o state do mesmo seq'**;
    - **'um state novo zera slotSpins e o override'**;
    - **'Session.spin manda pela conexão com o seq e o slot'**.
  - `local-room.test.ts`:
    - **'o Slot do Bot conta 1 s de espera'**: o timer do Bot depois do passo com o Slot dele = folga com `SLOT_BOT_WAIT_MS` + `think`;
    - **'o spin do jogador encurta a espera do Bot'**: o Bot joga em `now + slotRemainingMs(…) + think`;
    - **'spin de outro seq é ignorado'**.
  - `play-online.test.tsx`: **'o relógio da mesa segue o prazo do spin'**. Com o `deadlineOverride`, o relógio mostra o prazo novo e corre
    a partir do `runsFrom` novo.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/session.test.ts test/model/local-room.test.ts test/ui/play-online.test.tsx`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - A `Session` trata o evento `spin`:
    - com `spin.seq === state.seq`, acrescenta o slot a `slotSpins` e grava `deadlineOverride`;
    - um `spin` de outro `seq` é ignorado;
    - **não** cria um `state` novo: o `useBeatPlayer` trocaria a linha do tempo.
  - `LocalRoom.spin`, com `seq === this.#seq`:
    - `#sceneUntil = Math.min(#sceneUntil, now + slotRemainingMs(#lastEvents, slot))`;
    - cancela e reagenda o Bot (`#cancelBot()` + `#scheduleBot()`) e o Equipar vazio.
- [ ] **Step 4:** o mesmo comando, depois `pnpm --filter @coringa/web exec vitest run`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(web): o spin do Slot na sessão, no treino e no relógio`.

### Task 7: Web (cena) — o relicário, o rolo, a especial e a entrega

**Files:**
- Create:
  - `packages/web/src/ui/scenes/LuckSlot.tsx` (a cena);
  - `packages/web/src/ui/scenes/SlotFrame.tsx` (moldura SVG: ouro envelhecido, pedra escura, runas e velas que acendem em sequência);
  - `packages/web/src/ui/scenes/SlotReel.tsx` (o rolo vertical);
  - `packages/web/src/ui/scenes/SlotDelivery.tsx` (o número que voa ao contador, ou a especial que voa à zona);
  - `packages/web/src/ui/scenes/slot.css`.
- Modify: `packages/web/src/ui/scenes/index.ts` (`SCENES.LUCK_SLOT`), `packages/web/src/ui/table/Row.tsx` (o prêmio que se desfaz),
  `packages/web/src/model/timeline.ts` (`LuckPrizeLost` deixa de ser quieta)
- Test: `packages/web/test/ui/scene-luck-slot.test.tsx` (novo), `packages/web/test/ui/luck-slot.test.tsx`

**Interfaces:**
- `LuckSlot(props: SceneProps)`. Lê `props.slot` e desenha a partir de `sinceBeat`, com um relógio de `requestAnimationFrame`. O rolo usa
  `translate`, e o "desfoque" do giro rápido é uma faixa de cópias translúcidas (opacidade), sem `filter`.
- `data-slot-estagio` na raiz, com os valores `abrindo | esperando | girando | revelada | entrega`.
- A carta do centro tem `data-card-id`, e a sorteada tem `data-carta-sorteada`.
- `SlotDelivery({ delivery, target })`. O alvo é medido na mesa: `[data-selo-total="ATK"]` (ou `DEF`) do dono, a vaga dos Bônus, a da
  Guarda ou o cemitério.

- [ ] **Step 1: Escrever os testes que falham** (`scene-luck-slot.test.tsx`, com o chunk carregado e os timers falsos):
  - **'abre o portal, gira e para na sorteada'**:
    - o estágio vai de `abrindo` a `esperando` em 1 600 ms;
    - depois do `spin`, `girando`;
    - em `lockAt`, `revelada`, com `data-carta-sorteada` igual ao `card.id` do evento;
    - em `revealEnd`, `entrega`.
  - **'o rolo mostra só cartas da pool, na ordem de reelOrder'**.
  - **'a especial: "CARTA ESPECIAL!" na trava, "USE AGORA!" na entrega'**; o voo vai à zona do `slotDelivery` (Guarda, no K).
  - **'Ás com alvo: "USE AGORA!" e a carta fica no centro'**: a escolha abre depois, sem voo à mesa.
  - **'com movimento reduzido: sem rolo, a carta esmaece em 1 s'**: sem `[data-slot-rolo]`, sem partículas nem tremor.
  - **'sem o chunk, o painel com o título e o GIRAR funcionam'**: `forgetScenes()`.
  - **'o prêmio que se desfaz'** (`luck-slot.test.tsx`): uma batida `LuckPrizeLost` mostra o selo de antes com `data-desfazendo`, e o
    total volta. Com movimento reduzido, só some.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/ui/scene-luck-slot.test.tsx test/ui/luck-slot.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - **Abertura:**
    - as cartas da quina pulsam na mesa (Task 5);
    - um feixe parte da fileira da quina (a `FieldTarget` medida) para o centro;
    - em `curtainAt`, a cortina sobe;
    - em `frameOpenAt`, a moldura abre como portal (escala e opacidade), com as velas acendendo uma a uma.
  - **Giro:**
    - as luzes da moldura piscam em sequência só por opacidade, dentro da moldura, sem mudar a luminância da tela;
    - na trava, a moldura treme só com `translate`.
  - **Revelação:** a carta cresce, ganha brilho, partículas douradas (`fx.burst`) e raios atrás.
  - **Especial:**
    - câmera lenta na pausa (`SLOT_SPECIAL_AT`);
    - explosão violeta e dourada dentro da moldura e runas girando;
    - tremor leve;
    - carimbo "CARTA ESPECIAL!".
  - **Entrega:**
    - numérica: o número "+X" vira energia e voa ao selo do total, até `flyEnd`;
    - especial: "USE AGORA!" e o voo à zona. A batida seguinte da carta (`fromGrave`) já assenta sem voo (`collected` → `instant`).
  - **Paleta:** a original da mesa (ouro, tinta, papel), sem neon. Números em `font-texto tabular-nums`.
  - **`LuckPrizeLost`:** vira batida `move` de 400 ms, dentro do teto. Na batida, a `Row` mostra o selo de `run.before` com
    `data-desfazendo`, e `fx.burst('dust')` sai dele.
- [ ] **Step 4:** o mesmo comando, depois `pnpm --filter @coringa/web exec vitest run` e o smoke do bundle
  (`pnpm --filter @coringa/web exec vitest run test/model/smoke.test.ts`). Esperado: PASS, com o JS inicial ≤ 205 KB.
- [ ] **Step 5: Commit** `feat(web): a roleta do Slot da Sorte`.

### Task 8: Som e vibração

**Files:**
- Create: `packages/web/src/ui/haptics.ts`
- Modify: `packages/web/src/model/sound.ts` (`Cue`), `packages/web/src/sound/synth.ts` (`RECIPES`, `SEND`),
  `packages/web/src/sound/controller.ts` (`DUCKING_CUES`), `packages/web/src/dev/audicao.ts`, `packages/web/src/ui/scenes/LuckSlot.tsx`,
  `packages/web/src/ui/anim/SlotControl.tsx`
- Test: `packages/web/test/model/synth.test.ts`, `packages/web/test/model/sound.test.ts`, `packages/web/test/ui/haptics.test.ts` (novo),
  `packages/web/test/ui/scene-luck-slot.test.tsx`

**Interfaces:**
- `Cue` ganha cinco pistas:
  - `'slot-alavanca'`: o clique mecânico pesado;
  - `'slot-giro'`: numa receita só, o trem de tiques nos instantes de `reelTicks(REEL.cards − 1, false)`, a subida de tensão
    (0 a 1,2 s), o coração grave (1,2 a 2,8 s, com os tiques mais baixos) e o silêncio até `pauseEnd`;
  - `'slot-trava'`: o baque seco;
  - `'slot-fanfarra'`;
  - `'slot-fanfarra-especial'`.
- `vibrate(pattern: number | readonly number[]): void`, em `haptics.ts`. Só age com `typeof navigator.vibrate === 'function'` e a aba à
  vista, e engole exceções.

- [ ] **Step 1: Escrever os testes que falham:**
  - `synth.test.ts`:
    - **'as pistas do Slot tocam no contexto falso sem erro'**;
    - **'o giro agenda um tique por carta, com intervalos crescentes depois de 1,2 s'**: confere os `start` agendados contra `reelTicks`;
    - **'a fanfarra especial é mais longa que a comum'**.
  - `sound.test.ts`: **'a batida LUCK_SLOT não tem pista: quem toca é a cena'** (`cueOf` → `null`); **'as fanfarras abaixam a música'**.
  - `haptics.test.ts`: **'sem navigator.vibrate, nada; com ele, o padrão passa; aba escondida, nada'**.
  - `scene-luck-slot.test.tsx`:
    - **'o clique toca a alavanca e vibra só para quem clicou'**;
    - **'o oponente ouve o giro, sente a desaceleração e a especial'**;
    - **'pular corta o giro e toca a trava'**;
    - **'replay e movimento reduzido: sem vibração de giro'**: com movimento reduzido vibra só o GIRAR; no replay, nada.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/synth.test.ts test/model/sound.test.ts test/ui/haptics.test.ts test/ui/scene-luck-slot.test.tsx`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - **Quem toca é a cena:**
    - no giro: `'slot-alavanca'` e `'slot-giro'`;
    - em `lockAt`: `'slot-trava'` e a fanfarra;
    - no pular: `sound.cut()`, e depois a trava e a fanfarra se o pulo foi à revelação.
  - **Movimento reduzido:** a alavanca no clique e a fanfarra no fim do esmaecer.
  - **Sem amostras novas:** tudo é síntese. O volume e o mudo são os do controlador.
  - **`DUCKING_CUES`** ganha `slot-giro`, `slot-fanfarra` e `slot-fanfarra-especial`.
  - **Vibração** conforme a tabela de decisões. Os pulsos da desaceleração são um padrão só, montado com os intervalos de `reelTicks`
    entre `fastEnd` e `pauseEnd`.
- [ ] **Step 4:** o mesmo comando. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(web): os sons e a vibração do Slot da Sorte`.

### Task 9: E2E, fixture e portão final

**Files:**
- Create:
  - `packages/sim/scripts/fixture-slot.ts`;
  - `packages/web/e2e/fixtures/slot-da-sorte.json`;
  - `packages/web/e2e/slot.spec.ts`;
  - `packages/web/test/model/slot-seed.test.ts` (só se a busca do Step 3 achar semente).
- Modify: `packages/web/e2e/seeds.ts` (idem)

- [ ] **Step 1: A fixture.**
  - `fixture-slot.ts` procura nas sementes `slot-0`, `slot-1`, … partidas greedy × greedy na config padrão. Grava duas entradas, no
    formato do `mausoleu.json`, com `rulesVersion` atual:
    - `slot-numerica`: um `LuckSlotDrawn` numérico de p1 antes do passo 60, de preferência numa Ressurreição seguida de rodada nova,
      que reproduz os dois problemas;
    - `slot-especial`: um `LuckSlotDrawn` especial (K, J ou Q, sem escolha) de p1.
  - Imprime o passo e a rodada de cada um. O comentário de cabeçalho do `slot.spec.ts` registra a semente e os passos, como o
    `scenes.spec.ts`.
  - **Roda depois de `cfe1dafd`.** O `.superpowers/slotdemo.json` (`slot-749`, passo 15) tem a ordem antiga dos eventos e não serve.
- [ ] **Step 2: `slot.spec.ts`** (o `openAt` e o `watchInversion` do `scenes.spec.ts`, no PC baixo 1366 × 657 e no celular 360 × 640):
  - **'replay: o Slot abre, gira sozinho, para na sorteada e entrega'**:
    - `[data-slot-estagio]` passa por `esperando`, `girando`, `revelada` e `entrega`;
    - nenhum botão "Girar o Slot da Sorte";
    - `data-carta-sorteada` é a carta do evento (lida da fixture pelo motor);
    - a moldura fica inteira na janela, sem rolagem lateral;
    - `axe` durante a cena.
  - **'o total e o "+X" só mudam na entrega'** (Problema 1): durante a Ressurreição e o giro, o `[data-total]` do ATK é o de antes e não
    há `[data-premio-slot]`; depois da entrega, o selo e o total novo.
  - **'o Slot toca antes da faixa da rodada seguinte'** (Problema 2): um `MutationObserver` na página anota a ordem em que aparecem
    `[data-cena="LUCK_SLOT"]` e a faixa "Rodada N · Ataque". O Slot vem primeiro.
  - **'sem inversão, e a tela não pisca'**: `watchInversion()` falso do começo ao fim; a cortina sobe uma vez e desce uma vez por Slot.
  - **'tocar depois do giro pula para a revelação e depois para a entrega'**.
  - **'a especial: CARTA ESPECIAL! e USE AGORA!'** (entrada `slot-especial`).
  - **'movimento reduzido'** (`page.emulateMedia({ reducedMotion: 'reduce' })`): sem `[data-slot-rolo]`; a carta aparece em cerca de
    1 s; sem inversão.
- [ ] **Step 3: O GIRAR de verdade (treino), se houver semente.**
  - `slot-seed.test.ts`, como o `resurrection-seed.test.ts`: o jogador joga como o `playOnce`. Procure em até 300 sementes um treino em
    que um Slot do jogador abre até a rodada 15.
  - **Se achar:** `SLOT_E2E_SEED` em `seeds.ts` e o teste **'treino: o GIRAR aparece para você, gira no clique e o Bot espera a
    entrega'**, com `playUntil` até o botão.
  - **Se não achar:** registre no comentário do `slot.spec.ts` que o GIRAR é coberto pelos testes de componente e pela prévia do autor.
    Não force a partida.
- [ ] **Step 4:** `pnpm check`. Esperado: verde. Depois `pnpm e2e`. Esperado: verde. Uma falha intermitente sabida (a abertura) se
  repete com a execução inteira, nunca com `--repeat-each`.
- [ ] **Step 5:** medir a cena com `e2e/medir-cena.ts` no celular (fps e fotos), sem regressão de fluidez. Revisar a mudança com o
  advisor antes do push e corrigir o que ele apontar.
- [ ] **Step 6: Commit** `test(e2e): o Slot da Sorte no replay, com a ordem e a entrega`.
- [ ] **Step 7:** a prévia local para o autor, na config `web-slot-da-sorte` (porta 5174), com a fixture `slot-numerica` em
  `localStorage` e um treino. Só com o "ok" dele: push e PR para a `main`. O corpo do PR diz:
  - a regra 11.8;
  - a roleta;
  - o `spin`;
  - a correção da ordem nas regras 18 (`cfe1dafd`, da onda do PR 1);
  - os dois problemas da prévia, com os testes que os cobrem.

---

## Autorrevisão contra a spec

- **Protocolo e servidor:**
  - folga por Slot com espera e extra, e teto como soma dos Slots mais o teto das cenas (Task 2);
  - um GIRAR por Slot, em sequência (Tasks 3 e 5);
  - o `spin` só do dono, uma vez, na vez dele, repassado e encurtando o relógio, com o repetido e o tardio ignorados (Task 3);
  - giro automático em 5 s, ou com o dono desconectado, porque o oponente gira sozinho (Task 5);
  - Bot em cerca de 1 s (Tasks 2 e 6); replay sem botão (Tasks 5, 6 e 9).
- **Web:**
  - Visual (relicário, rolo com a pool real e a semente do evento): Tasks 4 e 7.
  - Sequência:
    - os tempos de 0 a 5,0 s estão em `SLOT_AT`;
    - abertura e espera nas Tasks 4 e 5;
    - giro e entrega na Task 7;
    - especial com o extra de 0,6 s e a fase `LUCK_SLOT` depois da cena (Tasks 5 e 7);
    - numérica com o contador número a número e o selo (Task 5);
    - aura e carta presa: já do PR 1. O prêmio que se desfaz está na Task 7.
  - Oponente: Task 5. Pular e acelerar, só local: Task 5. Movimento reduzido: Tasks 4, 5 e 7. Som: Task 8. Vibração: Task 8.
- **Entrega, item 2:** a folga do PR 1 (`SLOT_MOMENT_MS`) dá lugar a espera + giro na Task 2.
- **Barreira no lugar do SlotCut:** Task 5 ("Por que dá").
- **Nomes do PR 1 mantidos:** `LuckSlotDrawn { player, row, value, card, pool }`, `LuckSlotEmpty`, `LuckPrizeLost`, `LuckSpecialUsed`,
  fase `LUCK_SLOT`, `luckPrizes`, `livePrizes`, `settleLuckSlots`, `advanceResurrection`, `LuckPrizeSeal`, `LuckPanel`.
- **Fora deste PR:** "Textos: regra nova nas cópias de regras e no guia" já entrou no PR 1. As cópias ganham só o título da cena e os
  textos do botão e da espera.
