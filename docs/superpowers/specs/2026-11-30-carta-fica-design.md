# A carta que fica: Ataque contra Defesa vazia, e o aviso na mesa

> Origem: `docs/memoria/decisoes.md` 2026-11-30 (1); as respostas às perguntas P1 a P4 em 2026-11-30 (2) (todas as recomendadas). O desenho
> do aviso segue aberto (fotos). **[I]** marca leitura minha, que ele não disse com essas palavras.

## 1. As regras

**1.1. Nova (7.4, passo 5).** Se a Fileira de Defesa de quem defende está **vazia** quando o ataque se resolve, a carta da frente da Fileira
de Ataque de quem atacou **não vai para o cemitério**: fica na frente.

- Vale também no **ataque refletido** (10.1, item 4): se quem refletiu está com a Defesa vazia, a carta da frente do Ataque de quem atacou
  fica (resposta do autor).
- **[I]** "Vazia" é contada no passo 5, depois da janela de reação. Nada na janela tira numérica da Defesa (o Ás só mira J, Q e K), então é o
  mesmo que "vazia quando o ataque foi declarado".
- **[I]** O resto do ataque não muda: o dano, a Guarda, o Reflect.
- **Com 4 J (Ataque Absoluto) contra a Defesa vazia, o J mais antigo sai?** É regra de jogo: vai ao autor (**P4**). Recomendo **sai**
  (o passo 7 é outra regra; a nova só fala da numérica).
- **[I]** Se o golpe acaba a partida (passo 4), nada muda: o resto do ataque já não acontece.

**1.2. A que já existe, "do oposto" (6.4).** Com a Fileira de Ataque vazia, o turno termina sem ataque, e a carta da frente da Defesa do
oponente fica. A regra não muda; só ganha o aviso (§3).

- Os dois caminhos que acabam o turno com o Ataque vazio: o **Encerrar turno** e o **tempo esgotado** (`TIMEOUT` em `ATTACK_MAIN`).
- O aviso só aparece se o oponente tem carta na Defesa (sem carta, não há o que "ficar").
- **Fora:** o Reflect contra Reflect também acaba o turno sem ataque (10.1, item 2), mas com o Ataque cheio; ali a cena do choque já explica,
  e o aviso não entra (**P1**).

## 2. O motor (`packages/engine`)

- **Evento novo:** `{ type: 'RowCardKept'; player: PlayerId; row: RowName; card: NumCard; reason: 'EMPTY_DEFENSE' | 'NO_ATTACK' }`. É a única
  fonte do aviso: a web não deduz a regra (CLAUDE.md, "sem regra na interface").
  - `EMPTY_DEFENSE`: em `resolveAttack` (`combat.ts`), no lugar do `splice` + `CardsRemovedFromRow` do Ataque, quando
    `defender.defenseRow.length === 0`. `player` = quem atacou, `row` = `'ATK'`, `card` = a carta da frente.
  - `NO_ATTACK`: num ajudante chamado pelos dois fins de turno sem ataque com o Ataque vazio (`endTurnAction` em `actions/main.ts` e o
    `TIMEOUT` de `ATTACK_MAIN` em `apply-action.ts`), antes do `endTurn`, quando o oponente tem carta na Defesa. `player` = o oponente,
    `row` = `'DEF'`, `card` = a frente da Defesa dele. O `cancelReflect` não chama o ajudante (§1.2, P1).
- **Chave nova no `RulesConfig`: `keepAttackOnEmptyDefense`** (`true` no `DEFAULT_CONFIG`; sem ela, a regra de antes), como `stealBuffed` e
  `resurrectOnQuad`. Primeiro foi pensado sem chave (como a regra 7), mas as quatro fixtures do E2E divergiam nos passos 36 a 102 e uns 7
  specs apontam passos depois disso; com a chave, elas e as partidas guardadas no navegador reproduzem como foram jogadas. Só o ramo
  `EMPTY_DEFENSE` lê a chave: o `NO_ATTACK` sai sempre (não muda o estado, e a regra 6.4 sempre existiu). Todos os caminhos que criam partida
  ao vivo (servidor, treino, tutorial, simulador) partem do `DEFAULT_CONFIG`/`makeConfig` (o `config.test.ts` confere a chave).
- `RULES_VERSION` 7 → 8 e o digest novo em `RULES_DIGESTS`. Golden: `pnpm --filter @coringa/sim record-golden`, `-u` dos snapshots só depois
  de ler o diff; o commit diz qual regra mudou.
- `STATE_SCHEMA` 7 → 8 (aprovado): as salas abertas no deploy são encerradas.
- **Recomendo `PROTOCOL_VERSION` 2 → 3:** o evento novo chega a uma aba aberta antes do deploy, e a tabela evento → batida da web antiga não
  o conhece (o `never` do `classify` só vale no tipo, não em tempo de execução). Com o 3, a aba velha recarrega uma vez (`RoomGate.tsx`).
  (**P2**)

**Testes do motor** (cada um visto falhar antes): ataque contra Defesa vazia → a frente do Ataque fica, sai o `RowCardKept`
`EMPTY_DEFENSE` e não sai `CardsRemovedFromRow` de `ATK`; com Defesa de 1 carta → tudo como hoje; Reflect com a Defesa vazia → fica;
Ataque Absoluto contra Defesa vazia → a numérica fica e o J sai; Encerrar turno com o oponente com Defesa → `RowCardKept` `NO_ATTACK`; com
a Defesa dele vazia → nenhum evento; o `TIMEOUT` igual ao Encerrar; Reflect × Reflect → nenhum `RowCardKept`. As propriedades sorteadas e o
`previewBetween` = efeito seguem verdes.

## 3. A web (`packages/web`): o cadeado

Escolhido pelo autor (`decisoes.md` 2026-11-30 (3)): **um cadeado pequeno e discreto no canto superior direito da carta que fica**, nos
dois casos; a dica explica. As fotos das direções estão em `2026-11-30-carta-fica-direcoes/` (fora do git).

- **Quanto fica:** aparece quando a carta fica e some quando o **turno seguinte acaba**; se ela ficar de novo, volta.
- **A dica** (só o motivo): "Defesa vazia: a carta fica." (`EMPTY_DEFENSE`) e "Sem ataque: a carta fica." (`NO_ATTACK`). Abre no mouse, no
  foco do teclado e no toque, como as outras figuras com dica (`useMarkTip`, `MarkTipCard`); o mesmo texto é o nome acessível do botão.
- **O modelo** (`model/kept-locks.ts`, puro, como o `desolation.ts`): `keptLocksAfter(antes, events, view)` devolve os cadeados por id de
  carta (`{ cardId, player, row, reason, started }`), lendo os eventos em ordem:
  - `RowCardKept` liga o cadeado da carta (`started: false`);
  - `TurnStarted`: o cadeado ainda não começado passa a `started` (é o turno seguinte que começa); o começado sai (o turno seguinte
    acabou e outro começou);
  - `InitiativeDecided`: sai o começado (o turno seguinte foi o último da rodada); `GameOver`: saem todos;
  - depois dos eventos, sai o cadeado cuja carta não está mais na fileira dele na `view` (Roubo, Devastação, a frente que saiu). Um
    `resync` (sem eventos) só faz esse corte.
  - Todo turno começa com `TurnStarted` (`startTurn`), e o `RowCardKept` sai antes do `endTurn` do turno em que a carta fica.
- **Onde mora:** na sessão (`session.ts`, ao lado do `#desolated`: a cada `state`, zerado na partida nova) e no replay (`replaySnapshot`,
  dobrando os quadros até o atual, como a desolação). A mesa o recebe pelo `TableUi` (`kept`).
- **Na batida certa:** o `RowCardKept` vira uma batida `move()` sem cartas (dentro do teto de decisão: sem folga nova no relógio do servidor
  nem do treino). Enquanto a linha do tempo toca, o cadeado novo só aparece a partir da batida dele (`keptShown`, no `effects.ts`, como o
  `desolationShown`), pelo contexto das animações (`anim.kept`). O que sai some quando o `state` chega (no máximo a duração das batidas antes).
- **O desenho** (`ui/table/KeptLock.tsx`): um botão no `<li>` da carta (irmão do `TableCard`, nunca dentro dele), no canto superior direito,
  por cima da borda; a figura do cadeado em tinta com a alça de ouro, num disco de papel com contorno de tinta, 16 px no celular e 18 no PC,
  com a área de toque de 24 px (WCAG 2.5.8). Chega com um sopro (`scale`, `opacity`); com movimento reduzido, parado. Leva `data-sem-pulo` (o
  toque abre a dica e não pula a cena), e o `CLAUDE.md` passa a citá-lo na lista.
- **Som:** nenhum. **Histórico:** a linha do `sim/play/text.ts` (já feita).
- Quem mais lê evento na web e precisa do caso novo: `model/table-motion.ts`, `model/sound.ts` (silêncio), `model/effects.ts`,
  `model/marks.ts`. O `never` de cada `switch` mostra onde.
- **`model/marks.ts` (`ownSpentIds`):** hoje o J que o seu Ataque Absoluto gasta só é reconhecido como "seu" depois do
  `CardsRemovedFromRow` do seu Ataque (`frontGone`). Contra a Defesa vazia esse evento não sai: o `RowCardKept` `EMPTY_DEFENSE` seu faz o
  mesmo papel (senão o J gasto acende como "destruído pelo oponente"). Teste junto. (Só se a P4 for "sai".)
- **Conferido, sem mudança:** o servidor só esconde o `CardsDealt` do oponente (`viewEvents` em `engine/src/view.ts`); o relógio
  (`core/timing.ts`) só lê o `TurnStarted`. Nenhuma tela da web diz antes do ataque qual carta vai sair (a dica da carta da frente, "a
  primeira a sair", segue verdadeira).

## 4. Bots e simulador (`packages/sim`)

- O Difícil busca com o motor (`applyAction`), então vê a regra sozinho. A Tartaruga (`turtle.ts`, Ataque vazio de propósito) não muda.
- **O portão do Difícil** (`pnpm sim:dificil --recomecar`, a regra mudou) roda depois do motor. Se reprovar, paro e levo o relatório; nada
  de afrouxar o portão. A calibração (`pnpm sim:calibrate`) mostra se as partidas ficaram mais longas (a carta que fica conta de novo no
  turno seguinte); o número vai para o autor.

## 5. Fixtures do E2E e "ver sem esperar"

As quatro fixtures (`especiais`, `absolutos`, `exodia-devastacao`, `reflect`) não têm a chave, então reproduzem até o fim com o mesmo
resultado e as mesmas rodadas (conferido): ficam, só o `rulesVersion` sobe para 8. A tabela do `estado.md` não muda. Nenhuma delas mostra o
`EMPTY_DEFENSE`: as fotos e o E2E do aviso usam uma partida na regra 8 (semente de treino ou fixture nova do sim com o `DEFAULT_CONFIG`). O treino `e2e2631-1` e o tutorial (`TUTORIAL_SEED`) rodam inteiros (`pnpm e2e`); se o tutorial
passar por um ataque contra Defesa vazia, a dica daquele passo é conferida.

## 6. Regras escritas

`docs/JOGO-DO-CORINGA-4.0.md`: 6.4 (a frase da Defesa que fica), 7.4 passo 5, 10.1 item 4 (e o exemplo, se tocar), 11.2 (o exemplo, se
tocar). A ajuda do jogo (`model/copy.ts`) onde fala da carta que sai depois do ataque.

## 7. Perguntas ao autor

- **P1.** Reflect contra Reflect (o turno acaba sem ataque, com o Ataque cheio): **sem aviso** (recomendo: a cena do choque já explica) ou
  com aviso nas cartas que ficaram?
- **P2.** `PROTOCOL_VERSION` 3 (a aba velha recarrega uma vez no deploy): **sim** (recomendo) ou não?
- **P3.** Linha no histórico para os dois casos: **sim** (recomendo) ou só o aviso na mesa?
- **P4.** Ataque Absoluto (4 J) contra a Defesa vazia: a numérica fica; o J mais antigo **sai como sempre** (recomendo) ou **fica também**?
- **Depois da spec:** as fotos das direções (a), (b) e (c).

## 8. Ordem do trabalho

1. Motor + testes + versões + golden (um commit).
2. Sim: texto do terminal; portão do Difícil e calibração (jobs à parte).
3. Fotos das direções → escolha do autor.
4. Web: a batida, o desenho escolhido, o `sr-only`, o histórico; testes de UI e da linha do tempo.
5. Fixtures e E2E; regras escritas e ajuda.
6. PR, `check` e `e2e` verdes; merge só com o "sim" dele.
