# Tela cheia: a pergunta antes da partida, o ícone na mesa e a opção no menu

Data: 2027-01-01. Direção combinada pelo autor, aprovada em imagem.

## 1. O pedido

O jogo fica melhor em tela cheia, e não havia como ligá-la por ele. O autor pediu um ícone intuitivo, "principalmente na tela do jogo mesmo", e um
aviso que a recomende. Das três direções mostradas, montou uma quarta: gostou "muito de ter a opção no menu" e quis, "sempre quando abrir um jogo",
um pop-up com sim, não, não perguntar de novo e sempre. Escolheu dois botões e uma caixa de lembrar. Depois perguntou se o pop-up podia ficar na
frente da roleta da iniciativa: não pode.

## 2. Objetivos

1. Quem começa uma partida é convidado a jogar em tela cheia, **antes** de a mesa, a abertura com os decks, a roleta e qualquer relógio existirem.
2. Quem já decidiu não é perguntado de novo, e muda de ideia na própria mesa.
3. Onde o navegador não tem tela cheia (iPhone, alguns navegadores de dentro de apps), nada disto aparece.

**Não objetivos:** girar a tela; prender o Esc; ensinar a instalar o jogo.

**Antiobjetivos:** perguntar por cima de uma partida; mudar a escolha guardada de quem só saiu da tela cheia; entrar nela sem um toque.

## 3. Abordagens

| Abordagem | Troca | Decisão |
|---|---|---|
| Só o ícone no trilho da mesa, com um aviso que sai dele | Discreto; o aviso divide a atenção com a partida | O ícone ficou |
| Uma chave antes da partida | Não interrompe; passa despercebida | Descartada |
| Uma faixa no alto da mesa, e a chave no menu | Não dá para ignorar; gasta a altura que falta no celular | A chave no menu ficou |
| **O pop-up no toque que começa a partida, o ícone no trilho e a opção nos menus** | Um toque a mais por partida, até a pessoa marcar a caixa | **Escolhida** |

Como a pergunta chega às telas: uma só, no `App` (`FullscreenGate`), e cada toque que começa uma partida passa por ela (`useBeforeMatch`). A
alternativa, um pop-up em cada tela, repetiria o mesmo diálogo em oito lugares.

## 4. A pergunta

"Jogar em tela cheia?", o desenho do antes e do depois (em pé ou deitado, como a tela; no celular deitado, sem altura, ele não entra), a frase, **Sim** e **Agora não**, e a caixa "Lembrar minha
escolha". Marcada, os botões viram **Sempre** e **Nunca**.

| Resposta | Agora | Nas próximas |
|---|---|---|
| Sim | Liga e começa | Pergunta |
| Agora não, Esc ou voltar do celular | Começa | Pergunta |
| Sempre | Liga e começa | Liga no toque, sem perguntar |
| Nunca | Começa | Não pergunta |

O toque fora do pop-up não responde: seria o segundo de um toque duplo no nível.

Já em tela cheia (também a do F11), não pergunta. O pedido ao navegador sai dentro do próprio toque, antes do que a tela for fazer: depois de um
`await`, ele seria recusado. Recusado, a partida começa do mesmo jeito.

## 5. Os toques que passam por ela

| Caminho | Toque | O que espera a resposta |
|---|---|---|
| Treino | O nível | A sala do treino |
| Tutorial | "Aprender jogando" e "Primeira vez?" | A tela do tutorial |
| Busca | "Buscar oponente", "Buscar de novo" e "Buscar outro oponente" | A entrada na fila |
| Sala, quem convidou | "Estou pronto" | O pronto |
| Sala, quem chega pelo link | "Aceitar o desafio" | A entrada na sala, que já marca o pronto |
| Desafio de um amigo | "Aceitar", no aviso e em `/amigos` | A entrada na sala |

Uma pergunta por partida: quem aceitou e entrou agora não é perguntado de novo no apelido nem no "Estou pronto", e quem aceita um convite estando na
Busca já respondeu ao entrar nela. "Buscar outro oponente" retira antes a revanche pedida, para ela não largar por baixo da pergunta. **Não perguntam:** a revanche, o replay, o "Jogar"
do oponente encontrado (tem 15 s), e a partida que abre sem toque (o endereço do tutorial ou do treino com o nível, e a volta a uma sala depois de
recarregar). Nesses, o ícone e o menu seguem ali.

## 6. Na mesa e nos menus

- O ícone mora na ponta direita do trilho, fora das cartas: quatro cantos para fora ligam, para dentro desligam. Fica de ouro quando a escolha é Sempre
  e a tela cheia está desligada. O recado do relógio ("Tempo esgotado", o turno pausado) usa a mesma ponta abaixo do PC: até 600 px o ícone cede o lugar;
  daí em diante, o recado chega para o lado. No replay, a ponta é do "Revendo a partida", e o ícone não aparece.
- No menu da partida e em Opções: a chave "Tela cheia agora" e a escolha "Tela cheia ao começar uma partida" (Perguntar, Sempre, Nunca).
- A escolha fica no navegador (`coringa:tela-cheia`), fora da conta: o PC e o celular podem querer coisas diferentes.

## 7. O que o jogo não controla

O recado do próprio navegador ("aperte Esc para sair"), que aparece no alto por alguns segundos e pode encostar na faixa do título da roleta no PC (esperar
por ele atrasaria toda partida, e a página nem sabe quando ele some); o primeiro Esc, que sai da tela cheia antes de
cancelar uma jogada; recarregar a página, que a desliga; e a tela cheia do F11, que só o F11 desfaz (o ícone não a conta como ligada).
