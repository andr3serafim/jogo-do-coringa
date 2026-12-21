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
  - **Tudo o que vem depois do Slot é rebaseado no começo do segmento dele.** Depois de um Slot, o mesmo passo pode dar cartas: na
    rodada 1, a janela fecha e o `startRound` emite `CardsDealt` e `DeckReshuffled` (o caso de `cfe1dafd`). Cada leitor de
    `runStart.at + startMs` (os timers das batidas, a cortina, a inversão, a luz do golpe e o `sinceBeat`) e cada mapa de movimento (a
    compra, o reembaralhar, o recuo, o pouso, a chegada, a revelação, a saída e o atraso de layout) passa por um deslocamento só por
    segmento (`localMs`). As cartas de um segmento remontam quando ele abre, com o tempo contado dali.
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
  - as velas e as luzes são elementos pequenos dentro da moldura, só opacidade. Só **acendem** (não apagam até a moldura fechar sob a
    cortina), uma por vez, num passo **global** de `SLOT_LIGHTS.stepMs` (350 ms): somadas, ≤ 3 trocas por segundo;
  - com movimento reduzido, nada pisca, e o GIRAR fica parado (sem o pulso).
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
- **Cada commit fica verde, testes incluídos.** Cada task lista os testes que já existem e que ela quebra, atualiza-os no próprio passo e
  os roda:
  - a Task 2 tira `SLOT_MOMENT_MS` e ajusta `timeline.test.ts` e `luck-slot.test.tsx`;
  - a Task 4 faz do Slot uma cena e ajusta os mesmos dois;
  - a Task 7 faz do `LuckPrizeLost` uma batida `move` e ajusta `timeline.test.ts`.

  Entre a Task 4 e a Task 7, a batida do Slot toca com o painel de título (o fallback da `BeatOverlay`). Entre a Task 4 e a Task 5, ela
  dura a folga inteira sem giro; ninguém publica nesse intervalo.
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
| Encurtar | `runsFrom' = min(runsFrom, max(now, floor) + remaining_k)`; prazo e `passHeldUntil` andam o mesmo delta; o item `reactionMin` guardado vai ao piso novo (Task 3, passo 5) | Nunca alonga; só encurta se nenhum passo veio depois (`record.seq === slotSpins.seq`). |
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
   - Sem Slot no passo, o player é exatamente o de hoje (um segmento só, `localMs(ms) = ms`): os testes atuais do player não mudam.
   - Com Slot, o segmento seguinte só é agendado no fim do Slot, a partir dali.
   - **Nenhum tempo absoluto sobra depois do Slot.** Confira a lista de leitores da Task 5 (8 no `useBeatPlayer`, 9 no `Stage`, a
     `Leaving`): cada um passa por `anchorOf(beat)` ou `localMs`. Um leitor novo de `startMs` ou de um mapa de movimento que não passe
     por eles é defeito.
   - As cartas de um segmento seguinte remontam quando ele abre (`markOf`), sem `instant`: a compra da rodada 2 entra depois da entrega,
     com o leque inteiro (teste **'num passo com Slot e rodada nova, a compra entra depois do Slot'**, Task 5).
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
   - A cortina que desce no fim da Ressurreição e sobe 1 100 ms depois, na abertura do Slot, é um par claro-escuro-claro em ~1,1 s:
     cabe na `FlashLock` (≤ 3 trocas por segundo), e o teste de flash da Task 7 o cobre.
   - As velas e as luzes da moldura: elementos pequenos, só opacidade, só acendem, uma por vez no passo global de
     `SLOT_LIGHTS.stepMs`, sem clarão de tela. Têm a conta delas, somadas, separada da conta da tela (Task 7).
   - Com movimento reduzido: sem giro, tremor, partículas nem o pulso do GIRAR.
   - Os testes de flash não são afrouxados; a Task 7 acrescenta os do Slot.
6. **Acessibilidade e toque.**
   - O GIRAR fica fora da camada `aria-hidden`, com `data-sem-pulo`, foco automático para o dono e um nome acessível.
   - O `Stage` não engole o clique dele.
   - O `LuckPanel` (Ás e Selvagem) só abre com a mesa quieta, depois da cena.
7. **Bundle:** cena, rolo e voo no chunk das cenas; o smoke de 205 KB segue verde.
8. **Texto à vista é pedido da spec.** "GIRAR", "{nome} vai girar…", "CARTA ESPECIAL!" e "USE AGORA!" ficam à vista. É uma exceção
   explícita à regra "texto à vista na mesa só para erro" (`packages/web/CLAUDE.md`), como os títulos das cenas. A Task 7 registra a
   exceção numa linha do `packages/web/CLAUDE.md`.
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
  (`packages/web/src/model/timeline.ts`, `packages/server/test/core/timers.test.ts`, `packages/web/test/model/timeline.test.ts`,
  `packages/web/test/ui/luck-slot.test.tsx`)
- Test: `packages/protocol/test/scenes.test.ts`, `packages/protocol/test/schemas.test.ts`, `packages/protocol/test/client.test.ts`;
  atualizar `packages/web/test/model/timeline.test.ts` e `packages/web/test/ui/luck-slot.test.tsx`

**Interfaces:**
- Produces, em `scenes.ts`:
  - `SLOT_INTRO_MS = 1_600`, `SLOT_WAIT_MS = 5_000`, `SLOT_SPIN_MS = 5_000`, `SLOT_SPECIAL_EXTRA_MS = 600`, `SLOT_BOT_WAIT_MS = 1_000`;
  - `type SlotEvent = { type: string; player?: PlayerId; card?: { kind: string } }`. É o tipo dos eventos das funções abaixo, e
    `sceneAllowanceMs` passa a aceitá-lo;
  - `slotSpinMs(event: SlotEvent): number` = `SLOT_SPIN_MS + (event.card?.kind !== 'NUM' ? SLOT_SPECIAL_EXTRA_MS : 0)`;
  - `slotAllowanceMs(event: SlotEvent, waitMs = SLOT_WAIT_MS): number` = `SLOT_INTRO_MS + waitMs + slotSpinMs(event)`;
  - `type SlotWait = (owner: PlayerId) => number`. O `player` do `SlotEvent` fica opcional (o tipo serve a qualquer evento), mas só
    `LuckSlotDrawn` entra nas contas do Slot, e ele sempre o tem: `slotWait(e.player!)` dá a espera;
  - `slotsMs(events, slotWait?: SlotWait): number`;
  - `slotLeadMs(events, slot: number): number`: a folga sem Slot dos eventos entre o Slot anterior (ou o começo do passo) e o
    `slot`-ésimo `LuckSlotDrawn`;
  - `slotRemainingMs(events, slot: number, slotWait?: SlotWait): number` = `slotSpinMs(k)` + Σ dos Slots seguintes (lead + folga com
    `slotWait`) + a folga sem Slot dos eventos depois do último Slot. O servidor não passa `slotWait` (dois humanos, 5 s); o
    `LocalRoom` passa a do Bot;
  - **Aceito:** `slotLeadMs` e `slotRemainingMs` somam fatias, e `min(cap, …)` e o teto do ritmo não são aditivos entre fatias. Num
    passo com duas cenas grandes, a soma passa do `stepAllowanceMs`, e o `spin` não encurta (a guarda `next < old`). Nada quebra; só
    não se ganha o encurtamento nesse caso raro;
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
      - `slotRemainingMs(…, 1)` = `5_600 + 900`;
      - com `slotWait = (p) => (p === 'p2' ? 1_000 : 5_000)`, `slotRemainingMs(…, 0)` = `5_000 + 8_200 + 900`.
    - Atualizar a tabela de `SCENE_MS` (linha 159 de hoje): sem `LuckSlotDrawn`. O teste do `SLOT_MOMENT_MS` (linhas 109 a 118) vira o
      dos novos valores.
  - **Testes da web que importam `SLOT_MOMENT_MS`** (atualizar neste passo, para o commit ficar verde):
    - `timeline.test.ts`:
      - L3: o import troca `SLOT_MOMENT_MS` por `slotAllowanceMs`;
      - L92: `durationMs: slotAllowanceMs(drawn(num('n9')))` (11 600);
      - L94: vira `expect(SCENE_MS).not.toHaveProperty('LuckSlotDrawn')`;
      - L309 (`rareMs`) e L355 (`held`): `slotAllowanceMs(b.event)` / `slotAllowanceMs(event)` no lugar da constante.
    - `luck-slot.test.tsx`:
      - L5: o import troca a constante por `slotAllowanceMs`;
      - L62 a L68: o teste passa a se chamar 'o sorteio segura a mesa pela folga do Slot…' e avança
        `slotAllowanceMs(drawn('p1', nine)) − 20`;
      - L117: `slotAllowanceMs(drawn('p1', ACE)) − 50` (12 150).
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
- [ ] **Step 4:** `pnpm --filter @coringa/protocol exec vitest run`; `pnpm --filter @coringa/web exec vitest run test/model/pace-guard.test.ts test/model/timeline.test.ts test/ui/luck-slot.test.tsx`;
  `pnpm --filter @coringa/server exec vitest run test/core/timers.test.ts`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(protocol): os tempos do Slot da Sorte e a mensagem spin`.

### Task 3: Servidor — `spin` validado, relógio encurtado, repasse aos dois

**Files:**
- Modify: `packages/server/src/core/types.ts` (`GameRecord.slotSpins?`), `packages/server/src/core/game.ts` (`commitStep`, `spin`),
  `packages/server/src/core/timing.ts` (exportar `armPhaseAlarm`), `packages/server/src/core/room-core.ts` (`#dispatch`),
  `packages/server/src/core/views.ts` (o `deadline` de um assento como função: `deadlineFor(record, now)`, que o `stateFor` passa a usar;
  e `spin: true` no `RoomMessage`, ao lado do `chat: true` da L56)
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
  - **'passHeldUntil e o PASS guardado andam o mesmo delta'**: o Slot é o K na janela, com `REACTION`. O PASS do respondente chega
    antes do piso e fica guardado, com o item `reactionMin` em `max(phaseStartedAt + 2_000, passHeldUntil)` (`game.ts:330-335`), que
    aqui é o `passHeldUntil` velho (`= T + A + 2_000`). Depois do `spin`: `passHeldUntil` caiu `delta`, o item foi ao mesmo
    `max(phaseStartedAt + 2_000, passHeldUntil novo)` e `passHeldUntil − clockRunsFrom` segue `2_000`.
  - **'o PASS guardado na fusão acompanha o relógio'**: o item `reactionMin` nascido em `clockRunsFrom` (`game.ts:321`) vai a `next`.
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
     - os itens `reactionMin` da época atual: o da fusão (`game.ts:321`, nasce com `at === old`) passa a `next`; o do PASS da janela
       (`game.ts:330-335`, nasce em `max(phaseStartedAt + reactionMinMs, passHeldUntil velho)`) passa a
       `max(phaseStartedAt + reactionMinMs, passHeldUntil novo)`. Reconhece-se cada um pelo `at` igual ao `old` ou ao piso velho;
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
  `packages/web/test/model/effects.test.ts`; atualizar `packages/web/test/ui/luck-slot.test.tsx` (o Slot ao vivo deixa de ser faixa)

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
  - `SLOT_LIGHTS = { candles: 4, lights: 12, stepMs: 350 }` e `lightOnAt(i: number): number`: as velas e depois as luzes acendem
    uma por vez, num passo **global** (entre todas, só uma troca por passo), a partir de `frameOpenAt`, e ficam acesas até a moldura
    fechar. A cadência mora aqui, e o CSS só a lê por variável;
  - `slotTimes(special: boolean)`: `SLOT_AT` ou `SLOT_SPECIAL_AT`;
  - `reelOrder(event: LuckSlotDrawnEvent, length = REEL.cards): string[]`. Devolve `length + 1` ids: a posição `length − 1` é a
    sorteada, e a última é a fração de baixo;
  - `poolCards(ids: readonly string[], config: RulesConfig): Card[]`, por `buildDeck(config)`;
  - `reelOffset(t: number, stop: number, special: boolean): number`, em cartas, fracionário;
  - `reelTicks(stop: number, special: boolean): number[]`: os instantes em que cada carta cruza o centro;
  - `slotStage(t: number, special: boolean, reduced: boolean): 'spinning' | 'decel' | 'pause' | 'lock' | 'reveal' | 'deliver' | 'done'`;
  - `slotSkipTo(t: number, special: boolean): number | null`. Devolve o **instante-alvo** do salto, em ms desde o giro (o mesmo
    relógio de `t`): antes de `lockAt` → `lockAt`; antes de `revealEnd` → `revealEnd`; depois → `null` (o toque não faz nada);
  - `domStage(player: 'intro' | 'wait' | 'spin', t: number, special: boolean, reduced: boolean)`: o valor de `data-slot-estagio`. Um
    vocabulário só para o DOM: `intro` → `abrindo`; `wait` → `esperando`; no giro, `spinning | decel | pause` → `girando`,
    `lock | reveal` → `revelada`, `deliver | done` → `entrega`.
- **Em `effects.ts`:**
  - `BeatEffects.luckQuina: { player: PlayerId; row: RowName; value: Rank } | null` (e `null` em `NO_EFFECTS`). Na batida
    `LUCK_SLOT`, vem do evento `LuckSlotDrawn` (`player`, `row`, `value`): é o motor quem diz a quina. A `Row` só acende as numéricas
    da fileira `row` com `value` igual ao do evento; a web não conta cartas nem procura quinas;
  - `prizeHeld(beats: readonly Beat[], index: number, cardId: string, delivered: ReadonlySet<Beat>): boolean`. O prêmio numérico de um
    `LuckSlotDrawn` desta linha do tempo é segurado em batidas anteriores à dele e na dele, até ela entrar em `delivered`. Só ao vivo:
    no `catchUp`, o Slot é faixa e o prêmio não é segurado (devolve `false` quando a batida do Slot não é a cena `LUCK_SLOT`);
  - `slotDelivery(beats, index): 'ROW' | 'ATK_BUFFS' | 'DEF_BUFFS' | 'GUARD' | 'CHOICE' | 'GRAVEYARD'`. Lê o `LuckSpecialUsed` seguinte
    da mesma carta: J nos Bônus do Ataque, Q nos da Defesa, K na Guarda, `RETURNED` ao cemitério. Sem ele, com a carta especial, é a
    escolha (`LUCK_SLOT`).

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
    - **'o estágio do DOM'**: `domStage` com o player em `intro` e `wait`, e no giro em cada estágio de `slotStage` (NUM e especial),
      dá os cinco valores do mapeamento.
    - **'as velas e as luzes, somadas, não passam de 3 trocas por segundo'**: `SLOT_LIGHTS.stepMs ≥ 334`; os instantes de
      `lightOnAt` para todas (velas e luzes) são distintos e espaçados de `stepMs`; nenhum começa antes de `frameOpenAt`.
  - `timeline.test.ts`:
    - **'o LuckSlotDrawn ao vivo é a cena LUCK_SLOT, fora do teto'**: durações `11_600` (NUM) e `12_200` (A); `held`; `invert === null`;
      `slot.index` 0 e 1 com dois Slots; `slot.owner`.
    - **'no catchUp o Slot é faixa'**.
    - **'o Slot da Ressurreição toca antes de "Rodada N · Ataque"'**: os eventos saem do motor (`setup` e `act` de
      `@coringa/engine/testing`, como o `tutorial.test.ts`), com o cenário do teste 'na produção, a coleta na janela sorteia o Slot antes
      da rodada seguinte' (`cfe1dafd`). O índice da batida `LUCK_SLOT` é menor que o do `RoundStarted`.
    - **'o Slot não troca claro e escuro sozinho'**: `luminanceSwitches` de uma linha do tempo só com Slots é `[]`.
    - **Testes de hoje que mudam** (o Slot ao vivo vira cena):
      - o `describe('Slot da Sorte (PR 1, sem roleta)')` (L84 a L100) vira o da cena: `kind: 'scene'`, `scene: 'LUCK_SLOT'`,
        `durationMs: slotAllowanceMs(…)`, `held: true`; o do `catchUp` segue faixa;
      - L261 (tabela `SAMPLES`): `kind: 'scene', scene: 'LUCK_SLOT'`;
      - L309 (`rareMs`): sai a linha do `LuckSlotDrawn` (a cena já entra por `RARE_SCENE_MS`);
      - L355 (`held`): sai o ramo do `LuckSlotDrawn` (o `rare` o cobre);
      - L379 (`RARE_SCENE_MS` exato): ganha `LUCK_SLOT: 11_600`;
      - L395 (`withAllowance`): o `LUCK_SLOT` sai da comparação com `SCENE_MS`, como o `FINAL_BLOW`, e ganha a sua:
        `expect(LUCK_SLOT).toBe(slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } }))`.
  - `luck-slot.test.tsx` (o Slot ao vivo vira cena, ainda com o painel de título e sem barreira):
    - 'a faixa do sorteio de %s…' (L52 a L60) vira **'a cena do sorteio de %s abre com o título'**: `[data-cena="LUCK_SLOT"]` com o
      título `SCENE_TITLE.LUCK_SLOT`. O texto "{quem} · +9 no Ataque" fica com o teste do `catchUp` (faixa);
    - 'o sorteio segura a mesa…' (L62 a L73) e 'só abre depois da cena…' (L113 a L117) seguem com `slotAllowanceMs` (a batida dura a
      folga inteira até a Task 5).
  - `effects.test.ts`:
    - **'luckQuina vem do evento'**: na batida `LUCK_SLOT`, `effectsOf(beat, view).luckQuina` = `{ player, row, value }` do evento;
      fora dela, `null`.
    - **'prizeHeld segura o prêmio até a entrega'**: com as batidas `[Resurrected, LuckSlotDrawn(9)]`:
      - no índice 0, `true`;
      - no 1 sem `delivered`, `true`;
      - no 1 com a batida em `delivered`, `false`;
      - para outra carta, `false`.
    - **'slotDelivery lê o destino da especial'**: J → `ATK_BUFFS`; Q `RETURNED` → `GRAVEYARD`; K → `GUARD`; Ás sem `LuckSpecialUsed` →
      `CHOICE`; NUM → `ROW`.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/slot-motion.test.ts test/model/timeline.test.ts test/model/effects.test.ts test/ui/luck-slot.test.tsx`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - `classify`: `LuckSlotDrawn` vira `scene('LUCK_SLOT')`, e o `LuckSlotEmpty` segue faixa.
  - `effectsOf`: na batida `LUCK_SLOT`, `luckQuina` do evento; `NO_EFFECTS.luckQuina = null`.
  - `buildTimeline`: o ramo `slot` usa `slotAllowanceMs(event)`; `Beat.slot` vem de um contador de Slots e de `slotSpinMs`.
  - `RARE_SCENE_MS.LUCK_SLOT` é só o registro exaustivo: `slotAllowanceMs({ type: 'LuckSlotDrawn', card: { kind: 'NUM' } })`.
  - Ponha `LUCK_SLOT` nos registros exaustivos que o `tsc` apontar (`SCENE_INVERT_LEAD_MS: 0`, `SCENE_TITLE: 'Slot da Sorte'`).
  - `reelOffset`: aceleração em `accelMs`, velocidade constante até `fastEnd`, desaceleração cúbica de saída nas últimas `decelCards`,
    pausa quase alinhada, passa e volta, assenta.
  - `pace-guard.test.ts` não muda e segue verde.
- [ ] **Step 4:** o mesmo comando e `pnpm --filter @coringa/web exec vitest run test/model test/ui`. Esperado: PASS (o `test/ui`
  pega `luck-slot.test.tsx` e quem mais tocar um Slot ao vivo).
- [ ] **Step 5: Commit** `feat(web): o Slot da Sorte vira cena na linha do tempo, com o rolo determinístico`.

### Task 5: Web (palco) — a barreira do Slot, o GIRAR, o pular e o prêmio na entrega

**Files:**
- Create: `packages/web/src/model/slot-segments.ts`, `packages/web/src/ui/anim/SlotControl.tsx`
- Modify:
  - `packages/web/src/ui/anim/useBeatPlayer.ts`, `packages/web/src/ui/anim/Stage.tsx`, `packages/web/src/ui/anim/Leaving.tsx`;
  - `packages/web/src/ui/anim/context.ts` (`prizeHeld`, `IDLE_ANIM`);
  - `packages/web/src/ui/anim/Scene.tsx` e `scenes-loader.ts` (`SceneProps.slot`);
  - `packages/web/src/ui/table/Row.tsx`, `packages/web/src/ui/table/PlayTable.tsx` (`onSpin`);
  - `packages/web/src/model/session.ts` (só `Session.spin`).
- Test: `packages/web/test/model/slot-segments.test.ts` (novo), `packages/web/test/ui/slot-player.test.tsx` (novo, com o
  `anim-harness.tsx`), `packages/web/test/ui/luck-slot.test.tsx`; modificar `packages/web/test/ui/anim-harness.tsx` (a conexão falsa
  ganha `spin: vi.fn()`, e `room.spin = true`)

**A barreira em uma frase:** a linha do tempo é a mesma (com a duração máxima de cada Slot, para o `pace-guard` e a folga). O player
toca **em segmentos**, cortados depois de cada batida de Slot. Cada segmento abre quando o anterior termina, e todo tempo de dentro dele
conta dessa abertura.

**Por que rebasear, e não confiar que "nada vem depois".** Depois de um Slot, o mesmo passo pode dar cartas. Na rodada 1, a janela da
Ressurreição fecha e o `startRound` emite `CardsDealt`, `DeckReshuffled` e as penalidades (`cfe1dafd`, teste 'na rodada 1 com o monte
vazio, o Slot sorteia do cemitério antes da compra embaralhá-lo'). Com tempos absolutos, a compra da rodada 2 entraria até ~5 s
atrasada depois de um clique, ou por cima da roleta no automático. Então todo tempo depois do Slot é rebaseado no começo do segmento.

**Como (um deslocamento por segmento, nos leitores).** A outra forma seria montar o `Run` de cada segmento com `startMs` relativo. Ela
pede a `view` de cada segmento (o motor só dá a de depois do passo) e os mesmos leitores mudariam igual. O deslocamento nos leitores
mexe em menos:
- `localMs(segments, open, ms)`: o tempo de um mapa (ms desde o começo da linha do tempo) visto do segmento dele;
- se o segmento dele já abriu (`≤ open`), devolve `ms − originMs`; se não, devolve `ms` (fica "estacionado").

  O estacionado não dispara antes da hora: o valor absoluto é `≥ originMs`, e o segmento abre no máximo em `originMs` (o timer só
  encurta; o atraso de agendamento é de milissegundos).
- Quando um segmento abre, as cartas dele (`idsOfSegment`) ganham uma marca nova (`markOf`) e remontam sem `instant`. O Motion reinicia
  com o atraso contado da abertura, e o leque da compra corre inteiro.

**Os leitores, todos** (cada um passa a ler pelo segmento; um leitor novo que não passe é defeito):
- **`useBeatPlayer.ts`**, `anchorOf(beat) = segmentAt − originMs` (o relógio em que o segmento da batida abriu, menos o `originMs` dele)
  no lugar de `startedAt`/`runStart.at`:
  1. o índice da batida, `at(beat.startMs, …)` (L572), agendado na abertura do segmento em `beat.startMs − originMs`;
  2. o `sceneEnd` da inversão (L576);
  3. o `sceneEnd` da nova tentativa da cortina (L594);
  4. `tryRaise(beat.startMs, …)` (L601);
  5. `at(beat.startMs + SCENE_MOMENTS.EXODIA.videoEnd, passFullCurtain)` (L602);
  6. `at(beat.startMs + beat.durationMs, lowerCurtain)` (L603);
  7. o `start` da luz do golpe (L641);
  8. o `sinceBeat` (L723).

  `curtainSoon` (L276) e `plannedBannerSwitches` comparam uma batida com todas as seguintes, inclusive as de outro segmento. As
  diferenças de `startMs` só valem dentro do segmento, mas o resultado não muda: as janelas que eles olham (a luz do golpe mais
  `FLASH_WINDOW_MS`, as trocas da faixa em 1 s) são bem menores que os ≥ 6,6 s entre o começo do Slot e o do segmento seguinte. Eles
  recebem o `start` do segmento e não mudam.
- **`Stage.tsx`, o `anim`** (L367 a L404), com `localMs` sobre o valor de cada mapa:
  1. `delayOf` (`run.delays`);
  2. `recoilAt` (`run.recoils`);
  3. `landAt` (`run.landings`, o `atMs`);
  4. `arriveAt` (`run.arrivals` e `run.reveals`);
  5. `enterDelay` (`run.deals.cards`);
  6. `backs` (`run.deals.backs`, o `startMs`);
  7. `dealAt`;
  8. `backsAt`;
  9. o timer do reembaralhar (L339, `reshuffleReleaseMs(reshuffle)`): só é armado com o segmento do `reshuffle.startMs` aberto, e conta
     dali. O `graveHold` segura até lá.

  O `flightOf` é uma duração, e não um instante: não muda. `markOf` passa a juntar `released.marks` e as marcas de abertura de segmento.
- **`Leaving.tsx`:** as cópias são tiradas do DOM na chegada do `state` (L174 a L193), como hoje. Os instantes `leaving.startMs`,
  `arrivals` e `reveals` (L216 a L248, os `this.at`, os `delay` e o `--morcego-atraso`) passam por `localMs`. As cópias de um segmento
  ainda fechado ficam paradas no lugar e só animam quando ele abre: a `Leaving` recebe `segments` e `open` por prop e arma o grupo
  dele no `componentDidUpdate`.

**Interfaces:**
- **Em `slot-segments.ts` (puro, sem React):**
  - `interface Segment { from: number; to: number; originMs: number; slot: number | null }`: as batidas `[from, to]`; `originMs` é o
    `startMs` da primeira; `slot` é o índice da batida de Slot que fecha o segmento, ou `null` no último;
  - `segmentsOf(beats: readonly Beat[]): Segment[]`;
  - `segmentAtMs(segments: readonly Segment[], ms: number): number`: o segmento cujo `[originMs, próximo originMs)` contém `ms`;
  - `localMs(segments: readonly Segment[], open: number, ms: number): number`, como acima;
  - `interface TimedMaps { delays; recoils; landings; leaving; arrivals; reveals; deals; reshuffle }`, com os tipos de `effects.ts` e
    `table-motion.ts`, e sem importar de `ui/`. O `Run` o satisfaz;
  - `idsOfSegment(maps: TimedMaps, segments: readonly Segment[], s: number): ReadonlySet<string>`: as cartas com algum tempo no
    segmento `s`;
  - `slotPhaseMs(beat: Beat, autoMs: number, reduced: boolean): { waitAt: number; autoAt: number; spinEnd: number; deliverAt: number;
    curtainDownAt: number }`. São os instantes internos do Slot: os dois primeiros desde o começo da batida, os outros desde o giro
    (`slotTimes`; no reduzido, `SLOT_REDUCED`);
  - `skipTimes(phase, target: number): { deliverIn: number; curtainIn: number; spinEndIn: number }`. Recebe os instantes de
    `slotPhaseMs` e o alvo de `slotSkipTo`. Devolve quanto falta, a partir de agora, para cada timer: `max(0, deliverAt − target)`,
    `max(0, curtainDownAt − target)` e `spinEnd − target`.
- **Em `useBeatPlayer` (`BeatPlayer` ganha):**
  - `slot: { beat: Beat; stage: 'intro' | 'wait' | 'spin'; spunAt: number | null; source: 'click' | 'auto' | 'relay' | null } | null`;
  - `segment: number` e `segments: readonly Segment[]`;
  - `spin(slot: number, source: 'click' | 'auto' | 'relay'): boolean`. Devolve `true` só no giro que começou agora;
  - `skipSlot(): void`;
  - `delivered: ReadonlySet<Beat>`.
- **`BeatPlayerOptions` ganha:** `slotAutoMs?: (owner: PlayerId) => number` (padrão `SLOT_WAIT_MS`) e
  `relayedSpins?: { seq: number; slots: readonly number[] } | null`. É opção do hook; quem a liga a `snapshot.slotSpins` é a Task 6.
- **`StageProps` ganha:**
  - `slotAutoMs?`;
  - `onSpin?: (seq: number, slot: number) => void`.

  **`spinnable`** não é prop: é `onSpin !== undefined && slot.beat.slot.owner === me`. O texto "{nome} vai girar…" vale com
  `onSpin !== undefined` e o dono sendo o outro. Sem `onSpin` (o replay), não há botão nem texto.
- **Quem manda o `spin`:** um efeito do `Stage` sobre `player.slot`. Quando `slot.source` vira `'click'` ou `'auto'`, o dono é `me` e
  há `onSpin`, ele chama `onSpin(run.state.seq, slot.beat.slot.index)` uma vez por `(seq, index)` (uma ref guarda o último enviado).
  O giro automático nasce no timer do hook (`spin(i, 'auto')`), e o clique no `SlotControl` (`spin(i, 'click')`); os dois passam pelo
  mesmo efeito. O `'relay'` nunca manda.
- `Session.spin(seq: number, slot: number): void` chama `connection.spin?.(seq, slot)`. A `PlayTable` passa `onSpin` ao `Stage` fora
  do replay. O resto da sessão (o evento `spin` e o prazo) é da Task 6.
- `Anim` ganha `prizeHeld(cardId: string): boolean` (`IDLE_ANIM`: sempre `false`).
- `SlotControl({ slot, mine, ownerName, spinnable, reduced, onSpin, onSkip })`:
  - uma `section` com `aria-label="Slot da Sorte"`, fora da `BeatOverlay`;
  - o botão "GIRAR", com o nome acessível "Girar o Slot da Sorte", `data-sem-pulo` e foco automático para o dono. O pulso
    (`data-pulsa`) só existe sem movimento reduzido (o teste é da Task 7);
  - para o oponente, `role="status"` com "{nome} vai girar…";
  - depois do giro, uma superfície de toque transparente, também `data-sem-pulo`, que chama `onSkip`.

- [ ] **Step 1: Escrever os testes que falham:**
  - `slot-segments.test.ts`:
    - **'os segmentos fecham em cada Slot'**: `[Resurrected, Slot, LuckSpecialUsed, BuffPlayed, Slot, RoundStarted]` → três segmentos,
      com `slot` 0, 1 e `null`;
    - **'sem Slot, um segmento só, e localMs não muda nada'**;
    - **'os instantes do Slot'**: `slotPhaseMs` NUM com `autoMs = 5_000` → `waitAt = 1_600`, `autoAt = 6_600`, `deliverAt = flyEnd`,
      `curtainDownAt = revealEnd`, `spinEnd = 5_000`; reduzido → `deliverAt = 1_000`, `spinEnd = 2_000`;
    - **'o salto conta do alvo'**: com o alvo `lockAt` (3 400), `skipTimes` dá `spinEndIn = 1_600`, `deliverIn = flyEnd − 3_400`,
      `curtainIn = revealEnd − 3_400`; com o alvo `revealEnd`, `curtainIn = 0`;
    - **'num passo com Slot e rodada nova, a compra entra depois do Slot'** (no lugar da antiga guarda). Os eventos saem do motor
      (`setup` e `act` de `@coringa/engine/testing`), com o cenário de `cfe1dafd`: P1 na janela da Ressurreição da rodada 1, com o monte
      vazio, coleta o 7 e forma a quina (o `windowQuina([7, 9], { round: 1 })` de `luck-slot.test.ts`, refeito no teste). Os eventos
      passam por `viewEvents(events, P1)` (a vista de P1, que vê as próprias cartas e os versos do outro). Com
      `buildTimeline(events, { ...LIVE, viewer: P1 })`, `segmentsOf`, `dealsOf` e `reshuffleOf`:
      - a ordem é `LuckSlotDrawn` < `DeckReshuffled` < `CardsDealt`;
      - nada vazio: `deals.cards.size > 0`, `deals.backs.size > 0` e `reshuffle !== null` (o teste não passa à toa);
      - todo tempo de `deals.cards`, de `deals.backs` e o `reshuffle.startMs` caem no segmento 1 (`segmentAtMs`);
      - `localMs(…, 0, ms) === ms` (estacionado) e `localMs(…, 1, ms) === ms − segments[1].originMs`;
      - `idsOfSegment(…, 1)` tem todas as cartas da compra, e `idsOfSegment(…, 0)` nenhuma.

      Não depende da fixture da Task 9 nem de nada privado do `useBeatPlayer`.
  - `slot-player.test.tsx` (timers falsos; o `state` tem `[LuckSlotDrawn(p1, NUM), RoundStarted]`, e `me = p1`):
    - **'sem clique, gira sozinho em 5 s'**: o `slot.stage` vai de `intro` a `wait` em 1 600 ms e a `spin` em 6 600 ms. O `spin` da
      conexão falsa é chamado uma vez, com `(seq, 0)`. A batida do `RoundStarted` começa em 11 600 ms.
    - **'o clique abre a barreira mais cedo'**: o clique no GIRAR em 2 600 ms → a batida do `RoundStarted` começa em 7 600 ms, e o
      `sinceBeat` dela conta de lá. A cortina desce em `2 600 + revealEnd`.
    - **'o clique adianta a compra da rodada seguinte'**: com os eventos do motor do teste acima (`emit` pelo harness) e uma sonda que
      lê o `Anim` do contexto. Clique em 2 600 ms; até a abertura do segmento 1, `enterDelay(id)` de uma carta da compra é o absoluto.
      Na abertura (7 600 ms), o `markOf(id)` muda e `enterDelay(id)` passa a `(dealMs − originMs) / 1000`.
    - O giro repassado e a espera de 1 s do Bot dependem da ligação da Task 6 (`snapshot.slotSpins` e `slotAutoMs` pela `PlayTable`),
      e os testes deles ficam lá.
    - **'pular antes do giro não faz nada; depois, trava e entrega; o terceiro toque não faz nada'**:
      - `skipSlot()` em 1 000 ms não muda nada;
      - giro em 2 000 ms e o 1º `skipSlot()` em 2 500 ms (`t = 500`): a cena vai a `lockAt`, e o segmento seguinte abre em
        `2 500 + (spinEnd − lockAt)` = 4 100 ms;
      - o 2º `skipSlot()` vai a `revealEnd`;
      - o 3º, depois de `revealEnd`, não muda nada.
    - **'o pulo antes do Slot para na espera do GIRAR'**: com `[Resurrected, LuckSlotDrawn, RoundStarted]`, `skip()` durante a
      Ressurreição encerra o segmento (as cartas dele com `release`, como hoje) e abre a batida do Slot já em `stage === 'wait'`, com o
      giro automático armado a partir de agora. A linha do tempo não termina.
    - **'o pulo dentro ou depois do Slot e o state novo cancelam a barreira e o giro automático'**: nenhum `spin` na conexão depois
      deles.
    - **'dois Slots no passo, um GIRAR cada, em sequência'**: o segundo segmento só abre no `spinEnd` do primeiro Slot, e o 2º Slot tem
      o seu `intro` e o seu `wait`.
  - `luck-slot.test.tsx`:
    - **'o prêmio só entra no total e no selo na entrega do Slot'** (Problema 1). Com as batidas `[Resurrected, LuckSlotDrawn(9 na quina
      de 7)]` e a `view` depois do passo:
      - durante a Ressurreição, o total do ATK é o de sem prêmio e não há `[data-premio-slot]`;
      - na abertura e no giro, o mesmo;
      - na entrega, o selo "+9" aparece e o total conta até o valor do motor.
    - **'na abertura, só as numéricas da quina do evento acendem'**: `data-quina-acesa` nas cinco numéricas de valor 7 da
      fileira ATK de P1, e em nenhuma outra.
    - **'com movimento reduzido, o selo e o total mudam em 1 s, direto'**.
    - **'o GIRAR do dono: foco, data-sem-pulo e um clique só'**: o segundo clique não chama o `spin` da conexão.
    - **'o oponente vê "{nome} vai girar…" e nenhum botão'**.
    - **'no replay não há botão nem texto de espera'**: o `Stage` montado sem `onSpin`, como o `ReplayViewer` o monta.
    - **'o LuckPanel do Ás sorteado só abre depois da cena'**: fase `LUCK_SLOT` → o painel fica fechado enquanto a batida toca e abre com
      a mesa quieta.
    - **Testes de hoje que mudam:** 'o sorteio segura a mesa…' (L62) e 'só abre depois da cena…' (L113) passam a girar pelo
      automático. A mesa fica ocupada até `SLOT_INTRO_MS + SLOT_WAIT_MS + slotSpinMs(…)`, igual à folga: os números não mudam, só o
      comentário.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/slot-segments.test.ts test/ui/slot-player.test.tsx test/ui/luck-slot.test.tsx`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - **`makeMachine`:** o `Run` ganha `segments: Segment[]` (de `segmentsOf(beats)`). O `Machine` ganha `segment: number` (o aberto)
    e `segmentAt: number` (o relógio em que ele abriu).
  - **`useBeatPlayer`, efeito das batidas:**
    - depende de `[run, machine.segment]` e agenda só as batidas do segmento aberto, em `beat.startMs − originMs`: o índice, a
      inversão, o golpe, a cura e a cortina, como hoje (os leitores 1 a 6);
    - se o segmento fecha num Slot:
      - `stage = 'wait'` em `waitAt`;
      - o giro automático em `waitAt + slotAutoMs(owner)`;
      - um giro guardado (repassado antes) gira em `waitAt`;
    - `done` só no fim do último segmento (`run.totalMs − originMs` dele).
  - **`spin()`:** vale só com o Slot do segmento aberto em `stage === 'wait'`, com o índice certo. Em `intro`, guarda o giro; depois da
    batida, ignora. No giro, agenda três instantes desde agora:
    - `delivered.add(beat)` em `deliverAt`;
    - a descida da cortina em `curtainDownAt`;
    - a abertura do segmento seguinte em `spinEnd`, que faz `segment + 1` e `segmentAt = clock()`.
  - **`skipSlot()`:**
    - depois do giro, `target = slotSkipTo(clock() − spunAt, special)`;
    - com `target === null`, não faz nada;
    - senão, limpa só os três timers do giro e os rearma com `skipTimes(phase, target)`;
    - a cena recebe o `target` (`SceneProps.slot.skippedTo`) e desenha a partir dele.

    É o único reagendamento do player, e fica dentro da batida do Slot.
  - **`skip()`:**
    - com um Slot à frente no passo, encerra o segmento aberto (o `release` das cartas dele, os timers, a inversão e a faixa, como hoje)
      e abre o segmento do Slot direto em `wait`;
    - dentro ou depois do Slot, ou sem Slot, é o de hoje: termina tudo.
  - **A abertura de um segmento `s > 0`:** junta `idsOfSegment(run, run.segments, s)` às marcas de remontagem (`markOf`), sem
    `instant`.
  - **`anchorOf(beat)`** no lugar de `startedAt`/`runStart.at` nos leitores 2 a 8.
  - **A cortina da batida do Slot:** sobe em `curtainAt` (`curtained` com um atraso por cena: as cartas da quina pulsam à vista antes) e
    desce em `curtainDownAt`, desde o giro. Assim o contador e as vagas ficam à vista na entrega.
  - **`Stage`:**
    - os leitores 1 a 9 do `anim` com `localMs(run.segments, player.segment, ms)`;
    - a `Leaving` recebe `segments` e `open`;
    - o efeito do `onSpin`, como em Interfaces;
    - o pulo do palco (toque e Esc) na batida do Slot vai a `skipSlot()`; numa batida antes dele, a `skip()`, que para na espera;
    - `anim.prizeHeld(id) = busy && !cut && prizeHeld(run.beats, index, id, delivered)`;
    - o `count` vira `'count'` a partir da entrega, com `countMs = countEnd − flyEnd`, para o `useCountedNumber` contar número a número.
      O `count` é da batida de agora: num passo com Slot e golpe, o golpe conta na batida dele, como hoje, e o Slot na entrega;
    - **na mesma renderização:** o `prizeHeld` que vira `false` e o `count` que vira `'count'` saem do mesmo `delivered`. Com
      `count === 'idle'`, o `useCountedNumber` salta direto ao valor novo, e o total pularia sem contar.
  - **`Row`:**
    - `counted` também tira de `luckPrizes` os prêmios com `anim.prizeHeld(card.id)`, antes de `attackPower`, `defensePower` e
      `livePrizes`;
    - durante a abertura, com `fx.luckQuina` desta fileira e deste dono, as numéricas com `value === fx.luckQuina.value` ganham
      `data-quina-acesa` e `--ordem`, para o pulso dourado em cascata (só `opacity` e `scale`). É o evento que diz a fileira e o valor,
      e a `Row` não conta nada.
  - **`SlotControl`:** montado pelo `Stage` acima da `BeatOverlay`, só na batida do Slot ao vivo e no replay (sem botão).
  - **`SceneProps.slot`:** leva à cena o que ela desenha: `stage` (o do player), `spunAt`, `special`, `delivery`, `reduced`,
    `skippedTo` (o alvo de `slotSkipTo`, ou `null`), o `event` e a `config` da `view` (para as faces). A `order` (`reelOrder`) e a `pool` (`poolCards`) são calculadas dentro
    da cena, no chunk, e não no `Stage`.
- [ ] **Step 4:** o mesmo comando, depois `pnpm --filter @coringa/web exec vitest run`. Esperado: PASS, com os testes de hoje do
  player intactos (sem Slot, um segmento só).
- [ ] **Step 5: Commit** `feat(web): a barreira do Slot no palco, o GIRAR e o prêmio na entrega`.

### Task 6: Web (sessão) — `spin` online, no treino e no relógio

**Files:**
- Modify:
  - `packages/web/src/model/session.ts` (o evento `spin`, `liveDeadline`, `#reconcileEquip`);
  - `packages/web/src/model/local-room.ts`;
  - `packages/web/src/model/replay-track.ts` (o literal de `SessionSnapshot` da L161 ganha `slotSpins: null` e
    `deadlineOverride: null`);
  - `packages/web/src/ui/table/Table.tsx` (o `FightHud` da L281), `packages/web/src/ui/table/PlayTable.tsx` (L210 e o `Stage`);
  - `packages/web/src/ui/table/useClock.ts` e `packages/web/src/ui/table/FightHud.tsx` (a chave do prazo);
  - `packages/web/src/ui/screens/ReplayViewer.tsx` (o outro lugar que monta o `Stage`, L241).
- Test: `packages/web/test/model/session.test.ts`, `packages/web/test/model/local-room.test.ts`, `packages/web/test/ui/play-online.test.tsx`,
  `packages/web/test/ui/table-clock.test.tsx`, `packages/web/test/ui/slot-player.test.tsx`

**Interfaces:**
- `SessionSnapshot` ganha:
  - `slotSpins: { seq: number; slots: readonly number[] } | null` (os repassados);
  - `deadlineOverride: { seq: number; deadline: Deadline | null } | null`.

  Todo literal de `SessionSnapshot` (o estado inicial da `Session` e `replaySnapshot` em `replay-track.ts`) ganha os dois com `null`.
- `liveDeadline(snapshot: SessionSnapshot): Deadline | null`, em `session.ts`. Devolve o `deadlineOverride` quando o `seq` dele é o do
  `state`; senão, `state.deadline`. Passam a lê-lo:
  - `Table.tsx:281` (`FightHud deadline`);
  - `PlayTable.tsx:210` (`useDeadlineExpired`);
  - `Session.#reconcileEquip` (L559 a L569), que hoje lê `state.deadline`. Sem isso, um Equipar logo depois do Slot (rodada 1 → 2)
    mandaria o envio antecipado no prazo velho, até ~5 s depois do real.
- **A chave do prazo.** O `deadlineKey` inclui o `at` (`useClock.ts:28`): o prazo encurtado seria outro prazo, e o relógio e a urgência
  se anunciariam de novo. `useClock(deadline, remainingMs, me, pausedTurnMs, cue, keyDeadline = deadline)` e o `FightHud` (o
  `urgentKey` da L50) passam a tirar a chave de `keyDeadline`, que é o `state.deadline` de origem. O prazo encurtado muda só a face.
- **`LocalRoom`:**
  - `spin(seq: number, slot: number): void`;
  - `#lastEvents` guarda os eventos do último passo;
  - `slotWait = (p) => (p === BOT_SEAT ? SLOT_BOT_WAIT_MS : SLOT_WAIT_MS)`, passado ao `stepAllowanceMs` do `#commit` e ao
    `slotRemainingMs` do `spin`. A espera de 1 s de um 2º Slot do Bot entra na conta.
- **`Stage`, por quem o monta:**
  - online (`PlayTable`): `onSpin = session.spin` (desde a Task 5), `slotAutoMs = () => SLOT_WAIT_MS` e os giros repassados de
    `snapshot.slotSpins`. O `Stage` passa `snapshot.slotSpins` ao `useBeatPlayer` como `relayedSpins`; não há prop a mais;
  - treino (`PlayTable` com `training`): `slotAutoMs = (p) => (p === me ? SLOT_WAIT_MS : SLOT_BOT_WAIT_MS)`;
  - replay (`ReplayViewer`): `slotAutoMs = () => SLOT_BOT_WAIT_MS`, sem `onSpin` (então sem GIRAR).

- [ ] **Step 1: Escrever os testes que falham:**
  - `session.test.ts`:
    - **'o spin repassado vai a slotSpins e o prazo novo vale para o state do mesmo seq'**;
    - **'um state novo zera slotSpins e o override'**;
    - **'o envio antecipado do Equipar segue o prazo encurtado'**: `EQUIP` com `deadlineOverride`; o timer do envio antecipado
      dispara 1 500 ms antes do prazo novo, e não do velho.
  - `local-room.test.ts`:
    - **'o Slot do Bot conta 1 s de espera'**: o timer do Bot depois do passo com o Slot dele = folga com `SLOT_BOT_WAIT_MS` + `think`;
    - **'o spin do jogador encurta a espera do Bot'**: o Bot joga em `now + slotRemainingMs(…, slotWait) + think`;
    - **'spin de outro seq é ignorado'**.
  - `play-online.test.tsx`: **'o relógio da mesa segue o prazo do spin'**. Com o `deadlineOverride`, o relógio mostra o prazo novo e corre
    a partir do `runsFrom` novo.
  - `slot-player.test.tsx` (o da Task 5):
    - **'o spin repassado antes da espera gira quando o botão apareceria'**: `me = p2`; a conexão falsa emite `{ type: 'spin' }` do
      Slot de p1 em 500 ms → o giro começa em 1 600 ms, e a conexão de p2 não manda `spin`;
    - **'o Bot e o replay giram em 1 s'**: no treino, o Slot do Bot gira em 2 600 ms; no replay (`ReplayViewer`), o mesmo, sem botão.
  - `table-clock.test.tsx`: **'o prazo encurtado não anuncia o relógio de novo nem repete a urgência'**: o mesmo `state.deadline` com
    dois `deadline` mostrados (o velho e o encurtado) dá um anúncio só.
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/model/session.test.ts test/model/local-room.test.ts test/ui/play-online.test.tsx test/ui/table-clock.test.tsx test/ui/slot-player.test.tsx`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - A `Session` trata o evento `spin`:
    - com `spin.seq === state.seq`, acrescenta o slot a `slotSpins` e grava `deadlineOverride`, e chama `#reconcileEquip()`;
    - um `spin` de outro `seq` é ignorado;
    - **não** cria um `state` novo: o `useBeatPlayer` trocaria a linha do tempo.
  - `LocalRoom.spin`, com `seq === this.#seq`:
    - `#sceneUntil = Math.min(#sceneUntil, now + slotRemainingMs(#lastEvents, slot, slotWait))`;
    - cancela e reagenda o Bot (`#cancelBot()` + `#scheduleBot()`) e o Equipar vazio.
- [ ] **Step 4:** o mesmo comando, depois `pnpm --filter @coringa/web exec vitest run` e `pnpm --filter @coringa/web typecheck` (pega
  qualquer outro literal de `SessionSnapshot`). Esperado: PASS.
- [ ] **Step 5: Commit** `feat(web): o spin do Slot na sessão, no treino e no relógio`.

### Task 7: Web (cena) — o relicário, o rolo, a especial e a entrega

**Files:**
- Create:
  - `packages/web/src/ui/scenes/LuckSlot.tsx` (a cena);
  - `packages/web/src/ui/scenes/SlotFrame.tsx` (moldura SVG: ouro envelhecido, pedra escura, runas e velas que acendem em sequência);
  - `packages/web/src/ui/scenes/SlotReel.tsx` (o rolo vertical);
  - `packages/web/src/ui/scenes/SlotDelivery.tsx` (o número que voa ao contador, ou a especial que voa à zona);
  - `packages/web/src/ui/scenes/slot.css`.
- Modify:
  - `packages/web/src/ui/scenes/index.ts` (`SCENES.LUCK_SLOT`);
  - `packages/web/src/model/timeline.ts` (`LuckPrizeLost` deixa de ser quieta);
  - `packages/web/src/model/effects.ts` (`BeatEffects.prizeLost`);
  - `packages/web/src/ui/table/Row.tsx` e `packages/web/src/ui/table/LuckPrizeSeal.tsx` (o prêmio que se desfaz);
  - `packages/web/CLAUDE.md` (a exceção do texto à vista).
- Test: `packages/web/test/ui/scene-luck-slot.test.tsx` (novo), `packages/web/test/ui/luck-slot.test.tsx`,
  `packages/web/test/model/effects.test.ts`; atualizar `packages/web/test/model/timeline.test.ts` (L260)

**Interfaces:**
- `LuckSlot(props: SceneProps)`. Lê `props.slot` e desenha a partir de `sinceBeat`, com um relógio de `requestAnimationFrame`. Calcula
  dentro do chunk a `order` (`reelOrder(props.slot.event)`) e a `pool` (`poolCards(event.pool, props.slot.config)`). O rolo usa `translate`,
  e o "desfoque" do giro rápido é uma faixa de cópias translúcidas (opacidade), sem `filter`.
- `data-slot-estagio` na raiz, com o valor de `domStage(…)` (Task 4): `abrindo | esperando | girando | revelada | entrega`. É o único
  vocabulário do DOM; o player (`intro | wait | spin`) e o modelo (`slotStage`) não aparecem nele.
- A carta do centro tem `data-card-id`, e a sorteada tem `data-carta-sorteada`.
- A moldura é `[data-slot-moldura]`. As velas (`[data-slot-vela]`), as luzes (`[data-slot-luz]`) e a explosão da especial (`[data-slot-explosao]`) moram dentro dela.
- `SlotDelivery({ delivery, target })`. O alvo é medido na mesa: `[data-selo-total="ATK"]` (ou `DEF`) do dono, a vaga dos Bônus, a da
  Guarda ou o cemitério.
- `BeatEffects.prizeLost: { player: PlayerId; row: RowName; value: Rank; card: NumCard } | null`. Na batida do `LuckPrizeLost`, vem
  do evento, que já traz a carta, a fileira e o valor; `null` em `NO_EFFECTS`.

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
  - **Fotossensibilidade**, com os ajudantes do `anim-harness.tsx` que as outras cenas usam (`watchInversion`, `watchMany`,
    `expectFlashSafe`):
    - **'o Slot passa no portão de flash'**: do `state` com `[Resurrected, LuckSlotDrawn]` até o fim da entrega, NUM e especial:
      `watchInversion` sem troca nenhuma no Slot. Duas contas, cada uma com `expectFlashSafe` (≤ 3 trocas em qualquer janela de 1 s):
      - a da tela: `watchMany` sobre a luminância do palco, a cortina e `[data-slot-explosao]`. O par de cortina da Ressurreição ao
        Slot entra nela;
      - a da moldura: `watchMany` sobre todas as velas (`[data-slot-vela]`) e todos os `[data-slot-luz]`, somados;
    - **'as luzes e a explosão ficam na moldura'**: todo `[data-slot-luz]` e `[data-slot-explosao]` está dentro de
      `[data-slot-moldura]`; nenhum elemento de tela cheia muda de opacidade ou de cor durante o giro;
    - **'com movimento reduzido, nada pisca e o GIRAR fica parado'**: nenhum `[data-slot-luz]` troca, não há `[data-slot-explosao]`,
      e o botão GIRAR não tem `data-pulsa`.
  - `luck-slot.test.tsx`, **'o prêmio que se desfaz'**: uma batida `LuckPrizeLost` mostra um selo com `data-desfazendo`, montado de
    `fx.prizeLost`, que esmaece por opacidade durante a batida e some no fim. O total é o da `view` desde a chegada do `state`. Com
    movimento reduzido, o selo some sem esmaecer.
  - `effects.test.ts`: **'prizeLost vem do evento'**.
  - **Teste de hoje que muda:** `timeline.test.ts` L260 (`SAMPLES`): `LuckPrizeLost` passa de `kind: 'quiet'` a `kind: 'move'`. A conta
    da L354-355 cai em `BEAT_MS[kind]` e não muda. O teste do `quietOnly` segue (sai uma amostra quieta, e as outras bastam).
- [ ] **Step 2:** `pnpm --filter @coringa/web exec vitest run test/ui/scene-luck-slot.test.tsx test/ui/luck-slot.test.tsx test/model/effects.test.ts test/model/timeline.test.ts`.
  Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - **Abertura:**
    - as cartas da quina pulsam na mesa (Task 5);
    - um feixe parte da fileira da quina (a `FieldTarget` medida) para o centro, dentro da área da mesa e sem clarão;
    - em `curtainAt`, a cortina sobe;
    - em `frameOpenAt`, a moldura abre como portal (escala e opacidade), e as velas começam a acender, uma por vez, em `lightOnAt`.
  - **Giro:**
    - as luzes da moldura seguem as velas na mesma sequência (`lightOnAt`): elementos pequenos, só opacidade, só acendem e ficam
      acesas até a moldura fechar sob a cortina. O CSS lê a cadência por variável (`--slot-passo`), e nenhum tempo fino mora só no CSS;
    - nada de tela cheia muda de luminância;
    - na trava, a moldura treme só com `translate`.
  - **Revelação:** a carta cresce, ganha brilho (opacidade de uma camada dourada), partículas douradas (`fx.burst`) e raios atrás,
    tudo dentro da moldura.
  - **Especial:**
    - câmera lenta na pausa (`SLOT_SPECIAL_AT`);
    - explosão violeta e dourada contida na moldura (`[data-slot-explosao]`, escala e opacidade, recortada pela moldura) e runas
      girando;
    - tremor leve;
    - carimbo "CARTA ESPECIAL!".
  - **Entrega:**
    - numérica: o número "+X" vira energia e voa ao selo do total, até `flyEnd`;
    - especial: "USE AGORA!" e o voo à zona. A batida seguinte da carta (`fromGrave`) já assenta sem voo (`collected` → `instant`).
  - **Movimento reduzido:** sem rolo, luzes, explosão, partículas e tremor; o `SlotControl` só põe `data-pulsa` (o pulso do GIRAR) sem
    movimento reduzido.
  - **Paleta:** a original da mesa (ouro, tinta, papel), sem neon. Números em `font-texto tabular-nums`.
  - **`LuckPrizeLost`:**
    - vira batida `move` de `BEAT_MS.move` (300 ms), sem cartas (`cards: []`), dentro do teto;
    - `effectsOf` põe `prizeLost` na batida;
    - a `Row` do dono, com `fx.prizeLost` desta fileira, desenha um `LuckPrizeSeal` a mais com `data-desfazendo`, que vai de opacidade
      1 a 0 em `anim.beatMs`. Com `anim.reduced`, não o desenha.
  - **`packages/web/CLAUDE.md`, seção "Interface":** depois de "Texto à vista na mesa só para erro…", uma linha: "Exceção pedida pela
    spec: no Slot da Sorte, 'GIRAR', '{nome} vai girar…', 'CARTA ESPECIAL!' e 'USE AGORA!' ficam à vista, como os títulos das cenas."
- [ ] **Step 4:** o mesmo comando, depois `pnpm --filter @coringa/web exec vitest run` e o portão do bundle,
  `pnpm --filter @coringa/web smoke` (`vite build` + `scripts/smoke.ts`). Esperado: PASS, com o JS inicial ≤ 205 KB.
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
- Modify:
  - `packages/web/e2e/seeds.ts` (idem);
  - `packages/web/e2e/helpers.ts` e `packages/web/e2e/scenes.spec.ts`: o `openAt` (L34) e o `watchInversion` (L56), hoje privados do
    `scenes.spec.ts`, passam a `helpers.ts`, exportados. O `game` do `openAt` fica obrigatório, e o `scenes.spec.ts` passa o seu
    (`absolutos`) onde usava o padrão;
  - `packages/web/e2e/training.spec.ts`, `resurrection.spec.ts` e `online.spec.ts`, só se o Step 4 mostrar espera curta (abaixo).

- [ ] **Step 1: A fixture.**
  - `fixture-slot.ts` procura nas sementes `slot-0`, `slot-1`, … partidas greedy × greedy na config padrão. Grava duas entradas, no
    formato do `mausoleu.json`, com `rulesVersion` atual:
    - `slot-numerica`: um `LuckSlotDrawn` numérico de p1 antes do passo 60, de preferência numa Ressurreição seguida de rodada nova,
      que reproduz os dois problemas;
    - `slot-especial`: um `LuckSlotDrawn` especial (K, J ou Q, sem escolha) de p1.
  - Imprime o passo e a rodada de cada um. O comentário de cabeçalho do `slot.spec.ts` registra a semente e os passos, como o
    `scenes.spec.ts`.
  - **Roda depois de `cfe1dafd`.** O `.superpowers/slotdemo.json` (`slot-749`, passo 15) tem a ordem antiga dos eventos e não serve.
- [ ] **Step 2: `slot.spec.ts`** (o `openAt` e o `watchInversion` de `helpers.ts`, no PC baixo 1366 × 657 e no celular 360 × 640):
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
  - **As esperas dos specs que jogam partidas inteiras** (`training.spec.ts`, `resurrection.spec.ts`, `online.spec.ts`, com `playOnce`
    e `playUntil`): um Slot passa de 1,6 s para até 11,6 s de mesa ocupada (1 s de espera no Bot). Se algum estourar o tempo por
    isso, aumente a espera daquele passo (ou clique no GIRAR, quando o Slot é do jogador), e nunca o `timeout` global.
  - **A limpeza do worktree** depois do merge é do controlador, fora deste plano.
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
- **Barreira no lugar do SlotCut, com tudo depois do Slot rebaseado:** Task 5 ("Por que rebasear" e "Os leitores, todos").
- **Nomes do PR 1 mantidos:** `LuckSlotDrawn { player, row, value, card, pool }`, `LuckSlotEmpty`, `LuckPrizeLost`, `LuckSpecialUsed`,
  fase `LUCK_SLOT`, `luckPrizes`, `livePrizes`, `settleLuckSlots`, `advanceResurrection`, `LuckPrizeSeal`, `LuckPanel`.
- **Fora deste PR:** "Textos: regra nova nas cópias de regras e no guia" já entrou no PR 1. As cópias ganham só o título da cena e os
  textos do botão e da espera.
