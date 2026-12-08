# Plano de implementação da Ressurreição S+

**Status** — execução autorizada em 2026-12-07. A [spec](../specs/2026-12-06-ressurreicao-s-mais-design.md) incorpora as respostas do autor. As regras da spec estão fechadas pelas respostas do autor.

**Atualização de 2026-12-07 (tarde)** — a seção "Revisão de 2026-12-07 (tarde)" vale sobre o que vem abaixo. Ela torna posse, trava e Mausoléu temporário individuais por jogador e divide a fusão em dois passos. Também retira a compatibilidade com a regra 13 e o `fusionCollectionWindow`, sobe as regras para a versão 14 e traz os portões atuais. Os parágrafos seguintes registram a primeira entrega, nas regras 13.

**Progresso em 2026-12-07** — as cinco tarefas foram implementadas e passaram pela revisão de spec e qualidade do Advisor. A configuração está habilitada no padrão. Fixtures históricas conservam explicitamente a configuração anterior. A interface preserva a Cripta Celestial e a animação aprovadas, com ícone no campo do dono. A revisão independente do diff completo e a revisão focada das correções foram aprovadas. A escolha da especial persiste após reconexão, a configuração anterior continua válida e o Ás coletado parte do cemitério antes do efeito no alvo.

**Verificação** — `pnpm check` completo passou no pre-push, sem bypass: 403 testes do motor, 142 do protocolo, 294 do servidor, 37 do Worker, 219 do simulador e 3.230 da web, além de cobertura e smoke. As partidas de referência foram regravadas e a versão das regras subiu para 13. O Advisor aprovou também a correção do oráculo independente de jogadas: os cenários de três Ases e dois Ases com Selvagem passam, com a regra atual e a histórica, preservando as 12 execuções de até 800 passos.

**Navegador** — os nove E2E iniciais do Mausoléu e da Ressurreição passaram; após a revisão, mais oito casos dirigidos confirmaram as capturas intermediárias e o balão da Fortaleza. O Advisor inspecionou órbita, clarão, lápide iluminada e estado final em 390 e 1.440 px. A primeira execução local completa de `pnpm e2e`, com outras suítes concorrentes, registrou 135 aprovados, a falha de sincronização do balão da Fortaleza (corrigida), quatro pulados e 13 não executados pelo teto global de 780 s. A execução completa final usa o job `e2e` do PR, em paralelo ao job `check`, em máquinas separadas. Os [resultados da CI desta branch](https://github.com/andr3serafim/jogo-do-coringa/actions/workflows/check.yml?query=branch%3Acodex%2Fressurreicao-s-mais) são a referência do portão de integração.

**Difícil aprovado** — 400 partidas por rodada de medição, com regras e parâmetros preservados. A repetição isolada passou com 60,5% contra o Médio, 73,0% do Médio contra o Fácil e p95 de 156 ms (limite de 300 ms). O relatório versionado conserva a primeira medição de 309 ms, realizada com `check` e Playwright concorrentes.
**Objetivo** — implementar a coleta no turno, a trava compartilhada, a disputa de posse do Mausoléu e a Cripta Celestial aprovada.

**Arquitetura** — motor autoritativo com uma pilha compartilhada e posses por modalidade, temporária e permanente. Protocolo carrega a projeção pública e os tempos. A web renderiza o estado e envia as intenções listadas pelo motor.

**Ambiente** — TypeScript, pnpm, Vitest, React e Playwright. Branch própria no checkout atual. Revisão do Advisor em cada entrega e no diff completo.

## Riscos de regressão

- As janelas simultâneas do Equipar ainda respeitam a ordem da iniciativa. Passe e coleta têm consequências diferentes para o segundo jogador.
- O fim do turno dentro da mesma rodada preserva a trava. A trava compara a rodada atual com a rodada da coleta mais três. Ataque, reação e timeout precisam chegar à mesma contagem de rodadas.
- Cartas de quadra protegidas, cura passiva da Defesa e reciclagem do cemitério mantêm seus resultados.
- Um reenvio da fusão ou da coleta, inclusive após reconexão, preserva posse, contagem de cartas e prazo.
- A coleta imediata retoma o turno de quem fundiu com o prazo aprovado. Reação de K recolhido no Equipar deve retornar à fila correta da Ressurreição. O fluxo do Equipar conserva seu próprio prazo e avança para a rodada seguinte.
- O replay de uma partida anterior conserva suas regras. A partida nova mostra a mesma posse, trava e sequência visual em treino, terminal e online.

## Revisão solicitada pelo autor — interação direta e pilha bloqueada

**Superada** pela "Revisão de 2026-12-07 (tarde)", acima. O modo `fusionCollectionWindow` e a compatibilidade com a regra 13 saíram. Os itens pendentes abaixo foram resolvidos lá.

1. [x] Revisar com o Advisor a spec atualizada: ação direta, janela posterior exclusiva de especial, saldo do turno, consulta bloqueada e geometria vertical confirmada pelo autor.
2. [ ] Implementar e testar o modo `fusionCollectionWindow`: `RESURRECTION` com origem `FUSION`, sem numérica, passe/timeout de volta ao Ataque, reação de K e compatibilidade da regra 13. Lista legal nova oferece somente fusão sem coleta embutida; configuração antiga conserva o contrato anterior.
3. [ ] Preservar no servidor os 18 s restantes de um turno de 30 s após 12 s decorridos, excluindo folga visual pendente. Cobrir fusão + 4.060 ms de cena + 15 s de decisão, dispensa, timeout, K/Armadilha/Exódia e reconexão.
4. [ ] Remover a confirmação de fusão da web, enviar a ação diretamente e oferecer todas as composições legais na barra quando necessário. O seletor posterior contém só especiais e envia a escolha completa diretamente. Proteger consulta já aberta quando a pilha fica bloqueada.
5. [ ] Retirar contagem visível do Mausoléu e a linha de bloqueio; centralizar verticalmente ao lado do Monte; abrir somente o balão da trava. Testar clique na arte/carta, Enter, foco, área de descarte, acessibilidade e 390/1.440 px, mantendo a animação aprovada.
6. [ ] Atualizar regras publicadas, versões 14/8/14, fixtures históricas e partidas de referência. Rodar portões apropriados e Difícil sem concorrência de CPU; submeter cada etapa e o diff final ao Advisor. Atualizar o PR existente, sem worktree.

## Revisão de 2026-12-07 (tarde) — posse por jogador e evolução

1. [x] Motor: posse, trava e temporário passam a ser de cada jogador (`collectionBlockedThroughRound` e `temporaryMausoleumThroughRound` em cada jogador). A contagem fica parada só para o dono. A especial da fusão vem em um segundo passo (`RESURRECT_PLUS` na janela `FUSION`) e não inicia nem renova a trava. A compatibilidade com a regra 13 sai, porque ela nunca chegou à `main`.
2. [x] Protocolo, servidor e simulador: `FUSE_ACES` leva só `aceIds`. Os bots fundem e escolhem a especial depois. O cliente online não age com a escolha retida (`fusionChoiceReceived`). Os testes de prazo cobrem a fusão, a cena de 4.060 ms e a reação do K recolhido.
3. [x] Referências: as partidas de referência foram regravadas. Com a trava por jogador, os replays têm mais `Resurrected`. O digest de 14 foi registrado, e a fixture `mausoleu` do E2E está na regra nova, com 95 passos legais e o mesmo resultado.
4. [x] Web: um seletor só para a pilha (`model/pile.ts`). A pilha é Mausoléu só para o dono e fica cinza, com o selo de cadeado, só quando a coleta de quem vê está travada. A figura do Mausoléu aparece no campo do dono para os dois jogadores. A consulta fecha no próprio render, sem `setState` em efeito. A escolha retida da fusão trava os controles depois do `ack` com `held` e também na reconexão.
5. [x] Arte, aprovada pelo autor em 2026-12-07 pelos vídeos: a evolução por formas brancas substitui o efeito elástico. Quem não é dono tem cena própria, e quem perde o permanente vê um crossfade. O medalhão passou a SVG, os Ases ficaram menores no celular, a órbita fica entre a fita e a faixa, e o rastro ficou mais forte. O E2E captura os quadros em 390 e 1.440 px.
6. [x] Portões, rodados sem concorrência:
   - `pnpm check`: 418 testes do motor, 142 do protocolo, 305 + 37 do servidor, 223 do simulador e 3.249 da web, além de cobertura e smoke.
   - A primeira rodada de `pnpm check` falhou no teste de propriedades: "janela da Ressurreição sem jogada", na janela `FUSION` sem direito de quadra. O motor já tratava essa janela à parte. Quem estava errado era o invariante do teste, que agora exige na fusão uma coleta especial legal.
   - `pnpm e2e`: 143 aprovados e 4 pulados por desenho; o teto global de 780 s deixou 6 sem rodar. As 4 falhas do teste novo da pilha travada vinham da espera geral por animações, que nunca termina com o Ataque Absoluto armado. O teste foi corrigido e passa. O projeto `mobile`, rodado à parte, passou com 19 testes.
   - `pnpm sim:dificil --recomecar`: 61,0% contra o Médio, 72,0% do Médio contra o Fácil e p95 de 217 ms.
7. [x] Efeitos ativos no centro do campo, aprovados pelo autor em 2026-12-07:
   - Os efeitos são a cura passiva, o Mausoléu, a Defesa Absoluta, as Ressurreições, o Ataque Absoluto armado e a Fortaleza. No PC eles saem da coluna dos especiais e vão para o vão entre as vagas das fileiras e os totais.
   - Ficam centrados na altura das duas fileiras, como no desenho do autor, e só aparecem os que valem.
   - O medalhão é discreto, sem rótulo à vista: 40 px, e 44 px nos campos largos. A primeira versão, de 44 a 56 px e rente ao topo, foi revista no mesmo dia.
   - O vão precisa caber três medalhões por linha, para os seis efeitos possíveis caberem em duas linhas dentro das fileiras. Isso vale a partir de um contêiner de 61rem na tela baixa e de 66rem na alta. Abaixo disso, e no celular, nada muda.
   - As dicas dos efeitos foram reescritas para novos jogadores (`plateLine` em `model/copy.ts` e a do Mausoléu no `PlayerField`). Agora são frases inteiras, que dizem o que liga o efeito, o que ele faz e, quando há, o prazo. A placa do momento do K continua com a frase curta.
   - Testes: `mark-figure.test.tsx`, `moment-copy.test.ts`, `table.test.tsx`, `mausoleum-field.test.tsx` e `e2e/layout.spec.ts`. Este último confere o vão, as fileiras e o toque em cada efeito.
   - Cada efeito tem um gesto do sentido dele, e não uma cópia da alma da Ressurreição. Do Mausoléu sobem a numérica e a especial; o escudo se abre em onda; a espada sobe e solta a faísca; a carta assenta na muralha. O Reflect segue animando o espelho da zona. A figura do Mausoléu ficou 35% maior no medalhão.
8. [x] Contagem rumo ao Mausoléu no placar, aprovada pelo autor em 2026-12-07 (a primeira versão, com a figura da Ressurreição e "1/3" ao lado do número da vida, foi reprovada):
   - Cada coleta numérica pela Ressurreição põe, na ponta de dentro da barra de vida, um Mausoléu em miniatura numa esfera de ouro, com o acabamento do disco de quem lidera. Aparece nos dois lados, a partir da primeira, e sem número à vista. O número vai no nome acessível e na dica.
   - O tempo vem de `mausoleumTally` (`model/mausoleum-motion.ts`): a contagem de antes vale até a batida da coleta. Na terceira, as três esferas brilham e somem quando a pilha vira Mausoléu: na hora, na ativação pela contagem, e na revelação da pedra, na fusão. Com movimento reduzido, nada anima.
   - Testes: `mausoleum-progress.test.tsx` e `mausoleum-tally.test.ts`.

## Tarefa 1 — Ressurreição normal com prazo e trava

**Motor** — `packages/engine/src/quads.ts`, `actions/equip.ts`, `actions/main.ts`, `actions/resurrection.ts`, `apply-action.ts`, `flow.ts`, `legal-actions.ts`, `types.ts`, `view.ts`, `config.ts` e `create-game.ts`.

- [x] Escrever os regressivos em `packages/engine/test/resurrect.test.ts` e `resurrection-window.test.ts`. Cobrir cemitério vazio, passe, timeout, quadra via Roubo, quadras simultâneas, quadra formada pela coleta, proteção da última e cura da Defesa. Fixar o primeiro momento legal depois das três rodadas conforme a seção 2 da spec.
- [x] Rodar `pnpm --filter @coringa/engine exec vitest run test/resurrect.test.ts test/resurrection-window.test.ts test/legal-actions.test.ts` e observar as falhas da regra antiga.
- [x] Fazer concessão, lista legal, validação, consumo e expiração consultarem a mesma regra. Registrar a trava na coleta concluída. Exercitar a regra nova nos testes com configuração explícita e manter a configuração histórica para replays anteriores.
- [x] Confirmar a contagem em rodadas da trava ao passar por `END_TURN`, resolução de Ataque com reação e timeout. Testar o `PASS` de reação que retoma o mesmo turno, como na jogada de K, e o `PASS` que encerra o Ataque. Conferir consulta, descarte e reciclagem sob trava conforme a seção 2 da spec.
- [x] Rodar os testes do motor, rever as invariantes de cartas e pedir a revisão do Advisor.

**Entrega** — oportunidade da quadra e bloqueio funcionam com Ressurreição numérica, inclusive quando a partida nunca ativa um Mausoléu.

## Tarefa 2 — Posse, fusão, progresso e coleta especial

**Motor** — `packages/engine/src/types.ts`, `actions/main.ts`, `actions/resurrection.ts`, `apply-action.ts`, `legal-actions.ts`, `view.ts` e os padrões de combo do Ás usados pelo Roubo S+.

- [x] Escrever os regressivos de ativação e coleta especial. Cobrir terceira normal, posse inicial e transferência, novas ativações, fusão com duplicata ou carta inválida, cemitério sem especial elegível, zonas cheias e descarte de volta, reenvio e oportunidade durante bloqueio.
- [x] Representar as posses temporária e permanente separadamente na mesma partida, preservando a permanente ao criar ou expirar a temporária. Aplicar o reset apenas ao ativante, suspender a contagem durante Mausoléu e resolver a fusão como uma transação conforme a seção 2 da spec. Calcular alvos especiais e numéricos no motor conforme a seção 2 da spec, usando a pilha existente.
- [x] Definir o contrato de ações, eventos públicos e estado para as tarefas 3–5. Eventos devem identificar a origem da ativação, donos por modalidade e dono permanente anterior quando houver, cartas visíveis da fusão e carta coletada. As visões devem expor somente o necessário para o jogo e a mesa.
- [x] Verificar a substituição de numéricas, o descarte dos Ases, o lugar da especial e a duração da posse depois da troca. Rodar `pnpm --filter @coringa/engine test` e pedir a revisão do Advisor.

**Entrega** — coleta dupla atômica, equipamento imediato e os dois gatilhos. Mausoléu temporário e permanente, contagem só no cemitério e expiração definida pela seção 2 da spec.

## Tarefa 3 — Contrato online, relógio e compatibilidade

**Integração** — `packages/protocol/src/messages.ts`, `schemas.ts`, `constants.ts` e `scenes.ts`. `packages/server/src/core/{timers,timing,epoch,views}.ts`, consumidor de etapas em `packages/web/src/model/local-room.ts` e trilhas de replay.

- [x] Testar serialização e rejeições do contrato da tarefa 2. Cobrir consumo da janela por timeout, reenvio ou reconexão e reidratação de dono e trava.
- [x] Usar `4_060` ms no protocolo para a fusão e a mesma duração no relógio autoritativo, treino e replay. A transição por contagem usa o tempo da revelação que for implementada. Testar o lote da terceira coleta quando há cena de Ressurreição de 4.600 ms e cura de 1.400 ms. Conservar o teto de 8.000 ms para as etapas históricas. Nas etapas com ativação ou coleta especial do Mausoléu, usar teto de 16.000 ms, permitindo exibir as animações completas em sequência. Cobrir fusão de 4.060 ms junto da Defesa Absoluta de 4.800 ms, total 8.860 ms.
- [x] Testar o saldo do turno de Ataque depois da fusão, da escolha e de sua dispensa ou timeout, conforme a seção 2 da spec. Cobrir retorno ao mesmo turno e a transição do Equipar, que usa outro prazo e inicia a próxima rodada.
- [x] Aplicar a versão de protocolo compatível com o contrato final e subir `STATE_SCHEMA` para mudanças incompatíveis em `GameState`, conforme `packages/server/CLAUDE.md`. Registrar o tratamento de salas abertas separadamente da leitura de replays. Manter uma regressão de replay com configuração anterior e outra com Mausoléu.
- [x] Rodar `pnpm --filter @coringa/protocol test`, `pnpm --filter @coringa/server test` e a verificação de replay do simulador. Pedir a revisão do Advisor.

**Entrega** — treino, servidor e replay interpretam o mesmo estado e cronograma.

## Tarefa 4 — Uso na mesa e apresentação da Cripta Celestial

**Interface** — `packages/web/src/ui/table/{CenterBand,GraveyardDialog,ResurrectionPanel,Table}.tsx`, `packages/web/src/model/{plays,resurrection-copy,timeline,scene-moments}.ts`, `packages/web/src/ui/anim/` e `packages/web/src/styles.css`.

- [x] Adaptar barra, toque, teclado e diálogo às oportunidades que o motor oferece. No fluxo novo, trocar a ação que hoje guarda a janela por encerramento da oportunidade. Usar o botão de jogada do Ás para a fusão aprovada e mostrar os motivos de bloqueio no padrão da mesa.
- [x] Renderizar donos e trava na faixa central a partir da visão pública. Sustentar a âncora do cemitério, o alvo de arrastar e a posição da carta do topo. Separar a contagem da arte da fachada. Usar fachada em preto e branco e informação da rodada de liberação para o bloqueio.
- [x] Montar a Cripta Celestial sem inscrição e a sequência aprovada da seção 6 da spec. Usar perspectiva do jogador certo em cada lado e o mesmo estado final com movimento reduzido.
- [x] Cobrir janela, toque e teclado, foco após confirmação, estados barrados, troca de dono, desktop e celular. Usar fixtures diferentes para o “Guardar” histórico e o fluxo de regra nova, com configuração explícita até a tarefa 5. Capturar órbita, clarão, lápide sob o feixe e estado final. Exercitar a passagem equivalente no replay.
- [x] Rodar `pnpm --filter @coringa/web test` e `pnpm --filter @coringa/web exec playwright test e2e/resurrection.spec.ts e2e/replay.spec.ts`. Pedir ao Advisor a revisão da interface e das capturas.

**Entrega** — Ressurreição S+ e Cripta Celestial utilizáveis pelos dois lados da mesa.

## Tarefa 5 — Bots, regras publicadas e mudança de versão

**Consumidores** — `packages/sim/src/bots/`, `packages/sim/src/play/`, `docs/JOGO-DO-CORINGA-4.0.md`, textos de regras e dicas da web, fixtures e versões do motor.

- [x] Ensinar os bots e o terminal a consumir as opções do motor. Exercitar o uso da janela e da fusão em uma partida determinística, inclusive contra a troca de dono pelo adversário.
- [x] Atualizar as seções do Equipar, da quadra e da Ressurreição, junto dos textos de regras e dicas usados pela web. Usar os valores decididos na spec.
- [x] Habilitar a configuração nova para partidas novas. Se os resultados de referência mudarem, regravar com `pnpm --filter @coringa/sim record-golden`, revisar o diff e atualizar `RULES_VERSION`, snapshots e `RULES_DIGESTS` conforme o portão do repositório.
- [x] Rodar `pnpm check`, `pnpm e2e` e `pnpm sim:dificil --recomecar`. Registrar o resultado dos portões, incluindo qualquer falha com o comando e o caso que a demonstra.
- [x] Submeter o diff completo ao Advisor e aplicar as correções. Documentar a estratégia para salas abertas antes de publicar.

**Entrega** — regra habilitada em partidas novas, comportamento anterior verificável em replay e mudança pronta para a revisão de integração.
