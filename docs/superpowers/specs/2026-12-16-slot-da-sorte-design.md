# Slot da Sorte: a quina numérica e a roleta do cemitério

Pedido do autor em 2026-12-16. Quem completa uma **quina numérica** ganha um sorteio do cemitério, revelado numa roleta vertical, com a
tensão de um caça-níquel. A regra é nova: antes dela só existia a quadra (11.4), e a quinta carta igual "não soma de novo".

## Por quê

O autor quer que fechar uma quina seja um momento de conquista e de sorte. O jogador deve sentir, em ordem: conquista ao fechar a quina,
controle ao acionar o slot, euforia no giro rápido, tensão na desaceleração, alívio na revelação e satisfação ao ver o prêmio aplicado.
O oponente assiste ao mesmo giro, para dividir a expectativa.

## Metas, não metas e antimetas

- **Metas:** a regra na engine, determinística e reproduzível; a animação de cerca de 4 a 5 s após o clique, fluida no desktop e no
  celular; o giro sincronizado entre os dois jogadores; e o bônus visível enquanto a quina durar.
- **Não metas:** ensinar os bots a buscar quinas (eles só precisam saber usar a especial sorteada); arte raster nova; samples de áudio novos.
- **Antimetas:**
  - a animação decidir ou alterar o sorteio;
  - o slot parecer um cassino genérico ou neon;
  - a partida ficar parada além do necessário;
  - regressão nas regras atuais: replays antigos rodam pela regra antiga.

## A regra (texto para `docs/JOGO-DO-CORINGA-4.0.md`, seção nova 11.8)

1. **Quina:** 5 ou mais numéricas do **mesmo valor** na **mesma fileira**, de Ataque ou de Defesa, seguidas ou não. Toda quina também é
   uma quadra e mantém o bônus de quadra (11.4).
2. **Slot da Sorte:** cada quina **nova** abre um Slot. A engine sorteia, com chance igual para cada carta, uma entre as **numéricas do
   cemitério**. Se o **dono da quina** tiver um Mausoléu ativo, temporário ou permanente, as **especiais do cemitério** também entram no
   sorteio. O Mausoléu do oponente não conta.
3. **Numérica sorteada:**
   - sai do cemitério e fica **presa à quina**;
   - o valor dela soma na base da **fileira da quina**: no Ataque, antes do × (1 + J); na Defesa, antes do × 2 do Defender e do
     × (1 + Q);
   - fórmulas: ATK = (soma + bônus de quadra + prêmio do Slot) × (1 + J) e DEF = (soma + bônus de quadra + prêmio do Slot) × (2 se
     defendendo) × (1 + Q);
   - quando a quina se desfaz (a fileira fica com menos de 5 cartas daquele valor), a carta presa **volta ao cemitério** e o prêmio some;
   - a saída da carta presa **não cura**: ela não é carta da Fileira de Defesa.
4. **Especial sorteada:** é usada **na hora**, como a especial da Ressurreição S+ (11.5.3), e nunca vai para a mão:
   - **J ou Q** entram nos Bônus sem gastar o limite da iniciativa, e a quarta Q liga a Defesa Absoluta;
   - **K** vai à Guarda e abre a reação, podendo levar ao Juízo Final;
   - **Ás** oferece Armadilha ou Roubo comum, com os alvos de sempre;
   - **Selvagem** escolhe ser J, Q ou A;
   - sem espaço nos Bônus ou sem alvo para o Ás, a carta volta ao cemitério.
5. **O Slot não é coleta:**
   - funciona durante a trava de coleta (11.5) e não inicia nem renova a trava;
   - não conta para as três coletas do Mausoléu temporário e não zera essa contagem.
6. **Sem carta elegível no sorteio:** o Slot não abre, e a mesa avisa. A quina continua valendo como quadra.
7. **Ordem** (decisões do autor em 2026-12-16):
   - **o Slot sorteia ao fim da jogada que formou a quina**, nunca no meio dela. Na Ressurreição S+, a numérica e a especial escolhidas
     entram primeiro; só então o Slot sorteia, e a especial escolhida já não está no pool;
   - **na revelação do Equipar, todos os Slots resolvem antes de qualquer Ressurreição**: primeiro os de quem tem a iniciativa, depois
     os do outro, e só então as janelas da Ressurreição, na ordem de hoje;
   - duas quinas do mesmo jogador na mesma jogada abrem dois Slots em sequência: Ataque antes de Defesa;
   - cada sorteio acontece só quando o Slot anterior estiver resolvido, inclusive a especial dele, e o cemitério do segundo já reflete
     o primeiro;
   - **Slot na fila cuja quina se desfez antes do sorteio é cancelado**: não sorteia nada (ex.: o Ás do primeiro Slot rouba uma carta da
     quina que esperava o segundo);
   - uma quina nova formada pela especial de um Slot (ex.: o Roubo do Ás) entra no fim da fila e abre o próprio Slot.
8. **Uma quina por valor e fileira:** a sexta carta igual não abre outro Slot. A quina só abre um Slot novo depois de se desfazer e se
   formar de novo.

**Exemplo.** Você tem cinco 7 no Ataque (35, mais 7 da quadra = 42) e 2 J. O Slot sorteia um 9: ATK = (42 + 9) × 3 = **153**. O ataque
seguinte tira o 7 da frente e sobram quatro 7. A quina se desfaz, o 9 volta ao cemitério, e a quadra segue: ATK = (28 + 7) × 3 = 105.

## Abordagens consideradas

- **Sorteio na formação, GIRAR visual (escolhida pelo autor).**
  - A engine sorteia quando a quina se forma.
  - O botão GIRAR só inicia a animação. Sem clique em 5 s, gira sozinho.
  - Não há jogada nova para a numérica, e os bots não decidem nada além da especial.
- **GIRAR como jogada da partida (descartada).**
  - Pediria ação nova, prazo no servidor e decisão dos bots, com mais risco de regressão, sem ganho para o jogador.
- **Como o oponente acompanha o giro: sincronizado (escolhida pelo autor).**
  - O clique do dono manda um aviso pelo servidor, sem efeito nas regras.
  - A roleta do oponente começa junto.
  - O relógio da partida retoma quando a animação acaba.
  - A alternativa, em que o lado do oponente gira sozinho num momento fixo, deixaria o giro fora de sincronia e pararia a partida
    sempre pelo tempo máximo.
- **Visual em HTML/CSS com Motion sobre o esqueleto das cenas atuais (decisão minha).**
  - Three.js e canvas ficaram de fora: são pesados demais para uma roleta de cartas.
  - O esqueleto das cenas atuais já resolve pular, movimento reduzido e espectador.

## Engine (`packages/engine`)

- **Chave de regra:** `luckSlot` no `RulesConfig`, ligada no `DEFAULT_CONFIG`. Sem ela, como nos replays antigos, nada muda. Segue o
  caminho das regras 16 e 17.
- **Formação:**
  - `reevaluateQuads` (ou uma função irmã chamada nos mesmos lugares) detecta quinas novas e desfeitas, comparando as quinas atuais com
    as anteriores;
  - quina nova entra numa fila de Slots do jogador;
  - quina desfeita devolve a carta presa ao cemitério.
- **Sorteio:** usa `s.rng`, como o resto da engine. O pool é o cemitério no momento do sorteio, filtrado pela regra 2.
- **Estado novo, público:** prêmios presos por jogador, `{ row, value, card }[]`. Os dois veem tudo, como o cemitério.
- **Zona nova de carta (risco de regressão):**
  - a carta presa não está no monte, no cemitério, nas fileiras, na mão nem nos Bônus;
  - todo lugar que conta ou percorre as cartas da partida precisa conhecer essa zona: a conservação das cartas nos testes de
    propriedade do servidor e do sim, a reciclagem do cemitério em monte (2.4, a carta presa não é reciclada), as vistas, o replay e a
    determinização do Difícil.
- **Conta:** `attackBase` e `defenseBase` somam os prêmios da fileira. Isso propaga para `attackPower`, `defensePower`, a prévia
  (`preview.ts`), as vistas (`view.ts`) e os bots.
- **Especial que pede escolha (Ás e Selvagem):**
  - fase nova de decisão do dono, com a ação correspondente (nome sugerido `USE_LUCK_SPECIAL { wildAs?, aceAction? }`);
  - reusa a validação e a aplicação de `collectSpecial` da S+, mas com a carta já sorteada (o jogador não escolhe a carta);
  - ao terminar, a fase volta para onde estava: o turno de Ataque, com o tempo restante, ou a fila do Equipar e da Ressurreição;
  - **no tempo esgotado:** a especial volta ao cemitério.
- **J, Q, K e Ás sem alvo:** resolvem sem fase nova.
- **K sorteado:** abre a reação como a S+ já faz, guardando a janela suspensa.
- **Eventos novos** (nomes sugeridos):
  - `LuckSlotDrawn { player, row, value, card, pool }`, com `pool` = ids das cartas elegíveis, para a roleta mostrar as cartas reais;
  - `LuckSlotEmpty { player, row, value }`;
  - `LuckBonusLost { player, row, value, card }`;
  - o uso da especial reaproveita `SpecialResurrected` ou ganha um irmão `LuckSpecialUsed`, à escolha do construtor.
- **`RULES_VERSION` 18:**
  - regravar as partidas de referência e revisar o diff;
  - registrar o digest em `RULES_DIGESTS`;
  - dizer no commit qual regra mudou.
- **Testes:** formação e desfazimento da quina, Slot na fila cancelado, S+ que forma quina, pool com e sem Mausoléu (próprio e do oponente), cemitério vazio, durante a trava, as
  contas de ATK e DEF (com Defender e Fortaleza), duas quinas na mesma jogada, ordem com a Ressurreição, Ás com e sem alvo, Selvagem,
  K abrindo reação, tempo esgotado, e replay antigo sem a chave.

## Bots (`packages/sim`)

- O greedy e o Difícil decidem a especial do Slot com a mesma avaliação que já usam para a especial da S+.
- Não aprendem a buscar quinas (não meta).
- Mudou regra: `sim:dificil --recomecar` e `sim:calibrate`, com os relatórios no PR.
- **Risco:** se o portão do Difícil cair com a regra nova, o PR 1 cresceria com ajuste de bot. Nesse caso, o trabalho para e o autor
  decide, em vez de ajustar o bot por conta própria.

## Protocolo e servidor (`packages/protocol`, `packages/server`)

- **Folga de cena** (`scenes.ts`):
  - cada `LuckSlotDrawn` dá folga de `SLOT_INTRO_MS` + `SLOT_WAIT_MS` + `SLOT_SPIN_MS`, mais `SLOT_SPECIAL_EXTRA_MS` se a carta for
    especial. São cerca de 11,6 s por Slot no pior caso;
  - o teto da folga, para os passos com Slot, passa a ser a soma das folgas dos Slots mais o teto atual das outras cenas, como a fusão
    já tem um teto próprio.
- **Um GIRAR por Slot** (decisão do autor): com vários Slots no mesmo passo, cada um tem a própria roleta e o próprio GIRAR, do seu
  dono, em sequência. A abertura do segundo só começa quando o primeiro termina a entrega.
- **Mensagem nova do cliente:**
  - `spin { slot }`, com o índice do Slot no passo, sem efeito nas regras, aceita só do dono daquele Slot, uma vez, e só quando ele
    for o Slot da vez;
  - o servidor a repassa ao oponente;
  - o servidor encurta o relógio: o prazo e o `clockRunsFrom` passam a valer a partir de agora + `SLOT_SPIN_MS` (+ o extra da
    especial) + a folga dos Slots e das cenas que vierem depois no mesmo passo;
  - mensagem repetida ou tardia é ignorada.
- **Sem `spin` em 5 s**, ou com o dono desconectado: os dois clientes giram sozinhos, e a folga original já cobre.
- **No treino local** (sala local contra o Bot): o mesmo fluxo; o Bot "gira" depois de cerca de 1 s.
- **Replays:** giram sozinhos, sem botão.

## Web (`packages/web`)

### Visual

- **Linguagem:**
  - paleta original;
  - relicário ou portal de Mausoléu emoldurado em ouro envelhecido e pedra escura, com runas;
  - luzes de vela ou brasa na moldura, acendendo em sequência;
  - nada de neon nem de cassino;
  - feito em HTML, CSS e SVG, sem arte raster nova;
  - a referência de qualidade é a arte do Celestial.
- **Roleta vertical:**
  - uma carta grande no centro e frações da anterior e da seguinte em cima e embaixo;
  - as cartas da roleta são as do `pool` do evento, na aparência do deck da partida;
  - a ordem das cartas sai de uma semente do próprio evento, para os dois verem a mesma sequência terminando na carta sorteada.

### Sequência (dono da quina)

| Tempo | O que acontece |
|---|---|
| abertura (`SLOT_INTRO_MS`, cerca de 1,6 s) | As 5 cartas da quina acendem uma a uma (pulso dourado). Um feixe sai da quina para o centro, a mesa escurece, surge "SLOT DA SORTE" e a moldura abre como portal. |
| espera (`SLOT_WAIT_MS`, até 5 s, contados de quando o botão aparece) | Botão grande e pulsante "GIRAR". Sem clique, gira sozinho. |
| 0 s | Clique: o botão afunda, clique mecânico pesado, a moldura treme e o giro começa. |
| 0–1,2 s | Giro rápido, com desfoque de movimento. As luzes piscam em sequência, cada carta faz um clique curto e o som sobe. |
| 1,2–2,8 s | Desaceleração natural até avançar carta a carta, com intervalos crescentes. Batida grave de coração, demais sons mais baixos. |
| 2,8–3,1 s | Pausa de suspense, com a carta quase alinhada e silêncio breve. |
| 3,1–3,4 s | Passa um pouco do ponto, volta e assenta com um baque seco. |
| 3,4–4,0 s | A carta cresce, ganha brilho, partículas douradas e raios atrás. As luzes celebram. Fanfarra curta. |
| 4,0–5,0 s | Entrega: o número voa ao contador e conta até o novo valor com o "+X"; ou "USE AGORA!" e o voo da especial à zona de uso. |

`SLOT_SPIN_MS` vai do clique ao fim da entrega: 5,0 s para a numérica. Na especial, a câmera lenta soma cerca de 0,6 s
(`SLOT_SPECIAL_EXTRA_MS`). Fica dentro dos 4 a 5 s pedidos, com a especial um pouco acima.

- **Especial:** a revelação fica mais dramática, com câmera lenta breve, explosão violeta e dourada, runas girando, tremor leve e
  "CARTA ESPECIAL!". Depois aparece "USE AGORA!", e a carta vai direto à zona de uso: Bônus, Guarda, ou a escolha do Ás ou do Selvagem
  (a fase de decisão abre depois da cena).
- **Numérica:**
  - o número se solta como energia e voa ao contador da fileira (ATK, ou DEF para a quina da Defesa);
  - o contador sobe número a número e surge o selo "+X";
  - enquanto a quina durar, ela mantém uma aura dourada discreta e a carta presa fica visível junto dela;
  - quando a quina acaba, o prêmio se desfaz em partículas e o contador volta.
- **Oponente:**
  - vê tudo, sem o botão: no lugar dele, "{nome} vai girar…";
  - a roleta dele começa quando o `spin` chega, ou em 5 s.
- **Pular e acelerar:**
  - depois do clique, tocar na roleta pula para a revelação, e um segundo toque pula para a entrega;
  - vale só no aparelho de quem tocou e nunca muda o resultado;
  - o relógio da partida segue a folga do servidor, como nas outras cenas.
- **Movimento reduzido:**
  - sem giro, desfoque, tremor nem partículas;
  - a moldura aparece, o GIRAR continua, e a carta é revelada com um esmaecer curto (cerca de 1 s);
  - o contador muda direto, com o selo "+X".
- **Som:**
  - vozes novas no `synth.ts`: clique de alavanca, clique por carta, subida de tensão, coração, baque de trava, fanfarra e fanfarra
    especial;
  - respeitam o volume e o mudo atuais.
- **Vibração** (`navigator.vibrate`, quando existir; o iPhone não tem):
  - leve ao acionar, só para quem clicou;
  - pulsos leves na desaceleração e forte na especial, para os dois.
- **Textos:** regra nova nas cópias de regras e no guia, em pt-BR.

## Entrega em dois PRs

1. **Regra:**
   - engine, bots, `RULES_VERSION` 18, folga de cena, documento de regras;
   - exibição mínima na web: aviso do sorteio, carta presa e selo "+X" na fileira, e a fase de escolha do Ás e do Selvagem.
   - Sem animação de roleta e sem `spin`: a folga desse PR é a de um momento curto, perto de `SPECIAL_MOMENT_MS`.
2. **Animação:**
   - a roleta completa, o `spin` sincronizado no protocolo e no servidor, os sons e a vibração;
   - a folga do PR 1 dá lugar a `SLOT_WAIT_MS` + `SLOT_SPIN_MS`.

Cada PR em branch própria a partir da `main`, com `pnpm check` e o `e2e` verdes.

## Decisões que tomei sem perguntar (para o autor conferir)

- **Pular é só local e não encurta o relógio:**
  - quem pula vê a mesa parada até a folga acabar, como nas outras cenas;
  - encurtar exigiria outra mensagem ao servidor;
  - se o autor preferir, o pular pode mandar um aviso como o `spin`.
- A carta presa volta ao cemitério **sem curar**.
- O Slot não conta para as 3 coletas do Mausoléu temporário e não zera essa contagem.
- Funciona durante a trava de coleta e não a aplica.
- Cemitério sem carta elegível: o Slot não abre e não fica guardado para depois.
- Tempo esgotado na escolha do Ás ou do Selvagem: a carta volta ao cemitério.
- Duas quinas do mesmo jogador: Ataque antes de Defesa.
- A sexta carta igual não abre outro Slot.
- Cada carta do pool tem a mesma chance.
- Os bots não aprendem a buscar quinas.
- No treino, o Bot "gira" depois de cerca de 1 s.
- Visual em HTML, CSS e SVG, sem arte raster nova. Som sintetizado, sem samples. Vibração ausente no iPhone.

## Fica com o construtor

- Os nomes de tipos, eventos, fase e ação, e onde chamar a detecção da quina.
- A curva exata da desaceleração e os tempos finos dentro de 4 a 5 s.
- A disposição exata do selo "+X" e da carta presa em cada largura de tela.
