# A Compra extra da trinca (regras 20, 22, 23, 24 e 29)

Pedido do autor, 2026-12-22. `RULES_VERSION` 20, chave `extraDraw` (ligada no `DEFAULT_CONFIG`). `PROTOCOL_VERSION` 9: ações e eventos novos, e a
aba aberta antes do deploy recarrega uma vez. O manual (11.9) traz a regra por inteiro. Regras 22: chave `extraDrawFromEquip`, mesmo protocolo.
Regras 24: chave `extraDrawWindow`, fase `EXTRA_DRAW` e `PROTOCOL_VERSION` 10. Regras 29: chave `extraDrawDiscard`, ação `DISCARD_EXTRA` e
`PROTOCOL_VERSION` 13.

## A regra

- Trinca: 3 ou mais numéricas iguais na mesma fileira, em qualquer posição. Não soma valor (o autor: "só quadra").
- Quem está **sem a iniciativa** e forma uma trinca nova **no próprio turno** ganha uma compra do monte, usada no mesmo turno e antes do
  ataque ("ativou, usou").
- **Regras 22** (o autor, 2026-12-23, depois de jogar: "sim, uso no meu turno" e "só da rodada 4"): a trinca nova do Equipar da rodada 4 em diante
  também vale, para quem está sem a iniciativa. Até as regras 21,
  a do Equipar não valia ("não, só a formada no turno"), e quase toda trinca nasce nele.
- **Regras 23** (o autor, 2026-12-23, corrigindo a 22, que só a liberava no começo do turno): a trinca do Equipar **ativa a compra na hora em que se
  forma**, com os efeitos ali, e o uso esperava a vez do dono de atacar. **Substituída pela 24.**
- **Regras 24** (o autor, 2026-12-24, depois de jogar: "trinca deve ser igual ressurreição, usar assim que formar, senão perde"): quem formou trinca no
  Equipar **a usa ali**, numa janela logo depois da revelação e dos Slots, antes das Ressurreições e da rodada seguinte; dispensar, ou deixar os 15 s
  acabarem, a perde. O caso dele: a trinca nasceu no Equipar da rodada 38, e ele perdeu a partida antes da vez de atacar. A do próprio turno segue
  como a Ressurreição no turno: o botão fica na barra até o ataque. As duas rodadas do começo continuam de fora.
- Numérica: o jogador escolhe a fileira; com as duas cheias, sai a última da escolhida, como na Ressurreição.
- **Regras 29** (o autor, 2027-01-02, depois de jogar: "a compra extra não me da opção de 'descartar' carta. deveria ter"): com as duas fileiras
  cheias, a numérica também pode ser **descartada**. O caso dele: um 4 que só entrava no lugar de um 9 ou de um 6, e as duas trocas pioravam a mesa.
  O descarte vale só com as duas cheias, como no Equipar; com vaga em alguma, a carta entra. Não cura, e o evento é o `ExtraPlaced` sem fileira, o
  mesmo do tempo esgotado. Salas e replays sem a chave seguem como antes.
- Especial: usada na hora, como a do Slot da Sorte; sem espaço ou sem alvo, vai ao cemitério. Nunca há 5 J, Q ou K.
- Toda trinca nova vale, inclusive a formada pela carta comprada.

### Decididos aqui, por seguir a Ressurreição e o Slot

- A última carta com o valor de uma quadra da fileira não sai. Se for assim nas duas cheias, a numérica comprada vai ao cemitério.
- A carta comprada é pública, e a trinca precisa existir na hora de usar a compra.
- A escolha tem os 15 s do Slot, com o turno parado. No tempo esgotado, a numérica vai aonde o Equipar a poria (`autoDestinations`).
- Monte vazio: o cemitério vira monte, como em toda compra. A compra não conta como coleta.

## Abordagens

1. **Reusar a fase `LUCK_SLOT`**, com `source: 'EXTRA_DRAW'` (a escolhida): o prazo, o turno guardado, o K com reação, o Ás com alvo e o
   Selvagem já funcionam nela. Custa um caso a mais na fase: a numérica à espera da fileira (`PLACE_EXTRA`).
2. Uma fase nova: mais limpa no nome, mas repete no servidor, nos bots e na mesa tudo o que a do Slot já faz.
3. Comprar sozinho ao formar a trinca, sem botão: menos um toque, mas interrompe a jogada em curso (o Roubo) e tira do jogador a hora
   de usar.

## Onde mora

- Motor: `extra-draw.ts`. `reevaluateQuads` compara as trincas de agora com as guardadas (`trios`) e libera as compras (`extraDraws`),
  zeradas no fim do turno. A entrada na fileira (`enterRow`) é a da Ressurreição.
- Regras 23: a do Equipar vai direto a `extraDraws`, com o mesmo `ExtraDrawEarned`; `requireMain` e `legalActions` a seguram até o turno do dono (só
  nos replays sem a chave da janela).
- Regras 24: a janela é a fase `EXTRA_DRAW` (`{ kind, player }`), com `EXTRA_DRAW` e `PASS` legais. `openExtraWindow` abre no começo de
  `openResurrectionWindow`, então vale também para a trinca que uma Ressurreição daquela revelação formou. Enquanto ela está aberta, a revelação espera
  em `pendingReveal`, o mesmo mecanismo do Slot: usar ou dispensar volta a `EQUIP`, e o gancho de `applyAction` abre a janela seguinte (outra trinca, a
  Ressurreição) ou a rodada. Uma fase própria, e não um caso da `RESURRECTION`: o TypeScript aponta cada lugar que precisa tratá-la.
- Sala: 15 s, o tempo da Ressurreição. A chave da época leva quantas compras restam: um J ou uma Q comprados passam direto de uma janela à outra.
- Mesa: o botão "Compra extra" na barra (no turno) ou no `ExtraDrawPanel` (na janela, com Dispensar), e o painel e o diálogo do Slot, com a escolha da fileira.
  Na escolha da numérica (o autor, 2027-01-02: "Remova os textos pequenos e explicativos, deixe os botões um ao lado do outro com artes intuitivas
  mantendo a identidade do jogo"), a carta comprada em cima e os destinos lado a lado, também no celular em pé: a espada (Ataque), o escudo
  (Defesa) e a lápide (Descartar), só com a arte e o nome. A carta que sai e o total ficam no nome acessível; a fileira protegida pela quadra
  aparece barrada, com o cadeado, e explica no toque.
- Bots: usam sempre, antes da Ressurreição, e põem a numérica onde a mesa ganha mais; com as duas cheias, descartam a que a pioraria (regras 29).

## Os três efeitos (pedido do autor, 2026-12-22, depois da regra)

1. **A luz do botão** (`.carimbo-luz`; desde 2026-12-23, em todas as jogadas especiais, pelo `TileButton`): um ponto de luz com rastro leve dá a volta na borda, no sentido horário. É da família da faísca do Ataque
   Absoluto, sem a moldura parada nem cor chapada. Some com o botão travado ou barrado.
2. **A carta comprada**: sai do monte, vira e fica grande no centro, dos dois lados (`ExtraDrawn` é momento, com a faixa). Depois voa do centro ao
   lugar dela. J, Q e K vão sozinhos; a numérica, depois da escolha da fileira; a que não coube, ao cemitério.
3. **A trinca** (`ExtraDrawEarned`, só a que vale uma Compra extra): as três cartas brilham 500 ms, um fio de luz sobe de cada uma, os três se unem
   e o fio único voa até o monte. O botão só aparece no fim (`extraDrawsHeld`), aos 1,8 s; o teto do autor é 2 s. Dos dois lados e no replay.
4. **"Compra extra +1"** (`ExtraDrawNote`, pedido de 2026-12-22 à tarde): abre sobre o monte quando o fio chega nele e fica 1,8 s, só para quem ganhou.
   Não alonga a batida: segue por cima do que vem depois, e usar a compra o tira. O pulo o mostra na hora.

Com várias trincas no mesmo Equipar, o passo passa do teto do ritmo e encolhe; os fios e o aviso encolhem junto (`extraAt`).

Os tempos são ritmo do protocolo (`PACE_MS`): o relógio do turno e o da escolha esperam por eles. Com movimento reduzido, a carta aparece parada no
centro, as cartas da trinca só acendem, e não há fios, voo nem luz girando.

## A partida de verdade no E2E (2026-12-23)

`e2e/extra-draw.spec.ts` joga dois treinos inteiros até a trinca, no build de produção: um Roubo no PC (numérica, com a escolha da fileira) e um no
celular (a janela do Equipar, com uma Q, que vai sozinha). Em 600 partidas entre bots, 87% das trincas de quem está sem a iniciativa nasciam no Equipar: daí as regras 22.

## Medidas

- Regras 20: em 2000 partidas entre bots, a trinca no próprio turno sem a iniciativa aparecia em cerca de 1 a cada 3 partidas.
- Regras 22: em 600 partidas, ~4 Compras extras por partida, somando os dois lados. O Difícil foi remedido (`packages/sim/reports/dificil.md`).
- Regras 24: nas mesmas 600 partidas entre bots médios, com e sem a janela, as compras usadas vão de 2,5 a 3,0 por partida (2,7 delas na janela), a
  partida segue com ~31 rodadas, e quem começa com a iniciativa vence 48% nos dois casos. O Difícil foi remedido; a máquina também rodava outros testes, e os
  tempos por decisão saíram maiores que os de antes.
