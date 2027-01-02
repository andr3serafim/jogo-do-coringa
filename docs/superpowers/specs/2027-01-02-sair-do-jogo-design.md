# Sair do jogo: no Início, no menu da partida, e a despedida

Data: 2027-01-02. Pedido do autor; o desenho ainda passa por ele, em imagem, no PR.

## 1. O pedido

"O jogo não tem menu 'Sair do jogo'. Com tela cheia o usuário um pouco leigo não sabe como sair do jogo." Desde a tela cheia (2027-01-01), as barras do
navegador somem, e quem não conhece o Esc não acha a saída.

## 2. Objetivos

1. De dentro do Início e de qualquer partida, um item com o nome do que faz leva para fora do jogo.
2. Sair sempre desliga a tela cheia que o jogo ligou e solta o que estava aberto: ninguém fica na sala, na fila nem numa partida a correr.
3. Funciona igual onde não há tela cheia (iPhone) e onde a aba não fecha.

**Não objetivos:** um "Sair do jogo" na Busca e na Sala de espera, que já têm a saída delas para o Início; prender ou ensinar o Esc.

**Antiobjetivos:** prometer que a aba fecha; criar um segundo preço para quem larga a partida; disputar com "Jogar online".

## 3. Por que existe uma despedida

O navegador só deixa uma página fechar a aba que outra página abriu, ou a que nunca saiu da primeira tela. Nas outras, `window.close()` se perde em silêncio.
Um botão que às vezes não faz nada é pior que nenhum. Então o botão sempre faz algo que se vê: a tela vira a despedida, e a aba fecha quando o navegador
deixa.

## 4. O Início e a despedida

- No pé do Início, ao lado da privacidade: a placa da lista, menor e sem carta, com o sinal de desligar em ouro. Um quinto item da lista custaria até 92 px de
  altura, e quem pagaria seria a logo; no pé, são 12 px. A privacidade quebra em duas linhas no celular estreito.
  No celular deitado, onde a lista passa da tela e o pé fica para baixo da dobra, a placa vai para o canto livre ao lado da lista.
- A despedida: o pano e a logo do Início, "Até a próxima!", "Você saiu do jogo. Já pode fechar esta aba ou o navegador." e "Voltar ao jogo". Sem música e sem o
  aviso de convites. O endereço é o `/`: a aba recarregada, ou reaberta no dia seguinte, abre o jogo.
- A tela cheia ligada pelo F11 é do navegador, e a página não a desliga: a despedida diz "Para sair da tela cheia, aperte F11."
- No menu da pessoa, "Sair" virou "Sair da conta": os dois "sair" agora estão na mesma tela.

## 5. No menu da partida

Último item da seção Partida.

| Onde | O que acontece |
|---|---|
| Treino e tutorial | Sai na hora, como "Sair do treino" |
| Online, em curso | Confirma: "Sair agora encerra a partida." e o texto do Desistir, com o preço em XP de quem está na conta. Confirmado, desiste |
| Online, acabada | Sai na hora |
| Online, sem conexão | O item segue aceso. Sai na hora, e quem encerra a partida é o W.O. de quem some |

Ao desistir, a tela só troca quando a partida acabou e o replay chegou (no máximo 3 s): assim ela entra nas partidas da conta como a de quem tocou em Desistir.
De dentro de uma partida o jogo não tenta fechar a aba, porque o resultado ainda pode estar a caminho da conta.
