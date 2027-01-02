# packages/web

Único pacote com bundler (Vite, React, Tailwind).

## Limites

- Nunca importe `@coringa/protocol/schemas` (Zod é só do servidor) nem `node:*` em `src`. Não empurre para outros pacotes nada que só funcione com bundler.
- Sem regra de jogo na interface: totais, prévia, quadras e jogadas vêm do motor e do simulador (`attackPower`, `previewAttack`, `quadValues`, `legalActions`, `autoDestinations`). A web só envia intenções.
- JavaScript inicial ≤ 205 KB gzip (smoke), num arquivo só (`codeSplitting`, no `vite.config.ts`): em pedaços, o gzip pesava 14 KB a mais. Bot, cenas, intro, partidas, replay, tutorial e pacotes de aparência entram por `import()`/`React.lazy`.

## Comandos

- `pnpm dev:web` (5173) com `pnpm dev:server` (8787) em outro terminal. Treino sem servidor: `/treino?semente=<texto>&nivel=<facil|medio|dificil>`.
- `pnpm e2e` (Playwright; fora do `check` e dos hooks). 1ª vez: `pnpm --filter @coringa/web exec playwright install chromium`. Limite de 10 salas/min: repita a execução inteira, nunca `--repeat-each`.
- Fotos e fps de uma cena: `e2e/medir-cena.ts` (uso no começo do arquivo).

## Aparências (`src/looks/`)

- Imagens entram por `import.meta.glob('./*.webp', { query: '?url' })`, nunca `import x from './a.webp'`; só chegam pelo `loadPack`.
- O que já chegou mora em `ready.ts`, lido com `useSyncExternalStore`: não troque por estado local. Nos testes, `resetPacks()` no `beforeEach`.
- Um provedor só, em volta do `Stage`; `LookZone` troca a aparência por lugar sem criar nó no DOM.
- `useTableLooks` é memoizado pelos textos de deck e raça, nunca por `seats`.
- O seletor (`LookChoice`) casa cada deck com o Coringa da raça dele (`DECK_RACE`): Faixa abaixo de 600 px, Estandarte acima, no mesmo DOM. Deck
  novo pede o par, o emblema (`LookEmblem`) e o pano (`look-choice.css`).
- **Deck novo entra sempre na trama do pano dos menus** (regra do autor, 2026-12-28). A trama (`menu/MenuWeave.tsx`) sai de `DECK_IDS` e de `DECK_SHAPE`
  (`LookEmblem.tsx`): desenhe ali o emblema dele, de uma cor só, na caixa de 24 × 24, e nada mais. Sem ele, o typecheck e o
  `menu-weave.test.tsx` reprovam. A malha se refaz sozinha (`model/menu-weave.ts`). Confira nos dois fundos, no PC e no celular: ele se lê e pesa
  como os outros.
- A claridade da trama é um número só, `--trama-claro` (`menu/menu-pano.css`), igual no verde e no rosa. O fundo não se mexe.
- Online, vale a aparência do assento. Id desconhecido vira o padrão (`normalizeLook`). Com a aparência padrão (Cordel) nada muda.

## Conta

- Nada do jogo espera pela conta, e o convidado joga tudo. Quem entrou é lido da sessão guardada (`model/account.ts`), sem rede; o cliente do
  Supabase só chega por `import()` (`app/supabase.ts`): ao abrir, para quem está na conta (`sync`); para o convidado, só se ele entrar.
- Na tela vale o apelido, nunca o nome do Google. O apelido segue obrigatório antes de jogar online. O e-mail só aparece na confirmação de
  excluir a conta, para o dono: é o que distingue duas contas.
- Escolha da pessoa (tema, som, deck, Coringa, nível…) se guarda sempre por `useKeep(store)`, nunca direto no `store`: vai para a conta
  de quem entrou e para o navegador do convidado. Quem lê usa `loadPrefs` e companhia, que já sabem de onde.
- As partidas anteriores só existem na conta (`app/history.ts`, 10 no máximo): nada delas no navegador. O dono pode forjá-las: nunca servem para
  level ou ranking.
- Endereço novo de fora do site: `public/_headers` e `assets-config.test.ts` juntos; script de fora, nunca. Mudou o que a conta guarda: mude a
  `/privacidade` no mesmo PR. Banco: `supabase/LEIAME.md`.
- Quem fala com o servidor do jogo recebe o login por `AccountController.login`, nunca lê o token direto: ele renova o que vai vencer, espera no
  máximo 2 s e nunca rejeita. Cabeçalho ao criar e entrar; na busca, a primeira mensagem. Nunca no endereço.
- No E2E use `mockAccount` (`signedIn`, `games`, `progress`, `wallet`, `turn`, `achievements`, `mail`, `letters`, `take`, `blocked`, `rpc`), e nos testes de tela `fakeAccount` (`test/ui/account-harness.tsx`): nenhum fala com o projeto real.

## Nível e XP

- Todo número vem do banco (`my_progress`, por `useProgress()`): a web não tem curva, preço nem limite. A tabela de `/api/xp` só diz ao convidado
  quanto a partida valeria (`worthOf`) e preenche o "Quanto vale" da Jornada.
- Nenhuma tela espera pelo XP. No fim da partida, a pergunta começa quando a sala vira `FINISHED` e casa por sala e número (`useGameXp`).
- No fim da partida a barra cresce de onde estava, com a contagem (`model/xp-growth.ts`, `useXpGrowth`); com movimento reduzido, já aparece no fim.
  Ao subir, a do nível de antes enche primeiro, com o que se sabia dele (`levelBeforeGame`); se a conta não fecha, só a do novo enche.
  Entre as duas vem a comemoração (`LevelUp`), que o clique, o Enter, o espaço e o Esc pulam.
- Na mesa, o seu retrato é a foto da conta na insígnia do nível, ou na moldura em uso (`ownPhoto`, no `FightHud`); sem o nível, a foto na moldura de
  sempre. O convidado, o oponente e o replay seguem com o rosto da raça.
- O treino é o único XP que a web declara (`useTrainingXp`, `ProgressStore.recordTraining`): só a vitória até o fim, fora do tutorial (que também
  passa `training` à mesa). O `id` é o da partida guardada, o mesmo em toda tentativa: outro sorteio pagaria de novo. Se nenhuma entrar, o XP
  se perde, e a tela diz isso.
- O assento guarda de que conta é (`owner`): sem isso, quem entra na conta com a sala aberta leria uma promessa falsa. Lugar novo que chame
  `saveSeat` grava a conta de quando o pedido saiu; campo novo do assento entra no `loadSeat`, que só devolve o que conhece.
- `appliedAt` volta ao banco como veio, em texto: `Date` corta os microssegundos, e o aviso calado reapareceria.
- O apelido da conta é único, e quem decide é o banco: as duas telas que o gravam (`PlayOnline`, `RoomGate`) passam por `useNickname`, que o
  reserva antes de jogar e espera no máximo 2 s. Confirmado é o do `ProgressStore`, nunca o `account.nickname`, que é só a cópia. Quem
  não mexeu no campo não pede troca. O convidado segue com o apelido livre.

## Guizos e Carta do dia (`src/ui/coins/`)

- `progress.coins === null` é desligado, ou um banco que ainda não os manda: toda tela fica como sem guizos, e `my_wallet` nem é pedida.
  `card === null` desliga só a Carta.
- Se há carta para virar, quem diz é o banco. O pedido leva sempre o número da carta à vista, o mesmo em toda tentativa, e só se comemora se ela é a de
  hoje (`!card.open && card.turned === número`): a que outro aparelho virou ontem volta igual.
- A carta é o mesmo elemento antes e depois de virar: trocado, ele nasceria virado, sem girar.
- A carteira acerta o Início por `ProgressStore.noteWallet`, assim que chega; a tela, só no `keep`, depois do giro.
- A espera (`WaitingCard`) guarda a altura do painel: mudou o painel, mude as duas. O `guizos.spec.ts` mede.
- Item novo: nome em `model/items.ts` e imagem em `art/gerador/guizos.ts`. Sem os dois, ele não aparece.
- Os textos da Carta e da mochila moram em `model/wallet-copy.ts`, que só a Jornada importa (smoke).

## Conquistas (`src/ui/achievements/`)

- `progress.achievements` falso é desligado, ou um banco que ainda não as manda: toda tela fica como sem elas, `my_achievements` nem é pedida, e
  `/conquistas` leva à Jornada. `my_achievements` nula também é desligado, não falha.
- Do banco vêm a meta, a cor, o prêmio e o que já foi ganho: ganha é a que tem `at`, nunca a que tem `have` maior que a meta. Da web são o nome, a
  frase, a condição, o grupo e a figura. A que a web não conhece não aparece nem entra no placar.
- A secreta por ganhar chega sem `id`, e a tela só diz "???": nem a cor dela, nem quantas medalhas há de cada cor, que a entregaria.
- Os textos moram em `model/achievements-copy.ts`, que só a mesa, a Jornada e `/conquistas` importam: `progress.ts`, `progress-copy.ts` e
  `game-xp.ts` são do inicial. As imagens saem do `art.ts` com `no-inline`, ou as miúdas entrariam no JavaScript. O smoke confere os dois.
- Conquista nova: o catálogo numa migração, o texto no mesmo lugar da ordem dele e a figura em `art/gerador/conquistas.ts`.
- A lista das medalhas (`MedalList`) é irmã do `EndPanel`, na `PlayTable`: dentro do `XpResult` seria um diálogo numa região viva. Ao subir de
  nível, ela só abre depois da comemoração.
- As alturas do fim da partida moram no `xp-result.css`. O que não cabe sai nesta ordem: "A virada", depois o resto da história; os botões, nunca.
  Mudou o painel: o `nivel.spec.ts` mede o fim mais alto e o W.O. Medalha e W.O. nunca vêm juntos: a vitória por W.O. não vale XP.
- A Jornada pergunta de novo pelas conquistas quando a carta deu alguma, também na repetida. A espera (`.cq-espera`) guarda a altura do painel com
  três medalhas: o `conquistas.spec.ts` mede.

## Coleção (`/colecao`, `src/ui/collection/`)

- Do banco vêm o que a pessoa tem (`my_wallet`), o que usa (`progress.worn`) e se a loja está aberta (`progress.shop`). Da web são o nome, o desenho e a
  origem de cada item (`model/items.ts`). O item que ela não conhece não aparece, e em uso é como se não houvesse nenhum: nunca um retrato vazio.
- Quem veste a moldura recebe `frame` no `LevelFrame`: o Início, a Jornada, o aviso de quem saiu, o fim da partida, o placar, o sorteio da iniciativa, a
  abertura e a coleção. A lista das patentes, a comemoração do nível e o painel seguem com as insígnias: ali o assunto é a patente.
- A troca vale na tela na hora (`useWear`), com um pedido no ar por lugar: soltos, chegariam ao banco fora de ordem. A resposta acerta o resto do jogo
  por `ProgressStore.noteWorn`, e só no lugar pedido.
- A placa do nível, o medalhão do correio e o contador são do metal da moldura à vista (`pieceUrl`, no `ui/level/frames.ts`): patente ou moldura nova pede
  as três peças dela em `art/gerador/placas/pecas.ts`, ou o `level.test.tsx` reprova. O tamanho da placa sai do `--lado` do retrato, em todo lugar.
- O oponente vê a moldura e o título pelo assento (`seat.frame`, `seat.title`), que o servidor pergunta ao banco quando a pessoa senta: a troca vale
  a partir da próxima sala.
- Com a loja fechada, nada leva a `/loja`. O `colecao.spec.ts` roda contra as migrações de verdade, como o do painel.

## Loja (`/loja`, `src/ui/shop/`)

- O que se vende, a ordem e o preço vêm do banco (`wallet.shop`); a web só tem o nome, o desenho e a frase. Item novo na loja: a linha no catálogo
  (`private.game_values`, `shop`), o nome em `model/items.ts`, a frase em `model/shop-copy.ts` e a imagem. Sem o nome e a imagem, ele não aparece.
- O pedido leva o preço que a pessoa viu, e o banco recusa se já não é esse. Sem resposta não é recusa: a compra pode ter entrado, e "Tentar de novo"
  repete o mesmo pedido, que nunca cobra duas vezes. Nenhum texto pode dizer "não foi cobrado" nesse caso.
- Enquanto a resposta não vem, a janela não fecha: o Esc não faz nada, e o voltar do Android, que fecha o `<dialog>` sozinho, a reabre. O foco vai para o
  título, porque o botão apagado o soltaria.
- Toda resposta traz a carteira inteira: `useWallet.buy` a guarda e acerta o resto do jogo por `noteWallet`. A tela não faz conta de saldo.
- "Usar agora" passa a troca à coleção pela memória (`wear-intent.ts`), com a conta que pediu: quem a faz, e avisa se falhou, é a coleção.
- O palco e a linha de quem é a pessoa são os da coleção (`collection/stage.css`, `Who`). O `loja.spec.ts` roda contra as migrações de verdade.

## Amigos (`/amigos`, `/amigos/adicionar`, `/amigos/<amizade>`, `/amigo/<CÓDIGO>`; `src/ui/friends/`)

- Tudo vem do banco: quem aparece na busca, quem pode pedir, o que o perfil mostra e o limite. A web só tem os textos (`model/friends-copy.ts`, que só
  essas telas importam; smoke). O identificador da conta de outra pessoa nunca chega aqui: o que há é o da amizade, do pedido e do bloqueio.
- **Quem foi recusado ou bloqueado não pode perceber.** "Ninguém apareceu" é o mesmo texto para quem não existe, não deixou ou bloqueou, e o pedido recusado
  segue "Esperando resposta". Texto, atraso ou botão novo que só apareça num desses casos conta o segredo.
- `progress.friends` falso é desligado: o medalhão e o pedido do fim da partida somem, e `/amigos` leva ao Início só quando o próprio `my_friends`
  responde nulo (`'off'`), nunca por falta de resposta.
- Toda função que escreve devolve a lista inteira (`useFriends.send`), e um pedido por vez. Sem resposta não é recusa: o texto é o do item 5
  (`NOT_DONE_TEXT`), e repetir não faz duas vezes.
- As buscas são contadas por dia. O link de um código procura uma vez só ao abrir (também no modo estrito), e a mesma busca não se repete sozinha.
- O link aberto sem conta fica no `sessionStorage` só a partir do toque em "Entrar com Google" (`app/friend-link.ts`), e a volta do Google o gasta.
- As janelas vêm antes do recado na árvore, como no painel. O recado que passa de uma tela a outra é da conta que o deixou (`friend-notice.ts`).
- No fim da partida, o pedido (`useGameFriend`, `GameFriend`) chega depois do painel, porque o recibo ainda está a caminho do banco, e **não pega o foco**:
  ele é da Revanche, também ao voltar de "Ver a mesa". O jsdom não prova isso; o `amigos.spec.ts`, sim.
- O perfil mostra todos os decks e Coringas, porque hoje são de todos. Quando abrirem por nível (spec, §10), a lista do que a pessoa tem entra em
  `Looks`, no `FriendProfile.tsx`, e quem a manda é o `friend_profile`.
- **Convite para uma partida** (`app/challenge-friend.ts`): a ordem é sala, assento, aviso. O banco só guarda o aviso; quem diz se a sala espera é o
  `/api/rooms/<código>` (`roomOf`, pelo código **e** pelo apelido de quem chamou: o código se repete). Sem resposta, ninguém entra nem é dado por fechado.
- `accept_invite` só sai da Sala de espera (`useRoomInvite`), com o assento garantido, venha a pessoa pelo aviso, pelo link ou recarregando: "Caio aceitou!"
  nunca mente. Quem aceitou passa à sala pela memória (`model/invite-intent.ts`); ler não gasta, por causa do modo estrito.
- "Agora não", a sala que fechou e o bloqueio não contam nada a quem mandou: nenhum texto pode dar a entender.
- O quadro (`app/friend-news.ts`) é do inicial, e o vigia que pergunta (`app/friend-watch.ts`), não: quem só lê usa `useFriendNews`. O aviso (`InviteWatch`, no
  `App`) não aparece em `/amigos`, que tem o painel dele, nem durante uma partida: tela nova de partida entra no `AWAY`.
- O `amigos.spec.ts` e o `amigos-convite.spec.ts` rodam duas contas em dois navegadores contra as migrações de verdade, com tudo o que toca o banco na fila (`inLine`).

## Correio e conta bloqueada

- Quem recusa a conta bloqueada é o servidor. O `blocked` do `MailStore` (`app/mail.ts`) só escolhe o que aparece: nunca impede de tentar jogar, ou quem
  foi desbloqueado ficaria preso na aba velha. A recusa se reconhece pelo código (`ACCOUNT_BLOCKED` do servidor do jogo, `saysBlocked`; `BLOCK` do banco,
  `bankCode`), nunca pelo 403.
- Tela nova que a bloqueada não pode usar mostra o `BlockedPanel`, sem "Tentar de novo". A exceção é o painel (abaixo).
- O envelope conta carta por ler e presente por pegar. Ler marca as cartas, mas a resposta ainda as traz `read: false`: `noteCount` recebe só as com
  presente à espera (`giftWaits`), e os ids novos se somam, nunca se trocam.
- `--aviso-alto` (`account.css`) é a altura do aviso do Início, com o vão. Mudou o texto, meça de novo: o `conta.spec.ts` confere a rolagem.
- Os textos da tela moram em `model/mail-copy.ts`, que só ela importa (smoke). Item novo na carta segue a regra dos guizos.
- O acesso (`app/visit.ts`) só conta no site publicado, uma vez a cada 30 min por navegador, e diz só se há conta.

## Painel (`/painel`, `src/ui/admin/`)

- Quem protege é o banco: `42501` ou `BLOCK`, em qualquer resposta, troca a tela inteira pelo `NotFound`, também para quem administra e foi bloqueado: o
  aviso de bloqueio diria que ali há um painel. Pelo mesmo motivo, até a primeira resposta só há o "Carregando…".
- Recusa é a lista fechada de `app/admin.ts` (`REFUSALS`). O resto é "sem resposta", que se repete sem risco. Nunca `bankCode(error) !== null`: sem rede, o
  cliente do Supabase devolve código vazio, e com a sessão vencida, `PGRST303`.
- Toda ação devolve a conta como ficou, e a tela troca a linha por ela, sem fazer conta de saldo. Um pedido que escreve por vez (`useAdmin`).
- O id da carta é do conteúdo (`LetterForm`): a mesma carta leva o mesmo em toda tentativa, e a que mudou, outro. Um id novo para a mesma carta
  daria o presente duas vezes.
- No `PlayerSheet`, as janelas vêm antes do recado: atrás de um diálogo aberto a página é inerte, e o foco se perderia. O jsdom não vê isso; o
  `painel.spec.ts`, sim.
- Os textos moram em `model/admin-copy.ts`, que só a tela importa (`ADMIN_MARKS`, no smoke).
- O `painel.spec.ts` roda contra as migrações de verdade (`e2e/bank-rpc.ts`, pelo `rpc` do `mockAccount`). Com uma tela aberta, tudo o que toca o banco entra
  na fila (`inLine`), a limpeza entre os testes também: o `Bank.as` troca de conta em passos separados.

## Interface

- Botão de jogada novo: `TileButton`, quadrado só com figura (o principal da fase usa `wide`). Nome e detalhe ficam `sr-only` ligados por `aria-labelledby` (testes acham o botão por eles) e no `title`.
- Botão apagado por regra (não por trava curta) explica: `TileButton blocked`, ou `useBlockedTip` + `BlockedSeal` + `data-barrado`, sem `title`. O `disabled` nativo é a trava curta (envio, batida, reconexão) e ganha quando as duas valem; rádio ou chave travada segue `disabled` e quem explica é o `label`. Dica e balão são sempre o `TipCard`. A carta da mão tem três estados (joga, barrada por regra, cadeado). Na rodada de Ataque fora da sua vez (turno dele, janela de reação dele), a mão inteira fica no cadeado e o toque só mostra o balão; na sua janela de reação, a carta com jogadas da fase principal é barrada pelo momento (`WRONG_PHASE`) e se escolhe só para ver a barra; no Equipar, na ordem e na Ressurreição vale o balão. O passe automático só acontece com a mão vazia; o foco automático usa `button:not(:disabled):not([aria-disabled])`.
- Cor da face: vermelho só no Atacar, tinta nas especiais, ouro no Confirmar e na escolha principal, papel no resto.
- Texto à vista na mesa só para erro (jogada recusada), algo automático (passe) ou o "Compra extra +1" de quem ganhou a compra (autor, 2026-12-22); o resto é arte + `sr-only`.
- Exceção pedida pela spec: no Slot da Sorte, 'GIRAR', '{nome} vai girar…', 'CARTA ESPECIAL!' e 'USE AGORA!' ficam à vista, como os títulos das cenas.
- O `Stage` engole o clique que termina uma batida; `data-sem-pulo` é a exceção, nunca na barra de jogadas nem na mão.
- Arrastar é só um caminho a mais: toque e teclado continuam iguais, e o gesto (`useCardDrag`) não sabe regra. Nos testes, durante o arrasto `[data-card-id]` acha duas cartas (o fantasma é um clone).
- Mudou a duração da cura: mude no protocolo (`HEAL_MS`, `healsMs` em `stepAllowanceMs`, que servidor e treino leem), nunca só na web. O mesmo vale para a saída de fileira ao cemitério (`ROW_EXIT_MS`, `rowExitsMs`; `ROW_EXIT.beatMs` o lê). Instantes em `model/heal-motion.ts`; os da intro em `model/intro.ts`, nunca no CSS.
- Abertura do jogo (`ui/intro`): a logo dela é a do Início peça a peça (`menu/Emblem.tsx`), e pousa no lugar da de baixo: mudou a logo, as duas mudam. Os degradês são os do Início, que fica transparente, nunca `visibility: hidden` (os recortes sumiriam). Como o menu sai de baixo dela é o `data-chegada` (`MenuArrival`): peça nova com entrada no Início entra nessas regras do `menu.css`. O `abertura.spec.ts` mede o pouso.
- Abertura com os decks (partida 1 de toda sala online; `opening` no código, `peleja` no CSS e no som): a duração é `OPENING_MS`, no protocolo, que o servidor soma à folga da largada; instantes em `model/opening.ts`. Quem decide se ela toca é o ouvinte da sessão no `RoomGate`, antes de a tela desenhar o `state`: num efeito, a mesa piscaria. Sem o pedaço ou com a aba escondida, a mesa abre direto. No E2E a marca `coringa:abertura` a desliga; só o `peleja.spec.ts` a vê.
- Sorteio da iniciativa (toda partida online e de treino, revanche inclusive; fora do tutorial e do replay; `drawing` no código, `sorteio` no CSS e no som): só mostra o que o `createGame` sorteou, sobre a mesa travada. A duração é `INITIATIVE_DRAW_MS`, no protocolo, que o servidor e a `LocalRoom` somam à folga da largada; instantes, voltas e freada em `model/initiative-draw.ts`, nunca no CSS. A ponta para sempre no lado de quem ganhou, e o giro sai do código da sala e do número da partida, igual nos dois lados. Sem o pedaço ou com a aba escondida, a mesa abre direto, com a espada no retrato. A marca `coringa:abertura` também o desliga; só o `peleja.spec.ts` o vê.
- Animação só com `translate`/`scale`/`opacity` na cura; sem `filter` nem sombra com desfoque.

## Tela cheia (`src/ui/fullscreen/`)

- Todo toque que **começa uma partida** passa por `useBeforeMatch`: `before(() => começar())`. A pergunta é uma só, no `App` (`FullscreenGate`), e
  a mesa, a abertura com os decks, a roleta e o relógio só existem depois da resposta. Caminho novo de partida entra por ali, com um caso no
  `fullscreen.test.tsx`. Chame `before` no próprio toque, antes de qualquer `await`: depois dele o navegador recusa a tela cheia de quem marcou Sempre.
- Uma pergunta por partida, e nunca onde há relógio: o "Jogar" do oponente encontrado, a revanche e o replay não perguntam.
- A escolha (`coringa:tela-cheia`) fica no navegador, nunca na conta. Sair da tela cheia não a muda.
- Sem `document.fullscreenEnabled` (iPhone, e o jsdom dos testes) nada disto existe. No E2E a marca `never` dispensa a pergunta; só o
  `tela-cheia.spec.ts` a vê.

## Sair do jogo (`app/leave-game.ts`, `screens/Farewell.tsx`)

- O navegador quase nunca deixa a página fechar a aba: nenhum texto pode prometer isso. O `leaveGame` desliga a tela cheia e troca a tela pela despedida, o que
  desmonta a sala, a fila ou o treino.
- A despedida é uma rota sem endereço (`farewell`, na memória do `router.ts`, sobre o `/`): recarregar abre o jogo. Nos testes, `navigate('/')` no
  `afterEach`, ou ela passa ao teste seguinte.
- No meio de uma partida online, sair é desistir, com o preço que o Desistir mostra: nunca uma segunda regra. A tela espera o fim da partida e o replay, no
  máximo 3 s (`useLeaveMatch`), e não tenta fechar a aba: a partida ainda vai para a conta.
- Sem conexão, o item segue aceso. "Sair do jogo" nunca é só "Sair": o da conta é "Sair da conta".

## Sons fora da partida

- Um ouvinte só (`ui/ui-sounds.ts`) toca o clique, a entrada, a volta, a escolha e a chave, pelo tipo do elemento: tela nova já soa sem chamar nada.
  Entrada de menu nova usa `.menu-item` ou `.menu-escolha`. A tela só chama `sound.play` quando o som espera uma resposta (`guizos`, `busca`).
- O tema do menu toca por rota (`MenuMusic`, no `App`): tela nova já o tem. A mesa manda na música enquanto está aberta (`music(null)` é silêncio,
  `music(undefined)` a devolve às telas). Cena que cubra as telas e queira silêncio faz como a `Opening`.

## Convite a um amigo (`RoomGate`, `Lobby`, `src/ui/invite/`)

- "Aceitar o desafio" já marca o pronto de quem chega, uma vez só e no ouvinte da sessão (`accepted`, no `RoomGate`). Quem volta pelo assento
  guardado, ou depois de uma queda, marca à mão. Assim o toque que larga é o de quem convidou: a prova de que há alguém olhando. Por isso não há "Estou
  pronto" sozinho na sala, e o servidor tira o pronto de quem fica quando o outro sai.
- Quem nunca jogou (`neverPlayed`: não fez nem pulou o tutorial e nunca salvou um apelido) vê o objetivo em três linhas (`Goal`) e joga a primeira
  partida por link na `GuidedTable`: a mesa de sempre com as dicas do tutorial (`useHints`, a mesma do `Tutorial`). Vale também para quem criou a sala. A marca
  `guided` mora no assento, para sobreviver à recarga. "Pular", ou o fim da partida, guarda `coringa:tutorial` e as dicas não voltam. O oponente não é avisado.
- A `GuidedTable` chega por `import()` (`guide-loader.ts`), pedida já na tela de entrada. Se não chegar, vai a mesa comum. Nos E2E, todo contexto é de quem já jogou:
  `noviceState()` faz um novato.
- `navigator.share` só na resposta direta a um toque, sem esperar rede antes. Falhou, o link aparece para copiar à mão (`useSend`).
- "Desafiar outro amigo" e "Desafiar um amigo", no fim da partida, chamam `requestChallenge` e vão a `/jogar`, que cria a sala sozinha se há apelido
  (`challenge-intent.ts`, na memória de propósito: recarregar não cria outra). A virada que o convite conta é a do `useMatchStory`.
- A vida do convite vem em 300 (`FRIEND_HP`, no `PlayOnline`); a busca e o treino seguem em 500. O E2E de partida longa marca 500 (`chooseHp`).
- Os textos moram em `model/invite-copy.ts`. Apelido em título ou botão pede `overflow-wrap: anywhere`: 20 letras W passam de 360 px.

## Busca de oponente (`/buscar`)

- Abrir a tela **é** entrar na fila: quem leva a ela chama `requestSearch` antes, e toda saída usa `replace`. A intenção (`queue-intent.ts`) mora
  na memória de propósito: recarregar não conta como busca nova.
- As bandeiras (`public/bandeiras/`) são servidas, nunca importadas: o Vite embutiria as pequenas no JavaScript.
- No E2E a fila é uma só: feche todo contexto que abriu `/buscar` (um esquecido vira o oponente do teste seguinte). Para medir a tela, use a
  fila de mentira do `busca.spec.ts`. O limite é de 20 conexões por minuto.

## Chat (`src/ui/chat/`)

- Quem tem o chat é a sala (`useRoomChat`, no `RoomGate`); a mesa e o lobby leem o `ChatContext`. Sem sala é `null`, e nada aparece.
- O balão sai do `anchor` (o retrato na mesa, o apelido no lobby) e vai para a camada do topo (`popover`), ou para dentro do diálogo aberto. Tela
  nova que cubra a mesa sem ser `<dialog>` nem cena entra no `covered()`, ou a mensagem que chega com o chat aberto passa despercebida.
- O botão mora com o da consulta (`corner`, no `Table.tsx`). No campo do oponente ele quebra a linha do Equipar em duas, e os campos rolam no PC
  de 1536 × 730. Clicar fora fecha a conversa; clique em `<dialog>` não conta.
- O filtro e a recusa são do servidor (`core/chat-filter.ts`), só na busca. A web mostra o texto do `ack`.

## Invioláveis

- Fotossensibilidade: no máximo 1 inversão de tela por cena, mantida ≥ 300 ms; nunca mais de 3 transições claro ↔ escuro em 1 s; com movimento reduzido, nenhuma. Não afrouxe os testes.
- Arte só original: nada de copiar ou traçar obra existente. Fonte nova só SIL OFL ou equivalente, listada em `LICENSES.md`.
- Números de jogo (vida, ATK/DEF, relógio, placar) em fonte de texto com `tabular-nums`, sem textura.
- Arte: `art/LEIAME.md`; logo LUSACAN: `src/assets/lusacan/LEIAME.md`.
