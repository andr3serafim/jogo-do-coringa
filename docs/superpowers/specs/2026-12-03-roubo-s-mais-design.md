# Roubo S+: design

Origem: o pedido do autor e as decisões dele de 2026-12-03 (1) a (10), mais as respostas da conversa de design do mesmo dia (D1 a D10
abaixo). **[R]** marca escolha minha (da revisão), que o autor pode corrigir. O visual da fusão sai das fotos de direções (§8), depois
desta spec.

## 1. Intenção

Uma jogada nova do Ás: **2 Ases da mão roubam um J ou uma Q da mesa do oponente**, que entra direto, equipada, nos Bônus de quem roubou.
O Roubo comum leva numéricas e mexe na vida; o Roubo S+ leva as especiais e mexe no multiplicador e nos estados absolutos dos dois lados.

## 2. A regra (o que o jogo faz)

Decisões do autor (2026-12-03):

1. **Não consome ação:** o J ou a Q roubados entram nos Bônus **sem contar no limite da iniciativa** (regra 10, 6.3). O turno segue.
2. **Quando:** só no seu turno de Ataque (fase principal). Nunca na janela de reação, nunca no Equipar nem na janela da Ressurreição.
3. **Não abre a janela de reação** do oponente (como o Roubo comum).
4. **Para onde:** o J sai dos Bônus de Ataque dele para os seus Bônus de Ataque; a Q sai dos Bônus de Defesa dele para os seus Bônus de
   Defesa. **O K não pode ser roubado** (nem a Guarda, nem as cartas de um Reflect).
5. **Selvagem:** entra como A (A + A, A + Selvagem ou Selvagem + Selvagem). Um Selvagem nos Bônus do oponente pode ser roubado e
   **mantém o papel** (o papel é o da zona, e a zona de destino é a do mesmo papel).
6. **Zona cheia:** com 4 J nos seus Bônus de Ataque, você não rouba J; com 4 Q nos de Defesa, não rouba Q (`buffLimit`).
7. **A carta roubada vira sua:** conta para o Ataque e para a Defesa Absoluta (a 4ª Q roubada liga o escudo, como no `playQ`), pode ser
   roubada de volta e, destruída, vai ao cemitério.
8. **O escudo da Defesa Absoluta do oponente bloqueia** o Roubo S+ (como Armadilha, Sacrifício, Roubo e Devastação). Na Fortaleza (depois
   do escudo, com os 4 Q), vale.
9. **Vida:** nenhum dano e nenhuma cura. Não mexe em `damageThisRound`.
10. **Bots:** os do treino usam a jogada.

Respostas da conversa de design:

- **D1. Posição:** a carta roubada entra no **fim** da zona, como a mais nova. (Ela é a última a sair no Ataque Absoluto, 9.1.)
- **D2. O toque:** é uma jogada a mais do Ás (e do Selvagem como A): toca o A, escolhe "Roubo S+", toca o J ou a Q do oponente (§5).
- **D3. O peso na tela:** jogada comum (sem cena nem carimbo), mas com a animação explícita dos Ases (§6).
- **D4. Textos do botão:** "Roubo S+"; a dica "2 Ases para roubar J ou Q"; no Selvagem, "como A: Roubo S+". Os demais textos como
  propostos (§7).
- **D5. Tutorial:** ganha dica própria (§7.5).
- **D6. Som:** como proposto (§6.3).
- **D7. Botão:** um botão só na barra; os J e as Q dele acendem juntos (§5).
- **D8. Prévia:** nenhuma ao apontar o alvo (§5).
- **D9. Salas abertas:** encerradas no deploy (`STATE_SCHEMA` 11, §4).
- **D10. Visual:** a direção (a) Lâmina (§8).
- **D11. Ritmo e golpe (o autor, em 3 rodadas de teste local):** na 1ª, achou rápida demais da fusão ao equipar e pediu luz na fusão e
  na viagem (2,8 s, com halo, raios, clarão, rastro e pulso dourados). Na 2ª, **reprovou a luz**: a fusão fica **sem luz** (só a borda de
  ouro e o selo, como na 1ª versão); a subida segue no ritmo de agora; a colisão é **acelerada** (0,25 s), num **arco** até a carta alvo
  (não mais reta), com a **mesa tremendo em intensidade moderada** e um **raio discreto** no ponto do golpe; **nenhum dourado** na
  viagem nem na chegada. Na 3ª, reprovou a fusão **lenta** e pediu outra sequência, mais fluida: os Ases **sobem** (não tão lento),
  **giram entre si 2 vezes** (muito rápido), **afastam** (não tão rápido) e **colidem** (rápido), com o **tremor moderado** na colisão; em
  seguida, o percurso em arco e o roubo, com **só o raio discreto** no golpe. Das 3 direções do giro, num protótipo animado
  (`2026-12-03-roubo-s-mais-direcoes/prototipo-fusao.html`: órbita, carrossel e pião), escolheu o **(b) Carrossel**: giram em volta de um
  eixo de pé, com profundidade. Total: **2,4 s** (§8.1).

Consequências aceitas pelo autor: roubar o 4º J do oponente desarma o Ataque Absoluto dele; roubar o 4º Q dele na Fortaleza desliga a
Fortaleza. Do lado de quem rouba (apresentadas e não contestadas): quem tem a iniciativa pode ganhar 2 J no mesmo turno (1 da mão e 1
roubado), e o 4º J roubado arma o Ataque Absoluto a tempo de atacar no mesmo turno.

### 2.1 Casos de borda (o que o motor faz)

- O 2º Ás é qualquer A ou Selvagem da mão, distinto do primeiro (`DUPLICATE_CARDS` se repetir).
- O oponente sem J (ou sem Q) nos Bônus: sem alvo daquele papel; não é "barrado", é falta de alvo (como hoje).
- O ladrão no próprio escudo: pode roubar (o escudo protege só o dono). Ele já tem 4 Q, então só rouba J.
- A 4ª Q roubada com o escudo de quem rouba desligado: o escudo liga (`AbsoluteDefenseStarted`), com a mesma regra do `playQ`: liga se a
  zona chega a `buffLimit` e o escudo está desligado.
- O oponente perde o 4º J ou o 4º Q: nada de evento; `absoluteAttackArmed` e `fullDefense` já se calculam pela contagem.
- Ordem de recusa (o motor e o botão apagado): **zona cheia antes do escudo [R]**, como no `buffBlock` ("os Bônus cheios vêm antes": o fim
  do escudo não abre a vaga).

### 2.2 Texto das regras (`docs/JOGO-DO-CORINGA-4.0.md`)

O autor pediu a seção 8; os combos da mão ficam na 10. **[R]** A regra entra como **10.3** (combo de 2 cartas da mão), e as listas que
citam as jogadas ganham o nome:

> 10.3. **Roubo S+ (A + A da mão, no seu turno):** leve **um J dos Bônus de Ataque** do oponente para o **fim** dos seus Bônus de Ataque, ou
> **uma Q dos Bônus de Defesa** dele para o fim dos seus Bônus de Defesa. Os 2 Ases vão para o cemitério.
> 1. Não conta no limite da iniciativa (6.3) e não abre janela de reação. Ninguém perde nem cura vida.
> 2. Com 4 J nos seus Bônus de Ataque, você não rouba J; com 4 Q nos de Defesa, não rouba Q. O K não pode ser roubado.
> 3. A carta roubada passa a ser sua: soma ao seu multiplicador, a 4ª Q liga o seu escudo (11.1) e o 4º J arma o seu Ataque Absoluto
>    (11.2). Ela pode ser roubada de volta.
> 4. O Selvagem faz o A. Um Selvagem roubado continua no mesmo papel.
> 5. Não vale contra quem está no **escudo da Defesa Absoluta**.
>
> **Exemplo.** Ele tem 4 J e você tem 2 J. Você joga A + A e rouba um J dele: ele fica com 3 J (o Ataque Absoluto dele se desfaz) e você
> com 3 J, sem gastar o seu J do turno.

- **6.3:** a lista das jogadas ganha "Roubo S+"; a frase do limite ganha "O J ou a Q do Roubo S+ não contam."
- **8.8** e **11.1** (o escudo): "Armadilha, Roubo, Roubo S+, Sacrifício e Devastação".
- **9.2:** "A carta que entra (pelo Equipar, pela Ressurreição, pelo Roubo ou pelo Roubo S+) vai para o fim."
- `RULES_SECTIONS` (`web/src/model/copy.ts`) segue o documento.

## 3. Abordagens consideradas

1. **Jogada do Ás, com alvo** (escolhida, D2): reaproveita a escolha de alvo, a lista de alvos e as zonas de soltar do arrastar
   (`carta:<id>`). Soltar o A sobre um J dele abre a escolha Armadilha × Roubo S+ (`resolvePlayDrop`, que já existe).
2. **Botão em "Outras jogadas"**, como a Devastação: a barra não escolhe alvo; seria tela nova.
3. **Cena própria** (carimbo "ROUBO S+"): recusada (D3); pediria cena nova no protocolo e arte de cena.

## 4. Motor (`packages/engine`)

- **Config:** chave nova `superSteal?: boolean`, `true` no `DEFAULT_CONFIG` e validada em `validateConfig`, como `stealBuffed`. Sem a
  chave (replays e estados de antes), o Roubo S+ não existe: `legalActions` não o lista e a ação é recusada (`INVALID_ACTION`).
- **Ação:** `{ type: 'SUPER_STEAL'; aceIds: [string, string]; targetId: string }`. O papel sai do alvo (J nos Bônus de Ataque, Q nos de
  Defesa); não há campo de destino.
- **Evento:** `{ type: 'BuffStolen'; player; from; card: SpecialCard; as: 'J' | 'Q'; aces: [SpecialCard, SpecialCard] }`. Público (os
  Ases vão ao cemitério, que é público).
- **Função** `superSteal` em `actions/main.ts`, chamada pelo `apply-action.ts` só na fase principal (`requireMain`). **Não reaproveita
  `playJ`/`playQ`**: eles chamam `initiativeBlocks` e marcam `turnBuffs`, o que quebraria a decisão 1. A ligação do escudo da 4ª Q sai do
  `playQ` para uma função comum (`startShieldIfFull`), que os dois chamam.
- **Ordem na função:** fase → chave da config → em qual zona dele está o alvo, sem tirá-lo (`INVALID_TARGET`; é ela que dá o papel) →
  a sua zona do mesmo papel cheia (`BUFF_LIMIT`) → escudo do oponente (`TARGET_PROTECTED`) → Ases distintos e na mão (`DUPLICATE_CARDS`,
  `CARD_NOT_IN_HAND`/`INVALID_CARD`). Então: os Ases saem da mão e vão ao cemitério, o alvo sai da zona dele e entra no fim da sua, o
  evento sai, e o escudo liga se for a 4ª Q. `turnBuffs` não muda. A fase continua `ATTACK_MAIN`. O código de recusa é o mesmo motivo que
  `blockedActions` dá.
- **Clique duplo [R]:** o mesmo Roubo S+ mandado duas vezes recebe a recusa do alvo (`INVALID_TARGET`: a carta já saiu dos Bônus dele),
  que vem antes dos Ases. Um teste fixa isso.
- **`legalActions` (`mainOptions`) [R]:** com a chave e sem escudo do oponente, **uma ação por alvo**: cada carta dos Bônus dele cuja zona
  de destino sua tem vaga, com **um par canônico de Ases, o de menos Selvagens** (A + A; sem 2 A, A + Selvagem; sem A, Selvagem +
  Selvagem). No máximo 8 ações. O motor aceita qualquer par válido (a decisão 5 vale), como no Roubo, que lista o Selvagem só sem A; a
  web já escolhe o de menos Selvagens.
- **`blockedActions`:** duas passagens.
  - **Zona cheia:** por papel, se a sua zona está cheia e ele tem alvo daquele papel, o Roubo S+ desse papel entra com `BUFF_LIMIT`, com
    ou sem o escudo dele.
  - **Escudo:** a passagem de hoje (o `legalActions` sem o escudo, filtrado por `SHIELDED`) já não lista o papel de zona cheia, então não
    o repete. O papel com vaga entra com `TARGET_PROTECTED`.
- **`no-play.ts`:** o A (ou o Selvagem) com o Roubo S+ legal tem jogada. Como a Armadilha já mira todo J e Q dele, nenhum motivo novo é
  esperado; a jogada entra em `singleCardIds` (os 2 Ases) para que a lista confira as duas cartas.
- **Versões:** `RULES_VERSION` 11 (as partidas de referência são regravadas com os bots novos, revisadas antes do `-u`, e o digest entra em
  `RULES_DIGESTS`). `PROTOCOL_VERSION` 6 (ação e evento novos). `STATE_SCHEMA` 11 (D9): a forma do estado é a mesma, mas, como nas
  regras 8 e 9, as salas abertas no deploy são encerradas, para ninguém seguir numa partida sem o Roubo S+ com a ajuda já falando dele.

## 5. O toque na mesa (`packages/web`)

```
Mão: [A♠] [A♥] [K♣]   →  toca o A♠
Jogadas do A:  Armadilha · Roubo → Ataque · Roubo → Defesa · Roubo S+
Roubo S+  →  os J e as Q que podem ser alvo acendem nos Bônus dele  →  toca o J♦
```

- **Um botão só (D7):** `plays.ts` dá ao A e ao Selvagem uma jogada `SUPER_STEAL`, com a lista de alvos: os J e as Q dele cujo papel
  tem vaga nos seus Bônus. O 2º Ás é escolhido sozinho: **primeiro um A de verdade, o Selvagem só se faltar** (`fewestWilds`).
- Com uma zona sua cheia e a outra com vaga, o botão segue valendo e só os alvos do papel com vaga acendem (os do papel cheio não
  acendem, sem aviso).
- `roleKey` do Roubo S+ ordena os papéis dos 2 Ases (como o `DISCARD`), para A + Selvagem e Selvagem + A casarem.
- **Barrado por regra** (PR #40): o botão fica apagado só quando nenhum papel serve. `blockedPlays` passa a usar o **motivo que o
  motor dá** (`BlockedAction.reason`), em vez de deduzir só para `PLAY_J`/`PLAY_Q` (hoje o resto cai em `TARGET_PROTECTED`, o que
  explicaria a zona cheia como escudo); com a jogada valendo, as barradas da mesma chave não aparecem. O motivo do botão apagado:
  - todo papel com alvo tem a sua zona cheia: `BUFF_LIMIT` (§7.1);
  - senão, o escudo dele: `TARGET_PROTECTED`.
  - `roleOfBlocked` (`ActionBar.tsx`) passa a tirar o papel do Roubo S+ da zona do alvo.
- **Sem prévia (D8):** ao apontar um alvo, a lista só nomeia a carta (`targetText`); a prévia da Armadilha (`brokenEffectText`) não
  aparece para o Roubo S+.
- O arrastar não muda: os alvos já são zonas `carta:<id>`. Soltar o A sobre um J dele abre a escolha Armadilha × Roubo S+.
- O ícone do botão sai das fotos (§8).

## 6. A animação e o som

### 6.1 A sequência (D3, nos dois lados)

1. Os 2 Ases **sobem** da mão de quem rouba (do oponente: saem dos versos e viram).
2. **Juntam-se e viram um só** (a fusão).
3. O Ás fundido **voa e colide** com o J ou a Q roubados, nos Bônus da vítima.
4. A carta roubada **atravessa a mesa** e entra no **fim** dos Bônus de quem roubou, equipada.
5. O Ás fundido vai ao cemitério (os 2 Ases ficam no topo dele).

Quando a vítima é você, a placa do momento (título e consequência, §7.3) aparece como nas especiais do oponente hoje. A aparência da
fusão, da colisão e do ícone fica para as fotos (§8).

**Limites (invioláveis da web):** sem inversão de tela nem clarão; o raio do golpe são traços finos cor de papel com o contorno de tinta,
em volta da carta alvo, nunca a tela, e o tremor é deslocamento, não luz (D11, §8.1). Com movimento reduzido, nada voa, gira, treme nem
estala: os Ases somem da mão e a carta aparece no destino, sem voo.

### 6.2 O relógio

A animação do Roubo S+ é mais longa que a de uma especial comum. **[R]** O `BuffStolen` entra nos **momentos** de hoje
(`momentPlayer` em `protocol/src/scenes.ts`), com **duração própria**, `SUPER_STEAL_MS`, no lugar de `SPECIAL_MOMENT_MS.first/next`, e
no `MOMENT_TAIL_PLAYS` (ele leva uma carta no impacto). Assim o relógio segue a conta que já existe:

- a vítima: a folga do momento (`momentsMs` em `stepAllowanceMs`) e a placa (§7.3);
- quem rouba: online, a jogada dele já segura o tempo do momento que o oponente vê (`holdOwnMoments` em `timeline.ts`), e a animação dele
  roda nesse tempo.

O valor sai da animação escolhida e fica no protocolo, nunca só na web: **2 400 ms** (D11; a 1ª versão tinha 1 800 e a 1ª rodada do D11, 2 800).

### 6.3 O som (D6)

- O "sopro" de hoje (`carta`) quando os Ases saem da mão.
- **Um som novo, curto, na fusão** (`fusao`, no `synth.ts`).
- O "pouso" de hoje (`pouso`) quando a carta roubada entra nos Bônus.

## 7. Textos

### 7.1 O botão (D4)

- Nome: **"Roubo S+"**. Dica (o `title` e o `sr-only`): **"2 Ases para roubar J ou Q"**. No Selvagem: **"como A: Roubo S+"**.
- Os alvos na lista: o texto de hoje (`targetText`), "J♦ (Bônus de ataque)".
- Barrado pela zona cheia: "Seus Bônus de ataque já têm 4 J" / "Seus Bônus de defesa já têm 4 Q"; ele tem J e Q e as duas zonas estão
  cheias: "Seus Bônus já têm 4 J e 4 Q". Pelo escudo: o texto de hoje.

### 7.2 Faixa e histórico

- "Duda roubou o seu J♦ com o Roubo S+" (a vítima é você).
- "Você roubou o J♦ de Duda com o Roubo S+" (você roubou).
- No histórico, a mesma frase.

### 7.3 A placa do momento (a vítima é você)

- Título: "Duda rouba o seu J♦ com o Roubo S+".
- Consequência, nesta ordem de prioridade:
  - J, e você tinha 4: "o seu Ataque Absoluto se desfaz";
  - J: "o seu Ataque cai para N";
  - Q, e você tinha 4 (Fortaleza): "a sua Fortaleza cai";
  - Q: "a sua Defesa cai para N".

### 7.4 O terminal (`sim/src/play`)

`text.ts` mostra a jogada e o evento com as mesmas palavras ("Roubo S+"). O `board.ts` só desenha a mesa e não muda.

### 7.5 A dica do tutorial (D5)

Id `superSteal`, zona `hand`, quando o motor lista o Roubo S+ no seu turno. **[R]** Texto: "Roubo S+: com 2 A na mão (o Selvagem vale como
A), você rouba um J ou uma Q do oponente, que entra nos seus Bônus sem contar no limite da iniciativa. Toque no A, escolha o Roubo S+ e
toque no J ou na Q dele." O tutorial roda com semente fixa; se a jogada não aparecer nele, a dica só aparece no treino, quando acontecer.

## 8. O visual (escolhido: (a) Lâmina, D10)

Como nas pastas `*-direcoes`: 3 direções desenhadas por cima da mesa de hoje, numa partida onde o Roubo S+ cabe, em **PC e celular**,
cada uma em 3 quadros (subir, fundir, colidir), mais o ícone do botão. Pasta `2026-12-03-roubo-s-mais-direcoes/` (no git, como as
anteriores: `fotos.mjs` e `prancha.mjs` refazem as fotos sobre o golden `random-0`, passo 112). Candidatas:

- **(a) Lâmina:** os 2 Ases deslizam lado a lado, encaixam e viram uma carta só com um selo "S+" de ouro, que voa reto e bate.
- **(b) Leque que fecha:** os 2 Ases abrem em leque, fecham numa carta só, dão meia volta e disparam.
- **(c) Carimbo:** os 2 Ases empilham, um aro de ouro fecha em volta (a fusão) e a carta cai sobre o alvo como um carimbo.

**O autor escolheu a (a) Lâmina** (D10). O que a implementação segue, pelos quadros `pc-a-*` e `celular-a-*`:

1. **Subir:** os 2 Ases saem da mão retos, lado a lado, acima dela; o lugar deles na mão fica vazio.
2. **Fundir:** eles deslizam um para o outro até se sobreporem pela metade e viram uma carta só, com borda de ouro, e o selo "S+" (disco de
   tinta, aro e letras de ouro) aparece no canto de cima.
3. **Colidir:** a carta única, com o selo, voa reta até o alvo, com 3 linhas de velocidade de ouro atrás; no impacto, traços curtos de
   papel em volta do ponto do golpe, e o alvo dá um tranco na direção do destino.
4. **Pousar:** o alvo atravessa a mesa e entra no fim dos Bônus de quem roubou; a carta fundida vai ao cemitério.

- **Ícone do botão:** duas cartas A lado a lado, sobrepostas, com o selo S+ no canto (`icones.png`, (a)).
- Só `translate`/`scale`/`opacity`, a ordem de cima no carrossel (`z-index`) e cor de borda; sem inversão de tela. Com movimento reduzido,
  nada voa, gira, treme nem estala (§6.1).

### 8.1 Ritmo e golpe (D11)

As fases, em ms desde o começo da batida (soma: `SUPER_STEAL_MS` = 2 400):

| Fase | ms | O que se vê |
| --- | --- | --- |
| Subir | 420 | Os 2 Ases saem da mão, lado a lado (a mola da mesa, `landAfterMs`). |
| Girar 2× | 360 | O Carrossel: 2 voltas em volta de um eixo de pé; o da frente cresce (+24%) e fica por cima, o de trás encolhe e passa atrás. |
| Afastar | 280 | Abrem para os lados, freando. |
| Colidir | 110 | Correm um para o outro, acelerando. No encontro, o segundo some no primeiro, que bate (um soco de escala) e ganha a borda de ouro e o selo S+, sem luz; os campos tremem (6 px, morrendo até parar em 300 ms, o tremor das cenas). |
| Pausa | 120 | O selo assenta. |
| Golpe | 250 | A carta fundida voa em arco até o alvo, acelerando até bater; no impacto, o raio estala em volta da carta (~180 ms). Nada treme. |
| Viagem | 800 | A carta roubada (a de verdade) atravessa a mesa num voo contínuo, sem efeito; o Ás fundido vai ao cemitério. |
| Folga | 60 | A carta encaixa nos Bônus de quem roubou e o pouso soa. |

- **Fotossensibilidade:** nada clareia; o raio são 3 traços finos em volta da carta alvo (o desenho tem 1,8 vez a altura dela), uma subida
  e uma descida, nunca a tela. Nem giro, tremor ou raio com movimento reduzido.
- **O raio por fora da carta (3ª rodada):** o da 2ª saía de dentro da carta, papel sobre papel, e só aparecia no celular, quando caía no
  fundo escuro. Agora os traços começam fora da borda e têm o contorno de tinta.
- **Decisões minhas na 3ª rodada (o autor deu os adjetivos; os números são meus, vistos por ele no protótipo):** subir 420, girar 360,
  afastar 280, colidir 110, pausa 120; o total segue 2,4 s. A pausa é minha (ele disse "em seguida") e pode ir a zero.
- **Decisões minhas na 2ª rodada (o autor não respondeu a estas, e pode mudá-las no teste):** o raio é de traços em ziguezague cor de
  papel (não de ouro, que ele reprovou, e não um clarão); a fusão segue com 0,8 s; o tremor é o das cenas (o mesmo `shakeFrames` do
  Reflexo, que começa em 6 px e morre), o que dá a intensidade moderada pedida.

## 9. Bots e simulador (`packages/sim`)

- `greedy.ts`, `eval.ts` e `hard.ts` passam a avaliar o Roubo S+ (o ganho de multiplicador seu, a perda do oponente e os estados absolutos
  dos dois lados), pelo mesmo caminho das outras jogadas.
- `metrics.ts` conta a jogada.
- Depois do código: `pnpm sim:dificil --recomecar` (a regra mudou) e `pnpm sim:calibrate`.

## 10. Testes

- **Motor:** um teste por decisão (1 a 9) e por caso de borda de §2.1, mais a compatibilidade (config sem a chave: não lista e recusa).
- **Protocolo:** o Zod aceita a ação; `stepAllowanceMs` conta `SUPER_STEAL_MS`.
- **Web:** `plays.ts` (as jogadas por papel, o 2º Ás, `roleKey`, o motivo barrado), os textos (§7) e a sequência da animação.
- **E2E:** os de hoje verdes.

### 10.1 Impacto medido (passo com portão, logo depois do motor e dos bots, antes da web)

Os bots novos jogam o Roubo S+, então partidas fixas podem mudar. Antes de qualquer trabalho na web, rodo e relato:

- **Partidas de referência:** quais mudam (e se o vencedor muda). São regravadas e revisadas antes do `-u`.
- **Tutorial (`TUTORIAL_SEED`):** se a abertura muda. **Se mudar, paro e pergunto ao autor** antes de seguir (é conteúdo autoral).
- **E2E (`e2e2631-1`):** se só passos dos E2E mudam, ajusto os testes à partida nova.

## 11. Onde mexe (conferido no código em 2026-12-03)

- **Motor:** `types.ts` (config, ação, evento), `config.ts`, `actions/main.ts`, `apply-action.ts`, `legal-actions.ts`,
  `blocked-actions.ts`, `no-play.ts`, `version.ts`, `index.ts`; `test/rules-version.test.ts` e as partidas de referência.
- **Protocolo:** `schemas.ts` (o Zod da ação), `scenes.ts` (`momentPlayer`, `SUPER_STEAL_MS`, `MOMENT_TAIL_PLAYS`), `constants.ts`
  (`PROTOCOL_VERSION`).
- **Simulador:** `bots/greedy.ts`, `bots/eval.ts`, `bots/hard.ts`, `metrics.ts`, `play/text.ts` (o terminal escolhe numa lista
  numerada: só o texto da jogada e do evento). `experiments/e3.ts` e `scripts/continuar-fixture.ts` citam o Roubo
  comum e não mudam.
- **Web:** `model/plays.ts`, `model/copy.ts` (textos e `RULES_SECTIONS`), `model/blocked-copy.ts`, `model/effects.ts` (faixa e placa),
  `model/timeline.ts`, `model/table-motion.ts` (os 2 Ases saindo, a carta saindo dos Bônus dele e entrando nos seus), `model/sound.ts`,
  `sound/synth.ts` (o som da fusão), `model/tutorial.ts` e `model/tutorial-copy.ts`, `ui/anim/Moment.tsx` (ou uma camada própria da
  fusão), `ui/table/PlayArt.tsx` (o ícone).
- **Servidor:** `src/core/timers.ts` (`STATE_SCHEMA` 11).
- **Documento:** `docs/JOGO-DO-CORINGA-4.0.md` (§2.2).

## 12. Fora do escopo

- Roubar K, numéricas ou cartas de Reflect com o Roubo S+.
- Usar o Roubo S+ fora da fase principal.
- Mudar o Roubo comum, a Armadilha ou o limite da iniciativa.
