# Ressurreição S+ e Mausoléu

**Status** — visual aprovado em 2026-12-06. Regras atualizadas pelas respostas de 2026-12-07. Implementação autorizada em tarefas, com revisão do Advisor em cada etapa.

## 1. Objetivo

Dar à Ressurreição uma oportunidade no turno em que é concedida e tornar o cemitério uma disputa entre os jogadores. O bônus da quadra vale enquanto ela existir na fileira, inclusive quando a oportunidade de coleta se perde.

## 2. Regras decididas pelo autor em 2026-12-07

- Cada quadra nova concede uma oportunidade no mesmo turno. No Equipar, a janela continua após a revelação, com a iniciativa primeiro. Passe, timeout, falta de alvo ou trava encerram a oportunidade, e o bônus da quadra permanece enquanto ela existir.
- A coleta normal leva uma numérica. A terceira coleta normal concluída ativa um Mausoléu temporário e permite coletar também uma especial na mesma resolução, antes de aplicar a trava.
- Cada dono de Mausoléu pode coletar uma numérica **e** uma especial por quadra própria. Quem estiver sem Mausoléu conserva a oportunidade numérica. Com temporário e permanente de donos diferentes, ambos têm a coleta dupla nas próprias quadras, sujeitos à mesma trava. Se faltar carta para coletar, perde-se a chance correspondente.
- A fusão de três Ases ativa um Mausoléu permanente e permite recolher imediatamente apenas uma especial. Depois, cada quadra dá a coleta dupla.
- O Selvagem vale como Ás. Os três Ases gastos vão ao cemitério e ficam disponíveis para a coleta imediata.
- As especiais coletadas são equipadas imediatamente. Se faltar espaço, voltam ao cemitério e a S+ é consumida como usada e inicia a trava, inclusive quando nenhuma numérica foi coletada. O Ás coletado é usado imediatamente, sem ir para a mão nem ficar para reação. J/Q entram sem gastar o limite da iniciativa e ativam os efeitos normais dos Bônus. K abre reação e pode completar Exódia. O fluxo imediato de A/Selvagem está na seção 3.
- A trava após Ressurreição ou Ressurreição S+ dura **três rodadas mostradas na mesa**, incluindo Equipar e Ataque. Coleta na rodada 10 bloqueia de imediato a 10 e as rodadas 11–13, e libera no início da 14. A numérica e a especial da mesma oportunidade devem ser resolvidas juntas antes de aplicar a trava.
- Qualquer ativação de Mausoléu zera a contagem de coletas numéricas apenas de quem ativou. A contagem só cresce quando a pilha é cemitério. Coletas durante Mausoléu ativo ficam fora da contagem.
- O Mausoléu de fusão permanece até o fim da partida, sujeito à fusão mais recente, que prevalece sobre a anterior.
- O Mausoléu por três coletas é temporário e expira ao terminar uma rodada de Ataque completa, depois dos turnos dos dois jogadores. Se nasce no Equipar, permanece até terminar a rodada de Ataque seguinte. Ele pode coexistir com um Mausoléu permanente de fusão, preservando a posse de ambos. Uma fusão substitui apenas o permanente anterior.
- A direção aprovada é a **Cripta Celestial sem inscrição**, com a contagem e a carta do topo da pilha. A sequência aprovada inclui o clarão reforçado, feixe branco e azul e a pausa iluminada antes da transformação.

## 3. Fluxos imediatos confirmados

- Ás coletado oferece Armadilha ou Roubo comum imediatamente, inclusive na janela após o Equipar, com os alvos usuais. Sem alvo, volta ao cemitério e a oportunidade é consumida.
- Selvagem coletado permite escolher J, Q ou A. Como A, usa o mesmo fluxo imediato.
- Fusão durante bloqueio instala o permanente e **libera a especial apesar da trava**. A própria coleta aplica novamente o prazo de três rodadas.
- As respostas de 2026-12-07 encerram as dúvidas de regra levantadas na revisão.
## 4. O jogo de hoje e as garantias da mudança

- O motor concede uma Ressurreição ao detectar quadra nova em `quads.ts`. Hoje, o direito fica guardado enquanto a quadra existir, com garantia mínima em rodadas. `actions/resurrection.ts` abre a janela do Equipar e `legal-actions.ts` lista a jogada na fase principal. O painel do Equipar oferece “Guardar”.
- `resurrectionRows` define as fileiras elegíveis. Uma numérica entra no fim de uma fileira com vaga. Com ambas cheias, a troca da última segue o limite e a proteção atual da quadra. A cura passiva se aplica quando a troca válida tira a última carta da Defesa.
- O cemitério é uma pilha pública compartilhada, sem histórico de dono por carta. O motor decide posse, elegibilidade e prazo da trava. Treino, online e replay usam eventos e visões do motor para apresentar a jogada na perspectiva de cada jogador.
- Uma recusa deixa o estado intacto. Um reenvio da mesma jogada preserva o efeito único da primeira resolução válida. Cada carta termina em uma única zona, a trava tem uma única expiração e o progresso aumenta só na coleta concluída.
- Replays antigos conservam a configuração completa gravada. A nova regra é opcional no contrato histórico e habilitada no padrão das partidas novas. O protocolo passa a 7 e o esquema de estado a 13. Na publicação, vale a política existente de `RoomCore.reconcile`: uma sala persistida com outro esquema é encerrada com “sala reiniciada” e removida, sem migrar uma partida em andamento. O deploy continua manual pelo autor.

## 5. Abordagem de implementação

Centralizar janela, elegibilidade e trava no motor, com um estado compartilhado das posses temporária e permanente e uma única pilha de cemitério. A web usa jogadas legais e motivos de bloqueio do motor. A mesma transação resolve as escolhas de numérica e especial, o progresso e a eventual transferência da posse permanente. Quando o jogador optar pelas duas cartas, as escolhas seguem juntas para que a trava comece após o lote. A terceira coleta precisa da numérica para dar acesso à especial.

A abordagem de criar uma pilha própria de Mausoléu exigiria migrar cartas a cada transferência e sincronizar a reciclagem com duas fontes de alvos. A pilha existente preserva ordem, consultas e destinos das animações.

## 6. Aparência e interação

### Estado permanente

A **Cripta Celestial** substitui a lápide na âncora atual da faixa central. A fachada baixa de pedra cinza-ardósia tem contorno escuro, frontão triangular, estrela em medalhão e portões em arco com filetes dourados. A fachada fica **sem inscrição**. A contagem e a carta do topo fazem parte da mesa, mantendo leitura e área de toque. O dono tem um ícone de Mausoléu na coluna de estados do campo, no mesmo padrão de cura passiva, Fortaleza e escudo. A dica informa modalidade, coleta dupla e eventual trava. Posse e bloqueio precisam de sinais distintos que funcionem com teclado e leitor de tela, além da cor. Durante o bloqueio, apresentar a fachada em preto e branco e informar explicitamente até qual rodada está bloqueada.

Para numéricas, a janela mantém a escolha de carta e fileira, com a prévia atual. A especial é equipada na mesma resolução da coleta, com destino definido por seu papel e descarte de volta quando a zona estiver cheia. Ao encerrar a escolha, o foco volta à mesa. A consulta da pilha mantém sua função de leitura.

### Fusão aprovada

A referência visual está preservada no [protótipo aprovado](2026-12-06-ressurreicao-s-mais-direcoes/prototipo-aprovado.html).

| Tempo desde o início | O que aparece |
| --- | --- |
| 0 a 700 ms | Os três Ases sobem da mão para um ponto acima do cemitério. |
| 700 a 1.750 ms | Fazem aproximadamente duas voltas entre si, com rastro azul e as três faces legíveis. |
| 1.750 a 2.100 ms | Convergem para um Ás fundido. |
| 2.145 a 2.770 ms | Clarão único localizado no ponto da fusão, com pico por volta de 2.283 ms. |
| 2.290 a 3.360 ms | Feixe com núcleo branco e bordas azul-celestes. Chega à lápide por volta de 2.440 ms. |
| Cerca de 2.440 a 3.220 ms | A lápide continua reconhecível sob o feixe, com cerca de 780 ms de espera antes de mudar de forma. |
| 3.220 a 3.980 ms | A fachada toma forma na mesma posição. O brilho e as partículas se apagam. |
| 4.060 ms | Estado final da mesa. |

O restante da mesa mantém a luminosidade. Com movimento reduzido, a fachada final aparece diretamente. O protocolo carrega a duração para os relógios online e de treino. Decisão técnica de integração — etapas do Mausoléu têm teto de folga de 16.000 ms, mantendo 8.000 ms nos demais passos. Isso permite preservar a fusão e as cenas existentes da carta recolhida, incluindo 8.860 ms da fusão seguida do escudo de Defesa Absoluta. Para a ativação por três coletas, a proposta visual é reutilizar a transformação final da lápide, adequada a um gatilho sem cartas de fusão.

## 7. Critérios de aceite

- A oportunidade expira conforme a seção 2. Bônus de quadra, proteção da última carta de quadra e cura passiva continuam conforme as regras atuais.
- Os dois gatilhos ativam ou transferem a posse conforme a seção 2. Dono e trava coincidem dos dois lados, no treino, no replay e após reconectar.
- Uma coleta efetiva inicia a trava na fronteira confirmada na seção 3. Vazio, passe, timeout, bloqueio, destino barrado e reenvio têm regressões próprias.
- As escolhas e os motivos de bloqueio são derivados da mesma regra que aplica as jogadas. Cada carta tem uma única zona após resolver a jogada.
- A Cripta Celestial sem inscrição, a sequência aprovada e a posição da carta do topo conferem em desktop e celular, também com teclado e movimento reduzido.
- O Advisor revisa a spec, o plano e a implementação. O trabalho fica na branch própria do checkout atual, sem worktree.
