# Consulta de ataques especiais na mão — design

Aprovado pelo autor em 2026-12-15. Quadro das direções: artifact "Jogo do Coringa — 3 direções da consulta de especiais", prancheta
"A · Carimbo e lista (escolhida)".

## Por quê

Durante a partida o jogador precisa lembrar quais especiais combinam e o que cada combinação faz. Hoje isso só está no resumo de regras do
menu, em parágrafos longos. A consulta é de leitura rápida, a um toque, ao lado da mão.

## O que é

- Um carimbo de tinta (`carimbo carimbo-tinta`, a cor das especiais), quadrado, só com a figura (livro aberto com o espelho do Reflect),
  de 44 px, fora da lista de cartas, sem tirar largura da mão nem cobrir carta: no PC, no canto de cima à esquerda da faixa de baixo;
  abaixo do PC, flutuando no canto esquerdo do trilho de madeira; o aviso do relógio (só online) passa então para a coluna da direita. Nome no `aria-label` e no `title` ("Consultar ataques especiais"). Nunca `disabled`: vale fora
  da sua vez, com a mão vazia e durante as batidas.
- Abre um diálogo modal (o `Modal` do resumo de regras), com o título "Ataques especiais" e o "Fechar" (carimbo de papel) no topo.
  O pano é o feltro do campo na cor do tema escolhido (rosa ou verde), com o grão; os rótulos em ouro e o texto em papel. Entra com a
  gelatina como a do balão de dica, mais contida (só esmaece com movimento reduzido) e nunca rola de lado; a rolagem é fina e discreta. O toque no fundo
  escuro, fora do pano, fecha (como no menu da partida).
- Lista fixa, sem regra de jogo na web, em duas partes. Cada linha: a figura do jogo num quadrado de tinta, as cartas Cordel em miniatura
  (o componente `Card` no tamanho `mini`, com o relevo da mesa), o nome, quando vale e uma frase de efeito.

| Parte | Nome | Cartas | Quando | Figura |
|---|---|---|---|---|
| Da mão | Reflect | K + J + Q | Na janela de reação | `ReflectIcon` |
| Da mão | Devastação | K + A + J ou Q | No seu turno | `DevastateIcon` |
| Da mão | Roubo S+ | A + A | No seu turno | `SuperStealIcon` |
| Da mão | Mausoléu permanente | A + A + A | No seu turno | `MausoleumIcon` |
| No campo | Ataque Absoluto | 4 J | 4 J nos Bônus de Ataque | `AbsoluteAttackIcon` |
| No campo | Defesa Absoluta | 4 Q | 4 Q nos Bônus de Defesa | `AbsoluteDefenseIcon` + `FortressIcon` |
| No campo | Juízo Final | 4 K | 4 K na Guarda | torre da Guarda com ouro e porta violeta (nova) |

Textos (aprovados no quadro):

- Reflect: "Devolve o ataque a quem atacou, que perde todas as Q. Contra a Devastação, ela volta para quem a lançou."
- Devastação: "Esvazia a fileira de Ataque (com J) ou a de Defesa (com Q) do oponente. Só o Reflect responde."
- Roubo S+: "Leva um J dos Bônus de Ataque ou uma Q dos Bônus de Defesa do oponente para os seus."
- Mausoléu permanente: "Os 3 Ases vão ao cemitério e você recolhe 1 especial. Daí em diante, cada quadra sua recolhe também 1 especial."
- Ataque Absoluto: "Ataque × 5 e quebra todos os K do alvo. Depois do ataque, 1 J vai ao cemitério."
- Defesa Absoluta: "Defesa × 5 e escudo: imune a dano e às especiais do oponente até o próximo ataque dele; só o Ataque Absoluto fura. A
  Fortaleza segura a carta da frente da Defesa."
- Juízo Final: "Você vence na hora, depois da janela de reação."
- Rodapé: "O Coringa Selvagem faz o J, a Q ou o A (vale como Ás no Mausoléu), nunca o K."

## Onde aparece

Só na partida online e no treino. Fora do tutorial e do replay (decisão do autor).

## Abordagens consideradas

- A · Carimbo e lista (escolhida): o mesmo papel do resumo de regras, lista em duas partes, com as figuras e as cartas do jogo.
- B · Fichas de cartas: painel escuro com 8 fichas em grade; mais visual, ocupa demais no celular.
- C · Orelha e tabela: aba na borda da faixa e tabela compacta; mais rápida, menos próxima dos componentes do jogo.

Outras decisões do autor: tabela fixa (não marca o que a mão atual forma), texto novo e curto, as 7 combinações (mão e campo).

## Restrições (do repositório)

- Texto num módulo próprio, `model/specials-guide-copy.ts` (como `tutorial-copy.ts`); números amarrados à config do motor por teste, como
  `rules-copy.test.ts`.
- O botão fica fora do `<ul aria-label="Sua mão">` e fora da conta `--mao-natural`; aparece também com a mão vazia.
- O foco automático da barra (`PlayTable`, `button:not(:disabled)...` dentro da barra) não alcança a mão: o botão não rouba o foco.
- Escolha do construtor: um invólucro sem caixa em volta do botão e do diálogo leva `data-sem-pulo` (o diálogo mora no palco: sem a
  marca, o Fechar durante as batidas era engolido), nunca um ancestral da mão. A regra "a mão nunca o usa" protege as jogadas; este botão não manda jogada, como
  os controles do replay, e sem a marca o primeiro toque durante uma batida só a pularia.
- Sem `lazy`: o JavaScript inicial mede 159,7 KB de 205 KB. As minis são sempre Cordel, qualquer que seja o deck.

## Fora do escopo

Marcar as combinações que a mão atual forma; consulta das cartas sozinhas (J, Q, K, A, Sacrifício).
