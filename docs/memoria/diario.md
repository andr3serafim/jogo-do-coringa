# Diário de trabalho

Uma entrada por bloco de trabalho, a mais nova em cima: data, conta/sessão, o que foi feito, commits, o que ficou e as
armadilhas. O estado de agora fica em `estado.md`; as decisões do autor, em `decisoes.md`.

---

## 2026-12-02 (16): o botão barrado, spec aprovada e plano escrito

- **Pedido:** `decisoes.md` 2026-12-02 (35) a (37).
- **Feito:** brainstorming, spec `2026-12-02-botao-barrado-balao-design.md` (visual escolhido em fotos, aprovada por ele) e o plano
  `docs/superpowers/plans/2026-12-02-botao-barrado-balao.md` (6 tarefas), os dois revisados pelo advisor. Nenhum código. Branch
  `feat/botao-barrado-balao`.
- **Ruling:** o motor ganha dois arquivos (`buff-block.ts`, `blocked-actions.ts`) para não haver import em círculo com o `legal-actions`; o
  cartão da dica entra por portal no `<dialog>` quando o botão está num (no `body` ficaria atrás do menu); o balão da mão **não** entra na
  loja `openTip` (o estado segue no `explained`; o `useDismiss` só o zera); o `sim:dificil` só é pulado se o `record-golden` não gerar diff.
- **Falta conferir na execução:** o Esc dentro do menu no navegador de verdade (o jsdom não simula o `cancel` nativo do `<dialog>`).
- **Ficou com ele:** revisar o plano e escolher como executar; os itens "(revisão)" da spec e o balão da mão passar a fechar com toque fora.

---

## 2026-12-02 (15): a branch do dragão apagada

- **Pedido:** `decisoes.md` 2026-12-02 (34).
- **Feito:** as entradas só da branch copiadas para `arquivo/decisoes-e-diario-2026-11-19-dragao.md`; a `feat/intro-dragao-frente` apagada no
  PC e no GitHub. Não sobra branch local além da `main`.
- **Ficou com ele:** as pastas vazias `D:/jc-deploy`, `D:/jc-inicio`, `D:/jc-jq`, `D:/jc-prof` e `D:/andr3/jc-deploy` (a trava barrou de novo).

---

## 2026-12-02 (14): tudo na main e os worktrees apagados

- **Pedido:** `decisoes.md` 2026-12-02 (33).
- **Feito:** inventário de worktrees, branches locais e remotas e PRs. O teste "a árvore da branch juntada à `main` é igual à `main`" dá
  falso alarme com squash (a memória e o código mudaram depois); o confiável é o PR mesclado no GitHub com `headRefOid` igual à ponta da
  branch, ou a branch ser ancestral da `main`. Todas bateram, fora `feat/intro-dragao-frente` (abandonada). Três casos olhados à mão: a
  `docs/memoria-2026-12-01` (o commit depois do PR #25 já está na `main`), a `feat/online-equipar-vazio` local (o mesmo conserto entrou como
  `105b8ba`) e as fatias 4/4b da direção visual (as remotas são ancestrais da `main`). Removidos os worktrees `D:/jc-deploy`, `D:/jc-inicio`
  e `D:/jc-jq`; o checkout principal na `main`; 66 branches locais apagadas. A regra entrou no `~/.claude/CLAUDE.md` e no `CLAUDE.md`.
- **Armadilha:** o `git worktree remove` no Windows deixa a pasta com as junções vazias do `node_modules` (do pnpm); a trava de segurança do
  Claude não apaga pasta na raiz do disco. Sobraram, vazias, `D:/jc-deploy`, `D:/jc-inicio`, `D:/jc-jq`, `D:/jc-prof` e `D:/andr3/jc-deploy`
  (as duas últimas, de worktrees antigos): ele apaga à mão.
- **Ficou:** a `feat/intro-dragao-frente`; as pastas soltas no checkout principal, fora do git: `.claude/` (o `launch.json` e protótipos) e
  `docs/superpowers/specs/2026-12-01-ajustes-icones-fotos/` (as fotos).

---

## 2026-12-02 (13): o deploy da regra 10 e do PR #34

- **Pedido:** `decisoes.md` 2026-12-02 (32).
- **Feito:** worktree `D:/jc-deploy` na `main` `b570d69`, `pnpm install` e `pnpm deploy:server` (`pnpm check` verde, `vite build`, `wrangler
  deploy`). O `/api/health` responde `b570d69`; versão do Worker `50bfb3fc-d02e-4a8e-8b2b-342d5a750093`.
- **Armadilha:** a primeira tentativa morreu no meio dos testes da web porque a sessão acabou (o log parou sem erro, a tarefa saiu como
  interrompida); não era falha do check. Rodar de novo bastou.
- **Ficou:** apagar o worktree (`git worktree remove D:/jc-deploy`) depois que esta memória entrar; o PR #35 (na `main` em `d0e2f9a`, depois do deploy) fica para outro deploy dele.

---

## 2026-12-02 (12): o merge do PR #35

- **Pedido:** `decisoes.md` 2026-12-02 (31).
- **Feito:** a `main` (com o #34) juntada na branch, conflito só nos três arquivos de memória; o código juntou limpo. Merge por squash com a CI
  deste commit.

---

## 2026-12-02 (2): o "+" do K no J e na Q

- **Pedido:** `decisoes.md` 2026-12-02 (2).
- **Feito:** `CardLetterIcon` (`ui/table/icons.tsx`) perde o parâmetro `mark` e desenha sempre o `Plus` vermelho e a letra puxada para a
  esquerda; `PlayArt.tsx` deixa de passar `mark`; o teste de `play-art.test.tsx` agora confere o "+" vermelho no J, na Q e no K e nenhum
  traço verde (`--color-cura`). Worktree à parte: `D:/jc-jq`, branch `fix/icones-jq-mais` (da `main` `84a93cc`).
- **Conferido:** ele viu no navegador (treino, semente `rj40-1`) e mandou subir; `pnpm check` verde. PR #35.
- **Armadilha:** com o mesmo "+", J, Q e K só se distinguem pela letra (o K com mais de uma opção ainda leva a bolinha do número). A
  memória conflitou com a do PR #33 (já na `main`) no topo de `decisoes.md`, `diario.md` e `estado.md`: juntei as duas entradas.

---

## 2026-12-02 (11): a profundidade na mesa (aprovada)

- **Pedido:** `decisoes.md` 2026-12-02 (29). **Aprovado por ele ("Aprovo")** depois de ver o experimento; a branch `exp/mesa-profundidade` foi unida à `fix/inicio-sem-scroll` (fast-forward) e apagada.
- **Feito:** `styles.css`: `.feltro` com `box-shadow` interno (`--campo-aro`, por `.feltro-voce` e `.feltro-oponente`), `[data-vaga]` como cavidade, e
  o utilitário `filete-ouro-baixo` (o placar) com o fio de luz no alto. Depois, a faixa de baixo no PC: uma bandeja só, de ponta a ponta (`[data-faixa-baixo]`, atributo na faixa de `Table.tsx`; `::before` com `inset: 0`, por baixo do conteúdo; só em `width >= pc`). A 1ª versão eram duas placas (a mão e as ações) e ele pediu uma só: conferido em 1530 × 850 (a faixa e a coluna da mesa com a mesma largura, 107 a 1423 px).
- **Conferido** no navegador (1530 × 850 e 1100 × 620, treino `rj40-1`): o aro escuro no alto dos dois campos, os encaixes como cavidades, o
  placar com o fio de luz. Sem desfoque nem textura (a regra da mesa). O E2E e as medidas (`layout.spec`) não foram rodados: só `box-shadow` e fundo,
  que não mudam a altura de nada.
  worktree (`git worktree remove D:/jc-prof`).

---

## 2026-12-02 (10): a mesa sem o filete marrom

- **Pedido:** `decisoes.md` 2026-12-02 (28).
- **Feito:** `ui/table/Table.tsx`, só a classe da coluna da mesa (tirou `pc:border-x-[6px] pc:border-madeira`) e o comentário acima dela.
- **Conferido** no navegador (1530 × 737, treino `rj40-1`): borda lateral de 0 px, contorno de tinta de 2 px, a mesa de 1316 px de largura.
- **Armadilha:** o diário 2026-11-27 (a moldura) e a decisão 2026-11-27 (3) e (5) ainda falam do filete; valem como história, a atual é a (28).

---

## 2026-12-02 (9): o hover do Coringa

- **Pedido:** `decisoes.md` 2026-12-02 (27).
- **Feito:** a conta da inclinação saiu do `MenuItem` para o gancho `useMenuTilt` (`ui/menu/useMenuTilt.ts`), que a mini carta (com sombra) e o
  emblema (sem) usam; o `Emblem` virou um invólucro `[data-inclina]` (`.menu-emblema-inclina`) em volta do desenho (`EmblemArt`), porque o
  `transform` do desenho é da entrada (`menu-entra`) e da subida de 6 px no hover (CSS, a mesma curva da mini carta). Os testes da mini carta
  seguem iguais; três novos para o emblema em `test/ui/menu-parts.test.tsx`.
- **Conferido** no navegador (Vite do worktree na 5175): com o mouse no emblema, o invólucro vai a `perspective(600px) rotateX(4.8deg) rotateY(8.3deg)`
  e o desenho a `translateY(-6px)`; lint, typecheck e 134 testes de UI do menu verdes.
- **Armadilha:** o repositório não usa o prettier (ele reformata os arquivos inteiros); o estilo é o do ESLint.

---

## 2026-12-01 (8): o Início sem rolagem

- **Pedido:** `decisoes.md` 2026-12-01 (26).
- **Feito:** `packages/web/src/ui/menu/menu.css`. A altura da lista passou a sair de variáveis (`--item-alto`, `--item-vao`, `--lista-alto`)
  que o `.menu-item` e o `.menu-lista` também leem, no lugar do 404 px solto; `--emblema-alto` usa `--lista-alto`. Abaixo de 640 px de
  altura: folgas menores, item de 80 px e mini carta de 49 × 68 (`--mini-largura`, `--mini-altura`, `--mini-coluna`); abaixo de 500 px o emblema
  some. O mínimo da largura do emblema caiu de 200/220 para 110 px.
- **Conferido** no navegador (viewport emulado, escala 1,25): sem rolagem e o último item dentro da moldura em 1530 × 737, 1530 × 900,
  1366 × 650, 1366 × 560, 1366 × 450 e 375 × 667; lint e os testes de UI do menu verdes.
- **Armadilha:** mudou a altura do item do Início? `--item-alto` (e a mini carta, que tem de ser 12 px menor) é o único lugar a mexer.

---

## 2026-12-01 (7): regra 10, a iniciativa põe 1 J e 1 Q por turno nos Bônus

- **Pedido e decisão:** `decisoes.md` 2026-12-01 (25). Branch `fix/iniciativa-no-bonus`, saída da `main` em `88258ec`.
- **Causa:** a regra 9 cortava o 2º J/Q **ao receber** no Equipar; nada limitava pôr o J ou a Q nos Bônus no turno (`mainOptions` só olhava
  o `buffLimit`). Um J guardado de rodadas anteriores entrava junto com outro. Nas partidas de referência da regra 9 havia 2 turnos com 2 J/Q
  da iniciativa; nas regravadas, nenhum (conferido rodando os replays).
- **Feito (spec `2026-12-01-iniciativa-no-bonus-design.md`):**
  - Motor: chave `initiativeBuffCap` (padrão ligado); `turnBuffs` no `GameState` e no `PlayerView`, zerado só no `startTurn` (as janelas de
    reação voltam ao mesmo turno com atribuição direta da fase: conferido em `reaction.ts`); `initiativeBlocks` (em `config.ts`, exportado)
    usado por `legalActions`, `playJ`/`playQ` (erro `INITIATIVE_LIMIT`, depois de conferir a carta: no clique duplo segue
    `CARD_NOT_IN_HAND`) e `noPlayReason` (`INITIATIVE_LIMIT`, depois do `BUFF_LIMIT`). A `initiativeFaceCap` saiu do padrão e o corte fica
    só para os replays da regra 9 (eles levam a config na gravação).
  - Versões: `RULES_VERSION` 10, `STATE_SCHEMA` 10, `PROTOCOL_VERSION` 5. Partidas de referência regravadas (`record-golden`): mudaram 7
    de 11; a `turtle-0` passou de vitória do p2 por vida a vitória do p1 por Exódia.
  - Web: o texto do motivo novo e o do Selvagem sem papel; a linha do resumo de regras (depois da Iniciativa); a dica `initiativeCap` do
    tutorial com gatilho novo (na sua vez, com a iniciativa, o papel já usado e outro do mesmo na mão) e texto novo (escolha minha, revisada
    pelo advisor; ele não viu).
  - Regras: o 5.3 volta a ser só o limite da mão; o 6.3 ganha a exceção.
  - Testes: `initiative-buff-cap.test.ts` (14 casos, inclusive "J, K, o oponente passa, o 2º J barrado" e o Sacrifício depois do J); os
    testes que punham 2 J com a iniciativa usam quem não a tem; os da regra 9 pedem a chave antiga; a tela do replay mostra o corte de um
    replay da regra 9.
- **Ruling:** o caso "J destruído no mesmo turno" não acontece (contra K jogado, a Armadilha só mira a Guarda; contra o ataque, o turno fecha).
- **Para ele:** o Sacrifício com um 2º J segue permitido depois de pôr um J (combo não conta); o Selvagem que sobrou depois do J ainda entra
  como Q ou como A.
- **Fechamento (2026-12-02, "sim, prossiga"):** a `main` `84a93cc` mesclada (conflitos só na memória; a decisão renumerada de (12) para
  (25)); `pnpm check` verde (o teto de 205 KB veio do PR #31); portão do Difícil do zero aprovado (a 67,0%, b 74,5%, p95 139 ms);
  calibração sem mudança de perfil; revisão final do advisor (o protocolo não lista os campos da visão, então o `turnBuffs` chega ao
  navegador; nenhum E2E põe 2 J num turno). PR #33 aberto. **Armadilha:** a pasta de fotos não versionada entrou no commit de merge por
  um `git add docs/superpowers/specs`; tirada no commit seguinte.

---

## 2026-12-01 (6): o merge dos PRs #29, #30 e #31 e o deploy

- **Pedido:** `decisoes.md` 2026-12-01 (23).
- **Feito:** o #29 por squash (`1d23521`); o #30 atualizado com a `main` (conflito só na memória, juntando as entradas (3) e (4)), merge
  automático; o #31 com a branch do #30 juntada antes (conflitos na memória) e, depois do squash do #30, de novo com a `main` (a versão do
  #31 dos três arquivos de memória já continha tudo: `--ours`), merge automático em `698ee01`. Deploy (`pnpm deploy:server`) de um worktree
  novo em `D:/andr3/jc-deploy` (`pnpm install --frozen-lockfile`, 6 s): o `/api/health` responde `698ee01`, versão do Worker
  `53262e38-410a-48c6-a063-967bbf04b0f5`.
- **Armadilhas:** (1) **outra sessão trabalhava na mesma pasta** (`D:/andr3/jogo-coringa`): trocou o branch para `fix/iniciativa-no-bonus`
  (a regra 10) e deixou specs editadas sem commit; o `git switch main` foi barrado por elas. Nada foi guardado nem descartado; o deploy e esta
  memória saíram do worktree à parte. (2) A outra sessão também commitou na `feat/botao-tinta-relevo` (`0d39d9d`: o tema verde como padrão e
  o rosa mais claro, `decisoes.md` (24)), e o commit foi ao ar junto com o #31. (3) O `gh pr merge --auto` não avisa: a espera foi com um
  laço do `gh pr view` a cada 90 s.

## 2026-12-01 (5): os botões de tinta em relevo

- **Pedido e decisão:** `decisoes.md` 2026-12-01 (12) ("Impressão que está causando é que ele já está pressionado"; escolheu a variante B).
  Branch `feat/botao-tinta-relevo`, saída da `main` em `8d298de` (a (3) está no PR #29 e a (4) no PR #30, cada uma na sua branch).
- **Causa:** a face de tinta com a borda de tinta, sobre a barra escura: o botão perdia o contorno, e só a sombra de madeira (embaixo e à
  direita) ficava à vista, lida como a beira de um buraco.
- **Feito:** `styles.css`, a regra `.carimbo.carimbo-tinta` logo depois do `.carimbo-grande`: o grão por cima de um degradê (a tinta com 28% de
  papel no alto, a tinta pura a partir de 75%) e o fio de luz de 2 px por dentro da borda de cima, junto da sombra de madeira. Fica antes do
  `:active` (especificidade maior: no toque o relevo some com a sombra) e do `:focus-visible` (mesma especificidade, depois: o anel de foco
  vale). As variantes foram comparadas no navegador com CSS injetado (fotos fora do git em
  `docs/superpowers/specs/2026-12-01-ajustes-icones-fotos/`: `botoes-tinta-variantes.jpg` e `botoes-tinta-relevo-mesa.jpg`).
- **Depois, o relevo em todos (`decisoes.md` 2026-12-01 (13)):** a regra da tinta virou a base do `.carimbo`, com variáveis
  (`--carimbo-luz`: a face com 22% de branco; `--carimbo-fundo`: a face com 12% de tinta; `--carimbo-brilho`: o fio de luz;
  `--carimbo-relevo`: o degradê luz → face a 75% → fundo) e uma sombra fina por dentro da borda de baixo. A tinta troca a luz e o brilho pelo
  papel (a variante B aprovada). O `.carimbo-grande` põe o grão por cima do `--carimbo-relevo`. O `Button` de `ui/parts.tsx` fora do menu
  (o fim da partida, a dica do tutorial) e as ações do `GameMenu` passaram a ser carimbo (a cor pelo tom, nunca por `bg-*`, que o degradê
  cobriria; o perigo com `border-vermelho text-vermelho`). O menu do Início usa o mesmo carimbo e ganha o relevo junto. De fora: os ícones do
  alto do campo, as escolhas e as chaves do menu, o botão do cemitério. Fotos no navegador: a barra da mesa (tinta, papel, vermelho), o
  Equipar (papel e ouro) e o menu da partida. UI: 1710 verdes.
- **Por fim, os controles que tinham ficado de fora (`decisoes.md` 2026-12-01 (14)):** `.carimbo[data-marcada]` no `styles.css` (a opção
  marcada afundada: a tinta, deslocada pela sombra, o degradê escuro em cima e a sombra por dentro); `LookChoice` e `HpChoice` fora do Início
  com `carimbo carimbo-papel` e o `data-marcada` em toda opção marcada (antes só no Início); a `Switch` de `ui/parts.tsx` como carimbo de
  papel; o `MenuButton` (tinta → `carimbo-papel`, papel → `carimbo-tinta`), o `HistoryButton` e o "Fechar" do histórico como `carimbo-tinta`;
  a `.lapide` com o fio de luz; a `.menu-opcao` do `menu.css` com o relevo e a marcada afundada. Fotos (fora do git):
  `menu-partida-relevo.jpg` e `mesa-icones-relevo.jpg`. UI: 1710 verdes.
- **E o Início (`decisoes.md` 2026-12-01 (15)):** `.menu-item` no `menu.css` com a placa (`--menu-placa`: o degradê branco 12% → preto 22%
  em transparência), a borda de tinta de 3 px, os dois fios por dentro e a sombra de madeira de 4 px; `.menu-lista` com `gap: 12px`; o realce
  do hover e do foco vai por cima da placa; o `:active` afunda (com `data-movimento-reduzido`, só o `brightness`). Fotos (fora do git):
  `inicio-menu-variantes.jpg`, `inicio-placa-verde.jpg` e `inicio-placa-rosa.jpg`.
- **Depois, no Início (`decisoes.md` 2026-12-01 (16) e (17)):** a `.menu-item` sem borda e com a sombra `0 3px 0` preto 20% (o `:active`
  desce 3 px e tira a sombra); o `Emblem.tsx` com três degradês de ids fixos (`emblema-face`, `emblema-luz`, `emblema-brilho`; o emblema só
  aparece no Início), o disco de espessura (cy 158) e os brilhos; a `.menu-relevo` nova no `menu.css` (entre o grão e a vinheta, no
  `MenuScreen.tsx`): dois SVG embutidos (`feTurbulence` 0,16 / 3 oitavas / `surfaceScale` 1,1 em 200 px; 0,01 / 2 / 5 em 640 px), luz a
  235° e 30° de elevação (o plano fica em cinza médio, neutro no `soft-light`), opacidade 0,6. **Reprovada por ele e desfeita** (`decisoes.md` 2026-12-01 (18)): a `.menu-relevo` saiu do `menu.css` e do
  `MenuScreen.tsx`, o fundo voltou ao de antes. Fotos (fora do git): `inicio-relevo-verde.jpg`,
  `inicio-relevo-rosa.jpg`, `emblema-profundidade.jpg`.
- **E as cartas (`decisoes.md` 2026-12-01 (19)):** `[data-card-id]::after` no `styles.css` (só CSS, nada no JavaScript inicial): o degradê
  transparente → preto 12% no último quarto e três fios por dentro (branco 90% em cima, branco 50% à esquerda, preto 20% embaixo). Fica fora
  do `box-shadow` da carta (o `anel-ouro` e o foco) e do filtro da mão. Conferido no navegador com o Cordel e com o Bestiário (a fileira de
  arte) e na mão; o fantasma do arrasto não tem `data-card-id` e fica sem. Foto (fora do git): `cartas-relevo-borda.jpg`.
- **O monte, o cemitério e os totais (`decisoes.md` 2026-12-01 (20)):** só CSS no `styles.css` (o `[data-monte-verso]` com o degradê
  por cima das listras, o fio de luz e a sombra `0 2px 0`; a `.lapide` com o pé escuro e o `:has(> button:active)` que afunda; o
  `.lider-total` com os dois fios por dentro; `span:has(> [data-total]) > span > svg` com o `drop-shadow` duro; o `text-shadow: 0 2px 0` no
  `.total-fileira` e nas contas `[data-monte] [data-numero]` e `[data-lapide] [data-numero]`) e o `BUTTON` do `GraveyardDialog.tsx` como
  `carimbo carimbo-papel`. Fotos (fora do git): `mesa-monte-totais-relevo.jpg`, `cemiterio-aberto-relevo.jpg`.
- **As cartas de arte (`decisoes.md` 2026-12-01 (22)):** `[data-card-id]:has([data-anel-arte])::after` com os fios fracos, e o `[data-valor]`
  e o `[data-valor] ~ svg` (o naipe) com `z-index: 1` (o `::after` pintava por cima deles). Conferido com o Bestiário na mão; o Cordel com o
  fio de antes. Foto (fora do git): `cartas-arte-relevo.jpg`.
- **O teto (`decisoes.md` 2026-12-01 (21)):** o push de `7d75aab` foi barrado pelo smoke: o emblema de (17) levou o inicial a 205 008 bytes
  gzip (208 acima de 200 KB). O teto subiu para 205 KB (`BUDGET_BYTES` no `scripts/smoke.ts`, o `CLAUDE.md` e dois comentários que citavam
  os 200). Folga agora: ~5 KB.
- **Conferido:** no treino `flick` (rodada 3, o A escolhido), os dois ROUBAR com o `box-shadow` e o degradê novos, ao lado do Cancelar e do
  Atacar. Só CSS: nada no JavaScript inicial.

---

## 2026-12-01 (4): o alvo do Roubo é a carta da mesa

- **Pedido e decisão:** `decisoes.md` 2026-12-01 (11) (o print da barra com os quadrados 9, 7, 4 e 2; perguntado, "Só o Roubo"). Branch
  `feat/roubo-na-mesa`, saída da `main` em `8d298de` (a (3), a barra de rolagem, está no PR #29, em outra branch).
- **Feito:**
  - `ActionBar.tsx`: a `TargetList` só aparece quando nenhum alvo é de fileira (`listed`); ela ficou só com as especiais (o mapa de cartas sem
    as fileiras, o efeito sem o ramo do `stealPreview`). `TargetArt.tsx` ficou só com a mira (`zone: BuffZone`); o desenho da numérica com o
    disco da fileira saiu.
  - `PlayTable.tsx`: `tableOnly` (a jogada tem alvo de fileira) e `tableTargets` (id → `stealEffectText` da prévia do motor), que descem pelo
    `Table` ao contexto (`TableUi.tableTargets`). O foco, ao escolher o ROUBAR, vai à primeira `[data-campos] button[data-alvo="true"]` pelo
    `moveFocus` (foco da mesa: não apaga a marca "novo"; no celular, o `focus()` rola os campos até ela). Na ordem do DOM a Defesa do
    oponente vem antes do Ataque: o foco cai na primeira numérica da Defesa dele.
  - `TableCard.tsx` / `Card.tsx`: a carta-alvo do Roubo entra no Tab (sem o `tabIndex=-1`, que segue nas especiais da Armadilha e do
    Sacrifício) e leva `targetNote`: no nome acessível, depois de "alvo possível" ("8 de copas, sai primeiro, alvo possível, −8 para Bot · sua
    vida já está cheia"), e no `title`.
  - `tutorial-copy.ts`: a dica `steal` dizia "O botão do alvo mostra a conta"; agora diz o caminho (o A, o Roubo para o Ataque ou a Defesa, a
    numérica dele na mesa).
  - Testes (`test/ui/action-bar.test.tsx`): os dois do Roubo passam a clicar na carta da mesa (sem a lista "Alvos", foco na primeira, prévia
    no nome e no `title`); um novo confere que a Armadilha segue com a lista e a especial da mesa fora do Tab. UI: 1711 verdes.
- **Conferido no navegador** (treino `flick`, rodada 3, a 1280 × 760): a barra sem quadrados, as 6 numéricas do Bot com o anel de ouro, o foco
  na primeira com a prévia no nome; o toque no 8♥ roubou para o Ataque (30 → 38) e o A foi ao cemitério.
- **O teto do JavaScript inicial:** o primeiro push foi barrado pelo smoke por 1 byte (204 801 de 204 800 gzip). Enxugado no código novo
  (o `tableOnly` e o mapa da prévia num `useMemo` só, o seletor do foco `[data-campos] [data-alvo]`, o `targetNote` sem repetir o
  `target`): folga de 6 bytes. A próxima mudança no pacote inicial vai bater no teto: decidir com ele (subir o orçamento ou tirar algo do
  inicial).
- **Para ele:** a prévia do Roubo (o dano e a cura) agora só aparece na dica do mouse e no leitor de tela; no toque do celular, não há onde
  vê-la antes de roubar (antes estava no `title` do quadrado, também invisível no toque).

## 2026-12-01 (3): a barra de rolagem que pisca no PC

- **Pedido:** um print dele, no PC: com a cura passiva (ou outra marca) à vista, a barra de rolagem da página aparece e some sozinha. Branch
  `fix/scroll-marcas`, saída da `main` em `8d298de`.
- **Causa (medida no navegador, sem palpite):** no PC a faixa de baixo do `Table.tsx` (a mão e os botões) é `pc:flex-1` com base 0 e
  `pc:pb-0`; os campos (`[data-campos]`, `pc:flex-initial min-h-0`) encolhem e rolam por dentro quando não cabem. Aí a faixa fica no mínimo,
  colada no pé do `<main>` (`h-dvh overflow-y-auto`), e o que desce além da caixa entra na rolagem do `<main>`: a carta sem jogada
  (`li[data-sem-jogada]`, `translate: 0 8px`) dá 8 px fixos (barra parada); o fio de ouro da que joga (`li[data-joga]::after`, 4 px abaixo)
  sobe e desce com a respiração (`respira`, 3,6 s), e o excesso oscila 4 → 1 → 4 px, o que pisca a barra quando a conta passa por zero. As
  marcas são só um jeito de chegar lá (crescem a coluna dos especiais); uma tela de PC baixa chega sem marca nenhuma (1400 × 700 e 1366 × 657
  já tinham a barra parada no primeiro Equipar).
- **Feito** (`b4b96f5`): `pc:pb-2` na faixa (8 px, o maior desses deslocamentos; a faísca do Atacar armado sai ~5,5 px e o afundar do
  carimbo 3 a 4 px; a inclinação da carta no mouse, ~2 px). Teste novo no fim do `e2e/layout.spec.ts`: treino `e2e2631-1` a 1366 × 657, os
  campos rolando, o J sem jogada na mão, 40 amostras em 4 s sem `scrollHeight > clientHeight` nem barra no `<main>` (sem a folga: 8 px e a
  barra de 15 px; conferido no navegador tirando a folga à mão). O jsdom não vê isso; só o E2E.
- **Medido com a folga:** zero excesso a 1400 × 915 (com marcas injetadas e as cartas respirando), 1400 × 700, 1366 × 657 e 1024 × 768.
  **Custo:** com sobra na faixa, a mão e os botões sobem 4 px; com os campos rolando, eles têm 8 px a menos. A carta sem jogada, que antes
  ficava cortada 8 px no pé da tela nessa situação, agora aparece inteira.
- **Não mexido:** o achado antigo da espada da iniciativa (`scrollWidth` do `<main>` ao passar do PC para 360 px), da mesma família;
  `scrollbar-gutter` ou `overflow: clip` no `<main>` só escondiam o sintoma (o primeiro deixa a barra piscar; o segundo corta a rolagem de
  reserva).

## 2026-12-01 (2): ajustes pontuais nas figuras (o "+" do K, o "^^", o ROUBAR, o espelho triangular)

- **Pedido e decisão:** `decisoes.md` 2026-12-01 (8). Duas perguntas (o Roubo com os destinos do Equipar; o triângulo nos quatro lugares do
  Reflect), as duas na recomendação. Branch `feat/ajustes-icones-2026-12-01`, saída da `main` em `7cd95f7`.
- **Feito** (`a8b9c40`, `aecdabb`), tudo em `ui/table/icons.tsx`, `PlayArt.tsx` e `MirrorMark.tsx`:
  - `CardLetterIcon` troca o `plus` (que já desenhava o "^") por `mark: 'up' | 'plus'`: os bônus com o chevron duplo verde (traço 1,5, a
    junta padrão em quina), a Guarda com o `Plus()` vermelho de antes; com a marca, a letra anda para x 9,8 e a bolinha do "Pôr N K" vai junto
    (cx 17,2, colada à perna).
  - `StealIcon`: o "ROUBAR" e, embaixo, as `CrossedSwords` de prata (escala 0,7, maiores porque são finas) ou o `ShieldFace` azul (0,6); os
    dois saíram do `AttackIcon` e do `DefenseIcon`, que agora os usam.
  - `ReflectIcon` e `CancelReflectIcon`: o `FlatMirror` (exportado do `MirrorMark`, o mesmo desenho do espelho pequeno da zona) encolhido à
    caixa de 24; o Anular com o risco vermelho de antes. Vale no botão, na `MarkFigure`, no título da zona e no Anular.
  - Testes: a marca do canto e o Roubo no `play-art.test.tsx`; o `MIRROR_PATH` no Reflect e no Anular no `action-bar.test.tsx`.
- **Armadilha (orçamento):** o primeiro commit passou 80 bytes gzip do teto de 200 KB do JavaScript inicial (a `main` tinha só 26 de folga;
  as figuras novas custaram ~105). O segundo commit enxuga sem mudar desenho: o espelho compartilhado, o chevron e os dentes da Armadilha em
  coordenadas relativas (a mesma geometria), sem atributos que já são o padrão do SVG. Folga agora: 36 bytes. **Quem mexer no pacote inicial
  vai bater no teto:** para medir em bytes (o smoke arredonda a 0,1 KB), some o gzip dos scripts e `modulepreload` do `dist/index.html`.
- **Fotos:** uma página de rascunho (as figuras renderizadas com `renderToStaticMarkup`, com as cores e as fontes do jogo, servida por um
  servidor estático fora do git), não o jogo: as figuras não dependem do layout da mesa.
- **Fechamento:** PR #27 mesclado por squash (`99da6d1`) com o "sim" dele (2026-12-01 (9)); o `e2e` da CI caiu duas vezes ao instalar o
  Chromium (os servidores do Ubuntu sem resposta, antes de qualquer teste): rodar o job de novo resolveu. Deploy a pedido dele (2026-12-01 (10)):
  no ar `99da6d1`, com a regra 9 junto.

---

## 2026-12-01: a proteção da `main` e a regra 9 (o limite de 1 J e 1 Q da iniciativa)

- **Repositório:** auto-merge ligado; ruleset "main: check e e2e verdes" (exige os dois checks, barra force-push e apagar a `main`). Sem
  ele, o PR #24 tinha entrado antes da CI. O PR #25 (memória) já entrou esperando a CI.
- **Regra 9** (`decisoes.md` 2026-12-01 (3) a (5); spec `2026-12-01-limite-iniciativa-design.md`; plano `plans/2026-12-01-limite-iniciativa.md`,
  execução nativa, branch `feat/limite-iniciativa`): `9fc1b64` (motor, partidas de referência, versões, sim e web, num commit só, porque o
  typecheck do pre-commit é do repositório inteiro) e `42b88f4` (a dica do tutorial).
- **Ruling:** o replay antigo é testado apagando a chave da config do `setup` (é o que um replay gravado sem ela tem).
- **Ruling:** a faixa usa o `eventText` do sim (a mesma frase do histórico, como pede a spec); o texto do sim separa as cartas com "e".
- **Ruling:** o corte é mudo, como a queimada do limite da mão (que já era muda): "o mesmo som" é nenhum.
- **Ruling:** o teste da previsão do tutorial ampliou o teste que já existia da BURN (conta o corte também) em vez de um segundo teste.
- **Medido:** mudaram só as 5 partidas de referência previstas, cada uma com um corte; a `TUTORIAL_SEED` segue `tutorial-381`.
- **Armadilhas:** o `makeConfig` faz spread, então `{ initiativeFaceCap: undefined }` explícito desliga o corte (é assim que os replays antigos
  ficam sem ele; não mude). O pre-commit faz o typecheck da árvore: um tipo novo na união `GameEvent` obriga a commitar os consumidores juntos.
- **O autor delegou ao advisor** as decisões até o fim da sessão (`decisoes.md` 2026-12-01 (6)); o fechamento é a (7).
- **Verificação:** `pnpm e2e` verde (139, 4 pulados); portão do Difícil **aprovado** do zero (69,0% · 72,5% · p95 134 ms); calibração quase igual
  (greedy: a iniciativa vence 50,0%, Exódia 1,0%, no limite da meta; o "Fallen is Back" já reprovava antes).
- **Revisão final** (revisor novo sobre a branch inteira): nenhum crítico; dois importantes, corrigidos:
  1. **O corte da rodada 1 saía mudo:** o `createGame` jogava fora os eventos da criação. Agora devolve só os `InitiativeCapPenalty` (`events` no
     `CreateGameResult`), que vão no primeiro `state` do servidor (o `recent` e o `makeStep`), do treino e no quadro 0 do replay (sem passo novo),
     e no terminal do sim. A mesa abria com o primeiro `state` dado como assentado (`useBeatPlayer`): a exceção estreita `opensWithCut` toca as
     batidas do `state` de abertura só quando ele é ao vivo e só traz o corte. Testes: motor, servidor, treino, replay e a tela (`training.test`,
     semente `corte-1`: o Bot perde uma Q), todos vistos falhando sem a correção; conferido no navegador (faixa e histórico).
  2. **O resumo de regras do jogo** (`RULES_SECTIONS`, `copy.ts`) ganhou a linha da regra 9, antes da do limite da mão.
- **Minors adiados:** o `expect(cuts > 0)` do `tutorial-seed.test` soma o corte da rodada 1 (que a previsão lê do mesmo cemitério); o `keptOf` do
  `medir-especiais.ts` recalcula o corte em vez de ler o evento (hoje coincidem); o `runGame` do sim não vê a distribuição da rodada 1, então a
  medição das especiais deixa a rodada 1 de fora. **Ruling:** recarregar a página do treino na rodada 1 repete a faixa do corte (o treino recomeça a
  partida); sem efeito no online, onde a reconexão vem como `resync`/`catchUp`.

---

## 2026-11-30 (noite): PR #23 mesclado

- Rodadas de arte com ele (`decisoes.md` 2026-11-30 (10) a (14)): Sacrifício = pentagrama com o J ou a Q em papel; letras J, Q e K pequenas de papel
  nos botões novos, J e Q com o "^" verde; Roubo em texto ("ROUBAR" + J/Q); a bolinha do "Pôr N K" colorida pela quantidade; a Armadilha = a
  Coroa de dentes, escolhida num canvas do Claude Design com 5 direções. Merge por squash (`3913259`), com `check` e `e2e` verdes.
- **Armadilha:** o repositório não permite merge automático (`Auto merge is not allowed`); o autor pode ligar em Settings › General.

---

## 2026-11-30 (tarde): as tarefas depois dos testes, medição e direções (`decisoes.md` 2026-11-30 (5))

- **Feito (branch `feat/ajustes-2026-11-30`):** as quatro tarefas registradas com as escolhas dele; o monte conferido no motor (um só, dos
  dois); a medição das especiais (`packages/sim/scripts/medir-especiais.ts`, `notas/medicao-especiais.md`, `packages/sim/reports/especiais.md`):
  o J é a especial que mais decide. A spec `2026-11-30-ajustes-pos-testes-design.md`, revisada pelo advisor (achados: Pôr N K e o Sacrifício
  do Selvagem ficariam iguais no toque sem número/disco, viram pergunta; a direção "zona partida" saiu por parecer a letra partida reprovada;
  medir a quebra de linha em vez de só fotografar). Fotos das direções no `fotos.mjs` (fora do git).
- **Ruling:** o Sacrifício não alcança o K (J abate J, Q abate Q): o quadro dele tem só J, Q e Selvagem.
- **Medido:** a linha do Equipar no PC, hoje, não quebra entre 1024 e 1600 px (o "abaixo de 1280 quebra" dos limites conhecidos não se
  reproduziu no treino `e2e2631-1`); com o quadrado de 72 px, quebra de 1024 a 1136 px.
- **Armadilha:** no tom de tinta (as jogadas especiais), as figuras de forma cheia de tinta (a torre, o escudo) viram só contorno de papel.
- **Depois das escolhas dele** (`decisoes.md` 2026-11-30 (6) a (8)): o código (`6269365` a variante no motor; `d226b35`, `79d06b8`, `ee7cd80` a web)
  e a variante medida (`14d87a8`: quase não mexe no peso do J).
- **Ruling:** a variante `initiativeFaceCap` não emite evento (só a medição a liga; se virar regra, ganha evento, aviso e `RULES_VERSION`). O
  script conta o que ficou com o jogador: o primeiro `CardsDealt` de um passo é de quem tem a iniciativa.
- **Ruling:** `TwoLine`, `SECONDARY`, `Seal` e as regras `.carimbo-selo` saíram (sem uso); o `stamp-ink.ts` só procura `.carimbo`. O
  `kingCountOf` mora no `model/plays.ts` (o lint barra componente escolhido no render e export que não é componente no `.tsx`). O
  `expectTile` do `stamp-buttons.test` ignora os `span` dentro de `aria-hidden` (a arte da jogada é um `span` sem texto).
- **Ruling:** as figuras na face de tinta: o que é cheio de tinta vira contorno de papel; a Armadilha de traço sumia, e as mandíbulas viraram
  peças cheias de prata com a serrilha grande.
- **Medido:** a linha do Equipar no celular (360, 375, 390 px) tem 300 px e não quebra; no PC quebra de 1024 a 1136 px (aceito).
- **Fotos:** `fotos-implementado.mjs` (fora do git) toca a mão pelo teclado (o clique do Playwright espera a carta parar, e a mão da vez
  balança); a "vitrine" importa os módulos do Vite (`/src/ui/table/PlayArt.tsx`, o React de `/node_modules/.vite/deps/`) e monta os
  quadrados reais na barra, para o que a partida não mostrou (o Bot não tinha especial em campo: a mira não apareceu em jogo).
- **Ficou:** o E2E pela CI no PR; a escolha dele sobre a próxima variante (e se a chave `initiativeFaceCap` fica).

---

## 2026-11-30: a carta que fica (regra 8), o motor (`decisoes.md` 2026-11-30 (1) e (2))

- **Feito (branch `feat/carta-fica`):** spec `docs/superpowers/specs/2026-11-30-carta-fica-design.md`, revisada pelo advisor. No motor, o
  evento `RowCardKept` (`EMPTY_DEFENSE`: a frente do Ataque fica contra a Defesa vazia, também no Reflect; `NO_ATTACK`: a frente da Defesa do
  oponente quando o turno acaba com o Ataque vazio, no Encerrar turno e no `TIMEOUT`, pelo `endTurnWithoutAttack`). O J do Absoluto sai como
  sempre (P4); o Reflect contra Reflect não avisa (P1). `RULES_VERSION` 8, `STATE_SCHEMA` 8, `PROTOCOL_VERSION` 3. A linha do histórico no
  `sim/play/text.ts` (a web usa o `eventText`). `marks.ts`: o `RowCardKept` do seu Ataque liga o J gasto do Absoluto. Regras escritas (6.4,
  7.4 passo 5, 10.1 item 4) e a ajuda (`copy.ts`). Na web o evento é `quiet` (sem batida) até o autor escolher o aviso pelas fotos.
- **Ruling:** chave `keepAttackOnEmptyDefense` no `RulesConfig` (`true` no padrão; sem ela, a regra de antes). Sem chave, as quatro fixtures
  do E2E divergiam nos passos 36 a 102 (uns 7 specs apontam passos depois) e a legada da Ressurreição no 102; com ela, todas reproduzem até o
  fim com o mesmo resultado, e as partidas guardadas no navegador também. Só o ramo `EMPTY_DEFENSE` lê a chave. As fixtures só sobem o
  `rulesVersion` para 8 (a faixa "outra versão" não aparece nos E2E).
- **Ruling:** sementes que mudaram por serem partidas com o `DEFAULT_CONFIG`: o E2E da Ressurreição `e2e-quadra-47` (a janela na rodada 4,
  como a `e2e-quadra-36` antes; achada pelo `findResurrectionSeed(120)`), o teste do K do jogador no `LocalRoom` (`treino-2`) e o digest do
  roteiro do sim (`node packages/sim/scripts/roteiro-digest.ts`: 91 passos).
- **Armadilha:** um comentário entre dois `case` reprova no `no-fallthrough` do ESLint; ponha o comentário acima da lista.
- **O cadeado** (`decisoes.md` 2026-11-30 (3); `7126994`): `model/kept-locks.ts` (liga no `RowCardKept`, sai quando o turno seguinte acaba:
  `TurnStarted` com o cadeado já começado, ou `InitiativeDecided`; o `GameOver`; a carta fora da fileira dele), na sessão e no replay;
  `KeptLock.tsx` no `<li>` da carta (o `LockIcon` de 16/18 px, área de 24 px metade fora da carta, `data-sem-pulo`, dica do `useMarkTip`).
- **Ruling:** o `RowCardKept` virou batida `move()` (antes `quiet`): o cadeado aparece a partir dela (`keptShown`). Conferido que o relógio
  não muda: o `stepAllowanceMs` só conta cenas, momentos e cura (`local-room.test`, `timeline.test` iguais).
- **Ruling:** o `resync` zera os cadeados (achado do advisor): ao contrário da desolação, o cadeado não se deduz da `view`, e os
  `TurnStarted` perdidos não chegam; sem isso, um cadeado velho ficaria até dois turnos a mais.
- **Medido nas fotos** (`implementado-*.png`, fora do git): no celular (390 px) a carta tem 33 px; a área de toque de 24 px passa 8 px sobre a
  vizinha, mas a figura de 16 px não cobre o número dela.
- **O mesmo desenho** (`LockIcon`) é o cadeado da carta da mão sem jogada; aqui fica no canto da carta da mesa, com a dica.
- **Portão do Difícil** (`1f1994b`, `--recomecar`): aprovado, (a) 65,5% → 67,5%, (b) 74% → 71,5%, p95 134 → 256 ms (a calibração rodava
  junto, disputando CPU; segue abaixo de 300). **Calibração** (`3066e34`): greedy × greedy, mediana 12 → 13 rodadas de Ataque, p90 24 → 23,
  nenhuma no teto. A dica do Equipar no tutorial ganhou "(contra a Defesa vazia, ela fica)" (`15f6bae`).
- **E2E local** (`CI=true pnpm e2e`): 137 passaram, 2 falharam, os dois por causa da regra:
  - `training.spec` (a partida `e2e2631-1` mudou: o 7♠ e o 10♥ ficam; o Bot dá 34, não 50; vidas 449 e 480). Valores refeitos, e o teste
    agora confere o cadeado do 10♥ do Bot no Equipar da rodada 4 (ficou no último turno da rodada 3) e o nome acessível dele.
  - `looks.spec` (aparência na mesa do treino): usava a semente da Ressurreição, que virou `e2e-quadra-47`; nela a iniciativa nasce com o
    Bot, e a espada fica no retrato dele, à direita. **Achado (não consertado, para o autor):** depois de a janela passar do PC para 360 px,
    o Chrome deixa o `scrollWidth` do `<main>` preso na borda antiga da espada (1209 px), mesmo com ela já no lugar (nenhum elemento passa da
    borda); o `<main>` corta o excesso, então nada rola de verdade. Esperar quadros não resolve. **Ruling:** a spec ganhou semente própria
    (`e2e-quadra-36`, a de antes), sem mexer no critério. Um conserto possível seria `overflow-x: clip` no placar; fica com ele.
- **PR #22** aberto. Ele subiu os servidores para testar (o `.claude/launch.json`, fora do git, só tinha o `web`: ganhou o `server`,
  `pnpm dev:server` na 8787), testou ("ok, tudo certo") e pediu, antes do merge, o menu da partida fechando com o clique fora
  (`decisoes.md` 2026-11-30 (4)): `closeOnBackdrop` no `Modal`, só no `GameMenu` (`9dcee12`). **Ruling:** o `::backdrop` entrega o clique ao
  próprio `<dialog>`, e o respiro de papel da moldura também é dele, então só fecha o clique com o alvo no `<dialog>` e fora da caixa dele
  (conferido no navegador: o fundo fecha e devolve o foco ao botão do menu; a borda interna e o texto não fecham). Achado do advisor: o
  clique que desce num item e sobe no fundo (arrastar para desistir, selecionar texto) também caía no `<dialog>` e fechava; agora o toque tem
  de **começar** no fundo (`onPointerDown` guarda), com teste e conferido no navegador.
- **Memória consolidada:** as entradas do diário de 2026-11-14 a 2026-11-19 foram para `arquivo/diario-2026-11-14-a-2026-11-19.md` (o
  diário tinha 108 KB); o `estado.md` reescrito para o fim do bloco; o `CLAUDE.md` lista o arquivo novo.
- **Merge autorizado** por ele (2026-11-30 (4)): squash, com `check` e `e2e` verdes na CI.

## 2026-11-28 / 29: botões de jogada só com ícone, fileiras alinhadas, menos texto (`decisoes.md` 2026-11-28 (1) a (10) e 2026-11-29 (1))

- **Feito (branch `feat/botoes-so-icone`):** as artes das fileiras na mesma vertical e a conta "× N" fora (`Row.tsx`); o medalhão do líder longe do
  número; as lâminas do "Equipar ataque" de prata (`--color-prata`); todo botão de jogada vira o quadrado só com a figura (`TileButton`,
  `.carimbo-botao`, 64/72 px), com o nome em `sr-only` e na dica do mouse; o botão principal (Confirmar, Atacar, Encerrar turno, Passar) é largo e
  preenche o vão dos dois destinos (`--botao-largo`, `.carimbo-vao`), e o destino único também; ícones novos (Encerrar turno, Cancelar); o
  texto de status, o gatilho da reação e os três textos da faixa do meio só para o leitor de tela; o contorno de foco dos painéis de baixo
  (`[data-painel]`) fora; os alvos do Roubo em quadrado com a numérica e o disco da fileira (`TargetArt`).
- **Desfeito a pedido:** a arte de "quebrar" uma especial do oponente (as duas versões); esses alvos voltam a ser botões de texto (`TwoLine`,
  restaurado no `controls.tsx`). `decisoes.md` 2026-11-29 (1).
- **Ruling (escolhas técnicas):** o `--botao` mora no `:root` (o `.carimbo-vao` o lê); o vão usa `min-width`, não `width`, porque com as duas
  fileiras cheias há três destinos; o foco por código nos painéis fica, só o contorno sai; `ABSOLUTE_ATTACK_TAG` e as classes `carimbo-tira`,
  `carimbo-etiqueta`, `carimbo-atacar-titulo` e `carimbo-destino-palavra` saíram (sem uso).
- **Testes:** os testes de UI que descreviam o retângulo, a tira e a palavra foram reescritos para o quadrado; dois E2E de toque do celular
  (`drag.spec`) agora rodam a 390 × 640 (a 390 × 844 os campos cabem e não rolam mais: a barra encolheu); o `training.spec` espera o gatilho da
  reação só em `sr-only`.
- **Armadilhas:** o foco do painel era o `:focus-visible` global (não um estilo do painel); o seletor `:scope > span` de um teste pega o próprio
  desenho do botão; o vão fixo estoura com 3 destinos se for `width`; texto com crases dentro de aspas no shell vira comando (use o Edit).
- **Fica com ele:** a prévia do Atacar e o detalhe das especiais só aparecem agora no leitor de tela e na dica do mouse (no toque, não); a lista
  "Jogadas" da carta segue em texto; o Atacar e o Passar não têm selos, então "fixo" só vale no Equipar.

## 2026-11-27 (4): o PR #18 mesclado

- **Merge** por squash (`c1c1798`), com os quatro jobs verdes na ponta `1d4dd66` e o E2E local inteiro (139 passaram, 4 pulados),
  aprovado por ele para esta sessão (`decisoes.md` 2026-11-27 (4)). O deploy é dele.
- **Os limites conhecidos** foram para o `estado.md` (a quebra do Confirmar abaixo de 1280 px, as especiais acima do Atacar na coluna de 30%,
  a altura das especiais no celular, a mão sobreposta a 1024 com 4 especiais, a moldura que encolhe, a faixa da dica com 2 a 3 linhas).

## 2026-11-27 (3): a moldura limitada, os E2E e o merge

- **E2E da CI (rodada `bf97577`):** `online.spec` esperava "Duda voltou" à vista no histórico do PC (agora gaveta: `toBeAttached`);
  `tutorial.spec` a 360 × 640: com dois Devastar e o Atacar empilhados, a dica 5 saía da janela dos campos (168 px para 179): o título das
  especiais com 20 px no celular (cabe numa linha; 216 px). `ae14f12`.
- **E2E local (`CI=true pnpm e2e`):** 138 passaram e 1 falhou: o `training.spec` pedia o destino por `/Defesa/` e o nome agora é
  "Equipar defesa" (`/defesa/i`).
- **Achado do advisor:** a moldura de 7% apertava a coluna dos botões (o Confirmar quebrava até a 1440). `decisoes.md` 2026-11-27 (5): a
  moldura limitada e o vão de 4 px; medido (`colunas.mjs`, 1024 a 1920): os quatro botões numa linha em todas; o Confirmar numa linha a
  partir de 1280.
- **Conferido no código:** a cena (`BeatOverlay`, `z-50`) e a camada de efeitos (`z-40`) são irmãs da mesa no palco; a faixa da dica
  (`z-20`, dentro do `main` `isolate`) fica abaixo delas.

## 2026-11-27 (2): as três colunas e a moldura (`decisoes.md` 2026-11-27 (2) e (3))

- **Pedido:** "Estou insatisfeito com o resultado", com os prints riscados; as respostas viraram a grade de três colunas no PC.
- **`e59ada5`:** a faixa de baixo em `pc:grid-cols-[35fr_65fr]`; a barra, o Equipar (o `data-disposicao` com `pc:col-span-2`, porque o
  `Panel` também é grade), a ordem e a Ressurreição em `pc:grid-cols-[35fr_30fr]`, os botões em `pc:col-start-2`; a mão
  `pc:justify-self-center`; sai a `pc:min-w-[640px]` da barra (as colunas fixas resolvem a mão cheia). Os destinos de fileira com a palavra
  (`.carimbo-destino-palavra`, 72/76 px) e o desenho marcado (`AttackIcon`/`DefenseIcon` com `marked`; `--color-azul`); o nome acessível é
  a palavra (o `title` guarda o nome do terminal). `MAIN_SIZE` com `pc:min-w-[260px]`.
- **A moldura:** `pc:px-[7vw]` no `main` e `pc:border-x-[6px] pc:border-madeira` na coluna da mesa.
- **Medido (`colunas.mjs`):** a 1378, 1280 e 1024 px, o centro da mão, das numéricas e dos botões coincide com o da sua coluna (±1 px);
  os botões do Equipar ficam parados a cada carta posta e só mudam quando o Confirmar entra. **A 1024 px o Confirmar entre os selos não cabe
  na coluna de 30%** e a linha quebra (o Desfazer em cima, o Recomeçar embaixo): levado ao autor. Na vez de atacar, o Devastar e o Atacar
  empilham na coluna dos botões (lado a lado não cabem em 30%).
- **Conferido:** a faixa da dica (`z-20`, dentro do `main` `isolate`) fica abaixo da cena (`z-50`, fora do `main`).

## 2026-11-27 (1): a mão cheia, a dica do tutorial no PC e a Ressurreição em tinta

- **Achados do advisor, medidos (`mao-cheia.mjs`, `conferir.mjs`):** (1) com 4 especiais na mão a 1024 px, a mão do tamanho das cartas
  tomava a largura (a barra era `flex-1`, base 0) e as numéricas ficavam abaixo do mínimo; (2) no tutorial do PC, a dica no alto dos campos
  cortava a sua última fileira (~44 px a 1378 × 800), e no PC nada rola de volta; (3) a gaveta real no PC: 400 px pela direita, o foco no
  Fechar e de volta ao botão no Esc (certo); (4) o tablet (960 × 700): as especiais em retângulo ocupam ~30 px a mais (os campos rolam).
- **`0d61307`:** a barra com `pc:min-w-[640px]` e a coluna da mesa com `min-w-0` (sem ela, a largura definida da mão alargava a mesa além
  da tela, com os retratos do placar cortados). Medido: a 1024 a mão cede para 308 px; a última numérica termina antes do grupo.
- **`debb17f`** (`decisoes.md` 2026-11-27 (1)): no PC a dica é a faixa por cima do placar (`data-dica-faixa`, `absolute`, `z-20`, o
  `HintPanel` em linha no PC); medido: a última fileira à vista a 1378 e a 1024. O Ressuscitar da janela da Ressurreição em `SPECIAL`.
- **E2E:** o `tutorial.spec` procura a dica na página (não nos campos nem no histórico).

## 2026-11-26 (5): a D1 e as especiais de tinta (`decisoes.md` 2026-11-26 (8))

- **Achado do advisor (bloqueio):** as medições dos itens 1 e 2 usaram a semente `quatro8`, de mão vazia, o único caso em que a mão não
  reservava metade da faixa. Com especiais na mão e a coluna do histórico, as numéricas caíam sobre o Desfazer (58 px a 1378, 0 px a 1024;
  `c-aperto-ajuste1-1378.png`). O PR não podia sair sem o item 7; as fotos levaram a medida, e D2 (mão como hoje) foi mostrada como a que
  invade a 1024.
- **`5a709d3`:** a D1 (o histórico em gaveta também no PC, pela direita: `CLOSED` vira `sr-only` em toda tela, a folha do PC com
  `pc:right-0 pc:inset-y-0 pc:w-[400px]`; saem as props `top` e `tool` do `HistoryPanel`; o botão e o menu no campo do oponente; a dica
  do tutorial nos campos; a mesa com `pc:flex-[0_1_1600px]`; a mão com `--mao-natural` e `pc:flex-[0_1_auto]`) e o item 4 (`SPECIAL`,
  `SPECIAL_TITLE`, `.carimbo-tinta`, `DevastateIcon` e `CancelReflectIcon`; as especiais saem da área de informação para o grupo
  `data-botoes-principais`, num `flex-wrap` à esquerda do Atacar no PC e acima dele no celular).
- **Ruling:** o teto de 1600 px para a mesa (as fotos eram a 1378; sem teto, numa tela de 2560 a mesa esticaria) — marcado **[I]** na decisão.
- **Ruling:** sem espaço, as especiais quebram em linhas à esquerda do Atacar, e o título delas quebra (a 1024 px, "DEVASTAR A / DEFESA") —
  o Atacar nunca sai da ponta direita (x = 700 a 1024, x = 1054 a 1378, com ou sem carta escolhida). Marcado **[I]** na decisão.
- **Medido no navegador (`aperto.mjs`, `ate-atacar-d.mjs`):** a 1378 e a 1024, com K + A (semente `null`) e com J (`ajuste1`), a última
  numérica termina antes do grupo de botões. Fotos `d-atacar-*.png`.
- **E2E tocados:** o `tutorial.spec` procura a dica nos campos (não mais no histórico); o comentário do `training.spec`. O E2E não rodou
  local nesta sessão (vale a CI).
- **Armadilha:** um heredoc grande com aspas e crases foi recusado pelo shell; roteiros longos vão pelo Write.

## 2026-11-26 (4): ajustes rápidos depois dos testes (`decisoes.md` 2026-11-26 (7))

- **Branch `feat/ajustes-2026-11-26`:** `f3191f3` (a decisão), `3675e22` (itens 3 e 6, e a escolhida na frente do item 5), `9833fa0` (itens
  1 e 2).
- **Itens 3 e 6:** sai o `PICK_CARD_TEXT`; o `ORDER_QUESTION` fica `sr-only`; saem o `ORDER_MANUAL_TEXT`, o `ORDER_MANUAL_NO_CLOCK_TEXT` e a
  prop `hasDeadline` do `OrderPanel`; "A iniciativa foi sorteada…" e "…: a iniciativa não mudou." (esta é leitura minha: a pergunta ao autor
  descreveu por engano uma frase que não existe).
- **Item 5:** `SELECTED_FRONT` (`z-[15]`, no `Hand.tsx`) na `<li>` da escolhida, na mão de especiais e no Equipar: acima do cadeado das
  vizinhas (`z-10`), abaixo do balão do motivo (`z-20`). A 360 px, 4 numéricas já cabem lado a lado (foto `a-escolhida-celular.png`).
- **Itens 1 e 2:** no `controls.tsx`, a `FACE` (o carimbo grande sem a altura), o `MAIN_SIZE` (`min-h-[68px] pc:min-h-[72px]
  pc:min-w-[300px]`) no Atacar, no Encerrar turno, no Confirmar e no Passar, e o `MainButton` (desenho à esquerda e a palavra em tipo de
  madeira). No PC, a barra, a ordem, a Ressurreição e o Equipar separam o que informa (à esquerda) do grupo `data-botoes-principais`
  (`pc:ml-auto`); o Cancelar entra à esquerda do Atacar (`pc:order-first`); no Equipar, a vaga de 300 px guarda os destinos centrados ou o
  Confirmar. Medido a 1378 px: o Recomeçar fica em x = 1032 em todos os passos; o Atacar e o Confirmar com 300 × 72.
- **Ruling:** a 360 px, o Confirmar entre os selos estourava a linha (369 px em 336) e empurrava o Recomeçar para fora da tela; o título dos
  principais sem tira tem 22 px no celular (o Atacar segue com 24) e o vão entre os selos e o Confirmar é de 6 px — custo: 2 px a menos no
  título do Confirmar e do Passar no celular.
- **Fotos dos itens 4 e 7** (fora do git, `docs/superpowers/specs/2026-11-26-ajustes-fotos/`, roteiro `direcoes.mjs`, semente literal `null`):
  item 7 em três direções (D1 o botão no campo do oponente, como no celular, mesa na largura toda e mão do tamanho das cartas; D2 o botão com a
  palavra na faixa do meio, largura toda e a mão como hoje; D3 a aba na borda direita, mesa em 1100 px e mão do tamanho das cartas), todas com
  o histórico numa gaveta por cima da mesa (`7-d1-aberta.png`); item 4 nas identidades A (tinta e título ouro) e B (uma cor por jogada) e nos
  lugares linha, empilhadas e à esquerda. O protótipo (`src/proto.ts`) foi apagado e os arquivos voltaram por `git checkout`.
- **Achados:** a vaga fixa de 300 px deixa um vão entre os selos e os dois destinos; as especiais empilhadas fazem a faixa de baixo crescer e
  cortam o seu campo; no celular, os retângulos grandes das especiais ocupam muita altura. **Correção (2026-11-27):** só o segundo foi levado
  ao autor nas perguntas; o primeiro e o terceiro foram ditos na mensagem final do bloco.
- **Armadilha (de novo):** crases dentro de `node -e "…"` foram executadas pelo shell e apagaram trechos de dois arquivos (refeitos pelo
  Edit). Roteiros com crase: Write e `node arquivo.mjs`. E o grep dos textos tirados tem de varrer `test/` inteiro: dois testes
  (`training`, `tutorial`) escaparam do primeiro grep e só o pre-commit os pegou.

---

## 2026-11-26 (3): o PR #15 mesclado; o PR 3 (os níveis)

- **PR #15 mesclado** (`0e22f94`, `decisoes.md` 2026-11-26 (3) a (5)): esmaece em 2,2 s e acaba em 2,65 s; a chamada do som no pouso do
  Coringa (`revealCueAt` 1390, `revealAt` 1690).
- **PR 3, `feat/niveis-identidade`:** `9718709` (o humor `bravo` no `ResultMedal`; o `LevelChoice` com `data-nivel`, o medalhão
  `aria-hidden` com `data-humor` e o nome e a linha numa coluna; o `menu.css` com a faixa de 14 px na cor do nível e o medalhão de 58 px).
  Fotos em `docs/superpowers/specs/2026-11-26-pr3-niveis/`. Sem decisões novas no caminho: é a direção A do protótipo, um desenho só.
- **PR #16 mesclado** (`20c999b`, `decisoes.md` 2026-11-26 (6)), com os quatro jobs verdes no último commit. O plano terminou; o ledger
  (`.superpowers/sdd/2026-11-26-equipar-abertura-niveis/`) saiu, e as decisões tomadas no caminho ficam nas entradas (1) a (3).
- **O que fica:** o deploy é do autor (o site segue em `9ba36c1`); a tarefa 3 (retomar o treino depois de recarregar) espera a resposta dele.

: o PR #14 mesclado; o PR 2 (a abertura sem título)

- **PR #14 mesclado** (`35d9239`, `decisoes.md` 2026-11-26 (2)): o GitHub recusou o merge automático (o repositório não o permite); o merge
  foi à mão com os quatro jobs verdes.
- **PR 2, `feat/abertura-sem-titulo`:** `f9f54e4` (saem o título, a aura, o anel e as faíscas, o `INTRO_TITLE` e os keyframes; esmaece em
  1,9 s e acaba em 2,35 s; a pista `abertura-titulo` começa em `revealCueAt` 1000 e a chamada cai na virada, `flipAt`), `f112c19` (o
  `abertura.spec` com a duração nova), `0456f25` (o pouso do Coringa no modelo: `coringaInAt` 1450 e `revealAt` 1690; o CSS lê
  `--t-entra` e `--t-pousa`).
- **Ruling:** o pulo do Coringa disparava no carimbo do título (`--t-titulo`); sem a variável, a animação inteira do Coringa ficaria
  inválida. Ele passa a disparar no pouso (`revealAt`), que agora mora no modelo (o "+390 ms" que eu tinha posto no CSS feria "o ritmo muda
  no modelo"). — custo: nenhum.
- **Achado do advisor, levado ao autor:** com `fadeAt` 1900 o Coringa pousado fica ~0,2 s parado, não os ~0,6 s da spec (a conta media da
  virada do maço, não do pouso), e a chamada do som (na virada) cai ~390 ms antes do pulo. O teste agora mede do pouso (≥ 200 ms). As opções
  (a) 1,9/2,35 e (b) ~2,2/2,65, e o som no pouso, vão no PR.
- **PR #15 aberto.** O autor escolheu (b) (`decisoes.md` 2026-11-26 (3)): `fadeAt` 2200 e `total` 2650; o teste do tempo parado mede do
  pouso e pede ≥ 500 ms (foi RED com 1900).
- **A chamada no pouso** (`decisoes.md` 2026-11-26 (4)): `revealCueAt` 1390 e o sintetizador conta a chamada a partir de `revealAt`; o
  teste pede `revealAt − revealCueAt = 300` e a pista depois da virada (foi RED com 1000). `abertura.spec` e `sound.spec`: 16/16.
- **Armadilha:** o grep do plano não pegou o literal `toBeGreaterThanOrEqual(3000)` do teste do áudio bloqueado no `abertura.spec`: a
  duração mora em literais dos E2E também. Procure os números, não só os nomes.
- **Armadilha (de novo):** crases dentro de `node -e "…"` foram executadas pelo shell (só "command not found"). Roteiros com template string:
  Write e `node`.

: as seis tarefas de 2026-11-25; o PR 1 (o Equipar sem texto)

- **Pedido:** `decisoes.md` 2026-11-25 (1) a (7) e 2026-11-26 (1). Fotos das direções (fora do git): `2026-11-25-equipar-direcoes/` (A e B,
  reprovadas), `-equipar-sem-texto/` (X e Y), `-equipar-y/` (a Y, o mostruário das artes, a mão aproximada × como hoje), `-niveis-direcoes/`
  (A aprovada). Spec e plano aprovados; execução nativa.
- **Tarefa 3 (a queda no treino), medido:** sem caminho no código que leve à escolha de nível no meio da partida (só abrir `/treino` do zero);
  logo, a página recarregou. No Chromium a 390 × 844 @3×, 8 min cada, o processo da aba: Cordel 186 → 234 MB, `bestiario:egipcio` 247 → 304 MB
  (41 imagens); depois de ~100 s sobe ~3 MB/min com ruído, sem vazamento claro; o heap do JavaScript ~13 a 24 MB. As artes: 24 WebP de
  416 × 582. Não reproduz o iOS. A proteção (retomar o treino) espera o autor.
- **PR 1, `feat/ajustes-2026-11-25`:** `62733a2` (figuras novas, selo sem legenda, `.carimbo-destino` 56/64), `ae37661` (`EquipArt.tsx`;
  o `useMarkTip` extraído da `MarkFigure`, sem mudar o comportamento), `4c2eab2` (o painel na Y; saem `DESTINATION_SHORT` e `leavingShort`),
  `00e3065` (o Passar, a mão vazia, a dica do tutorial), `3712012` (o E2E do tutorial com a dica nova; o `CLAUDE.md`), `9f0e604` e
  `3eb38de` (o selo da quadra fora do painel).
- **Ruling:** os scripts do skill procuram "Task N" e o plano diz "Tarefa N": segui à mão, com a BASE de cada tarefa no ledger — custo:
  nenhum.
- **Ruling:** o catálogo das animações sem fim (`phases.test`, "nunca pisca") ganha `ponto-enviando` (12) — a animação nova da spec,
  parada no movimento reduzido — custo: nenhum.
- **Ruling:** a dica do disco da recusa usa o cartão em portal da `MarkFigure` (`MarkTipCard`, fixo à tela), e não um `absolute` no
  painel — os campos rolam por dentro e cortariam a dica — custo: nenhum.
- **Ruling:** `NoCardsArt` com os dois textos em nós `sr-only` separados (os testes acham cada frase); a carta pequena da troca com
  `data-carta-sai`; o `PassButton` como um `<button>` direto (o `SquareStamp` do protótipo não voltou) — custo: nenhum.
- **Ruling:** o selo da quadra no canto do painel tapava, a 360 px, o índice da numérica da direita. No celular ele fica acima do painel
  (`bottom-full`) e cobre, enquanto a quadra do rascunho existir, a legenda de uma especial da mão (travada no Equipar); no PC fica à esquerda
  das cartas (acima cobria o canto do campo; à direita, o histórico) — custo: o rótulo de uma carta encoberto por instantes no celular.
- **Menores adiados:** a dica do tutorial fica "…o escudo (Defesa) (ou arraste…)", dois parênteses seguidos (texto aprovado); o motivo da
  recusa é lido duas vezes pelo leitor de tela (o status e o nome do botão).
- **Armadilha:** `node -e "…"` com crases dentro de um template de JavaScript executou as crases no shell de novo (só "command not found"):
  roteiros com template string vão por arquivo (Write) e `node`.
- **Armadilha:** a foto de uma janela de reação sai com o véu da cena; espere `[data-palco]:not([data-ocupado])` antes da foto. O Passar
  manual aparece com `coringa:prefs = { "autoPass": false }`.

: o C (o Cordel Escuro sai) e o D (o fim de partida na Faixa de feira)

- **Fecho:** PR #11 mesclado (`1ab7975`, depois de a CI pegar a linha da trava no plural, consertada em `1f98016`) e PR #12 mesclado
  (`67db244`). A primeira versão do D reprovou no smoke (o `past-games-copy.ts` no inicial); o E2E local com troca de branch no meio deu
  uma falha falsa no `mobile.spec` (rodar de novo com a árvore parada passou).
- **Armadilha:** não troque de branch com o `pnpm e2e` rodando: o Playwright lê os specs aos poucos e o resultado não vale.

- **PR #10 mesclado** (`51e9f4b`, `decisoes.md` 2026-11-24 (12)): o repositório não permite o merge automático do GitHub; o merge foi à
  mão, com os dois jobs verdes.
- **C, `feat/sem-cordel-escuro`, PR #11** (`d2aa89d`): o `cordel-escuro` sai do `DECK_IDS`; o bot do treino volta ao Cordel; saem o
  `useCardTone`, o `data-tom="escuro"`, o verso escuro e as regras do `styles.css`; o `CLAUDE.md` acompanha.
- **Ruling (C):** os testes voltaram por `git apply -R` dos trechos de teste do `0c2175a` e do `808e4de` (o `85b0d7a` só mexia no
  esmaecer) — custo: nenhum, aplicou limpo.
- **Ruling (C):** o `isCordelDeck` ficou, com um caso só (`deck === 'cordel'`), para não mexer nos chamadores; o seletor de decks volta à
  fila (o 2 × 2 era por causa do quarto deck).
- **Ruling (C):** o `cordel-escuro` guardado (preferência, sala, replay) vira o Cordel no `normalizeLook`, que todas as entradas já usam;
  um teste do protocolo confere — custo: nenhum aviso ao jogador (a aparência muda sozinha para o Cordel).
- **D, `feat/fim-faixa`** (`23da9ca`, saída da ponta do C): spec `docs/superpowers/specs/2026-11-24-fim-de-partida-faixa-design.md`
  aprovada (2026-11-24 (13)). O `EndPanel` vira a faixa; `ui/table/ResultMedal.tsx` (o Coringa feliz, triste ou sério); o `resultStamp`
  no `copy.ts`; fotos do painel implementado em `2026-11-24-fim-direcoes/implementado-*.png` (por um `.ts` temporário com o Playwright
  do projeto, a derrota no treino e a vitória numa sala com a Duda desistindo).
- **Ruling (D):** a `Modal` ganhou `framed={false}` (sem a borda, o fundo e o respiro de papel) para a faixa ocupar a largura — custo:
  uma opção a mais na `Modal`.
- **Ruling (D):** o medalhão é sempre o Bufão (P1), com as expressões novas desenhadas no traço do `Coringa.tsx`; o `data-resultado` sai de
  uma função própria do `EndPanel` (a mesma conta do `pastGameResultKind`): importar o `past-games-copy.ts` puxava os textos da tela
  `/partidas` para o JavaScript inicial, e o smoke barrou — custo: três linhas repetidas.
- **Ruling (D):** o carimbo é `aria-hidden` e o título de leitura fica em `sr-only` com o `resultTitle`; a frase visível "Duda venceu."
  é `aria-hidden` e o motivo segue sendo a descrição do diálogo — custo: nenhum, o nome e a descrição do diálogo são os de antes.

---

## 2026-11-24 (2): o PR B, a Defesa Absoluta em duas fases e o Reflect novo (regra 7)

- **Branch `feat/regras-4q-reflect`**, rebaseada na `main` depois do #9. Spec `docs/superpowers/specs/2026-11-24-defesa-absoluta-reflect-design.md`
  (aprovada, `decisoes.md` 2026-11-24 (8)); plano `docs/superpowers/plans/2026-11-24-defesa-absoluta-reflect.md` (5 tarefas, nativo, advisor
  depois do motor, do portão e do E2E).
- **Tarefa 1** (`eb5aafa`): `fullDefense` no `combat.ts`; o escudo (`absoluteDefense`) acaba sem tirar Q; com 4 Q a frente da Defesa fica
  (também de quem refletiu); o Reflect devolve `ATK − defenseBase`, quebra todos os K e deixa os Q (sai `breaks.attackerQueens`); o
  `reflectedDamage` dos bots; golden regravado; `RULES_VERSION` 7. **Tarefa 2** (`52db3fd`): `STATE_SCHEMA` 7, `PROTOCOL_VERSION` 2, as
  regras escritas. **Tarefa 3, código** (`31c0892`): o texto e a mesa do terminal, a métrica `absoluteDefenseAtCap` com `fullDefense`.
- **Ruling (T1):** motor, bots, golden e versão num commit só: o pre-commit puxa o `golden.test.ts` e o `rules-version.test.ts` a cada
  mudança em `engine/src`, e o golden joga com bots — custo: um commit grande.
- **Ruling (T1):** a conferência do golden: em 6 das 8 partidas que mudam, o primeiro passo que diverge vem depois de um Reflect ou do fim
  do escudo; `greedy-0` e `greedy-1` divergem por uma Armadilha num K (o `6536e9c`, de 2026-11-16, mudou o greedy depois da última
  gravação, e o golden só reproduz passos, não regrava bots) — custo: nenhum, o desvio era velho.
- **Ruling (T1):** o `resurrection-window.test.ts` lia a fixture `exodia-devastacao` do E2E até o fim; ela diverge no passo 272. Os 200
  primeiros passos (5 Ressurreições, o formato sem `resurrectOnQuad`) foram copiados para `engine/test/fixtures/legacy-no-resurrect-key.json`
  — custo: um arquivo de 13 KB no teste do motor.
- **Ruling (T2):** o `lobby.test.ts` usava `protocol: 2` como a versão errada; virou `PROTOCOL_VERSION + 1`, e os literais `1`, a constante.
- **Ruling (T3):** a métrica `cappedWithAbsoluteDefense` mudou de sentido (conta os 4 Q em qualquer fase): o antes e o depois da
  calibração só comparam o `capped` e a duração. Sem teste próprio (montar uma partida que bate o teto com 4 Q custa mais que a linha).
- **Tarefa 4 (web), até aqui:** 14 testes da conta do Reflect (`copy-lethal*`, `action-bar`, `phases`) com os números novos (o meu Reflect
  contra mim volta 129, era 141; o dele, 70, era 77); a ajuda (`RULES_SECTIONS`) e o motivo `TARGET_PROTECTED` falam do escudo; o
  `ownSpentIds` não liga mais um Q ao fim do escudo.
- **Armadilha:** crases dentro de `node -e "…"` no Bash viram substituição de comando (um título de teste saiu vazio); scripts com
  template string vão por arquivo.
- **Tarefa 4** (`c0fbb83`): a web. **Portão do Difícil** (`0d1190e`): aprovado, mas o (a) caiu de 72,5% para 65,5% (margem 2,2 EP).
  **Calibração** (`b58c493`): nenhuma partida no teto, duração igual (greedy × greedy, mediana 12, p90 23 → 24).
- **Tarefa 5** (`36f6b3d` e `6290884`): `packages/sim/scripts/continuar-fixture.ts` guarda os passos da partida antiga e continua com os
  mesmos bots. absolutos (66 passos + greedy × greedy, golpe final 97→98), reflect (363 + greedy × turtle, o Reflect devolve 21 no
  176→177), exodia-devastacao (272 + turtle × turtle, Exódia 627→628), especiais (85 + greedy × greedy: o 99 segue com 4 J e a sequência
  3, a 5 no 110, a 10 no 160, a Armadilha do Bot no 105→106, o golpe final 168→169). `pnpm e2e`: 130 + os 14 consertados.
- **Ruling (T5):** a especiais guarda só 85 passos (antes do fim do escudo, no 85): com os 99 legais, as continuações não davam a
  sequência 3 com os 4 J no 99. Em 2000 sementes, nenhuma continuação tem os seus 3 K: o teste da brasa olha os 3 K do Bot no passo 618
  da exodia-devastacao — custo: o teste passa a ser do lado do Bot.
- **Ruling (T5):** o `fluidez` (a Devastação rola os campos) dependia da faixa "outra versão" para a fileira do Bot ficar fora de vista no
  celular; agora o teste põe os campos no fim antes do passo — custo: nenhum, a prova (rolou, e nenhuma carta foi animada) é a mesma.
- **A dica do tutorial** (`d5c8003`) ainda dizia "perde os K e Q". **PR #10** aberto como rascunho.
- **As fotos** (fora do git): `docs/superpowers/specs/2026-11-24-cordel-direcoes/` (reprovadas: o Cordel Escuro sai),
  `2026-11-24-fim-direcoes/` (a B ajustada, `prototipo.html?dir=b2`, aprovada) e `2026-11-24-fortaleza/` (o muro de pedra, aprovado).
- **A Fortaleza e o transbordo** (`257a61e`): o nível 4 da zona dos Q (o 3 segue sendo o escudo, que os testes já conferiam); durante a
  cena do começo do escudo a zona fica na muralha (a insígnia ainda não chegou), e só vira Fortaleza na batida do fim do escudo. No PC a
  coluna dos especiais tinha 228 px fixos e a quarta carta passava 13 px do campo, sob o histórico: agora é
  `max(228px, 5,9rem + 0,625rem + 4 cartas + 9px)`. `pnpm e2e`: 133 verdes.
- **Ruling (Fortaleza):** nível 4 e não reordenar (3 Fortaleza, 4 escudo): o 3 do escudo está em testes e E2E — custo: o número do nível
  não segue a força (o 4 é um estado à parte; o comentário do `zone-level.ts` diz isso).
- **Ruling (transbordo):** a conta usa 4 cartas (o `buffLimit` padrão; o CSS não lê a config) — custo: com um limite maior a zona
  sobrepõe as cartas, como já fazia acima de 4.
- **Armadilha:** a mesa no PC só mostra 4 Q por um turno na regra 6; na 7 eles ficam: conferir larguras com o estado que dura.

---

## 2026-11-24 (1): as cinco tarefas depois dos testes; o PR A (a CI e as partidas salvas)

- **Pedido:** `decisoes.md` 2026-11-24 (2) a (7), com três rodadas de perguntas (a regra dos 4 Q em duas fases, o Reflect novo, o
  rearme do escudo, o que incomoda no Cordel Escuro, onde vale o fim de partida, o estilo da arte, as partidas salvas).
- **Achados:** sob a Defesa Absoluta nada tira um Q (por isso a regra pedida, sem a saída no fim do turno, deixaria a Defesa eterna); as
  partidas salvas moram no `localStorage` de cada jogador, sem custo na Cloudflare (o Durable Object da sala sai 30 min depois que todos
  saem, ou 24 h depois de criado: `idleExpiry` e `hardExpiry`, `room-core.ts:114`); o replay re-simula os passos no motor de agora (a
  mudança de regra mexe nas fixtures do E2E).
- **PR A, `feat/ci-salvos`** (`fae2708`): o job `e2e` com `timeout-minutes: 20` (o `check` fica em 15); `MAX_PAST_GAMES` 10 e
  `MAX_PAST_GAME_AGE_MS` 30 dias; o `e2e/fixtures.ts`.
- **Ruling:** a leitura só esconde a vencida; ela sai do disco na gravação seguinte (gravar uma partida, anexar o replay ou apagar
  uma) — custo: a vencida ocupa o `localStorage` até lá, invisível; ler sem efeito colateral mantém o `useState(() => load…)` puro.
- **Ruling:** `now` obrigatório em `loadPastGames`, `findPastGame`, `attachReplay` e `deletePastGame` (o núcleo não lê o relógio) —
  custo: as telas passam `Date.now()`.
- **Ruling:** as fixtures do E2E entram com a data de agora (`fixtureText`, `fixtureGames`); a de 2026-10-30 sumiria da lista em
  2026-11-29 — custo: nenhum, nenhum E2E confere a data.
- **Ruling:** os testes do teto de 1 MB usam replays de 120 mil caracteres (com 10 partidas, os de 60 mil não passavam do teto).
- **Armadilha:** um `cat > arquivo` sem heredoc no Bash espera a entrada e trava o comando: grave scripts com a ferramenta de escrita.

---

## 2026-11-23 (3): a cura que se vê, as placas e o histórico: spec, plano e tarefas 1 a 3

- **Pedido:** `decisoes.md` 2026-11-23 (7) a (10). Branch `feat/cura-historico-visitantes`, saída da `main` em `14adfff`. Protótipo das
  direções em `docs/superpowers/specs/2026-11-23-cura-direcoes/` (A · Seiva, a escolhida); spec
  `docs/superpowers/specs/2026-11-23-cura-placas-historico-design.md` (aprovada, com som); plano
  `docs/superpowers/plans/2026-11-23-cura-placas-historico.md` (9 tarefas; execução nativa, com o advisor depois das tarefas 3, 6 e 8).
- **Achados que mudaram o desenho:** com uma decisão esperando, a linha do tempo inteira cabe em 1 s (`DECISION_CAP_MS`): era por isso
  que a cura quase não aparecia; o motor corta a cura na vida inicial (`Healed.amount` é o líquido); o Roubo cura com o bônus da fileira do
  **oponente**; no Equipar, outra carta pode cair no cemitério depois da que curou.
- **Tarefa 1** (`d9448e7`): a linha de `/partidas` e as do Lobby com `text-tinta`; a lista marca o resultado (`data-resultado`,
  `pastGameResultKind`; a faixa, o degradê e a palavra em `#1f5c2c` / `#9a1f16` no `menu.css`); `e2e/menu-verde.spec.ts` (o axe em `/`,
  `/jogar`, `/treinar`, `/opcoes`, `/treino` e `/partidas` no verde, e a medição do contraste da palavra sobre o degradê); a Duda do
  `online.spec.ts` no verde (a tela de entrar e a Sala de espera).
- **Tarefa 2** (`d723709`): `HEAL_MS = 1_400` e `healsMs` na `stepAllowanceMs` (o servidor, a web e o Bot do treino dão folga a cada
  `Healed`, também o de vida cheia).
- **Tarefa 3** (`fcdae83` e o reforço deste commit): `engine/test/heal-gross.test.ts`: num passo com cura da Defesa, as Q de quem curou são
  as mesmas antes e depois (as 11 de referência e 90 sorteadas).
- **Ruling (T1):** o E2E do verde não foi visto falhar no código velho; o RED foi o do teste de unidade (`data-resultado`, `text-tinta`).
  A medição do contraste foi vista falhar com o verde da mesa (3,98:1) — custo: nenhum, o axe e a medição pegam o texto em branco.
- **Ruling (T1):** o axe não julga texto sobre degradê (fica "incompleto"); a conta do contraste da palavra é feita no E2E, com a cor
  misturada em oklab lida em pixel — custo: se o degradê mudar de forma, a amostra (o ponto mais escuro) precisa acompanhar.
- **Ruling (T3):** 90 partidas sorteadas (10 s) em vez de centenas (50 s no `pnpm check`); a conferência compara as Q antes e depois do
  passo (pega também a Armadilha e o Sacrifício, que não emitem `BuffRemoved`) — custo: um caso raro que só 300 partidas achariam.
- **Ruling (plano):** os títulos das tarefas viraram "Task N (Tarefa N)" porque o script do ledger só reconhece "Task".
- **Armadilha:** o `playwright.config.ts` lista os specs de cada projeto (`testMatch`): um spec novo fora da lista não roda (nem avisa).
- **Tarefas 4 e 5** (`aa00523`): a batida `heal` (sem teto, `HEAL_MS`, também com a vida cheia; a reconexão como antes), o `HealFx` (o
  bruto, o líquido, a conta, a carta e a origem), a marca própria `healArrived` (a vida conta em `countMs` a partir da chegada), o brilho
  na barra e o pulso do número. **Tarefa 6** (`0dd7ee5` e o conserto seguinte): a `HealLayer` (`ui/anim/Heal.tsx`).
- **Ruling (T4/T5):** as duas num commit só: a 4 sozinha deixava 3 testes do placar vermelhos (a batida de cura passa a durar 1,4 s e o
  "+N" vira o carimbo) — custo: um commit maior para revisar.
- **Ruling (T6):** a essência antiga do `Leaving` (até o retrato, bloco A do playtest, ponto 9) saiu; a gota da direção A a substitui, e um
  teste garante que ela não volta — custo: nenhum, a direção A foi escolhida no lugar dela.
- **Ruling (T6):** a origem da gota é a carta do `Healed` se ela estiver na mesa (o topo do cemitério, ou a roubada na fileira), senão o
  monte — uma regra só para o Equipar (outra carta por cima) e o Roubo — custo: nenhum.
- **Ruling (T6):** com movimento reduzido a vida salta no começo da linha do tempo (a regra de antes, `IDLE_LIFE`), e não na chegada como
  diz a spec §4.2; o carimbo aparece na chegada e fica na ponta da vida já final — custo: a vida muda ~0,8 s antes do carimbo, só com
  movimento reduzido.
- **Ruling (T6):** na primeira cura da partida (a faixa que ensina no ar), o carimbo sobe para a ponta da barra, em vez de pender abaixo
  dela: no celular ele encostava na faixa (foto com a faixa forçada em toda cura, edição local desfeita) — custo: nessa cura ele cobre a
  ponta da barra por ~2,6 s.
- **Consertos da revisão (T6):** a saída das faíscas contava a chegada duas vezes; com movimento reduzido, a ponta da vida somava a cura de
  novo. Os dois com teste visto falhar.
- **E2E completo depois da T6:** 133 verdes, 4 pulados (a cura mais longa não quebrou nenhum).
- **Tarefa 7** (`cabdf72`): a pista `cura` (o brilho, o glissando com o sopro, o arpejo de mi maior na chegada), baixa (≤ 0,14), dos dois
  lados, também com movimento reduzido (o `Stage` não corta o som), muda na reconexão.
- **Tarefa 8** (`8f86965` e o conserto seguinte): `ui/table/MarkFigure.tsx` e `mark-tip.ts`; o `StatePlate` saiu; o título do Reflect
  virou a figura dele; o coração da cura em papel; a regra do `data-sem-pulo` no `CLAUDE.md`.
- **Ruling (T7/T8):** a remoção do `StatePlate.tsx` entrou por engano no commit do som (o `git rm` fica em stage); os dois commits locais,
  ainda não enviados, foram refeitos com `reset --soft`, cada um compilando sozinho — custo: nenhum.
- **Ruling (T8):** a dica fecha no rolar só quando o que rolou contém a figura (a página ou o campo): o histórico desce sozinho a cada
  batida e a fechava com o mouse em cima — custo: uma dica que fica no ar se um contêiner que não a contém rolar por baixo dela.
- **Ruling (T8):** o botão da figura leva `aria-expanded` (o plano pedia); a dica é `aria-hidden`, e o nome do botão já diz tudo — custo:
  o leitor de tela anuncia "expandido" sem conteúdo novo (fica como menor adiado).
- **Mesclado** em 2026-11-24: PR #8, squash `eddfeb3` na `main`, com o "sim" do autor. A CI do commit final: `check` verde nos dois
  disparos; `e2e` verde no do PR (11 min 44 s) e cancelado por tempo no de push (passou dos 15 min do job). O deploy é dele.
- **Ajustes do autor depois de jogar** (`decisoes.md` 2026-11-23 (11)): a pista `cura` ficou só com o arpejo e os brilhos da chegada (a
  gota voa muda); o medalhão das marcas passou a 24/32 px (o disco de ouro do ataque, com o mínimo de toque no celular), a cura com o
  acabamento dele em verde (`.marca-cura`), o ícone `size-4 pc:size-[22px]` e o selo da Ressurreição a 15 px. Fotos novas em `final/marcas-*`.
- **Fechamento (T9):** `CLAUDE.md` (a cura passiva e as marcas) e o `LEIAME.md` das direções (`953a61f`). `pnpm e2e` completo: 132 verdes,
  4 pulados, 1 falha da T8 (o `resurrection.spec.ts` procurava o texto da placa velha; agora o botão pelo nome acessível, sem afrouxar),
  que passou depois de trocada (junto com o `replay.spec.ts`, 9 verdes). Revisão final do advisor, sobre as costuras (folga, vida, carimbo,
  replay, CSS): **conserto** do carimbo que ficava ~1,5 s no ar depois do `resync` do replay (voltar, "Início", a rodada): o `Stage` passa
  `cut || jump` à `HealLayer` (teste visto falhar).
- **Ruling (final):** a folga pode passar do teto de 8 s (Ressurreição 4,6 + momento 1,6 + duas curas 2,8 = 9,0); fica assim: o teto é de
  antes e já corta duas cenas juntas — custo: até ~1 s a menos de decisão nesse passo raro (relógio de 8 a 40 s).
- **Tarefa 9:** fotos finais em `2026-11-23-cura-direcoes/final/`; a cópia `public/tmp-cura` apagada (o Vite a levaria ao deploy);
  a medição A/B passou (o estado tem os números). **Armadilha:** com a bateria baixa a máquina estrangula e a medição dá 1 a 2 quadros/s nos
  dois lados; rode uma sonda (a Devastação, uma vez) antes da A/B.
- **Armadilha:** um `git rm` fica em stage e entra no próximo commit, mesmo com `git add` de caminhos explícitos; e o pre-commit rápido
  confere a árvore de trabalho, não o que está em stage: um commit pode não compilar sozinho.

---

## 2026-11-23 (2): a revisão do bloco e o Cordel Escuro refeito

- **Revisão** (`85b0d7a`): o `animate: { opacity: 1 }` em toda carta animada gravava `opacity` inline também nas que nunca entraram
  esmaecendo, por cima das classes da trava, do rascunho e do cemitério; agora só a carta que entrou guarda o alvo (`entered`, estado que
  liga quando o `enter` não é nulo), e o `card-enter.test.tsx` exige `style.opacity === ''` na que não entrou. **Achado à parte, de antes
  deste bloco:** a carta de rascunho do Equipar nas fileiras já mostra `opacity: 1` inline na `main` (o `layoutId` do Motion), e o
  `opacity-70` dela não vale; não mexido. Também: a quadra no escuro legível, o seletor de deck em 2 × 2 (`data-pares`), o `CLAUDE.md`
  (o `botLook` do Cordel oposto; todo treino grava `looks`).
- **O Cordel Escuro reprovado** (`decisoes.md` 2026-11-23 (3)): a inversão lisa era "muito amador". Três direções com grão, luz, filete e
  cantoneiras (`d25e12c`, pranchas no `docs/superpowers/specs/2026-11-23-cordel-escuro-direcoes/`) também caíram (4): o valor e o naipe
  têm de ter o mesmo tamanho nos dois decks, e o enfeite mudava a composição.
- **A versão aprovada** (`cca2263`, `decisoes.md` 2026-11-23 (4) e (5)): a geometria do claro (medida no dev server: as mesmas caixas do
  valor e do naipe, em proporção, e a mesma fonte), o fundo `#2a2a2a` com grão e luz suave, a borda `#141414`, o vermelho `#e53935` com
  degradê recortado no valor (`background-clip: text`; o naipe na cor cheia), o verso em dois tons do fundo e o brilho da quadra em ouro
  fraco (a faixa branca virava um risco no escuro). O contraste do vermelho é 3,4:1, escolha dele (o `#ff5a4e` daria 4,7:1).
- **Ruling:** nada de `filter` nem sombra desfocada na carta escura (a Devastação no celular); a textura é um `background-image` com o
  SVG de `feTurbulence` em data URI, como o `--grao-carimbo`.
- **Armadilha (de novo):** crases dentro de `node -e "…"` no shell; desta vez quase rodou um `pnpm e2e\`. Para texto com crases, use o
  Edit ou um arquivo no scratchpad.
- **Fecho:** o `pnpm e2e` local deu 128 verdes e 2 falhas do `looks.spec.ts` (o nome "Cordel" casava "Cordel Escuro"; `808e4de`, com
  `exact: true`). A memória limpa (`b405887`: o `estado.md` de 37 a 10 KB; o diário de 2026-11-03 a 2026-11-13 no `arquivo/`). PR #7, com
  as duas CI verdes em `808e4de`, mesclado por fast-forward com o "sim" dele (`decisoes.md` 2026-11-23 (6)). Sem deploy (é dele).

---

## 2026-11-23 (1): o Cordel Escuro, os carimbos do Equipar, o favicon e a carta presa quase transparente

- **Pedido:** `decisoes.md` 2026-11-23 (1) (cinco tarefas) e (2) (o Cordel escuro é um deck novo; o bot no oposto). Branch
  `feat/ajustes-producao`, saída da `main` em `6382a33`. Design: `docs/superpowers/specs/2026-11-23-ajustes-producao-design.md`; plano:
  `docs/superpowers/plans/2026-11-23-ajustes-producao.md`.
- **Cordel Escuro** (`0c2175a`): `cordel-escuro` no `DECK_IDS` (o segundo da lista), `isCordelDeck` no protocolo (a trava do Bufão nos
  dois). A carta ganha `data-tom="escuro"` (`useCardTone`, fora do Selvagem e da arte) e o CSS troca `--color-papel` ↔ `--color-tinta`
  só dentro dela, com o vermelho `#ef6a5c` (6,1:1 sobre a tinta); a seta da frente segue em papel. Verso: listras finas de papel na
  tinta, borda de papel (o `BACK_CLASS` e o `.momento-verso`). O `botLook` dá o Cordel oposto; o treino padrão passa a gravar `looks`
  (o bot é escuro, e o replay precisa saber). O `LOOK_LOCK_NOTE` virou "Os decks Cordel jogam com o Coringa Bufão."
- **Ruling:** as cores do tom vêm literais no `[data-tom='escuro']` (um `var()` de si mesmo seria ciclo). Seis testes da G1 antiga
  ("o treino padrão fica como hoje") foram reescritos para a decisão nova, não apagados.
- **Carimbos do Equipar** (`daa453f`): o `DestinationStamp` (64 × 56; 76 × 64 no PC; `.carimbo-destino`), a figura (a troca leva o
  `SwapIcon` no canto; o descarte, o `DiscardIcon`) e a palavra (`DESTINATION_SHORT`; na troca, `leavingShort`, "sai 9♠"); o nome inteiro
  no `aria-label` e no `title`. As cartas por pôr se sobrepõem como as da mão (a mesma conta de `--hand-w`) e o painel quebra linha: os
  carimbos descem em vez de encolher (no celular com 3 destinos; no PC só com 5 cartas e 3 destinos, o máximo do motor).
- **Favicon** (`9c930f5`): `public/favicon.svg` (os traçados do `Coringa.tsx`, chapéu em ouro, num quadrado de tinta) e o
  `apple-touch-icon.png` 180 px (quadrado cheio), tirado do SVG pelo Chromium do Playwright num script do scratchpad (não versionado). O
  smoke confere os dois links e os arquivos no `dist`.
- **A mão apagada** (`811c872`): reproduzida no treino (semente `bug1`, Equipar rápido duas rodadas): a K comprada ficou em 0,02 de
  opacidade, sem animação, escura sobre a barra e com o cadeado. A causa: o `animate` do esmaecer de entrada da `Card` (e do `CardBack`)
  só existia com `enter` não nulo; um `state` no meio da batida da compra troca a linha do tempo e o Motion parava a carta. O alvo fica
  sempre. Teste novo `card-enter.test.tsx` (falha sem o conserto). **[I]** É a leitura mais provável do relato dele; ele não disse em
  que momento viu.
- **Armadilha:** no shell, crases dentro de `node -e "…"` executam (de novo): três trechos do `EquipPanel` saíram vazios e foram
  consertados à mão. Para código com template literal, use o Edit.
- **Ficou:** o `pnpm check` completo, o `pnpm e2e`, o push e o PR; a limpeza da memória (bloco à parte, só documentos).

---

As entradas de 2026-11-14 a 2026-11-19 estão em `arquivo/diario-2026-11-14-a-2026-11-19.md`; as de antes, nos outros arquivos de `arquivo/`.
