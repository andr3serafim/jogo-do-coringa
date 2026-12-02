# Decisões do autor

A mais nova em cima. Cada entrada traz a data, o texto do autor entre aspas (ou em bloco, quando é longo) e depois a leitura de
quem registrou: **[I]** marca interpretação que ele não disse com essas palavras. Só se acrescenta; uma decisão que substitui
outra diz qual. As specs (`docs/superpowers/specs/`) guardam a regra já escrita; aqui fica a origem dela.

---

## 2026-12-02 (37): a spec do botão barrado aprovada; o plano

À pergunta "Aprova a spec do botão barrado para eu escrever o plano?", ele respondeu: "o advisor revisa a spec e escreva o plano, por mim
está ok."

**Leitura:** a spec `2026-12-02-botao-barrado-balao-design.md` está aprovada, com os textos dos balões (§4 e §4.1) e as escolhas de quem
escreveu que foram ditas a ele (a carta barrada parada; tocar a carta com cadeado abre o balão sem escolher; a Ressuscitar barrada não abre
o cemitério). Ele pediu a revisão do advisor antes do plano. **[I]** Os remendos que a revisão trouxe (marcados na spec como escolha de quem
escreveu) não mudam o que ele aprovou na mesa e vão ditos a ele com o plano. O código ainda espera ele ver o plano e escolher como executar.

---

## 2026-12-02 (36): o visual do botão barrado, do balão e da gelatina

Vistas as fotos (`comparativo-pc.png`, `comparativo-celular.png`) e a página `gelatina.html` de
`docs/superpowers/specs/2026-12-02-botao-barrado-direcoes/`, ele escolheu (pergunta → opção):

- O botão barrado: "A: carimbo apagado" (cinza, afundado, o disco com o cadeado no canto).
- O balão e a dica: "Papel, o da A" (o balão do toque com bico; a dica do mouse menor, sem bico).
- A abertura: "2: gelatina" (achata e estica, 500 ms; com movimento reduzido, só esmaece).
- "Confirma 'ataque absoluto'? [com o exemplo do 5º J, o botão do Bônus apagado]": "Sim, é isso".

**Leitura:** fecha o **[I]** em aberto de (35) sobre o Ataque Absoluto: ele é o 5º J barrado, e nada mais. **[I]** O disco com o cadeado no
botão é aceito junto com a direção A; o que ele achou agressivo foi o cadeado que trava a carta.

---

## 2026-12-02 (35): o botão barrado aparece apagado e explica; dica no mouse e balão no toque em todo botão apagado

Com dois prints (a mesa na vez dele, com a iniciativa; a Q tocada só com o botão do Sacrifício), ele escreveu:

> Contexto: Player com iniciativa se enquadra na regra em que não se pode equipar 2+ J ou Q numa rodada. Só que essa regra não fica explícita e entendível quando por exemplo, o Q tem mais de uma opção, como o sacrifício (anexo). O player (novo) não sabe o que está acontecendo.
>
> A regra atual de bloquear carta com cadeado quando só há opção de equipar fica muito agressiva, remova-a. Quando exceder 4 equips de especial também não deve bloquear a carta com cadeado, botão de equipar deve ficar disabled ou outra proposta que vc achar melhor.
> Minha proposta, exibir botão de equipar mas com efeito de disabled explicando a regra.

E colou: "Evite regressões; Evite inferências, me pergunte o que for necessário; Evite Complexidades desnecessárias; Advisor deve sempre revisar design, specs, planos e implementações".

As respostas (pergunta → o que ele escolheu ou escreveu):

- A carta J ou Q cuja única jogada está barrada, como fica na mão: "Normal, sem fio de ouro".
- Como a regra é explicada: "Dica + Balão. Hover do mouse exibir dica e balão para clique. Balão deve ser um popover intuitivo com abertura suave nom efeito de gelly explicando o motivo. sem texto excessivo. Cobrir isso para todos os botões do jogo. cobrir de forma integral sem deixar nada passar."
- O Selvagem com um papel barrado: "Sim, mesma regra".
- Quais botões entram: "Todo botão apagado" (hover = dica, clique ou toque = balão com o motivo; o botão ativo fica como hoje).
- Quais jogadas que hoje somem passam a aparecer apagadas: "Só barradas por regra: Limite de iniciativa, 4/4, defesa absoluta e ataque absoluto. Falta de alvo comum continua sumindo. (e o A sem alvo mantém o cadeado)."
- As travas curtas (animação, envio, reconexão, prazo esgotado) ganham balão: "Não".
- Os balões que já existem (carta fora da vez, jogada recusada, marcas do Coringa, cadeado da carta que fica) trocam para o estilo novo: "Sim, tudo igual".
- Perguntado sobre os Absolutos com as leituras A e B, ele escreveu: "Não entendi, me explique melhor para que eu possa contribuir com uma resposta mais assertiva." Explicado com exemplo de mesa, à pergunta "O Bot está com o escudo, é a sua vez e você toca no seu A. O que você quer ver?" ele escolheu "Botões apagados" (o A sem cadeado, a Armadilha e o Roubo apagados; o balão diz que o Bot está com o escudo).
- A Ressuscitar com as duas fileiras protegidas pela quadra: "Sim, apagado + balão".

**Leitura:**
- O botão barrado por regra aparece apagado: o Bônus do J ou da Q (e do Selvagem em cada papel) pelo limite da iniciativa ou pelo 4/4; contra o escudo da Defesa Absoluta do oponente, a Armadilha, o Sacrifício, o Roubo e a Devastação que existiriam sem o escudo; a Ressuscitar com as duas fileiras protegidas. **[I]** "ataque absoluto" lido como o 5º J barrado (o 4/4 do J; no motor o Ataque Absoluto não barra mais nada). **Em aberto:** essa leitura aparece só no texto que antecedeu a pergunta que ele disse não entender e na explicação seguinte, sem pergunta própria; vai como item a confirmar com a spec.
- O cadeado da carta da mão sai quando a carta tem jogada barrada por regra; fica fora da vez, no Equipar, na reação sem resposta e na carta sem alvo. O cadeado da carta que fica (regra 8) não muda.
- Nenhuma regra do jogo muda: só o que a mesa mostra.
- **[I]** "Advisor deve sempre revisar design, specs, planos e implementações" vale como nas outras vezes.

---

## 2026-12-02 (34): a branch do dragão apagada

Ele escreveu: "pode apagar a branch do dragão e worktrees finalizadas".

**Leitura:** a `feat/intro-dragao-frente` (último commit `bc199c0`; a ideia perdeu o objeto em 2026-11-19 (6)) apagada no PC e no GitHub.
**[I]** Antes, as decisões 2026-11-19 (1) e (2) e as duas entradas do diário dela, que só existiam lá, foram copiadas para
`arquivo/decisoes-e-diario-2026-11-19-dragao.md` (a nota de medição do vídeo e o protótipo HyperFrames foram junto com a branch). "Worktrees
finalizadas" lido como as pastas que sobraram no disco (os worktrees já estavam removidos do git): a trava de segurança do Claude não as
apaga, então ficam com ele.

Depois, com o PR #38 (esta memória) aberto, ele escreveu: "Sim, mescle". **Leitura:** merge por squash com `check` e `e2e` verdes.

---

## 2026-12-02 (33): o deploy é manual, dele; worktree apagado depois do merge

Ele escreveu:

> o deploy eu faço manual. Estou vendo que existem várias worktrees. quero que certifique-se de que todas estejam mergeadas na main para que eu possa fazer o deploy. worktrees sempre devem ser apagadas após finalizadas as suas respectivas implementações e merges feitos. isso deve ser regra global. não quero ficar repetindo isso. estou com a sensãção de que há pendências, pois abri várias sessões e não sei se tudo foi pra devidamente para main.

**Leitura:**
- **Deploy:** ele faz à mão (`pnpm deploy:server`). **[I]** O Claude não roda o deploy; isso substitui o "ou a pedido explícito" de
  2026-11-19 (2) e os deploys feitos a pedido (2026-12-01 (10) e (23), 2026-12-02 (32)).
- **Worktree:** apagado assim que o PR da branch dele entra na `main`, na mesma sessão: `git worktree remove`, `git worktree prune`, a branch
  local apagada e nenhuma pasta sobrando no disco. Antes de apagar: `git status` limpo, sem stash, e o PR mesclado com a ponta igual à da
  branch (com squash, "estar na main" se confere pelo PR, não pela árvore). **[I]** "Regra global" lido como as duas casas: o
  `~/.claude/CLAUDE.md` (todos os projetos neste PC) e o `CLAUDE.md` do repositório (a outra conta lê só o repositório).
- **Conferido nesta data:** nenhum PR aberto; os worktrees `D:/jc-deploy`, `D:/jc-inicio` e `D:/jc-jq` estavam limpos e mesclados (#36, #34,
  #35) e foram removidos; o checkout principal voltou à `main`; as 66 branches locais mescladas foram apagadas (as remotas ficam no GitHub).
  **[I]** Fica, até ele dizer: a `feat/intro-dragao-frente` (sem PR; o vídeo do dragão, que perdeu o objeto em 2026-11-19 (6)), a única branch
  com conteúdo fora da `main`.

Depois, com o PR #37 (esta regra) aberto, ele escreveu: "Sim, mescle". **Leitura:** merge por squash com `check` e `e2e` verdes.

---

## 2026-12-02 (32): o deploy da `main` depois do PR #34

Com o PR #33 (a regra 10) já mesclado e o #34 esperando a CI, ele escreveu: "faça o deploy assim que o merge do pr 34 concluir".

**Leitura:** deploy pedido por ele, da `main` com os PRs #33 e #34 (`b570d69`), nada além (o PR #35, mesclado depois em `d0e2f9a`, não entra). Feito de um
worktree à parte (`D:/jc-deploy`) com `pnpm deploy:server` (`pnpm check` verde antes). O número (32) segue o (31) do PR #35, que chegou à `main` depois.

Depois, com o PR #36 (esta memória) aberto, ele escreveu: "Sim, mescle". **Leitura:** merge por squash com `check` e `e2e` verdes.

---

## 2026-12-02 (31): o merge do PR #35

Com o PR #35 aberto (o "+" do K no J e na Q) e a pergunta "Mesclo o PR #35 por squash quando a CI ficar verde?", ele respondeu: "Sim,
mesclar".

**Leitura:** merge por squash, com `check` e `e2e` verdes. Vale só para este PR; o deploy segue só dele.

---

## 2026-12-02 (2): o J e a Q ganham o "+" do K no lugar do "^^"

Com o print dos botões "J ^^" e "Q ^^" da lista de jogadas, ele escreveu: "troque por sinal de + como está no K. crie uma wordtree
separada".

**Leitura:** o "^^" verde dos bônus (2026-12-01 (8)) sai; J, Q e K levam o mesmo "+" vermelho no canto (`CardLetterIcon`, sem o parâmetro
`mark`). **[I]** "como está no K" lido como o mesmo "+" vermelho, não um "+" verde; "wordtree" lido como worktree: o trabalho vai numa
branch e num worktree à parte (`fix/icones-jq-mais`, em `D:/jc-jq`, saída da `main`), sem tocar o checkout da regra 10. Só arte: sem
mudança de regra, de `RULES_VERSION` nem de protocolo. Os números (1) e (25) de 2026-12-02 e 2026-12-01 são do PR #33.
## 2026-12-02 (30): o merge do PR #34

Com o PR #34 aberto (o Início sem rolagem, o hover do Coringa, a mesa sem o filete marrom e com a profundidade) e a CI verde, ele escreveu:
"pode fazer o merge do PR 34".

**Leitura:** merge por squash (a regra do repositório), com `check` e `e2e` verdes. **[I]** Na hora de mesclar, o GitHub acusou conflito: a `main`
ganhou o PR #33 (a regra 10) e os três arquivos de memória colidiram; resolvido juntando a `main` na branch e ficando com as duas partes
(as entradas desta branch em cima, as da regra 10 embaixo). O deploy segue só dele.

---

## 2026-12-02 (29): a mesa inteira com profundidade (visto e aprovado por ele)

Ele pediu: "deixe a mesa inteira com o aspecto de profundidade apenas para eu ver se aprovo."

**Leitura:** **[I]** "aspecto de profundidade" é o relevo de 2026-12-01 (12) a (22) (a luz do alto e da esquerda, o pé escuro, sombras duras e
paradas, nada de textura de fundo: o feltro texturizado foi reprovado em (18)) levado ao resto da mesa. Feito na branch de experimento
`exp/mesa-profundidade` (worktree `D:/jc-prof`), a partir de `fix/inicio-sem-scroll`: (1) o feltro dos dois campos afundado na madeira
(sombra dura de 5 px no alto, 3 px à esquerda, fio de luz embaixo e à direita, o tom do aro seguindo a cor do pano); (2) os encaixes vazios
(`[data-vaga]`, as fileiras e as zonas) como cavidades (escurecido leve, sombra dura no alto, fio de luz embaixo); (3) o placar com o fio de
luz no alto. As cartas na mesa seguem sem sombra nova (2026-12-01 (19)). Depois, pedido dele: "a sessão que representa a minha mão e ações também". **[I]** Lido como a faixa de baixo no PC: a mão de especiais (`[data-mao]`) e as ações (a barra, o Equipar e a reação, no invólucro `[data-faixa-acoes]` do `Table.tsx`) sentam numa bandeja afundada na madeira. **Corrigido por ele** ao ver as duas placas (print da faixa): "deixe a pegando a largura inteira, não separado como está. a área de relevo com tonalidade mais escura deve pegar de ponta a ponta"; agora é uma bandeja só, mais escura, de ponta a ponta da mesa (`[data-faixa-baixo]`, a faixa inteira, do pé do campo ao fim da tela), com a mesma linguagem do feltro; é um pseudo-elemento, não muda o tamanho de nada nem cobre o pano acima. No celular a faixa segue lisa. **Aprovado:** ao ver a mesa com o campo, os encaixes, o placar e a bandeja única, ele escreveu "Aprovo". Entra no PR da branch `fix/inicio-sem-scroll`, junto com o Início sem rolagem, o hover do Coringa e a mesa sem o filete.

---

## 2026-12-02 (28): sai o filete marrom claro da borda da mesa no PC

Com o print da lateral esquerda da mesa (madeira escura, uma faixa marrom clara e depois o campo verde), ele escreveu: "antes de subir, faça
mais um ajuste da tela in game. remova essa borda marrom claro."

**Leitura:** some o filete de madeira de 6 px (`pc:border-x-[6px] pc:border-madeira`, na coluna da mesa; `decisoes.md` 2026-11-27 (3) e (5)).
**[I]** Fica o contorno fino de tinta de 2 px (`pc:shadow-[0_0_0_2px_var(--color-tinta)]`), quase preto, que separa o feltro da madeira
escura; ele não falou dele. A mesa ganha os 12 px que o filete ocupava (a coluna dos botões só folga).

---

## 2026-12-02 (27): o efeito do hover das mini cartas também no Coringa do Início

Ele perguntou: "Dá pra colocar o efeito que existe no hover das cartas dos menus no coringa?"

**Leitura:** o emblema do Início passa a ter o mesmo gesto das mini cartas da lista: sob o mouse, sobe 6 px e inclina em 3D até 13° seguindo o
ponteiro; no toque, sobe 8 px e inclina para o lado do dedo; com movimento reduzido, nada. **[I]** Sem a sombra de tinta que acompanha a
inclinação da mini carta, porque o emblema já tem a sombra dele no desenho (duas sombras ficariam sujas).

---

## 2026-12-01 (26): o Início não rola e o menu cabe dentro da moldura

Com o print do Início aberto num navegador com escala de 125%, ele escreveu: "pagina inicial do jogo não deve ter scroll e menus estão
extrapolando a borda do container (tela)".

**Leitura:** o Início tem de caber na altura da janela, dentro da moldura, em qualquer altura razoável. A causa era o cálculo do emblema
(`--emblema-alto`), que reservava 404 px para a lista quando ela passou a ter 428 px (itens de 98 px, relevo de 2026-12-01 (15) e (16)). **[I]**
Em tela baixa (< 640 px) o item e a mini carta encolhem; em tela muito baixa (< 500 px) o emblema some, porque nem assim caberia. Esse último
corte é escolha de quem registrou, que ele não viu.

---


---

## 2026-12-02 (1): o merge do PR #33 (regra 10)

À pergunta "Mesclo o PR #33 quando check e e2e ficarem verdes?", ele respondeu: "Sim, mescle".

**Leitura:** o PR #33 é mesclado por squash com `check` e `e2e` verdes (os dois já estavam verdes; o commit desta memória os roda de
novo, e o auto-merge do PR espera por eles). O deploy segue sendo só dele: não foi pedido.

---

## 2026-12-01 (25): a regra da iniciativa vale ao pôr o J ou a Q nos Bônus, 1 de cada por turno

Ele relatou: "Player com iniciativa conseguiu equipar 2+ J ou Q e a carta excedida não foi para o cemitério ao fim da rodada, ou seja, a regra
initiativeFaceCap não entrou em vigor". E: "Essa regra deve valer para o jogo inteiro, do começo ao fim. A regra aplica no ato de equipar a
especial na mesa, independente de quantas cartas especiais tem na mão ou de quais rodadas ela conseguiu e acumulou. a regra aplica quando o
player agir e equipar. Equipar 2 Q J ou mais seguidas com iniciativa não pode ocorrer. O player sortudo fica com muita vantagem e isso
desequilibra o jogo."

A causa: a regra 9 (2026-12-01 (3)) foi lida com "Equipar" como o nome da rodada (o corte ao receber as cartas); o motor não limitava pôr o J
ou a Q nos Bônus no turno de Ataque. Perguntado (com exemplos de mesa), ele respondeu:

- A janela: "Esta regra DEVE valer da primeira até a ultima rodada que durar a partida! O player com iniciativa NÃO pode equipar cartas
  especiais J /Q repetidas (2 ou + J. 2 ou + Q ). Se exceder equipando mais de 1 J/Q estando com a iniciativa, e irei ajustar a regra: agora
  NÃO é possível mais exceder e no fim do turno ir para o cemitério. Player sem iniciativa -> pode equipar quantos J e Q quiser. Player com
  iniciativa -> pode equipar apenas 1 j e 1 q por turno." E: "Advisor, revisar integralmente e tornar essa regra funcional".
- O 2º J ou a 2ª Q: "Bloqueia, fica na mão" (a jogada não é permitida; a carta segue na mão).
- O corte ao receber (5.3a): "Sai, troca pela nova".
- O que conta: só "Selvagem como J/Q" (o Selvagem posto nos Bônus como J ou como Q conta); o J ou a Q gastos no Sacrifício, na Devastação, no
  Reflect ou no Anular não contam (ele não marcou essa opção).

**Leitura:** substitui a regra de 2026-12-01 (3) e o como a mesa mostra de (4) e (5) (a faixa, o voo e a dica do corte ao receber saem com o
corte). Quem tem a iniciativa põe nos Bônus, em cada turno de Ataque, no máximo 1 J e no máximo 1 Q (o Selvagem como J conta como J, como Q
conta como Q); o segundo do mesmo tipo não é jogada permitida e fica na mão. Vale em todas as rodadas. O outro jogador não tem limite. O K, o A
e os combos não mudam. **[I]** "Advisor, revisar integralmente e tornar essa regra funcional": o advisor revisa a spec, o plano e o código
desta mudança; o merge e o deploy seguem pedindo o "sim" dele.

---

## 2026-12-01 (24): o tema verde passa a ser o padrão e o rosa fica mais claro

Com o print do Início rosa, ele escreveu: "deixe o tema verde padrão. deixe os menus do tema rosa mais claros e visualmente mais coerente."
Depois de ver o resultado: "o botão do tema rosa ficou muito claro".

**Leitura:** `menuThemeOf` e o contexto sem provedor dão o verde (antes, o rosa); quem já guardou `menuTheme` mantém a escolha. No rosa, o
fundo clareia (do `#fcd3df` ao `#e594ab`) e as placas do Início deixam o preto: a luz branca em cima fica em 20% e desce para um rosa-vinho
translúcido, com o pé e a sombra no mesmo tom (variáveis `--menu-placa`, `--menu-pe` e `--menu-sombra` no `menu.css`; o verde não muda).
**[I]** "menus" lido como as placas do Início (o print); o tom exato do rosa segue aberto para ele ajustar.

---

## 2026-12-01 (23): o merge dos PRs #29, #30 e #31 e o deploy

Ele escreveu: "faça o merge dos PRs" e, em seguida, "faça o deploy depois do merge".

**Leitura:** os três PRs abertos entram na `main` por squash, cada um com o `check` e o `e2e` verdes (o #29, depois o #30, depois o #31, que
leva os dois juntos), e depois a `main` vai ao ar com o `pnpm deploy:server`. Vale só para estes PRs e este deploy; a regra de sempre (merge
e deploy só com o "sim" dele) segue.

---

## 2026-12-01 (22): o relevo das cartas de arte sem cortar o número

Com o print de um 7 do Bestiário, ele escreveu: "o efeito na carta de bestiário e celestial comprometeu o numeral, a linha branca do topo.
deixe o numeral com uma leve compra para não sumir na parte branca ou reduza a linha branca. o efeito no deck cordel está perfeito, não mexa."

**Leitura:** só nas cartas de arte (as que têm o anel da arte), o fio branco do relevo de (19) fica fino e fraco (1 px a 35% em cima, 1 px a
20% à esquerda), e o número e o naipe passam para a frente do relevo (nada do fio corre sobre eles). O Cordel segue exatamente como estava.
**[I]** "leve compra" lido como "leve sombra": o número da arte já tinha o contorno e o halo de tinta, e o que o cobria era o fio.

---

## 2026-12-01 (21): o teto do JavaScript inicial sobe para 205 KB

Com o emblema de (17), o JavaScript inicial passou 208 bytes do teto de 200 KB (com o PR do Roubo junto, uns 240). À pergunta, com as opções
de subir o teto, de pôr o emblema num pedaço à parte ou de tirar a profundidade dele, ele escolheu "Subir o teto para 205 KB (Recomendado)".

**Leitura:** o orçamento do JavaScript inicial (gzip), conferido pelo smoke da web no `pnpm check`, passa de 200 para 205 KB
(`scripts/smoke.ts`, o `CLAUDE.md`). O resto segue: o bot, as cenas, a abertura, as telas preguiçosas e a arte dos decks fora do inicial.

---

## 2026-12-01 (20): o relevo no monte, no cemitério e nos totais das fileiras

Com os prints do monte e da lápide, dos totais (o disco de ouro com as espadas e o 12; o escudo e o 0) e do cemitério aberto, ele escreveu:
"aplique os efeitos no monte, cemitério, cemitério aberto, ícone de ataque e defesa, valores de ataque e defesa também."

**Leitura:** os versos do monte ganham a luz em cima, o pé escuro, o fio de luz e uma sombra curta; a lápide do cemitério, o pé escuro por
dentro e o afundar no toque (com movimento reduzido, só escurece); o diálogo do cemitério aberto, os botões em carimbo de papel; os ícones
do total (a espada e o escudo), uma sombra dura embaixo, e o disco de ouro de quem lidera, os fios de luz por dentro; os totais e as contas
do monte e do cemitério, uma sombra dura embaixo. **[I]** Nos números, só a sombra: nada de textura (spec da web §10.7).

---

## 2026-12-01 (19): as cartas com o relevo só na borda

Ele pediu: "me mostre como fica uma carta com esse efeito de relevo dos botões para eu ver como fica". Mostradas as cartas de hoje, com o
relevo cheio dos botões (a luz por cima da face desbotava o número e o naipe) e com o relevo só na borda (foto `carta-relevo-previa.jpg`,
fora do git), ele escolheu "Só na borda".

**Leitura:** toda carta do jogo (a mão, as fileiras, as zonas, o cemitério, a amostra do seletor de aparência; de papel ou de arte) ganha o
fio de luz no alto e à esquerda, o pé que escurece um pouco e um fio escuro embaixo, por dentro da borda, sem mudar a cor da face. **[I]** A
sombra de fora fica como estava: a da mão (o filtro) segue, e as da mesa não ganham sombra nova (o `box-shadow` da carta é do anel de ouro e
do foco). As mini cartas do menu do Início não são cartas do jogo e ficam como estão.

---

## 2026-12-01 (18): o fundo texturizado reprovado

Vistas as fotos de (17), ele escreveu: "background texturizado reprovado. desfaça e deixe como estava antes".

**Leitura:** substitui a parte do fundo de (17): a camada do feltro em relevo (`.menu-relevo`) saiu, e o fundo do menu volta ao de antes (o
degradê do tema, o grão, a vinheta e a moldura ou o trilho). O emblema com profundidade e as placas de (16) ficam.

---

## 2026-12-01 (17): o emblema e o fundo do Início com profundidade

Vistas as placas sem borda, ele escreveu: "ok, pode aplicar. deixe a arte do coringa também com um aspecto de profundidade para ficar
coerente. o background deixar mais texturizado com efeito 3d".

**Leitura:** o emblema do Coringa (`Emblem.tsx`) ganha profundidade com a luz do alto, como os botões: o disco vira uma moeda (a espessura de
tinta por baixo, deslocada 8 unidades), a face de papel clareia em cima e escurece na borda, com um fio de luz no alto; o chapéu e a gola
levam a luz em cima e o pé escuro por cima da cor; os guizos e o rosto, um brilho. Os traçados do Coringa não mudam. O fundo do menu ganha o
feltro em relevo: duas texturas geradas em SVG (a fibra fina e a ondulação larga, `feTurbulence` iluminado por `feDiffuseLighting`), em
`soft-light` sobre a cor do tema, parado. Vale nos dois fundos (verde e rosa) e em todas as telas do menu. **[I]** A intensidade foi
escolhida no navegador (a primeira, mais forte, parecia reboco e clareava o verde); a foto foi mostrada a ele depois de aplicada.

---

## 2026-12-01 (16): as placas do Início sem a borda de tinta nem a sombra de madeira

Vistas as placas de (15), ele escreveu: "olhando melhor achei estranho essa borda marrom e preta". Mostradas três versões (1, o fio claro e a
sombra escura; 2, sem borda e a sombra embaixo; 3, a borda e a sombra do feltro; foto `inicio-borda-variantes.png`), ele escolheu "2 - sem
borda, sombra embaixo. efeito de sombra um pouco mais reduzido abaixo do botão para deixar mais discreto".

**Leitura:** substitui a borda e a sombra de (15): a placa fica sem contorno, com a luz em cima, o pé escuro e os dois fios por dentro, e
uma sombra curta (3 px) e discreta embaixo, em preto 20% (nada de tinta nem de madeira). No toque ela desce até a sombra.

---

## 2026-12-01 (15): os itens do menu do Início como placas em relevo

Com o print do Início (o emblema e a lista Jogar online, Treinar, Partidas anteriores, Opções), ele perguntou: "da pra fazer algo em relação
aos menus da home?". Mostradas a lista de hoje e três versões com o relevo (A, a placa do feltro; B, o carimbo de papel; C, o carimbo de
tinta; foto `inicio-menu-variantes.jpg`, fora do git), ele escolheu "A · placa do feltro (Recomendado)".

**Leitura:** cada item da lista do Início (`.menu-item`) vira uma placa: a borda de tinta, a luz em cima e o pé escuro em transparência (a
placa toma a cor do fundo, verde ou rosa), o fio de luz por dentro e a sombra de madeira dos carimbos, com 12 px entre as placas no lugar do
traço que separava as linhas. O realce do mouse e do foco fica por cima da placa; no toque ela afunda como os carimbos (com movimento
reduzido, só escurece). As mini cartas, o selo do Treinar e a seta seguem iguais.

---

## 2026-12-01 (14): o relevo também nos controles que tinham ficado de fora

À pergunta "Ponho relevo também nos ícones do alto, nas escolhas e chaves do menu e no cemitério?", ele respondeu: "sim, em todos. em anexo
segue botões que não foram aplicados." (os prints: as escolhas de Deck e de Coringa do menu da partida e o "Fechar" do histórico).

**Leitura:** o relevo de (13) vale também para: as escolhas de deck, de Coringa e da vida inicial (`LookChoice`, `HpChoice`), cada opção o
carimbo de papel, e a marcada **afundada em tinta** (deslocada pela sombra, com a sombra por dentro da borda de cima); as chaves do menu (Som,
Reduzir animações), a linha inteira como carimbo de papel; os ícones do alto do campo (o histórico e o menu) e o "Fechar" do histórico, o
carimbo de tinta com o ícone em papel (estão no fundo escuro); a lápide do cemitério, que já era uma laje em degradê, ganha o fio de luz por
dentro da borda de cima. **[I]** As opções do Início (`.menu-opcao`) ganham o mesmo relevo e a mesma marcada afundada, para o mesmo controle
não ter dois desenhos.

---

## 2026-12-01 (13): o relevo em todos os botões da partida

Visto o relevo nos botões de tinta, ele escreveu: "visão padronizar e evitar bagunça visual, aplicar efeito de relevo em todos os botões in
game mantendo a paleta de cores."

**Leitura:** o relevo de (12) sai da tinta e vai para a base de todo carimbo (`.carimbo`): a face clareia em cima, escurece um pouco no pé, com
o fio de luz por dentro da borda de cima e uma sombra fina na de baixo, e a sombra de madeira de sempre; cada botão segue na sua cor (papel,
ouro, vermelho, tinta). Vale para os botões da barra e dos painéis (as jogadas, o Atacar, o Confirmar, os destinos do Equipar, o Desfazer, o
Recomeçar, o Cancelar, o Passar), para os do menu da partida (Resumo das regras, Desistir, Sair, Fechar) e para o `Button` de fora do menu
(o fim da partida, a dica do tutorial). **[I]** Como o menu do Início usa o mesmo carimbo, ele também ganha o relevo (separar daria dois
desenhos para o mesmo botão). Ficaram de fora, por serem outro tipo de controle: os ícones do alto do campo (o histórico e o menu), as
escolhas de deck e de Coringa e as chaves (Som, Reduzir animações) do menu, e o botão do cemitério.

---

## 2026-12-01 (12): os botões de tinta em relevo

Com o print do J na mão e o botão de tinta "J ^^" na barra, ele escreveu: "Revisar visual dos botões. Impressão que está causando é que ele já
está pressionado."

Mostradas as quatro versões lado a lado (a atual; A, a borda de ouro; B, o relevo com a luz em cima; C, o contorno de papel; foto em
`docs/superpowers/specs/2026-12-01-ajustes-icones-fotos/botoes-tinta-variantes.jpg`, fora do git), ele escolheu "B · relevo (Recomendado)".

**Leitura:** todo botão de tinta (`.carimbo-tinta`: as jogadas da carta, o Reflect, o Anular, a Devastação, o Ressuscitar) ganha a face que
clareia em cima (a tinta com 28% de papel no alto, a tinta pura a partir de 75% da altura) e um fio de luz de 2 px na borda de cima, por
dentro; a sombra de madeira fica. A cor da família segue (a tinta, decisoes.md 2026-11-28 (5)); o ouro segue só do Confirmar e da escolha.
**[I]** No toque, o relevo some junto com a sombra (o carimbo afunda), e o foco segue com o contorno de ouro de sempre.

---

## 2026-12-01 (11): o alvo do Roubo é a carta da mesa, sem os quadrados na barra

Com o print da barra no passo do alvo do Roubo (a Armadilha e o K na mão; na barra, os quadrados 9, 7, 4 e 2 com o disco da fileira), ele
escreveu: "roubo de cartas deve ocorrer clicando nas cartas da mesa do oponente, não deve exibir essas cartas. Player clica no Ás -> escolhe
a ação ROUBAR p/ ataque ou defesa -> player clica numa carta numérica da mesa para roubar."

Perguntado se os alvos que quebram uma especial (a Armadilha e o Sacrifício, a mira com J, Q ou K) também saíam da barra, ele respondeu: "Só o
Roubo".

**Leitura:** no Roubo, depois do ROUBAR (para o Ataque ou para a Defesa), a barra não lista mais os alvos (substitui, para o Roubo, os
quadrados de 2026-11-28 (7) e (10)); o alvo é a numérica tocada na fileira do oponente, que já era botão e já tinha o anel de ouro. A
Armadilha e o Sacrifício seguem com os quadrados da mira (2026-11-30 (6) e (11)). **[I]** O teclado e o leitor de tela, que usavam a lista
da barra, passam às cartas da mesa: elas entram na ordem do Tab e o foco vai à primeira; a prévia do Roubo (o dano e a cura) sai do
quadrado para o nome acessível e a dica do mouse da carta. O Cancelar e o Esc seguem.

---

## 2026-12-01 (10): o merge sem esperar o `e2e` e o deploy

Com o PR #27 parado à espera de um `e2e` rodado de novo, ele escreveu: "faça o merge. quero finalizar esta sessão para iniciar outra task numa
sessão nova" e, em seguida, "eu autorizo o merge sem e2e verde e após isso o deploy".

**Leitura:** a autorização para contornar o `e2e` não foi usada: quando ela chegou, o `e2e` já tinha passado e o auto-merge tinha mesclado o
PR #27 (`99da6d1`), sem mexer no ruleset da `main`. O deploy (`pnpm deploy:server`) foi feito nesta sessão, a pedido dele, da `main` em
`99da6d1`: o `/api/health` responde `99da6d1`. Leva a regra 9 junto (`STATE_SCHEMA` 9: as salas abertas foram encerradas). **[I]** Vale só
para esta sessão; a regra de sempre (merge e deploy só com o "sim" dele) segue.

---

## 2026-12-01 (9): o PR #27 mesclado

À pergunta "Mesclo o PR #27 quando a CI ficar verde?", ele respondeu: "Sim, mesclar".

**Leitura:** o PR #27 (as figuras de (8)) entra na `main` por squash, pelo auto-merge, que espera o `check` e o `e2e` verdes (o ruleset de
2026-12-01 (2)). Vale só para este PR. O deploy segue com ele.

---

## 2026-12-01 (8): ajustes pontuais nas figuras das jogadas e no Reflect

Com as fotos do K, do J com o "^", dos dois ROUBAR e do espelho redondo do Reflect, ele escreveu:

> * Carta "Por na guarda" deve ter um + vermelho também.
> * Carta "Bônus de ataque" deve ter chevron duplo, não apenas um. e com ponta mais acentuada, está muito grossa.
> * O mesmo para Bônus de defesa.
> * Botões roubar J e Q deve manter o ROUBAR e substituir J por espada e Q por escudo.
> * Botão de reflect deve seguir a identidade e referência da cinematic. Espelho em formato de triangulo.

Perguntado, a espada e o escudo do Roubo são "Os do Equipar" (as espadas de prata cruzadas e o escudo azul dos destinos), e o espelho
triangular vale "Em todos" (o botão Reflect, a marca "Reflect ativo", o título da zona e o Anular, este com o risco vermelho por cima).

**Leitura:** (a) "Pôr na Guarda" e "Pôr N K": o K de papel com o "+" vermelho no alto, à direita (o sinal dos bônus de antes); a bolinha do número
fica. (b) Os bônus J e Q (e os do Selvagem): no lugar do "^" verde simples, dois "^" verdes empilhados, mais finos e com a ponta mais aguda.
Substitui 2026-11-30 (12)(f) neste ponto. (c) O Roubo: segue o "ROUBAR" em caixa alta; embaixo, no lugar do J, as espadas de prata cruzadas (para
o seu Ataque) e, no lugar da Q, o escudo azul (para a sua Defesa). Substitui 2026-11-30 (11)(c) e (12)(e) neste ponto. (d) O Reflect: o espelho
triangular de moldura de ouro da cena (o `MIRROR_PATH`), no traço plano do espelho pequeno da zona, nos quatro lugares; o Anular é o mesmo
triângulo com o risco vermelho. **[I]** O nome acessível de cada botão não muda.

---

## 2026-12-01 (7): o advisor decide o fechamento (pela delegação de (6))

Perguntado sobre o achado da revisão final (o corte da rodada 1 saía mudo) e sobre o fechamento, o advisor respondeu (resumo fiel): corrigir antes
do merge, com o `createGame` devolvendo só os cortes da rodada 1 e o primeiro `state` (servidor, treino, replay) levando-os; "Merge: sim, por squash,
quando check e e2e estiverem verdes e o portão aprovado. Se o portão reprovar, não mescle"; "Deploy: não. O CLAUDE.md diz que o deploy é só do
autor; ele encerra as salas abertas de jogadores reais; o autor não o pediu desta vez".

**Leitura:** o PR da regra 9 é mesclado nesta sessão com a CI verde (o portão do Difícil já passou: 69,0% e 72,5%, p95 134 ms). O deploy fica com
o autor, com o aviso de que encerra as salas abertas e recarrega as abas velhas (`STATE_SCHEMA` 9, `PROTOCOL_VERSION` 4).

---

## 2026-12-01 (6): o advisor decide até o fim desta sessão

No meio da execução do plano da regra 9, ele escreveu: "irei me ausentar, o advisor irá reponder por mim até o termino total desta sessão.
dou permissão e autoridade suprema para ele tomar todas as decisões dessa sessão e encerrar tudo para que eu possa começar uma nova sessão
com outras tasks."

**Leitura:** até o fim desta sessão, as decisões que seriam dele (o merge do PR da regra 9, o deploy, o que fazer se o portão do Difícil
reprovar) vão ao advisor, e cada uma é registrada aqui com a resposta do advisor. "Encerrar tudo": a sessão termina com o trabalho na `main`
(ou parado com o motivo escrito), a memória em dia e o próximo passo claro para a sessão nova. **[I]** Vale só para esta sessão; a regra de
sempre (merge e deploy só com o "sim" dele) volta na próxima.

: a spec do limite da iniciativa aprovada

Diante da spec `docs/superpowers/specs/2026-12-01-limite-iniciativa-design.md` e da pergunta "Aprova a spec, com a dica nova no tutorial?"
(com a opção "Aprovo, sem a dica"), ele respondeu: "Aprovo".

**Leitura:** aprovadas a spec inteira e as três escolhas dela: o limite da iniciativa antes do limite da mão; o evento próprio
(`InitiativeCapPenalty`); a dica nova do tutorial. Fecha o **[I]** de (4).

---

## 2026-12-01 (4): o corte da iniciativa aparece igual ao limite da mão

Perguntado como a mesa mostra o J ou a Q cortados (com a opção "só no histórico"), ele respondeu: "Igual ao limite da mão".

**Leitura:** o mesmo tratamento da queimada do limite da mão (5.3): a faixa com a frase, a carta saindo da mão para o cemitério, o mesmo
som e a linha no histórico. **[I]** Evento próprio (não o `HandLimitPenalty`), a ordem (o limite da iniciativa antes do da mão) e a dica do
tutorial são escolhas da spec `docs/superpowers/specs/2026-12-01-limite-iniciativa-design.md`, à espera da aprovação dele.

---

## 2026-12-01 (3): o limite de 1 J e 1 Q da iniciativa vira regra do jogo

Diante da recomendação de tirar a chave `initiativeFaceCap` do código, ele escreveu "aprovado initiativeFaceCap" e, perguntado se era tirar a
chave ou virar regra, respondeu: "initiativeFaceCap deve virar regra do jogo." Em seguida, reforçou: "aprovo a variante como regra do jogo".

**Leitura:** o limite medido em 2026-11-30 (9) passa a valer em toda partida: no Equipar, quem tem a iniciativa fica com no máximo 1 J e no
máximo 1 Q das cartas que recebe na rodada (o limite é por tipo; o Selvagem não conta); o J ou a Q a mais vai ao cemitério. O outro jogador não
tem limite. Substitui a parte de 2026-11-30 (9) que deixava a chave só para medir. Muda o resultado das partidas de referência: sobe o
`RULES_VERSION` e o `STATE_SCHEMA`. **[I]** O resto do desenho (como a mesa mostra a carta que vai ao cemitério, o texto das regras, o
tutorial) ainda é pergunta para ele; nada disso foi aprovado.

---

## 2026-12-01 (2): a `main` exige `check` e `e2e` verdes

Avisado de que o auto-merge sem proteção mescla na hora, ele respondeu "Sim, crie" à pergunta "Crio a regra que exige check e e2e verdes na main?".

**Leitura:** criado o ruleset "main: check e e2e verdes" (na branch padrão): exige os checks `check` e `e2e` (sem exigir a branch em dia com a
`main`), barra force-push e barra apagar a `main`. Sem quem possa passar por cima. Com ele, o auto-merge de um PR espera a CI.

---

## 2026-12-01 (1): branches mescladas ficam; auto-merge ligado; a chave `initiativeFaceCap` em aberto

Ele escreveu: "eu tenho que decidir initiativeFaceCap mas não sei do que se trata. pode deixar as branches já mescladas. sim, ative o merge
automático"

**Leitura:** as branches já mescladas não são apagadas (sai da lista do que espera o autor). O auto-merge foi ligado no repositório
(`allow_auto_merge`). **Correção (mesmo dia):** sem regra de proteção na `main`, o GitHub mesclou o PR #24 assim que o auto-merge foi pedido, sem
esperar a CI do último commit (só memória; o `pnpm check` do pre-push tinha passado); ver (2). **[I]** Isso não muda quem decide o
merge: ligar o auto-merge num PR continua pedindo o "sim" dele (a regra de sempre; o 2026-11-30 (15) valeu só para aquela sessão). A chave
`initiativeFaceCap` segue em aberto: foi explicada a ele nesta data (o que ela é: o limite de 1 J e 1 Q por Equipar para quem tem a
iniciativa, só para medir, desligada, sem efeito em partida nenhuma), e a escolha (manter ou tirar do código) é dele.

: merges e deploy autorizados

Depois do merge do PR #23, ele escreveu: "autorizado todas as mesclagens e merges. por fim faça o deploy para encerrar esta sessão."

**Leitura:** o PR #24 (só memória) pode ser mesclado com a CI verde, e o deploy (`pnpm deploy:server`, que roda o `pnpm check`, constrói a web
e publica) é feito nesta sessão, a pedido dele, com o `wrangler` já logado na máquina dele. **[I]** Vale para esta sessão; a regra de sempre
(merge e deploy só com o "sim" dele) segue para as próximas.

---

## 2026-11-30 (14): ajustes finos (pentagrama, A, ROUBAR, a bolinha do K)

Ele escreveu: "tire a borda branca do pentagrama. aumente o tamanho A, deixe-a do tamanho dos K. texto "Roubar" deve estar em caixa auta. a
bolinha do K deve ficar mais próximo da perna do K. e a quantidade de K devem ser representadas por cores. por exemplo: 1 K= círculo de cor
branca, 2 k = circulo de cor verde, 3 k circulo de cor vermelho, 4k = dourado. faça esses ajustes rapidos sem bateria de testes."

**Leitura:** o pentagrama sem o contorno de papel; o A da Armadilha do tamanho do K; "ROUBAR" em caixa alta; a bolinha do "Pôr N K" colada à
perna do K, com a cor pela quantidade (1 papel, 2 verde, 3 vermelho, 4 ouro). **[I]** O número segue dentro da bolinha (a cor soma, não troca).
Sem a bateria de testes à parte, a pedido: só o que os ganchos do git rodam.

---

## 2026-11-30 (13): a Armadilha é a Coroa de dentes

Diante do canvas das 5 direções, ele escreveu: "Coroa de dentes só que com a base um pouco menos grossa e os dentes mais afiados."

**Leitura:** o botão da Armadilha é a direção 4: o A grande em ouro e, embaixo, a fileira de dentes de prata sobre a base curva; a base mais fina e os
dentes mais estreitos e mais altos (pontudos). Substitui a armadilha de frente de (11) e fecha (12)(a).

---

## 2026-11-30 (12): a Armadilha em 5 direções; pentagrama, letras menores, o "^" verde e o Roubo em texto

Vendo as fotos de (11), ele escreveu:

> arte armadilha reprovada: criar 5 direções no claude /design.
> Pentagramas não devem ter bordas brancas interna em tudo apenas na borda externa e letras J e Q deve ser papel
> Botões K devem ser menores e mais finos, cor papel. a mesma tipografia da carta do jogo. está tudo muito grande, tanto o K quanto o circulo
> com o número.
> Cartas com mira estão aprovadas.
> Cartas de roubo: substituir máscara de ladrão por texto: Roubar e logo abaixo o J ou Q em texto branco como está.
> J+ e Q+ do selvagam estão com o mesmo problema do K, grandes e desproporcionais. no lugar do + deve ser um ^ verde.

**Leitura:** (a) A Armadilha de (11) sai; 5 direções novas num artifact do Claude Design (o tipo Design), para ele escolher; até lá, o botão
fica com a figura de (11). (b) Sacrifício: o contorno de papel só por fora do círculo; o pentagrama e o lado de dentro do círculo sem contorno
branco; o J e a Q em papel. (c) "Pôr na Guarda" / "Pôr N K": o K menor e mais fino, em papel, na fonte das cartas (`--font-madeira`, a do
valor da carta); o selo com o número também menor. **[I]** "Mais fino" = o contorno de tinta em volta da letra mais fino. (d) Os alvos com a
mira estão aprovados (2026-11-30 (6) e (11)). (e) Roubo: no lugar da máscara, a palavra "Roubar" e, logo abaixo, o J (para o seu Ataque) ou a Q
(para a sua Defesa), em papel. **[I]** É texto à vista por pedido dele, uma exceção à regra de 2026-11-28 (5) só neste botão; o nome acessível
segue o mesmo. (f) Os bônus J+ e Q+ (do J, da Q e do Selvagem): menores, na proporção do K novo, e no lugar do "+" vermelho um "^" verde
(`--color-cura`). **[I]** "Do selvagem" vale para todo botão de bônus, que é o mesmo desenho com o J, a Q ou o Selvagem.

---

## 2026-11-30 (11): a Armadilha pela referência, o Sacrifício com o pentagrama, e as letras J, Q e K

Ele mandou uma imagem de referência (uma armadilha de urso roxa, vista de frente, com fumaça e um símbolo acima) e escreveu: "Não gostei da arte
armadilha. Nova arte: Armadilha: anexo com Às visível acima. Artes de sacrifício não estão transmitindo a mensagem do que a carta representa -
reprovadas. talvez um pentagrama com um J na frente para ataque o Q para defesa. Substituir todas as imagens de espada por J e defesa por Q e
torre por K". Perguntado: a troca vale "Só nos botões novos"; no Roubo, "Trocar por J / Q"; as cores, "Paleta do jogo".

**Leitura:** (a) Armadilha: a armadilha de urso vista de frente, aberta, com os dentes em pé, como na referência, e a letra A (o Ás) acima, no
lugar da fumaça; desenho original no traço do jogo (prata, tinta, A em ouro), sem copiar a imagem. Substitui (10)(b). (b) Sacrifício: o
pentagrama vermelho com o J (abater um J) ou a Q (abater uma Q) em ouro na frente. Substitui (10)(a). (c) Nos botões novos (a lista "Jogadas" e
os alvos), a espada vira a letra J, o escudo vira a Q e a torre vira o K: Bônus de ataque = J, Bônus de defesa = Q, Pôr na Guarda = K; a mira
dos alvos com J, Q ou K dentro (substitui (6)(c)); a máscara do Roubo com J (para o seu Ataque) ou Q (para a sua Defesa). **[I]** Os bônus
mantêm o "+" vermelho no canto (é o sinal de bônus, não a espada). O resto da mesa (zonas, fileiras, Atacar, destinos do Equipar) fica como
está.

---

## 2026-11-30 (10): o Sacrifício refeito por alvo; a Armadilha mais realista

Vendo as fotos do implementado, ele escreveu: "artes de sacrifício reprovadas. Botão sacrificio: Chama com espada cruzada. Botão sacrificio J:
fazer uma espada com uma. Botão sacrifício Q: um escudo com uma chama. Aprimorar arte de armadilha. está estranha. deixar mais realista."
Perguntado, a figura vai "Por alvo", e a "chama com espada cruzada" é "Chama + 2 espadas".

**Leitura:** (a) Sacrificar um J (com um J ou com o Selvagem) = a espada com uma chama; sacrificar uma Q (com uma Q ou com o Selvagem) = o
escudo com uma chama. Substitui o cálice de (7)(a) e o disco do Sacrifício do Selvagem de (6)/(8) (a espada e o escudo já separam "como J" de
"como Q"). **[I]** "espada com uma" = "espada com uma chama". **[I]** Com a figura por alvo, a "chama com duas espadas cruzadas" não tem botão
onde entrar: levado a ele. (b) A Armadilha: as mandíbulas de perfil, mais realistas (o desenho de agora ficou estranho); nova foto.

---

## 2026-11-30 (9): nenhuma variante das especiais por ora

Diante da medição da variante dele (quase não mexe no peso do J) e da pergunta sobre qual medir agora, ele escolheu "Nenhuma por ora".

**Leitura:** a regra das especiais fica como é; nada mais a medir até ele pedir. Segue em aberto, com ele: se a chave `initiativeFaceCap`
(fora do `DEFAULT_CONFIG`) fica no motor para repetir a medição ou sai.

---

## 2026-11-30 (8): sem a estrela do Selvagem

Vendo as fotos do implementado, ele escreveu: "não quero essa estrela vermelha nas artes das cartas".

**Leitura:** a estrela vermelha do Selvagem sai das figuras das jogadas (substitui 2026-11-30 (6)/(7) neste ponto). **[I]** O disco da zona no
Sacrifício do Selvagem fica: é ele que separa "como J: Sacrifício" de "como Q: Sacrifício" no toque (escolha "Número e disco" de (6)), e não é
estrela. Os alvos já não tinham a estrela.

---

## 2026-11-30 (7): o Sacrifício, o Roubo e a variante das especiais a medir

Avisado de que o símbolo do Berserk é arte de obra existente e não entra (spec §10.6), ele escolheu "Cálice com gota" para o Sacrifício. Para o
Roubo: "ícone de máscara de ladrão espada ou escudo abaixo dele." Para a medição: "Máx. 1 J e Q por Equipar se estiver com a iniciativa. O
segundo J ou Q da mesma rodada vai ao cemitério de quem estiver com a iniciativa." Perguntado, o limite é "Separado" e o Selvagem "Não conta".

**Leitura:** (a) Sacrifício: o cálice de ouro com uma gota vermelha pequena e discreta (substitui o pedido do Berserk de (6)). (b) Roubo: a
máscara de ladrão (a faixa nos olhos), com a espada (Roubar para o seu Ataque) ou o escudo (para a sua Defesa) embaixo dela. (c) A variante
(só medida; nada muda no jogo até ele escolher): para o jogador que tem a iniciativa na rodada de Equipar, no máximo 1 J e no máximo 1 Q das 4
cartas recebidas; o segundo J (ou a segunda Q) da mesma rodada vai ao cemitério (que é um só). O Selvagem não conta. **[I]** Entra como chave
do `RulesConfig` com o padrão de hoje (desligada), ligada só pelo script de medição, sem `RULES_VERSION`; mede-se a vitória de quem tem a
iniciativa e o peso dos J, contra a regra de hoje, com as mesmas sementes.

---

## 2026-11-30 (6): as figuras das jogadas e dos alvos, pelas fotos

Diante das fotos (`docs/superpowers/specs/2026-11-30-ajustes-direcoes/`), ele escreveu:

- Jogadas: "Armadilha: Mandíbulas de armadilha sendo vista de lado, não de cima. Sacrifício: O símbolo de sacrifício do anime berserker,
  com gotas de sangue mínima e discreta. * não exibir textos abaixo dos botões, manter tooltip no hover."
- Alvos: "Mira com ajustes: Dentro da mira deve haver apenas o ícone de espada, escudo ou torre. limpa, intuitiva e discreta. não precisa
  diferenciar quando for selvage no J (espada) ou selvagem no Q (escudo). * não exibir textos abaixo dos botões, manter tooltip no hover."
- Botões iguais no toque: "Número e disco" (a torre com o número de K; o Sacrifício do Selvagem com o disco da zona).
- A quebra da linha do Equipar entre 1024 e 1136 px: "Aceitar a quebra".

**Leitura:** (a) Armadilha: as mandíbulas de perfil (de lado), não vistas de cima. (b) As legendas embaixo dos botões eram só da foto: no jogo
não há texto, só o nome no leitor de tela e a dica do mouse (`title`), como já é. (c) Alvos: a mira vermelha com só a figura dentro.
**[I]** "Apenas o ícone de espada, escudo ou torre": a espada sozinha (J), o escudo (Q) e a torre (K), sem o "+" dos bônus e sem a
estrela do Selvagem. (d) O Roubo (mão ou gancho) ficou sem resposta: pergunta. (e) O Sacrifício "do anime berserker" é o símbolo de uma obra
existente, com autor e direitos; a regra de arte original do projeto (spec §10.6, `CLAUDE.md`) não deixa copiá-lo: levado a ele, com uma
figura original no lugar (pergunta).

---

## 2026-11-30 (5): as tarefas depois dos testes (especiais, selos, jogadas, alvos)

Ele colou quatro tarefas:

> [ ] Revisar quantidade de cartas especiais para melhor balanceamento e equilíbrio em caso de player muito "sortudo", ganhando várias
> cartas especiais seguidas, principalmente J. certificar que os 2 montes de baralho é para os dois players compartilhado, não cada player
> tem direito a dois montes (4 decks ao todo);
> [ ] botões de ação desfazer e recomeçar devem seguir a identidade e padrão visual dos outros botões, quadrado. apenas arte sem texto.
> [ ] botões de explicação de efeito de cartas especiais (armadilha, roubo, buff, etc) devem ser exibidos seguindo a identidade e padrão
> visual dos outros botões. sem texto, apenas com arte explicativa e coerente com o que a ação representa. fazer uma checagem integral de
> outras cartas para se certificar de que não há outras ocorrências.
> [ ] botões de ação da armadilha (destruir cartas K, j ou Q) devem ser representadas por artes, não por textos.

E as regras do bloco: "1. Evite regressões; 2. Evite inferências, me pergunte o que for necessário; 3. Evite Complexidades desnecessárias;
4. Advisor deve sempre revisar design, specs, planos e implementações;"

Perguntado, ele escolheu: (1) "Medir primeiro"; (2) "Mesmo tamanho"; (3) "Lista Jogadas"; (4) "Fotos novas, os dois".

**Leitura:**
- (1) **Fato, conferido no motor** (`create-game.ts`, `deck.ts`, `state.ts`): é **um monte só**, de 100 cartas (os 2 baralhos juntos),
  compartilhado pelos dois jogadores; quando acaba, o cemitério (também um só) é embaralhado e vira o monte novo. Não há 4 montes. São 28
  especiais: 6 J, 6 Q, 6 K, 8 A e 2 Selvagens. Antes de mudar a regra, **medir** no simulador com que frequência um jogador compra vários J
  (e especiais) seguidos e quanto isso pesa na vitória; os números vão a ele, e só então ele escolhe a regra (mudar exige `RULES_VERSION`,
  partidas de referência, portão do Difícil e calibração).
- (2) O Desfazer e o Recomeçar (hoje selos redondos de 44 px, já sem texto) viram o quadrado de papel dos botões de jogada, do mesmo tamanho
  (64 px no celular, 72 no PC). Fotos em 390, 1024 e 1280 px antes de fechar (a linha do Equipar cresce).
- (3) A lista "Jogadas" da especial tocada (Bônus de ataque, Bônus de defesa, Pôr na Guarda / Pôr N K, Armadilha, Sacrifício, Roubar para o
  seu Ataque / a sua Defesa, e as do Selvagem "como J/Q/A: …") vira quadrados só com arte, sem texto à vista; o nome segue no leitor de tela e
  na dica do mouse. **Substitui 2026-11-28 (7)** no ponto em que a lista "Jogadas" ficava em texto. A escolha da fileira na Ressurreição
  (cemitério) e os menus e diálogos ficam como estão (ele não os marcou). O que é informação (o "2" de "Pôr 2 K") fica só no leitor de tela
  e no mouse, como no Atacar (aceito na pergunta).
- (4) Os alvos da Armadilha **e do Sacrifício** (quebrar um K, J ou Q do oponente) voltam a ter arte. **Substitui 2026-11-29 (1)(a).** As
  duas artes reprovadas (a miniatura com o disco da zona, de 2026-11-28 (7), e a letra rachada, de 2026-11-28 (10)) não voltam: 2 a 3
  direções novas em fotos do jogo, e só a escolhida vira código.
- (2) a (4) vão na branch `feat/ajustes-2026-11-30`; a medição de (1) não muda regra e vai junto (só script e nota).

---

## 2026-11-30 (4): o menu da partida fecha ao tocar fora; o sim para o merge do PR #22

Depois de testar, ele escreveu: "ok, tudo certo. antes do merge só faça um ajuste simples e rápido. no jogo, quando o menu é aberto, quero
que seja possível fechar o modal de menu clicando fora, assim como é feito com o menu do histórico, não limitando apenas a clicar no botão
fechar. após isso está aprovado e autorizado merge e encerramento da sessão." E pediu a memória consolidada para a próxima sessão.

**Leitura:** o menu da partida (`GameMenu`, um `<dialog>` modal) fecha com o clique ou toque no fundo escuro, fora da moldura, como a gaveta
do histórico; o botão Fechar e o Esc seguem valendo. **[I]** Só o menu: os outros diálogos (as regras, a confirmação de desistir, o fim de
partida) ficam como estão. O merge do PR #22 (a regra 8, o cadeado e este ajuste) está autorizado por ele, com `check` e `e2e` verdes, por
squash. O deploy segue só dele.

---

## 2026-11-30 (3): o aviso é um cadeado pequeno no canto da carta

Diante das fotos das direções (a: carimbo "FICA"; b: cadeado grande no meio; c: a carta que tenta sair e volta), ele escreveu: "um cadeado
discreto e pequeno canto superior direito da carta. um hover do mouse explica o significado."

**Leitura:** a direção b, mas pequena e discreta, no canto superior direito da carta que fica (nos dois casos, `EMPTY_DEFENSE` e `NO_ATTACK`);
a dica abre ao passar o mouse e explica. **[I]** Como as outras figuras com dica da mesa (`MarkFigure`, `useMarkTip`), ela abre também no
foco do teclado e no toque (no celular não há mouse).

Às perguntas seguintes: quanto tempo fica, "Até o fim do turno seguinte (Recomendado)"; o texto da dica, "Mais curto" (só o motivo: "Defesa
vazia: a carta fica." e "Sem ataque: a carta fica.").

**Leitura:** o cadeado aparece quando a carta fica e some quando o turno seguinte acaba (se ficar de novo, volta). A dica é só o motivo.

---

## 2026-11-30 (2): as perguntas da spec da carta que fica

Às perguntas da spec `2026-11-30-carta-fica-design.md`: P4 (o J do Ataque Absoluto contra a Defesa vazia) "J sai como sempre (Recomendado)";
P1 (Reflect contra Reflect) "Sem aviso (Recomendado)"; P2 (`PROTOCOL_VERSION` 3) "Sim, subir (Recomendado)"; P3 (linha no histórico) "Sim,
linha no histórico (Recomendado)".

**Leitura:** contra a Defesa vazia só a numérica fica, e o J gasto do Absoluto sai (11.2 não muda); o choque de Reflects não ganha aviso;
`PROTOCOL_VERSION` 2 → 3; os dois casos têm linha no histórico. O desenho do aviso segue aberto (fotos de 2 a 3 direções).

---

## 2026-11-30 (1): a carta do Ataque fica contra a Defesa vazia; aviso visual nos dois casos

Ele escreveu: "NOVA REGRA: se fila de defesa estiver sem cartas, a carta da fileira de ataque do oponente não vai pro cemitério após o
ataque. elemento visual indicando acontecimento. a mesma coisa pra regra já existente do oposto." À pergunta de qual é a regra "do oposto":
"me refiro a regra que se o player não equipar nenhuma carta no ataque, a carta de defesa do oponente não vai para o cemitério ao término da
rodada." Com a Defesa vazia e um Reflect: "Fica (Recomendado)". O visual: "Fotos de 2-3 direções (Recomendado)". As salas abertas no deploy:
"Sim, encerrar (Recomendado)".

**Leitura:** (a) Regra nova (7.4, passo 5): se a Fileira de Defesa de quem defende está vazia quando o ataque se resolve, a carta da frente
do Ataque de quem atacou **fica**. Vale também no ataque refletido (quem refletiu com a Defesa vazia). (b) O caso "do oposto" já existe (6.4):
com o Ataque vazio o turno acaba sem ataque, e a carta da frente da Defesa do oponente fica; hoje nada na mesa o diz. (c) Os dois casos ganham
o mesmo aviso visual na carta que fica; a direção sai de fotos do jogo (2 a 3), e só a escolhida vira código. (d) `RULES_VERSION` 8 e
`STATE_SCHEMA` 8 (as salas abertas no deploy são encerradas). Spec: `docs/superpowers/specs/2026-11-30-carta-fica-design.md`.

---

## 2026-11-29 (1): desfazer a arte de "quebrar" e fazer o merge

Ele escreveu: "desfaça as artes criadas para "Quebrar" cartas especiais do oponente. e faça o merge de todas as alterações anteriores desta
sessão."

**Leitura:** (a) os alvos que quebram uma especial do oponente (a Armadilha) saem da arte (a carta partida ao meio de 2026-11-28 (10), e a primeira
versão, com o disco da zona, de (7)) e voltam a ser botões de texto de duas linhas, com o nome e o efeito, como antes de (7). Fica a arte dos alvos
do Roubo (a numérica só com o valor e o disco da fileira), que ele não reprovou. Substitui (10)(a) e (7)(c) para as especiais. (b) O merge desta
sessão (2026-11-28 (1) a (10) e esta) é pedido dele, com o "sim" dele: branch própria, PR, `check` e `e2e` verdes e squash. O deploy segue só dele.

---

## 2026-11-28 (10): a arte de quebrar uma especial, sem naipes; e a ação única preenche o vão

Sobre os botões de alvo de 2026-11-28 (7), ele mandou a foto de três alvos (o Selvagem, o J♥ e o Q♦, cada um com uma espada ou escudo no canto) e
escreveu: "artes usadas para "quebrar" cartas especiais do oponente não foram aprovadas. deve ser algo mais coerente com a ação. ignorar naipes."
E, numa foto do Equipar com um destino só: "quando tiver apenas uma ação, o botão deve ocupar o espaço todo entre os botões. manter o padrão."

**Leitura:** (a) o alvo que se quebra (a Armadilha) é a carta com a letra grande do papel dela (K, J ou Q) **partida ao meio** por uma rachadura,
as metades afastadas e tortas, sem o disco da zona nem o naipe; o Selvagem leva uma estrela vermelha no canto e a letra do papel que faz na
zona. **[I]** "Ignorar naipes" vale também para o alvo que se rouba (o A): a numérica sai só com o valor (sem naipe, sempre em tinta), com o disco
da fileira. (b) Com um destino só, ele é largo (`carimbo-botao-largo`) e preenche o vão entre o Desfazer e o Recomeçar, como o Confirmar; com dois,
cada um é um quadrado; com três (as duas fileiras cheias) o vão cresce (`min-width`).

---

## 2026-11-28 (8): sem o retângulo amarelo em volta do painel de baixo

Ele mandou a foto do Equipar com um retângulo amarelo em volta do painel e escreveu: "remover esse retângulo amarelo toda vez que abro o treino",
e depois: "esses retângulos amarelos vivem aparecendo em vários momentos. não quero que isso ocorra".

**Leitura:** o retângulo era o contorno de foco global (`:focus-visible`, ouro com borda de tinta) no painel de baixo, que a mesa foca por código
quando a rodada ou a vez chega (`moveFocus`). O painel (`[data-painel]`: a barra de ação, o Equipar, a ordem e a Ressurreição) fica sem contorno e
sem a sombra de foco; **[I]** o foco continua indo a ele (teclado e leitor de tela seguem dali), e os botões e as cartas de dentro mantêm o contorno
de sempre, para quem navega por Tab (WCAG 2.4.7).

---

## 2026-11-28 (7): menos texto na faixa do meio e na barra; os alvos só com arte

Primeiro pedido, numa foto da faixa do meio com três textos riscados de vermelho ("Ataque · sua vez", o "vazio" do cemitério e "Treino · Médio,
sem relógio"): "remover excesso de textos". Depois, numa foto da escolha do alvo da Armadilha (a ameaça do Bot, a instrução e os botões de alvo
com texto): "remova esses montes de textos. deixe os botões com artes representativas."

**Leitura:** (a) na faixa do meio, os três textos riscados ficam só para o leitor de tela (`sr-only`); o "Revendo a partida" do replay segue à
vista (não foi riscado). **[I]** (b) Na barra, ficam só para o leitor de tela o gatilho da reação ("Bot declarou ataque: 144 contra sua Defesa 13 →
dano 131"), a instrução ("Armadilha (A♣): escolha o alvo de Bot", "Esperando Bot jogar…", "Bot pode reagir…", o motivo de uma carta sem jogada) e o
"Você passou"; seguem à vista só o que avisa de algo que deu errado ou aconteceu sozinho (a jogada recusada, o passe automático) e o "Enviando…".
(c) Cada alvo é um botão quadrado do mesmo tamanho dos outros (`TileButton`), com a carta do oponente em miniatura (valor ou letra, e o naipe) e o
disco da zona dela no canto (a torre da Guarda, a espada ou o escudo com o "+" dos bônus, as fileiras): `TargetArt`. O nome e o efeito ("quebrando o
K: 25 de dano") ficam no nome acessível e na dica do mouse; no toque, o efeito só aparece ao apontar (a dica flutuante "Quebrando o K antes" segue).
**[I]** As opções de jogada da carta (a lista "Jogadas", como "Armadilha") continuam em texto: não estavam na foto, e cada uma pediria uma figura.

---

## 2026-11-28 (6): o botão principal preenche o vão dos dois destinos, e os selos ficam fixos

Ele mandou duas fotos (os destinos de ataque e defesa entre o Desfazer e o Recomeçar; o Confirmar sozinho no mesmo lugar) e escreveu: "o botão de
confirmar deve ser caber e preencher esse espaço entre o botão desfazer e recomeçar de quando tem ataque e defesa. esses botões devem ser fixos.
o mesmo para passar e atacar".

**Leitura:** o Confirmar tem a altura dos quadrados e a largura dos dois destinos juntos (com o espaço entre eles), e o Desfazer e o Recomeçar
não saem do lugar ao passar dos destinos ao Confirmar. **[I]** O mesmo vale para o Atacar, o Passar e o Encerrar turno (o que faz o papel do
Atacar quando o Ataque está vazio): todos "largos" (`--botao-largo`: 2 × 64 + 12 = 140 px no celular, 2 × 72 + 12 = 156 no PC). **[I]** "Fixos"
= os selos do Equipar; no ataque, o Atacar e o Passar não têm selos, então só a largura é a mesma. Com um destino só (o outro fica de fora pelas
regras), o vão se mantém (`.carimbo-vao`). Corrige 2026-11-28 (5) neste ponto: os botões de jogada são quadrados, **menos** estes quatro.

---

## 2026-11-28 (5): os botões de jogada só com ícone, todos do mesmo tamanho

Ele mandou uma foto do Ressuscitar empilhado com o Atacar e escreveu: "botões quando empilhados devem ser representados apenas por ícones e
TODOS com o mesmo tamanho. remover todos os textos. empilhados ou não."

**Leitura:** no grupo `data-botoes-principais` de cada painel (a barra de jogadas, o Equipar, a ordem, a Ressurreição e a reação), todo botão
vira um quadrado só com a figura, do mesmo tamanho, sem texto à vista, empilhado ou não. O nome segue para o leitor de tela (o mesmo nome de
antes, "Atacar 27 × 3 · dano 24") e na dica do mouse. **[I]** Fora do pedido: os alvos e as opções de jogada da carta (o texto delas é a
escolha) e os selos redondos Desfazer e Recomeçar (já eram só ícone). **[I]** A prévia do Atacar e o detalhe de cada especial (o dano, o que
sai da mão, as ressurreições) deixam de aparecer na tela: no toque não há dica do mouse. Substitui as partes de botão de 2026-11-26 (7) e (8) e
de 2026-11-27 (2) (o retângulo com título, a tira de papel e as palavras "Equipar ataque/defesa").

---

## 2026-11-28 (4): a espada do "Equipar ataque" de prata

Ele marcou na foto do botão: "mudar cor para prata".

**Leitura:** as lâminas do destino "Equipar ataque" passam de vermelho a prata (`--color-prata`, `#b7bfc9`, só no desenho, com o contorno de
tinta); o punho vermelho e a guarda de ouro ficam. Substitui "a espada vermelha" de 2026-11-27 (2).

---

## 2026-11-28 (3): o medalhão do líder longe do número

Ele mandou a foto do total com o medalhão de ouro e escreveu: "a arte está muito colada com o texto numeral".

**Leitura:** o medalhão sai 4 px para fora da figura; o espaço da figura até o total passa de 2 para 8 px no celular e de 6 para 12 px no PC.

---

## 2026-11-28 (2): a conta da fileira sai

Ele marcou com setas vermelhas as contas "4 × 1", "49 × 1" e "34 × 1" do placar e escreveu: "remove os textos indicados pelas setas vermelhas".

**Leitura:** a conta (base × multiplicador) deixa de aparecer na fileira; o total fica. A conta segue no nome do botão Atacar ("27 × 3 · dano
24"), que 2026-11-28 (5) tira da vista. Substitui o desenho da conta de 2026-11-02 e as contas do `Row`.

---

## 2026-11-28 (1): as artes das fileiras na mesma vertical

Ele marcou na foto do placar uma linha vertical amarela e escreveu: "alinhar artes".

**Leitura:** a coluna do total é alinhada à esquerda e a figura tem tamanho fixo, então a figura do Ataque e a da Defesa, as suas e as do
oponente, partem do mesmo x, qualquer que seja o número de dígitos do total. **[I]** O medalhão do líder fica de fora do alinhamento (a figura é
que alinha).

---

## 2026-11-27 (5): a moldura limitada pela coluna dos botões (aprovada pelo advisor, sob 2026-11-27 (4))

Medido: com a moldura de 7% (2026-11-27 (3)), a coluna dos botões ficava estreita demais; o Confirmar entre os selos quebrava a linha até a
1378 e a 1440 px, e os quatro botões do Equipar quebravam a 1024 e a 1100. O advisor, no lugar do autor, aprovou:

**Leitura:** a moldura segue proporcional, mas nunca mais larga do que a coluna dos botões aguenta: `min(7vw, max(0px, (100vw − 1280px) / 2))`
de cada lado. **[I]** Os números: ~49 px a 1378, ~80 a 1440, os 7% inteiros (~134 px) a 1920 e nenhuma moldura a 1280 ou menos; o vão entre os
selos e o Confirmar no PC caiu de 6 para 4 px (sobrava 1 px). Pode ser desfeito. Abaixo de 1280 px o Confirmar entre os selos quebra a linha
(limite conhecido, já mostrado a ele).

---

## 2026-11-27 (4): o advisor no lugar dele, e push e merge aprovados nesta sessão

Ele escreveu: "vou me ausentar, prossiga vou deixar o advisor no meu lugar para aprovaçoes. dou permissão total para aprovar todas as decisões
do advisor. aprovado todos os push, merge até finalizar esta sessão para eu fazer o deploy".

**Leitura:** até o fim desta sessão, as decisões que dependeriam dele passam pelo advisor, e push e merge estão aprovados (o PR #18, com a CI
verde). O deploy continua dele. A aprovação vale só para esta sessão; a próxima volta à regra de sempre (merge só com o "sim" dele).

---

## 2026-11-27 (3): a moldura nas laterais da mesa

Ele pediu, enquanto as três colunas eram feitas: "Coloque uma moldura de mesa proporcional nas laterias ta da mesa estou achando tudo muito
grande e distante."

**Leitura:** no PC a mesa ganha uma moldura de cada lado, proporcional à tela. **[I]** 7% da largura (`pc:px-[7vw]`, ~96 px a 1378) de madeira
escura por fora e um filete de madeira (6 px, com o contorno de tinta) na borda da mesa; o teto de 1600 px segue. O valor sai nas fotos para
ele ajustar.

---

## 2026-11-27 (2): a faixa de baixo em três colunas

Ele escreveu "Estou insatisfeito com o resultado. siga a orientação em anexo", com dois prints riscados: na vez de atacar, setas da mão e
do Atacar para o centro da faixa; no Equipar, a faixa dividida em 1 (cartas), 2 (o vão) e 3 (destinos), setas do Desfazer e do Recomeçar
para os destinos, e "RED" no destino de Ataque e "BLUE" no de Defesa. Diante das perguntas, respondeu:

- A disposição: "35% | 35% | 30% -> especiais | numéricas | botões de ação, sempre centralizados vertical e horizontalmente na sua coluna a
  medida que entra ou sai cartas, com exceção dos botões de ação desfazer, equipar ataque, equipar defesa, recomeçar. botão deve conter texto
  + imagem novamente, equipar ataque e equipar defesa."
- RED/BLUE: "Só marcar a cor do desenho".
- A exceção: "Ficam parados"; o texto dos destinos: "EQUIPAR ATAQUE e EQUIPAR DEFESA".

**Leitura (substitui os botões presos à direita de 2026-11-26 (7), ponto 1, e a vaga fixa de 300 px):**
- No PC a faixa de baixo é uma grade de três colunas, 35% | 35% | 30%: a mão de especiais, as numéricas do Equipar (e, fora dele, o que
  informa: a jogada da carta, os alvos, o porquê da ordem) e os botões. Cada conteúdo centrado na sua coluna, na vertical e na horizontal.
- O Desfazer, os destinos e o Recomeçar ficam colados (as setas vermelhas) e centrados como grupo na coluna 3; não andam quando as cartas
  entram ou saem.
- Os destinos de fileira voltam a ter texto e desenho: "Equipar ataque" e "Equipar defesa", com a espada marcada de vermelho e o escudo de
  azul (cor nova). **[I]** A troca e o descarte seguem só com a figura (ele nomeou só os dois).

---

## 2026-11-27 (1): a dica do tutorial no PC, a janela da Ressurreição e as duas leituras

Diante das fotos (`d-atacar-pc.png`, `e-gaveta-pc.png` e `e-tutorial-1378.png`, a dica no alto dos campos cortando a sua Defesa) e das
perguntas, ele respondeu:

- Onde a dica fica no PC: "Faixa fina sobre o placar".
- O Ressuscitar da janela da Ressurreição com a tinta das especiais: "Sim, tinta como as especiais".
- O teto de 1600 px e as especiais quebrando em linhas à esquerda do Atacar: "Ficam as duas".

**Leitura:**
- **A dica no PC (substitui "no alto dos campos em toda tela" de 2026-11-26 (8)):** uma faixa por cima do placar de vida (texto, Entendi e
  Pular numa linha), que não empurra nada e tapa as barras de vida enquanto aberta. No celular e no tablet fica no alto dos campos.
- **A janela da Ressurreição:** o Ressuscitar dela vira o retângulo de tinta das especiais; o "Guardar" segue o pequeno de papel.
- **As leituras** de 2026-11-26 (8) (o teto de 1600 px; as especiais quebrando à esquerda do Atacar) deixam de ser **[I]**.

---

## 2026-11-26 (8): as fotos dos itens 4 e 7

Diante das fotos (`docs/superpowers/specs/2026-11-26-ajustes-fotos/`: `c-aperto-ajuste1-1378.png`, a branch com as numéricas sobre o
Desfazer; `7-d1-campo`, `7-d2-faixa`, `7-d3-aba`, `7-d1-aberta`; `4-a-linha`, `4-b-linha`, `4-a-empilhadas`, `4-a-esquerda`, `4-a-celular`,
`4-b-celular`) e das perguntas, ele respondeu:

- Item 7: "D1: no campo do oponente".
- Item 4, identidade: "A: tinta com título ouro"; lugar: "Na linha, à esquerda do Atacar".
- A frase de empate "…: a iniciativa não mudou.": "Sim, assim".

**Leitura:**
- **Item 7 (D1; substitui a coluna do histórico no PC e a mão de 2026-11-25 (7)):** no PC o histórico vira a gaveta da direita, por cima da
  mesa, que o botão do campo do oponente abre (o mesmo do celular, ao lado do menu, que também sai da coluna). A mesa ocupa a largura toda; a
  mão de especiais tem o tamanho das cartas. A dica do tutorial vai para o alto dos campos, como no celular; sala e placar ficam na gaveta.
  **[I]** Um teto de 1600 px para a mesa em telas muito largas (as fotos eram a 1378).
- **Item 4 (A, na linha):** Devastar, Reflect, Anular o Reflect e Ressuscitar no retângulo do Atacar, em tinta, com o título em tipo de madeira
  ouro, o desenho de cada jogada à esquerda e o detalhe na tira de papel; no PC, na linha dos botões, à esquerda do Atacar; no celular, acima
  dele (`4-a-celular.png`). **[I]** Quando a linha não cabe (telas estreitas, muitas especiais), as especiais se empilham à esquerda do Atacar,
  que não sai da ponta direita.
- **6:** a frase de empate fica "Empate em dano na última rodada de Ataque (…): a iniciativa não mudou." (tira o **[I]** de 2026-11-26 (7)).

---

## 2026-11-26 (7): ajustes rápidos depois dos testes

Ele pediu, com cinco prints (o Equipar no PC com os botões no meio da faixa; o Confirmar quadrado; três numéricas sobrepostas com a
escolhida tapada; a escolha da ordem; a Ressurreição e o Atacar):

> 1. botões de ação devem ficar fixos e centralizados verticalmente no canto direito respeitando o padding do pai. (anexo). comportamento
>    não esperado: a medida que vou equipando as cartas numéricas o conjunto de botões de ação vão se deslocando para a esquerda. isso é
>    inadmissível ter passado pelo advisor, fica aqui minha indignação.
> 2. botão de confirmar e passar devem ser retângulos do mesmo tamanho e padrão do botão de atacar.
> 3. remover o texto "Toque numa carta da mão para ver as jogadas." acima do botão acatar.
> 4. o botão devastar defesa deve seguir o padrão de ter uma identidade mais forte e mais presença como ocorre com botão atacar. O mesmo
>    para todos as possíveis jogadas especiais, incluindo ressurreição no qual o botão está fora do padrão.
> 5. a exibição das cartas numéricas na mão está errada. a carta selecionada fica com uma parte escondida. e outra coisa, em desktop as
>    cartas devem ficar lado a lado pois há espaço, o padrão de cartas organizadas em mão é apenas pra quando não tiver espaço em tela o
>    suficiente.
> 6. remover texto "atacar primeiro ou segundo?". e remover "escolha quando quiser".
> 7. ocultar a barra de histórico mas deixando um botão de ação para exibir sempre que o player quiser. o botão deve ser intuitivo e
>    visível. com o espaço ganho em na mesa, otimizar disposição de todos os elementos.
>
> 1. Evite regressões; 2. Evite inferencias, me pergunte o que for necessário; 3. Evite Complexidades desnecessárias; 4. Advisor deve
> revisar specs, planos ou implementações;

Diante das perguntas, ele respondeu:

- Item 1 (fases e telas): "Todas as fases, só no PC".
- Item 2 (cores): "Confirmar ouro, Passar papel".
- Item 4 (identidade): "Fotos de 2 direções antes"; (lugar em relação ao Atacar): "Fotos de 3 direções para eu decidir".
- Item 7 (o botão do histórico e como abre): "Fotos de direções antes"; (o que a mesa faz com o espaço): "Fotos de direções antes".
- Item 5 (sem espaço, a escolhida): "Na frente, numéricas e especiais".
- Item 6 (a linha do porquê): "Fica a linha do porquê"; trocar o "Ela" por "A iniciativa": "Sim".
- A mão de especiais no PC deixar de reservar metade da faixa: "Decido nas fotos do item 7".

**Leitura:**
- **1 (substitui a disposição Y no PC de 2026-11-25 (4), que centrava cartas e botões num bloco só):** no PC, em todas as fases (Equipar,
  Atacar ou Encerrar turno, Passar, a ordem), o grupo de botões fica preso à direita da faixa de baixo, dentro do respiro dela, centrado na
  vertical, e não anda quando as cartas saem. O celular fica como está.
- **2 (substitui o carimbo quadrado do Confirmar e do Passar de 2026-11-25 (2) e (4)):** o retângulo do Atacar, do mesmo tamanho, com o
  ícone à esquerda e a palavra em tipo de madeira; o Confirmar em ouro, o Passar em papel. O vermelho segue só do Atacar.
- **3:** sai o "Toque numa carta da mão para ver as jogadas.".
- **4:** fotos de duas identidades e de três lugares antes do código.
- **5 (substitui "a escolhida sobe sem tapar a vizinha" de 2026-11-25 (2)):** sem espaço, a carta escolhida fica na frente das vizinhas,
  no Equipar e na mão de especiais. Com espaço, todas lado a lado, sem sobrepor.
- **6:** saem da vista a pergunta da iniciativa e o "Escolha quando quiser" (com e sem prazo); fica a linha do porquê, com "A iniciativa
  foi sorteada no início da partida." no lugar do "Ela foi…". **[I]** A pergunta descrevia por engano a segunda frase como "A iniciativa
  ficou com quem causou mais dano…", que não existe: as reais são "Você causou mais dano…" (sem "Ela", fica igual) e "Empate em dano…: ela não
  mudou.", que vira "…: a iniciativa não mudou." (leitura minha, a confirmar com ele). **[I]** A pergunta segue para o leitor de tela
  (`sr-only`), como os textos do Equipar.
- **7:** fotos do lugar do botão, de como o histórico abre e do uso do espaço antes do código. **[I]** No PC a dica do tutorial e o botão do
  menu moram hoje na coluna do histórico: as fotos dizem para onde vão.
- **Acoplamento (medido a 1378 px):** com a mão reservando 526 px, o painel do Equipar tem 498 px; o grupo fixo com o Confirmar do tamanho do
  Atacar ocupa ~420 px e sobram ~58 px para as numéricas. Os itens 1, 2 e o "lado a lado" do 5 dependem da disposição escolhida nas fotos
  do item 7.

---

## 2026-11-26 (6): o sim para o merge do PR #16

Diante da pergunta "Faço o merge do PR #16 quando a CI ficar verde?", ele respondeu "Sim, merge".

**Leitura:** com os quatro jobs verdes no último commit (`54a7c9e`), o PR #16 foi mesclado por squash (`20c999b`). O plano
`2026-11-26-equipar-abertura-niveis` terminou (PRs #14, #15 e #16).

---

## 2026-11-26 (5): o sim para o merge do PR #15

Diante da pergunta "Faço o merge do PR #15 quando a CI ficar verde?", ele respondeu "Sim, merge".

**Leitura:** com os quatro jobs verdes no último commit (`150c396`), o PR #15 foi mesclado por squash (`0e22f94`). O PR 3 (os níveis, Tarefa
7 do plano) sai da `main` atualizada na `feat/niveis-identidade`.

---

## 2026-11-26 (4): a chamada do som da abertura no pouso do Coringa

Diante da pergunta "A chamada do som fica na virada do maço ou vai para o pouso do Coringa?", ele respondeu "No pouso".

**Leitura:** a chamada (o baque e o acorde) cai quando o Coringa termina de virar (`revealAt`, junto do pulo), como caía no carimbo do título
antes; a subida da pista começa 300 ms antes. Substitui a chamada na virada (`flipAt`) da spec e de 2026-11-26 (3).

---

## 2026-11-26 (3): a abertura com o Coringa meio segundo parado

Diante do PR #15 (a abertura sem título; o Coringa pousa em 1,69 s e esmaecer em 1,9 s o deixava ~0,2 s parado) e da pergunta "Qual duração
fica na abertura: (a) 1,9/2,35 s ou (b) ~2,2/2,65 s?", ele respondeu "(b) 2,2 / 2,65 s". A outra pergunta da mesma mensagem (a chamada do
som na virada do maço ou no pouso do Coringa) ficou sem resposta.

**Leitura:** a abertura esmaece em 2,2 s e acaba em 2,65 s (substitui o 1,9/2,35 de 2026-11-26 (1)); o Coringa fica ~0,5 s parado. **[I]** O
som segue como a spec aprovada (a chamada na virada, `flipAt`) até ele responder.

---

## 2026-11-26 (2): a execução nativa e o sim para o merge do PR #14

Diante da pergunta "Qual execução: nativa ou por subagentes?", ele respondeu "Nativa". Diante de "Faço o merge do PR #14 quando a CI ficar
verde?", "Sim, merge"; o GitHub recusou o merge automático (o repositório não o permite), e ele mandou "CI verde, mescla" e "E2E verde,
mescla" quando os jobs terminaram.

**Leitura:** o plano segue na execução nativa (eu implemento, o advisor revisa cada PR). Com os quatro jobs verdes, o PR #14 foi mesclado por
squash (`35d9239`). O PR 2 (a abertura) sai da `main` atualizada na `feat/abertura-sem-titulo`.

---

## 2026-11-26 (1): a spec do Equipar, da abertura e dos níveis aprovada

Diante da spec `docs/superpowers/specs/2026-11-25-equipar-abertura-niveis-design.md` e da pergunta "A spec está aprovada?", com seis perguntas
curtas na mesma mensagem (1 os textos vizinhos "pronto" e "Equipar · os dois montam" ficam; 2 o som cai na virada do Coringa; 3 esmaecer em
1,9 s e fim em 2,35 s; 4 a dica do tutorial com "a espada (Ataque) ou o escudo (Defesa)"; 5 o motivo da recusa abre ao tocar no disco; 6 o
treino retomar a partida depois de recarregar), ele respondeu "Aprovo".

**Leitura:** a spec está aprovada como escrita. **[I]** As propostas marcadas nela valem como escritas (1 a 5: os textos vizinhos ficam, o som
na virada, 1,9 s e 2,35 s, a dica do tutorial, a dica do disco no toque); ele pode ajustá-las no PR. A 6 (retomar o treino) não está na spec
e segue aberta. Próximo: o plano, que o advisor revisa.

---

## 2026-11-25 (7): a mão no PC como hoje

Diante das fotos `docs/superpowers/specs/2026-11-25-equipar-y/mao-hoje-*.png` e `mao-junta-*.png` (no PC, no Equipar: a mão reservando metade
da faixa, como hoje, ou só do tamanho das cartas, com mão, numéricas e botões num bloco centrado), e da pergunta "Qual fica: a mão como hoje
ou aproximada?", ele respondeu "Como hoje".

**Leitura:** a mão no PC segue reservando `clamp(360px, 50%, 600px)`; o painel do Equipar centra o conteúdo dele no espaço que sobra. O vão
entre a mão e o painel fica. Segue aberta a retomada do treino depois de recarregar.

---

## 2026-11-25 (6): as artes no lugar dos textos aprovadas

Diante da pergunta "As artes no lugar dos textos estão aprovadas?" (o mostruário `docs/superpowers/specs/2026-11-25-equipar-y/mostruario.png`:
a mão vazia, sem numéricas, a espera, enviando, a jogada recusada, a quadra, a troca com a carta que sai), ele respondeu "Aprovadas".

**Leitura:** as artes entram como estão no mostruário. **[I]** O motivo da jogada recusada abre ao tocar no disco (como as marcas do Coringa,
`MarkFigure`), porque a dica do mouse não existe no iPhone. Seguem abertas: o vão entre a mão e o painel no PC e a retomada do treino depois
de recarregar.

---

## 2026-11-25 (5): o Passar com as setas de pular

Diante do mostruário (`docs/superpowers/specs/2026-11-25-equipar-y/mostruario.png`, as três opções: 1 a mão espalmada, 2 as setas de pular,
3 a carta que desliza) e da pergunta "Qual ícone fica no Passar?", ele respondeu "2 · setas de pular".

**Leitura:** o Passar é o carimbo de papel com as duas setas de tinta e a barra de ouro (`PassSkipIcon`) e a palavra PASSAR embaixo. Saem a
seta em arco (2026-11-25 (2)) e as opções 1 e 3. Seguem abertas: o aval das artes no lugar dos textos, o vão entre a mão e o painel no PC e o
treino que retoma a partida depois de recarregar.

---

## 2026-11-25 (4): o Equipar na Y, artes no lugar dos textos; a queda foi no iPhone com deck de arte

Diante das fotos do Equipar sem texto (`docs/superpowers/specs/2026-11-25-equipar-sem-texto/`, X e Y, com a medida de que na Y os botões
andam a cada carta posta) e das perguntas (1 destinos só com a figura; 2 os textos que sobram: a "Sua mão está vazia", b a linha da quadra,
c "Enviando…" e os avisos de recusa, d a espera depois de Confirmar e "Você não recebeu numéricas", e o "9♠" da troca; 3 o ícone do Passar;
4 a queda), ele respondeu:

> 1. ok;
> 2. sim, todos substituídos por artes coerentes e correspondentes ao sentido que transmitem;
> 3. não e também não gostei;
> 4. foi em iphone, deck de arte, a tela não piscou nem nada, durante o jogo normal a tela voltou para /treino;
>
> Y: tudo numa linha no PC. No celular fica igual à X. tudo devidamente alinha sem gaps. pode manter textos confirmar e passar nos botões
> junto com ícones.

**Leitura:**
- **Disposição Y:** no PC, cartas e botões numa linha só, centrada, sem vão; no celular, sempre duas linhas (cartas em cima, botões embaixo),
  sem pular para uma linha na última carta. Ele escolheu sabendo que no PC os botões deslizam a cada carta posta.
- **Destinos só com a figura** (espada, escudo; troca e descarte com a figura deles).
- **Confirmar e Passar com ícone e palavra** (substitui o "só ícone" de 2026-11-25 (3) para esses dois).
- **Os textos a–e viram arte** que diga a mesma coisa. **[I]** O sentido continua para o leitor de tela (`aria-label`, região viva `sr-only`)
  e, onde o texto explica um motivo (aviso de recusa), na dica do mouse. Artes em fotos antes do código.
- **O ícone do Passar (a seta em arco) sai:** opções novas em foto.
- **(3):** iPhone (Safari ou outro navegador no iOS, que usa o mesmo motor), deck de arte, sem piscar, no meio do jogo: a página recarregou
  sozinha. **[I]** O mais provável é o iOS matar o processo da aba por memória (as imagens decodificadas do deck de arte não aparecem no heap do
  JavaScript); diagnóstico antes de consertar.

---

## 2026-11-25 (3): as direções do Equipar reprovadas; os níveis na A

Diante das fotos (`docs/superpowers/specs/2026-11-25-equipar-direcoes/` e `2026-11-25-niveis-direcoes/`), ele respondeu:

> Direções para o Equipar foram todas reprovadas.
> Direção A aprovada para os níveis.
>
> Em relação ao equipar:
> Remover textos! sou contra esse monte de textos! Os textos: "Faltam 3 cartas, desfazer, recomeçar, Tudo no lugar: confira a montagem e
> confirme, 4 -> fileira de ataque... , passar, confirmar, " tudo isso deve ser removido, no caso dos botões manter apenas ícone intuitivo.
>
> Os botões devem ser perfeitamente dispostos e devidamente centralizados. a UI deve ser intuitiva e organizada.

**Leitura:**
- **Níveis:** a direção A (papel, faixa de cor à esquerda, o rosto do Coringa no medalhão: feliz no Fácil, sério no Médio, bravo no Difícil).
- **Equipar (substitui a leitura da (1) e da (2) de 2026-11-25 (2) no que diz de texto e de disposição):** saem da vista o "Faltam N cartas",
  as legendas Desfazer e Recomeçar, o "Tudo no lugar…", a lista da montagem ("4♣ → Fileira de Ataque") e as palavras dos botões Confirmar e
  Passar; os botões ficam só com o ícone. **[I]** "No caso dos botões, apenas ícone" vale também para os destinos (ATAQUE, DEFESA): as fotos
  novas os mostram só com a figura, para ele confirmar. **[I]** Os textos saem da vista, não do leitor de tela: o nome de cada botão fica no
  `aria-label` (e na dica do mouse), e o "Faltam N cartas" numa região viva `sr-only`.
- Os botões ficam alinhados e centrados no painel; novas direções em fotos antes do código.

---

## 2026-11-25 (2): as respostas sobre as seis tarefas

Diante das perguntas por tarefa (1a carimbo quadrado ou selo redondo; 1b onde fica o Confirmar com a lista da montagem; 1c se o Atacar e o
Encerrar turno mudam; 2 o alcance e o sentido de "centralizar"; 3 em que tela caiu, aparelho, troca de app, se a partida está em `/partidas`;
4 compactar sempre ou só sem espaço, e ordenar; 5 as faíscas, o som e a duração; 6 liberdade), ele respondeu:

> 1. a) quadrado. b) siga recomendação do advisor. c) siga recomendação do advisor.
> 2. a) só no equipar. os textos desfazer e recomeçar dos botões podem ser removidos. b) centralizar referente ao painel inteiro, não deve
>    ter gap vazio muito grande.
> 3. a) caiu durante o jogo com bot no difícil. b) celular. c) não, estava apenas jogando. d) não porque não foi finalizada.
> 4. a) só quando não cabe. b) não, as cartas numéricas não devem ser ordenadas nem as especiais.
> 5. a) sim. b)mantém. c) ok;
> 6. siga as recomendações do advisor.

**Leitura:**
- **1 (substitui o tamanho do Confirmar e do Passar do bloco D do playtest, ponto 5):** o Confirmar e o Passar viram o carimbo quadrado de
  tamanho fixo do destino do Equipar (figura em cima, palavra embaixo). **[I]** (a recomendação a que ele remete) O Confirmar em ouro, com um
  visto, ao lado da lista da montagem, no lugar onde ficavam os destinos; o Passar em papel. O Atacar e o Encerrar turno ficam como estão.
- **2:** só o painel do Equipar. O Desfazer e o Recomeçar perdem a legenda (só o selo; o nome fica no `aria-label`). O conteúdo do painel
  (cartas, destinos, selos) fica centrado no painel inteiro, na horizontal e na vertical, sem vão grande entre os grupos. **[I]** O "gap"
  é o vão de hoje entre as cartas (à esquerda) e os destinos colados na borda direita, no PC.
- **3:** caiu no meio da partida contra o Difícil, no celular, sem trocar de app; a partida não terminou (não está em `/partidas`). **[I]**
  A página recarregou sozinha (o treino só mostra a escolha do nível ao abrir `/treino` do zero; nenhuma saída da mesa leva até ela): a
  suspeita é memória (a aba derrubada pelo navegador do celular). Diagnóstico antes de código.
- **4:** a sobreposição só quando as cartas não cabem; nenhuma ordenação (nem numéricas nem especiais). **[I]** O conserto é a disposição:
  o canto com o valor de cada carta sempre à vista, a escolhida sobe sem tapar a vizinha (hoje, com 4 numéricas, uma some atrás dela).
- **5 (substitui parte de 2026-11-16 (5)):** saem o título "Jogo do Coringa", o anel dourado (a onda), a aura radial e as faíscas; o som
  `abertura-titulo` fica; a abertura encurta (proposta: ~2,3 s). A versão curta (movimento reduzido) vira só o Coringa parado.
- **6:** os botões Fácil, Médio e Difícil ganham cor, arte e identidade de cada nível, nos dois temas do menu (rosa e verde), com contraste
  ≥ 4,5 : 1, arte original e o nome acessível de hoje (nível e linha). Direções em fotos antes do código.

---

## 2026-11-25 (1): seis tarefas da interface

Ele pediu, com três prints (o Desfazer/Recomeçar com Ataque/Defesa no PC, uma mão de cartas reais 10-J-Q-K sobrepostas, e o Confirmar
de largura cheia no PC):

> [ ] Botão confirmar enorme, deve seguir o mesmo padrão dos outros com ícone - arte, estilo próprio e tamanho. o mesmo para o botão
> 'passar' - print em anexo.
> [ ] Botões de ação devem estar centralizados vertical e horizontalmente - print em anexo.
> [ ] Ontem eu estava jogando online (treino com bot) e a partida estava demorando, acho que já estava 8~11 min, e repentinamente o jogo foi
> "encerrado" e fui redirecionado para /treino;
> [ ] Visando otimizar espaço da mão em dispositivos com tela menor, a disposição das cartas deve ser otimizada e mais organizada, tanto
> cartas numéricas quanto especiais - print em anexo.
> [ ] Remover o texto "Jogo do Coringa", efeito de circulo dourado e background radial dourado de fundo na intro do jogo;
> [ ] Na tela /treino os botões Fácil, Médio e Difícil devem ser visualmente correspondentes, com cor, arte e identidade coerente com a
> dificuldade. Lhe dou liberdade criativa.

> 1. Evite regressões; 2. Evite inferencias, me pergunte o que for necessário; 3. Complexidades desnecessárias; 4. Advisor deve revisar
> specs, planos ou implementações;

**Leitura:** as respostas às perguntas estão em 2026-11-25 (2). O advisor revisa spec, plano e implementação de cada tarefa.

---

## 2026-11-24 (14): o sim para o merge do PR #12

Diante da pergunta "Faço o merge do PR #12 quando a CI ficar verde?", ele respondeu "Sim, merge".

**Leitura:** com os dois jobs verdes, o PR #12 foi mesclado por squash (`67db244`). As cinco tarefas de 2026-11-24 estão na `main`.

---

## 2026-11-24 (13): a spec do fim de partida aprovada; o sim para o merge do PR #11

Diante da spec `docs/superpowers/specs/2026-11-24-fim-de-partida-faixa-design.md` e das perguntas, ele respondeu: o merge do PR #11 "Sim,
merge"; o medalhão com a raça Egípcia "Sempre o Bufão (Recomendado)"; o empate e a partida sem resultado "Neutro em ouro (Recomendado)";
o resto da spec "Aprovo".

**Leitura:** a spec está aprovada com a P1 (sempre o Bufão, para qualquer raça), a P2 (fundo de papel, o Coringa sério, a palavra em ouro:
EMPATE ou SEM RESULTADO) e a P3 como escrita (o seu Coringa triste quando o oponente vence, também no online). O PR #11 é mesclado quando
a CI ficar verde.

---

## 2026-11-24 (12): o sim para o merge do PR #10

Diante da pergunta "Faço o merge do PR #10 quando a CI ficar verde?", ele respondeu "Sim, merge".

**Leitura:** com os dois jobs verdes (o `e2e` em ~12 min), o PR #10 foi mesclado por squash (`51e9f4b`). O repositório não permite o
merge automático do GitHub: o merge foi feito à mão depois da CI.

---

## 2026-11-24 (11): a Faixa de feira ajustada aprovada e a Fortaleza no muro de pedra

Diante das fotos da B ajustada (`docs/superpowers/specs/2026-11-24-fim-direcoes/b2-*.png`, com o fundo claro no medalhão) e das duas
Fortalezas (`docs/superpowers/specs/2026-11-24-fortaleza/`), ele respondeu "Aprovo" e "1 · Muro de pedra".

**Leitura:** o fim de partida é a B ajustada como na foto (o fundo claro é o do medalhão; a faixa segue escura), no treino e no online. A
Fortaleza é o muro de papel com ameias e juntas de tinta, atrás e abaixo dos Q, parado, um nível próprio na zona dos Q.

---

## 2026-11-24 (10): o Cordel Escuro sai, a Faixa de feira com ajustes e a Fortaleza

Diante das fotos (`docs/superpowers/specs/2026-11-24-cordel-direcoes/` e `2026-11-24-fim-direcoes/`) e das perguntas da fase 2, ele
respondeu:

> [Cordel] Todas reprovadas. Cordel deve ser apenas tema padrão claro como antes.

> [Fim de partida] B - Faixa de feita aprovada, mas com ajustes: Na vitória o círculo onde fica a arte do coringa deve haver apenas o
> coringa feliz e maior proporcional ao circulo sem sobrar muito espaço porém sem exagero. o texto VITÓRIA escrito em verde, as bordas
> do circulo do avatar permanecem douradas e o background verde bem claro. na derrota o rosto do coringa triste com texto DERROTA
> vermelho, background vermelho bem claro, bordas iguais ao verde.

> [Fase 2] Nível próprio da zona Q

> [Nome] Fortaleza

**Leitura:**
- **O Cordel Escuro sai do jogo** (substitui 2026-11-23 (2)): o Cordel volta a ser só o claro. **[I]** "Como antes" de 2026-11-23 (2): no
  treino, contra o Cordel, o bot também veste o Cordel; o id `cordel-escuro` que chegar (preferência guardada, sala online, replay
  gravado) vira o Cordel, sem erro.
- **O fim de partida é a B · Faixa de feira**, com: no medalhão, só o Coringa (feliz na vitória, triste na derrota), maior, ocupando o
  círculo com folga pequena; a borda do medalhão dourada nos dois; a palavra VITÓRIA em verde e DERROTA em vermelho. **[I]** O "background
  verde/vermelho bem claro" é o fundo do medalhão (a frase fala do círculo); as fotos da versão ajustada confirmam antes do código.
- **A fase 2 é a Fortaleza**: um nível próprio na zona dos Q (4 Q sem escudo), entre a muralha (3 Q) e o escudo de ouro; a ajuda, o
  histórico e a dica usam o nome. Fotos de duas variações antes do código.

---

## 2026-11-24 (9): o sim para o merge do PR #9

Diante da pergunta "Faço o merge por squash na main?", com a CI do PR #9 verde, ele respondeu "Sim, merge".

**Leitura:** o PR #9 foi mesclado por squash (`7b7f38e`).

---

## 2026-11-24 (8): a spec das regras aprovada; salas encerradas e abas recarregadas no deploy

Diante do resumo da spec `docs/superpowers/specs/2026-11-24-defesa-absoluta-reflect-design.md` (as duas fases, o Roubo × 5 na fase 2, o
Reflect com o dano menor e os Q que ficam), ele respondeu "Aprovo". À P2 (encerrar as salas abertas no deploy com `STATE_SCHEMA` 7 e
fazer a aba velha recarregar com `PROTOCOL_VERSION` 2), "Sim, os dois (Recomendado)". À P3 (com 4 Q, quem reflete fica com a carta da
frente da Defesa), "Fica (Recomendado)".

**Leitura:** a spec está aprovada como escrita; `STATE_SCHEMA` 7 e `PROTOCOL_VERSION` 2 entram; o **[I]** do §1.2 da spec vira regra.
A P1 (como a fase 2 aparece na mesa, e o nome dela) segue aberta, com fotos.

---

## 2026-11-24 (7): as partidas salvas, 10 no máximo e 30 dias

Ele pediu "Armazenamento de jogos salvos deve ter um limite, apenas 10 e depois de 30 dias é apagada. não sei como fica o custo de
armazenamento no cloudflare." Explicado que as partidas salvas moram no navegador de cada jogador (`localStorage`, `coringa:partidas`,
hoje até 20, sem prazo), sem custo na Cloudflare (o Durable Object da sala é apagado 30 min depois que todos saem, ou 24 h depois de
criado), à pergunta "no máximo 10 (ao entrar a 11ª, a mais velha some sozinha, sem aviso) e cada uma some 30 dias depois do fim da
partida, inclusive as já guardadas hoje?", ele respondeu:

> Sim, assim

**Leitura:** `MAX_PAST_GAMES` 10; a entrada com mais de 30 dias (pela `date`, o fim da partida) sai na leitura e na gravação; vale para
as que já estão guardadas.

---

## 2026-11-24 (6): o fim de partida redesenhado, com arte de vitória e de derrota

Ele pediu "Redesenhar por completo o modal de fim de partida e arte para 'bot ganhou' e arte para 'você ganhou' no modo treinamento". Às
perguntas de onde vale e do estilo da arte, escolheu:

> Treino e online (Recomendado)

> Xilogravura em SVG (Recomendado)

**Leitura:** um modal só, no treino e no online (no online, a arte de derrota diz o nome do oponente). A arte é desenho original em
SVG, no traço de cordel; antes do código, três direções em foto do jogo, e só a escolhida vira código.

---

## 2026-11-24 (5): três direções novas para o Cordel Escuro

Ele pediu "Refatorar cartas cardel tema dark ou diferente do claro padrão, não estou gostando; (crie 3 direções novas )". À pergunta do
que incomoda, respondeu:

> não gostei que tem degradê, a tonalidade do escura da carta contrastando com o vermelho não ficou legal também.

**Leitura:** três direções novas em foto do jogo, em cor chapada (sem degradê), com outra combinação de fundo e vermelho. "Ou diferente
do claro padrão" abre direção que não seja escura. Só a escolhida vira código.

---

## 2026-11-24 (4): o Reflect novo

À pergunta se o Reflect contra quem tem 4 Q (já sem escudo) volta ao normal, ele respondeu:

> Estou achando o reflect muito roubado e injusto. Ele quebrar todos os K e Q deixa o jogo desequilibrado. Nova regra:
> * Reflect retorna o dano bruto, sem subtrair pela minha defesa.
> * Os buffs Q são DESATIVADOS durante o ataque e valor do ataque que volta é subtraído pela sua defesa sem os buffs. Os K quebram e o
> oponente leva o dano.

E, diante do exemplo (ATK 28; a Defesa dele 5, 4, 3 = 12, com 2 Q e 2 K; hoje ele leva 28 − ⌊12 ÷ 2⌋ = 22 e perde os 2 K e os 2 Q; a
leitura nova: ele leva 28 − 12 = 16, os Q não multiplicam e não quebram), à pergunta "E os K dele?":

> Todos quebram + dano

**Leitura (substitui o 10.1, item 3, das regras):**
- Quem atacou leva de volta **ATK − DEF base dele** (a soma da Fileira de Defesa mais a quadra, sem os Q), no mínimo 0. Sem o ÷ 2.
- Os Q dele **ficam**. **Todos** os K dele quebram, e ele leva o dano mesmo assim.
- **[I]** Contra quem está no escudo dos 4 Q (fase 1, 2026-11-24 (3)), o Reflect segue anulado (ele está imune a dano). Reflect contra
  Reflect, a Devastação refletida e a iniciativa não mudam.

---

## 2026-11-24 (3): a Defesa Absoluta em duas fases

Ele pediu "Mudança de regra: Defesa absoluta deve durar enquanto os 4 Q ficarem equipados - player não perde o Q quando turno acaba; 4 J
(ataque absoluto) deve manter como está." Diante do achado (sob a Defesa Absoluta nada tira um Q, e sem a saída no fim do turno ela
ficaria eterna; dois jogadores com 4 Q e sem 4 J nunca terminariam), respondeu:

> 4xQ -> Defesa absoluta: Player fica imune a qualquer dano ou jogada à cartas especiais por um turno (manter todos os efeitos atuais por
> um turno), a partir dos próximos turnos a quarta carta Q se mantem na defesa aplicando o efeito da defesa x5, mas o Q se torna
> vulnerável as cartas especiais do oponente, a invulnerabilidade acaba. As cartas de defesa não vão para o cemitério enquanto durar os
> 4 Q equipados.

E às perguntas seguintes: o escudo acaba "Como hoje (Recomendado)" (no fim do primeiro turno do oponente que termina com ataque); na
fase 2, "Só o ataque não tira" (a Devastação e o Roubo funcionam; só a carta da frente depois de um ataque fica); e, se ele volta a ter
4 Q depois de perder um, "Sim, escudo de novo".

**Leitura (substitui o 11.1 das regras):**
- **Fase 1, o escudo:** o 4º Q liga a Defesa Absoluta de hoje, com todos os efeitos (dano 0, só o Ataque Absoluto fura; imune a
  Armadilha, Sacrifício, Roubo e Devastação; o Reflect contra ele é anulado). Acaba no fim do primeiro turno do oponente que termina com
  ataque, **sem tirar o Q**.
- **Fase 2, enquanto houver 4 Q:** DEF × 5, sem imunidade nenhuma (os Q podem sair por Armadilha e Sacrifício; o Reflect novo não tira
  Q, 2026-11-24 (4)); depois de um ataque, a carta da frente da Defesa **não sai**. A Devastação, o Roubo e a troca do
  Equipar tiram cartas da Defesa normalmente.
- Todo 4º Q que entra liga o escudo de novo.
- O Ataque Absoluto (4 J) não muda.
- **[I]** Quando quem tem 4 Q reflete um ataque, a carta da frente da Defesa dele também fica (é carta saindo depois de ataque).

---

## 2026-11-24 (2): cinco tarefas depois dos testes

Ele escreveu:

> Segue tasks a implementar após testes feitos por mim:
> [ ] Aumentar o limite do E2E na CI de 15 para 20 min;
> [ ] Mudança de regra: Defesa absoluta deve durar enquanto os 4 Q ficarem equipados - player não perde o Q quando turno acaba; 4 J
> (ataque absoluto) deve manter como está.
> [ ] Refatorar cartas cardel tema dark ou diferente do claro padrão, não estou gostando; (crie 3 direções novas )
> [ ] Redesenhar por completo o modal de fim de partida e arte para "bot ganhou" e arte para "você ganhou" no modo treinamento;
> [ ] Armazenamento de jogos salvos deve ter um limite, apenas 10 e depois de 30 dias é apagada. não sei como fica o custo de
> armazenamento no cloudflare.
>
> 1. Evite regressões; 2. Evite inferencias, me pergunte o que for necessário; 3. Complexidades desnecessárias; 4. Advisor deve revisar
> specs, planos ou implementações;

**Leitura:** o limite sobe só no job `e2e`. O advisor revisa as specs, os planos e as implementações. **[I]** A divisão do trabalho é
de quem registrou, não dele: quatro PRs, um por vez: (A) a CI e as partidas salvas; (B) as regras, com spec revisada pelo advisor e
aprovada por ele antes do código; (C) o Cordel Escuro e (D) o fim de partida, cada um com três direções em foto antes do código.

---

## 2026-11-24 (1): o sim para o merge do PR #8

Diante da pergunta "Fazer o merge do PR #8 depois que a CI passar?", depois dos ajustes de 2026-11-23 (11), ele respondeu:

> Sim, merge

**Leitura:** o PR #8 foi mesclado por squash (`eddfeb3`). O deploy segue dele.

---

## 2026-11-23 (11): o som só no enchimento da vida e a figura da cura do tamanho do ícone de ataque

Depois de jogar o PR #8 no computador, com uma foto do campo (o disco de ouro das espadas, de quem lidera o ataque, ao lado do medalhão
verde da cura, bem maior), ele pediu:

> 1. o som que deve persistir é apenas o da cura em si, quando enche a vida, o som da animação da cura saindo da mesa e indo pra barra de
> vida deve ser removida.
> 2. visando manter um certo padrão visual o ícone de cura passiva ta muito grande, deixe ele to tamanho do ícone de ataque, com o mesmo
> visual só que mantendo o coração, cores e animações.

**Leitura:**
- A pista `cura` perde o brilho do começo e o glissando com o sopro da gota; fica o arpejo e os brilhos agudos da chegada (quando a vida
  enche), no mesmo instante de antes (`HEAL_MOTION.arriveAt` depois do começo da batida).
- O medalhão da cura passa ao tamanho do disco de ouro do ataque (22 px no celular, 32 px no PC) e ao mesmo acabamento (o degradê radial, a
  borda de tinta e o anel), no verde da cura, com o coração e os gestos de antes.
- **[I]** As outras marcas da lista (as Ressurreições, os Absolutos) e o Reflect usam o mesmo medalhão: elas acompanham o tamanho novo,
  para a lista não ficar com dois tamanhos; o acabamento novo é só o da cura.
- **[I]** No celular o medalhão fica com 24 px, e não 22: é o mínimo de alvo de toque (WCAG 2.5.8).

---

## 2026-11-23 (10): a spec da cura aprovada, com som de cura

Diante da spec `docs/superpowers/specs/2026-11-23-cura-placas-historico-design.md` (oito escolhas minhas numeradas, a 4 sendo "sem som
novo para a cura"; as perguntas da opção do histórico, com a recomendação da 1 · Faixa, e da vida já cheia, com a recomendação de tocar),
ele respondeu:

> Ajustes: 4. DEVE haver som de cura;
> de resto siga com a recomendação. aprovado o restante

**Leitura:**
- A spec está aprovada, com um ajuste: **a cura tem som** (substitui a escolha 4).
- As escolhas 1 a 3 e 5 a 8 ficam como escritas.
- O histórico usa a **opção 1 · Faixa**, com a faixa mais clara que na foto para a palavra passar de 4,5:1.
- **Com a vida já cheia**, a cura toca inteira (o carimbo com o bruto, a barra parada), e a folga do relógio vale para todo `Healed`.
- **[I]** O desenho do som é meu, dentro do sintetizador de hoje, e entra na spec; ele ouve na implementação.

---

## 2026-11-23 (9): a direção A da cura, o bruto no carimbo e o histórico em verde e vermelho

Diante do protótipo (`docs/superpowers/specs/2026-11-23-cura-direcoes/`), às seis perguntas (1: qual direção; 2: a vida quase cheia, 490
+ 28 brutos que só curam 10; 3: a cura do oponente com a mesma animação; 4: o tempo a mais, ~1,4 s por cura na A; 5: o Reflect também só
figura; 6: posso corrigir o histórico em branco), ele respondeu:

> 1. A;
> 2. Exibir o valor bruto da cura (28, como no exemplo) mas curar apenas o valor líquido (10, como no exemplo);
> 3. sim;
> 4. sim;
> 5. sim;
> 6. sim, mas deixe evitentes partidas vitoriosas (tom verde tipo cs 2) e derrotas (tom vermelho).

**Leitura:**
- **A · Seiva:** a carta que cai solta a gota que sobe até a ponta da barra, com rastro; na chegada, as faíscas, o brilho no verde, o
  número que conta e o carimbo "+N" logo abaixo da barra, com a conta embaixo; os K acendem junto.
- **O carimbo mostra o bruto** (a conta da regra, "+28 · 7♥ × 4"); a barra e o número sobem só o que entrou (o líquido, +10). O motor não
  muda: o bruto sai de `defenseHealOf` (e da conta do Roubo), o líquido é o `Healed.amount`.
- **A cura do oponente** tem a mesma animação, espelhada no lado dele. **O tempo:** a cura sai do teto de decisão e ganha folga no relógio.
- **O Reflect** também vira só figura, como as placas.
- **O histórico:** consertar o texto em branco (e as outras telas do menu com o mesmo defeito) e marcar o resultado: vitória em verde,
  derrota em vermelho, no tom do histórico de partidas do CS2.
- **[I]** O empate e a partida sem resultado ficam neutras (o papel de hoje); ele não falou delas.

---

## 2026-11-23 (8): as respostas sobre a cura, as placas e os visitantes

Às quatro perguntas (1: o que faltou na cura, a carta virando vida ou o "+N" maior; 2: as placas só com a figura (a) ou a figura maior com
texto menor (b), e se o Reflect entra; 3: o "+N" junto da barra de vida ou sobre o campo; 4: quem vê os visitantes e o que conta), ele
respondeu:

> 1. os dois, com mais detalhes visuais mantendo a qualidade e nível alta do game.
> 2. a;
> 3. junto da barra de vida.
> 4. ignore, é possível ver pelo painel da claudflare.

**Leitura:**
- **Cura:** a carta que sai da Defesa vira vida e vai até a barra, **e** o "+N" verde fica maior e mais visível, junto da barra de vida
  (no placar), com mais detalhe visual. Vão a ele direções num protótipo, e só a escolhida vira código.
- **Placas:** só a figura; a explicação (o nome e o que faz) aparece ao tocar ou passar o mouse, e o leitor de tela segue com o texto.
- **Visitantes:** fora do bloco; ele vê pelo painel da Cloudflare. A CSP fica como está.
- **[I]** Ele não respondeu se o Reflect (hoje uma marca na zona, não uma placa) entra nas figuras: a pergunta volta com o protótipo. A
  cura do Roubo (o A) também é cura: a animação que liga a causa à vida vale para ela, com a carta roubada como origem (a confirmar).

---

## 2026-11-23 (7): cinco tarefas novas (histórico, cura passiva, figuras das placas, visitantes)

Ele escreveu:

> Tasks a implementar mantendo o altíssimo nível do projeto que já está em produção.
> [ ] cards de históricos de partidas estão em branco;
> [ ] Cura passiva ocorre e eu não sei o por que fui curado. talvez um efeito de cartas que vão para o cemitério virando hp e indo pro
> coringa quando duplo K está ativado. Pense na melhor animação se houver;
> [ ] O mesmo para quando tiver ressurreição disponível, cura passiva e outros.. deve haver uma figura representando cada coisa ao invés de
> um texto simples. A idéia é sempre ter a melhor UX e UI;
> [ ] Quando cura passiva está ativada, deve haver uma animação de +[valor] verde curando os pontos de vida de uma forma que fique mais
> visível;
> [ ] quero visualizar quantidade de visitantes do jogo. quantas pessoas acessaram o jogo online;
>
> 1. Evite regressões;
> 2. Evite inferencias, me pergunte o que for necessário;
> 3. Complexidades desnecessárias;
> 4. Advisor deve revisar specs, planos ou implementações;

**Leitura:**
- Branch `feat/cura-historico-visitantes`, saída da `main` em `14adfff`. O advisor revisa a spec, o plano e a implementação.
- **O histórico em branco** (achado, sem pergunta): no tema verde do menu, a linha de `/partidas` é `bg-papel` sem cor de texto e herda o
  `--menu-texto` (papel): texto de papel sobre papel. No rosa (o padrão, o dos E2E) aparece. O Lobby tem o mesmo padrão em duas linhas.
- **A cura, as placas e o "+N"** (itens 2 a 4) são um desenho só; já existem o "+N" verde no placar, o trecho verde da barra, a placa
  "Cura passiva", a linha do histórico e a faixa da primeira cura. Nada decidido: as perguntas foram a ele.
- **Visitantes:** nada decidido; as perguntas (quem vê, o que conta) foram a ele.

---

## 2026-11-23 (6): o merge do PR #7

À pergunta "Faço o merge do PR #7 quando as duas CI ficarem verdes?", ele respondeu:

> Sim, merge

**Leitura:**
- O merge do PR #7 na `main` por fast-forward, com o `check` e o `e2e` verdes no código (`808e4de`, no push e no PR); os commits depois
  são só de memória. O deploy segue dele.
- **[I]** O arquivamento do `decisoes.md` e a confirmação da carta presa seguem em aberto (ele não respondeu a esses dois).

---

## 2026-11-23 (5): a carta escura aprovada, com o #e53935

Depois das fotos da segunda versão, à pergunta "Aprova a carta escura e qual vermelho fica?" (o `#e53935`, 3,4:1, ou o `#ff5a4e`,
4,7:1), ele respondeu:

> Aprovo, #e53935

**Leitura:**
- A carta escura de (4) fica como está (`cca2263`), com o vermelho `#e53935`; o contraste de 3,4:1 no número pequeno é escolha dele.
- **[I]** Segue o fecho do bloco: o `pnpm e2e`, o push e o PR; o merge espera o "sim" dele.

---

## 2026-11-23 (4): o Cordel Escuro com a geometria do claro, fundo #2a2a2a e vermelho #e53935

Diante das três direções (A, B e C, com filete e cantoneiras), ele escreveu:

> O tamanho dos números e naipes de ambos os decks devem ser padronizados. essas direções que você me apresentou foge dessa regra. quero
> um tema escuro que não seja um preto chapado de fundo apenas e o vermelho não seja chapado. pode ser a cor #2a2a2a de fundo e #e53935

**Leitura:**
- **Regra:** o valor e o naipe têm o mesmo tamanho e o mesmo lugar nos dois decks de cordel; o escuro muda a cor e o acabamento, nunca
  a composição da carta. Saem o filete e as cantoneiras (substitui as direções de (3); nenhuma das três foi escolhida).
- **As cores:** o fundo `#2a2a2a`, com textura (não liso), e o vermelho `#e53935`, com corpo (não liso).
- **[I]** O contraste do `#e53935` sobre o `#2a2a2a` é 3,4:1: passa para o naipe e o número grande (3:1), não para o texto pequeno
  (4,5:1; o número da carta de campo no celular tem ~15 px). Aplicado como ele pediu, e o ponto vai a ele com a alternativa mais próxima.

---

## 2026-11-23 (3): o Cordel Escuro reprovado como está: "muito amador"

Depois de ver a primeira versão (o papel e a tinta trocados dentro da carta), ele escreveu:

> não gostei do deck cordel escuro. está preto chapado, o vermelho está chapado. as bordas brancas em volta branco chapado. eleve o
> nível está muito amador

**Leitura:**
- O caminho A (um deck novo na lista) fica; o que cai é o desenho da carta: a inversão pura (fundo de tinta liso, vermelho liso, borda de
  papel lisa).
- **[I]** O que ele pede é acabamento de impressão no escuro: profundidade e textura no fundo (não um preto uniforme), um vermelho com
  corpo de tinta, e um contorno que não seja um traço branco. Como na mesa (2026-11-19 (3)), vão a ele direções com fotos do jogo, e só a
  escolhida vira código.

---

## 2026-11-23 (2): o Cordel escuro é um deck novo; o bot veste o oposto

À pergunta sobre o que seria o "Cordel tema escuro", ele respondeu:

> cordel tema escuro me refiro ao deck de cartas no tema escuro. cartas de baralho fundo claro já existe, quero que exista também a do tema
> escuro e quando for jogar contra bot usar o oposto do usuário, como é feito com o deck celestial x bestiário.

Entre três caminhos (A: um deck novo na lista; B: um "tom" claro/escuro à parte do deck; C: arte pintada nova), ele escolheu:

> Deck novo (A)

**Leitura:**
- **Um quarto deck, o Cordel Escuro**, na lista do protocolo (`DECK_IDS`), preso ao Bufão como o Cordel. A carta é a de cordel de hoje com
  o papel e a tinta trocados só dentro dela; sem imagem nova, sem peso no pacote inicial.
- **O bot do treino veste o oposto** (substitui a G1 da fatia 2, "o treino padrão fica idêntico ao de hoje"): Cordel → Cordel Escuro,
  Cordel Escuro → Cordel, sempre com o Bufão; os decks de arte seguem como estão (Bestiário ↔ Celestial, com o Egípcio).
- **[I]** O Coringa Bufão (J, Q, K, A) também escurece no deck escuro; o Selvagem segue dourado; o tutorial fica no Cordel claro dos dois
  lados. No online, o deck escuro só aparece para o adversário depois do deploy (até lá o servidor o normaliza para o Cordel, sem erro).

---

## 2026-11-23 (1): cinco tarefas da produção

Ele escreveu:

> Tasks a implementar mantendo o altíssimo nível do projeto que está em produçao.
> [ ] Cordel tema escuro;
> [ ] [BUG] - as cartas especiais ficam escuras como se estivesse bloqueadas em momentos em que estão livres para serem usadas;
> [ ] Limpar memórias velhas. Otimizar contextos persistentes sem comprometer o story;
> [ ] Favicon do jogo;
> [ ] botões fileira de ataque e defesa estão quebrando quando há muitas cartas. ficaram da espessura de um palito quando estava jogando
> online com um amigo (produção); e esses botões vão ficando mais largos a medida que vão diminuindo a quantidade de cartas (aumentam e
> diminuem de tamanho). quero que esse botão seja mais discreto e intuitivo, com tamanho fixo, indicado por ícones (imagens) com menos
> texto. atente-se ao responsivo;

**Leitura:**
- **[I]** Os "botões fileira de ataque e defesa" são os destinos do painel do Equipar (`EquipPanel.tsx`): no PC a lista das cartas não
  encolhe e a coluna dos destinos fica com a sobra.
- **[I]** "Limpar memórias velhas" não apaga história: o `estado.md` fica só com o presente, e as entradas antigas vão para `arquivo/`.
  Mexer no `decisoes.md` (que só cresce) pede o "sim" dele à parte.

---

## 2026-11-19 (7): o merge da abertura sem a logo (PR #6)

Depois de ver a abertura no navegador, à pergunta "Faço o merge do PR #6 quando as duas CI ficarem verdes?", ele respondeu:

> Sim, merge

**Leitura:**
- O merge do PR #6 na `main` com o `check` e o `e2e` verdes. **[I]** Por fast-forward, como nos PRs #2 a #5; os commits depois do código
  (`7d32d37`) são só de memória.
- **[I]** O "sim" vale também como aceite das leituras [I] de 2026-11-19 (6): ~3,15 s de abertura, a versão curta com o Coringa e o título
  parados e muda, a marca LUSACAN mantida fora do jogo. O deploy segue dele. A `feat/intro-dragao-frente` e a pasta solta
  `2026-11-19-intro-lusacan/` seguem à espera da resposta dele.

---

## 2026-11-19 (6): a abertura sem a logo LUSACAN, só a parte do jogo

Ele escreveu:

> remova lusacan productions da intro, deixe apenas a parte do jogo do coringa

**Leitura:**
- **A logo "LUSACAN productions" sai da abertura** (substitui a logo na abertura de 2026-11-16 (5) e 2026-11-17 (3)): fica só a intro do
  jogo (as quatro cartas sobem, juntam-se, o maço vira no Coringa e o título é carimbado), até o menu. Onde ela toca, o pulo, a capa e o
  pedaço à parte seguem iguais.
- **[I]** O ritmo da parte do jogo não muda: ela só vem para o começo. A abertura passa de 5,35 s para ~3,1 s, abaixo da faixa de 4 a 6 s
  de 2026-11-16 (5), que cai junto com a logo (esticar a parte do jogo seria outra decisão, dele).
- **[I]** Com movimento reduzido, no lugar da logo parada, o Coringa e o título parados, com o esmaecer; o som dela, o baque das asas,
  sai (fica mudo).
- **[I]** Sai do jogo só o que era da abertura: o componente da logo, o voo do dragão e as pistas de som dele. A marca da produtora fica no
  repositório (`src/assets/lusacan/`, o `lusacan-shapes.ts` e o gerador `pnpm --filter @coringa/web logo`), para uso fora do jogo.
- **[I]** O vídeo do dragão para a logo (2026-11-19 (1) e (2), na branch parada `feat/intro-dragao-frente`) perde o objeto; a branch e a
  pasta solta `docs/superpowers/specs/2026-11-19-intro-lusacan/` ficam até ele dizer o que fazer com elas.

---

## 2026-11-19 (5): o merge da mesa no Feltro (PR #5)

À pergunta "Faço o merge do PR #5 quando as duas CI ficarem verdes?", ele respondeu:

> Sim, merge

**Leitura:**
- O merge do PR #5 na `main`, com o `check` e o `e2e` verdes. **[I]** Por fast-forward, como nos PRs #2 a #4 (o auto-merge do GitHub não está
  liberado no repositório: "Auto merge is not allowed for this repository").
- **[I]** O "sim" vale também como conferência das escolhas [C] da spec da mesa no Feltro e das `Ruling:` do diário 2026-11-19 (2), como
  em 2026-11-18 (7). O deploy segue dele.

---

## 2026-11-19 (4): a mesa no Feltro (B), com o rosa mais claro; seguir com a implementação

Depois de ver as três direções (A · Capa, B · Feltro, C · Tinta), ele escreveu:

> Seguir com B, pode deixar a cor rosa um pouco mais claro e prosseguir com a implementação

**Leitura:**
- **A B · Feltro está aprovada** como direção da mesa: os panos de feltro com o filete de ouro e a costura, o trilho de madeira no
  centro, a madeira escura no placar, no histórico e no fundo da mão, as barras de vida em trilho, os botões de contorno em carimbo.
  A A e a C saem (ficam no git, na pasta `2026-11-19-mesa-direcoes/`).
- **O rosa um pouco mais claro** que o rosa-vinho do rascunho. **[I]** O quanto: o mais claro que ainda deixa as marcas pequenas em papel
  legíveis (contraste de texto pequeno ≥ 4,5 : 1 onde elas ficam), para ele conferir nas fotos.
- **"Prosseguir com a implementação":** **[I]** como em 2026-11-18 (5), a spec e o plano saem curtos e o código segue sem parar para
  aprovação de cada um; as escolhas em aberto são do Claude por delegação, marcadas na spec, para ele conferir no merge. O merge e o
  deploy seguem dele.

---

## 2026-11-19 (3): a mesa com a identidade nova dos menus; três direções

(As entradas 2026-11-19 (1) e (2), da logo LUSACAN em vídeo, estão na branch `feat/intro-dragao-frente`.)

Ele escreveu, numa conversa nova:

> os menus do jogo e visual e interface foram redesenhados e está em produção. essa nova identidade refinada e melhorada deve refletir
> também in game, para coerência. menu do jogo está melhorado e quando entra para jogar está no visual antigo.
> Quero melhorar a mesa, deixar com textura sem exagero também. crie 3 direções. vamos deixar esse jogo ainda mais incrivel in game

**Leitura:**
- O pedido é de três direções para ele escolher; nada vira spec nem código antes da escolha (como em 2026-11-18 (1)).
- **[I]** É a continuação anunciada em 2026-11-18 (4) ("futuramente essa identidade será replicada para botões e tipografia in game"):
  a identidade do Folheto (o grão, a moldura dupla com os losangos, o filete de ouro com a costura, os carimbos, os títulos em tipo de
  madeira com a textura áspera) chega à mesa, ao placar, à faixa do centro, à barra de jogadas, à mão, ao histórico e aos controles do
  replay.
- **[I] "Textura sem exagero":** grão de papel ou de feltro parado, de baixo contraste, só no fundo dos campos e das faixas; nada que se
  mexa (como nos menus, "sem enjoo visual"), nada sobre as cartas, e os números de jogo seguem sem textura (spec da web §10.7).
- **[I] Só a camada visual,** como nos menus: o arranjo da mesa, as regras, o fluxo e os handlers ficam. Rosa é você, verde é o
  oponente. Uma direção que pedir mudança de arranjo vem marcada como "pede o OK dele".

---

## 2026-11-18 (11): o merge do Coringa menor no Início (PR #4)

Com o PR #4 aberto e a pergunta "Faço o merge do PR #4 quando a CI ficar verde?", ele respondeu:

> Sim, merge

**Leitura:** a `main` vai por fast-forward até o topo de `feat/inicio-emblema-altura` quando as duas CI estiverem verdes no último commit
de código (`e0878f6`); a branch sai depois do push da `main` (no mesmo push, o GitHub fecha o PR em vez de marcá-lo mesclado, como no
PR #3). O deploy é dele.

---

## 2026-11-18 (10): o Coringa do Início menor no notebook

Com uma foto do Início no notebook dele (o Coringa grande e a barra de rolagem; a foto tem 1917 × 865 px de tela, e com a escala de 125%
do Windows a página tem ~1534 × 692 px de CSS), ele pediu:

> diminua um pouco a arte do coringa porque está sendo exibida o scroll no meu notebook.

**Leitura:**
- O Início tem de caber na tela sem rolar; o emblema é o que encolhe (a lista fica como está).
- **[I]** "Um pouco" não basta nessa altura: para não rolar a 692 px, o emblema vai de 340 para ~253 px. Para ele encolher menos, as
  folgas e o vão do Início apertam antes, só em tela abaixo de 760 px de altura. Em tela alta (1440 × 900, 1918 × 866, os celulares de
  hoje), nada muda.

---

## 2026-11-18 (9): "Aprender jogando" sem a linha curta; o bloco dos menus encerrado

Depois do deploy, ele pediu:

> apague a branch feat/menus-visual. finalizado.

O push que apagava a branch remota foi barrado pelo pre-push: no meio dele, o `copy.ts` tinha a linha do `LEARN_LINE` comentada (o
typecheck quebrava). Perguntado de quem era a mudança, ele respondeu:

> eu que estou fazendo esse ajuste pontual, aceite essas alterações, suba e faz o merge.

e deixou a linha como `export const LEARN_LINE = '';`.

**Leitura:**
- Em Treinar, "Aprender jogando" fica sem a linha curta ("Uma partida com dicas, contra o Fácil" sai); "Jogar com o bot" mantém a dele.
- O ajuste entra como ele o deixou (o texto vazio, o `Practice.tsx` igual), numa branch com PR, e o merge segue com as duas CI verdes. O
  "suba e faz o merge" é o "sim" do merge deste ajuste.
- **[I]** Com o texto vazio, a linha continua no DOM, vazia (a margem de 4 px dela fica): não se vê; tirá-la de vez é outro ajuste, se ele
  quiser.
- "finalizado": o bloco dos menus está encerrado; a `feat/menus-visual` sai, local e remota.

---

## 2026-11-18 (8): o deploy dos menus, rodado pelo Claude a pedido

Com os menus na `main` (`9f10887`; o `check` do push da `main` verde, o `e2e` ainda rodando, verde no mesmo código em `ee77578`), ele
tentou rodar o deploy pela caixa da conversa (o `!` foi junto para o PowerShell e nada rodou) e depois escreveu:

> rode o deploy para mim

**Leitura:**
- O Claude roda o `pnpm deploy:server` desta vez, na `main`, com o `wrangler login` que já estava feito nesta máquina.
- **[I]** Vale só para este deploy: a regra de sempre segue ("o deploy é só dele", `decisoes.md` 2026-11-17 (2) e o `CLAUDE.md`); o
  Claude não publica sem um pedido assim, a cada vez.

---

## 2026-11-18 (7): o merge dos menus no Folheto

Com o PR #2 aberto (as duas CI verdes no último commit de código, `ee77578`; os seguintes só mexem em docs) e a pergunta "Posso fazer o
merge do PR #2 na main?", ele respondeu:

> Sim, merge

**Leitura:**
- A `main` vai por fast-forward até o topo de `feat/menus-visual` (o histórico limpo, como nos merges de antes), e o GitHub fecha o PR #2
  como mesclado.
- **[I]** O "sim" do merge vale também como conferência das escolhas [C] da spec dos menus e das `Ruling:` do diário 2026-11-18 (5) e (6),
  que estavam listadas no PR e na conversa; nenhuma vira [A] uma a uma, e mudam se ele pedir depois de usar.
- O deploy continua dele (`pnpm deploy:server`), quando pedir.

---

## 2026-11-18 (6): os links de criar sala levam a `/jogar`

No PR #2 (os menus no Folheto), a pergunta foi se os cinco links de criar sala ("Criar sala" da sala que não existe e da partida parada,
"Criar outra sala" da sala cheia, "Nova sala" no fim da partida online e "Jogar com um amigo" no fim do tutorial) podem levar direto ao
formulário (`/jogar`), e não ao Início, que virou menu. Ele respondeu:

> Concordo

**Leitura:**
- O [C] da spec dos menus (§2, o último item) passa a [A]: os cinco links levam a `/jogar`; "Voltar ao início" segue em `/`.
- **[I]** Vale só para esse item. As outras escolhas [C] da spec e as `Ruling:` do diário 2026-11-18 (5) e (6) seguem por conferir no
  merge, que espera o "sim" dele.

---

## 2026-11-18 (5): a A4 aprovada; o tema rosa (padrão) ou verde; seguir com spec, plano e código

Depois de ver a rodada 4 (A4), ele escreveu:

> gostei muito do rosa e gostei muito da arte fundo verde. as telas de menus adentrado ficaram muito boas, gostei também.
>
> Adicione uma espécie de toggle para o player alternar entre cor rosa e verde de forma discreta. A cor rosa deve ser o tema pré
> settado em produçao.
>
> Prossiga com o design, plano e implementaçao.

**Leitura:**
- **A A4 · Folheto está aprovada** como direção: o Início com o Coringa maior que o disco e o menu em lista de mini cartas (o hover da
  mão do jogo), as telas Jogar online, Treinar e Opções com os carimbos de madeira da mesa. O vinho sai.
- **Dois temas de fundo nos menus:** rosa (a moldura dupla da capa) e verde (o filete e a costura da mesa). **O rosa é o padrão**; um
  controle discreto deixa a pessoa trocar, e a escolha fica guardada. **[I]** O controle mora no canto do Início (uma bolinha com a
  outra cor) e vale para todas as telas fora da mesa; a mesa não muda.
- **"Prossiga com o design, plano e implementação":** a spec e o plano saem agora e o código segue sem parar para aprovação de cada um.
  **[I]** As escolhas em aberto (a navegação do menu, o lugar de "Partidas anteriores", as chaves novas nas Opções, o resto das telas
  fora da mesa) são do Claude por delegação, marcadas na spec, para ele conferir no merge, como no bloco D (`decisoes.md` 2026-11-14
  (1)). **[I]** Os botões e a tipografia **dentro da partida** ficam para depois ("futuramente", 2026-11-18 (4)): esta entrega não muda a
  mesa nem os diálogos da partida.

---

## 2026-11-18 (4): o menu em lista de mini cartas; o Coringa maior, saindo do círculo; três fundos novos; as telas com a identidade do jogo

Depois de ver a rodada 3 (A3), ele escreveu:

> Faça uma adaptação em A2 - Folheto com menu;
>
> modelo deve ser: imagem do coringa e menus abaixo dela, não ao lado.
>
> Gostei desse efeito de hover nos menus, mantenha. Mas o menu deve ser diferente:
> [mini carta de baralho com efeito hover atual com símbolo de globo de internet] Jogar online
> [... símbolo de duas espadas cruzadas] Treinar
> [... símbolo de ampulheta] Partidas anteriores
> [... símbolo de regulagem (mesmo que está)] Opções
>
> Background reprovado, crie mais 3 direções com cores  e arte (pode voltar com rosa numa das cores no lugar do papel e outro verde
> padrão mesa de poker /baralho). O background deve ser algo minimalista que não provoque enjoo visual mas que tenha identidade. crie 3
> direções seja criativo ou pegue referencias.
>
> Remova as quatro cartas de cima do coringa, ficou esquisito. aumente a imagem do coringa a ponto de sair do circulo, para
> preenchimento visual na tela adequada.
>
> Refinar os menus adentrados, deixar menos arredondados e com mais identidade real do jogo. Menos colorido. Futuramente essa
> identidade será replicada para botões e tipografia in game.

**Leitura:**
- **A base é o modelo da A2** (a imagem do Coringa em cima e o menu embaixo, também no PC: nada ao lado), **com o hover da A3**
  (a mini carta respira, inclina em 3D e sobe). **[I]** O "adaptação em A2" junta as duas: o leque, o círculo e o hover que ele cita são
  da A3.
- **O menu vira uma lista de quatro linhas**, cada uma com a mini carta e o símbolo, e o nome ao lado: Jogar online (globo), Treinar
  (espadas cruzadas), Partidas anteriores (ampulheta), Opções (a regulagem). "Partidas anteriores" deixa de ser o item menor.
- **O Coringa:** sem as quatro cartas de cima; maior, saindo do círculo (os guizos, o chapéu e a gola passam da borda).
- **Os fundos de tinta, anil e papel estão reprovados.** Três novos, minimalistas, parados e com identidade: **[I]** o rosa da capa (no
  lugar do papel), o verde de mesa de baralho e um terceiro à escolha do Claude. **[I]** "Não provoque enjoo visual": nada se mexe no
  fundo (sai o desenho de naipes que deslizava).
- **As telas de cada entrada:** menos arredondadas, menos coloridas e com a identidade real do jogo. **[I]** Os carimbos de madeira da
  mesa (`styles.css`, `.carimbo`: borda de tinta, cantos retos, sombra dura cor de madeira, face de papel ou ouro, o grão nos grandes,
  afundam no toque) e os títulos em tipo de madeira com a textura áspera (`#textura-aspera`). **Ele avisa que essa identidade vai depois
  para os botões e a tipografia dentro da partida.**

---

## 2026-11-18 (3): só o Folheto; o Coringa de antes com o leque; o menu em mini cartas; sem o rosa e sem o varal

Depois de ver a rodada 2 (A2 · Folheto com menu e D · Mesa), ele escreveu:

> Folheto segue como preferencia, descarte todos as outras direções.
>
> A Imagem nova do coringa está reprovada. O coringa anterior estava melhor. só que não gostei da arte de fundo (essas listras preto e
> branca.) Gostei dos baralhos acima da cabeça do coringa. Remover texto abaixo do coringa.
>
> Eu gostei do menu serem no formato de mini cartas de baralho com efeito do design Mesa, mas não copie igual, adapte a identidade do
> jogo. E quando o mouse tiver por cima deve ter o mesmo efeito do jogo (efeito semelhante ao 3D).
>
> Gostei dos menus coloridos (Mesa) ao entrar nos menus. não copie exatamente ou deixar igual mas se aproximar um pouco.
>
> Quero alterar esse background rosa de fundo, esses menus quadrado estão muito brutos. remova esse varal com pregadores.
>
> Tudo deve ser fluído e intuitivo proporcionando uma experiência agradável ao usuário.

**Leitura:**
- **Só o Folheto segue.** A B (Matriz), a C (Noite) e a D (Mesa) saem do canvas e da pasta (ficam no histórico do git).
- **O Coringa:** volta o desenho de antes (o do jogo, `Coringa.tsx`, o da capa da rodada 1), com o leque das quatro cartas acima da
  cabeça (da rodada 2). Saem os raios pretos e brancos do fundo e o texto embaixo do Coringa. O Coringa novo da rodada 2 está reprovado.
- **O menu do Início vira mini cartas de baralho**, no movimento da Mesa (o leque que respira) e na identidade do jogo (papel, tinta,
  carimbo, as cores da mesa), sem copiar a Mesa. **No mouse, o mesmo efeito da mão do jogo** (`Hand.tsx`): a carta inclina em 3D até
  13° seguindo o ponteiro, a sombra acompanha, e respira (3 px, 3,6 s); no toque, sobe 8 px.
- **As telas de cada entrada ficam coloridas**, perto da Mesa sem igualar: **[I]** cada entrada com uma cor da paleta do jogo
  (Jogar online no vermelho, Treinar no verde da cura, Opções no ouro), e os botões com a cor da ação.
- **Sai o fundo rosa**, saem os pregadores e o varal; os menus quadrados ficam mais suaves (**[I]** cantos arredondados, borda mais fina).
  **[I]** O fundo novo não foi dito: três opções lado a lado (tinta, anil, papel) para ele escolher.
- **"Fluído e intuitivo":** **[I]** as cartas entram dando-se na abertura da tela, as telas entram em sequência, tudo com movimento
  reduzido respeitado.

---

## 2026-11-18 (2): o Folheto fica; o Início vira um menu; uma direção nova com o Balatro de referência

Depois de ver as três direções no canvas (A · Folheto, B · Matriz, C · Noite), ele escreveu:

> Gostei do Folheto, os botões e artes estão legais - segue melhorias propostas por mim:
>
> 1. Quero uma página inicial com menu:
>
> Jogar online; (* criar sala; * entrar numa sala)
> Treinar (* Jogar com Bot; * aprender jogando)
> Opções (aparencia e preferencias de jogo)
>
> 2. Dê uma repaginada na imagem principal do coringa e remova esse texto grande.
>
> Além do folheto, gere mais uma direção seguindo minha proposta de menu. tema usando balatro como referencia

**Leitura:**
- A direção A (Folheto) segue, com os botões e a arte; a B e a C saem da mesa. Uma direção nova entra, com o mesmo menu.
- **O Início vira um menu de três entradas**, cada uma com a sua tela: Jogar online (criar sala, entrar numa sala), Treinar (jogar
  com o bot, aprender jogando) e Opções (aparência e preferências). **Isto muda a navegação**, que o pedido 2026-11-18 (1) deixava de
  fora: a proposta é dele, então vale; **[I]** o como (rotas próprias ou estado no Início, o botão Voltar, os E2E que clicam "Criar
  sala" no Início) fica para a spec, depois da escolha.
- **[I] "Esse texto grande"** é o título "JOGO DO CORINGA" na capa do folheto: sai, e a capa fica só com a imagem.
- **[I] O que a lista dele não cita:** "Partidas anteriores" (hoje só se abre pelo Início) entra como um item menor no menu, para
  ele confirmar; as Opções trazem as preferências que o jogo já guarda (Som, Reduzir animações, Passar sozinho), não só o Som.
- **[I] O Balatro entra pela estrutura e pelo acabamento** (cartas como protagonistas, botões grossos de cor que afundam, fundo vivo,
  movimento com peso), nunca pelo desenho: sem o redemoinho, a fonte de pixel, o CRT e a paleta dele (spec da web §10.6 e o
  anti-objetivo da direção visual: "Copiar o desenho de qualquer anime ou jogo").

---

## 2026-11-18 (1): o redesenho visual dos menus

Ele pediu, numa conversa nova:

> Tarefa: redesenhar toda a interface de menus do jogo — backgrounds, painéis, botões, tipografia, ícones, efeitos, artes..
>
> Escopo: SOMENTE camada visual. Não alterar regras do jogo, fluxos de navegação, estado, rede ou lógica de handlers. Se algo visual
> exigir mudança de lógica, pare e me pergunte.
>
> Me apresente 3 direções com design para que eu possa escolher.

**Leitura:**
- O pedido é de três direções para ele escolher; nada vira spec nem código antes da escolha.
- **"Só camada visual":** cores, fundos, painéis, botões, tipos, ícones, efeitos e arte (SVG e CSS originais). Ficam como estão os
  controles, a ordem deles, os destinos, o estado, a rede e os handlers. **[I]** Nada de aba, sanfona ou carrossel novos (todos pedem
  estado); um efeito que dependa de estado que já existe (por exemplo, o menu tingido pelo deck escolhido) vai marcado como "pede o OK
  dele" antes de entrar.
- **[I] O que é "menu":** as telas fora da mesa (Início, a escolha do nível do treino, a entrada pela sala, o lobby, as partidas
  anteriores, a partida parada, a página não achada) e os diálogos da partida (o menu da partida, a confirmação, o resumo das regras, o
  fim). A mesa, as cartas, o placar e as cenas ficam fora.
- **[I] Os tokens de hoje não mudam de valor** (a mesa usa todos): cada direção acrescenta os seus, só para os menus.

---

## 2026-11-17 (4): o merge da abertura

Depois do resumo da logo do dragão e da abertura (os quadros do voo mandados na conversa, a animação aberta no painel do navegador; os
tempos: a logo ~2,3 s, o desenho em 5,35 s, 5,6 a 5,8 s da capa ao menu; a abertura num pedaço à parte, com a capa escura; o teto do E2E
em 780 s; as duas CI verdes em `ee2ff6e`), perguntado "Depois de ver a animação, faço o merge da abertura na main?", ele respondeu:

> Sim, merge

**Leitura:** a `main` anda por fast-forward até o topo de `feat/abertura`. **[I]** O "sim" vale para o merge (e aceita o que o resumo
disse ter mudado além do pedido: os tempos, a capa, o teto do E2E, os títulos consertados); o deploy segue sendo dele
(`decisoes.md` 2026-11-17 (2): "só quando ele pedir").

---

## 2026-11-17 (3): a logo LUSACAN redesenhada: o dragão

Depois de ver os dois SVG da logo do olho (enviados na conversa), ele mandou uma imagem de referência (uma arte de fantasia escura, feita
fora do projeto: um dragão negro de asas abertas com veios violeta, à frente de uma lua cheia, sobre ruínas; "LUSACAN" em letras romanas
de metal e "PRODUCTION" embaixo) e escreveu:

> a logo deve ser redesenhada, irei enviar uma imagem para usar de inspiração e referencia. a animação da logo pode ser de um dragão
> voando, gira, volta, abre as asas e fica na mesma posição da imagem. o texto production deve estar no plural e o texto Lusacan menos
> extravagante. Te dou liberdade criativa.

**Leitura:**
- A logo do olho (2026-11-16 (5)) sai. A nova: um dragão de asas abertas diante de uma lua cheia, "LUSACAN" e, embaixo, "PRODUCTIONS"
  (no plural).
- **A referência é inspiração, não molde:** o dragão é desenho original do projeto (vetor feito à mão, por código), sem decalque nem
  traçado por cima da imagem, que tem autoria fora do projeto (a mesma regra da arte do jogo, spec §10.6).
- **"Menos extravagante":** **[I]** letras romanas com serifa (a Cinzel, já do projeto, SIL OFL), de peso médio, lisas e de uma cor só,
  sem o metal rachado, o brilho e a estrela da referência; elas viram traçado no SVG (não dependem da fonte instalada).
- **A animação:** o dragão entra voando, faz um giro, volta, abre as asas e para na pose da logo. **[I]** O resto é escolha do Claude,
  por "liberdade criativa": a paleta da noite da referência (preto azulado, violeta, a lua de prata), os veios violeta das asas que
  acendem quando elas abrem (um brilho local, sem piscar a tela: a regra de fotossensibilidade vale), o som do bater das asas.
- **[I] O tempo da logo cresce** de ~1,5 s para ~2,3 s, para o voo caber; a intro do jogo encurta, e a abertura inteira segue entre 4 e
  6 s (o critério de aceite do pedido de 2026-11-16 (5)).
- Ele ainda **não viu** o dragão; o desenho e o ritmo mudam se ele pedir.

---

## 2026-11-17 (2): o deploy sem a abertura

Dito que a abertura do jogo (`feat/abertura`, de outra sessão) estava parada pelo limite de uso, sem push, sem o `pnpm check` completo, com
a memória em conflito com a da `main` e sem ele ter visto a animação, e perguntado "Assumo a abertura do jogo para ela entrar no deploy?",
ele respondeu:

> Deploy sem ela

**Leitura:** o deploy sai com o que está na `main` (`9f01d3c` em diante). A abertura fica parada na `feat/abertura`, como está, até ele
pedir; nada nela é apagado. **[I]** Não é uma recusa da abertura, só a ordem: ela não entra neste deploy.

## 2026-11-17 (1): o merge do greedy que barra a Exódia

Depois do resumo do bot (o A num K a 2 K da Exódia; a Exódia de volta à meta: greedy × greedy 1,3%, turtle × greedy 6,3%; o portão do
Difícil aprovado; o `pnpm check` e as duas CI verdes em `2caeb5a`), perguntado "Faço o merge do bot que barra a Exódia na main?", ele
respondeu:

> Sim, merge

**Leitura:** a `main` anda por fast-forward até o topo de `feat/bot-exodia` (`2caeb5a`). **[I]** O "sim" vale para o merge; o deploy segue
sendo dele.

## 2026-11-16 (5): a abertura do jogo (a logo "LUSACAN productions" e a intro)

O pedido (resumido nas partes de regra; o texto dele):

> Tarefa: criar a sequência de abertura exibida ao iniciar o jogo.
> 1. Logo "LUSACAN productions" (você cria) — ~1.5s, fundo escuro, entrada elegante.
> 2. Intro temática do jogo — ~3–4s, com tom de empolgação crescente (ex.: naipes/cartas surgindo, brilho/aura, revelação do título),
> terminando na tela de menu. Duração total: 4–6s.
> Logo: entregar em SVG (versões clara e escura), salva em assets, reutilizável fora do jogo. […] legível em tamanho pequeno.
> Som: um "whoosh"/impacto na logo e um stinger curto na revelação do título. […] Tratar política de autoplay da plataforma; se o áudio
> estiver bloqueado, a intro roda muda sem erro. Respeitar volume/mute global do jogo, se existir.
> Pular: clique, toque, Enter, Espaço ou Esc pulam direto para o menu. Indicação discreta "Pressione qualquer tecla para pular" após
> ~0.5s. Intro completa em toda abertura.
> Acessibilidade/perf: com prefers-reduced-motion: versão estática curta (logo + fade). Sem travar o carregamento: carregar assets do
> menu em paralelo.
> Restrições: NÃO redesenhar os menus nesta tarefa (será outra). Sem novas dependências sem me consultar.

Ao plano (os arquivos, o storyboard de seis quadros em 5,2 s e três perguntas), ele respondeu:

> 1. ok.
> 2. ok.
> 3. ok, seja minimalista mas com impacto. lusacan é meu nick em jogos, eu tirei ele da histório do jogo dragon age inquisition, ele é
> um dragão antigo, guardião da noite

**Leitura:** (registrada na branch `feat/abertura` como 2026-11-16 (2), número que a `main` já usava; renumerada no rebase de
2026-11-17. A logo descrita aqui foi trocada pela do dragão, 2026-11-17 (3).)
- **(1) Onde toca:** só quando a página **abre** em `/` (o menu). Link de sala, reconexão, treino, tutorial e replay abrem direto; voltar
  ao menu por dentro do app não toca de novo; recarregar em `/` toca ("intro completa em toda abertura": sem lembrar que já foi vista).
- **(2) O som:** a abertura tenta tocar e, com o áudio bloqueado pelo navegador (o caso comum: o áudio só destrava com um gesto, e todo
  gesto pula), roda muda, sem erro. Sem tela de "toque para começar". Respeita a chave "Som" (não há volume no jogo).
- **(3) A direção:** a do projeto (cordel: tinta, papel, ouro), "minimalista mas com impacto". A logo sai do nome: um dragão antigo,
  guardião da noite. **[I]** Um olho de dragão (a pupila em fenda) com a lua como íris, sob uma sobrancelha em lâmina; desenho original,
  sem nada do jogo de onde o nome veio (nem o dragão dele, nem marca, nem arte). O "L" vazado num selo, do plano, sai.
- **[I]** "Qualquer tecla" pula, menos as de modificador e os atalhos (Ctrl+R, F5…); no celular o aviso diz "Toque para pular".
- **[I]** Os tempos, o storyboard e os dois sons são os do plano mostrado a ele (5,2 s; com movimento reduzido, a logo com fade, ~1,8 s).
  O desenho da logo e a animação ele ainda **não viu**: mudam se ele pedir.

---

## 2026-11-16 (4): o Roubo fica; o bot barra a Exódia; o merge do domínio e do Roubo

Depois do resumo do domínio e do Roubo novo (as duas CI verdes em cada branch; a medição: o Roubo 3,5 vezes maior, o greedy que rouba ainda
em 39,5%, a Exódia quase dobrando nos bots), com as três opções (1: manter; 2: ensinar o bot a preferir a Armadilha nos K; 3: mexer na
regra) e a pergunta "Faço o merge do domínio e do Roubo na main?", ele respondeu:

> 1. manter como está mas ensina o bot pois deveria usar o A pra remover o K quando tiver perto de formar o exódia (4k)
>
> Sim, faça o merge dos dois

**Leitura:**
- A regra do Roubo fica como está (`RULES_VERSION` 6).
- **O bot:** quando o oponente estiver perto da Exódia, o A vai para a Armadilha num K da Guarda dele, em vez do Roubo. **[I]** "Perto" é
  ter 3 K na Guarda (um a menos que a Exódia, `exodiaGuard` − 1); a mudança é do greedy (o Fácil e o Médio usam o greedy, e o Difícil o
  usa nas simulações). É um bloco à parte, com a calibração e o portão do Difícil de novo, e o merge pede o "sim".
- **O merge:** a `main` anda por fast-forward até o topo de `feat/roubo-buff` (`426de18`), que contém a `feat/dominio`. O deploy é dele.

## 2026-11-16 (3): o cemitério fora; o domínio; as três [I] do Roubo; o www

Depois do esboço das três direções do cemitério (A: campo-santo de cordel; B: pedra antiga; C: cova aberta), ele respondeu:

> Todas as direções reprovadas. ignore esta demanda e prossiga com as pendências para o deploy e finalização. já comprei o domínio
> jogodocoringa.com.br e está criado na cloudflare

Perguntado em seguida se podia seguir com as três leituras do Roubo ((1) o K não quebra no Roubo, a Guarda fica de fora; (2) a Defesa
Absoluta continua bloqueando o Roubo inteiro; (3) o buff conta antes de a carta sair), ele escolheu **"Ok nas três"**; sobre o
`www.jogodocoringa.com.br`, **"www redireciona"** (o `www` manda para o endereço sem `www`).

**Leitura:**
- **O cemitério sai da fila:** a lápide e o diálogo ficam como estão (o bloco D). Substitui o item 10 de 2026-11-16 (1) na parte do
  cemitério; as outras escolhas do bloco D seguem aprovadas.
- **O domínio:** o jogo passa a morar em `https://jogodocoringa.com.br`, servido pelo mesmo Worker (`custom_domain` no `wrangler.jsonc`). A
  zona está na conta Cloudflare dele. **[I]** O `workers.dev` segue ligado (não atrapalha e serve de reserva).
- **O `www`:** redireciona para o endereço sem `www`, com uma origem só (o histórico de partidas fica no `localStorage` de uma origem).
  **[I]** O redirecionamento é uma regra da zona no painel da Cloudflare (o Worker não vê os pedidos dos assets), e é ele quem a cria.
- **O Roubo:** as três [I] de 2026-11-16 (1), item 8, viram regra. O bloco segue com `RULES_VERSION` 6, a calibração e o portão do Difícil.
- **"prossiga com as pendências para o deploy e finalização":** **[I]** o domínio primeiro (é o que o deploy precisa), depois o Roubo. Os
  merges seguem pedindo o "sim" dele; o deploy é dele.

---

## 2026-11-16 (2): o merge do conserto das cenas que repetiam

Depois do resumo do conserto (a cortina do momento trazia de volta a última cena; uma condição no `Stage.tsx`; o teste novo; a A/B no replay
da Devastação; o `pnpm check` e as duas CI verdes em `1d92cd7`), perguntado "Faço o merge do conserto das cenas na main?", ele respondeu:

> Sim, merge

**Leitura:** a `main` anda por fast-forward até o topo de `feat/cenas-repetidas` (`1d92cd7`). **[I]** O "sim" vale para o merge; o deploy
segue sendo dele. As três [I] do Roubo e a direção do cemitério seguem esperando a resposta dele.

---

## 2026-11-16 (1): o lote de 2026-11-15 respondido; o Roubo mais forte; o cemitério; o bug das cenas

Depois da lista de doze perguntas (A: cinco regras que o motor decidiu sozinho; B: o Equipar sem escolha e o apagar do histórico; C: o
Roubo fraco, os naipes, as onze escolhas do bloco D; D: as branches velhas e a config do pnpm), ele respondeu:

> 1. ok
> 2. ok
> 3. ok
> 4. ok
> 5. ok
> 6. ok
> 7. ok
> 8. como forma de deixar o roubo menos fraco, o roubo então passa a curar o valor da carta no seu estado de buff atual (exemplo: roubar
> um 10 de uma fileira com 3 J cura = 30 e tira 30 de dano) e o K passa a não anular o dano do roubo. O dano do roubo ainda NÃO conta para
> a iniciativa. O dano do roubo continua não sendo letal.
> 9. ok, mantenha os naipes.
> 10. ok, alterar apenas a arte do cemitério, deixar mais caracterizado com cemitério, ao abrir uma carta para reviver o deve estar com
> visual com identidade de cemitério também.
> 11. não precisa, ignore-as.
> 12. sim, mas .pnpm-store em D: é o que eu uso nos meus projetos de trabalho. corrija sem compromete-los.
>
> * Identifiquei um bug durantes os treinos.
>
> A cinematic exibida em jogo (ressureição, ataque absoluto, devastação, etc...) fica sempre repetindo em todas as rodadas seguintes.
> exemplo: usei devastação e na rodada do oponente, quando é dado ênfase na jogada (a carta aproxima da tela antes de ir pra mesa), é
> repetida a ultima cinametic exibida . Isso acontece até quando um jogo acaba e eu inicio outro novo. exemplo: terminei o jogo com um
> ataque absoluto, no novo jogo a animação do ataque absoluto é exibida novamente na jogada do oponente, mas sem efeito de ataque
> absoluto, apenas a animação.

Perguntado depois que o exemplo (10 com 3 J = 30) não batia com a conta do jogo (× (1 + J) daria 40), ele escolheu **"× (1 + buffs)"**
(igual ao resto do jogo: 10 com 3 J = 40; da Defesa, com os Q) e, sobre a quadra, **"Não entra"** (só os J ou os Q multiplicam a carta
roubada; o bônus de quadra é da fileira).

**Leitura:**
- **(1 a 5)** Confirmadas como regra: o Roubo pega qualquer numérica em qualquer posição (8.5); a cura passiva conta os K que sobram
  (11.3); o Reflect contra atacante sob Defesa Absoluta só segura (10.1.5); Reflect contra Reflect num ataque (10.1.2); o fim da Defesa
  Absoluta (11.1). Fecham também as leituras [I] 2, 3 e 8 do plano 1 (`notas/medicao-e3.md` §4) e as [I] da E1 e do Reflect
  (`notas/playtest.md`). As 9 e 10 do plano 1 são dos modos CHOOSE e FEWER, fora do padrão (BURN), e não foram perguntadas.
- **(6 e 7)** Confirmadas as [I] da E2 (o Equipar sem escolha, na ordem de compra) e da F1 (o apagar do histórico).
- **(8) Regra nova do Roubo** (muda o resultado de partidas: `RULES_VERSION` novo, os replays de referência regravados, a calibração e o
  portão do Difícil medidos de novo):
  - o valor do Roubo é o da carta **com o buff da fileira de onde sai**: valor × (1 + número de J), se sai do Ataque; valor × (1 + número
    de Q), se sai da Defesa; **sem** o bônus de quadra. Conta a mesa do oponente **no instante do Roubo**, antes de a carta sair. **[I]**
  - o oponente perde esse valor e quem rouba cura o mesmo valor, cheio, até a vida inicial (a 14.1 segue: cura cheia mesmo quando o "nunca
    mata" corta o dano);
  - **o K não anula mais** o dano do Roubo. **[I]** O K também não quebra: a Guarda fica fora do Roubo;
  - segue igual: o dano do Roubo não conta para a iniciativa, nunca mata (a vida fica em no mínimo 1), não abre janela de reação, e a
    Defesa Absoluta do oponente bloqueia o Roubo inteiro (8.8). **[I]** (ele não falou da Defesa Absoluta; fica como está).
  - Exemplo: o oponente tem 10, 4 no Ataque e 3 J; você rouba o 10: ele perde 40 e você cura 40. Do mesmo 10 na Defesa com 2 Q: 30.
- **(9)** Os naipes ficam desenhados nas cartas. Sai da lista o "desenho do naipe" ([I] de 2026-10-31 (8)).
- **(10)** As onze escolhas do bloco D (a §6.3 da spec do playtest) ficam aprovadas, **menos a arte do cemitério**: a lápide e a área do
  cemitério ficam mais caracterizadas como cemitério, e o painel que se abre para reviver uma carta (a Ressurreição) ganha a mesma
  identidade. **[I]** É trabalho de desenho: a direção (o que muda e como) vai a ele antes do código, como nos outros blocos visuais.
- **(11)** As branches remotas velhas ficam como estão: sai da lista de espera.
- **(12)** Corrigir o `storeDir` da config do pnpm desta máquina **sem mudar onde ficam os pacotes dos projetos de trabalho dele**.
- **O bug das cenas:** depois de uma cena rara (a Ressurreição, o Ataque Absoluto, a Devastação…), a mesma animação volta no momento de
  ênfase das jogadas seguintes do oponente, até numa partida nova, sem o efeito de jogo. Vem antes do deploy. **[I]** Visto no treino; o
  online pode ter o mesmo.

---

## 2026-11-15 (1): as seis leituras da §14 das regras 4.0 confirmadas; o fim da branch

Perguntado como enviar a branch das regras 4.0 (o force-push tinha sido barrado), e com as seis leituras da §14 listadas (1: o Roubo cura o
valor cheio, mesmo com o dano anulado; 2: o Roubo não abre janela; 3: a Devastação não vale contra fileira vazia nem contra Defesa
Absoluta; 4: Reflect contra Reflect na Devastação, ela não acontece e quem a lançou segue no turno; 5: a Devastação refletida contra a
Defesa Absoluta, ninguém perde nada; 6: a carta trocada no Equipar cura depois que as novas entram), ele respondeu:

> 1. ok.
> 2. ok.
> 3. ok.
> 4. ok.
> 5. ok.
> 6. ok.
>
> use uma branch nova e finalize

**Leitura:**
- As seis leituras da §14 passam a ser regra confirmada. Nada muda no motor (`RULES_VERSION` segue 5); os comentários `[I]` delas no
  código viram "confirmado pelo autor, 2026-11-15", e a §14 vira "Leituras confirmadas".
- **[I]** O "ok" vale para as seis da §14, não para o documento inteiro, regra a regra: o resto do texto descreve o motor e ele pode
  responder em lote quando quiser.
- A branch vai ao GitHub com nome novo (`feat/regras-4-0b`), sem reescrever a `feat/regras-4-0` remota, que fica velha (apagá-la é dele).
- **[I]** "finalize" é o "sim" do merge: a `main` anda por fast-forward até o topo da branch nova, com o `pnpm check` e as duas CI verdes.

---

## 2026-11-14 (4): as regras 4.0 em `docs/`, no lugar dos textos antigos

*(Registrada às 15h51 do dia 14, na branch `feat/regras-4-0`, como (3), antes do merge do bloco D; renumerada (4) ao
entrar sobre a `main`, que já tinha a (3).)*

Dito que as regras originais estavam em `JOGO DO CORINGA.txt` e `JOGO DO CORINGA 3.0.txt` (o `2.0`, citado na spec do motor, não existe
mais), ele respondeu:

> esses arquivos estão desatualizados. algumas regras foram alteradas ao longo do tempo. pode ignora los e criar um novo
> JOGO-DO-CORINGA-4.0.md em docs

**Leitura:**
- Os `.txt` deixam de ser referência. O texto das regras passa a ser `docs/JOGO-DO-CORINGA-4.0.md`, escrito a partir do motor
  (`RULES_VERSION` 5) e do resumo da mesa (`RULES_SECTIONS`).
- **[I]** O documento é um rascunho até ele revisar: as regras são numeradas para a resposta em lote, e a seção 14 lista as leituras
  **[I]** do motor que ele ainda não confirmou. Nada nele muda regra; se o texto e o motor discordarem, vale o motor.

---

## 2026-11-14 (3): o merge do bloco D

Depois do resumo do bloco D (os botões de carimbo e a lápide no centro; `pnpm check`, `pnpm e2e` e as duas CI verdes em `08f728f`; as doze
escolhas da §6.3 da spec ditas como "minhas, por delegação, e você não as viu", com as quatro que mais fogem do protótipo; a faixa que não
engordou; o custo de ~2 quadros/s na troca de mão; o Ataque Absoluto armado não visto no navegador), perguntado "Faço o merge do bloco D na
main?", ele respondeu:

> Sim, merge

**Leitura:** a `main` anda por fast-forward até o topo de `feat/playtest-bloco-d`. **[I]** O "sim" vale para o merge; **não** é a aprovação,
uma a uma, das doze escolhas da §6.3, que ele só viu resumidas: seguem como escolhas do Claude por delegação, e mudam se ele pedir depois de
jogar. O deploy segue sendo dele.

---

## 2026-11-14 (2): o merge do conserto da Devastação

Depois do resumo do conserto (o `layoutScroll` no `[data-campos]`, a A/B de 53 para 56 quadros/s na Devastação com arte a 360, as duas CI
verdes em `0402869`), perguntado "Faço o merge do conserto da Devastação na main?", ele respondeu:

> Sim, merge

**Leitura:** a `main` andou por fast-forward de `5f1c1fb` até `0402869` (o topo de `feat/devastacao-estilo`). **[I]** O "sim" vale para o merge;
o deploy segue sendo dele.

---

## 2026-11-14 (1): o deploy feito; a Devastação aprovada; o bloco D delegado

Perguntado "há alguma pendência a ser feita?", recebeu a lista numerada do que esperava por ele: (1) o deploy; (2) jogar a fatia 3 online e
o resto no treino; (3) a Devastação com arte no celular (a recomendação: um bloco curto para cortar o recálculo de estilo da mesa inteira);
(4) a virada de rodada lenta do bloco C (medir de novo na tomada antes de atacar); (5) o bloco D, com plano aprovado antes; (6) a arte pintada
dos decks. Ele respondeu:

> 1. feito
> 2. feito
> 3. aprovado.
> 4. ignore.
> 5. decida por mim
> 6. quando o jogo estiver pronto e online irei solicitar para fazer isso.

**Leitura:**
- **(1)** O deploy (`pnpm deploy:server`) foi feito por ele, com o bloco C e as fatias 1 a 3 dos decks: as aparências estão no online, as
  salas abertas antes fecharam (`STATE_SCHEMA` 6).
- **(2)** Ele jogou. **Não trouxe achados**: as leituras **[I]** em aberto do `notas/playtest.md` e as frases novas das placas **não**
  ficam confirmadas por isso; só saem da lista de espera os itens "Jogar …".
- **(3)** Aprovada a recomendação: um bloco curto que estanque a invalidação de estilo das cartas da mesa inteira (a Devastação com arte a
  360 px chegar a ≥ 50 quadros/s, sem piorar o Cordel). **[I]** As escolhas técnicas do bloco são de quem executa, registradas como
  `Ruling:`; o merge segue pedindo o "sim" dele.
- **(4)** A virada de rodada lenta do bloco C (42 e 48 quadros/s, talvez medida na bateria) **não** será atacada. Sai da lista sem ser dada
  por consertada.
- **(5)** **[I] Delegação:** as variantes do bloco D já eram dele (a A nos pontos 5 e 14, `decisoes.md` 2026-11-03 (4)); as escolhas do plano
  do bloco D passam a ser decididas pelo Claude **por delegação**, registradas como tal, nunca como "aprovadas pelo autor". Não cobre o
  merge nem o deploy. Ordem: o bloco D começa depois do merge da Devastação (os dois mexem na mesa, no `styles.css` e no portão de
  ≥ 50 quadros/s da §8 da spec do playtest, que a Devastação muda).
- **(6)** A arte pintada dos decks fica para quando o jogo estiver pronto e online, **a pedido dele**: não entra na fila de trabalho.

---

## 2026-11-13 (1): o merge da fatia 3 dos decks

Depois do resumo da execução da fatia 3 (o online; as `Ruling:`, a revisão sem Critical nem Important, as duas CI verdes em `d885c84`),
perguntado "Faço o merge da fatia 3 na main (fast-forward)?", ele respondeu:

> Sim, merge

**Leitura:**
- A `main` andou por fast-forward de `b6c2caf` até `d885c84` (o topo de `feat/decks-fatia-3`), como nas fatias 1 e 2.
- **[I]** O "sim" vale para o merge, não para o deploy, que segue sendo dele (`pnpm deploy:server`).

---

## 2026-11-12 (2): o plano da fatia 3 aprovado; a execução em outra sessão

Depois do resumo do plano da fatia 3 (o online), perguntado "Aprova o plano da fatia 3 com as H1 a H7 como recomendadas?", ele respondeu:

> Aprovo como está

**Leitura:**
- O plano `docs/superpowers/plans/2026-11-12-decks-fatia-3.md` está aprovado com as H1 a H7 como recomendadas:
  - **H1:** quem está no padrão (o Cordel) não manda a aparência; o servidor só grava a que o corpo trouxe (normalizada), e a mensagem `room`
    só a devolve para o assento que a tem. Afina a §8.2 da spec ("grava quando o corpo trouxe").
  - **H2:** a sua aparência na sala vem do assento; a preferência mudada depois não vale para a sala aberta (a §8.3, confirmada).
  - **H3:** no menu da partida online, sem o seletor, a linha "A aparência desta sala é a que você tinha ao entrar." (no lugar do painel
    apagado da §6).
  - **H4:** a nota do painel "Aparência" do Início passa a ser "Na sala online, vale a que você tinha ao entrar."
  - **H5:** a partida online guardada leva `looks` dos assentos do fim, só quando algum dos dois não é o padrão (tira a G4 da fatia 2 para o
    online, como a §7.3 manda).
  - **H6:** sem medição nova.
  - **H7:** a execução no Claude Code local, tarefa por tarefa, teste primeiro, na branch `feat/decks-fatia-3`, com um revisor novo no fim.
- **[I]** As duas frases (H3 e H4) foram aprovadas com o plano, palavra por palavra.
- **A execução:** perguntado em seguida "Começo a execução da fatia 3 nesta sessão?", ele respondeu "Em outra sessão". A execução é numa
  sessão nova do Claude Code, a partir da Task 0, como a da fatia 2. Nada de código nesta.

---

## 2026-11-12 (1): o plano da fatia 2 aprovado; a execução em outra sessão

Depois de ler o achado da Devastação no celular (46 e 47 quadros/s com arte, contra 55 do Cordel; a minha posição: um bloco curto para
cortar o recálculo de estilo da mesa inteira antes da fatia 2, sem segurar o deploy) e o resumo do plano, perguntado "Aprova o plano da
fatia 2 com as G1 a G8 como recomendadas?", ele respondeu:

> Aprovo como está mas irei implementar em outra sessão pois esta está muito cheia. Deixe tudo preparado para que não haja regressão e a
> outra sessão consiga continuar

**Leitura:**
- O plano `docs/superpowers/plans/2026-11-12-decks-fatia-2.md` está aprovado com as G1 a G8 como recomendadas: o bot em Cordel quando você
  está em Cordel, e no outro deck de arte (com a raça Egípcia) quando você está num (G1); o bot acompanha a sua troca no meio da partida
  (G2); o replay com as aparências gravadas, e a partida sem `looks` em Cordel (G3, que tira a F4 da fatia 1); o tutorial e o online em
  Cordel até a fatia 3 (G4); os 8 Minor da fatia 1 nesta fatia (G5, que muda a `Ruling:` do pacote que falha: uma nova montagem tenta de
  novo); o verso do momento pelo deck de quem jogou (G6); o portão relativo da medição (G7); a execução tarefa por tarefa, com um revisor no
  fim (G8).
- **A execução é em outra sessão do Claude Code**, a partir da Task 0, na branch `feat/decks-fatia-2`. Nada de código nesta.
- **[I] A Devastação no celular:** ele não respondeu à recomendação do bloco curto. "Como está" vale para o plano, cuja G7 cobre o caso: sem
  a ordem de consertar antes, a fatia 2 segue com o portão relativo (a arte não perde para o Cordel mais do que já perde na `main`). O
  conserto continua esperando a decisão dele, no `estado.md`; não foi rotulado como aprovado nem como recusado.

---

## 2026-11-11 (3): o plano da fatia 1 aprovado; a execução é no Claude Code; a arte não pode amarrar

Perguntado "aprova o plano com as escolhas F1 a F7 como recomendadas?", ele respondeu:

> aprovado. não implemente nada ainda. apenas gere planos, specs e atualize a memória e arquivos persistentes se tiver finalizado a
> solicitação desta sessão. a implementação será feita no claude code, não aqui no chat. um dúvida sincera minha: Estes esboços de desenho
> que vc está fazendo serão melhorados por você? esses assets (decks com imagens) ficarão salvos localmente e poderão ser enviadas
> futuramente pra ferramentas de IA exclusiva de desenho e arte para melhoria visual? isso seria importante porque não ficaria amarrado a você

**Leitura:**
- O plano `docs/superpowers/plans/2026-11-11-decks-fatia-1.md` está aprovado com as F1 a F7 como recomendadas. **Ninguém implementa pela
  conversa do app:** a execução é no Claude Code local (com o Opus 5.5, como ele pediu no começo), a partir da Task 0.
- **Requisito novo, dele:** a arte tem de poder sair daqui para uma ferramenta de IA de desenho (ou um ilustrador) sem depender de quem a
  fez. Resposta dada: os SVG e os WebP já são arquivos comuns no repositório; o que faltava era o que acompanha a arte, e virou
  `docs/superpowers/specs/2026-11-11-biblia-de-arte.md` (o contrato de cada arquivo, a descrição de cada carta, os pedidos prontos) e a
  seção nova do `packages/web/art/LEIAME.md`.
- Dito a ele, sem enfeite: o Claude pode seguir retocando o vetor (as mais fracas: Urso, Cervo Branco, Beija-flor), mas não chega ao
  realismo pintado que ele pediu; esse salto é da ferramenta de desenho ou do ilustrador, como combinado em 2026-11-10 (2), resposta 4.
- Achado ao conferir os arquivos: os gravados pela conversa do app levam uma credencial de conteúdo (C2PA) embutida, que diz que o Claude
  forneceu o arquivo. É metadado, sem dado pessoal, e pesa cerca de 6 KB por WebP; os pesos da §5 da spec foram corrigidos para os do
  disco (182, 234 e 108 KB).
- **[I]** Os planos das fatias 2 (o dono por lado) e 3 (o online) **não** foram escritos: dependem do código que a fatia 1 deixar, e o
  costume do projeto é um plano por fatia, aprovado antes da execução. Ficam para depois da fatia 1.

---

## 2026-11-11 (2): a spec dos decks e raças aceita, e o plano da fatia 1

Perguntado "a spec está aprovada como está, ou há algo a mudar antes de eu escrever o plano da fatia 1 para o Opus?", com o aviso de que
as oito escolhas de quem escreveu estão na §13 da spec, ele respondeu:

> ok, pode escrever o plano

**Leitura:**
- A spec `docs/superpowers/specs/2026-11-10-decks-e-racas-design.md` vale como está, com as oito escolhas da §13.
- **[I]** Ele não disse com essas palavras que leu o arquivo: respondeu à pergunta sem pedir mudança. As escolhas da §13 continuam
  marcadas **[I]** na spec, para conferir no playtest.
- O plano da fatia 1 (a carta com arte e o seletor, no treino) é `docs/superpowers/plans/2026-11-11-decks-fatia-1.md`, com sete escolhas
  (F1 a F7) para ele aprovar antes da execução. Nada de código antes. A execução é pelo Opus 5.5, no Claude Code local (o pedido original
  dele: "implementação com modelos mais baratos [opus 5.5]").

---

## 2026-11-11 (1): o deck Celestial aprovado como arte provisória

Depois da entrega da spec dos decks e raças (2026-11-10 (2)), avisado de que o passo seguinte era ele ler o arquivo enquanto o deck
Celestial era desenhado, ele respondeu "ok". Mostradas as nove cartas (Borboleta, Beija-flor, Cervo Branco, Unicórnio, Pégaso, Leão
Alado, Águia Gigante, Baleia Celeste e Arcanjo) e perguntado "o Celestial serve como arte provisória?", ele respondeu:

> sim, aprovado. prossiga

**Leitura:**
- Os três decks (Cordel, Bestiário, Celestial) e a raça Egípcia têm a arte provisória aprovada. Ele foi avisado de que o Pégaso e o
  Arcanjo têm o fundo claro (o número depende mais da sombra) e de que o Beija-flor e o Cervo Branco são as mais fracas, e aprovou assim.
- **[I]** "prossiga" vale para pôr a arte no repositório (as origens em `packages/web/art/`, os WebP em `packages/web/src/looks/`, spec
  §5), o que foi feito, sem commit. **Não vale** como leitura da spec: ele ainda não disse que leu o arquivo, e o plano da fatia 1 espera
  por isso.

---

## 2026-11-10 (2): decks e raças do Coringa (o brainstorming inteiro)

Pedido do autor, numa conversa do app (outra conta; a pasta do repositório estava ligada, sem shell: nada foi commitado por lá):

> As cartas numéricas passarão a ser representadas por ilustrações de monstros ou seres fantásticos, seguindo uma progressão de raridade
> visual, sem qualquer indicação textual de raridade na própria carta. […] Manter característica /identidade de carta de baralho com
> naipe a amostra, pois futuramente este jogo será publicado no Steam e esse será um dos diferenciais. […] A referência que tenho como
> preferencia das artes é Dark Fantasy, Celestial Fantasy, Mythic Fantasy; […] Como possibilidade futura de monetização, pretendo
> disponibilizar decks temáticos para venda na loja do jogo (Store). […] Uma possibilidade seria vincular a aparência das cartas
> especiais à raça do Coringa. […] Caso seja necessário utilizar alguma biblioteca, ferramenta ou serviço externo […] solicite minha
> autorização para realizar a configuração e a instalação.

As respostas dele, na ordem (a pergunta resumida, depois o texto dele):

1. Como a fantasia convive com o cordel: escolheu **"Decks são skins"** (o baralho atual vira o deck Cordel; mesa, placar e cenas ficam).
2. Sobre o rascunho 1 (três cartas em SVG, com uma plaquinha de papel para o valor e o naipe):
   > Quero outras sugestões de artes com mais detalhes e realismo. O número e naipes deve ser incorporados ao background da carta mas se
   > prejudicar a leitura. exemplo o fundo é azul escuro e o número é dourado. o exemplo que dei da vespa e dragão são meramente
   > ilustrativa. fica livre a sua criatividade.

   E a tabela das faixas: 2–3 "Criaturas menores, anatomia simples"; 4–5 "Criaturas maiores, formas mais elaboradas"; 6–7 "Seres
   ancestrais, poderes sobrenaturais"; 8–9 "Criaturas colossais e extraordinárias"; 10 "Entidade única, visual quase divino".
3. Sobre o rascunho 2 (cinco cartas, o número e o naipe sobre a arte):
   > Arte não aprovada. Ficou ok: Número e naipe: direto sobre a arte, no metal de cada carta com visual perceptível de progressão de
   > raridade ficou boa. a aura em volta da carta de acordo com a raridade também ficou boa. a cor do naipe deve ser a mesma do número. em
   > jogo o número pode ser 10% menor; Vc criou um ser na carta 10 muito fantasioso e esquisito até de imaginar. seja mais intuitivo na arte.
4. Como seguir com a arte, já que o vetor não chega ao realismo pedido: escolheu **"SVG provisório, pintura depois"**.
5. "Este nível serve como arte provisória?" (rascunho 3: Morcego, Fênix, Dragão Ancestral): > sim
6. Quantos decks no menu de testes: > pode fazer mais 1 apenas. não precisa ser 3 decks. E depois, corrigindo:
   > talvez me expressei errado, peço desculpas. quero 2 decks customizados + 1 padrão que é o atual.

   O tema do segundo customizado: escolheu **"Celestial"** (Borboleta, Beija-flor, Cervo Branco, Unicórnio, Pégaso, Leão Alado, Águia
   Gigante, Baleia Celeste e Arcanjo).
7. As especiais pertencem à raça ou ao deck: escolheu **"Raça separada do deck"** (nos testes: Bufão de cordel e mais uma, com o Cordel
   travado no Bufão).
8. Sobre as especiais desenhadas como personagens (raça Morto-vivo):
   > cartas especiais poderiam ser representadas por artefatos lendários de acordo com a raça do coringa. se o coringa for um anubis os
   > artefatos serão da raça egípcia e assim por diante.

   E sobre os artefatos egípcios, com a regra "J é a arma, Q é a proteção, K é a insígnia de realeza, A é o objeto da trapaça, e o
   Selvagem é o Coringa": > sim, aprovado. prossiga
9. O que o oponente vê no online:
   > deve ser possível o oponente ver as minhas cartas do meu lado da mesa e eu posso ver o deck dele equipados no lado da mesa dele. o
   > mesmo para raça do coringa. no cemitério eu vejo meu deck e ele ver o deck dele. se não for assim a monetização e venda de deck e
   > raças não farão sentido no futuro quando eu publicar no steam.
10. "Aprova o design e a Cinzel?" (o desenho em seis partes e a dependência `@fontsource/cinzel`): > Sim ok. prossiga

**Leitura:**
- Três decks no menu: **Cordel** (o padrão, como está), **Bestiário** (2 Morcego, 3 Aranha, 4 Lobo, 5 Urso, 6 Grifo, 7 Fênix, 8 Hidra,
  9 Kraken, 10 Dragão Ancestral) e **Celestial** (a lista da resposta 6). Duas raças: **Bufão** (as especiais de cordel de hoje) e
  **Egípcia** (K Máscara do Faraó, J Khopesh de Rá, Q Escudo de Hórus, A Adaga de Set, Selvagem Coringa Anúbis).
- A arte em SVG é **provisória**, para os testes; a final, pintada (modelo de imagem ou ilustrador), entra depois no mesmo formato.
  Aprovados por ele como provisórios: as três cartas do rascunho 3 e os cinco artefatos egípcios. **Ele não viu** as outras seis do
  Bestiário uma a uma (foram mostradas juntas, sem resposta sobre elas), nem o verso, nem o retrato do Anúbis; o deck Celestial tem a
  lista aprovada e a arte por desenhar.
- O número e o naipe ficam sobre a arte, **os dois na mesma cor de metal** da carta, o número 10% menor em jogo que no rascunho 2; a
  moldura e a aura crescem com a faixa (2–3, 4–5, 6–7, 8–9, 10), sem texto de raridade.
- Cada lado da mesa mostra o deck e a raça do **dono daquele lado**; o cemitério (e o monte) mostra os de **quem olha**. Isso pede a
  aparência no protocolo e no servidor.
- Autorizada a dependência `@fontsource/cinzel` (SIL OFL).
- **[I]** As seis cenas especiais seguem em cordel nesta fase (ele leu isso duas vezes e não objetou); a loja, a conferência de posse e a
  carta ampliada ficam fora.
- **[I]** As raças continuam duas: a correção da resposta 6 falou de decks.
- A spec: `docs/superpowers/specs/2026-11-10-decks-e-racas-design.md`. Ele aprovou o desenho pela conversa e **ainda não leu o arquivo**.

---

## 2026-11-10 (1): a mesa com as duas auras grandes fica sem medir

Perguntado "A mesa com as duas auras grandes fervendo juntas (a do retrato e a dos 4 J) nunca foi medida, e a mesa mais cheia que medi
ficou em 50 quadros/s cravado no PC. Você aceita assim, ou quer que eu grave uma partida com essa mesa para medir?", ele respondeu:

> Aceito.

**Leitura:** o bloco C segue para o merge com a medição como está (`notas/medicao-bloco-c.md`): a mesa mais cheia do plano a 50 e 55
quadros/s, os 4 J sozinhos a 53 e 55, sem gravar uma partida nova com os 4 J armados e a sequência ≥ 5 juntos.

---

## 2026-11-08 (2): o plano do bloco C aprovado

Perguntado "Aprova o plano do bloco C com as escolhas C1 a C9?", sobre `docs/superpowers/plans/2026-11-08-playtest-bloco-c.md`, ele escolheu:

> Aprovo como está

**Leitura:**
- As nove escolhas valem como recomendadas:
  - C1: a sequência no `InitiativeDecision` (`streak`), `STATE_SCHEMA` 6, o `PROTOCOL_VERSION` igual, e a frase da spec §5.2 corrigida;
  - C2: o selo a partir de 2, a aura a partir de 3;
  - C3: a aura muda na batida da decisão, com o sopro na troca de mão, dos dois lados;
  - C4: um relógio e um agendador de raios só, com a saída das formas paradas se a medição não passar;
  - C5: os brilhos desenhados, só com opacidade;
  - C6: os níveis pela config do motor;
  - C7: a liderança pelos totais mostrados, ninguém no empate, a troca no pouso;
  - C8: o histórico igual e a sequência para o leitor de tela;
  - C9: a execução aqui, tarefa por tarefa, na branch `feat/playtest-bloco-c`, teste primeiro, com um revisor novo num subagente no fim.

---

## 2026-11-08 (1): o plano do bloco C

Perguntado "Escrevo o plano do bloco C agora?", depois da entrega do bloco B (o golpe final na `main`, `792bd62`), ele escolheu:

> Sim, escreva

**Leitura:**
- O plano do **bloco C** (pontos 10, 11 e 13 da spec do playtest, §5: os bônus em escala, a aura da iniciativa, a espada e o escudo de quem
  lidera) é escrito para ele aprovar antes da execução, como nos blocos A, B e E. Nada de código antes.
- **[I]** Ele não jogou o bloco B antes de pedir o plano: a conferência do golpe final continua na lista dele.

---

## 2026-11-07 (3): o plano do bloco B aprovado

Perguntado "Aprova o plano do bloco B com as escolhas B1 a B6?", sobre `docs/superpowers/plans/2026-11-07-playtest-bloco-b.md`, ele escolheu:

> Aprovo como está

**Leitura:**
- As seis escolhas valem como recomendadas: B1 (sem folga no relógio: o `SCENE_MS` e o servidor não mudam, e a frase da spec §4 é
  corrigida), B2 (o retrato racha em toda derrota pela vida; a W.O. e o abandono não), B3 (a cena de 2,4 s, com o carimbo comum de 1,5 s),
  B4 (a inversão de 600 ms, a regra comum), B5 (a faixa e o som do fim depois da cena, como na Exódia) e B6 (a execução aqui, tarefa por
  tarefa, na branch `feat/playtest-bloco-b`, teste primeiro, com um revisor novo num subagente lendo a branch inteira no fim).

---

## 2026-11-07 (2): as placas aprovadas, e o plano do bloco B

Depois da entrega da placa do momento da Guarda (2026-11-07 (1)), sem pergunta pendente, ele escreveu:

> aprovado, prossiga.

**Leitura:**
- **[I]** "aprovado" vale para o que foi entregue nas placas em 2026-11-06 e 07, como a mensagem descreveu (as frases e os casos em que
  elas aparecem). Ele não as viu jogando: a conferência no playtest continua na lista dele.
- **[I]** "prossiga" é o próximo da fila (`decisoes.md` 2026-11-03 (4)): o plano do **bloco B** (ponto 15, o golpe final, spec do playtest
  §4), escrito para ele aprovar antes da execução, como nos blocos A e E. O deploy e o playtest continuam com ele.

---

## 2026-11-07 (1): a placa do momento da Guarda com a linha do quinto caso

Perguntado "Aplico a mesma linha na placa do momento da Guarda?", depois de saber que a placa do momento em que o oponente põe K na Guarda
("com 2 K, a Defesa dele que cai o cura") tem a mesma imprecisão do quinto caso (no golpe comum seguinte, um K absorve, sobra 1 e aquele
golpe não cura; `diario.md` 2026-11-06 (1)), ele escolheu:

> Sim, aplique

**Leitura:**
- Com exatamente 2 K (o mínimo da cura, `config.defenseHealGuard`), a consequência da placa do momento passa a ser a mesma linha da placa
  de estado: "com 2 K depois do golpe, a Defesa dele que cai vira vida".
- **[I]** Com 3 K fica "com 3 K, a Defesa dele que cai o cura": o golpe que um K absorve deixa 2 e cura, a frase é verdadeira, e ele
  aprovou corrigir a imprecisão, não reescrever o caso que funciona.
- **[I]** O caso do seu Ataque Absoluto armado ("o seu Ataque Absoluto quebra todos os K") já estava certo e não muda.

---

## 2026-11-06 (1): o quinto caso de placa, as duas propostas aplicadas

Perguntado "Aplico as duas propostas do quinto caso de placa antes do deploy?", depois de ver na lista do que falta para a produção que
a placa "Cura passiva" ("a Defesa dele que cai vira vida") é o único texto que o motor contradiz (`estado.md` 2026-11-04, "Esperando o
autor"; `diario.md` 2026-11-04 (1)), ele escolheu:

> Sim, aplique

**Leitura:**
- **Contra o Ataque Absoluto armado do outro** (e sem o Reflect de quem tem a Guarda, que seguraria o golpe com os K inteiros), a placa
  troca de linha como nas outras quatro: "o Ataque Absoluto dele quebra os K antes da cura" (no seu campo) / "o seu Ataque Absoluto
  quebra os K antes da cura" (no dele). São as frases que ele viu.
- **Com 2 K na Guarda,** a linha de sempre fica mais clara: "com 2 K depois do golpe, a sua Defesa que cai vira vida" / "com 2 K depois
  do golpe, a Defesa dele que cai vira vida". **[I]** Ele viu "com 2 K depois do golpe, a Defesa que cai vira vida"; o "sua" e o "dele"
  seguem o lado de quem vê, como na linha de sempre. **[I]** Só com exatamente 2 K (o mínimo da cura, `config.defenseHealGuard`): com 3 K,
  o golpe que um K absorve deixa 2 e cura, e a linha de sempre é verdadeira; "com 2 K" ali confundiria quem tem 3.
- **[I]** O Absoluto vem antes do caso de 2 K: ele quebra a Guarda inteira, tenha ela 2 ou 3 K.

---

## 2026-11-04 (1): os quatro textos de placa que o motor contradiz

Perguntado "Corrijo os quatro textos de placa que o motor contradiz em casos de borda?", depois de ver a lista na mensagem de entrega do
bloco A ("imune até o golpe dele", "quebra todos os K", "o K absorve o próximo golpe inteiro" e "o próximo golpe volta para ele", cada um
com o caso em que o motor faz outra coisa; `diario.md` 2026-11-03 (6)), ele escolheu:

> Corrija os quatro

**Leitura:**
- **[I]** O texto de sempre fica como ele aprovou na spec §3; só no caso de borda a placa troca de linha, lida da mesa como o motor
  decide o golpe (`previewBetween`: o Reflect antes de tudo, depois a Defesa Absoluta, que só o Ataque Absoluto fura):
  - Defesa Absoluta, com o Ataque Absoluto do outro armado (e sem o seu Reflect): "o Ataque Absoluto dele fura a imunidade" / "o seu
    Ataque Absoluto fura a imunidade";
  - Ataque Absoluto armado, com o Reflect do alvo ativo: "o Reflect dele segura o seu golpe" / "o seu Reflect segura o golpe dele";
  - Reflect, com quem ataca sob Defesa Absoluta: "segura o próximo golpe dele, sem devolver" / "segura o seu próximo golpe, sem
    devolver";
  - a placa do momento do K, com o seu Ataque Absoluto armado (e sem o Reflect dele): "o seu Ataque Absoluto quebra todos os K"; fora
    disso, "o K absorve um golpe inteiro" (sem o "próximo", que também falhava com a Defesa Absoluta dele no caminho).
- **[I]** As frases novas são de quem escreveu, e ele ainda não as viu: conferir no playtest.

---

## 2026-11-03 (6): o plano do bloco E aprovado, com 15 s na janela

Ao plano `docs/superpowers/plans/2026-11-03-ressurreicao-quadra.md` (as escolhas da seção "Escolhas minhas" e a pergunta do prazo
online da janela, 15 s recomendado ou 10 s):

> Aprovo, 15 s

**Leitura:**
- O plano vale como está, com as 9 escolhas à vista dele: a chave `resurrectOnQuad` na config, a janela só com jogada, o jogador na
  janela até passar ou não ter mais jogada, o tempo esgotado que guarda (sem estouro), a janela também depois do 1º Equipar, a troca
  saindo como no Roubo, a troca sob Defesa Absoluta, as especiais paradas na janela e os bots que só ressuscitam sem piorar a mesa.
- **O prazo online da janela é de 15 s por jogador** (`TIMERS.resurrectionMs`), e a spec das regras §1.12 passa a dizer isso.
- **[I]** "Aprovo" responde também à forma de execução, que a mensagem não perguntou: a execução é desta sessão, tarefa por tarefa, com
  teste primeiro, como nas fatias.

---

## 2026-11-03 (5): o plano do bloco A aprovado

Perguntado "Aprova o plano do bloco A, com as escolhas A1 a A9?", sobre `docs/superpowers/plans/2026-11-03-playtest-bloco-a.md`, ele
escolheu:

> Aprovo como está

**Leitura:**
- As nove escolhas valem como recomendadas: A1 (a folga do servidor sempre cheia), A2 e A9 (a) (online, quem joga também espera o
  momento do outro, e a folga vale para os dois), A3 (o véu pela trava de flash), A4 (a placa fora do leitor de tela, como as faixas), A5
  (o total do motor na consequência), A6 (o Reflect fica na zona dele), A7 (a primeira cura da partida, de qualquer lado) e A8 (a
  execução aqui, tarefa por tarefa, na branch `feat/playtest-bloco-a`, com um revisor novo no fim).
- **[I]** Ele não respondeu à leitura de apagar sessões terminadas sem perguntar (2026-11-03 (4), "Sessões"): ela segue como está,
  e a próxima exclusão é anunciada a ele antes.

---

## 2026-11-03 (4): as respostas às 8 perguntas do desenho; a regra do 16

Às 8 perguntas da §9 do rascunho (`docs/superpowers/specs/2026-11-03-playtest-design.md`), com as recomendações que ele viu na
mensagem de entrega:

> 1. não aprovado. ao fazer a quadra o usuário deve ter opção de usar ressurreição antes do ataque, se as fileiras estiverem cheias, a última carta vai para o cemitério, desde que a última carta não seja uma carta da quadra formada, daí não é possível descarta-la.
> 2. ok.
> 3. ok.
> 4. não aprovado. não exibir texto, apenas uma aura nas cartas já é o suficiente.
> 5. ok.
> 6. ok.
> 7. ok.
> 8. ok aprovada. prossiga.
>
> Não deve ficar sub sessões pendentes, se a sessão do "Online: Equipar vazio não pode coretar o golpe final" estiver finalizada, apague a sessão.

Perguntado em seguida se, com as duas fileiras cheias, a troca da última carta vale só no instante da quadra ou também na Ressurreição
usada depois, na fase principal, ele escolheu a opção **"Também depois"**, cujo texto dizia: "Com as duas fileiras cheias, a Ressurreição
usada mais tarde também manda a última carta ao cemitério, com a mesma proteção: carta da quadra não sai."

**Leitura:**
- **Fatia 5 aprovada:** o sub-projeto 6 fecha.
- **Aprovados como recomendados:** a ordem dos blocos (A: 1, 2, 6 e 9; B: 15; C: 10, 11 e 13; D: 5 e 14; o E, o 16, em paralelo numa
  sessão própria); a variante A nos pontos 1, 2, 5, 14 e 15; a espada e o escudo comparando Ataque com Ataque e Defesa com Defesa; a aura
  da iniciativa contada pelo motor (as rodadas de Ataque seguidas, apagando quando a iniciativa troca; as salas online abertas fecham no
  deploy); o momento da especial do oponente estendendo o prazo online da decisão.
- **"prossiga":** o rascunho vira spec com as respostas, e o plano do bloco A é escrito para ele aprovar antes da execução, como nas
  fatias. **[I]** As escolhas da §10 do rascunho que ele não comentou ficam na spec como escolhas minhas, à vista dele; nenhuma foi
  recusada.
- **Ponto 4 (os 3 K):** nenhum texto. **[I]** Os 3 K na Guarda ganham só a aura (a brasa vermelha), nos dois campos (a Guarda é
  pública); a coroa tracejada do protótipo também sai, porque ele disse "apenas uma aura nas cartas". O resto da escada do ponto 10 fica.
- **A regra do 16** (substitui a §7.2 do rascunho):
  - **Quando:** ao formar a quadra, o dono pode usar a Ressurreição dela antes do ataque. **[I]** Para a quadra da revelação do Equipar,
    é uma janela logo depois da revelação, antes da escolha da ordem do Ataque. A quadra que nasce na fase principal (pelo Roubo ou pela
    própria Ressurreição) já está no turno do dono, antes do ataque dele: ali a Ressurreição já vale, como hoje.
  - **Opcional** ("deve ter opção"): **[I]** quem não usa guarda a Ressurreição, que segue valendo como hoje (na fase principal, enquanto
    a quadra existir, com a garantia de 3 rodadas).
  - **Iniciativa:** com os dois formando quadra na mesma revelação, quem tem a iniciativa decide primeiro (o "respeitando obviamente a
    iniciativa" do ponto 16 original); **[I]** o outro decide vendo a jogada dele.
  - **Fileiras cheias:** a última carta vai ao cemitério e a ressuscitada entra no lugar dela. **[I]** "As fileiras cheias" são as duas,
    como na troca do Equipar (spec das regras §1.4): com vaga numa delas, a carta entra no fim da que tem vaga, como hoje.
  - **A proteção da quadra:** a última carta que é da quadra não sai. **[I]** "A última" é a do fim da fileira escolhida: se a de uma
    fileira é da quadra, a ressuscitada só pode ir para a outra; se as duas são, a Ressurreição não pode ser usada naquele instante e
    fica guardada. **[I]** "Da quadra" é toda numérica da fileira com o valor de uma quadra que está nela (com 5 iguais, as 5 são a
    quadra, como na regra das 8 iguais), não só a quadra que acabou de se formar: a troca nunca desfaz uma quadra.
  - **Também depois:** a troca, com a mesma proteção, vale em toda Ressurreição com as duas fileiras cheias, também na fase principal.
  - **[I] A carta que sai cura** se era da Defesa com 2 K na Guarda: é a regra geral da cura passiva (toda numérica da própria Defesa que
    vai ao cemitério cura; a troca do Equipar e o Roubo já curam assim), não uma regra nova.
  - **[I] Em cadeia:** a ressuscitada que forma outra quadra dá outra Ressurreição, que pode ser usada no mesmo instante (na fase
    principal já é assim). **[I]** A carta que sai não pode ser a ressuscitada na mesma jogada: escolhe-se do cemitério de antes da troca.
- **Sessões:** a do online terminou com o trabalho na `main` (`4f7621e`) e o worktree limpo, e foi apagada. **[I]** Vale daqui em diante:
  sessão que terminou o trabalho dela e teve o resultado conferido sai, sem esperar ele pedir (a do bloco E também).

---

## 2026-11-03 (3): seguir no desenho sozinho por algumas horas

Perguntado se o bloco de desenho podia começar, combinando a ordem dos pontos com ele:

> sim, vamos. Irei me abster por algumas horas portanto peço-lhe que faça e adiante o máximo que puder tudo que não necessita de minha aprovação. reserve para o final as questões que dependem de mim para que assim que eu retornar, responda e dê prosseguimento. autorizo a você prosseguir mantendo o altíssimo nível para este jogo que será vencedor de jogo indie haha.

**Leitura:**
- **[I]** O que não precisa dele: levantar o código de cada ponto, medir no simulador o que a regra nova (ponto 16) mudaria, montar o
  protótipo clicável dos pontos visuais e escrever um **rascunho** do desenho com as recomendações. Tudo marcado como rascunho: nada
  disso está aprovado, e nenhum código do jogo (`packages/*/src`) muda antes da aprovação dele (regra 3 da memória; o portão do
  brainstorming).
- **[I]** A ordem dos pontos, as escolhas de regra do 16 e as escolhas de gosto entre as variantes do protótipo são dele: ficam numa
  lista única no fim, a mais importante em cima.

---

## 2026-11-03 (2): o ponto 17 era a Armadilha; o 18 sem o vermelho

Perguntado se uma Armadilha do Bot tinha quebrado um J dele antes do golpe sem cena:

> sim, houve armadilha, foi um engano meu. está ok. ignore o ponto 17. em relação ao ponto 18 a cor vermelha com bordas ficou estranha. no lugar da cor vermelha deixa a cor padrão mesmo, mantendo as animações. a cor dourada mantém para subida mas reduza um pouco a espessura da borda pois está muito grossa.

**Leitura:**
- **Ponto 17 fechado:** a regra fica como está (a Armadilha na janela de reação desarma o Ataque Absoluto, e não há cena). **[I]** O
  aviso de que o Ataque Absoluto desarmou não foi pedido; se vier, é parte do ponto 1 (a jogada especial do Bot legível).
- **[I]** O conserto do Equipar vazio colado ao golpe (`09fc360`) fica: é um defeito de verdade, achado no caminho, e ele mesmo abriu
  a sessão do conserto online.
- **Ponto 18:** o total que desce fica na cor padrão (tinta), sem contorno, e mantém a animação (encolhe uma vez). O que sobe segue em
  ouro, com o contorno escuro mais fino. **[I]** A sombra de carimbo embaixo também afina, porque soma com o contorno na espessura que
  ele viu.

---

## 2026-11-03 (1): os pontos 16, 17 e 18 do playtest

Depois da entrega da fatia 5 na `main` (`6759914`), que pedia que ele jogasse:

> ok, prossiga.
>
> pontos novos para registrar:
>
> 16. no instante em que forma a quadra deve ser possível usar ressurreição, respeitando obviamente a iniciativa. se as fileiras estiverem cheias, a carta ressuscitada substitui a última da fileira (de ataque ou defesa).
> 17. ataque absoluto não está exibindo a cinemática. revisar, corrigir e conferir.
>
> 18. melhoria: a cor do valor de ataque e defesa quando aumentados estão muito simples e devem ser visualmente melhor trabalhados, a cor quando sobe pode continuar sendo dourada com bordas escuras e quando desce deve ser vermelhas com bordas escuras.

**Leitura:**
- **[I]** "prossiga" é o próximo passo do `estado.md`: o desenho dos pontos que ficaram para depois da fatia 5, com protótipo. Ele não
  disse que a fatia 5 está aprovada; ele jogou e mandou os pontos novos.
- **Ponto 17** é defeito: entra direto, com teste e foto, antes do desenho.
- **[I] Ponto 18** é direto, como o 12 de que ele nasce: o total que sobe fica dourado com contorno escuro, e o que desce fica vermelho
  com contorno escuro. Ele só falou da cor; o tamanho que cresce na subida (ponto 12) fica.
- **[I] Ponto 16 muda regra do motor** (hoje a Ressurreição só vale na fase principal de um turno seu, e só numa fileira com espaço:
  spec das regras §1.8). Vai para o desenho, com perguntas antes da spec: em que momento do Equipar ela vale, o que "respeitando a
  iniciativa" decide quando os dois formam quadra, o que acontece com a carta substituída, e se ela continua valendo depois, na fase
  principal. Mudar a regra muda partidas de referência: sobe `RULES_VERSION` e remede o portão do Difícil.

---

## 2026-11-02 (10): o ponto 15 do playtest

Depois do corte pelo limite de uso, no meio da Task 9 da fatia 5:

> ok, prossiga.
>
> Ponto para incluir na lista de 14 itens que eu enviei.
>
> 15. se o ataque comum for o ataque final, deve haver uma animação cinematic curta do último ataque da partida para dar mais empolgação ao player vitorioso.

**Leitura:**
- "prossiga" é terminar a fatia 5 (a Task 9: a medição de depois, o portão, a CI, a revisão e o fast-forward).
- **[I]** O ponto 15 é de desenho, como os nove de 2026-11-02 (9) que ficaram para depois da fatia 5: entra no mesmo brainstorming, com protótipo, e não nesta fatia. Ele não disse onde encaixar.
- **[I]** "Ataque comum final" é o golpe que derruba a vida a zero (`GameOver` por vida), sem cena especial no mesmo passo. A Exódia e o Ataque Absoluto que encerram já têm cena.

---

## 2026-11-02 (9): o plano da fatia 5 aprovado, e 14 pontos do playtest

À entrega do plano (`docs/superpowers/plans/2026-11-02-direcao-visual-fatia-5.md`), com as escolhas E1 a E9 listadas para ele:

> Aprovado, execute.
>
> Pontos que observei ao testar o jogo jogando:
>
> 1. Fico perdido quando o oponente usa armadilhas, K, J, Q (cartas especiais no geral). Sou limitado apenas ao som "genérico" e ao log de histórico para entender o que aconteceu. Seria interessante enriquecer a experiências de jogar cartas especiais, afinal são especiais, dando assim mais profundidade e alma pro jogo. Deixar tão bom ao ponto do player não precisar ficar olhando o histórico de jogadas para saber o que aconteceu. Isso serve para os dois lados.
> 2. Cartas especiais em mãos que estão bloqueadas no momento da jogada devem ser exibidas de forma em que o usuário entenda que no momento não podem ser usadas, pois as vezes confunde se pode usar ou não. As vezes nem é o momento de usar certas cartas especiais mas fico clicando porque a carta está sendo exibida normal. deve enriquecer este detalhe.
> 3. as vezes arrasto o mouse e seleciono textos. isso deve ser bloqueado no jogo.
> 4. evite exibir o texto "Ameaça de bot" acima do botão atacar, pois é o player quem deve observar esses detalhes do jogo e pensar na melhor estratégia.
> 5. botão de atacar deve ter identidade e personalidade. o botão é simples. Isso serve para todos os botões clicáveis no fluxo de jogadas (até os botões desfazer e recomeçar).
> 6. avisos na mesa de cura passiva, reflect, ressurreição devem ser enriquecidos visualmente. está muito simples.
> 7. remova o contador com barra de regresso que é exibido abaixo do botão "Atacar primeiro" e "Atacar segundo".
> 8. substitua a palavra Buff por outra mais apropriada para jogadores leigos.
> 9. cura passiva ocorre e eu não sei o por que fui curado. talvez um efeito de cartas que vão para o cemitério virando hp e indo pro coringa quando duplo K está ativado. Pense na melhor animação se houver.
> 10. enriquecer o detalhe deixando mais empolgante a medida que o player adicionar cartas de buffs na mesa. (1 J equipado = nenhum efeito, 2 J equipados, as cartas tem um efeito indicando mais poder, 3 J equipados, cartas com efeitos mais poderosos, tipo faícas de raios). isso serve para todas as cartas de buffs equipados. manter a coerência.
> 11. O Player que estiver com Iniciativa 3 rodadas seguidas, o avatar do coringa deve ter uma aura minima de poder, quando tiver 5 rodadas uma aura mais forte, e quando bater 10 rodadas seguidas, deve ter uma super aura de poder - referência de dragon ball.
> 12. quando cartas numéricas forem inseridas nas fileiras, valores de ataque e defesa devem exibir uma micro animação e aumento de tamanho indicando que o ataque ou a defesa aumentaram de valor.
> 13. O Player que tiver o ataque maior, o ícone de espada deve ter uma áura dourada, quase como as são exibidas nas cartas quando completam quadra. O mesmo para a defesa e o ícone de escudo.
> 14. deixar o monte e o cemitério mais centralizado. deixar cemitério com visual mais rico e com mais identidade.

Perguntado como encaixar os pontos, que palavra entra no lugar de "Buff" e o que acontece com a ordem automática sem a barra, ele escolheu:
- "Fatia 5 + diretos": a fatia 5 como aprovada, com uma tarefa a mais para os pontos diretos (3, 4, 7, 8 e 12); os outros nove (1, 2, 5, 6, 9, 10, 11, 13 e 14) num desenho novo, com protótipo, logo depois;
- "Bônus": "Bônus de ataque" (J) e "Bônus de defesa" (Q);
- "Tirar o automático": sai a barra e sai a escolha automática da ordem; online vale o prazo do servidor.

**Leitura:**
- O plano está aprovado como foi entregue, com as recomendações de E1 a E9. **[I]** Vale até o fast-forward na `main` com as duas CI verdes, como nas fatias anteriores.
- A tarefa dos pontos diretos entra no plano como Task 9, antes da Task 8 (o E2E e a medição a cobrem).
- **[I] Ponto 3:** sem seleção de texto na mesa (o palco e a mão). Os campos de texto, os diálogos de regras e o histórico seguem selecionáveis.
- **[I] Ponto 4:** sai a "Ameaça de X" acima do Atacar e também a "ameaça de X cai de A para B" da prévia do alvo, pelo mesmo motivo. A prévia do seu próprio ataque fica.
- **[I] Ponto 8:** só o texto muda. Os identificadores (`BuffPlayed`, `attackBuffs`...) ficam, como manda a regra de idioma do repositório. O plural é "Bônus de ataque".
- **[I] Ponto 12:** o total da fileira cresce e assenta quando sobe, no pouso da carta que o fez subir. Pela coerência que ele pediu no ponto 10, vale também quando um J ou um Q sobe o total, não só uma numérica.
- **[I] Ponto 1 e a E3:** a queda simples da carta do Bot (E3) segue nesta fatia como base. O desenho novo deve deixar a jogada especial do Bot legível sem o histórico, e pode trocar essa queda.
- **[I]** Os nove pontos de desenho não foram desenhados nem aprovados: viram brainstorming e protótipo depois da fatia 5.

---

## 2026-11-02 (8): a outra conta assume a fatia 5

Na outra conta, com a passagem pronta na `main`:

> Siga a regra 1 do CLAUDE.md: ache o estado.md mais novo e continue do próximo passo (o plano da fatia 5). [...] a passagem está pronta na main, você consegue continuar só com o repositório. Não há trabalho pela metade nem branch sem mesclar da outra conta. Vamos prosseguir

**Leitura:**
- O próximo passo do `estado.md`: escrever o plano da fatia 5, entregar com as escolhas listadas e só escrever código depois do ok dele.
- **[I]** O plano é entregue em `docs/superpowers/plans/2026-11-02-direcao-visual-fatia-5.md`, com as escolhas E1 a E9. Nenhuma delas foi aprovada ainda.

---

## 2026-11-02 (7): guardar o script de medição

Perguntado se o script de medição das cenas, que era temporário, deveria ficar no repositório:

> Sim, guarde

**Leitura:** ele fica em `packages/web/e2e/medir-cena.ts`, fora do `pnpm e2e` e da CI. **[I]** Os rascunhos 1 a 4 do protótipo seguem fora do git (`.superpowers/brainstorm/`), como recomendado: ele não pediu para guardá-los, e o aprovado, o 5, já está no repositório.

---

## 2026-11-02 (6): a quadra sem o losango

Com uma foto das cartas da quadra na fileira:

> faça um ajuste pontual: remova apenas esses losangos amarelos de cartas que formam a quadra e ativam a ressurreição.

**Leitura:** sai só o losango do canto de cima. O fundo dourado claro, a moldura de ouro, o brilho e o selo "QUADRA +N" ficam. Muda a spec 6 §6, que ele tinha aprovado com o losango.

---

## 2026-11-02 (5): a Ressurreição aprovada, e a outra conta assume

Depois de jogar a fatia 4b:

> Joguei, aprovado. vou continuar da outra conta. faça o que é necessário para que seja dado continuidade

**Leitura:**
- A fatia 4b está aprovada como foi entregue, sem ajustes: as seis cenas especiais do §7 estão entregues e aprovadas.
- **[I]** "faça o que é necessário" é registrar e subir a memória. O plano da fatia 5 fica para a próxima conta, com o `estado.md` dizendo o passo exato.
- **[I]** Ele jogou, mas não disse quais caminhos viu. O que a execução não conferiu (o som de ouvido, o movimento reduzido, duas quadras na mesa) segue marcado como não conferido por nós.

---

## 2026-11-02 (4): o plano da Ressurreição aprovado

À entrega do plano (`docs/superpowers/plans/2026-11-02-direcao-visual-fatia-4b.md`), com as escolhas listadas para ele:
- qual quadra acende sai da mesa, sem mudar o motor: com duas quadras, pode acender a outra; sem quadra, os fios saem da fileira de destino. A alternativa, exata, subiria o
  `RULES_VERSION` de 4 para 5, com aviso em todo replay guardado;
- 4,6 s, e não ~4,9 s; a cena inteira a cada vez, como ele decidiu, e o toque pula;
- sem tarjas de cinema; a carta de verdade escondida até a cópia pousar; no celular, o céu preso à área visível;
- o total da fileira já conta a carta no começo da cena;
- a execução aqui mesmo, tarefa por tarefa, com a revisão final de quem escreveu o código.

> Aprovado, execute

**Leitura:** o plano está aprovado como foi entregue, com as escolhas listadas. **[I]** Vale até o fast-forward na `main` com as duas CI verdes, como nas fatias anteriores.

---

## 2026-11-02 (3): o Reflect aprovado; agora a Ressurreição

Depois de jogar a fatia 4:

> aprovado, prossiga para ressureição. lembre que a memória e os arquivos de contexto persistente devem ser devidamente atualizados e consolidados

**Leitura:**
- A fatia 4 está aprovada como foi entregue, sem ajustes.
- **[I]** "prossiga" é o próximo passo do `estado.md`: escrever o plano da fatia 4b, entregar e só escrever código depois do ok dele.
- **[I]** Ele não disse quais caminhos viu. O que a execução não conferiu (o som de ouvido; Reflect contra Reflect, o dano 0, o próprio Reflect, o Ataque Absoluto contra
  Reflect e o movimento reduzido no navegador) segue marcado como não conferido por nós.

---

## 2026-11-02 (2): o plano do Reflect aprovado

À entrega do plano (`docs/superpowers/plans/2026-11-02-direcao-visual-fatia-4.md`), com as escolhas listadas para ele:
- o espelho grande encolhe até a zona "Reflect ativo" e fica lá, pequeno, até o ataque;
- a sequência soma 5,3 s (1,5 s ao jogar e 3,8 s na batida), e o primeiro corte, se ficar longo, é o tempo lento do cometa;
- a inversão e o nome só na batida; sem tarjas de cinema, como no protótipo;
- sem dano de volta, o cometa se desfaz no espelho, que quebra mesmo assim;
- o Ataque Absoluto contra Reflect não dispara o feixe, e a folga para em 8 s;
- a Devastação refletida não tem cometa;
- K, J e Q da cena são desenhos genéricos;
- a execução aqui mesmo, tarefa por tarefa, com a revisão final de quem escreveu o código.

> Aprovado, execute

**Leitura:** o plano está aprovado como foi entregue, com as escolhas listadas. **[I]** Vale até o fast-forward na `main` com as duas CI verdes, como nas fatias anteriores.

---

## 2026-11-02 (1): a fatia 4 se divide: o Reflect agora, a Ressurreição depois

Depois de a passagem para a outra conta ficar pronta:

> prossiga, acredito que dá para fazer pelo menos reflect. vamos fazer ressurreição posteriormente.

**Leitura:**
- Muda a ordem do §14 da spec da direção visual: a fatia 4 é só o Reflect, com os sons.
- **[I]** A Ressurreição vira a fatia 4b, antes da fluidez (a fatia 5, que mantém o número porque as notas já a citam assim). Ele só disse
  "posteriormente".
- **[I]** "prossiga" é o próximo passo do `estado.md`: escrever o plano, entregar e só escrever código depois do ok dele.

---

## 2026-11-01 (6): a fatia 3 aprovada, e a outra conta assume

Depois de jogar a fatia 3:

> ok, testado aprovado. o limite semanal está quase acabando, logo irei continuar de outra conta do claude. encurte tarefas pendentes
> para não correr o risco de ficar preso na metade. é fundamental que a memória e os arquivos de contexto persistente sejam devidamente
> atualizados e consolidados, garantindo que o Claude, na minha outra conta, consiga retomar o trabalho exatamente de onde paramos, com
> todo o histórico, as decisões e os detalhes relevantes preservados. O objetivo é assegurar uma continuidade integral do desenvolvimento
> do projeto, sem perda de contexto, retrabalho, retrocessos ou qualquer impacto negativo sobre o que já foi construído.

**Leitura:**
- A fatia 3 está aprovada como foi entregue, sem ajustes.
- **[I]** "encurte tarefas pendentes": esta conta só registra e sobe a memória. O plano da fatia 4 fica para a próxima conta, porque é
  longo e não pode ficar pela metade.
- **[I]** Ele não disse quais caminhos viu. O que a execução não conferiu (o som de ouvido, a cancelada e a refletida no navegador, o
  movimento reduzido no navegador) segue marcado como não conferido por nós.

---

## 2026-11-01 (5): a continuidade entre as contas é fundamental

No meio da execução da fatia 3:

> É fundamental que a memória e os arquivos de contexto persistente sejam devidamente atualizados e consolidados, garantindo que o
> Claude, na minha outra conta, consiga retomar o trabalho exatamente de onde paramos, com todo o histórico, as decisões e os
> detalhes relevantes preservados. O objetivo é assegurar uma continuidade integral do desenvolvimento do projeto, sem perda de
> contexto, retrabalho, retrocessos ou qualquer impacto negativo sobre o que já foi construído.

**Leitura:**
- Reforça a regra da memória compartilhada (`CLAUDE.md`), e a execução da fatia 3 segue depois da consolidação.
- **[I]** O ledger `.superpowers/sdd/…` fica fora do git, e a outra conta pode não o ver. Por isso, as escolhas técnicas de cada
  tarefa também vão para o `diario.md`, e a branch sobe depois de cada bloco (regra 6, no `CLAUDE.md`).

---

## 2026-11-01 (4): o plano da fatia 3 do sub-projeto 6 aprovado

À entrega do plano (`docs/superpowers/plans/2026-11-01-direcao-visual-fatia-3.md`), com as escolhas listadas para ele:
- a Devastação acontece quando a fileira cai (`RowDevastated`), no próprio campo, sem tarjas nem cortina; o lançamento vira
  faixa;
- a cancelada é uma cena curta (1,4 s, sem inversão nem nome), com a fita do motivo;
- na Exódia, o retrato do perdedor racha e a vida dele mostra 0, também para o leitor de tela;
- a desolação dura até uma carta voltar à fileira, guardada pela sessão;
- no celular, a cena rola os campos até a fileira atingida;
- a recomendação de executar aqui mesmo, tarefa por tarefa, com a revisão no fim.

> ok,  pode seguir o plano da fatia 3

**Leitura:** o plano está aprovado como foi entregue, com as escolhas listadas, e a execução é a recomendada. **[I]** Vale até o
fast-forward na `main` com as duas CI verdes, como nas fatias anteriores.

---

## 2026-11-01 (3): a fatia 2 jogada; a cena do Ataque Absoluto cortada

Depois de jogar a fatia 2:

> A cena da defesa absoluta ocorreu primeiro e estava como esperado, já a cena em seguida do ataque absoluto, na mesma partida,
> iniciou na hora do ataque mas foi cortada precipitadamente. corrija e pode prosseguir. aprovado, siga

**Leitura:**
- A fatia 2 está aprovada, com o conserto do corte, e o próximo passo é o plano da fatia 3.
- **[I]** A causa é a jogada seguinte do bot: ele joga 600 ms depois de a vez chegar a ele, e um `state` novo troca a linha do
  tempo no meio da cena. A Defesa não foi cortada porque, depois dela, a vez seguiu dele.
- **[I]** O conserto: o bot do treino espera a folga da cena (a mesma tabela `sceneAllowanceMs` que estende o prazo no online)
  antes de pensar. Vale para as seis cenas.

---

## 2026-11-01 (2): o plano da fatia 2 do sub-projeto 6 aprovado

À entrega do plano (`docs/superpowers/plans/2026-11-01-direcao-visual-fatia-2.md`), com as escolhas listadas para ele:
- o golpe do Ataque Absoluto dentro da cena, sempre com tremor forte;
- o clarão do protótipo fora, pela regra dos 25%;
- os raios a cada 340 ms;
- a cortina que deixa o placar à vista em todas as cenas;
- o pulo que corta o som;
- a insígnia no canto de baixo do retrato;
- a recomendação de executar aqui mesmo, tarefa por tarefa, com a revisão no fim.

> Aprovado, siga

**Leitura:** o plano está aprovado como foi entregue, inclusive as escolhas listadas, e a execução é a recomendada. **[I]**
"siga" vale até o fast-forward na `main` com as duas CI verdes, como nos blocos anteriores (`decisoes.md` 2026-10-31 (14)).

---

## 2026-11-01 (1): a fatia 1 jogada; três ajustes antes da fatia 2

Depois de jogar a fatia 1 do sub-projeto 6:

> ok, está seguindo como o esperado. apenas pontuei alguns pontos:
>
> 1. "Ataque" e "Defesa" na mesa estão escritos como textos comuns. Seria interessante inserir figuras representativas como um
>    espada cruzada antes do valor de ataque e um escudo antes do valor da defesa para ficar mais intuitivo e visualmente melhor
>    de entender. O mesmo para quando tiver ressurreição disponível, cura passiva e outros.. deve haver uma figura representando
>    cada coisa ao invés de um texto simples. Visão é sempre tem a melhor UX e UI.
> 2. Quando cura passiva está ativada, deve haver uma animação de +[valor] verde curando os pontos de vida do player quando
>    houver cura.
> 3. Em pc, quando eu aciono uma carta coringa para jogar por exemplo, as opções de jogadas são exibidas, essas opções (botões)
>    tem textos pequenos abaixo, que, ao passar o mouse entre os botões, a tela fica tremenda infinitas vezes muito
>    rapidamente, vários flicks, isso é um bug que ocorre desde sempre, seria bom deixar esses textos sendo exibidos via tooltip
>    com hover, ou outra forma que você achar mais adaptável.
>
> pode prosseguir.

**Leitura:** a fatia 1 está aprovada como entrou na `main`, e os três pontos vêm antes da fatia 2, numa branch curta com os
mesmos portões (`pnpm check`, as duas CI, fast-forward).

1. **Figuras no lugar do texto:**
   - Espadas cruzadas antes do total de Ataque e um escudo antes do de Defesa, nas quatro fileiras. **[I]** A palavra "Ataque" e
     a palavra "Defesa" saem da tela e ficam só para o leitor de tela.
   - Uma figura para cada marca de estado: Defesa Absoluta, Cura passiva, Ressurreições, Ataque Absoluto armado. **[I]** O nome
     curto continua ao lado da figura: só a figura não ensina a quem joga pela primeira vez o que é "Cura passiva".
   - **[I]** "e outros" também cobre os títulos das zonas do campo (Guarda, buffs de Ataque e de Defesa, Reflect) e os
     destinos do Equipar (Fileira de Ataque e de Defesa).
   - Os desenhos são originais (spec 6 §1), no traço da mesa.
2. **A cura em verde:**
   - O "+N" já existia, mas em ouro e por ~0,5 s: no replay de uma partida com cura passiva, o "+3" do Bot aparecia e sumia sem
     chamar atenção.
   - O "+N" passa a verde, e a barra de vida mostra em verde o trecho que a cura devolve antes do ouro encher. Vale também para
     a cura do Roubo (o mesmo número).
   - **[I]** O verde é uma cor nova na paleta (`cura`, #2a7339). É diferente do verde da capa do oponente, para não parecer "do
     Bot", e o papel sobre ela tem contraste de 5,1:1. O sinal "+" fica, para o sentido não depender só da cor.
3. **O tremor no PC:**
   - A causa não são os textos pequenos dos botões. É a linha "Quebrando o J antes" que aparece nas prévias quando o mouse
     aponta um alvo.
   - Ela faz a barra crescer 17,5 px (medido no Chromium, 1366 × 768) e empurra o botão para fora do ponteiro. A linha some e o
     botão volta para baixo do ponteiro, sem parar.
   - **[I]** A linha vira uma dica flutuante, fora do layout: apontar não muda mais a altura de nada. A segunda linha dos botões
     fica: no toque não existe hover, e ela é o único lugar onde o celular mostra o efeito do alvo.

---

## 2026-10-31 (14): o plano da fatia 1 do sub-projeto 6 aprovado

À entrega do plano (`docs/superpowers/plans/2026-10-31-direcao-visual-fatia-1.md`), com a recomendação de executar aqui mesmo,
tarefa por tarefa, e o desvio deliberado do relógio (parado até o fim da folga mesmo com a cena pulada):

> Aprovado o plano da fatia 1. prossiga

**Leitura:** o plano está aprovado como foi entregue, inclusive o desvio do relógio; a execução é a recomendada (inline, sem
subagente, com a revisão final feita por quem executou). **[I]** "prossiga" vale até o fast-forward na `main` com as duas CI
verdes, como nos blocos anteriores (`decisoes.md` 2026-10-31 (9)); as decisões técnicas da execução ficam no diário.

---

## 2026-10-31 (13): a spec do sub-projeto 6 aprovada, com os sons

À entrega da spec (`docs/superpowers/specs/2026-10-31-direcao-visual-design.md`, com as 21 decisões [I] listadas para ele):

> aprovado, apenas inclua os sons e prossiga

**Leitura:** a spec está aprovada, inclusive as [I] (ele as viu listadas). **[I]** "inclua os sons" = o som deixa de ser a última
fatia e cada fatia sai com os sons do que ela traz (spec §10 e §14 ajustadas); fora das cenas, os sons do golpe comum, da
espada, da fita e da quadra (§10). "Prossiga" = o plano da fatia 1.

---

## 2026-10-31 (12): as cenas especiais tocam sempre inteiras

Na spec do sub-projeto 6 (§7, "Repetição"), à pergunta "A cena repetida na mesma partida toca inteira sempre?":

> Sempre inteira

**Leitura:** nenhuma versão curta na repetição; a mesma cena (duas Ressurreições, dois Ataques Absolutos) toca inteira toda vez,
e o toque na mesa continua pulando. Com a decisão (11), quem joga em seguida não perde tempo com isso.

---

## 2026-10-31 (11): o relógio para durante as cenas especiais

Na spec do sub-projeto 6 (`docs/superpowers/specs/2026-10-31-direcao-visual-design.md` §9), à pergunta "No online, o relógio para
durante as cenas especiais?":

> Parar o relógio

**Leitura:** muda a regra [A] da spec do servidor §6.2 (o relógio só pausava na janela de reação do oponente). Quando um passo
produz um evento de cena rara (Ataque Absoluto, Defesa Absoluta, Exódia, Devastação, Reflect, Ressurreição), o prazo da decisão
calculada nesse passo ganha a duração da cena; duas cenas no mesmo passo somam, até 8 s **[I]**. Pular a cena não dá tempo extra
(a folga é fixa) **[I]**. A tabela de durações fica num lugar só, na entrada principal de `@coringa/protocol` **[I]**. Se o estado
antigo das salas não servir, sobe `STATE_SCHEMA`. O antes/depois de todo o sub-projeto 6 está em
`docs/memoria/notas/direcao-visual.md`.

---

## 2026-10-31 (10): o dano do Roubo fora da iniciativa; a cura passiva sinalizada

Depois do merge do bloco E3 + F2 + F3 (resposta à pergunta do fechamento e o primeiro ponto do playtest):

> O dano do Roubo não deve contar para a iniciativa. Prossiga.
>
> Pontos meus após jogar:
>
> 1. quando 2 K estiverem equipados, sinalizar ao jogador cura passiva ativa (enquanto durar).

**Leitura:** a regra de 2026-10-30 fica como está: o placar da iniciativa soma só o dano do Ataque, e o Roubo não entra. A cura
passiva (2 K ou mais na Guarda, regra da E3) ganha uma marca de estado no campo, ao lado da Guarda, que aparece quando o segundo
K entra e some quando a Guarda cai abaixo de 2. **[I]** A marca vale para os dois lados (é informação pública, como a Defesa
Absoluta), diz só "Cura passiva" (sem o multiplicador dos Q, que ao lado da contagem da Guarda seria lido como o número de K), e
quem decide se está ligada é o motor, não a tela. O item do resumo das regras passa a se chamar "Cura passiva (pela Defesa)",
para o jogador achar o nome da marca. Nada muda na regra.

---

## 2026-10-31 (9): conduzir sozinho até o fim das pendências

No meio do trabalho das respostas de 2026-10-31 (8):

> Dou autorização para prosseguir até o termino de todos as pendências passadas até agora. estou me abstendo por algumas horas e
> deixo em suas mãos a condução do projeto até concluir o que falta.

**Leitura:** o plano 2 do bloco E3 + F2 + F3 segue até o merge na `main` (com `pnpm check` e as duas CI verdes, como já vale até
o MVP), sem parar para perguntar. **[I]** "as pendências passadas até agora" são as do bloco (o plano 2:
`docs/superpowers/plans/2026-10-31-e3-f2-f3-plano-2.md`), não as que só ele pode fazer (playtest, `wrangler login`, deploy, o
VC++ Redistributable). Decisão de regra continua sendo dele: o que a medição levantar volta como pergunta no fechamento, sem
mudar regra por conta própria. A parada combinada de (8) vira aviso: se o Roubo passar de 65% no pareado, o merge sai assim
mesmo (a regra é a que ele pediu) e o número vai em destaque no fechamento; partida no teto ou duração muito diferente, que
apontariam defeito, ainda param o merge.

---

## 2026-10-31 (8): BURN 4, o Roubo sem naipe e a iniciativa mais clara

Às perguntas da medição do plano 1 do bloco E3 + F2 + F3 (`notas/medicao-e3.md`):

> Forma de penalidade fica para o limite de especiais: BURN com limite de 4;
>
> pontos meus:
>
> 1. Mudança de regra da jogada roubo e cura com Ás: Qualquer carta Ás, independente do naipe, serve para roubar uma carta do
>    oponente agora. Quando essa carta é roubada do oponente, subtrai o valor da carta na vida do adversário e cura quem tá
>    roubando. Aí elimina no jogo o valor do naipe. Não existe mais naipe no jogo. k continua anulando, dano não mata.
> 2. Fiz alguns testes e eu posso dizer que eu estou meio perdido quanto às regras de iniciativa. Às vezes eu tô jogando, eu
>    tenho iniciativa e eu não sei por quê, não tá claro pro jogador, e às vezes a iniciativa muda pro adversário, eu também não
>    vejo o momento, não sei por quê. Isso deveria ficar mais claro pro jogador.

**Leitura:**

- **Limite de especiais:** o padrão passa a ser `specialLimit: { max: 4, penalty: 'BURN' }`. A CHOOSE e a FEWER ficam na config,
  fora do padrão.
- **Roubo (substitui o efeito por naipe de 2026-10-30):** todo Roubo tira o valor seco da carta roubada da vida do oponente **e**
  cura quem roubou o mesmo valor, até a vida inicial. Seguem iguais: o A (ou o Selvagem como A) de qualquer naipe, qualquer
  numérica de qualquer fileira, a Defesa Absoluta bloqueando o roubo inteiro, o dano que não mata e o K na Guarda que anula.
  - **[I]** o K anula **só o dano** (é o que ele anulava antes); quem roubou cura mesmo assim.
  - **[I]** a cura é o valor cheio, mesmo quando o dano sai menor (o "não mata" ou o K).
  - **[I]** "não existe mais naipe" vale para as regras: o naipe volta a ser só visual, como a spec 1 dizia antes do Roubo. As
    cartas seguem desenhadas com o naipe, e os ids (`b1-copas-7`) não mudam.
  - **[I]** o dano do Roubo segue fora da conta da iniciativa (ele não falou disso).
- **Iniciativa:** a regra não muda (spec 1 §1.10: no fim de cada rodada de Ataque, fica com quem causou mais dano; no empate não
  muda). O que muda é a tela. **[I]** o como: o dano de cada um na rodada aparece ao lado da marca da iniciativa durante o Ataque;
  no fim de toda rodada de Ataque, mudando ou não, um aviso diz com quem ela ficou e por quê (os dois danos, e o empate); no
  começo, a tela diz que ela foi sorteada.
- **As 10 leituras [I] do plano 1** (`notas/medicao-e3.md`, seção 4): ele as viu e não comentou. Seguem como estão, para
  confirmar no playtest; não estão aprovadas.
- **Parada combinada:** o Roubo novo é remedido antes da interface. Se ele passar de 65% no pareado contra o bot que não rouba,
  ou se a duração mudar ou aparecer partida no teto, a branch para antes do merge e os números voltam a ele. Senão, o plano 2
  segue sem nova parada.

---

## 2026-10-30 (7): o bloco E3 + F2 + F3 liberado

À pergunta "Posso começar o bloco E3 + F2 + F3 (medição no simulador)?", depois do merge da F1:

> Pode começar

**Leitura:** o bloco segue a spec do sub-projeto 5 (E3, F2 e F3) e as respostas de 2026-10-30 e 2026-10-30 (2). Ele vai em
duas partes, com uma parada no meio:

- **Plano 1:** o motor (Reflect reativo, Devastação, Roubo, cura passiva e o limite de especiais com 3 formas de penalidade na
  config), o protocolo, o servidor, os bots e a medição no simulador. A web só acompanha o necessário para o `pnpm check`
  passar.
- **Parada:** a forma da penalidade do limite e as leituras **[I]** que mudam o comportamento de uma regra voltam a ele, com
  os números e a recomendação, antes da interface.
- **Plano 2, depois da resposta dele:** a interface e as cenas, o tutorial, as docs, as partidas de referência, o portão do
  Difícil e o merge.

Nada do bloco entra na `main` antes da resposta dele.

---

## 2026-10-30 (6): a F1 liberada

À pergunta "Posso começar a F1 (apagar o histórico de partidas)?", depois do merge da E2:

> Pode começar a F1

**Leitura:** a F1 segue a spec do sub-projeto 5 (F1) e a leitura do item 1 das anotações de 2026-10-30: só a web, na tela
`/partidas`, apagar a lista `coringa:partidas` com confirmação, e uma partida só. Não muda regra: sem `RULES_VERSION`, sem
`STATE_SCHEMA` e sem o portão do Difícil. As escolhas que ele não descreveu ficam como **[I]** no `estado.md` ("Esperando o
autor").

---

## 2026-10-30 (5): a E2 liberada

À pergunta "Posso começar a E2 (Equipar livre)?", depois do merge da E1:

> ok, pode começar a E2

**Leitura:** a E2 segue a spec do sub-projeto 5 (E2) e a decisão de 2026-10-30 (2), item 8. As escolhas de interface que ele
não descreveu ficaram como leituras **[I]**, no `estado.md` ("Esperando o autor"): sem tocar numa carta, o destino vale para a
primeira que falta; no envio antecipado e no tempo esgotado, as que faltam entram depois das escolhidas, na ordem de compra; o
terminal do simulador segue na ordem de compra.

---

## 2026-10-30 (4): Defesa Absoluta até o ataque; Absolutos em 3 s

Respostas às duas perguntas do fechamento da revisão das notas (F4 e notas 6 a 8):

> 1. Defesa absoluta dura até o oponente atacar de fato.
> 2. 3 segundos acredito que seja o suficiente para o tempo de animaçao dos absolutos.

**Leitura:**

- As perguntas em aberto foram respondidas: a espera da entrada (3) acabou e a fila segue pela E1.
- **Defesa Absoluta (regra nova, muda a spec 1 §1.5 item 4 e §1.8 "Ao terminar"):** ela não acaba mais no fim do próximo
  turno do oponente. Dura até ele atacar de fato e acaba depois desse ataque. Entra junto com a E1 (mesma subida de
  `RULES_VERSION` e o mesmo portão do Difícil).
  - **[I]** Ao acabar, continua indo 1 Q (o mais antigo) ao cemitério, como hoje; só muda quando.
  - **[I]** O Ataque Absoluto conta como ataque e a encerra.
  - **[I]** Um ataque devolvido por um Reflect conta como ataque.
  - **[I]** Com o Reflect reativo (F2), o Reflect contra Reflect não tem golpe: a Defesa Absoluta continua.
  - **[I]** A Armadilha, o Sacrifício, o Roubo e a Devastação não a encerram, porque ela os bloqueia.
  - Os **[I]** vão ao autor junto com os números da E3.
- **Absolutos:** o Ataque Absoluto e a Defesa Absoluta passam de 2,6 s para 3 s (só a web). **[I]** A Exódia fica em 4,2 s,
  porque ele não falou dela.
- As notas 6 (ver todas as cartas, a E2) e 8 (movimentos suaves) não tiveram comentário novo.

---

## 2026-10-30 (3): a E1 espera as respostas

Depois do fechamento da revisão das notas (F4 e notas 6 a 8 em aberto), à pergunta "Posso começar a E1?":

> Espere minhas respostas

**Leitura:** nada da fila (E1 em diante) começa antes de o autor responder às perguntas do `estado.md` ("Esperando o autor")
e liberar a E1. Substitui o "as perguntas não a bloqueiam" do `estado.md` de `d840f48`.

---

## 2026-10-30 (2): respostas ao lote de perguntas de 2026-10-30

As perguntas estão na entrada seguinte desta lista e no histórico do `estado.md` (commit `755ddc0`). Texto do autor:

> 1. Ok. Observação: Deve haver um limite de cartas especiais em mãos pois nessa é só o player ficar esperando juntar 4x K pro
>    exódia ou cartas para formar lançamentos especiais tipo reflect ou devastação. perde a graça do jogo. (minha sugestão max
>    4 cartas especiais).
> 2. Só se pode anular um reflect com outro reflect ou com defesa absoluta. ambos se anulam quando lançados reflects e o
>    atacante passa o turno.
> 3. Ok.
> 4. Ok.
> 5. Ok.
> 6. Isso já está implementado.
> 7. Ok.
> 8. Ok.
> 9. Revise o 'ataque vazio' pois acredito que não foi implementado. As cartas de defesa ainda estão sendo retiradas após
>    atacantes sem cartas de ataque equipadas. Joguei a versão depois de 27/10 mas parece que nem todos os pontos levantados
>    foram feitos ou concluídos por falta de limite de sessão. revise todos as notas.
> 10. PC. Onde ficam as cartas especiais equipadas fica tudo quebrado quando aviso de ressurreição, absolutos, reflect, etc são
>     exibidos. Tamanho da tela do notebook é 1536x695.20.

**Leitura:**

- **1. Reflect reativo, aprovado:** jogado só na janela de reação a um ataque ou a uma Devastação, vale só para aquele golpe,
  com o efeito de hoje. O limite de 4 especiais na mão segue de pé, agora também contra quem guarda cartas para Reflect e
  Devastação.
- **2. Contra o Reflect:**
  - **Reflect contra Reflect:** quem é refletido pode responder com outro Reflect (K+J+Q da mão; é o Anular de hoje). Os dois
    se anulam, as 6 cartas vão ao cemitério e **o atacante passa o turno**: o golpe não acontece **[I]: nenhuma carta sai das
    fileiras e ninguém leva dano**.
  - **A Proteção por sacrifício (J+Q+K do campo) sai do jogo.**
  - **Defesa Absoluta contra o Reflect:** o Reflect lançado contra um atacante sob Defesa Absoluta é anulado. **[I], a confirmar:**
    o Reflect ainda segura o golpe (o dono leva 0), mas não devolve dano e não quebra Q nem K do atacante. Hoje os K do
    atacante quebram nesse caso, e isso deixa de valer.
- **3 a 5 e 7, Devastação, aprovados como propostos:**
  - sai da mão na fase principal e esvazia a fileira do oponente; os buffs ficam e a quadra se desfaz;
  - abre a janela de reação, e a única resposta é o Reflect, que devolve a fileira do mesmo tipo sem quebrar Q nem K; a
    Armadilha não responde;
  - não pode ser lançada contra quem está sob Defesa Absoluta;
  - carta destruída pela Devastação não cura.
- **6. Selvagem na Devastação:** "já está implementado" (o Selvagem faz o papel de J, Q ou A em qualquer jogada). Vale também
  na Devastação: A, J ou Q, nunca K.
- **8. Defesa Absoluta contra o Roubo:** bloqueia o roubo inteiro (nada é roubado).
- **9. Ataque vazio:** relato de bug. Ele jogou a versão de depois de 27/10 e viu a Defesa perder carta depois de um atacante
  sem cartas no Ataque. Ele pede também que **todas as notas** (23/10 e 30/10) sejam revistas uma a uma contra o jogo.
- **10. Tabuleiro quebrado:** no PC, num notebook de 1536 × 695 (área visível), a área dos especiais equipados (buffs e Guarda)
  quebra quando aparecem os avisos de Ressurreição, dos Absolutos, do Reflect etc.

---

## 2026-10-30: respostas ajustadas da Fase E e anotações novas

Substitui a entrada de 2026-10-28 (as respostas da Fase E repassadas pela sessão principal da conta anterior).

### Respostas ajustadas das perguntas da Fase E (texto do autor)

> 1. O Ás fica com as duas funções: continua podendo ser Armadilha e agora ganha nova funcionalidade: Steal. Descarte o poder
>    do naipe - ♥ e ♦ curam, ♣ e ♠ roubam, regra descartada e explicação mais detalhada está no item 2.
> 2. Ajuste de regra: Descarte a minha proposta de cura ativa e poder do naipe do Ás. Agora qualquer carta de Ás pode roubar.
>    Se a carta roubada for ♣ ou ♠, o oponente recebe o dano da carta roubada e a carta vai para a mesa do player (ele escolhe
>    onde equipar: ataque ou defesa) - observação: mesmo se a fileira estiver com buffs, o valor da carta não muda (ex: tirou
>    10 de ♠ da fileira de ataque com 3 J - o oponente leva 10 de dano, não 30, e a carta 10 vai para mesa do player, não
>    mão, se a fileira estiver cheia descarta a última para o cemitério.) - O K anula o dano mas se mantém equipado - defesa
>    absoluta anula o dano - o dano do roubo não conta para a iniciativa - a carta que o ladrão perde com a fileira cheia é
>    elegível para cura quando necessário. regra complementar: o dano por roubo não mata (o hp mínimo do oponente sempre fica
>    1 caso o roubo tire todos os pontos de vida restantes). Agora se a carta roubada for ♥ ou ♦, o player recebe a cura da
>    carta roubada e a carta vai para sua mesa (ele escolhe onde equipar: ataque ou defesa). mesmo se a fileira estiver com
>    buffs, o valor da carta (cura) não muda. a cura não pode ultrapassar a vida máxima.
> 3. Mudança de regra: Apenas as cartas de defesa que vão para o cemitério, independente do naipe, curam, quando equipado 2 K.
>    (se a fileira estiver buffada com Q a cura é proporcional).
> 4. ok, aprovado (regra deve ser adaptada com mudanças estabelecidas do item 2 - agora é possível roubar com qualquer naipe
>    de Ás)
> 5. ok, aprovado. No papel de A, escolhe na hora entre Armadilha ou roubo.
> 6. ok, aprovado em partes. O HP não deve ultrapassar o teto, ok. Este jogo não deve ter limite de rodadas. Reprovada a
>    proposta de 60 rodadas, o jogo deve seguir pois há dinamismo o suficiente para não travar. Reprovada a proposta da regra
>    das 3 rodadas sem dano que você criou, remova-a do jogo.
> 7. ok.
> 8. Me refiro as cartas numéricas que estão na mão após a compra. Quero a possibilidade de ver todas as numéricas de vez
>    após a compra e equipa-las (por na mesa) livremente, ao invés de uma por vez em fila como está.
> 9. Ignore minha proposta de alteração de regra e mantenha como está. Uma única solicitação minha: o usuário poderá
>    visualizar todas as cartas numéricas antes de equipa-las pois do jeito que está, tenho que ficar tendo que ler o
>    histórico para saber quais cartas numéricas eu tenho em mãos após a compra. Outro ponto é que em testes percebi que o
>    acúmulo de cartas especiais é infinita - deve haver um teto e player deve ser penalizado na compra de novas cartas se
>    acumular x cartas especiais (minha sugestão max 4 cartas especiais). senão o player fica juntando K até fazer o exódia.

As perguntas a que ele respondeu estão em `notas/fase-e-perguntas-2026-10-27.md` (os números batem).

**Leitura:**

- **Ás = Armadilha ou Roubo**, à escolha na hora; qualquer naipe. Não existe cura ativa nem poder por naipe do Ás.
- **Roubo:** só na fase principal do seu turno (item 4, que aprovou a proposta "Só no seu turno"). Pega uma numérica de
  qualquer fileira do oponente e a põe no fim da fileira que o ladrão escolher (Ataque ou Defesa); com a fileira cheia, a
  última dela vai ao cemitério. O naipe da carta roubada passa a ser regra (hoje é só visual):
  - ♣/♠: o oponente leva dano igual ao valor seco da carta (sem buffs nem bônus de quadra). Um K na Guarda anula esse dano e
    **não quebra**. A Defesa Absoluta anula o dano. Esse dano **não conta** para a iniciativa e **não mata**: a vida do
    oponente fica em no mínimo 1.
  - ♥/♦: quem roubou cura o valor seco, até a vida inicial.
  - A carta que o ladrão perde com a fileira cheia cura como qualquer outra, se cumprir a cura passiva (abaixo).
- **Cura passiva:** com 2 K ou mais na Guarda **[I: "2 K" = pelo menos 2]**, cada numérica da **própria Fileira de Defesa**
  que vai ao cemitério, de qualquer naipe, cura valor × (1 + nº de Q), até a vida inicial.
- **Selvagem no papel de A:** escolhe Armadilha ou Roubo.
- **Fim do jogo:** a vida nunca passa da inicial. **Sem limite de rodadas. O anti-travamento sai do jogo por completo**
  (como a Pressão da mesa saiu): o simulador usa um teto só dele, para medir, que nunca vira regra. Desistir segue sendo a
  saída do jogador.
- **Equipar livre (muda a regra original da ordem de compra):** depois da compra, o jogador vê todas as numéricas recebidas
  de uma vez e as põe na fileira que quiser, na ordem que quiser.
- **R5 descartada** (numérica nunca fica na mão). **Novo: limite de 4 especiais na mão**, com penalidade na compra. O motivo
  dele: sem limite, o jogador junta K até a Exódia. A forma da penalidade volta para ele com 2 ou 3 opções medidas no
  simulador.
- **Ainda em aberto:** a Defesa Absoluta contra o Roubo. Em 28/10 ele aprovou a proposta "a Defesa Absoluta do oponente
  bloqueia o Roubo"; hoje escreveu "defesa absoluta anula o dano". Pergunta 7 do lote de 2026-10-30, em `estado.md`.

### Anotações novas (texto do autor)

> 1. Deve haver opção de apagar lista de partidas anteriores salvas;
> 2. Nova funcionalidade: Devastação.
>    O player que ativar as cartas: K + A + J -> invoca a devastação e envia todas as cartas de ataque para o ceminério
>    (mantém buffs equipados e intactos). E ao ativar as cartas: K + A + Q -> é o mesmo só que para fileira de defesa.
>    Reflect repele e devolve a devastação (J ou Q); Nada pode impedir a devastação a não ser o reflect (repele e devolve) e a
>    defesa absoluta (anula).
>    Quando devastação é ativada, deve haver um cinematic (animação) à altura, que empolge e deixe o jogador extasiado de
>    satisfação.
> 3. Correção e ajuste no reflect: Em testes reparei que o oponente ativou o reflect depois que eu ataquei, isso nao pode
>    ocorrer, reflect é jogada de reação. Quando reflect é ativado, o dano volta imediatamente para o adversário na jogada de
>    ataque. (ataque recebido -> ativou -> refletiu -> acabou).
> 4. O player que não tiver nenhuma carta na fileira de ataque equipada não ataca e carta de defesa do adversário não é
>    jogada no ceminério ao fim do turno.
> 5. Mudar a exibição do botão de ressurreição disponível para um uma exibição mais adequada e intuitiva e correspondente à
>    jogada. Algo que remete à ressurreição; o board fica todo quebrado quando tem cartas de buffs e o aviso de resurreição.
> 6. Deve ser possível visualizar todas as cartas da mão (ao invés de uma por vez) e poder escolher qual jogar primeiro. ter
>    mais liberdade de jogada;
> 7. A animação de ataque e defesa absoluta são rápidas demais. Ataques e defesas absolutas devem ser com uma animação um
>    pouco mais demorada pra dar mais empolgação pois é um momento muito difícil de alcançar. O mesmo para Exódia que é ainda
>    mais difícil e deve ocorrer algo cinematográfico e empolgante;
> 8. Enriquecer a experiencia com movimentos mais suaves, está muito seco e rápido;
>
> \* Evite regressões e mantenha o alto nível do projeto;

**Leitura:**

- **1. Apagar o histórico de partidas:** só da web (a lista `coringa:partidas` em `/partidas`). Sem pergunta.
- **2. Devastação:** regra nova. K + A + J esvazia uma Fileira de Ataque e K + A + Q uma Fileira de Defesa; os buffs ficam.
  Só o Reflect (devolve) e a Defesa Absoluta (anula) a impedem. Cena cinematográfica à altura. Detalhes nas perguntas 3 a 6.
- **3. Reflect reativo:** muda o Reflect (hoje é lançado na própria vez e fica armado até o próximo ataque do oponente). Passa
  a ser resposta: atacado → lança → o dano volta na hora → acabou. Detalhes nas perguntas 1 e 2.
- **4. Ataque vazio:** já é a regra (spec 1 §1.5 item 3) e tem teste desde `af6b827` (2026-10-27). Pergunta 8: o que ele viu.
- **5. Ressurreição:** a arte nova do botão entrou na Fase C (`bba8377`). O que é novo: **o tabuleiro quebra quando há buffs e
  o aviso de Ressurreição ao mesmo tempo**. É bug de layout: reproduzir e corrigir. Pergunta 9: tela e momento.
- **6, 7 e 8:** repetem as notas de 23/10. A 7 e a 8 entraram na Fase C (`bba8377`, 27/10), e a 6 é o Equipar livre (item 8
  das respostas acima). Pergunta 8: ele jogou uma versão de depois de 27/10?

---

## 2026-10-28: respostas da Fase E (substituída)

Substituída pela entrada de 2026-10-30, que repete os itens com os ajustes dele. A leitura que a sessão principal da conta
anterior repassou ao sub-projeto 5 está no `diario.md`, entrada de 2026-10-27/28.

## 2026-10-27: a tartaruga

> Nenhuma das opções. O Player que não colocar pelo menos uma carta no ataque, não terá direito de atacar e o oponente não
> perde a carta de defesa. Esse efeito colateral, tartaruga, será testado mais a frente por mim após a finalização do jogo.

Nenhuma regra nova para a tartaruga (morte súbita e empate não entram). Medições em `notas/tartaruga.md`. Com a saída do
anti-travamento (2026-10-30), a tartaruga perde a única forma de vencer parada.

## 2026-10-27: fileiras de 8

> Observação: eu disse que cada fileira de ataque e defesa deveriam ter 10 cartas, corrijo e digo que devem ter 8 cartas.

## 2026-10-23: anotações depois de jogar contra os bots (viraram o sub-projeto 5)

> colocar na fila de pendências assim o sub-projeto 4 (Polimento) for concluído.
>
> Healer x Steal - funcionalidade extra - curar hp e roubar carta;
> - passiva: quando qualquer carta de copas do player for para o cemitério, o valor dela é usada para curar. regra: o player
>   deve estar equipado com 2x ou mais K;
> - ativa: a pessoa pode usar uma carta armadilha (copas ou ouro) pra consumir todas as cartas de copas da própria mesa e se
>   curar, se a fileira estiver buffada (J ou Q, 1x, 2x ou mais) a cura aumenta proporcionalmente; regra: carta Ás de copas ou
>   ouro server para healer - cartas Ás de paus ou espadas serve para steal (roubar) qualquer carta numeral da mesa do
>   oponente e ir para sua mão ou mesa. se a fileira de ataque ou defesa estiver cheia poderá substituir pela última carta. se
>   a mão tiver cheia uma carta deve ser descartada no cemitério. Medir impacto dessas regras para manter o equilíbrio do
>   jogo.
>
> **Liberar as 8 cartas de Ás dos dois baralhos (não lembro se foi reduzida para 6 igual ao K).**
>
> Deve ser possível visualizar todas as cartas da mão (ao invés de uma por vez) e poder escolher qual jogar primeiro. ter mais
> liberdade de jogada;
>
> Mensagens de transição de turno, informações e outros textos são exibidas em tela são muito rápidas e quase não dá pra ler;
>
> Mudar a exibição do botão de ressurreição disponível para um uma exibição mais adequada e intuitiva e correspondente à
> jogada. Algo que remete à ressurreição;
>
> A animação de ataque e defesa absoluta são rápidas demais. Ataques e defesas absolutas devem ser com uma animação um pouco
> mais demorada pra dar mais empolgação pois é um momento muito difícil de alcançar. O mesmo para Exódia que é ainda mais
> difícil e deve ocorrer algo cinematográfico e empolgante;
>
> Ter possibilidade de manter a carta na mão ao invés de ser obrigado a jogar ou descartar pro cemitério quando não tiver mais
> jogada;
>
> BUG no late game: cartas de Buff são computadas mesmo estando na mão do jogador e não na mesa. Cartas de buff que foram pra
> mesa e depois foram pro cemitério continuam bufando. Revisar e corrigir. (bufs de ataque e defesa estão sendo concedidos
> também mesmo o player não tendo as cartas equipadas em mesa);
>
> aumentar de 8 pra 10 o número máximo de cartas (fileiras) de ataque e defesa. aumentar a quantidade de vida padrão para 500;
> deve ser possível ajustar a vida no menu;
>
> BUG: as vezes tenho cartas de bufs, k ou armadilha e não é possível jogar na minha jogada. revise e corrija;
>
> Enriquecer a experiencia com movimentos mais suaves, está muito seco e rápido;
>
> ao fim da partida deve exibir o tempo decorrido e algo como "NOME DO PLAYER" VENCEU! grande e destacado num formato HQ;

E, no mesmo dia: "inclua nas anotações a remoção completa da implementação pressão da mesa."

O que virou cada item está na spec do sub-projeto 5 (`docs/superpowers/specs/2026-10-27-ajustes-design.md`).

## Antes (2026-10-15 a 2026-10-22), em resumo

As palavras dele dessas datas estão nas specs 1 a 4, que ele aprovou. Os marcos:

- **2026-10-15:** pediu a versão web multiplayer do jogo que criou ("te dou liberdade criativa para corrigir, dar novas ideias
  e melhorar"). Aprovou a spec de regras: Reflect quebra todos os K; a compra nunca para (o cemitério vira monte); regras
  novas Escolha da iniciativa, Pressão da mesa (saiu em 2026-10-23) e Coringa Selvagem; **reprovou a Fúria do Coringa**.
- **2026-10-16:** "o jogo deve ter uma switch de testes" (o portão `pnpm check`, hooks e CI). Defesa Absoluta: imunidade de uma
  rodada garantida, mesmo depois de se proteger de um Reflect; o Q sacrificado conta como o consumido. Vida 300 (virou 500 em
  2026-10-27). Fallen is Back e Exódia sem mudança de regra. **Push e merge liberados aos agentes até o MVP** ("pode fazer
  esses push, autorizado a você fazer até o mvp ficar pronto"), com `pnpm check` e CI verdes, por fast-forward ou squash; a
  proteção da `main` e a configuração do GitHub são dele.
- **2026-10-18:** direção visual "A Peleja do Coringa" (xilogravura de cordel); deu à sessão principal permissão de aprovar
  por ele ("responda por mim, lhe dou permissão de aprovação").
- **2026-10-19/20:** delegação total das decisões técnicas e de interface ("não quero sessões, planos ou sub projetos
  pendentes. decida e prossiga"). **Regras do jogo continuam com ele.** A Escolha da iniciativa ficou ligada de vez.
