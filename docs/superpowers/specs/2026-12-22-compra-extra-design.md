# A Compra extra da trinca (regras 20)

Pedido do autor, 2026-12-22. `RULES_VERSION` 20, chave `extraDraw` (ligada no `DEFAULT_CONFIG`). `PROTOCOL_VERSION` 9: ações e eventos novos, e a
aba aberta antes do deploy recarrega uma vez. O manual (11.9) traz a regra por inteiro.

## A regra

- Trinca: 3 ou mais numéricas iguais na mesma fileira, em qualquer posição. Não soma valor (o autor: "só quadra").
- Quem está **sem a iniciativa** e forma uma trinca nova **no próprio turno** ganha uma compra do monte, usada no mesmo turno e antes do
  ataque ("ativou, usou"). A formada no Equipar não vale (o autor, 2026-12-22: "não, só a formada no turno").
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
- Mesa: o botão "Compra extra" na barra, e o painel e o diálogo do Slot, com a escolha da fileira.
- Bots: usam sempre, antes da Ressurreição, e põem a numérica onde a mesa ganha mais.

## Fica para depois

- `pnpm sim:dificil --recomecar` (job à parte): a regra é nova. Medida com 2000 partidas entre bots, a trinca no próprio turno sem a
  iniciativa aparece em cerca de 1 a cada 3 partidas.
