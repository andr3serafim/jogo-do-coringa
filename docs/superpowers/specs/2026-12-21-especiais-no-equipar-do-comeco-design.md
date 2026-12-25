# As especiais no Equipar do começo (regras 19)

Pedido do autor, 2026-12-21. `RULES_VERSION` 19, chave `openingSpecials` (ligada no `DEFAULT_CONFIG`).

> **Regras 26 (autor, 2026-12-24): o Selvagem entra como J ou como Q.** Nas palavras do autor: "era pra ser possível usar o selvagem como J ou Q nas
> rodadas iniciais". Chave `openingWild`; sem ela (replays e salas de antes), ele fica na mão. Quem equipa escolhe o papel, e ele ocupa a vaga desse
> papel na rodada: como J, não cabe outro J; dois Selvagens entram, no máximo, um como J e outro como Q. Só o Ás segue preso.
>
> - **Ação:** `specials` aceita, além do id, `{ cardId, wildAs: 'J' | 'Q' }`. O formato antigo segue valendo, então o protocolo não muda de versão.
> - **Na mesa:** o toque no Selvagem o levanta e põe os botões do J e da Q (os mesmos da rodada de Ataque) no lugar dos destinos, com o Cancelar no
>   lugar do Desfazer. Outro toque nele, Esc, o Cancelar ou uma numérica fecham a escolha. O papel já ocupado fica barrado e explica; com os dois
>   ocupados, o toque diz "O Selvagem entra como J ou Q, e os dois já foram equipados nesta rodada."
> - **Bots:** seguem equipando todas as que cabem, e o Selvagem só ocupa a vaga que o J ou a Q da mão não ocupam. O Difícil compara os dois papéis.
> - O balão do Ás passa a dizer "Nas rodadas iniciais, o Ás não se equipa."

> **Regras 25 (autor, 2026-12-24): até uma de cada tipo por rodada inicial.** Nas palavras do autor: "tirei Q, K, J e A. posso equipar todas menos
> o A que fica presa até a rodada de ataque ou reção. não posso equipar 2 J, 2 k ou 2 Q de vez nas rodadas iniciais". Cada jogador equipa, em cada
> uma das duas rodadas, no máximo um J, uma Q e um K, com ou sem a iniciativa. Chave `openingOnePerKind`, no lugar da `openingSingleSpecial` das
> regras 21 (abaixo), que segue para os replays delas. O balão da repetida diz "Só é possível equipar uma de cada tipo (J, Q e K) em cada rodada
> inicial." O resto das regras 21 continua: o Slot e a coleta não contam, e os bots põem todas as que cabem.

> **Regras 21 (autor, 2026-12-22, trocada pelas 25): uma especial por rodada inicial.** Em cada uma das duas rodadas, cada jogador equipa no máximo uma especial da
> mão (J, Q ou K), com ou sem a iniciativa. Chave `openingSingleSpecial`; sem ela (replays das regras 19 e 20) valem os limites abaixo. A carta
> tocada além do limite responde "Só é possível equipar uma especial em cada rodada inicial." (`OPENING_LIMIT`), e o Ás e o Selvagem, "Nas
> rodadas iniciais, só J, Q e K se equipam." (`OPENING_KIND`). A especial do Slot e a da coleta na revelação não contam: não saem da mão. Com
> isso, 4 J, 4 Q ou 4 K antes da 3ª rodada só com ajuda delas; as travas (escudo, Juízo Final) ficam. Os bots põem a que mais vale na mesa.

## A regra

- Nas duas rodadas de Equipar do começo (rodadas 1 e 2), J, Q e K da mão também se equipam: J nos Bônus de Ataque, Q nos de Defesa, K na
  Guarda. Ás e Selvagem ficam na mão. Depois dessas duas rodadas, tudo segue como antes (as especiais só se jogam no Ataque).
- Em segredo: a escolha vai no `EQUIP` (`specials`), as cartas ficam na mão até a revelação e entram com as numéricas (`BuffPlayed`,
  `GuardPlayed`). Nenhum efeito acontece nesse momento: sem janela de reação, sem combos.
- Limites: o dos Bônus (`buffLimit`), o da iniciativa (quem a tem põe 1 J e 1 Q por rodada) e o da Guarda (`guardLimit`: 4 K).
- **Nunca 5 J, 5 Q ou 5 K** (o autor, 2026-12-21), em qualquer rodada e por qualquer caminho: o Equipar do começo, o K jogado no Ataque
  (legal só até a Guarda ter 4; o excedente fica na mão), o Roubo S+, a coleta da Ressurreição S+ e o Slot da Sorte (a especial sem
  espaço volta ao cemitério). `equipBuff` e `equipGuard` recusam como última trava, e os invariantes dos testes conferem as três zonas.
  O limite da Guarda vem com a mesma chave `openingSpecials`, para os replays antigos seguirem iguais.
- 4 J: o Ataque Absoluto vale naturalmente a partir do primeiro ataque (3ª rodada).
- 4 Q: o escudo da Defesa Absoluta liga no começo da 3ª rodada (`startAttackRound`). (confirmado pelo autor, caso de borda 1a).
- 4 K nas rodadas 1 e 2 (do Equipar, ou de um K do Slot ou da coleta na revelação): ficam na Guarda sem Juízo Final (`exodiaLocked`).
  Ele volta a valer quando a Guarda, abaixo de 4, chega a 4 de novo da 3ª rodada em diante (o autor: "só é válido se for formada durante
  o jogo contínuo ataque x defesa, terceira rodada em diante"). Um 5º K nunca existe (o autor, 2026-12-21: "em nenhum momento pode haver a
  sequer possibilidade de equipar 5 K ou mais; isso vale para Q e J também"). O selo "Juízo Final travado" (cadeado) no campo explica e some quando a Guarda fica abaixo de 4.
- Cura passiva com 2 K: ativa (o selo aparece), mas só vale a partir da 3ª rodada; a dica diz isso.
- O Equipar sem numéricas sai sozinho só com a mão vazia nessas rodadas (`equipIsAutomatic`): com especiais na mão, o jogador confirma. A
  regra olha só a contagem da mão (pública), para não revelar quais cartas são.

## A mesa

- No Equipar do começo, as J, Q e K que ainda cabem respiram na mão. O toque põe a carta na zona dela como rascunho; o Desfazer e o
  Recomeçar valem para elas também. Com especiais na mão e sem numéricas, o painel mostra o Confirmar.
- Os bots equipam tudo o que cabe (o acumulador de K da medição E3 guarda os K).
- O terminal (`pnpm play`) segue sem perguntar pelas especiais: a escolha do jogador ali é só a das numéricas.

## Fica para depois

- `pnpm sim:dificil --recomecar` (job à parte): a regra mudou o equilíbrio (a partida de roteiro do terminal passou de 193 para 348 passos).
