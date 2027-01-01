# Os cinco efeitos: Veneno, Morte, Silêncio, Congelamento e Purificação

Pedido do autor, 2026-12-30; regra aprovada por ele em 2026-12-31, e as artes também. Chave `effects` da configuração, ligada no padrão pelas regras 28.

## A regra

| Par da mão | Efeito | Em quem | Duração |
| --- | --- | --- | --- |
| A + J | **Veneno:** perde 50 de vida por rodada | oponente | 3 rodadas |
| K + J | **Morte:** −1 por rodada em cada numérica das duas fileiras | oponente | 5 rodadas |
| K + Q | **Silêncio:** sem combos e sem Absolutos | oponente | 2 turnos dele |
| A + Q | **Congelamento:** uma fileira fica retida e protegida | quem lança | 3 rodadas |
| A + K | **Purificação:** tira os efeitos ruins | quem lança | na hora |

K + K e Q + Q seguem livres.

### O que vale para todos

- Lançam-se no próprio turno da rodada de Ataque, antes de atacar. As duas cartas vão ao cemitério. "Rodada" é sempre a de **Ataque**.
- Lançar de novo um efeito ativo **renova o prazo** e não soma. Efeitos diferentes convivem.
- O **escudo** da Defesa Absoluta barra Veneno, Morte e Silêncio. O que já estava ativo continua.
- Não há janela de reação, e o Reflect não responde: a saída é a Purificação.
- O J e a Q do par não contam no limite da iniciativa. O **Selvagem** faz o A, o J ou a Q, nunca o K.

### Veneno

Tira 50 no começo de cada uma das 3 rodadas de Ataque seguintes. O K não segura, a vida para em 1 e o dano não conta para a iniciativa.

### Morte

- No começo de cada uma das 5 rodadas de Ataque seguintes, cada numérica das duas fileiras perde 1, também as que entraram depois.
- A que chega a 0 vai ao cemitério, sem cura, e volta lá ao valor da face. Quando o efeito acaba, as outras ficam com o valor que têm.
- A trinca, a quadra ou a quina nascida da queda não dá prêmio. A que cai inteira é a mesma, com o valor menor, e guarda o prêmio do Slot da Sorte.
- A carta roubada vai com o valor de agora.

### Silêncio

- **Travados:** todo combo de 2 cartas ou mais, no turno e na reação (Reflect, Reflect contra Reflect, Devastação, Roubo S+, a fusão de três Ases, Veneno,
  Morte, Silêncio e Congelamento), e os dois Absolutos.
- **Livres:** Ás, J, Q, K (um ou vários), Sacrifício, Juízo Final, Purificação, Ressurreição, Compra extra e Slot.
- Com 4 J, o ataque é o comum: ×5, e 1 K segura. O Ataque Absoluto continua armado. A 4ª Q entra, e o escudo liga quando o Silêncio acabar, se as 4
  ainda estiverem lá. O Roubo de vida e a Fortaleza que já valiam continuam.
- Conta no fim de cada turno de quem o sofre. Defender conta como turno, menos na rodada em que ele já tinha escolhido Defender quando o Silêncio
  chegou: são sempre 2 turnos inteiros.

### Congelamento

- Vale para uma fileira de quem lança, também vazia, por 3 rodadas, contando a atual. As duas podem congelar, com dois pares, cada uma com o seu prazo.
- Nenhuma carta sai dela: nem a da frente depois do ataque (que assim não cura), nem por Devastação ou Roubo, nem pela própria Devastação devolvida pelo
  Reflect. As especiais do dono seguem expostas à Armadilha, ao Sacrifício e ao Roubo S+.
- **Cheia**, a carta nova vai para a outra. Com a outra cheia e solta, entra no lugar da última dela (no Equipar, ou descarta). Com as duas congeladas e
  cheias, vai ao cemitério.
- O gelo não protege da Morte: a carta que chega a 0 fica, valendo 0, e sai quando ele acabar.

### Purificação

Tira o Veneno, a Morte e o Silêncio de uma vez, também em silêncio. Só vale com algum deles ativo. O que já aconteceu fica: a vida perdida e os valores. O
gelo do oponente não é com ela.

## Onde mora

- Motor: `effects.ts` (o par, o lançamento, os prazos). O estado é `PlayerState.effects`, à vista dos dois, e só existe com algum efeito ativo; a carta que
  caiu guarda o valor da face em `printed`. Ação `CAST_EFFECT`, com `cardIds` na ordem de `EFFECT_PAIR`.
- A ordem do tempo: no começo do Ataque, o Veneno dos dois, depois a Morte e só então a escolha da ordem; no fim do turno, o Silêncio; no fim da rodada, o
  gelo.
- Sem a chave, o jogo é o de antes. Salas em andamento e replays guardam a configuração deles.
- A interface não decide regra: pergunta a `legalActions` e a `blockedActions` (motivo novo, `SILENCED`).

## Decisões de quem joga com ela

- **O tutorial fica sem efeitos:** o 2º Equipar dele dá A + J, e o botão do Veneno apareceria no meio da lição do Ás.
- **A primeira partida por link também, quando um dos dois nunca jogou:** o navegador dele o diz ao criar ou entrar (`novice`), e a revanche já tem os
  efeitos.
- **A contagem de feitos começou no dia em que os efeitos ligaram** (`feats.ts`). Nenhuma conquista nova por ora.

## Equilíbrio medido

Bot Médio que simula 24 futuros antes de lançar, contra o mesmo bot sem efeitos: quem tem os cinco vence 52,4% ± 3,1, e cada um sozinho fica entre 48,9%
e 51,6%. A partida mediana segue em 29 rodadas. Lançar sempre que dá perde: a Morte à toa cai para 47,2% ± 1,6. O risco é o contrário, serem pouco usados;
o primeiro número a mexer seria o Veneno (75 por rodada: 53,5% ± 4,9).
