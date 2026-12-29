# Painel, correio e bloqueio, PR 3: o painel

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans, na própria sessão, sem subagentes. Os passos usam `- [ ]`.

**Objetivo:** em `/painel`, quem administra vê as contas e o histórico, manda e desfaz cartas, e bloqueia e desbloqueia contas, no celular e no PC, sem escrever SQL.

**Arquitetura:** uma tela sob demanda, que só fala com as seis funções `admin_*` já no ar. Os quatro pedidos que escrevem passam por um caminho só, que separa quatro respostas: feito, recusado, sem permissão e sem
resposta. Toda ação devolve a conta como ficou, e a tela troca a linha por ela, sem fazer conta de saldo.

**Peças:** React, Vite, Vitest e Playwright; no E2E, também o banco de teste do servidor (PGlite, com as migrações de verdade).

**Especificação:** `docs/superpowers/specs/2026-12-28-painel-jogadores-design.md` (§3 inteiro, §5, §7, os testes de tela do §8 e a parte 3 do §9). No visual, o protótipo da pasta ao lado, menos o que o quadro
abaixo muda.

**Estado:** escrito em 29/12/2026 contra a `main` `965677d3`. **Aprovado pelo autor em 29/12/2026, com as nove recomendações do quadro abaixo.** As Tarefas 1 a 6 foram
feitas em 29/12/2026, na branch `painel/painel`, com a `main` até a `f782ddf8`; da 7, os documentos, as fotos, aprovadas por ele
no mesmo dia, com a linha B da lista no celular, e o PR, enviado com o ok dele. Mesclar e publicar (Tarefa 8) pedem outro sim, um por passo.

**Não muda:** o banco (sem migração), o servidor do jogo, as regras (`RULES_VERSION`) e o protocolo (`PROTOCOL_VERSION`).

## O que o autor decide

Item sem marca está recusado.

| # | O que falta ou não bate | Recomendação | Por quê |
|---|---|---|---|
| 1 | No protótipo, confirmar é instantâneo. De verdade há um pedido no ar, de até 10 segundos, e a janela de confirmação não tem espera. O campo do motivo, onde o §7 o põe (no `children`), entraria na descrição que o leitor de tela lê ao abrir, e o botão de "Desbloquear" sairia vermelho | A janela fecha ao confirmar, e a **ficha** mostra "Bloqueando…", depois o acerto ou o erro com **Tentar de novo**. O motivo fica embaixo do texto da janela, em lugar próprio. "Desbloquear" sai em ouro | É como "Partidas anteriores" e "Excluir conta" já fazem. Segurar a janela aberta teria um defeito: o Voltar do Android a fecha por fora, e o erro ficaria escondido. As três telas que usam essa janela hoje não mudam |
| 2 | O §3.7 não diz o que mostrar quando o banco **recusa** no meio do caminho: a conta foi excluída, foi bloqueada em outra aba, ou os guizos foram desligados | Um texto para cada caso (abaixo), e a lista é buscada de novo | "Sem resposta. Tentar de novo" mentiria: tentar de novo nunca daria certo |
| 3 | A carta ficou sem resposta, e você quer **mudá-la** antes de mandar de novo. O §8 manda sortear outro id, mas a primeira pode ter chegado: a pessoa receberia dois presentes | **Voltar** busca a lista antes. Se a carta já chegou, o formulário fecha e a ficha diz que ela foi. Se não, ele abre para mudar | O §1 chama presente em dobro de fracasso. Se nem a lista responder, o formulário abre assim mesmo; se as duas chegarem, a ficha mostra as duas, cada uma com **Desfazer** |
| 4 | Três textos do desenho ou do protótipo não servem a todos os casos: "não manda duas vezes" não vale para desfazer nem bloquear; o de desfazer supõe se o presente já foi pego, e a tela pode estar velha; "Bloquear Sem apelido?" | Os textos da tabela abaixo | São verdade nos dois casos, e a conta sem apelido vira "esta conta" no meio da frase |
| 5 | A página seguinte não chega | A lista de agora continua, com o aviso e **Tentar de novo** junto dos botões | Perder a página que já estava na tela não ajuda. Na primeira busca, sem nada na tela, o aviso ocupa o painel, como no §3.7 |
| 6 | "Nada diz que há um painel", mas até o banco responder a tela tem que mostrar algo; e quem não administra, sem internet, leria "Não deu para buscar os jogadores agora." | Até a primeira resposta, só o "Carregando…" de toda tela. O texto do erro fica como está no §3.7 | O repositório é público, e o §2 já diz que o endereço também é. O que se protege são os dados, e quem os protege é o banco |
| 7 | A regra da web manda a conta bloqueada ver o aviso de bloqueio em toda tela nova | Em `/painel`, "Página não encontrada", como para qualquer outra pessoa | O aviso diria que ali há algo que a conta não pode usar |
| 8 | "Contados desde" só aparece em Tudo, mas a contagem começou em 28/12/2026: 7 e 30 dias também estão incompletos por enquanto. E o protótipo escreve as datas sem o ano, a três dias da virada | A linha aparece nos quatro períodos, e ela e "Conta criada em" levam o ano | Sem isso, 30 dias pareceriam poucos acessos até o fim de janeiro |
| 9 | `/privacidade`: ela não cita a data de criação da conta, que o painel mostra | Não mudar | O PR não guarda nada novo, e a página já diz que quem administra o jogo vê as partidas, os guizos, as cartas e o bloqueio |

### Os textos novos

Os outros são os do desenho e do protótipo, sem mudança.

| Quando | Texto |
|---|---|
| Esperando | Mandando… / Desfazendo… / Bloqueando… / Desbloqueando… |
| Sem resposta, na carta (já é do §3.7) | Sem resposta. Tentar de novo não manda duas vezes. |
| Sem resposta, ao desfazer, bloquear e desbloquear | Sem resposta. Tentar de novo não faz duas vezes. |
| A conta foi excluída (no alto da lista, porque a ficha some) | Esta conta não existe mais. |
| A conta foi bloqueada antes da carta | A carta não foi: esta conta está bloqueada. |
| Os guizos foram desligados antes da carta | A carta não foi: os guizos estão desligados. Ela só pode ir sem presente. |
| Qualquer outra recusa | O banco recusou o pedido. Nada mudou. |
| Desfazer, carta com presente | Ela some do correio. Se o presente já foi pego, volta o que a pessoa ainda não gastou. |
| Desfazer, carta sem presente | Ela some do correio. |
| Sem apelido, no meio da frase | Carta para esta conta / Mandar esta carta a esta conta? / Bloquear esta conta? |
| Histórico chegando / que não chegou | Buscando os números… / Não deu para buscar os números agora. |

## Regras que valem em toda tarefa

- Repositório público: nenhum id, e-mail, chave ou número real em arquivo, teste, commit ou PR. As contas dos testes são inventadas.
- **Quem protege é o banco.** `42501` ou `BLOCK`, em qualquer resposta e a qualquer hora, troca a tela inteira por `NotFound`, e nada da lista fica na página.
- **Recusa é uma lista fechada:** `P0002`, `NMAIL`, `55000`, `22023` e `23505`. O resto é "sem resposta", que pode ser repetido sem risco. Nunca `bankCode(error) !== null`: conferido em 29/12, o cliente do Supabase devolve
  código **vazio** sem rede, nenhum num 503, e `PGRST303` com a sessão vencida.
- Um pedido que escreve por vez. Enquanto ele está no ar, as linhas, as páginas e os botões da ficha ficam travados; **Início** e **Histórico**, não.
- As páginas contam do **1** (o protótipo conta do 0), e vale o `page` que volta. Uma página só não mostra os botões nem o "1 a 4 de 4".
- O item da carta é o que a web conhece, que veio em `letterItems` e que não é `cardOnly`. Com `coins: null`, somem os guizos **e** os itens: o banco recusa os dois.
- `visitsSince` é só o dia ("2026-12-28"): formata-se pelo texto. Por `new Date`, em Brasília ele viraria 27/12.
- Buscar a lista de novo não fecha a ficha aberta, nem apaga o que se escreveu nela, mesmo que a conta não venha: quem joga nesse meio-tempo muda de página. Só `P0002` a tira da tela.
- O foco nunca se perde: ele vai ao recado da ficha quando o pedido **começa** (o botão que o abriu fica travado) e segue lá com a resposta; depois de trocar de página ou de a ficha sumir, vai ao bloco **Jogadores**.
- Os textos moram em `model/admin-copy.ts`, que só a tela importa. Nada do painel no JavaScript inicial além da rota e dos seis pedidos do `AuthPort` (188,1 KB de 205 na `f4cb12bd`).
- O CSS do painel é dele (`pn-*`). Do que é de outra tela, importa de verdade o que usa: `level/journey.css` (`jornada-linhas`) e `coins/top-bar.css` (`gz-alto`). `mail.css` não entra.
- Nada de `app/ask.ts`: a E4 cria um com esse nome, que não distingue recusa. O daqui é privado de `app/admin.ts`.
- Cada teste é visto falhar antes. Localmente, só os arquivos da tarefa; o resto é do pre-push e da CI. Nunca duas suítes juntas neste computador.
- Se a branch da E4 entrar antes, trazer a `main` e conferir `AuthPort`, `items.ts` (o campo `art` da imagem), `account-harness.tsx`, `helpers.ts` e o `CLAUDE.md` da web.

## Foco da revisão

1. **A carta chegou, e a resposta se perdeu.** Tentar de novo não manda outra, e **Voltar** descobre que ela foi. Tarefa 4.
2. **A tela velha.** A conta excluída, bloqueada ou com os guizos desligados em outro lugar recebe um texto verdadeiro, e a lista se acerta. Tarefas 3 e 4.
3. **A conta ou a permissão que muda com a tela aberta.** Nada da lista continua na página, nem a resposta que chega depois. Tarefa 2.
4. **O apelido de 20 letras W, a conta sem apelido e a carta de 300 letras sem espaço,** a 360 px: nada passa da largura. Tarefa 6.
5. **O Voltar do Android e o Esc na janela do motivo.** Fecham sem mandar nada, e reabrir vem com o campo vazio. Tarefa 3.

## Arquivos

| Arquivo (em `packages/web/`) | O que faz |
|---|---|
| `src/model/admin.ts` (novo) | A forma do que o banco devolve, conferida |
| `src/model/admin-copy.ts` (novo) | Os textos, e as contas de texto (tempo, estado da carta, datas com ano) |
| `src/app/admin.ts` (novo) | Os três pedidos, com as quatro respostas |
| `src/app/account.ts`, `src/app/supabase.ts` | Seis funções a mais no `AuthPort` |
| `src/app/router.ts`, `src/app/App.tsx` | A rota `panel` |
| `src/model/mail.ts`, `src/model/items.ts` | `parseLetter` passa a ser exportada; `giftItems` |
| `src/ui/screens/AdminPanel.tsx` (novo) | Quem vê, a lista e as páginas |
| `src/ui/admin/useAdmin.ts` (novo) | A página de agora e o pedido em curso |
| `src/ui/admin/{PlayerSheet,LetterForm,HistoryDialog}.tsx`, `src/ui/admin/admin.css` (novos) | A ficha, a carta, o histórico e o estilo |
| `src/ui/table/ConfirmDialog.tsx` | `tone` e `field`, os dois opcionais |
| `scripts/smoke.ts` | A marca do painel, nos dois laços |
| `test/admin-fixtures.ts` (novo), `test/ui/account-harness.tsx`, `e2e/helpers.ts` | As contas de mentira |
| `e2e/painel.spec.ts`, `e2e/bank-rpc.ts` (novos), `playwright.config.ts` | O E2E contra o SQL de verdade |
| `CLAUDE.md` da web, o desenho e o plano do PR 2 | As regras e o que ficou para trás |

---

### Tarefa 1: os pedidos e a forma das respostas

**Entrega:**

```ts
// model/admin.ts
interface Player { id: string; me: boolean; nickname: string | null; createdAt: string; level: number; coins: number | null; games: number; wins: number;
  minutes: number; trainings: number; lastPlayed: string | null; blocked: { reason: string; at: string } | null; letters: Letter[] }
interface PlayersPage { page: number; pages: number; total: number; letterItems: string[]; players: Player[] }
interface Period { visits: number; signedVisits: number; newAccounts: number; active: number; earlier: number; back: number; games: number; left: number }
interface History { day: Period; week: Period; month: Period; all: Period; visitsSince: string | null }
parsePlayer(value: unknown): Player | null; parsePlayers(value: unknown): PlayersPage | null; parseHistory(value: unknown): History | null
// model/items.ts
giftItems(allowed: readonly string[]): Item[]
// AuthPort
adminPlayers(page: number); adminHistory(); adminSend(player: string, letter: Draft); adminUndo(letter: string); adminBlock(player: string, reason: string); adminUnblock(player: string)
// app/admin.ts: nenhum rejeita
interface Draft { id: string; body: string; coins: number; items: Record<string, 1> }
type Deed = { kind: 'send'; player: string; letter: Draft } | { kind: 'undo'; player: string; letter: string }
  | { kind: 'block'; player: string; reason: string } | { kind: 'unblock'; player: string }
type Refusal = 'P0002' | 'NMAIL' | '55000' | '22023' | '23505'
type Answer<T> = { kind: 'done'; value: T } | { kind: 'refused'; code: Refusal } | { kind: 'hidden' } | { kind: 'silent' }
askPlayers(controller, page: number): Promise<Answer<PlayersPage>>; askHistory(controller): Promise<Answer<History>>; askDeed(controller, deed: Deed): Promise<Answer<Player>>
```

- [x] **Testes que falham, o modelo** (`test/model/admin.test.ts`): a resposta do banco como veio, com e sem apelido, saldo, última partida, bloqueio e cartas; `coins` negativo passa e `null` fica `null`; conta estragada sai, e as boas ficam; carta estragada sai só ela; sem `players`, ou com `page` 0, `null`; período sem um dos oito números, `null`; `visitsSince` nulo.
- [x] **Testes que falham, os itens:** `giftItems(['ovo'])` → o ovo; `['ovo', 'moldura-almanaque', 'novidade']` → só o ovo; `[]` → nenhum.
- [x] **Testes que falham, os pedidos** (`test/model/admin-ask.test.ts`): cada `Deed` chama a função certa com os argumentos certos; `42501` e `BLOCK` → `hidden`; cada um dos cinco códigos → `refused` com ele; `code: ''`, sem código, `PGRST303`, `57014`, resposta que não se lê e pendurado (10 s, relógio falso) → `silent`; o convidado não pergunta; conta que mudou antes ou no meio → `silent`, e nada é pedido em nome da outra.
- [x] Ver falhar e escrever. No `supabase.ts`, os argumentos levam os nomes do SQL: `page`; `player, letter, body, coins, items`; `letter`; `player, reason`; `player`.
- [x] `fakeAccount` e `mockAccount`: sem opção, toda função `admin_*` recusa com `42501`, que é o que o banco faz com qualquer pessoa. Hoje o `mockAccount` responderia 204 a elas, e o teste leria "sem resposta". `admin_` entra no `ACCOUNT_RPC`. Commit.

### Tarefa 2: a rota, a lista e as páginas

**Usa:** `askPlayers`. **Entrega:**

```ts
// router.ts: { name: 'panel' } em '/painel'
// useAdmin.ts
interface AdminState { page: PlayersPage | null; hidden: boolean; failed: boolean; asking: boolean; notice: string | null; turn(page: number): Promise<void>; reload(): Promise<PlayersPage | null> }
```

- [x] **Testes que falham, quem vê** (`test/ui/admin-panel.test.tsx`): convidado → `NotFound`, sem nenhum pedido; `42501` e `BLOCK` → `NotFound`, igual, letra por letra, ao de um endereço inventado; antes da resposta, só "Carregando…", sem a palavra "Painel" nem "jogadores"; sem resposta → "Não deu para buscar os jogadores agora." com **Tentar de novo**, que busca e mostra a lista.
- [x] **Testes que falham, o que muda com a tela aberta:** `42501` ao trocar de página → `NotFound`, sem nada da lista; sair da conta em outra aba → `NotFound`; entrar outra conta com um pedido no ar → a resposta velha não aparece.
- [x] **Testes que falham, a lista:** a ordem é a do banco; "Você · hoje, 21h40" na própria; "Sem apelido" com a inicial "?"; "Bloqueada" no lugar da data; "Sem partida registrada"; o saldo, e nenhum saldo com `coins: null`; o total no título; um nome do Google ou e-mail que viesse na resposta nunca aparece; axe sem violação grave.
- [x] **Testes que falham, as páginas:** "21 a 40 de 43"; **Anterior** e **Próxima** apagados nas pontas; uma página só, sem os botões; trocar fecha a ficha e leva o foco ao bloco; duas trocas seguidas → vale a última resposta; o banco devolve outra página (a 3 deixou de existir) → a tela mostra a que veio; a página não chega → a lista de agora, o aviso e **Tentar de novo**, que pede a mesma página; depois, a troca funciona.
- [x] Escrever, com a tela em `lazyScreen`, `key` pela conta e `LazyRoute title={NO_ANSWER_TITLE}`: sem título, o pedaço que não chega diria "Partidas anteriores". A inicial é `initialOf`, que não parte figurinhas ao meio.
- [x] `ADMIN_MARKS` no `smoke.ts` (`pn-lista` e "Só a sua conta abre esta tela."), nos **dois** laços: fora do inicial, e presente em algum outro pedaço. Rodar o smoke. Commit.

### Tarefa 3: a ficha, bloquear e desbloquear

**Usa:** `askDeed`. **Entrega:** `ConfirmDialog` ganha `tone?: 'danger' | 'gold'` (padrão `danger`) e `field?: ReactNode`, entre o texto e os botões e fora da descrição. `useAdmin` ganha:

```ts
deed: { deed: Deed; state: 'sending' | 'done' | 'silent' } | { deed: Deed; state: 'refused'; code: Refusal } | null
act(deed: Deed): Promise<void>; again(): Promise<void>; drop(): Promise<void>
```

`again` repete o mesmo objeto. `drop` larga o pedido sem resposta e chama `reload`.

- [x] **Testes que falham, a ficha:** os quatro números; "38 min" e "8 h 18"; "Conta criada em 26/12/2026"; o motivo do bloqueio; uma ficha aberta por vez; `aria-expanded` na linha.
- [x] **Testes que falham, bloquear:** sem motivo, ou só com espaços → "Escreva o motivo.", sem pedido; Cancelar, Esc e o fechamento que vem de fora (o evento `close` do navegador, que é o Voltar do Android) → nenhum pedido, e reabrir vem vazio; confirmar → a janela fecha, "Bloqueando…", um pedido com o motivo sem os espaços das pontas; feito → "Conta bloqueada.", o selo na linha, **Escrever carta** some, as cartas de antes ficam e o foco vai ao recado; na própria conta, o botão não existe.
- [x] **Testes que falham, desbloquear:** a janela sem campo e com o botão em ouro; Cancelar não manda nada; feito → "Conta desbloqueada.", e **Escrever carta** volta.
- [x] **Testes que falham, quando não dá:** sem resposta → o texto, e **Tentar de novo** manda o mesmo motivo; fechar a ficha, abrir outra ou trocar de página nesse estado é largar o pedido, e a lista é buscada de novo; `P0002` → "Esta conta não existe mais." no alto da lista, sem a conta; `22023` → o texto geral; `42501` → `NotFound`; com o pedido no ar, as linhas e as páginas travadas, e um segundo clique não manda nada.
- [x] **Teste que falha, o `ConfirmDialog`:** com `field`, a descrição lida é só o texto; sem os dois campos novos, os três usos de hoje iguais (os testes deles não mudam).
- [x] Escrever. O cadeado e o visual são os do protótipo. Commit.

### Tarefa 4: a carta e o desfazer

**Usa:** `giftItems`, `useAdmin`, `prizeText`, `hasGift`.

- [x] **Testes que falham, o formulário** (`test/ui/admin-letter.test.tsx`): sem mensagem → "Escreva a mensagem: o presente vai junto dela."; 1.001 guizos → "Até 1.000 guizos por carta."; 1.000 passa; os atalhos preenchem o campo e se marcam por ele; o contador diz "n de 300"; com `coins: null`, só a mensagem; sem item permitido, sem a lista de itens.
- [x] **Testes que falham, a pergunta:** "Mandar esta carta a Zé Trinca? Vai com 100 guizos e um ovo."; sem presente, "Ela vai sem presente."; **Voltar** não manda nada e deixa tudo como estava; **Sim, mandar** → um pedido, "Mandando…", depois "Carta a caminho do correio de Zé Trinca.", com a carta nova em "Cartas enviadas" e o formulário fechado.
- [x] **Testes que falham, o id:** é um UUID, sorteado quando a pergunta aparece; o mesmo em toda tentativa, e também ao voltar e perguntar de novo sem mudar nada; outro se mudar a mensagem, os guizos ou o item; outro na carta seguinte, mesmo com o texto igual.
- [x] **Testes que falham, sem resposta:** o formulário como estava, travado, com **Tentar de novo** e **Voltar**; **Voltar** com a carta já na lista → fecha e diz que ela foi; a conta veio sem ela → abre para mudar; a lista não respondeu, ou veio sem a conta → abre para mudar, com o texto escrito, e sem dizer que a carta não foi.
- [x] **Testes que falham, as recusas:** `NMAIL` → o texto, e a conta passa a bloqueada; `55000` → o texto, a mensagem fica e o presente some do formulário.
- [x] **Testes que falham, desfazer:** os quatro estados da carta (não lida; lida; lida, presente à espera; presente recebido); carta só com item desconhecido → "Um presente", nunca "Sem presente"; os dois textos da janela; Cancelar não faz nada; feito → "Carta desfeita.", o saldo e as cartas são os que o banco devolveu; sem resposta → **Tentar de novo** manda o mesmo id; na conta bloqueada também dá.
- [x] Escrever. O id sai de `crypto.randomUUID()` e fica guardado ao lado do conteúdo da carta: conteúdo diferente, id novo. Commit.

### Tarefa 5: o histórico

- [x] **Testes que falham** (`test/ui/admin-history.test.tsx`): cada abertura faz um pedido e começa em 7 dias; "Buscando os números…"; os quatro botões com os acessos; trocar de período muda as seis linhas sem outro pedido; as quatro notas de "Voltaram"; 11 de 87 → em vermelho, com "Passou de 1 em cada 10", e 1 de 10 → não; 0 de 0 → não; "Contados desde 28/12/2026." nos quatro períodos, com o fuso do teste em Brasília, e sem a linha se `visitsSince` é nulo; no pé, "Os acessos contam também quem joga sem conta. O resto, só quem tem.".
- [x] **Testes que falham, quando não dá, e fechar:** sem resposta → "Não deu para buscar os números agora." com **Tentar de novo**, e a lista de trás segue valendo; `42501` → `NotFound`; fecha no ×, no Esc e no toque fora, e o foco volta ao botão; axe.
- [x] Escrever, com o `Modal` e `closeOnBackdrop`. Commit.

### Tarefa 6: o E2E, contra o SQL de verdade

**Entrega:** `e2e/bank-rpc.ts`, que responde às funções do banco com o `Bank` de `packages/server/test/bank/bank.ts`; `mockAccount` ganha `rpc?: (name: string, args: Record<string, unknown>) => Promise<{ out: unknown } | { code: string }>`.

- [x] `bankRpc(bank, account)` põe os pedidos **em fila**: `Bank.as` troca de papel e de conta em passos separados, numa conexão só, e o Início manda dois pedidos ao mesmo tempo. Sem a fila, um responderia pelo outro.
- [x] `painel.spec.ts` entra no `testMatch` do `playwright.config.ts`, que é uma lista: fora dela, o arquivo nunca roda, e ninguém avisa.
- [x] **A história inteira, com duas pessoas,** a 390 × 844: quem administra manda uma carta de 100 guizos e um ovo → a outra abre `/correio` e pega → o painel mostra "presente recebido" e o saldo novo → desfazer → o saldo volta; bloquear → `/correio` da outra mostra o aviso → desbloquear → ela lê de novo. No banco: uma carta e dois movimentos na carteira.
- [x] **A resposta perdida:** o pedido chega ao banco e a resposta é cortada → "Sem resposta" → **Tentar de novo** → uma carta só no banco.
- [x] **45 contas:** as três páginas sem repetir nem perder ninguém, as pontas, e a volta ao alto do bloco.
- [x] **Quem não administra:** `/painel` igual a um endereço inventado, com a recusa vinda do SQL. O convidado, também, sem nenhum pedido ao banco.
- [x] **O tamanho,** em 360 × 640, 390 × 844 e 1366 × 768, nos dois temas: a lista, a ficha com o formulário, a janela do motivo e a do histórico sem passar da largura e sem violação no axe, com o apelido de 20 letras W, a conta sem apelido e a carta de 300 letras sem espaço. A janela do histórico rola por dentro em 360 × 520. A do motivo abre com o foco no campo, e o Esc a fecha.
- [x] Rodar só o `painel.spec.ts` e o `correio.spec.ts`, porque o `mockAccount` mudou. Commit.

### Tarefa 7: os documentos, as fotos e o PR

- [x] `CLAUDE.md` da web, uma seção curta: a lista fechada de recusas e por quê; `/painel` é a exceção do `BlockedPanel`; o id da carta; os textos e a marca no smoke; a fila do `bankRpc`.
- [x] O que ficou para trás: no plano do PR 2, a linha "Estado", a última caixa da Tarefa 7 e as da Tarefa 8, menos a do bloqueio de verdade. No desenho, as partes 1 e 2 feitas, e o que este quadro mudou no §3.2, no §3.5, no §3.7 e no §7.
- [x] Fotos em 360 × 740, 390 × 844 e 1366 × 768, nos dois temas, com 43 contas inventadas: a lista, a ficha, a carta com a pergunta, a janela de bloquear, a conta bloqueada, o histórico e o "Sem resposta". Uma folha por tela.
- [x] Autorrevisão contra o §3 inteiro, e o advisor. **Parar: mostrar as fotos ao autor.**
- [x] A linha B no celular, escolhida por ele: o apelido na linha inteira, e a data ou o selo ao lado do saldo (`admin.css`), com o vão até os dígitos medido no `painel.spec.ts`. As folhas da lista refeitas.
- [x] Com o ok dele: trazer a `main`, enviar (o pre-push roda o `pnpm check`) e abrir o PR.
- [ ] Ver `check` e `e2e` verdes na CI.

### Tarefa 8: no ar (só com o sim do autor, um por passo)

- [ ] Mesclar. Apagar o worktree e a branch.
- [ ] Deploy, dele ou meu com o pedido dele. Dizer antes tudo o que sobe junto: hoje o site está em `f4cb12bd`, e o #136 e o #137 ainda não foram publicados; o #138 está aberto. Conferir `/api/health` e abrir `/painel` com a conta dele.
- [ ] **A prova final, do autor (§9):** mandar a si mesmo uma carta com 10 guizos, pegar, desfazer e ver o saldo voltar; bloquear uma segunda conta sua, tentar jogar online com ela e desbloquear; abrir `/painel` numa janela anônima e ver o endereço que não existe; conferir que o acesso dela entrou em Hoje. A segunda conta precisa existir: é ele quem a cria.

## Como se prova a "Pronta quando" antes do deploy

O desenho pede: "Tudo do §3 funciona com o banco de teste". A Tarefa 6 faz isso ao pé da letra: a tela de verdade conversa com as migrações de verdade. Provei o caminho em 29/12, com um arquivo já apagado: o banco abre com 45 contas em
1,8 s, `admin_players(3)` devolve as 5 últimas, a carta repetida volta igual, a de mesmo id com outro texto é recusada (`23505`), e o typecheck e o lint aceitam o import. O que ele não prova é o Supabase no ar, que fica para a Tarefa 8.

## Confiança

**Alta** no banco e nos pedidos: as funções estão no ar e testadas, e o correio já usa o mesmo molde. **Média** no visual: o protótipo tem as medidas, mas as telas de espera, erro e recusa são novas, e as fotos podem pedir um acerto. O maior
risco de calendário é a E4, que mexe nas mesmas peças: quem abrir o PR por último faz a junção.
