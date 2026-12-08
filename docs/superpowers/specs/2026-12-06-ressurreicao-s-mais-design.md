# Ressurreição S+ e Mausoléu

**Status** — visual aprovado em 2026-12-06. Regras atualizadas pelas respostas de 2026-12-07. Implementação autorizada em tarefas, com revisão do Advisor em cada etapa.

**Revisão solicitada em 2026-12-07** — a fusão passa a ser direta, sem modal de confirmação. A escolha da especial ocorre depois da ativação/animação. O Mausoléu perde a contagem visível e fica centralizado na altura da faixa, ao lado do Monte, conforme esclarecimento do autor. A pilha bloqueada explica a trava em balão e não permite consulta de cartas.

**Respostas de 2026-12-07 (tarde)** — posse, contagem e trava passam a ser de cada jogador: o Mausoléu de um não afeta o outro. A pilha aparece como Mausoléu só para o dono; quem não é dono vê o Cemitério e o ícone do Mausoléu no campo do dono. A especial imediata da fusão não inicia nem conta na trava. A transformação deixa o efeito elástico e passa a uma evolução: a lápide brilha e se transforma na cripta. Entram o selo de cadeado na pilha bloqueada, o medalhão em SVG, a órbita sem colidir com as faixas e o rastro mais visível. A regra 13 nunca chegou à `main`, então a revisão não guarda compatibilidade com ela.

## 1. Objetivo

Dar à Ressurreição uma oportunidade no turno em que é concedida e tornar o cemitério uma disputa entre os jogadores. O bônus da quadra vale enquanto ela existir na fileira, inclusive quando a oportunidade de coleta se perde.

## 2. Regras decididas pelo autor em 2026-12-07

- Cada quadra nova concede uma oportunidade no mesmo turno. No Equipar, a janela continua após a revelação, com a iniciativa primeiro. Passe, timeout, falta de alvo ou trava encerram a oportunidade, e o bônus da quadra permanece enquanto ela existir.
- A coleta normal leva uma numérica. A terceira coleta normal concluída ativa um Mausoléu temporário e permite coletar também uma especial na mesma resolução, antes de aplicar a trava de quem coletou.
- Cada dono de Mausoléu pode coletar uma numérica **e** uma especial por quadra própria. Quem estiver sem Mausoléu conserva a oportunidade numérica. Com temporário e permanente de donos diferentes, cada um tem a coleta dupla nas próprias quadras, sujeito à própria trava. Se faltar carta para coletar, perde-se a chance correspondente.
- A fusão de três Ases ativa diretamente um Mausoléu permanente, sem confirmação anterior. Depois da animação, oferece uma oportunidade exclusiva de recolher uma especial. Não permite numérica nessa oportunidade, mesmo que já exista uma Ressurreição por quadra. Depois, cada quadra dá a coleta dupla.
- O Selvagem vale como Ás. Os três Ases gastos vão ao cemitério e ficam disponíveis para a coleta imediata.
- As especiais coletadas são equipadas imediatamente. Se faltar espaço, voltam ao cemitério e a S+ é consumida como usada e inicia a trava, inclusive quando nenhuma numérica foi coletada. O Ás coletado é usado imediatamente, sem ir para a mão nem ficar para reação. J/Q entram sem gastar o limite da iniciativa e ativam os efeitos normais dos Bônus. K abre reação e pode completar Exódia. O fluxo imediato de A/Selvagem está na seção 3.
- A trava após Ressurreição ou Ressurreição S+ é **só de quem coletou** e dura **três rodadas mostradas na mesa**, incluindo Equipar e Ataque. Coleta na rodada 10 bloqueia de imediato a 10 e as rodadas 11–13, e libera no início da 14. A numérica e a especial da mesma oportunidade devem ser resolvidas juntas antes de aplicar a trava.
- Qualquer ativação de Mausoléu zera a contagem de coletas numéricas apenas de quem ativou. A contagem de cada jogador fica parada só enquanto ele é dono de um Mausoléu, temporário ou permanente; o Mausoléu do adversário não a afeta. Quem perde o permanente para uma fusão do adversário volta a contar de onde parou.
- O Mausoléu de fusão permanece até o fim da partida, sujeito à fusão mais recente, que prevalece sobre a anterior.
- O Mausoléu por três coletas é temporário e expira ao terminar uma rodada de Ataque completa, depois dos turnos dos dois jogadores. Se nasce no Equipar, permanece até terminar a rodada de Ataque seguinte. Cada jogador pode ter o próprio temporário; eles coexistem entre si e com o permanente, cada um com a sua expiração. Uma fusão substitui apenas o permanente anterior.
- A direção aprovada é a **Cripta Celestial sem inscrição**, com a carta do topo e sem contagem visível na fachada. O total permanece no nome acessível. A contagem visível do Cemitério permanece. A sequência aprovada inclui o clarão reforçado, feixe branco e azul e a pausa iluminada antes da transformação.

## 3. Fluxos imediatos confirmados

- Ás coletado oferece Armadilha ou Roubo comum imediatamente, inclusive na janela após o Equipar, com os alvos usuais. Sem alvo, volta ao cemitério e a oportunidade é consumida.
- Selvagem coletado permite escolher J, Q ou A. Como A, usa o mesmo fluxo imediato.
- Fusão durante bloqueio instala o permanente e **libera a especial apesar da trava**. Essa coleta imediata não inicia, não renova e não conta na trava, nem apaga direitos de quadra.
- O botão de fusão envia a jogada imediatamente. Se houver mais de uma composição de Ases e Selvagens disponível para a carta selecionada, a barra oferece as composições como ações diretas, sem acrescentar confirmação.
- A oportunidade posterior reutiliza a janela de Ressurreição, identificada pela origem da fusão. Só oferece especiais legais, sem seção numérica nem consulta irrestrita da pilha. A escolha completa da carta/papel/alvo é enviada diretamente. Passe ou timeout perde a oportunidade e retorna ao mesmo turno de Ataque, preservando o saldo e os bônus de iniciativa já utilizados. Os direitos de quadra anteriores não são apagados pela escolha da fusão, seja coleta ou dispensa.
- Decisão de implementação: reutilizar os 15 segundos da janela existente, contados após os 4.060 ms da animação. O saldo do Ataque fica pausado; a passagem por reação de K conserva a mesma continuação e verifica Exódia normalmente. Uma folga visual anterior não é convertida em saldo adicional de decisão.
- Se a decisão chegar antes do fim da animação, o servidor confirma o recebimento e retém a primeira escolha legal até esse piso, sem publicar a especial ou cortar a cena do outro jogador. Reenvio não duplica o efeito. A reconexão informa somente ao dono que a escolha já foi recebida; alarmes atrasados aplicam a escolha antes de descartar o timeout da época anterior.
- A pilha fica em preto e branco, com o selo de cadeado, somente quando **quem olha** está sob a própria trava. Ao clicar, tocar ou usar Enter na pilha bloqueada, somente o balão padrão explica até qual rodada dura a trava. Não abrir nem manter a listagem de consulta, tanto no Cemitério quanto no Mausoléu, inclusive no replay. A oportunidade especial concedida pela fusão continua disponível pelo painel próprio, conforme a exceção já aprovada.
- As respostas de 2026-12-07 encerram as dúvidas de regra levantadas na revisão.
## 4. O jogo de hoje e as garantias da mudança

- O motor concede uma Ressurreição ao detectar quadra nova em `quads.ts`. Hoje, o direito fica guardado enquanto a quadra existir, com garantia mínima em rodadas. `actions/resurrection.ts` abre a janela do Equipar e `legal-actions.ts` lista a jogada na fase principal. O painel do Equipar oferece “Guardar”.
- `resurrectionRows` define as fileiras elegíveis. Uma numérica entra no fim de uma fileira com vaga. Com ambas cheias, a troca da última segue o limite e a proteção atual da quadra. A cura passiva se aplica quando a troca válida tira a última carta da Defesa.
- O cemitério é uma pilha pública compartilhada, sem histórico de dono por carta. O motor decide posse, elegibilidade e prazo da trava. Treino, online e replay usam eventos e visões do motor para apresentar a jogada na perspectiva de cada jogador.
- Uma recusa deixa o estado intacto. Um reenvio da mesma jogada preserva o efeito único da primeira resolução válida. Cada carta termina em uma única zona, a trava tem uma única expiração e o progresso aumenta só na coleta concluída.
- Replays antigos conservam a configuração completa gravada; os da `main` vão até a regra 12 e não têm `resurrectSameTurn`. A regra 13 ficou só nesta branch e não é mantida: com `resurrectSameTurn`, a fusão é sempre sem especial embutida, seguida da escolha na janela, e posse, contagem e trava são por jogador. A revisão usa regras 14, protocolo 8 e esquema de estado 14. Na publicação, vale a política existente de `RoomCore.reconcile`: uma sala persistida com outro esquema é encerrada com “sala reiniciada” e removida, sem migrar uma partida em andamento. O deploy continua manual pelo autor.

## 5. Abordagem de implementação

Centralizar janela, elegibilidade e trava no motor, com um estado compartilhado das posses temporária e permanente e uma única pilha de cemitério. A web usa jogadas legais e motivos de bloqueio do motor. A coleta por quadra resolve numérica e especial na mesma transação, aplicando progresso e trava após o lote; a terceira coleta precisa da numérica para dar acesso à especial. A fusão paga os Ases e transfere a posse permanente na primeira ação. A especial é resolvida numa segunda ação, dentro da janela exclusiva posterior.

A abordagem de criar uma pilha própria de Mausoléu exigiria migrar cartas a cada transferência e sincronizar a reciclagem com duas fontes de alvos. A pilha existente preserva ordem, consultas e destinos das animações.

## 6. Aparência e interação

### Estado permanente

Para o dono, a **Cripta Celestial** substitui a lápide na âncora atual da faixa central; quem não é dono continua vendo a lápide do Cemitério, com a contagem. A fachada baixa de pedra cinza-ardósia tem contorno escuro, frontão triangular, estrela desenhada em SVG no medalhão e portões em arco com filetes dourados. A fachada fica **sem inscrição nem contagem visível**. A carta do topo mantém leitura e área de toque. A fachada e a carta ficam centralizadas na altura da faixa, com folgas equilibradas, mantendo a posição ao lado do Monte. O ícone de Mausoléu fica na coluna de estados do campo do dono e aparece para os dois jogadores, como os demais estados. A dica informa modalidade, coleta dupla e a trava daquele jogador. Durante o bloqueio de quem olha, apresentar a pilha em preto e branco, com o selo de cadeado; o prazo é explicado pelo balão padrão, sem linha fixa abaixo da arte. A consulta fica indisponível enquanto houver trava.

Para numéricas, a janela mantém a escolha de carta e fileira, com a prévia atual. A especial é equipada na mesma resolução da coleta, com destino definido por seu papel e descarte de volta quando a zona estiver cheia. Ao encerrar a escolha, o foco volta à mesa. A consulta da pilha mantém sua função de leitura.

### Fusão aprovada

A referência visual está preservada no [protótipo aprovado](2026-12-06-ressurreicao-s-mais-direcoes/prototipo-aprovado.html).

| Tempo desde o início | O que aparece |
| --- | --- |
| 0 a 700 ms | Os três Ases sobem da mão para um ponto acima do cemitério. |
| 700 a 1.750 ms | Fazem aproximadamente duas voltas entre si, com rastro azul e as três faces legíveis. |
| 1.750 a 2.100 ms | Convergem para um Ás fundido. |
| 2.145 a 2.770 ms | Clarão único localizado no ponto da fusão, com pico por volta de 2.283 ms. |
| 2.290 a 2.850 ms | Feixe com núcleo branco e bordas azul-celestes. Chega à lápide por volta de 2.440 ms e sai logo, para a evolução ficar à vista. |
| 2.440 a 2.720 ms | A lápide brilha e vira uma forma branca, que cobre também a carta do topo e o rótulo. |
| 2.800 a 3.190 ms | Evolução: a forma branca alterna entre a lápide e a cripta em três trocas de opacidade, com intervalos cada vez menores (180 e 140 ms). Termina na forma da cripta. Não há achatamento nem quique. As duas formas são brancas, então a troca muda sobretudo o contorno; a área fica restrita à pilha, bem menor que 25% da tela. A trava global de flash (`FlashLock`) mede só as mudanças de tela inteira, e esta região ainda não foi medida com `e2e/medir-cena.ts`. Se a medida acusar mais de três transições claro ↔ escuro por segundo, as trocas passam a duas. |
| 3.220 a 3.920 ms | O branco esmaece e deixa as cores da fachada; brilho e partículas se apagam. |
| 4.060 ms | Estado final da mesa. |

Na tela de quem não é dono, a órbita, a fusão e o clarão são os mesmos. Não há feixe: a carta fundida desce até o lugar da figura do Mausoléu no campo do dono, que fica reservado e invisível desde o começo da cena. O brilho e as faíscas pousam ali, a figura aparece na revelação e a pilha continua lápide. Se esse jogador perdeu o permanente, a fachada dele volta à lápide com uma troca suave de opacidade dentro da mesma duração. A órbita usa Ases menores no celular e fica fora das faixas de anúncio; o rastro azul é visível. O restante da mesa mantém a luminosidade. Com movimento reduzido, a fachada final aparece diretamente. O protocolo carrega a duração para os relógios online e de treino. Decisão técnica de integração — etapas do Mausoléu têm teto de folga de 16.000 ms, mantendo 8.000 ms nos demais passos. Isso permite preservar a fusão e as cenas existentes da carta recolhida, incluindo 8.860 ms da fusão seguida do escudo de Defesa Absoluta. Na ativação por três coletas, a pilha do dono passa por um branco breve, e a cor da fachada surge nos mesmos 760 ms da revelação. Se a coleta dele estiver travada, a pilha fica em cor até o fim da revelação e depois fica cinza, com o selo do cadeado.

## 7. Critérios de aceite

- A oportunidade expira conforme a seção 2. Bônus de quadra, proteção da última carta de quadra e cura passiva continuam conforme as regras atuais.
- Os dois gatilhos ativam ou transferem a posse conforme a seção 2. Dono e trava coincidem dos dois lados, no treino, no replay e após reconectar.
- Uma coleta efetiva inicia a trava na fronteira confirmada na seção 3. Vazio, passe, timeout, bloqueio, destino barrado e reenvio têm regressões próprias.
- As escolhas e os motivos de bloqueio são derivados da mesma regra que aplica as jogadas. Cada carta tem uma única zona após resolver a jogada.
- A Cripta Celestial sem inscrição, a sequência aprovada e a posição da carta do topo conferem em desktop e celular, também com teclado e movimento reduzido.
- O Advisor revisa a spec, o plano e a implementação. O trabalho fica na branch própria do checkout atual, sem worktree.
