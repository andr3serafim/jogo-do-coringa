# A iniciativa põe 1 J e 1 Q por turno nos Bônus (regra 10): design curto

Origem: `docs/memoria/decisoes.md` 2026-12-01 (25). Substitui a regra 9 (`2026-12-01-limite-iniciativa-design.md`: o corte ao receber as
cartas no Equipar), que leu "Equipar" como o nome da rodada. O autor quis o ato de pôr o J ou a Q na mesa.

## A regra (o que o jogo faz)

1. No turno de Ataque, **quem tem a iniciativa** põe nos Bônus **no máximo 1 J e no máximo 1 Q**. Vale em todos os turnos da partida.
2. O limite é por papel: o Selvagem posto como J conta como o J do turno; posto como Q, como a Q.
3. O 2º J (ou a 2ª Q) **não é jogada permitida**: o botão não aparece, a carta fica na mão (com o cadeado e o motivo, se não tiver
   outra jogada) e pode ser posta no próximo turno.
4. O J ou a Q gastos em combo (Sacrifício, Devastação, Reflect, Anular) **não contam** e não são barrados pelo limite.
5. Quem não tem a iniciativa não tem limite. O K, o A e o limite de 4 por Bônus não mudam.
6. **Sai** o corte ao receber (5.3a da regra 9): as cartas do Equipar voltam a entrar todas na mão (só o limite de 4 da mão vale).
7. O limite conta o que foi posto, não o que está na mesa. (Um J posto e destruído no mesmo turno não acontece: contra K jogado, a
   Armadilha do oponente só mira a Guarda; contra o ataque, o turno fecha.)
8. Depois de pôr um J, o Sacrifício com outro J segue permitido (é combo, item 4).
9. O turno só troca pelo `startTurn`: as janelas de reação (K, Devastação, Reflect) voltam ao mesmo turno sem zerar o contador. Um teste
   cobre "J, K, o oponente passa, e o 2º J barrado".

Exemplo: (1) você tem a iniciativa e, na mão, J, J, Selvagem e Q; (2) no seu turno, põe um J nos Bônus de Ataque; (3) o outro J e o
Selvagem (como J) ficam sem o botão de Bônus; (4) a Q ainda entra nos Bônus de Defesa; (5) o Selvagem ainda serve como A, se houver alvo;
(6) no próximo turno, com a iniciativa ou sem ela, o outro J pode entrar.

## Como fica no código

- **Motor:**
  - Chave nova `initiativeBuffCap: true` no `DEFAULT_CONFIG`; a `initiativeFaceCap` sai do padrão. O código do corte ao receber e o
    evento `InitiativeCapPenalty` **ficam** (só para os replays gravados na regra 9, que trazem `initiativeFaceCap: true` na config), como
    as chaves de regras antigas (`stealBuffed`, `keepAttackOnEmptyDefense`). Sem a chave nova, a regra de antes (sem limite ao pôr).
  - Estado: `turnBuffs: { J: boolean; Q: boolean }` no `GameState` (o J e a Q já postos neste turno), zerado no `startTurn`; no
    `PlayerView`, o mesmo campo.
  - `legalActions` (`mainOptions`): com a chave ligada, `self` com a iniciativa e o papel já posto no turno, nada de `PLAY_J` (ou
    `PLAY_Q`). `playJ`/`playQ` recusam com o erro novo `INITIATIVE_LIMIT` e marcam o papel.
  - `noPlayReason`: o motivo novo `INITIATIVE_LIMIT` para o J ou a Q sem jogada por esse limite. O `BUFF_LIMIT` (Bônus cheios) vem
    **antes**: com 4 J na mesa, "espera o próximo turno" seria falso. O `NO_ROLE` do Selvagem ganha texto que não culpa os Bônus cheios
    quando o papel de J e o de Q já foram usados no turno ("agora ele não entra nos seus Bônus e … não tem alvo para a Armadilha").
  - Os replays da regra 9 trazem a config na gravação (`past-games.ts`), por isso o ramo antigo continua útil; os testes dele passam a
    pedir `initiativeFaceCap: true` explicitamente (e não somem: a cobertura precisa deles).
- **Versões:** `RULES_VERSION` 10 (digest novo; as partidas de referência regravadas com `record-golden`, revisadas antes do `-u`);
  `STATE_SCHEMA` 10 (campo novo no estado); `PROTOCOL_VERSION` 5 (campo novo na visão: a aba velha ofereceria o 2º J).
- **Web:** o texto do motivo novo (`noPlayReasonText`: "com a iniciativa, só 1 J por turno nos Bônus; o outro espera o próximo turno");
  a linha do `RULES_SECTIONS` troca; a dica `initiativeCap` do tutorial (escolha minha, revisada pelo advisor; ele não a viu) troca de
  gatilho e de texto (o seu J ou a sua Q ficou sem o botão de Bônus por este limite): "Com a iniciativa, você põe só 1 J e 1 Q por
  turno nos Bônus; o outro espera na mão o próximo turno." A faixa, o voo e o histórico do corte ficam só para os replays da regra 9.
- **Texto das regras** (`docs/JOGO-DO-CORINGA-4.0.md`): o 5.3 volta a ser só o limite da mão; o 6.3 ganha a exceção.
- **Simulador:** os bots só escolhem em `legalActions` (nada muda neles); o `medir-especiais.ts` mede "sem o limite" com a chave nova.
  Depois do código, `pnpm sim:dificil --recomecar` e `pnpm sim:calibrate`.
- **Tutorial (`tutorial-seed.ts`):** a previsão da mão deixa de cortar (a chave antiga fora do padrão já faz isso).

## Fora do escopo

Mudar o K, o A, os combos, o limite de 4 da mão ou dos Bônus, e a arte.
