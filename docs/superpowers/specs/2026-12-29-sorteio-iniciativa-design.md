# O sorteio da iniciativa com a espada

Data: 2026-12-29. Aprovado pelo autor em vídeo, com um ajuste no giro (§4).

## 1. O pedido

"Ao iniciar um jogo, eu quero evidenciar para o usuário como é escolhido a iniciativa." Antes da primeira jogada, a espada da iniciativa sobe do
placar para a frente da tela, um círculo com as duas cores e os elementos dos dois jogadores abre por baixo, ela gira como uma roleta, a ponta
decide quem começa, e ela desce para o avatar do Coringa de quem ganhou.

O motor já sorteava a iniciativa, meio a meio (`createGame`), mas ninguém via: a espada nascia pronta no retrato. A cena só mostra esse resultado.
Nenhuma regra mudou, e o `RULES_VERSION` segue o mesmo.

## 2. Objetivos

1. Quem joga entende, sem ler regra, que a iniciativa foi sorteada e de quem ela é.
2. Os dois lados de uma sala veem o mesmo sorteio, cada um do seu lugar.
3. O relógio do Equipar não anda durante a cena.

**Não objetivos:** mudar o sorteio; tocar no tutorial (o roteiro dele já explica a iniciativa) ou no replay.

**Antiobjetivos:** cansar quem joga muitas partidas (um toque pula); a ponta parar perto da linha e deixar dúvida; piscar.

## 3. Abordagens

| Abordagem | Troca | Decisão |
|---|---|---|
| **Uma cena por cima da mesa, com o resultado do motor** | A espada sai do placar de verdade e volta a ele; pede folga no relógio | **Escolhida** |
| Uma tela antes da mesa, como a abertura com os decks | Mais simples; a espada não teria de onde sair nem onde pousar | Descartada |
| A web sorteia e o motor recebe | Precisa de regra e de protocolo novos, e um lado poderia trapacear | Descartada |

## 4. A cena (`model/initiative-draw.ts`)

| Tempo | O quê |
|---|---|
| 0 a 0,9 s | O véu escurece a mesa, a espada sobe do placar e deita sobre a linha das metades; a roda abre por baixo |
| 0,9 a 4,0 s | Um recuo curto e o giro: 5 voltas e a sobra até quem ganhou |
| 4,0 a 4,9 s | A metade de quem ganhou acende, a outra apaga, e a fita diz de quem é a iniciativa |
| 4,9 a 5,7 s | A espada desce e crava no retrato; a mesa solta |

- **O giro.** O modelo mostrado tinha 3 voltas. O autor pediu "um pouco mais de vezes [...] mas também não precisa ser muito" e "começar rápido,
  diminuindo a velocidade para dar um pouco de suspense". São 5 voltas: a primeira dura uns 0,3 s, e a última meia-volta, pela metade de quem
  perde, uns 0,7 s. A ponta cruza a linha já quase parada e assenta de 24 a 42 graus depois dela.
- **O mesmo nos dois lados.** O sentido e a sobra saem do código da sala e do número da partida.
- **A roda.** Cada metade é do pano do campo daquele lado, com o retrato e o nome. Você fica sempre embaixo, como na mesa.
- **Movimento reduzido:** um quadro parado, mudo, já no resultado, por 2,4 s.
- **Som:** `sorteio-sobe`, `sorteio-giro`, um tique por tacha que a ponta cruza (no máximo um a cada 46 ms), `sorteio-seu` ou `sorteio-dele`, e a
  `espada` de sempre no pouso.
- **Música:** quem manda é a mesa, como sempre (`MatchMusic`): ela pede a faixa calma assim que nasce, com o sorteio por cima. No treino, o tema do menu
  se apaga em 2 s, enquanto a espada sobe. O `sorteio-giro` abaixa a música do começo do giro até depois da parada: medida, ela fica uns 20 dB abaixo
  dos tiques.

## 5. O relógio e a marca

- `INITIATIVE_DRAW_MS` (5,7 s) mora no protocolo. O servidor o soma à folga da largada de toda partida, junto com `OPENING_MS` na primeira, e marca o
  `state` com `drawing`. A `LocalRoom` do treino faz o mesmo, e o Bot espera.
- O início online passa de 4,45 s para 10,15 s na partida 1; a revanche ganha os 5,7 s.
- O campo é opcional, como o `opening`: o `PROTOCOL_VERSION` não muda. Uma página antiga o ignora e só vê o relógio começar mais tarde.
- Quem volta no meio, está com a aba escondida ou ainda não recebeu o pedaço da cena vai direto à mesa.
