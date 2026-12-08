# Regras 16: o Reflect quebra os Q e a escolha Defender

Duas mudanças de regra pedidas pelo autor em 2026-12-08. Cada uma entra com uma chave própria no `RulesConfig`, ligada no
`DEFAULT_CONFIG`. Os replays e estados gravados sem a chave rodam como antes.

## Por quê

- **Reflect:** hoje quem é refletido perde todos os K e fica com os Q. O autor inverte o custo: o Reflect passa a punir a Defesa
  de quem atacou (os Q), e o K volta a ser proteção contra o dano devolvido, como no ataque normal.
- **Defender:** "atacar em segundo" quase não muda a rodada. Defender dá a quem tem a iniciativa uma escolha de verdade: abre mão
  do turno e ganha uma Defesa muito maior contra o ataque do oponente.

## Tarefa 1: o Reflect quebra os Q (`reflectBreaksDefenseBuffs`)

Vale no ataque refletido (o golpe volta para quem atacou), quando quem atacou **não** está no escudo da Defesa Absoluta.

1. A conta não muda: o dano devolvido é `max(0, ATK − DEF base de quem atacou)`. A DEF base é a soma da Fileira de Defesa mais o
   bônus de quadra, sem o multiplicador dos Q (regra 7).
2. **Todas** as Q equipadas de quem atacou (os Bônus de Defesa, inclusive o Selvagem no papel de Q) vão ao cemitério, **sempre**,
   mesmo quando o dano devolvido dá 0 e mesmo quando um K segura o dano.
3. Os K de quem atacou deixam de quebrar todos. A Guarda funciona como no ataque normal:
   - sem Ataque Absoluto, com dano devolvido > 0 e pelo menos 1 K: **1 K** segura o dano, vai ao cemitério, e o dano é 0;
   - com Ataque Absoluto (o próprio ataque refletido estava armado com 4 J): **todos** os K quebram e o dano passa inteiro, mesmo
     quando ele dá 0, como no ataque normal;
   - sem Ataque Absoluto e sem K, ou com dano devolvido 0: nenhum K quebra, e o dano (talvez 0) passa.
4. Sob o escudo da Defesa Absoluta de quem atacou: **nada muda** em relação a hoje. O Reflect segura o golpe, ninguém leva dano,
   nenhuma Q e nenhum K quebram.
5. O resto do ataque segue como hoje: as 3 cartas do Reflect vão ao cemitério, a frente do Ataque e a da Defesa saem (com as exceções de
   hoje), o J do Ataque Absoluto é gasto, e as quadras são reavaliadas. O dano devolvido que passa conta para a iniciativa de quem
   refletiu. Como as Q saem, a Fortaleza de quem atacou (4 Q depois do escudo) também acaba.
6. A Devastação refletida não muda: quem a lançou perde a própria fileira, sem quebrar Q nem K.

**Exemplo** (o mesmo da regra 10.1, com a regra nova). Ele ataca com 8 e 6 (14) e 1 J: ATK 28. A Defesa dele tem 5, 4 e 3 (12), com
2 Q e 1 K. Você reflete. A conta dá 28 − 12 = 16, as 2 Q dele quebram e o K dele segura os 16. Ele perde a Q, a Q e o K e não leva
dano. Sem o K, ele levaria 16 e perderia as 2 Q.

### No motor

- `previewBetween` (`engine/src/preview.ts`), no ramo do Reflect com a chave ligada: `breaks` ganha `attackerDefenseBuffs` (quantas Q
  quebram), e a Guarda segue a lógica do ataque normal (`attackerGuard` é 1, todos ou 0). O `reflected` passa a ser o dano que sobra
  depois do K. O `outcome` continua `REFLECTED`. Sem a chave, a conta de hoje.
- `resolveAttack` (`engine/src/combat.ts`) aplica, na ordem: as Q quebram, os K quebram, as cartas do Reflect vão ao cemitério,
  `ReflectTriggered` com o dano final, e a perda de vida.
- Evento novo `DefenseBuffsBroken { player, cards }`, emitido quando as Q quebram. Não reusa `BuffRemoved`, que a web lê como o J
  gasto pelo Ataque Absoluto (`web/src/model/marks.ts`).

## Tarefa 2: Defender (`defendChoice`)

Com a chave ligada, a escolha da ordem (`ORDER_CHOICE`) oferece **Atacar primeiro** (`CHOOSE_ORDER first:true`, como hoje) e
**Defender** (ação nova `DEFEND`). "Atacar em segundo" deixa de existir nessa configuração. O tempo esgotado na escolha segue
escolhendo atacar primeiro (`applySystem` chama `chooseOrder(s, true)`, que não muda).

Quem escolhe Defender, durante aquela rodada de Ataque:

1. **DEF dobrada:** a DEF usada na conta do ataque do oponente passa a ser `DEF base × 2 × (1 + nQ)`. Exemplo do autor: DEF base 30 com
   2 Q dá 30 × 2 × 3 = **180**. O resto da conta não muda: a Guarda, o Ataque Absoluto e o escudo da Defesa Absoluta funcionam como
   hoje sobre essa DEF.
2. **O dobro vale só para a conta do ataque.** A cura passiva da Defesa e o valor do Roubo tirado da Defesa seguem `valor × (1 + nQ)`.
3. **Sem turno:** a rodada de Ataque tem um turno só, o do oponente. Quem defende não tem fase principal, não joga especiais e não
   ataca. A frente do Ataque dele fica. Com `resurrectSameTurn`, a Ressurreição pendente dele expira no fim da rodada, como expiraria
   no fim do turno que ele não teve.
4. **Sem reação:** nenhuma janela de reação dele abre na rodada, seja contra ataque, K jogado (o da Ressurreição inclusive) ou
   Devastação. Nem Ás, nem Reflect. Cada uma segue como se ele tivesse passado, inclusive o Exódia do K jogado.
5. Fim da rodada: a marca acaba, e a iniciativa se decide como hoje. Quem defendeu causou 0 de dano, então ela passa ao oponente se
   ele causou dano. Se o oponente não causou, fica com quem defendeu.
6. O escudo da Defesa Absoluta de quem defende acaba se ele for atacado, como hoje. O do oponente não acaba, porque ninguém o ataca.

### No motor

- `PlayerState.defending: boolean`, opcional nos estados antigos e falso fora da rodada em que vale. Também vai na visão pública
  (`PublicPlayer`, `SelfView`) e no `CombatSide`, para a prévia da mesa fazer a mesma conta do motor.
- `DefenseSide` ganha `defending?: boolean`, e `defensePower` dobra a DEF base quando ele é verdadeiro. A prévia, a avaliação dos bots
  (`sim/src/bots/eval.ts`), os textos e o total da fileira na mesa (`Row.tsx`) passam todos por `defensePower` e herdam o dobro sem
  repetir a conta. `defenseHealOf` e `stealAmount` têm fórmula própria e não mudam.
- `DEFEND`: só em `ORDER_CHOICE`, só para quem tem a iniciativa e só com `defendChoice`. Marca `defending`, põe o oponente como
  único a jogar e começa o turno dele. `turnOrder` fica `[oponente, quem defende]`. Emite `OrderChosen` com `first: false` e
  `defend: true`.
- `endTurn`: quando alguém está defendendo, a rodada termina no índice 0 (`endAttackRound`), sem o segundo turno. Os efeitos que
  expiram no fim de um turno valem como hoje para o turno que houve. `endAttackRound` limpa `defending` dos dois e, com
  `resurrectSameTurn`, as Ressurreições de quem defendeu.
- `openReaction`: se quem responderia está defendendo, a janela não abre. Nenhum `ReactionWindowOpened` ou `ReactionWindowClosed` é
  emitido, e o motor segue na hora pela mesma continuação do passe (a lógica de `closeReaction`, sem o evento de fechamento). Assim,
  web, servidor (timers) e sim não veem uma janela que não existiu. O ciclo de imports `flow.ts` ↔ `actions/reaction.ts` que isso cria
  é aceitável: só há chamadas de função, e o lint não tem regra de ciclo. O plano pode mover a continuação para evitá-lo.
- `legalActions` em `ORDER_CHOICE`: com a chave, `CHOOSE_ORDER first:true` e `DEFEND`; sem ela, as duas `CHOOSE_ORDER` de hoje.

## Fora do motor

- **Protocolo:** o schema de ações (`protocol/src/schemas.ts`) aceita `DEFEND`. Eventos e visão pública não passam por schema, então
  `OrderChosen.defend`, `DefenseBuffsBroken` e `defending` não exigem mudança ali.
- **Bots:** o greedy escolhe Defender só quando a própria Fileira de Ataque está vazia ou o ataque dele não causaria dano (`hpDamage` 0
  contra o oponente). Nos outros casos, ataca primeiro. O bot
  difícil avalia `DEFEND` pela busca que já faz sobre a lista legal.
- **Sim:** os textos (`play/text.ts`), as contagens de ordem (`match.ts`, `experiments/order.ts`) e o relatório passam a contar
  Defender.
- **Web:** o botão "Atacar em segundo" do `OrderPanel` vira "Defender", e a pergunta e os textos da ordem mudam (o `labels.ts` mostra
  "defendendo" no lugar de "atacando em segundo"). A mesa mostra a DEF
  dobrada na zona, no HUD e nas prévias de quem defende, e a marca de quem defende aparece. A animação do Reflect inclui as Q
  quebrando. Os textos do Reflect que dizem "perde os K" passam a dizer o novo efeito. A regra do jogo (`rules-copy`) e o tutorial
  são atualizados.
- **Regras do jogo:** `docs/JOGO-DO-CORINGA-4.0.md`, §6.2 (ordem), §10.1 (Reflect) e a tabela de prazos.

## Testes

- Os testes atuais do Reflect e do combate fixam `reflectBreaksDefenseBuffs: false`, e os da ordem fixam `defendChoice: false`. Eles
  garantem os replays antigos e não mudam de expectativa.
- Testes novos cobrem a regra nova: as Q sempre quebram, 1 K segura e quebra, o Ataque Absoluto fura todos os K, o escudo anula, a DEF
  dobrada na conta, o turno pulado, as janelas puladas (ataque, K, Devastação, Exódia), a Ressurreição que expira e a iniciativa.

## Versão e medição

- `RULES_VERSION` 15 → 16, no mesmo passo a passo do commit das Regras 15 (`7058fb7`). As partidas de referência são regravadas, o diff dos snapshots é revisado e o digest é registrado em
  `RULES_DIGESTS`.
- Como a regra mudou, a medição recomeça: `pnpm sim:dificil --recomecar`.

## Fora do escopo

- O Reflect contra a Devastação e o Reflect contra Reflect não mudam.
- Sem balanceamento novo de números (vida, limites). Se a medição mostrar desequilíbrio, ele vira outra conversa.

## Decididas pelo autor (2026-12-08)

- A conta do Reflect continua ATK − DEF base.
- 1 K segura o dano devolvido e quebra.
- As Q quebram sempre, com ou sem dano e com ou sem K.
- O escudo da Defesa Absoluta continua anulando o Reflect sem quebrar nada.
- Defender pula o turno inteiro e todas as reações da rodada.
- O dobro vale só na conta do ataque.
- A iniciativa segue a regra atual: quem defende a perde se o oponente causar qualquer dano.
- A Ressurreição pendente de quem defende expira no fim da rodada.
- O greedy só defende com a fileira de Ataque vazia ou sem dano possível. Nos outros casos, ataca primeiro.

## Calls do builder (sem consulta)

- A ordem dos eventos no Reflect (Q, K, cartas do Reflect, dano).
- O nome do evento novo (`DefenseBuffsBroken`) e o campo `defend` em `OrderChosen`.
- O visual da marca "defendendo" na mesa, que segue os medalhões e as placas de estado que já existem.
