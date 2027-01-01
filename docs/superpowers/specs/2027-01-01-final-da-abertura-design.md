# O final da abertura: as cartas viram a logo

Data: 2027-01-01. Escolhida pelo autor em vídeo, entre três direções.

## 1. O pedido

"A intro do jogo está boa, mas após fundir, não está legal mostrar uma cartinha simples na tela." Ele pediu crítica, polimento e três direções, e
escolheu a 1, com "refinamento visual, crítica, polimento e acabamento para finalizar".

O que havia de errado no final antigo: a carta tinha um quinto da altura da tela; o Coringa dela, de coroa dourada, não era o da logo; e ela sumia por
cima do botão Jogar online, com a logo aparecendo por baixo, sem ligação.

## 2. Objetivos

1. O que as cartas viram é a logo, e a abertura termina com ela no lugar exato do menu, sem corte.
2. Até a fusão (1,3 s), nada muda.
3. Não perder fluidez nem entrar no JavaScript inicial.

**Não objetivos:** arte nova; mexer na logo ou no Início parado; pista de som nova.

**Antiobjetivos:** aura, anel e faíscas (o autor os tirou em 2026-11-25 e seguem fora); segurar quem quer jogar (um toque pula).

## 3. Abordagens

| Abordagem | Troca | Decisão |
|---|---|---|
| **As cartas viram a logo** | Termina no menu sem corte; não mostra arte nova | **Escolhida** |
| A mão dos Coringas: os cinco em leque, e cada um vira o emblema da raça no pano | Mostra a arte; é a mais longa | Descartada |
| A carta é a mesa: o maço vira o menu em miniatura, que cresce | A mais curta; impressiona menos e anima recortes da tela inteira | Descartada |

## 4. A cena (`model/intro.ts`)

| Tempo | O quê |
|---|---|
| 0 a 1,45 s | Como antes: as quatro cartas sobem, juntam-se e o maço vira |
| 1,45 a 1,9 s | A moeda nasce de perfil, no meio da tela e da altura do maço; no verso, os quatro naipes; na frente, o Coringa cunhado |
| 1,9 a 2,52 s | Ela pousa, o Coringa salta, as cartas da logo abrem de trás e o letreiro bate em dois golpes. O escuro vira penumbra |
| 2,74 a 3,22 s | A logo vai ao lugar dela no menu, e o escuro some |
| 3,22 a 3,42 s | A logo do menu aparece por baixo, no mesmo lugar, e a da abertura se desfaz; a lista sobe |

- **O letreiro.** O autor tirou o título da abertura em 2026-11-25. Este é o da logo, que ele aprovou em 2026-12-28, e foi avisado disso antes de escolher.
- **A mesma logo.** As peças vêm do `menu/Emblem.tsx`. Cada uma tem o próprio `<svg>`, e só o `transform` e a `opacity` deles se mexem. No modelo mostrado a
  logo era um SVG só, com sombra desfocada, redesenhado a cada quadro: 44 a 46 quadros por segundo a 1366 × 768, no Chromium sem placa de vídeo. Assim
  são 60, como antes da mudança.
- **O pouso** espera a viagem acabar de verdade (`getAnimations`), não o relógio da página, que anda até uns 100 ms à frente do CSS: a logo do menu chega
  inteira por baixo antes de a da abertura se desfazer.
- **O caminho** é medido na tela ao abrir, quando a janela muda e no instante da partida: a conta pode mudar a altura do Início no meio.
- **O Início por baixo** (`data-chegada`): `espera` (nada entra), `sobe` (a lista entra), `pousou` (a logo dele aparece) e `pronto` (pulou, movimento
  reduzido ou a abertura não chegou: tudo já no lugar).
- **Movimento reduzido:** a logo parada, no lugar dela, e um esmaecer. Os tempos são os de antes, sem som.
- **Som:** só pistas que o jogo já tinha. Um `pouso` em cada uma das quatro cartas do começo, quando ela encosta (pedido do autor), como as que o
  Equipar distribui; `abertura-titulo` no pouso da moeda; `carta`, `guizos`, `pouso` e `peleja-pano` no resto. Onde o navegador segura o áudio até o
  primeiro gesto, a abertura roda muda: o controlador descarta a pista, nunca a guarda.
- **Sai do jogo** a imagem do Coringa do deck Humano (`coringa-humano.webp`, 40 KB). O original fica em `art/humano/`.
