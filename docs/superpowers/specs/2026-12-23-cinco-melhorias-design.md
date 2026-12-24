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

### 1.1 A partida do tutorial

**O problema.** A semente anterior (`tutorial-381`) enchia a mão de especiais cedo e dava 5 e 2 no Ataque contra uma Defesa de 38: o primeiro
golpe tirava 0, com ou sem o J, e o Bot respondia tirando vida.

**O critério novo** (`sim/src/tutorial-seed.ts`), uma coisa por vez:

- A iniciativa é do jogador.
- O 1º Equipar vem só com numéricas, as quatro.
- No 2º chegam um J e um A, e mais nenhuma especial.
- O Bot recebe no máximo uma especial no 1º Equipar. Com duas, ele compra menos no 2º (regra 15), sai da roda da compra antes, e as cartas do
  jogador mudariam com o que ele jogou. Com uma, são sempre as mesmas.

`tutorial-10` é a primeira que cumpre tudo. Quem segue o que acende joga o J (20 para 40), rouba o 10 dele com o A (10 de vida e a Defesa de 20
para 10) e ataca com 60 contra 10: 50 de vida. O Bot responde com 12 contra 22 e não tira nada. O teste da web joga essa sequência contra o
Fácil, frase por frase, e confere que o golpe tira o que a frase prometeu.

## 2. Golpe com peso

**O problema.** O golpe era um corte no campo e um número pequeno no retrato, no canto: nada saía da fileira de quem atacou, e o dano aparecia
longe de onde se olhava.

**O desenho**

- **A carta que o golpe gasta cruza a mesa.** A primeira da fileira de Ataque recua, voa até o campo de quem apanha, bate, fica parada um
  instante e volta para a fila. Depois sai como sempre. As outras investem como antes.
- **Tudo conta do contato** (0,29 s): o corte, a piscada, a vinheta, o brilho, os respingos, o tremor, a Defesa que apara, o som e a vida que
  desce. Os instantes moram em `model/blow-motion.ts` (`STRIKE_MS`, `BLOW_MS`) e em `model/strike.ts`.
- **O número do dano sai grande no campo de quem apanhou (decisão 3a)**, ao lado de onde a carta bate, no lugar do pequeno do retrato. Um número
  largo encolhe para caber entre a carta e os totais, e ele ocupa 70% do lugar que tem: cheio, era grande demais (ajuste do autor no teste local). O pequeno continua onde não há carta cruzando: Roubo, Reflect, Ataque Absoluto, reconexão.
- **O golpe mira a parte à vista do campo.** No celular os campos rolam por dentro. Se quase nada do campo atingido aparece (o seu, a 360 × 640,
  na vez dele), a carta bate no retrato de quem apanha, com o número embaixo dele. A mesa não rola sozinha no meio do golpe.
- **Defendido:** a carta bate no escudo-fantasma. **Um K segura:** ela vai até ele, e ele quebra no contato; a travessia é a da batida do K, que
  vem antes da do golpe. **Defesa vazia:** a carta não é gasta e volta para o lugar.
- **O golpe final** é o golpe comum com o congelamento: a carta para no campo, com o número parado, e tudo solta junto. Contato em 0,29 s,
  soltura em 0,51 s, dentro do 1,4 s de sempre. A cena passa a cuidar só da investida das outras cartas (`FinalBlow.tsx`).
- **Nada fica mais lento.** Tudo cabe na batida de 1,1 s do golpe (0,7 s na do K). Protocolo, servidor e bots não mudam.
- **A carta que voa é uma cópia** na camada dos efeitos (`StrikeFlight.tsx`). A de onde ela saiu fica escondida até ela voltar, e reaparece no
  pulo e no passo seguinte.
- **As luzes são as mesmas**, e a trava de flash continua decidindo. A que ainda não acendeu quando o golpe é pulado não acende mais.
- **Movimento reduzido:** nada voa. O número aparece e some, parado, no campo.

O Roubo usa a mesma tabela de instantes, com o contato em zero: fica como estava.

## 3. Placar no tempo certo

**O problema.** O `state` que traz o golpe já traz o depois: a rodada seguinte no topo e os totais sem as cartas gastas. Num golpe de 90 contra
36, o placar mostrava 82 e 32 no meio, e a conta não fechava com o −54.

**O desenho** (`model/scoreboard.ts`)

- **Ataque e Defesa param na conta do golpe** até ele acabar: o Ataque de quem bate e a Defesa de quem apanha mostram os números do evento, que
  incluem o J recém-jogado. Eles descem depois, enquanto as cartas gastas saem.
- **A placa do meio espera o golpe.** A rodada, a fase e o dano da rodada são os dele. O dano dele entra na conta quando ele acaba, e a rodada
  nova entra junto com a faixa "Rodada N". No golpe final, "Fim" também espera.
- **O relógio não espera**, porque o prazo é de verdade. **O leitor de tela** lê sempre o estado de agora.
- **No pulo e na reconexão** vale o estado na hora. Com movimento reduzido, a conta também fica até o golpe acabar, e o número novo entra de uma
  vez.
- O Roubo segue contando na batida dele.

## 4. Reflect com a sua arte

**O problema.** O K, o J e a Q do espelho eram retângulos brancos com a letra, também com um deck de arte na mesa.

**O desenho**

- **As cartas da cena são as jogadas de verdade**, com a arte da raça de quem jogou e o Selvagem quando ele entrou no lugar do J ou da Q. O
  tamanho, o voo e os tempos não mudam.
- **O Ataque Absoluto e a Defesa Absoluta entram juntos (decisão 4a):** os quatro J em volta do Coringa e as quatro Q que fecham o escudo. Nas
  três cenas, isto substitui o "seguem em cordel" da spec dos decks e raças (§3). O painel de reserva, que só aparece enquanto o desenho da cena
  não chega, continua em cordel.
- **O Bufão** ainda não tem arte das especiais: com ele, e com a imagem que ainda não chegou, aparece a carta simples da mesa.
- **De onde elas saem** (`model/scene-cast.ts`): as do Reflect jogado vêm no evento; as do Reflect que devolve e as dos Absolutos, da mesa do
  passo. Sem elas (a reconexão), fica a letra.

## 5. Fim de partida com história

**O problema.** O painel dizia quem venceu e por quê, e nada do que aconteceu na partida.

**O motivo** (pedido do autor, 2026-12-24): a frase "Bot venceu. Sua vida chegou a 0" saiu do painel, que já traz o carimbo, e fica só para o leitor de
tela. A desistência e o W.O. continuam à vista, porque nada mais na tela os conta.

**O desenho.** Entre o carimbo e a duração entra um bloco:

- **A virada**, com a rodada: "Você perdia por 47. O seu Ataque Absoluto de 85 passou à frente." É o último lance (golpe, Roubo, Reflect ou
  cura) depois do qual o vencedor não perdeu mais a frente na vida. O dano e a cura do Roubo são um lance só. Quem perdeu lê do lado dele.
  - O vencedor nunca esteve atrás: "Sem virada: você liderou desde a rodada 3."
  - O Juízo Final com menos vida: "Você perdia por 40. O Juízo Final decidiu."
  - Desistência e W.O.: sem virada.
- **O maior golpe:** o valor, de quem e em que rodada.
- **O dano total**, o seu e o dele, como o motor o registra, com o que passou da vida que restava.

**Como.** Tudo sai do replay, re-executado no motor (`model/match-story.ts`, por `import()`): o treino e o servidor já o entregam no fim, também
para quem não entrou na conta. A conta começa quando ele chega, enquanto o golpe final toca, em fatias que não seguram um quadro. Sem replay, ou se
a conta terminar com outro vencedor (o replay de outra versão das regras), o painel é o de antes.

**No celular (decisão 5a),** o medalhão desce de 140 para 96 px. A 390 × 844 o painel cabe sem rolar, e a 360 × 640 a Revanche fica à vista.
No fim do tutorial, a dica fica com o lugar da história: com as duas, a Revanche sairia da tela.
