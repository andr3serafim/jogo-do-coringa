# Jogo do Coringa 4.0: as regras

> **Escrito em 2026-11-14 a partir do que o motor faz hoje
> (`packages/engine`, `RULES_VERSION` 5, `main` em `8368eb1`; o Roubo atualizado para o `RULES_VERSION` 6 em 2026-11-16; a carta do Ataque que fica contra a Defesa vazia, `RULES_VERSION` 8, em 2026-11-30) e do resumo de regras da mesa (`RULES_SECTIONS`, em
> `packages/web/src/model/copy.ts`). Substitui os textos antigos (`JOGO DO CORINGA.txt`, `2.0`, `3.0`), que ficaram para trás.
> Se este texto e o motor discordarem, quem manda é o motor, e o texto é corrigido.
>
> As regras são numeradas para a revisão em lote ("1.2 ok, 7.4 não…"). As seis leituras que o código tinha feito sozinho (seção 14)
> foram confirmadas pelo autor em 2026-11-15 (`docs/memoria/decisoes.md` 2026-11-15 (1)); o resto do texto descreve o motor e
> não foi revisado regra a regra.

---

## 1. Objetivo

1.1. Dois jogadores. Cada um é um Coringa com vida inicial de **500** (quem cria a sala, ou começa o treino, pode escolher **300**, **500** ou **800**).

1.2. Vence quem zerar a vida do oponente, invocar o **Juízo Final** (11.7) ou ganhar por W.O. (13.4).

1.3. Não há limite de rodadas nem empate: a partida só acaba pela vida, pelo Juízo Final ou por W.O.

## 2. O baralho

2.1. São 100 cartas, de dois baralhos comuns:

| Cartas | Cópias de cada | Total |
| --- | --- | --- |
| Numéricas de 2 a 10 | 8 (os 4 naipes dos 2 baralhos) | 72 |
| J, Q e K | 6 (dos 2 baralhos saem 2 de cada) | 18 |
| A | 8 (todos os Ás dos 2 baralhos) | 8 |
| Coringa Selvagem | — | 2 |

2.2. O **naipe não conta** para nenhuma regra. Só o valor da numérica e o tipo da especial importam.

2.3. As **numéricas** (2 a 10) vão para o campo. As **especiais** (J, Q, K, A e Selvagem) vão para a mão.

2.4. O monte é embaralhado no começo. Quando acaba, o cemitério inteiro é embaralhado e vira o monte novo.

## 3. A mesa de cada jogador

3.1. **Vida:** nunca passa da vida inicial (as curas param nela).

3.2. **Mão:** só especiais, no máximo **4** (5.3).

3.3. **Fileira de Ataque** e **Fileira de Defesa:** só numéricas, no máximo **8** em cada. A primeira carta que entra numa fileira
fica na **frente**. É a da frente que sai depois de um ataque (7.4), e as trocas mexem na **última** (5.6, 11.5).

3.4. **Bônus de Ataque** (os J, até 4), **Bônus de Defesa** (os Q, até 4) e **Guarda** (os K, até 4; regra 19). Nenhuma jogada passa
desses limites: o J, a Q ou o K que não cabe fica na mão, ou volta ao cemitério quando vem da coleta ou do Slot.

3.5. **Cemitério:** um só, dos dois jogadores. É aberto: os dois veem tudo o que está nele.

## 4. As rodadas

4.1. O ciclo é: **Equipar, Equipar, Ataque, Equipar, Ataque, Equipar, Ataque…** (duas de Equipar no começo, depois alternando).

4.2. As especiais só se jogam nas rodadas de **Ataque**. No Equipar elas ficam na mão, com uma exceção: nas **duas rodadas de Equipar do
começo**, você também equipa até **uma de cada tipo** (J, Q e K; o Selvagem entra como J ou como Q) por rodada (5.9).

## 5. A rodada de Equipar

5.1. Cada jogador recebe **4 cartas**, menos **1 por especial que já tem na mão** (com 2 especiais, recebe 2; com 4, nenhuma), uma de cada vez, alternando, começando por quem tem a iniciativa (6.1).

5.2. As especiais vão para a mão. As numéricas ficam esperando o seu destino.

5.3. **Limite da mão:** a especial que chegaria com a mão já tendo 4 **volta ao monte**, que é embaralhado (regra 15, `RULES_VERSION` 15). Com a compra reduzida de 5.1 isso só acontece se uma sala der mais de 4 cartas por Equipar.

5.4. Você vê todas as numéricas recebidas de uma vez e escolhe, **na ordem que quiser**, a fileira de cada uma: Ataque ou
Defesa. A que entra primeiro numa fileira fica à frente das que entram depois.

5.5. Só se põe carta em fileira que **não está cheia**.

5.6. **Com as duas fileiras cheias** (8 e 8), cada carta que sobra tem três destinos: **substituir a última do Ataque**,
**substituir a última da Defesa** (a carta antiga vai para o cemitério) ou ser **descartada**. Trocar ou descartar só vale
com as duas cheias.

5.7. Os dois montam **ao mesmo tempo, em segredo**. Quando os dois confirmam, as duas montagens aparecem juntas.

5.8. Depois da revelação, quem formou uma **quadra** (11.4) pode usar a Ressurreição na hora (11.5). Quem tem a iniciativa
decide primeiro. Antes disso, quem formou uma **trinca** sem a iniciativa, da rodada 4 em diante, usa a Compra extra (11.9).

5.9. **As especiais no Equipar do começo** (regras 19, 25 e 26, `RULES_VERSION` 26): em cada uma das duas primeiras rodadas, você também pode pôr da
mão **até uma especial de cada tipo**: um J nos Bônus de Ataque, uma Q nos Bônus de Defesa e um K na Guarda, mas nunca duas do mesmo tipo na mesma
rodada. O limite é o mesmo para os dois jogadores, com ou sem a iniciativa. Elas vão em segredo, junto com as numéricas, e aparecem na
revelação; as repetidas esperam na mão. O **Selvagem** também se equipa, como J ou como Q, à sua escolha, e ocupa a vaga dessa carta: como J, não cabe
outro J na mesma rodada. Só o Ás não se equipa nessas rodadas: ele espera a rodada de Ataque ou uma reação. A carta que o Slot da Sorte ou a coleta da Ressurreição trouxer na revelação não conta nesse limite.
Nada acontece nesse momento: não há janela de reação, e os efeitos só valem a partir da 3ª rodada:
- com 4 Q, o escudo da Defesa Absoluta liga no começo da 3ª rodada;
- a cura passiva (2 K ou mais) fica ativa, mas só começa a valer na 3ª rodada;
- com 4 K na Guarda nas duas primeiras rodadas (o que só o Slot e a coleta na revelação ainda podem completar), **não há Juízo Final**: ele só
  vale se a sua Guarda cair para menos de 4 K e voltar a 4 da 3ª rodada em diante.
  Um selo com o cadeado no seu campo explica isso.
- Com especiais na mão, o Equipar sem numéricas não sai sozinho nessas rodadas: você confirma.

## 6. A rodada de Ataque

6.1. **Iniciativa:** na primeira rodada, ela é sorteada. No fim de cada rodada de Ataque, fica com **quem causou mais dano
nela**. O dano devolvido por um Reflect conta para quem o lançou, e o do Roubo não conta. No empate, incluindo 0 a 0, ela não
muda de mão.

6.2. No começo da rodada de Ataque, quem tem a iniciativa escolhe **atacar primeiro ou defender**.
- **Defender:** você abre mão do seu turno (não ataca nem joga especiais) e de **toda** janela de reação da rodada. Em troca, a sua
  **DEF base dobra** antes do multiplicador dos Q, até o fim da rodada. O oponente faz o turno dele, e a rodada termina.
- A cura e o Roubo não dobram: o dobro vale só na conta do ataque contra você.
- A iniciativa segue 6.1: se o oponente causar qualquer dano, ela passa para ele.
- Uma Ressurreição sua pendente expira no fim da rodada.

**Exemplo.** Sua Defesa soma 30 e você tem 2 Q. Defendendo, a DEF é 30 × 2 × (1 + 2) = **180**.

6.3. Cada jogador tem **um turno**. No seu turno você joga as especiais que quiser, quantas quiser e na ordem que quiser
(J, Q, K, Armadilha, Roubo, Roubo S+, Sacrifício, Ressurreição, Compra extra, Devastação). **Exceção, a iniciativa:** quem tem a iniciativa (6.1) põe nos
Bônus no máximo **1 J e 1 Q por turno**, em toda a partida. O Selvagem conta pelo papel (como J ou como Q). O segundo J (ou a segunda Q)
não pode ser jogado: fica na mão para o próximo turno. O J e a Q a mais (11.10) jogados da mão contam. O J e a Q gastos num combo (Sacrifício, Devastação, Reflect) não contam. O J ou a Q do Roubo S+, e os que vêm do cemitério, do Slot ou da Compra extra, não contam. Quem
não tem a iniciativa não tem esse limite.

6.4. O turno termina com o **ataque**, que é **obrigatório** se a sua Fileira de Ataque tiver cartas. Com ela vazia, o turno
termina sem ataque, e a carta da frente da Defesa do oponente **fica** (a mesa avisa). É um ataque por turno.

## 7. A conta do ataque

7.1. **ATK** = (soma da Fileira de Ataque + bônus de quadra + prêmio do Slot, 11.8) × (1 + número de J).

7.2. **DEF** = (soma da Fileira de Defesa + bônus de quadra + prêmio do Slot, 11.8) × (1 + número de Q). Quem escolheu Defender (6.2) tem a DEF base
dobrada: DEF = (soma + bônus de quadra + prêmio do Slot) × 2 × (1 + número de Q).

7.3. **Dano** = ATK − DEF, no mínimo 0.

7.4. A ordem de um ataque:

1. Quem defende ganha a janela de reação (12): pode usar Ás e, se quiser, lançar um Reflect (10.1).
2. Calcula-se o ATK de quem ataca e a DEF de quem defende.
3. **Guarda:** se o dano for maior que 0 e o defensor tiver K na Guarda, **1 K** (o mais antigo) quebra e absorve **todo** o
   dano. Com dano 0, a Guarda fica intacta. O Ataque Absoluto muda isso (11.2).
4. O dano sai da vida. Vida em 0 ou menos **perde na hora**, e o resto do ataque não acontece. Com o Roubo de vida (11.2.1), quem atacou
   cura uma parte desse dano agora.
5. A carta da **frente** da Fileira de Ataque de quem atacou vai para o cemitério, a não ser que a Fileira de Defesa de quem
   defendeu esteja **vazia**: aí ela **fica** (a mesa avisa).
6. A carta da **frente** da Fileira de Defesa de quem defendeu vai para o cemitério, a não ser que ele tenha os 4 Q com a
   Fileira de Defesa **não cheia** (11.1). Se ele tiver a cura passiva (11.3), ela cura.
7. Se foi um Ataque Absoluto, ele está usado: os 4 J de quem atacou **ficam**, e o Roubo de vida vale do próximo ataque em diante (11.2.1).
8. As quadras dos dois são conferidas de novo: as desfeitas somem, e as novas dão Ressurreição.
9. Fim do turno. Se o defensor estava no escudo da Defesa Absoluta, o escudo acaba, e os Q ficam (11.1).

**Exemplo.** Você tem 7, 5 e 3 no Ataque (15) e 2 J: o ATK é 15 × 3 = 45. Ele tem 6 e 4 na Defesa (10) e 1 Q: a DEF é
10 × 2 = 20. O dano é 25.
- Se ele não tem K, perde 25 de vida. Depois o seu 7 e o 6 dele vão para o cemitério.
- Se ele tem 1 K, o K quebra e ele não perde nada. O 7 e o 6 vão para o cemitério do mesmo jeito.

## 8. As cartas especiais

8.1. **J (Bônus de Ataque):** no seu turno, vai para os seus Bônus de Ataque e soma 1 ao multiplicador do ATK. Cabem 4. O
quarto J arma o Ataque Absoluto (11.2). Com os 4 já postos, um J a mais pode entrar no lugar do último (11.10).

8.2. **Q (Bônus de Defesa):** no seu turno, vai para os seus Bônus de Defesa e soma 1 ao multiplicador da DEF. Cabem 4. O
quarto Q liga a Defesa Absoluta (11.1), e cada quarto Q que volta a liga de novo. Com as 4 já postas, uma Q a mais
pode entrar no lugar da última (11.10).

8.3. **K (Guarda):** no seu turno, você põe na Guarda **um ou vários K de uma vez**, até ela ter 4 (3.4). Cada jogada de K abre a janela de reação
do oponente (12.1). O K absorve dano (7.4, passo 3), liga a cura passiva com 2 ou mais (11.3) e invoca o Juízo Final com 4 (11.7).

8.4. **A, como Armadilha:** destrói **1 J, Q ou K** do oponente, e o Ás e o alvo vão para o cemitério.
- No seu turno: qualquer J, Q ou K dele.
- Na sua janela contra um ataque: qualquer J, Q ou K de quem atacou.
- Na sua janela contra uma jogada de K: qualquer J, Q ou K de quem jogou o K (regras 17).
- Na sua janela contra uma jogada de K: só um K da Guarda.
- Não responde à Devastação nem a um Reflect.

8.5. **A, como Roubo** (só no seu turno):
1. Leve **uma numérica de qualquer fileira do oponente** para o **fim** da fileira sua que você escolher. Se a sua fileira
   estiver cheia, a última dela vai para o cemitério (e cura, se for a Defesa e você tiver a cura passiva).
2. O valor do Roubo é o da carta **com o bônus da fileira de onde ela sai**: valor × (1 + número de J), se sai do Ataque; valor ×
   (1 + número de Q), se sai da Defesa. O bônus de quadra não entra. Conta a mesa dele no instante do Roubo. O oponente perde esse
   valor de vida. **O K não anula** o dano do Roubo, e a Guarda fica como está. O Roubo **nunca mata**: a vida dele fica em no mínimo 1.
3. Você cura o mesmo valor, até a vida inicial.
4. O dano do Roubo não conta para a iniciativa. O Roubo não abre janela de reação.

**Exemplo.** Ele tem 10 e 4 no Ataque e 3 J. Você rouba o 10 e põe no seu Ataque: ele perde 10 × 4 = **40** de vida, mesmo com K
na Guarda, e você cura 40. A fileira dele fica com o 4 e os 3 J. O mesmo 10 na Defesa dele, com 2 Q, valeria 10 × 3 = **30**. Se o
10 completar uma quadra no seu Ataque, você ganha uma Ressurreição.

8.6. **Sacrifício** (só no seu turno): descarte um **J** da mão para destruir um **J** dos Bônus de Ataque do oponente, ou um
**Q** para destruir um **Q** dos Bônus de Defesa dele. As duas cartas vão para o cemitério.

8.7. **Coringa Selvagem:** faz o papel de **J, Q ou A**, nunca o de K. O papel sai da jogada: nos Bônus de Ataque ele é J, nos
de Defesa é Q, como Armadilha ou Roubo é A. Dentro de um combo, ele pode fazer o J, o Q ou o A, um papel por carta.

8.8. Nada da seção 8 alcança quem está no **escudo da Defesa Absoluta**: nem Armadilha, nem Roubo, nem Sacrifício (11.1), nem o Roubo S+ (10.3). Depois
do escudo, tudo alcança, também os Q.

## 9. Ordem da fila

9.1. Sempre sai **a carta mais antiga** da pilha: a K da Guarda que quebra e a numérica da frente da
fileira depois do ataque. A exceção é o J ou a Q a mais (11.10): sai **a última** dos Bônus, para a nova entrar no lugar dela.

9.2. A carta que entra (pelo Equipar, pela Ressurreição, pelo Roubo ou pelo Roubo S+) vai para o **fim** (da fileira; no Roubo S+, dos Bônus).

## 10. Combos da mão

10.1. **Reflect (K + J + Q da mão):** só na sua janela de reação, contra um **ataque** ou uma **Devastação**.
1. As três cartas ficam na mesa, e quem foi refletido ganha uma resposta: **passar** (o golpe volta) ou lançar **outro
   Reflect**.
2. **Reflect contra Reflect:** os dois se anulam, as 6 cartas vão para o cemitério e o golpe não acontece. Contra um ataque, o
   turno acaba sem ataque (e o escudo da Defesa Absoluta do outro continua). Contra a Devastação, veja 10.2.
3. **O ataque refletido:** quem atacou leva de volta **ATK − DEF base dele**, no mínimo 0. A DEF base é a soma da Fileira de
   Defesa dele mais o bônus de quadra, **sem** o multiplicador dos Q. Ele perde **todos** os Q dos Bônus de defesa, com ou sem
   dano. Se o dano for maior que 0 e ele tiver K na Guarda, **1 K** segura o dano devolvido e quebra (os outros ficam). Contra um **Ataque Absoluto** refletido,
   todos os K dele quebram e o dano passa. Quem refletiu não leva nada, e esse dano conta para a iniciativa dele.
4. Depois disso o ataque termina como os outros (7.4, passos 5 a 9). A carta da frente do Ataque de quem atacou sai (salvo se a Defesa de
   quem refletiu estiver vazia), e também a da frente da Defesa de quem refletiu. A frente da Defesa só fica se quem refletiu tiver
   os 4 Q e a Fileira de Defesa tiver menos de 8 cartas (11.1). Se era um Ataque Absoluto, ele está usado, e os 4 J ficam.
   Se era um ataque com Roubo de vida (11.2.1), quem atacou não cura.
5. Se quem atacou está no **escudo da Defesa Absoluta**, o Reflect só segura o golpe: ninguém leva dano e nada quebra.
6. Os Ás que você usou na mesma janela, antes do Reflect, valem.

**Exemplo.** Ele ataca com 8 e 6 (14) e 1 J: ATK 28. A Defesa dele tem 5, 4 e 3 (12), com 2 Q e 1 K. Você responde com
Reflect. Volta 28 − 12 = **16**, mas o K dele segura: ele não leva dano, perde o K e os 2 Q, e você não perde vida. Sem o K,
ele levaria os 16 e perderia os 2 Q do mesmo jeito. Depois saem o 8 dele e a carta da frente da
sua Defesa.

10.2. **Devastação (K + A + J, ou K + A + Q, da mão, no seu turno):** com o **J**, esvazia a **Fileira de Ataque** do oponente;
com o **Q**, a **de Defesa**.
1. Abre a janela dele, onde **só o Reflect** responde.
2. Se ele passa, as numéricas da fileira vão para o cemitério. Os bônus dele ficam, as quadras dela se desfazem e essas cartas
   **não curam**. Você continua o turno.
3. Se ele reflete e você passa, a Devastação volta: **você** perde a sua fileira do mesmo tipo. Ela não quebra Q nem K. Se você
   estiver no escudo da Defesa Absoluta, ninguém perde nada. Você continua o turno.
4. Se ele reflete e você responde com outro Reflect, os dois se anulam, a Devastação não acontece e você continua o turno.
5. Não vale contra **fileira vazia** nem contra quem está no **escudo da Defesa Absoluta**.
6. O Selvagem faz o A, o J ou o Q, nunca o K.

10.3. **Roubo S+ (A + A da mão, no seu turno):** leve **um J dos Bônus de Ataque** do oponente para o **fim** dos seus Bônus de Ataque, ou
**uma Q dos Bônus de Defesa** dele para o fim dos seus Bônus de Defesa. Os 2 Ases vão para o cemitério.
1. Não conta no limite da iniciativa (6.3) e não abre janela de reação. Ninguém perde nem cura vida.
2. Com 4 J nos seus Bônus de Ataque, você não rouba J; com 4 Q nos de Defesa, não rouba Q. O K não pode ser roubado.
3. A carta roubada passa a ser sua: soma ao seu multiplicador, a 4ª Q liga o seu escudo (11.1) e o 4º J arma o seu Ataque Absoluto
   (11.2). Ela pode ser roubada de volta.
4. O Selvagem faz o A. Um Selvagem roubado continua no mesmo papel.
5. Não vale contra quem está no **escudo da Defesa Absoluta**.

**Exemplo.** Ele tem 4 J e você tem 2 J. Você joga A + A e rouba um J dele: ele fica com 3 J (o Ataque Absoluto dele se desfaz) e você
com 3 J, sem gastar o seu J do turno.

10.4. **Fusão de três Ases:** ativa o Mausoléu permanente e concede uma coleta especial imediata (11.5.2). O Selvagem pode fazer o Ás.

10.5. **Os efeitos (regras 28, `RULES_VERSION` 28, autor em 2026-12-31):** cinco pares da mão, lançados no seu turno da rodada de Ataque, antes de atacar.

| Par | Efeito | Em quem | Duração |
| --- | --- | --- | --- |
| A + J | **Veneno** | oponente | 3 rodadas de Ataque |
| K + J | **Morte** | oponente | 5 rodadas de Ataque |
| K + Q | **Silêncio** | oponente | 2 turnos dele |
| A + Q | **Congelamento** | uma fileira sua | 3 rodadas de Ataque, com a atual |
| A + K | **Purificação** | você | na hora |

1. As duas cartas vão para o cemitério. Não há janela de reação, e o Reflect não responde: a saída é a Purificação.
2. O J e a Q do par não contam no limite da iniciativa (6.3). O Selvagem faz o A, o J ou a Q, nunca o K.
3. Lançar de novo um efeito ativo renova o prazo, sem somar. Efeitos diferentes convivem.
4. O escudo da Defesa Absoluta (11.1) barra o Veneno, a Morte e o Silêncio que chegam. O que já estava ativo continua.
5. O tutorial e a primeira partida por link de quem nunca jogou não têm efeitos.

10.5.1. **Veneno:** quem o sofre perde **50 de vida** no começo de cada uma das 3 rodadas de Ataque seguintes. O K não segura, a vida para em 1 e o dano
não conta para a iniciativa.

10.5.2. **Morte:** no começo de cada uma das 5 rodadas de Ataque seguintes, cada numérica das duas fileiras de quem a sofre perde 1, também as que entraram
depois. A que chega a 0 vai para o cemitério, sem curar, e volta ao valor da face. Quando o efeito acaba, as outras ficam com o valor que têm. A trinca, a
quadra ou a quina nascida da queda não dá prêmio; a que cai inteira é a mesma, com o valor menor. A carta roubada vai com o valor de agora.

10.5.3. **Silêncio:** trava todo combo de 2 cartas ou mais, no turno e na reação (10.1 a 10.4 e os outros quatro efeitos), e os dois Absolutos.
- Seguem livres: Ás, J, Q e K sozinhos (ou vários K), Sacrifício, Juízo Final, Purificação, Ressurreição, Compra extra e Slot da Sorte.
- Com 4 J, o ataque é o comum, e o Ataque Absoluto continua armado. A 4ª Q entra, e o escudo liga quando o Silêncio acabar, se as 4 ainda estiverem lá. O
  Roubo de vida e a Fortaleza que já valiam continuam.
- Conta no fim de cada turno de quem o sofre. Defender conta como turno, menos na rodada em que ele já tinha escolhido Defender quando o Silêncio chegou.

10.5.4. **Congelamento:** nenhuma carta sai da fileira escolhida, nem a da frente depois do ataque, nem por Roubo ou Devastação. As especiais seguem expostas à
Armadilha, ao Sacrifício e ao Roubo S+. As duas fileiras podem congelar, com dois pares.
- Cheia, ela manda a carta nova para a outra. Com a outra também cheia, a nova entra no lugar da última dela. Com as duas congeladas e cheias, vai para o
  cemitério.
- O gelo não protege da Morte: a carta em 0 fica, valendo 0, e sai quando ele acaba.

10.5.5. **Purificação:** tira o Veneno, a Morte e o Silêncio de uma vez, também em silêncio. Só vale com algum deles ativo. A vida perdida e os valores que
caíram não voltam.

**Exemplo.** Você tem A + J e lança o Veneno na rodada 9. Ele tem 320 de vida: no começo das rodadas 11, 13 e 15 ele cai para 270, 220 e 170, tenha K ou não.
Com A + K na mão, na rodada 11 ele se purifica, e as outras duas perdas não acontecem.

## 11. Estados e combos da mesa

11.1. **Defesa Absoluta (4 Q nos Bônus de Defesa):** tem duas fases.
- **O escudo.** Começa quando o quarto Q entra. Enquanto dura, o dano dos ataques é **0** (só o Ataque Absoluto fura, 11.2) e você
  fica **imune** a Armadilha, Roubo, Roubo S+, Sacrifício e Devastação. Ele acaba no fim do **primeiro turno do oponente que termina com
  ataque**, e **nenhum Q sai**. O turno que termina sem ataque, ou com o ataque anulado por Reflect contra Reflect, não o encerra.
- **A Fortaleza.** Enquanto você tiver os 4 Q (no escudo ou depois dele), a sua Fileira de Defesa **não perde a carta da frente** depois
  dos ataques, nem contra o Ataque Absoluto, **salvo com a Fileira de Defesa cheia (8 cartas)**: com a fileira cheia, a carta da
  frente volta a ir para o cemitério depois dos ataques (decisão do autor em 2026-12-04). Depois do escudo não há imunidade: a DEF segue × 5, o dano entra, e Armadilha,
  Roubo, Roubo S+, Sacrifício e Devastação valem (o Roubo da Defesa tira de vida o valor × 5). Com 3 Q isso acaba.
- Todo quarto Q que entra liga o escudo de novo. Com o escudo já acabado e os 4 Q na mesa, uma Q a mais também o liga (11.10).

**Exemplo (as duas fases).** Você tem 8 e 6 na Defesa (14) e põe o quarto Q no seu turno: DEF 14 × 5 = 70.
1. No turno dele, ele ataca com ATK 90: o escudo segura (dano 0), e o 8 fica. No fim desse turno o escudo acaba; os 4 Q ficam na
   Fortaleza.
2. No turno seguinte dele, ele ataca de novo com ATK 90: você perde 90 − 70 = 20 (ou 1 K quebra e segura). O 8 fica.
3. Ele usa uma Armadilha num Q seu: você fica com 3 Q (DEF 56), e no próximo ataque o 8 sai, como sempre.
4. No seu turno você põe outro Q: 4 de novo, e o escudo volta.

11.2. **Ataque Absoluto (4 J nos Bônus de Ataque):**
- O multiplicador é 5×.
- Quebra **todos** os K da Guarda do alvo e causa o dano normal, **também contra a Defesa Absoluta**.
- Dispara **uma vez**, e **nenhum J sai** (regras 27, `RULES_VERSION` 27; antes, saía 1). Do próximo ataque em diante, com os 4 J na mesa, vale o
  **Roubo de vida** (11.2.1). O Ataque Absoluto nunca cura.
- Arma de novo quando você **volta a ter 4 J** ou põe um **J a mais** no lugar do último (11.10).
- Anulado por Reflect contra Reflect, o ataque não acontece e o Absoluto segue armado.

**Exemplo (Ataque Absoluto contra Defesa Absoluta).** Você tem 4 J e 10 no Ataque: ATK 50. Ele tem 4 Q, 8 na Defesa e 2 K:
DEF 40.
1. Os 2 K dele quebram.
2. Ele perde 10 de vida.
3. O seu 10 sai do Ataque, mas a Defesa dele **fica** inteira.
4. Os seus 4 J ficam, e o seu próximo ataque já tem o Roubo de vida.
5. No fim do seu turno, o escudo dele acaba. Os 4 Q ficam e seguem protegendo a frente enquanto houver espaço na fileira.

11.2.1. **Roubo de vida (os 4 J depois do Ataque Absoluto)** (regras 27, autor em 2026-12-28): passiva, sem custo, enquanto você tiver os 4 J.
- O ataque é comum: ATK × 5, **1 K** do oponente segura o golpe e quebra, e o escudo da Defesa Absoluta segura.
- Do dano que ele **perder de vida**, você cura **20%, mais 10% por K na sua Guarda**, arredondado **para cima**, até a vida inicial.
- Sem perda de vida não há cura: o K segurou, o escudo segurou, a Defesa cobriu o ataque ou um Reflect o devolveu.
- A cura não conta para a iniciativa (6.1) e não se soma à do Roubo do Ás (8.5).
- Com menos de 4 J (Armadilha, Sacrifício ou Roubo S+ do oponente) ele acaba. O próximo 4º J arma o Ataque Absoluto de novo.

**Exemplo.** Você já usou o Ataque Absoluto e tem os 4 J, 2 K e 18 no Ataque: ATK 90. Ele tem DEF 40 e nenhum K. Ele perde 50 e você cura
40% de 50 = **20**. Com 1 K na Guarda dele, o K quebraria, ele não perderia vida e você não curaria.

11.3. **Cura passiva (2 K ou mais na Guarda):** cada numérica da **sua Fileira de Defesa** que vai para o cemitério cura você
**valor × (1 + número de Q)**, até a vida inicial. Conta quando a carta sai:
- da frente da Defesa, depois de um ataque;
- da última posição da Defesa, trocada no Equipar (5.6), pelo Roubo (8.5) ou pela Ressurreição (11.5).

As cartas destruídas pela **Devastação não curam**.

A ordem num ataque (a cura conta os K que **sobram**):
1. A Guarda quebra (7.4, passo 3).
2. A carta da frente da Defesa cai.
3. A cura confere a Guarda que ficou.

**Exemplo.** Você tem 2 K, 1 Q e um 6 na frente da Defesa, e o ataque dele causaria dano.
- Com 2 K: um quebra, sobra 1, e o 6 sai **sem curar**.
- Com 3 K: um quebra, sobram 2, e o 6 cura 6 × 2 = **12**.
- Contra o Ataque Absoluto: todos os K quebram, e o 6 não cura.
- Com 4 Q e espaço na Fileira de Defesa, o 6 fica depois do ataque (11.1). Se a fileira estiver cheia, o 6 sai e cura se
  sobrarem pelo menos 2 K.

11.4. **Quadra:** 4 ou mais numéricas do **mesmo valor** na **mesma fileira**, seguidas ou não.
- Somam esse valor uma vez à fileira (quatro 7 valem 28 + 7 = 35). A quinta carta igual não soma de novo.
- Uma fileira pode ter duas quadras de valores diferentes, e cada uma conta.
- Cada quadra **nova** dá **1 Ressurreição**.

11.5. **Ressurreição:** cada quadra nova concede uma oportunidade de trazer **1 numérica do cemitério**.
- Use no mesmo turno em que a quadra se forma, ou na janela logo após a revelação do Equipar (5.8). Passar, deixar o tempo acabar ou estar sem carta elegível perde a chance. O bônus da quadra continua enquanto ela existir.
- A numérica entra no fim de uma fileira com vaga. Uma fileira cheia só aceita troca quando ambas estão cheias. Nesse caso, sai a última carta, salvo se ela tiver o valor de uma quadra da própria fileira. A troca na Defesa aplica a cura passiva usual.
- A carta retirada pela troca fica disponível para uma coleta posterior.
- A coleta bloqueia as **suas** coletas no cemitério e no Mausoléu até o fim das **três rodadas seguintes**, incluindo Equipar e Ataque; a trava do oponente é só dele. Exemplo de coleta na rodada 10, trava até o fim da 13 e liberação no começo da 14. A pilha continua recebendo cartas e é reciclada quando o monte acaba. Durante a sua trava, a pilha fica em preto e branco com um cadeado, e clicar nela abre somente o balão com o prazo; as cartas não podem ser consultadas.

11.5.1. **Mausoléu temporário:** sua terceira coleta numérica concluída enquanto você não tem Mausoléu ativa um Mausoléu seu e permite recolher também **1 especial** na mesma oportunidade. Ele dura até terminar a rodada de Ataque completa, depois dos turnos dos dois jogadores. Se nasceu no Equipar, dura até o fim da rodada de Ataque seguinte. Cada jogador pode ter o próprio.

11.5.2. **Mausoléu permanente:** no seu turno de Ataque, funda **3 Ases da mão**, por ação direta. O Selvagem vale como Ás. Os três vão ao cemitério. Depois da animação, a fusão oferece a escolha exclusiva de **1 especial**, inclusive um dos Ases gastos e mesmo durante a sua trava. Essa coleta não inicia nem renova a trava e não inclui numérica: numérica + especial é a coleta de uma quadra. Ao recolher ou dispensar, o mesmo turno de Ataque continua, com o tempo restante preservado. O permanente dura até o fim da partida, sujeito à fusão mais recente, que transfere a posse. Ele pode coexistir com Mausoléus temporários.

11.5.3. **Ressurreição S+:** cada dono de Mausoléu pode recolher **até 1 numérica e até 1 especial** por quadra própria. Escolha as duas na mesma resolução se quiser ambas. Quem estiver sem Mausoléu segue com a coleta numérica.
- A especial deve ser equipada ou usada imediatamente, com o papel normal. J/Q entram nos Bônus sem gastar o limite da iniciativa. A quarta Q ativa a Defesa Absoluta. Com os 4 já equipados, vale a escolha de 11.10. K vai à Guarda e abre reação, podendo invocar o Juízo Final; com a Guarda já com 4 K, ele volta ao cemitério.
- Ás oferece Armadilha ou Roubo comum com os alvos usuais, inclusive na janela após o Equipar. O Selvagem permite escolher J, Q ou A.
- Sem espaço para equipar ou sem alvo para usar o Ás, a especial volta ao cemitério. A oportunidade é consumida e aplica a trava mesmo quando nenhuma numérica foi recolhida.
- Se abrir mão de uma coleta ou deixar a chance passar, ela se perde. O desbloqueio da pilha permite aproveitar uma oportunidade nova de quadra. A fusão concede apenas a especial imediata.
- Qualquer ativação zera a contagem de coletas numéricas de quem ativou. A sua contagem fica parada só enquanto você tem um Mausoléu; o do oponente não a afeta.
- O Mausoléu é seu: só você vê a pilha como Mausoléu. O oponente vê o Cemitério e o ícone do Mausoléu no seu campo.

11.6. **Iniciativa:** veja 6.1.

11.7. **Juízo Final (4 K na Guarda):** você invoca o Juízo Final e vence na hora, depois que a janela de reação da jogada de K se fecha. Na janela,
o oponente pode quebrar K com Ás e impedir o Juízo Final.

11.8. **Slot da Sorte (quina):** 5 ou mais numéricas do **mesmo valor** na **mesma fileira**, de Ataque ou de Defesa, seguidas ou
não, formam uma **quina**. Toda quina também é uma quadra e mantém o bônus de quadra (11.4).
- Cada quina **nova** abre um **Slot**: o jogo sorteia, com chance igual para cada carta, uma entre as **numéricas do cemitério**. Se o
  **dono da quina** tiver um Mausoléu ativo, temporário ou permanente (11.5.1, 11.5.2), as **especiais do cemitério** também entram no
  sorteio. O Mausoléu do oponente não conta.
- **Numérica sorteada:** sai do cemitério e fica **presa à quina**. O valor dela soma na base da **fileira da quina**: no Ataque, antes
  do × (1 + J); na Defesa, antes do × 2 do Defender e do × (1 + Q). Ela só conta enquanto a quina existir. Quando a fileira fica com
  menos de 5 cartas daquele valor, a carta presa **volta ao cemitério** e o prêmio some. Essa saída **não cura**: a carta presa não é da
  Fileira de Defesa.
- **Especial sorteada:** é usada **na hora**, como a especial da Ressurreição S+ (11.5.3), e nunca vai para a mão. J/Q entram nos Bônus
  sem gastar o limite da iniciativa, e a quarta Q liga a Defesa Absoluta; com os 4 já equipados, vale a escolha de 11.10. K vai à Guarda e abre a reação, podendo levar ao Juízo Final.
  Ás oferece Armadilha ou Roubo comum, com os alvos usuais. O Selvagem permite escolher J, Q ou A. Sem espaço nos Bônus ou na Guarda (4 K), sem alvo para o
  Ás ou com o tempo da escolha esgotado, a carta volta ao cemitério.
- **O Slot não é coleta:** funciona durante a trava de coleta (11.5), não inicia nem renova a trava, não conta para as três coletas do
  Mausoléu temporário e não zera essa contagem.
- **Cemitério sem carta elegível:** o Slot não abre. A quina continua valendo como quadra.
- **Ordem:**
  1. O Slot sorteia **ao fim da jogada que formou a quina**, nunca no meio dela. Na Ressurreição S+, a numérica e a especial escolhidas
     entram primeiro; só então o Slot sorteia, e elas já não estão no cemitério.
  2. Na revelação do Equipar, **todos os Slots resolvem antes de qualquer Ressurreição** (5.8): primeiro os de quem tem a iniciativa,
     depois os do outro, e só então as janelas da Ressurreição, na ordem de sempre.
  3. Duas quinas do mesmo jogador na mesma jogada abrem dois Slots em sequência, **Ataque antes de Defesa**. Cada sorteio só acontece com
     o Slot anterior resolvido, inclusive a especial dele, e o cemitério do segundo já reflete o primeiro.
  4. Um Slot na fila cuja quina se desfez antes do sorteio é **cancelado** e não sorteia nada (por exemplo, o Ás do primeiro Slot rouba
     uma carta da quina que esperava o segundo).
  5. Uma quina nova formada pela especial de um Slot (por exemplo, pelo Roubo do Ás) entra no fim da fila e abre o próprio Slot.
- **Uma quina por valor e fileira:** a sexta carta igual não abre outro Slot. A quina só abre um Slot novo depois de se desfazer e se
  formar de novo.

**Exemplo.** Você tem cinco 7 no Ataque (35, mais 7 da quadra = 42) e 2 J. O Slot sorteia um 9: ATK = (42 + 9) × 3 = **153**. O ataque
seguinte tira o 7 da frente e sobram quatro 7. A quina se desfaz, o 9 volta ao cemitério, e a quadra segue: ATK = (28 + 7) × 3 = 105.

11.9. **Compra extra (trinca)** (regra 20, `RULES_VERSION` 20): 3 ou mais numéricas do **mesmo valor** na **mesma fileira**, seguidas ou
não, formam uma **trinca**. A trinca **não soma valor** à fileira: só a quadra soma (11.4).
- **Quando vale:** se você está **sem a iniciativa** (6.1) e forma uma trinca nova **no seu turno**, por Roubo, por Ressurreição ou pela
  própria Compra extra, ganha **1 Compra extra**. A quarta carta igual não é trinca nova: ela só vale de novo depois de se desfazer e se
  formar outra vez.
- **No Equipar** (regras 22 e 24, `RULES_VERSION` 24): a trinca nova que você forma no Equipar **da rodada 4 em diante**, sem a iniciativa, também
  vale, e é usada **na hora**, como a Ressurreição (11.5): logo depois da revelação e dos Slots, e antes das Ressurreições, uma janela oferece a
  compra. **Dispensar**, ou deixar o tempo acabar, a perde (com mais de uma trinca, todas). A das duas rodadas de Equipar do começo não vale.
- **Ativou, usou:** você compra **1 carta do monte**, à vista dos dois, e ela entra no jogo na hora; nunca vai para a mão. A trinca formada no seu
  turno vale nele, até o ataque: sem usar até lá, ou se a trinca se desfizer antes, a compra se perde.
- **Numérica comprada:** entra no fim da fileira que você escolher, com vaga. Com as **duas fileiras cheias**, sai a última carta da
  fileira escolhida, que vai ao cemitério, e a comprada entra no lugar; se a que sai é da Defesa, aplica a cura passiva usual. Uma última
  carta com o valor de uma quadra da própria fileira não sai (11.5); se for assim nas duas fileiras, a comprada vai ao cemitério.
  **Descartar** (regras 29, `RULES_VERSION` 29): também com as duas fileiras cheias, e só assim, você pode mandar a comprada ao cemitério e deixar
  a mesa como está, como no Equipar.
- **Especial comprada:** é usada **na hora**, como a especial do Slot da Sorte (11.8). Sem espaço, sem alvo para o Ás ou com o tempo da
  escolha esgotado, vai ao cemitério.
- **Em sequência:** se a carta comprada formar outra trinca, ela dá outra Compra extra. Se completar uma quadra ou uma quina, valem a
  Ressurreição (11.5) e o Slot (11.8) de sempre.
- Não é coleta: funciona durante a trava (11.5) e não a inicia.

11.10. **O J ou a Q a mais** (regras 27, `RULES_VERSION` 27): com 4 J (ou 4 Q) equipados, mais um pode reativar o Absoluto da zona. Ele entra
**no lugar do último equipado**, que vai para o cemitério: nunca há 5 na mesa.
- **O J** vale com o Ataque Absoluto já usado: ele **arma na hora** e vale no ataque deste turno, com o efeito inteiro (e sem cura). Depois
  dele, o Roubo de vida volta.
- **A Q** vale com o escudo já acabado: o **escudo liga na hora**, com a duração de sempre (11.1).
- Com o Absoluto ainda armado, ou o escudo ainda ligado, a carta a mais não reativa nada e não pode ser jogada assim.
- **De qualquer origem:** da mão (conta no limite da iniciativa, 6.3), do Slot da Sorte, da Compra extra ou do cemitério (sem contar). O Selvagem
  vale como J ou como Q.
- **As que não vêm da mão** pedem a escolha: **Reativar** ou **Sacrificar** (8.6, com um J ou uma Q do oponente à vista e sem o escudo dele).
  No Slot e na Compra extra há também **Descartar**; no cemitério, basta não recolher. No tempo esgotado, ou sem nenhuma dessas saídas, a
  carta vai ao cemitério. Com menos de 4 equipados, ela entra direto nos Bônus.
- O Roubo S+ não serve para isso (10.3).

## 12. A janela de reação

12.1. Ela abre para o oponente quando você **declara o ataque**, **joga K** ou **lança uma Devastação**, mesmo que ele não
tenha resposta.

12.2. Quem responde:
- **Contra o ataque:** usa Ás quantas vezes quiser (8.4) e depois passa, ou lança um Reflect (10.1).
- **Contra a jogada de K:** usa Ás quantas vezes quiser, em qualquer J, Q ou K dele (8.4), e depois passa.
- **Contra a Devastação:** só o Reflect, ou passa.
- **Contra um Reflect:** só outro Reflect, ou passa.

## 13. A sala online

13.1. **Tempos:**

| Momento | Tempo | Se o tempo acabar |
| --- | --- | --- |
| Equipar | 40 s | A carta vai para a fileira com menos cartas (no empate, a Defesa). Com as duas cheias, é descartada. |
| Escolha da ordem | 10 s | Quem tem a iniciativa ataca primeiro. |
| Janela da Ressurreição | 15 s por jogador, após a animação | Perde a oportunidade. Na escolha pós-fusão, retorna ao mesmo turno de Ataque. |
| Janela da Compra extra (trinca do Equipar) | 15 s, após a animação | Perde a compra. |
| Carta do Slot da Sorte ou da Compra extra | 15 s, com o turno parado | A especial vai ao cemitério. A numérica da Compra extra vai para a fileira com menos cartas (no empate, a Defesa); com as duas cheias, ao cemitério. |
| Turno | 30 s | Declara o ataque, se houver carta no Ataque. Senão, termina o turno. |
| Janela de reação | 8 s | Passa. |

Na primeira partida de uma sala por link, há mais tempo: 90 s para equipar, 20 s para a escolha da ordem e 60 s por turno. Da revanche em diante, e na busca, valem
os da tabela.

13.2. O treino contra o bot e o tutorial não têm relógio.

13.3. **Estouro:** deixar acabar o tempo do Equipar (tendo numéricas para pôr) ou do próprio turno conta 1 estouro. A escolha da
ordem e a janela de reação não contam.

13.4. **W.O.:** perde quem estoura o tempo **3 vezes seguidas** ou fica **mais de 1 minuto** fora da sala. Se os dois chegam a 3
estouros no mesmo passo, a partida é abandonada, sem vencedor.

## 14. Leituras confirmadas

Pontos que o motor tinha decidido sozinho e que o autor confirmou em 2026-11-15 ("ok" a cada um). Cada um diz onde está.

14.1. O Roubo cura quem rouba o valor **cheio**, mesmo quando o "nunca mata" corta o dano (desde 2026-11-16 o K não anula mais o
Roubo, 8.5)
(`actions/main.ts`, `steal`).

14.2. O Roubo **não abre** janela de reação (`actions/main.ts`, `steal`).

14.3. A Devastação **não vale** contra fileira vazia nem contra o escudo da Defesa Absoluta (`actions/main.ts`, `devastate`).

14.4. Na Devastação, Reflect contra Reflect: ela não acontece e **quem a lançou segue no turno** (`actions/reaction.ts`,
`cancelReflect`).

14.5. A Devastação refletida contra quem está no escudo da Defesa Absoluta: o Reflect é anulado e **ninguém perde nada**
(`actions/reaction.ts`, `closeReaction`).

14.6. A carta trocada no Equipar que sai da própria Defesa cura **depois** que as cartas novas entram (`actions/equip.ts`,
`resolveEquip`).
