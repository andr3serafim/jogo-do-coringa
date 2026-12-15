# Regras 17: a Armadilha na janela da jogada de K

Decisão do autor em 2026-12-15, depois de uma partida contra o Difícil. O Bot pôs um K com dois J nos Bônus, e a reação só deixava
quebrar o K.

## A regra

Na janela de reação aberta por uma jogada de K, o A (ou o Selvagem como A) quebra **qualquer J, Q ou K** de quem jogou, como já
acontecia na janela contra o ataque. Antes, só mirava o K da Guarda (spec §1.7).

Continua igual:
- quantas Armadilhas couberem na janela;
- a Defesa Absoluta de quem jogou barra todas;
- a Exódia só é impedida se a Guarda cair abaixo de `exodiaGuard`, ou seja, quebrando K.

## No motor

- Chave nova `kingReactionAnyTarget`, ligada no `DEFAULT_CONFIG`. Sem ela (replays gravados antes), vale a regra antiga. É o mesmo
  caminho das regras 16.
- Lugares que usam a chave:
  - `reactTrap`: as zonas aceitas;
  - `reactionOptions`: os alvos listados;
  - `noPlayReason`: `NO_GUARD_TARGET` só sem a chave.
- `RULES_VERSION` 17. Das partidas de referência, só `random-1` mudou: o bot aleatório sorteia entre mais Armadilhas. O vencedor
  continua p2, agora pela Exódia.

## Bots

O greedy (e o Difícil, que usa o greedy na reação) continua mirando só o K nessa janela, e só com a Guarda perto da Exódia. Quebrar
um J ali nunca foi avaliado, e mudar isso pede medição à parte.
