# O botão barrado aparece apagado e explica (dica e balão)

Origem: `docs/memoria/decisoes.md` 2026-12-02 (35) a (37). **Aprovada pelo autor** (37). Os itens marcados "(revisão)" são escolha de
quem escreveu, vinda da revisão do advisor depois do "ok", e vão ditos a ele com o plano.

Substitui, no que a tabela da §4 mostra, o item 3 de `2026-12-01-iniciativa-no-bonus-design.md` ("o botão não aparece, a carta fica na
mão com o cadeado e o motivo"): a regra 10 é a mesma; muda o que a mesa mostra.

## 1. Por quê

Quem tem a iniciativa já pôs a Q do turno e toca outra: o botão do Bônus some sem aviso, e sobra só o Sacrifício. Quando a carta
não tem outra jogada, ela ganha o cadeado, e no seu turno o toque nela não mostra nada (o motivo vai só para o leitor de tela). O
jogador novo não entende.

## 2. Objetivos e o que fica de fora

- O botão barrado por regra aparece apagado e diz o motivo: dica no mouse, balão no clique ou toque.
- Todo botão que já fica apagado (por algo que não passa sozinho) explica do mesmo jeito.
- Um desenho só de dica e balão no jogo inteiro, com abertura suave e efeito de gelatina.
- **Fora:** mudar regra; botão ativo (fica como hoje); travas curtas (animação, "Enviando…", reconexão, prazo esgotado); jogada
  sem alvo comum (continua sumindo, e a carta sem nada continua com o cadeado); o cadeado da carta que fica (regra 8) segue no
  lugar e com o mesmo gatilho, só a dica troca de desenho.

## 3. Como fica na mesa

Exemplo 1 (iniciativa): (1) você tem a iniciativa e já pôs uma Q neste turno; (2) toca a outra Q: aparecem o Sacrifício (aceso)
e, depois dele, o Bônus (apagado); (3) o toque no apagado abre o balão "Com a iniciativa: só 1 Q por turno."; nada é jogado.

Exemplo 2 (escudo): (1) o Bot está no escudo da Defesa Absoluta; (2) você toca o seu A: Armadilha e Roubo apagados; (3) o balão
diz "Bot está com o escudo."

A carta da mão passa a ter três estados:

| Estado | Quando | Como aparece | Toque no seu turno |
|---|---|---|---|
| Joga | tem jogada | em pé, respirando, fio de ouro (como hoje) | escolhe |
| Barrada por regra | sem jogada, mas com pelo menos uma barrada | cor cheia, sem cadeado, sem fio, parada | escolhe e mostra os apagados |
| Sem jogada | nem uma coisa nem outra | apagada, com o cadeado (como hoje) | **novo:** abre o balão do motivo, sem escolher |

- Parada (sem respirar) na barrada é escolha de quem escreveu: respirar quer dizer "joga".
- Fora da sua vez, no Equipar e depois do passe, nada muda no estado das cartas.
- As barradas valem em toda janela de reação sua. Online, se você só teria barradas, o passe automático continua (a lista legal
  não muda) e a janela fecha sozinha. No treino não há passe automático: o A sob o escudo aparece com a Armadilha apagada, ao lado
  do Passar. (revisão)

## 4. Todos os botões apagados do jogo

| Botão | Causa | Balão | Texto proposto |
|---|---|---|---|
| Bônus de ataque (J, Selvagem como J) | 4 J nos Bônus | sim (novo) | "Ataque Absoluto: os 4 J já estão nos Bônus." |
| Bônus de ataque | iniciativa, J do turno já posto | sim (novo) | "Com a iniciativa: só 1 J por turno." |
| Bônus de defesa (Q, Selvagem como Q) | 4 Q nos Bônus | sim (novo) | "Os 4 Q já estão nos Bônus." |
| Bônus de defesa | iniciativa, Q do turno já posta | sim (novo) | "Com a iniciativa: só 1 Q por turno." |
| Armadilha, Sacrifício, Roubo, Devastação | oponente no escudo | sim (novo) | "{oponente} está com o escudo." |
| Ressuscitar | as duas fileiras protegidas pela quadra (hoje aceso) | sim (novo) | "As quadras protegem as duas fileiras." |
| Carta da mão com cadeado | os motivos de `noPlayReason` | sim (no seu turno é novo) | os curtos de §4.1 |
| Desfazer (Equipar) | nada posto | sim | "Nada para desfazer ainda." |
| Recomeçar (Equipar) | nada posto | sim | "Nada para recomeçar ainda." |
| Replay: Início, Anterior | no primeiro passo | sim | "Você está no início." |
| Replay: Próximo, Tocar | no último passo | sim | "O replay chegou ao fim." |
| Raça travada (deck Cordel) | o Cordel só anda com o Bufão | sim; a linha à vista fica | o `LOOK_LOCK_NOTE` |
| "Reduzir movimento" travado | ligado pelo sistema | sim; a linha à vista fica | o `REDUCE_MOTION_SYSTEM_HINT` |
| Sala de espera, criar e entrar, revanche, desistir | reconexão ou envio | não (trava curta) | |
| Qualquer controle da mesa durante batidas, envio, reconexão ou prazo esgotado | trava curta | não | |
| Destino do Equipar com a fileira cheia; resposta que a janela de reação não aceita | o botão não existe | não (fora do pedido) | |

O Ataque Absoluto não barra nada no motor além do 5º J. Se a implementação achar outro botão apagado fora desta tabela, ele entra
nela e o autor é avisado.

### 4.1 O balão da carta com cadeado (texto curto proposto)

Ele pediu "sem texto excessivo"; o balão da carta usa o mesmo tom dos botões, sem o nome da carta na frente. O texto longo de hoje
continua só para o leitor de tela.

| Motivo | Balão |
|---|---|
| Rodada de Equipar | "Especiais só nas rodadas de Ataque." |
| Escolha da ordem | "Espere a escolha da ordem." |
| Vez do oponente | "Espere a sua vez." |
| Reação: carta que não responde | "Na reação, só o A responde." |
| Reação a Reflect ou a Devastação | "Só o Reflect responde." |
| A sem alvo | "{oponente} não tem alvo." |
| Contra K jogado, Guarda vazia | "A Guarda de {oponente} está vazia." |
| Escudo (na janela de reação sem outra resposta, se aparecer) | "{oponente} está com o escudo." |
| Selvagem sem papel | "O Selvagem não tem uso agora." |
| Bônus cheios e iniciativa | os dos botões |

## 5. Abordagens

- **A (escolhida por quem escreveu):** o motor lista as jogadas barradas; um só componente de dica e balão, sobre o `useMarkTip`
  que as marcas do Coringa já usam (mouse, foco, toque, Esc, fechar fora). Cada botão liga o componente. Explícito e testável.
- **B:** um ouvinte global que lê um atributo `data-motivo` de qualquer elemento apagado. Menos código por botão, mas foge do
  jeito do React e refaz o que o `useMarkTip` já resolve.
- **C:** só o `title` do navegador. Não existe no toque, que é onde o problema está. Descartada.

## 6. Como fica no código

### 6.1 Motor (sem mudança de regra)

- Arquivo novo, puro: `buffBlock(view, role)` devolve `'BUFF_LIMIT' | 'INITIATIVE_LIMIT' | null` (os Bônus cheios vêm antes);
  `blockedActions(view)` devolve `{ action, reason }[]`, só na sua vez de jogar ou de reagir.
  - Bônus: para cada papel barrado, as mesmas fontes do `legalActions` (a carta e o Selvagem).
  - Escudo (`reason: 'TARGET_PROTECTED'`): o `legalActions` da visão com o escudo do oponente desligado, filtrado em Armadilha,
    Sacrifício, Roubo e Devastação. Sem repetir a regra dos alvos; a falta de alvo comum continua de fora sozinha.
- `mainOptions` e `noPlayReason` passam a ler o `buffBlock`, para não divergirem. **A lista do `legalActions` não muda nem
  de conteúdo nem de ordem:** os bots sorteiam nela, e só reordenar já mudaria as partidas de referência.
- **Prova:** nenhuma ação barrada está em `legalActions`; aplicá-la no estado é recusada com o mesmo código do `reason` (as
  barradas pelo Bônus cheio e pela iniciativa incluídas); as partidas de referência saem idênticas. `RULES_VERSION`,
  `STATE_SCHEMA` e `PROTOCOL_VERSION` não mudam.

### 6.2 Web

- `model/plays.ts`: as barradas vão em listas separadas (`blockedByCard`, a Devastação barrada), montadas pelo mesmo agrupamento
  das jogadas. `byCard`, o arrasto, as zonas de soltar e o `liveHandIds` não mudam.
- `TileButton`: estado novo `blocked` (o motivo): `aria-disabled`, sem `title`, o clique abre o balão em vez de mandar. A trava
  curta continua no `disabled` nativo e ganha quando as duas valem. Os destinos e controles que usam outro botão seguem o mesmo
  par.
- A lista "Jogadas" hoje só aparece com `cardPlays.length > 0`: a carta só com barradas monta a lista a partir do
  `blockedByCard`.
- A mão: o estado "barrada por regra" tem conjunto próprio (o `liveHandIds` não muda) e nome acessível próprio, terminado em
  "jogada barrada por regra" (a de cadeado segue "sem jogada agora").
- O nome acessível do botão barrado é o nome de hoje mais o motivo.
- Dica e balão fecham como as marcas de hoje (toque fora, Esc, rolagem, redimensionar, novo toque) e somem com o `state` novo.
- Com a dica do mouse aberta, o clique a troca pelo balão, que abre com a gelatina uma vez. O cartão fica acima ou abaixo do
  botão, como o de hoje; o bico e a origem da escala acompanham o lado. (revisão)
- A Ressuscitar barrada não abre mais o cemitério: o ramo "as duas fileiras protegidas" do diálogo
  (`RESURRECT_ALL_PROTECTED_TEXT`) fica sem caminho e sai, com o texto virando o do balão (escolha de quem escreveu; as cartas
  protegidas seguem à vista na mesa). O `resurrection-window.test.tsx:118` passa a cobrar o balão.
- A raça travada e o "Reduzir movimento" são `input` com `disabled` nativo e **continuam assim** (com `aria-disabled`, a seta do
  teclado entraria no rádio travado e trocaria a raça): a dica e o balão vão no `<label>`, que recebe o toque (o `input` travado
  ganha `pointer-events: none`), nas duas roupas (a comum e a do `useInMenu`). No teclado e no leitor de tela, o caminho é a linha
  que já está à vista. (revisão)
- **Testes que mudam por causa do desenho, sem afrouxar:** `table.test.tsx:478` (os estados da carta),
  `action-bar.test.tsx:183` (o J com 4 J passa a ser barrada, não "sem jogada"), `resurrection-window.test.tsx:118`, os do
  Desfazer e do Recomeçar que pedem `toBeDisabled` com o rascunho vazio, e os E2E que contam `li[data-sem-jogada]`
  (`layout.spec`, `moment.spec`). A busca completa é parte da tarefa 3.
- As barradas vêm **depois** das acesas, e o foco automático nunca para nelas nem abre balão (o seletor passa a
  `button:not(:disabled):not([aria-disabled])`: o de hoje pegaria o barrado); sem jogada acesa, ele vai ao Cancelar. (revisão)
- O Desfazer e o Recomeçar separam hoje `disabled || draft.length === 0`: a trava curta num, o rascunho vazio no balão.
- **Um componente** de dica e balão no lugar do `MarkTipCard`, do balão sobre a mão, da dica do `KeptLock` e da recusa do
  Equipar. Cada um guarda o comportamento de hoje (o balão da mão segue região viva, `role="status"`, e some sozinho no tempo de leitura; as marcas, a recusa e o
  cadeado da carta que fica continuam com `data-sem-pulo`). A barra de ações e a mão **não** ganham `data-sem-pulo`.
- Gelatina: só `transform` e `opacity` (a escala passa um pouco e volta, a partir do lado do botão); a sombra é dura e parada.
  Com movimento reduzido (sistema ou menu), só um esmaecimento.
- O texto do balão é também o nome ou a descrição que o leitor de tela já recebe; nada fica só no desenho.
- O JavaScript inicial segue ≤ 205 KB (a aparência e as chaves moram no menu, que é inicial).

## 7. Visual (escolhido, decisoes.md 2026-12-02 (36))

Fotos em `docs/superpowers/specs/2026-12-02-botao-barrado-direcoes/` (fora do git; `procurar.mjs` e `fotos.mjs` as refazem com o
dev server).

- **Botão barrado (A, carimbo apagado):** a face cinza `#6f6a62`, sem a sombra, afundado 2 px; o desenho sem cor e a 45% de
  opacidade; um disco de papel com a borda de tinta e o cadeado, 22 px, no canto superior direito, passando 7 px da borda. Vale no
  quadrado de tinta e no de papel; o largo e os controles fora da mesa seguem a mesma linguagem na medida deles.
- **Balão (papel):** cartão de papel, borda de tinta de 2 px, sombra dura de tinta de 3 px, cantos de 4 px, texto em negrito de
  14 px, centrado, com o bico apontando o botão; largura até 230 px.
- **Dica do mouse:** o mesmo cartão menor (12 px), sem bico e sem pulo.
- **Abertura (2, gelatina):** 500 ms, `ease-out`, só `transform` e `opacity`, a partir da ponta do bico: escala 0,5 (opaco 0) →
  1,18 × 0,84 aos 30% (opaco 1) → 0,90 × 1,12 aos 50% → 1,07 × 0,95 aos 68% → 0,98 × 1,02 aos 84% → 1. Com movimento reduzido,
  só esmaece em 120 ms.
- **Carta barrada na mão:** cor cheia, sem cadeado, sem o fio de ouro, parada.
- No celular o balão cobre parte da mão enquanto aberto.

## 8. Tarefas

1. Motor: `buffBlock`, `blockedActions` e as provas.
2. Dica e balão únicos, com a gelatina, migrando os quatro de hoje (sem mudar quando abrem e fecham).
3. Mesa: os apagados do J, da Q, do Selvagem, do escudo e da Ressuscitar; os três estados da carta; o balão no cadeado.
4. Os outros apagados: Equipar, replay, raça, movimento reduzido.

Cada tarefa fecha com `pnpm check`; o bloco fecha com `pnpm e2e` (o `layout.spec` e o `moment.spec` contam cartas com cadeado:
consertar sem afrouxar), o advisor sobre o código, e o PR. Merge só com o "sim" dele.
