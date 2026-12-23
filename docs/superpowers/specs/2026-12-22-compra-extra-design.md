# A Compra extra da trinca (regras 20 e 22)

Pedido do autor, 2026-12-22. `RULES_VERSION` 20, chave `extraDraw` (ligada no `DEFAULT_CONFIG`). `PROTOCOL_VERSION` 9: ações e eventos novos, e a
aba aberta antes do deploy recarrega uma vez. O manual (11.9) traz a regra por inteiro. Regras 22: chave `extraDrawFromEquip`, mesmo protocolo.

## A regra

- Trinca: 3 ou mais numéricas iguais na mesma fileira, em qualquer posição. Não soma valor (o autor: "só quadra").
- Quem está **sem a iniciativa** e forma uma trinca nova **no próprio turno** ganha uma compra do monte, usada no mesmo turno e antes do
  ataque ("ativou, usou").
- **Regras 22** (o autor, 2026-12-23, depois de jogar: "sim, uso no meu turno" e "só da rodada 4"): a trinca nova do Equipar da rodada 4 em diante
  também vale, para quem está sem a iniciativa. A compra é liberada no começo do turno de Ataque dele, se a trinca ainda existir. Até as regras 21,
  a do Equipar não valia ("não, só a formada no turno"), e quase toda trinca nasce nele.
- Numérica: o jogador escolhe a fileira; com as duas cheias, sai a última da escolhida, como na Ressurreição.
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
- Regras 22: a trinca nova do Equipar espera em `equipTrios`, e o começo do turno (`startTurn`) a libera, com o mesmo `ExtraDrawEarned`: os fios
  de luz tocam ali, no instante em que o botão passa a valer.
- Mesa: o botão "Compra extra" na barra, e o painel e o diálogo do Slot, com a escolha da fileira.
- Bots: usam sempre, antes da Ressurreição, e põem a numérica onde a mesa ganha mais.

## Os três efeitos (pedido do autor, 2026-12-22, depois da regra)

1. **A luz do botão** (`.carimbo-luz`): um ponto de luz com rastro leve dá a volta na borda, no sentido horário. É da família da faísca do Ataque
   Absoluto, sem a moldura parada nem cor chapada. Some com o botão travado.
2. **A carta comprada**: sai do monte, vira e fica grande no centro, dos dois lados (`ExtraDrawn` é momento, com a faixa). Depois voa do centro ao
   lugar dela. J, Q e K vão sozinhos; a numérica, depois da escolha da fileira; a que não coube, ao cemitério.
3. **A trinca** (`ExtraDrawEarned`, só a que vale uma Compra extra): as três cartas brilham 500 ms, um fio de luz sobe de cada uma, os três se unem
   e o fio único voa até o monte. O botão só aparece no fim (`extraDrawsHeld`), aos 1,8 s; o teto do autor é 2 s. Dos dois lados e no replay.
4. **"Compra extra +1"** (`ExtraDrawNote`, pedido de 2026-12-22 à tarde): abre sobre o monte quando o fio chega nele e fica 1,8 s, só para quem ganhou.
   Não alonga a batida: segue por cima do dano e da cura que vêm depois, e a jogada seguinte o tira. O pulo o mostra na hora.

Com várias trincas do Equipar no mesmo começo de turno, o passo passa do teto do ritmo e encolhe; os fios e o aviso encolhem junto (`extraAt`).

Os tempos são ritmo do protocolo (`PACE_MS`): o relógio do turno e o da escolha esperam por eles. Com movimento reduzido, a carta aparece parada no
centro, as cartas da trinca só acendem, e não há fios, voo nem luz girando.

## A partida de verdade no E2E (2026-12-23)

`e2e/extra-draw.spec.ts` joga dois treinos inteiros até a trinca, no build de produção: um Roubo no PC (numérica, com a escolha da fileira) e um no
celular (uma Q, que vai sozinha). Em 600 partidas entre bots, 87% das trincas de quem está sem a iniciativa nasciam no Equipar: daí as regras 22.

## Medidas

- Regras 20: em 2000 partidas entre bots, a trinca no próprio turno sem a iniciativa aparecia em cerca de 1 a cada 3 partidas.
- Regras 22: em 600 partidas, ~4 Compras extras por partida, somando os dois lados. O Difícil foi remedido (`packages/sim/reports/dificil.md`).
