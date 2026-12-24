# Cinco melhorias: tutorial, golpe, placar, Reflect e fim de partida

Data: 2026-12-23. Plano aprovado pelo autor, com as cinco decisões na letra a. Entra em 6 PRs empilhados sobre a mesa maior
(`2026-12-23-mesa-maior-design.md`); cada PR acrescenta aqui a sua seção. Nada de regra, motor, protocolo ou servidor muda.

## 1. O tutorial jogado

**O problema.** Eram 15 dicas e 686 palavras; a primeira tinha 92. No celular de 390 px ela tapava o campo do jogador na hora de escolher a
fileira, e o contorno marcava o painel inteiro, não a carta.

**O desenho**

- **Uma frase por jogada**, de até 15 palavras, com os números da mesa: "Jogue o J: seu Ataque dobra, de 24 para 48.". Os textos moram em
  `model/tutorial-copy.ts`.
- **A carta e o botão da jogada acendem** (`data-acesa`): um anel parado de ouro com halo, igual com movimento reduzido. Na segunda parte de uma
  jogada (a opção da barra, o alvo do Roubo) acende o que falta tocar.
- **É só um convite.** Toda jogada legal continua valendo. A frase é refeita a cada `state` e a cada passo do rascunho do Equipar, nunca de um
  roteiro: quem ignora a sugestão recebe a próxima que faz sentido.
- **A jogada sugerida é sempre uma da lista legal**, e os números são do motor (`attackPower`, `defensePower`, `previewAttack`, `stealPreview`).
- **"Entendi" só nas que não pedem jogada** (a carta que foi ao cemitério, a quadra, o Selvagem, o Reflect dele, o limite da iniciativa, as
  especiais guardadas). Elas esperam numa fila atrás das que pedem jogada, com o texto de quando aconteceram. "Pular" fica em todas.
- **Cada uma aparece uma vez.** Só a do Equipar guia os dois do começo.
- **O J não é sugerido no Equipar do começo:** fica para o turno de ataque, onde o total dobra à vista.
- **O lugar (decisão 1a):** logo acima da mão, em todas as larguras, com a altura reservada enquanto o tutorial dura, para a mão não andar.
  Substitui a faixa por cima do placar no PC (decisoes.md 2026-11-27 (1)) e o alto dos campos no celular. A frase que só conta algo, mais alta
  por causa do "Entendi", cresce para cima, sobre a borda do campo. Como o painel tira altura dos campos, a fileira de que a frase fala é
  rolada para a vista: as suas a cada Equipar, a de Ataque com o J e a de Defesa com a Q.
- **A janela sem resposta passa sozinha,** como no treino: com a mão vazia não há o que ensinar ali.
- **Durante as batidas** a frase nova espera: chega com a mesa quieta, junto com a carta acesa.

**Conferência.** O E2E joga só o que acende, do Equipar ao J, no PC e a 360 × 640, onde a frase, a mão, os destinos e as duas fileiras ficam
inteiros à vista.
