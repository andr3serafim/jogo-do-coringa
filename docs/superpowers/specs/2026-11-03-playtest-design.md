# Os pontos do playtest: desenho

> **Spec, com as respostas do autor** (`decisoes.md` 2026-11-03 (4)). Escrita como rascunho em 2026-11-03, com o autor fora
> (2026-11-03 (3)); ele respondeu às 8 perguntas no mesmo dia: aprovou a ordem, a variante A em todos os pontos e as recomendações das
> perguntas 5 a 7, mudou o ponto 4 (só a aura, sem texto) e escreveu a regra do 16 (§7.2). As escolhas da §10 são minhas, à vista
> dele. Cada bloco vira um plano, que ele aprova antes da execução.

- **Origem:** os pontos 1, 2, 5, 6, 9, 10, 11, 13 e 14 (`decisoes.md` 2026-11-02 (9)), o 15 (2026-11-02 (10)) e o 16 (2026-11-03 (1)).
  Os diretos (3, 4, 7, 8, 12 e 18) já estão na `main`; o 17 foi fechado (era a Armadilha, 2026-11-03 (2)).
- **Protótipo:** `docs/superpowers/specs/2026-11-03-playtest-prototipo.html`. Abre direto no navegador, com dois cliques no arquivo
  (conferido: as fontes vêm de `packages/web/node_modules` por caminho relativo, sem erro no console), ou num servidor estático com a raiz
  no repositório. Cada ponto tem o seu quadro, os botões para tocar e as variantes; vale a **A** em todos. Os nomes embaixo das zonas do
  ponto 10 são legenda do protótipo, não texto do jogo.
- **Números do ponto 16:** `docs/memoria/notas/medicao-ponto-16.md` (2.000 partidas greedy × greedy).

## 1. A intenção

O autor jogou a fatia 5 e disse três coisas por trás dos pontos:

- **"Fico perdido"** (pontos 1, 2, 6 e 9): a mesa não conta o que aconteceu. As especiais do oponente só se mexem, as marcas são etiquetas
  planas, a cura aparece sem causa, e a mão não diz o que joga agora. O jogador acaba lendo o histórico.
- **"Mais empolgante"** (10, 11, 13 e 15): o poder acumulado não se vê. Dois J e quatro J parecem iguais até o Ataque Absoluto; quem
  segura a iniciativa por dez rodadas parece igual a quem a pegou agora; a partida termina sem clímax quando o golpe é comum.
- **"Identidade"** (5 e 14): os botões e o centro da mesa ainda são de interface genérica, fora da Peleja.

E uma regra (16): a Ressurreição deve valer no instante em que a quadra se forma, e a fileira cheia não deve travá-la.

**O que seria fracasso mesmo funcionando:** a mesa virar um carnaval (tudo brilhando o tempo todo, nada se destaca); as jogadas ficarem
lentas (cada especial uma cena longa); a tela piscar; o celular de 360 px não caber; o ritmo de 50 quadros/s com a CPU 4× cair.

## 2. A ordem

São cinco blocos independentes. A ordem, a mais valiosa primeiro (aprovada pelo autor):

| Bloco | Pontos | Por quê nesta posição |
|---|---|---|
| A. A mesa que se explica | 1, 2, 6, 9 | É a queixa mais forte ("fico perdido") e muda como se joga, não só como se vê |
| B. O golpe final | 15 | Curto, isolado, e fecha a partida com o clímax que falta |
| C. O poder que cresce | 10, 11, 13 | Depende de A nas marcas (o 6) e mexe no motor (o 11) |
| D. Identidade | 5, 14 | Puro visual; o 14 mexe no arranjo da mesa, que pede fotos em todas as telas |
| E. A Ressurreição no instante da quadra | 16 | Regra: motor, bots, calibração e portão do Difícil. Corre em paralelo, numa sessão própria |

Cada bloco vira uma fatia com plano, teste primeiro, fotos e medição, como as fatias do sub-projeto 6.

## 3. Bloco A: a mesa que se explica

### 3.1 A jogada especial do oponente (ponto 1)

- **O que muda:** toda especial jogada pelo **oponente** (K na Guarda, J e Q nos Bônus, Armadilha, Roubo, Sacrifício, o Selvagem em
  qualquer papel, também na janela de reação) vira um momento: a carta sai da mão dele de costas, vira grande no centro da mesa com um véu
  escuro leve (35%), e uma placa diz o nome e a **consequência** em uma linha, com os números do motor ("Bot pôs 1 K na Guarda · com 2 K, a
  Defesa dele que cai o cura"; "Bot quebra 1 J seu · o seu Ataque cai para ×2"). Depois a carta voa ao destino ou acerta o alvo (o alvo
  racha e estoura, como na fatia 5). O Reflect, a Devastação e a Ressurreição já têm cena e ficam como estão.
- **Duração:** ~1,6 s por especial (0,3 s a virada, ~1 s a placa, 0,3 s o voo). As suas jogadas não ganham o momento: você sabe o que jogou.
  Online, o seu oponente vê as suas assim (os dois lados, como o autor pediu).
- **O ritmo, medido** (1.000 partidas greedy × greedy, 14.508 turnos do Bot): o Bot joga em média 1,12 especial por turno; 42% dos turnos têm
  uma, 25% têm duas, 5,8% têm três e 0,8% têm quatro. Na janela de reação ao seu turno, 6,8% dos seus turnos recebem uma. **Compressão:** a
  primeira especial do turno dele tem o momento inteiro; a segunda em diante, no mesmo turno, tem a placa por ~0,6 s (o momento fica em
  ~1,1 s). Com o pensar do bot (600 ms) entre elas, o turno de duas especiais leva ~3,9 s, e o de três ~5,6 s. Um toque pula, como nas cenas.
- **Variante:** A, no centro (escolhida; a B era na beira do campo dele).
- **Onde mexe:** `model/timeline.ts` ganha uma batida nova para essas jogadas (hoje são `move`), que não encolhe no teto de 1 s: ela é a
  informação que o jogador precisa para decidir a reação. O texto da placa sai de uma função de cópia nova (`model/copy.ts`), com os
  totais do motor. A carta grande é uma cópia, como as cartas que saem (`Leaving.tsx`).
- **Online:** a folga de cena do servidor (`sceneAllowanceMs`, `packages/protocol/src/scenes.ts`) passa a somar o momento, para o prazo
  da sua decisão não correr durante ele. O bot do treino espera do mesmo jeito. Isso muda o servidor (o deploy é do autor).
- **Movimento reduzido:** a carta aparece e some no centro, com a placa, sem voo nem véu.
- **Leitor de tela:** a placa fica escondida dele, como as faixas, que já são `aria-hidden`; o histórico, que tem a linha de cada especial,
  é o registro acessível (a frase de antes, "vai para a região viva", estava errada; `decisoes.md` 2026-11-03 (5), A4).

### 3.2 As cartas da mão que agora não jogam (ponto 2)

- **O que muda:** a carta sem jogada **agora** fica apagada (dessaturada e mais escura), desce 8 px, para de respirar e ganha um cadeado
  pequeno no canto. A que joga fica em pé, respirando, com um fio de ouro embaixo. O toque na apagada segue mostrando o motivo (o balão de
  hoje, do `noPlayReason` do motor).
- **Variante:** A, apagada com cadeado (escolhida; a B era o carimbo "AGORA NÃO").
- **Onde mexe:** `Hand.tsx` e `TableCard.tsx`. A informação já existe (as zonas da jogada e o `locked` da mesa); nenhuma regra na interface.
- **"Joga agora"** inclui as jogadas em combinação (o Reflect, a Devastação, o Sacrifício): quem decide é a lista legal do motor
  (`legalActions`), e uma carta só apaga se nenhuma jogada legal a usa. O J com 4 J nos Bônus, por exemplo, segue aceso se o Sacrifício
  contra um J do oponente for legal.
- **Cuidado:** durante as batidas a mão inteira está travada; as cartas não devem apagar e acender a cada batida. Elas seguem o estado da
  decisão (com a mesa parada), não o `locked` momentâneo.

### 3.3 As marcas de estado (ponto 6)

- **O que muda:** as etiquetas viram **placas com medalhão**: um desenho maior, o nome e uma linha do que a marca faz ("a sua Defesa que cai
  vira vida", "o próximo golpe volta para ele", "traz 1 numérica do cemitério", "imune até o golpe dele"). Cada uma com a sua cor e um gesto
  lento (a cada ~3 s): a cruz da cura bate e solta um "+", o espelho tem um brilho que passa, a carta-alma sobe do túmulo, e o número de
  Ressurreições vira um selo.
- **Celular:** a linha do que a marca faz some abaixo de 600 px de largura (fica o nome), para caber no campo.
- **Regra que muda:** hoje só a respiração da mão e o brilho da quadra se repetem sem fim (um teste confere). As três marcas entram na lista,
  com o mesmo cuidado (área pequena, nada que acenda a tela). Com movimento reduzido, nada se repete.
- **Onde mexe:** `PlayerField.tsx` (`Zones`), `icons.tsx`, `styles.css`.

### 3.4 A cura passiva que se explica (ponto 9)

- **O que muda:** no instante em que a numérica da Defesa cai com 2 K na Guarda, os **K acendem** (a causa), a carta solta uma **essência
  verde** que corre até o seu Coringa, e o "+N" nasce no retrato, enchendo a barra. Na primeira cura da partida, uma faixa explica a regra em
  uma linha, com a conta ("6 × (1 + 2 Q) = 18").
- **Onde mexe:** a batida do `Healed` com `reason: 'DEFENSE'` (o evento já diz a carta). A essência sai da cópia da carta que vai ao
  cemitério (`Leaving.tsx`), e o "+N" já existe no placar. A "primeira da partida" fica na sessão.
- **Tutorial:** a dica da cura passiva ganha uma linha.

### 3.5 O que a execução decidiu (bloco A, 2026-11-03)

O plano (`docs/superpowers/plans/2026-11-03-playtest-bloco-a.md`) foi aprovado como estava, com as escolhas A1 a A9 (`decisoes.md`
2026-11-03 (5)). O que a execução acrescentou ou mudou:

- **Online, quem joga espera o momento do outro** (A9a): a sua especial segura 1,6 s (1,1 s a partir da segunda do turno), sem a carta
  grande, e o servidor dá a folga aos dois; o servidor dá sempre a folga inteira (A1). No treino, o Bot espera os momentos dele.
- **A consequência da placa usa o total do motor** (A5), e com o Selvagem como alvo a placa só tem o título.
- **As placas de estado:** a Ressurreição mostra o número num selo, e o leitor de tela segue ouvindo "N Ressurreições disponíveis"; o
  Reflect ficou na zona dele, com a linha do que faz e o brilho no espelho (A6). As animações sem fim da folha ficaram seis (a cura tem dois
  gestos: a cruz e o "+").
- **A cura passiva:** os K acendem pelo efeito de carta de sempre (`CardFx` `cause`); a faixa da primeira cura é de qualquer lado e só ao
  vivo (A7; o replay não a toca).
- **Achado no caminho:** o fim do momento e o fim da batida venciam no mesmo instante, e a camada podia voltar e ficar montada; consertado
  com teste (o E2E achou).
- **Da revisão final:** depois de um Ás do respondente na janela, o PASS dele (o automático, online) fica guardado até o fim do momento do
  Ás e do impacto (480 ms: o racha, o tremor e a ida ao cemitério), e o Bot na janela espera o mesmo no treino; online, a sua jogada
  depois do seu Ás, Sacrifício ou Roubo também espera o impacto (2,08 s em vez de 1,6 s). Sem isso, a jogada seguinte cortava o alvo
  quebrando. O piso de 2 s da janela segue para todo o resto.
- **As placas no caso de borda** (`decisoes.md` 2026-11-04 (1)): a linha de sempre fica; quando a mesa está num caso em que o motor dá
  outro golpe, ela troca. A Defesa Absoluta diz que o Ataque Absoluto do outro fura a imunidade; o Ataque Absoluto armado, que o Reflect
  do alvo segura o golpe; o Reflect, que segura sem devolver contra quem ataca sob Defesa Absoluta; e a placa do momento do K, que o seu
  Ataque Absoluto quebra todos os K (fora disso, "o K absorve um golpe inteiro"). No PC, a linha da zona do Reflect fica embaixo do título.
- **Medição e fotos:** `docs/memoria/notas/medicao-bloco-a.md` (≥ 50 quadros/s com a CPU 4× nas duas telas).

## 4. Bloco B: o golpe final (ponto 15)

- **Quando:** o ataque comum (o `DamageDealt` que não está dentro de outra cena) leva a vida do outro a zero, e a partida acaba no mesmo
  passo (`GameOver` por vida). O Ataque Absoluto, o Reflect e a Exódia já têm cena e ficam como estão.
- **A cena (~2,2 s):** as tarjas de cinema descem **abaixo do placar** (o placar fica à vista, como em todas as cenas); a sua fileira de
  Ataque acende carta a carta; o corte atravessa a mesa até o retrato do outro; no impacto, a tela inverte uma vez (≥ 300 ms, a regra de
  fotossensibilidade) e treme; a barra dele zera e o retrato racha; o carimbo **GOLPE FINAL!** cai. Depois, o painel do fim de hoje.
- **Quem perde:** a mesma cena espelhada (o corte vem do campo dele), e o carimbo diz **DERROTA**.
- **Variante:** A, corte com congelamento (escolhida; a B era câmera lenta, sem inverter).
- **Onde mexe:** uma cena nova no módulo das cenas (`ui/scenes/`), a classificação em `timeline.ts`, os instantes em `scene-moments.ts` e
  os sons. Sem folga no relógio (`decisoes.md` 2026-11-07 (3), B1): depois do `GameOver` ninguém decide, e a revanche espera o painel do fim;
  o `SCENE_MS` e o servidor não mudam. O toque pula, como nas outras.

### 4.1 O que a execução decidiu (bloco B, 2026-11-07)

O plano é `docs/superpowers/plans/2026-11-07-playtest-bloco-b.md`, aprovado como estava (`decisoes.md` 2026-11-07 (3)); a execução e as
escolhas estão no `diario.md` 2026-11-07 (2), e a medição em `docs/memoria/notas/medicao-bloco-b.md`.

- **A batida:** o `DamageDealt` do vencedor, a batida não quieta mais perto antes do `GameOver` pela vida, vira a cena `FINAL_BLOW`, só ao
  vivo (na reconexão é o golpe e a faixa de sempre). O golpe absorvido pelo Ataque Absoluto e o dano devolvido pelo Reflect ficam com as
  cenas deles.
- **2,4 s, e não ~2,2 s (B3):** o carimbo comum fica 1,5 s na tela e entra 260 ms depois do impacto. A inversão dura 600 ms, como em todas
  as cenas (B4).
- **Na mesa, sem cortina:** só as tarjas, abaixo do placar (as mesmas das outras cenas, agora em `CinemaBars`).
- **O retrato racha em toda derrota pela vida (B2):** no golpe final, no impacto; no Ataque Absoluto e no Reflect que matam, na faixa do fim,
  logo depois da cena deles. A W.O. e o abandono não racham.
- **A vida do derrotado para em 0 no placar:** o golpe que passa da vida que restava deixa o motor com vida negativa (o Bot terminou com -118
  numa das partidas de teste); o protótipo aprovado mostra 0, e o placar também.
- **O carimbo da derrota** é de tinta, com letra de papel e sombra vermelha; o da vitória, vermelho com letra de papel.
- **Não conferido de verdade:** o som (só os instantes), o movimento reduzido no navegador e o online (o deploy é do autor).

### 4.2 Refeito: o golpe comum com congelamento (2026-12-08)

A cena de 4.1 parecia golpe especial (tarjas, corte de ouro, inversão, carimbo). O autor escolheu, entre 3 direções num canvas do Claude Design,
a **A, congelamento no impacto**, sem o texto: substitui a variante A de cima e as decisões B3 e B4 dela.

- **É o golpe comum:** a fileira de Ataque de quem bate investe (o mesmo CSS da `.fileira-golpe`), e no impacto vêm a Defesa que apara, o
  tremor forte, os respingos de tinta, a vida que zera e o retrato que racha (B2 segue).
- **O que marca o fim:** no pico da investida (`contactAt`, 100 ms) a cena congela as cartas e o número do golpe aparece grande e parado sob o
  retrato atingido; ~220 ms depois (`hitAt`, 320 ms) tudo solta. A cena dura 1,4 s (`endAt`), até o número sumir.
- **Saem:** as tarjas, o halo carta a carta, o corte, a inversão (`NO_INVERT`), as faíscas, o carimbo GOLPE FINAL!/DERROTA (dos dois lados,
  para vitória e derrota ficarem iguais; o painel do fim já diz o resultado) e os campos que afundam.
- **O som:** o estalo seco do contato e o baque do golpe forte, um pouco mais fundo, quando solta.
- **Fica como estava:** só ao vivo, na mesa sem cortina, sem folga no relógio (B1), e o toque pula.

## 5. Bloco C: o poder que cresce

### 5.1 Os bônus em escala (ponto 10)

A mesma escada nas três zonas, cada uma com a sua cor:

| Cartas | J (Bônus de ataque) | Q (Bônus de defesa) | K (Guarda) |
|---|---|---|---|
| 1 | nada | nada | nada |
| 2 | aceso (contorno de ouro) | aceso (brilho de papel) | cura passiva (pulso verde) |
| 3 | faíscas (raios pequenos entre os J) | ~~muralha (o escudo se ergue atrás)~~ o aceso, como com 2 (2026-12-03) | **ameaça de Exódia** (só a brasa vermelha nas cartas) |
| 4 | Ataque Absoluto (a aura do Ataque Absoluto em volta) | Defesa Absoluta (o escudo de ouro) | Exódia (a partida acaba) |

- **Cuidado:** os raios são pequenos e no máximo 3 por segundo; a aura usa as formas de `ui/scenes/aura.ts` (as mesmas da cena). Tudo
  some com o movimento reduzido, menos as cores.
- **Os 3 K, sem texto** (o autor, 2026-11-03 (4)): nenhum aviso escrito; só a aura (a brasa) nas cartas, nos dois campos, porque a
  Guarda é pública. A coroa tracejada do rascunho também saiu. Os nomes da tabela são para o plano, não aparecem na mesa.
- **Onde mexe:** `PlayerField.tsx` (as zonas), `styles.css`, uma camada de efeitos para os raios (a `FxLayer` da fatia 5).

### 5.2 A aura da iniciativa (ponto 11)

- **O que muda:** o Coringa de quem segura a iniciativa por várias rodadas de Ataque seguidas ganha uma aura em volta do retrato no placar:
  **3** rodadas, a brasa (um contorno baixo que tremula); **5**, a chama (labaredas e brasas subindo); **10**, a super aura (núcleo
  branco-quente, chama alta e raios pequenos). Um selo "×N" ao lado do retrato. Quando a iniciativa troca de mão, a aura apaga de uma vez.
- **"Seguidas":** as rodadas de Ataque que terminaram (`InitiativeDecided`) com a iniciativa no mesmo jogador, contando a de agora.
- **Onde mexe:** o motor passa a contar a sequência (o `streak` da decisão da iniciativa: no estado, na `view` e no evento
  `InitiativeDecided`; `decisoes.md` 2026-11-08 (2), C1). Derivar na interface a partir dos eventos perderia a conta numa recarga. Não muda
  nenhuma partida (as regras são as mesmas), mas muda a forma do estado: sobe o `STATE_SCHEMA` do servidor (as salas abertas fecham no
  deploy). O `PROTOCOL_VERSION` não sobe: a `view` só ganha um campo, que um cliente antigo ignora (C1). O digest das partidas de
  referência (`RULES_DIGESTS`) conta os eventos por tipo, não a forma deles, então o campo novo no `InitiativeDecided` não o muda e não
  pede `RULES_VERSION`; o plano confere isso rodando os testes do motor, e confere o digest do texto do `pnpm play` (`sim/test/online.test.ts`)
  se o histórico passar a falar da sequência.
- **Desenho:** a aura usa as formas de `ui/anim/aura.ts` (saíram do chunk das cenas para a mesa usar), com camadas menores. O retrato do placar fica no topo, e a aura passa por cima
  da barra de vida sem cobri-la (ela é mais estreita que o retrato no celular; confiro nas fotos do plano).

### 5.3 A espada e o escudo de quem lidera (ponto 13)

- **O que muda:** quem tem o **Ataque maior** (o total do motor, comparando os dois Ataques) ganha a espada com fundo de ouro, a moldura e
  o brilho que passa, como a carta da quadra; o mesmo com a **Defesa maior** e o escudo. No empate, ninguém. Quando a liderança troca, o
  ouro passa de um campo ao outro com um sopro.
- **Onde mexe:** `Row.tsx` (a figura antes do total), com os totais que a fileira já mostra (os que esperam o pouso, da fatia 5).

### 5.4 O que a execução decidiu (bloco C, 2026-11-08)

O plano é `docs/superpowers/plans/2026-11-08-playtest-bloco-c.md`, aprovado como estava (`decisoes.md` 2026-11-08 (2)); a execução e as
escolhas estão no `diario.md` 2026-11-08 (1), e a medição em `docs/memoria/notas/medicao-bloco-c.md`.

- **A sequência:** `changed ? 1 : anterior + 1`; o empate mantém a iniciativa e soma. O motor inteiro passou sem atualizar as partidas de
  referência, e o texto do `pnpm play` não mudou: `RULES_VERSION` fica. `STATE_SCHEMA` 6.
- **Um relógio e um agendador só para a mesa** (`ui/anim/table-clock.ts`): as auras que fervem trocam de forma por atributo, fora do React,
  a cada 70 ms, num intervalo só; os raios saem um por vez, a cada 340 ms, somando a mesa inteira. Os dois param nas batidas e nas cenas.
- **A aura da iniciativa** fica atrás do retrato, e o nome e a barra por cima dela; o selo "×N" no canto de baixo, por fora, a partir de 2 (era o de cima até 2026-12-22).
- **Os níveis das zonas** saem da config e das marcas do motor; uma carta só nunca acende. Como o total e o ouro, o nível acompanha a mesa
  que toca: a carta que ainda voa até a zona só conta no pouso (a vaga dela não acende), e o escudo de ouro dos Q chega e sai com a insígnia
  do retrato. As cartas e o título de cada zona ficam por cima de toda camada de poder (a aura dos 4 J sobe até a Guarda de cima e, no
  celular, até os títulos).
- **A liderança** segue o total que a fileira mostra (o contado), e o ouro chega com um sopro quando ela troca, não no primeiro desenho. O
  medalhão tem o mesmo anel no PC e no celular (4 px), para caber na linha do total.
- **A muralha dos 3 Q saiu** (o autor, 2026-12-03, no teste do Roubo S+): o escudo tracejado tinha 150% da altura das cartas, passava da
  borda do campo e fazia a mesa rolar. Os 3 Q ficam só com o aceso de papel. A folha segue sem regra para `data-muralha` (a muralha de
  tijolos da cena da Defesa Absoluta).
- **Medição:** a mesa mais cheia a 50 e 55 quadros/s com a CPU 4× (a `main`, 53 e 55); as formas não precisaram parar (a saída da C4). "A
  mais cheia" foi a do plano, Task 5 (`especiais.json` 173→174: a sequência ≥ 10, 3 K, os Q acesos e os dois ouros), sem os 4 J armados:
  nenhuma partida das fixtures tem os 4 J armados junto com uma sequência ≥ 5 (os 4 J duram no máximo 4 passos), então as duas auras de 3
  camadas fervendo juntas não foram medidas; os 4 J sozinhos, com a sequência 3, mediram 53 e 55. A virada de rodada depois de uma sequência
  longa fica abaixo de 50 com ou sem o bloco C (41 e 47 na `main`): achado para o autor, fora do bloco.
- **Não conferido de verdade:** o movimento reduzido no navegador e o online (o deploy é do autor).

## 6. Bloco D: identidade

### 6.1 Os botões da jogada (ponto 5)

- **O que muda:** botões de **carimbo de madeira**: borda grossa de tinta, sombra dura, a tipografia dos títulos e o grão de papel. No
  toque, o carimbo afunda (a sombra some) e solta pingos de tinta. O **Atacar** é o maior e o único vermelho, com a espada e a prévia numa
  tira de papel; armado para o Ataque Absoluto, ganha a borda de ouro, a etiqueta e uma faísca que corre a borda. **Passar** é de papel,
  **Confirmar** é de ouro, **Desfazer** e **Recomeçar** viram selos redondos com o desenho girando no toque.
- **Variante:** A, carimbo (escolhida; a B era o cartaz rasgado).
- **Cuidado:** alvo de toque ≥ 44 px, o contorno de foco do teclado (ouro com borda de tinta) visível em todos, e nada se mexe com o
  movimento reduzido (o afundar vira só a troca de cor).
- **Onde mexe:** `ActionBar.tsx`, `controls.tsx`, `EquipPanel.tsx`, `OrderPanel.tsx`, `ReactionPanel.tsx`, `styles.css`.

### 6.2 O monte e o cemitério no centro (ponto 14)

- **O que muda:** a faixa do meio engorda (~30 px no celular, mais no PC) e o monte e o cemitério vão para o **centro**, lado a lado, com a
  situação da rodada à esquerda e o treino/relógio à direita. O cemitério vira uma **lápide** de pedra gravada, com a conta e as cartas do
  topo encostadas nela; a carta que chega cai com poeira.
- **Variante:** A, lápide (escolhida: a carta do topo continua à vista, e ela importa para a Ressurreição; a B era a cova aberta).
- **Risco:** o PC de pouca altura (1366 × 657) precisa caber sem rolar (spec da web §3.3), e o celular de 360 × 640 já rola os campos.
  A faixa mais alta come altura dos campos: no PC baixo ela fica compacta. As fotos das quatro telas entram no plano, com o E2E de
  1366 × 657 que já existe.
- **Onde mexe:** `CenterBand.tsx`, `GraveyardDialog.tsx` (só o gatilho), `styles.css`; as âncoras `data-monte` e `data-cemiterio` (os voos
  da fatia 5 e as cenas medem por elas) continuam.

### 6.3 O que a execução decidiu (bloco D, 2026-11-14)

As escolhas abaixo são **do Claude, por delegação** ("5. decida por mim", `decisoes.md` 2026-11-14 (1)): o autor ainda não as viu.

- **A sombra do carimbo é da cor da madeira** (`--color-madeira`): a barra é de tinta, e a sombra de tinta do protótipo sumiria nela.
- **O grão só nos carimbos grandes** (Atacar, Passar, Encerrar turno, Confirmar, os selos); os pequenos levam prévias e contas, e a prévia do
  Atacar vai numa tira lisa de papel (§8, números sem textura).
- **"Encerrar turno" e "Passar" são de papel; "Atacar primeiro" e a Ressurreição da janela, de ouro.** Só o Atacar é vermelho.
- **A etiqueta e a faísca do Ataque Absoluto são irmãs do botão**, só desenho: o nome dele já diz "Ataque Absoluto" (WCAG 2.5.3).
- **Os pingos são da cor da face** (tinta sobre a barra de tinta não se vê), e o carimbo **não levanta no ponteiro** (um botão que se mexe
  debaixo do mouse treme na beirada).
- **Os carimbos não ficam inclinados** (o protótipo os inclinava 1°): a prévia é número de jogo, e o texto inclinado perde nitidez.
- **Os controles do replay ficam como estão** (a spec lista só a barra e os painéis).
- **A faixa não engordou.** No celular ela tinha 88 px (o conteúdo quebrava em duas linhas) e ficou com 67; no PC, 70 → 68. Com 96 px no PC,
  os campos passavam a rolar em 1440 × 900.
- **A carta do topo fica em pé**, encostada na pedra: o Motion mede a carta que voa até ali, e inclinada ela mediria maior. A segunda carta é
  só um canto de papel inclinado atrás (a de verdade poria outro `data-card-id` na mesa).
- **O rótulo "Monte" some no celular** (fica para o leitor de tela): a pilha de versos com o número já o diz, e a largura não sobra.
- **A poeira é do `Leaving`**, na chegada do voo de cada batida de saída; as cartas que estouram em cacos e as das cenas não a levantam.
- **Medido:** `docs/memoria/notas/medicao-bloco-d.md` (passa o portão; custa ~2 quadros/s na troca de mão).

## 7. Bloco E: a Ressurreição no instante da quadra (ponto 16)

### 7.1 O que os números dizem

Em 2.000 partidas (greedy × greedy, `notas/medicao-ponto-16.md`):

- 72,7% das quadras se formam na **revelação do Equipar**; o resto, por Roubo (21,4%) ou pela própria Ressurreição (5,8%).
- Em **47,8%** das quadras da revelação, as **duas fileiras já estão cheias**: hoje a Ressurreição fica parada até um golpe abrir vaga.
  Em 44,3% das vezes que o jogador tinha uma Ressurreição na fase principal, ele não podia usar.
- **54,9%** dos donos atacam **em segundo** na rodada seguinte: hoje eles só ressuscitam depois de levar o golpe do outro.
- Os dois formando quadra na mesma revelação: 76 vezes em 2.000 partidas.

### 7.2 A regra (do autor, 2026-11-03 (4))

O texto dele: "ao fazer a quadra o usuário deve ter opção de usar ressurreição antes do ataque, se as fileiras estiverem cheias, a última
carta vai para o cemitério, desde que a última carta não seja uma carta da quadra formada, daí não é possível descarta-la". Perguntado
depois, ele escolheu que a troca vale **também** na Ressurreição usada mais tarde. As leituras marcadas **[I]** são minhas, registradas
no `decisoes.md`.

1. **Quando:** ao formar a quadra, o dono pode usar a Ressurreição **antes do ataque**. Para a quadra da revelação do Equipar, abre uma
   **janela da Ressurreição** logo depois da revelação, antes da escolha da ordem do Ataque **[I]**. A quadra que nasce na fase principal
   (pelo Roubo ou pela própria Ressurreição) já está no turno do dono, antes do ataque dele: ali a Ressurreição já vale, como hoje.
2. **Quem entra na janela:** quem formou quadra naquela revelação. Nela, a jogada é a Ressurreição de hoje, com qualquer uma das que ele
   tem válidas **[I]**.
3. **Iniciativa:** se os dois formaram, quem tem a iniciativa decide primeiro; o outro decide vendo a jogada dele **[I]**.
4. **Opcional:** na janela, o jogador usa ou passa. A que ele guarda continua valendo como hoje (na fase principal, enquanto a quadra
   existir, com a garantia de 3 rodadas).
5. **As duas fileiras cheias** **[I]** (como na troca do Equipar, spec das regras §1.4): a ressuscitada entra no lugar da **última** carta
   da fileira escolhida, e essa vai ao cemitério. Com vaga numa fileira, a carta entra no fim da que tem vaga, como hoje.
6. **A proteção da quadra:** a última carta que é da quadra não sai. "Da quadra" é toda numérica da fileira com o valor de uma quadra que
   está nela (com 5 iguais, as 5), não só a que acabou de se formar: a troca nunca desfaz uma quadra **[I]**. Se a última de uma fileira
   é da quadra, a ressuscitada só pode ir para a outra; se as duas são, a Ressurreição não pode ser usada agora e fica guardada.
7. **Também depois:** a troca, com a mesma proteção, vale em toda Ressurreição com as duas fileiras cheias, também na fase principal.
8. **A carta que sai cura** se era da Defesa com 2 K na Guarda: é a regra geral da cura passiva, que a troca do Equipar e o Roubo já
   seguem **[I]**.
9. **Em cadeia:** a ressuscitada que forma outra quadra dá outra Ressurreição, que pode ser usada na mesma janela **[I]** (na fase
   principal já é assim).
10. **A carta que sai** não pode ser a ressuscitada na mesma jogada: escolhe-se do cemitério de antes da troca **[I]**.

### 7.3 O que muda no código

> **Feito em 2026-11-03** (plano `docs/superpowers/plans/2026-11-03-ressurreicao-quadra.md`, `diario.md` 2026-11-03 (7)); a medição está em
> `docs/memoria/notas/medicao-ressurreicao-quadra.md`.

- **Motor:** uma fase nova (`RESURRECTION`, com a fila de quem decide), as jogadas `RESURRECT` (com a troca) e `PASS` nela, a troca também
  na fase principal (hoje `resurrect` em `actions/main.ts` recusa a fileira cheia com `ROW_FULL`, e `legal-actions.ts` só lista a
  fileira com vaga), a proteção da quadra (com `quadValues`), a reavaliação das quadras, a cura da que sai (`healFromDefense`). Testes de
  unidade e as invariantes.
- **Bots:** o greedy e o `eval` aprendem a janela (e a troca); a busca do Difícil a enxerga.
- **Simulador:** calibração e o portão do Difícil remedidos (`--recomecar`, porque muda regra).
- **Partidas de referência:** mudam; sobe `RULES_VERSION`, novo digest, replays regravados.
- **Servidor:** o prazo da janela nova; sobe o `STATE_SCHEMA`.
- **Web:** a janela (o cemitério para escolher, a fileira e a prévia da troca, a carta protegida que não sai), a cena da Ressurreição de
  hoje no fim, o tutorial.
- **Regras na spec:** §1.4 (o passo 7 da revelação abre a janela) e §1.8 da spec das regras.

## 8. Restrições que valem para todos

- **Fotossensibilidade** (spec da web §10.4): no máximo 1 inversão por cena, ≥ 300 ms; nunca mais de 3 trocas claro ↔ escuro em 1 s; com
  movimento reduzido, nenhuma inversão.
- **Movimento reduzido:** cada ponto tem a sua forma parada (descrita acima e no protótipo).
- **Ritmo:** ≥ 50 quadros/s com a CPU 4× (a medição da fatia 5), conferido com o `medir-cena.ts` em cada bloco.
- **Telas:** 360 × 640 no celular, 1366 × 657 no PC baixo, sem rolar de lado.
- **Arte original** (§10.6), **números sem textura** (§10.7), **sem regra na interface** (os números vêm do motor).
- **O histórico continua** com todas as linhas: os momentos novos não o substituem.

## 9. As perguntas e as respostas do autor

Respondidas em 2026-11-03 (`decisoes.md` 2026-11-03 (4)):

1. **A regra do 16:** a proposta do rascunho não foi aprovada; vale a regra dele (§7.2), com a troca também depois.
2. **A ordem dos blocos** (§2): aprovada.
3. **As variantes do protótipo** (1, 2, 5, 14 e 15): a A em todas.
4. **O aviso da ameaça de Exódia:** não aprovado. Nenhum texto; só a aura nas cartas (§5.1).
5. **A espada e o escudo** comparam Ataque com Ataque e Defesa com Defesa (§5.3): aprovado.
6. **A aura da iniciativa** contada pelo motor, apagando quando a iniciativa troca; as salas online abertas fecham no deploy (§5.2):
   aprovado.
7. **O momento da especial** estende o prazo online da decisão (§3.1): aprovado.
8. **A fatia 5:** aprovada. O sub-projeto 6 fecha.

## 10. Escolhas que fiz (para conferir ao ler)

- A especial do oponente ganha o momento; as suas, não.
- O momento não encolhe no teto de 1 s da decisão pendente.
- A linha do que a marca faz some no celular.
- A faixa da cura passiva só na primeira cura de cada partida.
- A sequência da iniciativa é contada pelo motor, não pela interface.
- As tarjas do golpe final ficam abaixo do placar; a derrota usa a mesma cena, espelhada.
- Os 3 K: a coroa tracejada saiu junto com o texto ("apenas uma aura nas cartas").
- Na regra do 16 (as **[I]** da §7.2): a janela antes da escolha da ordem; o segundo a decidir vê a jogada de quem tem a iniciativa;
  "as fileiras cheias" são as duas, como no Equipar; a proteção vale para toda carta de quadra da fileira; a que sai cura pela regra geral;
  a cadeia continua na mesma janela; a que sai não volta na mesma jogada.
