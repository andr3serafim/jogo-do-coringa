# O chat vira Fala

**Estado:** direção escolhida pelo autor em 2026-12-24 ("Fala, com texto livre"), entre três: Fala, Bilhete e Placa. As três estão em
`2026-12-24-chat-fala-direcoes/`. **[V]** é o que ele viu e aprovou nas imagens; **[P]** é escolha deste documento, que ele pode trocar.

**Ajustes do autor depois de jogar (2026-12-24):** o botão mora junto do da consulta; o campo de escrever quebra a linha; clicar fora fecha a
conversa; a mesa não ganha barra de rolagem; o fim da partida online tem "Voltar ao início". As imagens das direções mostram a versão de antes.

## 1. Para quê

O chat entre pessoas nasceu como protótipo: uma bola creme no canto que abria um diálogo por cima da mesa. O autor não gostou e pediu três coisas:
um chat com a cara do jogo, também nas partidas da busca, e que a mensagem nova seja percebida na hora.

O protótipo falhava por três motivos: escurecia a mesa e travava as jogadas com o relógio correndo; avisava só com um número, longe de onde se
olha; e, no celular, tomava uma coluna ao lado da mão.

**Fora daqui:** histórico entre partidas, frases prontas, reações, denúncia, chat com espectadores.

## 2. O que o jogador vê

### 2.1 A mensagem que chega

- **[V]** Um balão pula do retrato de quem falou, com a frase inteira, no desenho da nuvem de pensamento e da dica: papel, contorno de tinta e
  sombra dura. O retrato dá um salto e ganha um anel de ouro.
- **[V]** Fica cerca de 5 s; **[P]** até 8 s quando a frase é longa (`readingMs`, com piso de 5 s). Cobre o Histórico e o Menu enquanto isso.
- **[V]** Depois, o botão do chat segue dourado, com o número de mensagens não lidas.
- **[P]** Tocar no balão abre o chat. Se há um diálogo aberto (o cemitério, o menu, o fim da partida), o balão aparece por cima dele, e o
  toque fecha o diálogo.
- **[P]** Outra mensagem durante o balão troca o texto e o faz pular de novo. A que chega na abertura com os decks espera a mesa.
- Toca o som `chat`, e o celular vibra onde o navegador deixa. Com o chat aberto, a mensagem entra na conversa com o mesmo som, sem o balão.
- **[P]** Com o chat aberto mas fora da vista (atrás de um diálogo ou de uma cena, ou rolado para fora da tela no celular), o balão aparece do
  mesmo jeito, e o toque traz a conversa de volta.
- Com movimento reduzido, o balão só esmaece, e o retrato fica parado.

### 2.2 O chat aberto

- **[V]** O botão é um carimbo igual ao da consulta de ataques, embaixo dele no canto da mão (PC). **[P]** No celular, ao lado dele, no trilho de
  madeira, que não tem altura para dois. No campo do oponente, onde nasceu, ele apertava a linha "montando 3 cartas…" em duas, e os campos
  passavam a rolar no PC de 1536 × 730. A bola creme e a coluna reservada do celular saem.
- **[V]** Não é janela: são balões sobre o pano do oponente, os dele em papel à direita e os seus em rosa à esquerda, com o campo de escrever
  embaixo. A mesa não escurece, e dá para jogar com ele aberto.
- **[V]** No PC ele ocupa o vão entre as fileiras e os totais. No celular, fica por cima dos especiais do oponente, e as fileiras e os totais
  seguem à vista. **[P]** Quando o oponente tem poucos especiais, a faixa deles é baixa demais para ler e escrever, e cresce enquanto o chat está
  aberto.
- **[P]** No PC estreito (perto de 1024 px), ele avança por cima das últimas vagas das fileiras do oponente, nunca dos totais.
- **[P]** O chat e o Histórico, um de cada vez.
- **[V]** Clicar fora da conversa a fecha. **[P]** O mesmo clique já vale para o que estava embaixo: escolher uma carta fecha o chat e escolhe a
  carta. Rolar os campos com o dedo não fecha.
- **[V]** A frase que passa da largura do campo quebra a linha, e ele cresce com ela. **[P]** No celular, até quatro linhas; depois, rola.
- Esc e o próprio botão também fecham. Enter manda, e a mensagem é sempre uma linha só. O rascunho fica guardado enquanto a sala está aberta.
- **[P]** Ao abrir, o foco vai para o campo só onde há mouse. No toque, não: o teclado do celular cobriria a mão de quem só quer ler.
- A mesa nunca tira o foco de quem digita (já era assim: `isTextEntry`).

### 2.3 No lobby

- **[P]** O mesmo botão mora na linha do outro jogador, e a conversa abre embaixo dela. O balão sai da linha dele. O chat fecha quando a partida larga
  e quando o outro sai: quem entra no lugar não vê a conversa anterior.

### 2.4 Na busca

- **[V]** Texto livre, com três proteções: filtro de palavrão, links barrados e um botão que silencia o oponente.
- **[P]** Telefones e e-mails também são barrados.
- **[P]** A mensagem barrada não sai: quem escreveu lê o porquê em cima do campo, e o texto fica para corrigir. O oponente não fica sabendo.
- **[P]** Silenciar vale para a sala inteira, revanches incluídas, e sobrevive à recarga. O oponente não é avisado. Dá para voltar atrás,
  e o que ele escreveu no silêncio não aparece depois.
- O filtro falha às vezes: é a primeira barreira, não moderação. Denúncia e bloqueio de verdade ficam para depois.
- Nas salas por link, entre amigos, não há filtro nem silenciar.

### 2.5 O fim da partida

- **[V]** O painel de fim ganha "Voltar ao início", na busca e na sala por link. Com os quatro botões, eles ficam em duas linhas de dois.

## 3. Caminhos considerados

| | Prós | Contras |
|---|---|---|
| **Fala (escolhida)** | A mensagem aparece em quem falou, e não há janela | O balão some; cobre dois botões por uns segundos |
| Bilhete | Fica até o toque, difícil de perder | Deixa papel no meio do jogo |
| Placa | A conversa mora junto das jogadas | A gaveta cobre parte dos botões |

Na busca, a alternativa era só frases prontas: quase sem risco, mas não é conversa.

## 4. Como funciona

- **Servidor.** O `room` da busca passa a anunciar `chat: true`. No `core`, `chat-filter.ts` decide o que passa entre desconhecidos, com a lista
  do filtro de apelidos. A recusa é um `ack` com o código novo `CHAT_BLOCKED` e a mensagem para a tela. O texto segue sem ir a log nem a storage.
- **Protocolo.** `LIMITS.chatLength` cai de 300 para 120 **[P]**: a frase cabe inteira no balão do celular. `PROTOCOL_VERSION` não muda: a forma das
  mensagens é a mesma, e um cliente antigo mostra o texto da recusa como já fazia.
- **Web.** `useRoomChat` (na sala) guarda aberto, lidas, rascunho, silenciado e a mensagem a anunciar. A mesa e o lobby leem pelo `ChatContext`; sem
  sala (treino, replay), nada aparece. `ChatButton`, `ChatTalk` e `ChatBalloon` moram em `ui/chat/`.
- **O balão** usa `popover="manual"`: fica acima das cenas e dos diálogos. Dentro de um diálogo modal ele é filho do diálogo, para não ficar inerte.
- **As lidas** contam pelo `serial` da mensagem, e o `chatReceived` da sessão sai.
- **O silenciado** mora no assento guardado (`SeatSession.muted`).
- A `/privacidade` diz o que acontece com o que se escreve.

## 5. Testes

- **Servidor:** o que passa e o que não passa no filtro; na busca a recusa não chega ao outro; na sala por link nada é filtrado; nada vai a log nem ao registro.
- **Web:** balão, tempo, som, não lidas, abrir pelo balão e pelo botão, foco, Esc, rascunho, silenciar e voltar atrás, abertura, lobby, diálogo aberto.
- **Navegador, com dois jogadores:** a sala por link e a busca, no PC e no celular; o botão não cobre nada nem é coberto; axe sem violação.
