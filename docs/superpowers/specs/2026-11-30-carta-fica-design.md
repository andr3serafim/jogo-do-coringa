# A carta que fica: Ataque contra Defesa vazia, e o aviso na mesa

> Origem: `docs/memoria/decisoes.md` 2026-11-30 (1). **Rascunho para o autor** (nada aprovado ainda). **[I]** marca leitura minha, que ele
> não disse com essas palavras.

## 1. As regras

**1.1. Nova (7.4, passo 5).** Se a Fileira de Defesa de quem defende está **vazia** quando o ataque se resolve, a carta da frente da Fileira
de Ataque de quem atacou **não vai para o cemitério**: fica na frente.

- Vale também no **ataque refletido** (10.1, item 4): se quem refletiu está com a Defesa vazia, a carta da frente do Ataque de quem atacou
  fica (resposta do autor).
- **[I]** "Vazia" é contada no passo 5, depois da janela de reação. Nada na janela tira numérica da Defesa (o Ás só mira J, Q e K), então é o
  mesmo que "vazia quando o ataque foi declarado".
- **[I]** O resto do ataque não muda: o dano, a Guarda, o Reflect, o Ataque Absoluto. **Com 4 J contra a Defesa vazia, o J mais antigo sai
  do mesmo jeito** (passo 7); só a numérica fica.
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
- **[I]** Sem chave nova no `RulesConfig` (como a regra 7): as partidas guardadas pela versão 7 abrem com o aviso de sempre.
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

## 3. A web (`packages/web`): o aviso

- **Batida nova** no `classify` (`model/timeline.ts`) para o `RowCardKept`: dentro do teto de decisão (como `move` e `damage`), então
  **sem folga nova no relógio** do servidor nem do treino. A duração sai da direção escolhida (entre 400 e 700 ms).
- **O desenho:** decidido por **fotos de 2 a 3 direções** no jogo de verdade (resposta do autor); só a escolhida vira código. As que levo:
  - **(a) Carimbo "FICA"** batido sobre a carta que fica, no instante em que a outra sairia, e some.
  - **(b) Cadeado** (figura, sem texto) que fecha sobre a carta e some.
  - **(c) A carta "tenta sair e volta":** dá um passo na direção do cemitério e volta ao lugar, com um selo pequeno do motivo (o escudo
    vazio, para `EMPTY_DEFENSE`; a espada vazia, para `NO_ATTACK`).
  - Todas animam só `translate`, `scale` e `opacity` (sem `filter` nem sombra com desfoque) e, com movimento reduzido, só aparecem e somem.
    Nenhuma inverte a tela (fotossensibilidade).
- **Leitor de tela:** uma frase `sr-only` do que aconteceu ("O seu 7 fica: a Defesa do Bot estava vazia" / "O 9 do Bot fica: você não
  atacou"). **[I]** O texto exato vai junto com as fotos.
- **Histórico:** **[I]** uma linha para cada caso (mesmas frases), no histórico da mesa e no `sim/play/text.ts`. (**P3**)
- **Som:** nenhum novo. **[I]**
- Quem mais lê evento na web e precisa do caso novo: `model/table-motion.ts`, `model/sound.ts` (silêncio), `model/effects.ts`,
  `model/marks.ts`. O `never` de cada `switch` mostra onde.

## 4. Bots e simulador (`packages/sim`)

- O Difícil busca com o motor (`applyAction`), então vê a regra sozinho. A Tartaruga (`turtle.ts`, Ataque vazio de propósito) não muda.
- **O portão do Difícil** (`pnpm sim:dificil --recomecar`, a regra mudou) roda depois do motor. Se reprovar, paro e levo o relatório; nada
  de afrouxar o portão. A calibração (`pnpm sim:calibrate`) mostra se as partidas ficaram mais longas (a carta que fica conta de novo no
  turno seguinte); o número vai para o autor.

## 5. Fixtures do E2E e "ver sem esperar"

O replay re-simula no motor de agora. Rodo cada fixture (`especiais`, `absolutos`, `exodia-devastacao`, `reflect`) no motor novo: a que ainda
chega à cena que o E2E procura fica (só o `rulesVersion` sobe); a que não chega é regravada (busca de semente com os mesmos bots), e os
passos da tabela do `estado.md` são refeitos. O treino `e2e2631-1` e o tutorial (`TUTORIAL_SEED`) rodam inteiros (`pnpm e2e`); se o tutorial
passar por um ataque contra Defesa vazia, a dica daquele passo é conferida.

## 6. Regras escritas

`docs/JOGO-DO-CORINGA-4.0.md`: 6.4 (a frase da Defesa que fica), 7.4 passo 5, 10.1 item 4 (e o exemplo, se tocar), 11.2 (o exemplo, se
tocar). A ajuda do jogo (`model/copy.ts`) onde fala da carta que sai depois do ataque.

## 7. Perguntas ao autor

- **P1.** Reflect contra Reflect (o turno acaba sem ataque, com o Ataque cheio): **sem aviso** (recomendo: a cena do choque já explica) ou
  com aviso nas cartas que ficaram?
- **P2.** `PROTOCOL_VERSION` 3 (a aba velha recarrega uma vez no deploy): **sim** (recomendo) ou não?
- **P3.** Linha no histórico para os dois casos: **sim** (recomendo) ou só o aviso na mesa?
- **Depois da spec:** as fotos das direções (a), (b) e (c).

## 8. Ordem do trabalho

1. Motor + testes + versões + golden (um commit).
2. Sim: texto do terminal; portão do Difícil e calibração (jobs à parte).
3. Fotos das direções → escolha do autor.
4. Web: a batida, o desenho escolhido, o `sr-only`, o histórico; testes de UI e da linha do tempo.
5. Fixtures e E2E; regras escritas e ajuda.
6. PR, `check` e `e2e` verdes; merge só com o "sim" dele.
