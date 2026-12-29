# Painel, correio e bloqueio, PR 2: o jogo

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans, na própria sessão, sem subagentes. Os passos usam `- [ ]`.

**Objetivo:** a pessoa lê as cartas e pega os presentes, a conta bloqueada não entra em sala nem na fila, e o jogo conta quantas vezes é aberto.

**Arquitetura:** o servidor pergunta `is_blocked` ao banco nas quatro portas (criar, entrar, buscar e trocar apelido), com 1 segundo de prazo, e sem resposta deixa jogar. A web guarda
num lugar só, por conta, o número do envelope e se ela está bloqueada; o correio é uma tela sob demanda. O acesso sai do `main.tsx` e entra no banco por `POST /api/visit`.

**Peças:** Cloudflare Workers e Durable Objects, Supabase (já com as funções, PR 1), React, Vite, Vitest e Playwright.

**Especificação:** `docs/superpowers/specs/2026-12-28-painel-jogadores-design.md` (§3.3, §4, §6, §7, §8 e a parte 2 do §9). No visual, o protótipo da pasta ao lado, menos o que o quadro
abaixo muda.

**Estado:** escrito em 28/12/2026 contra a `main` `8e9b1e2d` e aprovado pelo autor no mesmo dia. **Feito:** na `main` pelo PR 135 (`d42aa607`) e no ar
desde 28/12/2026. Só falta provar o bloqueio no site, que pede uma segunda conta.

**Não muda:** o banco (sem migração), as regras do jogo (`RULES_VERSION`) e o protocolo da sala (`PROTOCOL_VERSION`). O painel é o PR 3.

## O que o autor decide

Item sem marca está recusado. As medidas são de 28/12/2026, no Início de hoje, com um envelope e um aviso de mentira injetados na página, em 17 tamanhos de tela, de 320 × 568 a 1536 × 730. As duas primeiras linhas
estão na foto `2026-12-28-painel-jogadores-prototipo/inicio-360x640.webp`.

| # | O que não bate | Recomendação | Por quê |
|---|---|---|---|
| 1 | O envelope do protótipo **cobre a logo** nos celulares baixos: em 360 × 640, 58% dele cai em cima dela. O §7 proíbe | Ao lado do avatar, mas alinhado ao alto: 40 px de desenho, 44 de toque, e o número no canto esquerdo. No PC, como no protótipo | Não toca na logo em 360, 390 e 412 px nem no PC. Em 320 × 568 ainda encosta (13%). Embaixo do avatar, a outra saída, encosta em 360 × 640 e 360 × 740 |
| 2 | O aviso da conta bloqueada, posto como no protótipo, **faz o Início rolar** nos nove tamanhos em que o medi assim. Mesmo com a altura dele descontada da logo, 360 × 520 e 320 × 568 ainda rolam | Para a conta bloqueada, o aviso ocupa o lugar da **Jornada**, que some da lista | A Jornada deixa de valer para ela (§4.2): a entrada levaria a uma tela sem nada. Assim, com os itens baixos nos celulares baixos, nenhum dos 17 tamanhos rola, e a logo fica com 193 px em 360 × 640, contra 130 com a Jornada |
| 3 | Quem abre `/jornada` bloqueado leria "Sem resposta" e "Tentar de novo" | O mesmo aviso, com o botão **Treinar** | Tentar de novo nunca daria certo |
| 4 | Bloqueada, a vitória no treino tentaria três vezes e diria "Não deu para registrar o XP deste treino" | Parar na primeira recusa e não mostrar nada de XP | O aviso do Início já disse o que vale. O treino em si não muda |
| 5 | A mochila só lista movimento com guizos. **Carta só com o ovo não aparece**, nem desfazê-la: a web também descarta o `-1` que o banco grava | O nome do item na linha: "Presente: Ovo surpresa" e "Acerto: Ovo surpresa". Só nas cartas; o item que vem do nível continua fora | O §4.1 pede "Presente" para o que entrou por carta |
| 6 | O desenho não diz o que a tela mostra com os guizos desligados e um presente à espera | No lugar de **Pegar**: "Os guizos estão desligados agora. O presente espera por você." | O banco recusa pegar (`55000`), e o presente não vence |
| 7 | `/privacidade`: o desenho não diz que o navegador guarda a hora da última abertura. E a linha do alto diz "Isto vale para quem entra com o Google", mas o acesso conta também quem não tem conta | Uma frase a mais e a linha do alto acertada (o texto inteiro está logo abaixo) | A página promete dizer o que se guarda, e de quem |

### O texto da `/privacidade`

O seu ok aqui vale para o texto. Antes de abrir o PR, ele vai de novo, na tela.

- **Em "O que guardamos":** "As cartas que o jogo manda ao seu correio, com os presentes, e quando você as leu. Se a sua conta for bloqueada, guardamos também quando e por quê."
- **Em "O que guardamos":** "Contamos quantas vezes o jogo é aberto por dia, por quem tem conta e por quem não tem. É só o número: não guardamos quem abriu. *Para não contar duas vezes, a hora da
  última abertura fica só no seu navegador.*" (em itálico, a frase nova)
- **Em "Quem vê":** "As suas cartas, só você e quem administra o jogo veem."
- **A linha do alto**, hoje "Você pode jogar tudo sem conta. Isto vale para quem entra com o Google.": "Você pode jogar tudo sem conta. Quase tudo aqui vale só para quem entra com o Google."

A cópia de segurança e o "Como apagar" já servem como estão: a cópia é do banco inteiro, e excluir a conta apaga as cartas e o bloqueio.

## Regras que valem em toda tarefa

- Repositório público: nenhum id, e-mail, chave ou número real em arquivo, teste, commit ou PR.
- A conta, o apelido e o IP nunca vão a log, mensagem nem contador.
- **Quem recusa é o servidor.** O "bloqueada" que a web guarda só escolhe o que aparece no Início e na Jornada; nunca impede de tentar jogar, ou quem foi desbloqueado ficaria preso na aba velha.
- A recusa se reconhece pelo código (`ACCOUNT_BLOCKED` no servidor do jogo, `BLOCK` no banco), nunca pelo status 403.
- Nada do jogo espera pelo correio. JavaScript inicial: 183,6 KB hoje, teto de 205.
- Até o deploy, ninguém escreve carta nem bloqueio no banco de verdade.
- Cada teste é visto falhar antes. Localmente, só os arquivos da tarefa; o resto é do pre-push e da CI. Nunca duas suítes juntas neste computador.
- Se a branch da E4 entrar na `main` antes, trazer a `main` e conferir `progress.ts`, a Jornada e a mochila, que ela também muda.

## Foco da revisão

1. **O banco lento ou fora do ar.** Todo mundo cria, entra e busca, no máximo 1 segundo depois. Tarefa 1.
2. **Desbloqueada com a aba aberta.** Joga na primeira tentativa, sem recarregar. Tarefa 4.
3. **"Pegar" com a resposta perdida, ou tocado duas vezes.** Paga uma vez, e a tela se acerta na próxima resposta. Tarefa 5.
4. **O selo "Nova".** Continua até sair da tela, mesmo depois de pegar um presente, que devolve as cartas já lidas. Tarefa 5.
5. **Trocar de conta com um pedido no ar.** Nenhuma carta, número ou bloqueio de uma aparece na outra. Tarefas 3 e 5.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `server/src/worker/bank.ts` | `isBlocked` e `countVisit` |
| `server/src/worker/blocked.ts` (novo) | A pergunta das quatro portas, com o que fazer sem resposta |
| `server/src/worker/{router,queue}.ts`, `core/queue-core.ts` | As recusas e a rota do acesso |
| `protocol/src/queue.ts` | O motivo `ACCOUNT_BLOCKED` |
| `web/src/app/visit.ts` (novo), `main.tsx` | O acesso |
| `web/src/app/mail.ts` (novo), `ui/mail-context.ts` (novo) | O número do envelope e o "bloqueada", por conta |
| `web/src/app/letters.ts`, `model/mail.ts`, `model/mail-copy.ts`, `ui/screens/Mail.tsx`, `ui/mail/mail.css` (novos) | O correio, fora do JavaScript inicial |
| `web/src/ui/menu/{MailButton,BlockedNotice}.tsx` (novos), `account.css`, `Home.tsx` | O envelope e o aviso |
| `web/src/{app/supabase.ts,app/account.ts,app/progress.ts,app/App.tsx,app/router.ts}` | Os três pedidos, a recusa `BLOCK` e a rota |
| `web/src/ui/{useNickname.ts,screens/PlayOnline.tsx,screens/RoomGate.tsx,screens/Search.tsx,screens/Journey.tsx}`, `model/{nickname-claim,queue-copy}.ts` | Tentar jogar bloqueada |
| `web/src/{model/wallet.ts,model/wallet-copy.ts,ui/coins/Backpack.tsx}` | O ovo na mochila |
| `web/test/ui/account-harness.tsx`, `web/e2e/helpers.ts` | A conta de mentira ganha o correio e o bloqueio |
| `web/src/ui/screens/Privacy.tsx`, `web/scripts/smoke.ts`, `CLAUDE.md` da web e do servidor | A privacidade, o teto e as regras |

---

### Tarefa 1: o servidor recusa a conta bloqueada

**Entrega:**

```ts
// bank.ts: prazo próprio de 1_000 ms; hoje `ask` só tem o de 3 s
isBlocked(account: string, env: BankEnv): Promise<Reply<boolean>>
// blocked.ts: convidado → false, sem pergunta; sem resposta → false, com `bank.failed` no log
isAccountBlocked(account: string | undefined, env: BankEnv): Promise<boolean>
// queue-core.ts
onQueueMessage(sockets, socketId, raw, place, ctx, account?: string, blocked = false): QueueEffects
```

`QueueEndReason` ganha `'ACCOUNT_BLOCKED'`. HTTP: 403 `ACCOUNT_BLOCKED`, "esta conta está bloqueada".

- [x] **Testes que falham, HTTP** (`test/worker/blocked.test.ts`, com um banco de mentira que responde pelo nome da função): bloqueada → 403 `ACCOUNT_BLOCKED` em criar, entrar e trocar apelido, sem sala criada, sem cadeira ocupada e sem `claim_nickname`; não bloqueada → 201, 200 e 200; convidado e login vencido → jogam, e `is_blocked` nunca é chamada.
- [x] **Testes que falham, sem resposta:** 500, sem rede, resposta que não é `true` nem `false`, e pendurado (passa em 1 s, com relógio falso) → a sala nasce; o log diz `is_blocked` e o motivo, e nunca a conta.
- [x] **Testes que falham, a fila:** bloqueada → `ended` com `ACCOUNT_BLOCKED`, socket fechado, sem contar `search`; com o banco pendurado para uma pessoa, outra entra e acha par sem esperar por ela; protocolo velho continua fechando com `PROTOCOL`, antes de tudo.
- [x] **Teste que falha, quem já está sentado:** bloqueada depois de entrar, reconecta com o token, joga e pede revanche.
- [x] Ver falhar e escrever. Em criar, a pergunta vem depois de conferir o corpo e antes do laço de códigos; em entrar, antes de falar com a sala; no apelido, depois do login; na fila, ao lado de `accountFrom`, fora do `#enter`, e o núcleo confere depois do protocolo e antes do apelido.
- [x] `END` do `queue-copy.ts` ganha o título "Sua conta está bloqueada" e a linha "Você ainda pode treinar. Para falar com a gente, use o contato em Privacidade.". `endCopy` de motivo desconhecido devolve o de `REFUSED`: uma aba antiga não quebra na próxima vez que nascer um motivo.
- [x] Acertar os testes que fingem o banco com alguém na conta, para responderem `false` a `is_blocked`: `nickname.test.ts` (lê o primeiro pedido e as linhas do log; com tudo pendurado, 503 em 4 s), `card.test.ts` (lê o primeiro pedido), `receipts.test.ts` (tomaria a pergunta por um recibo) e `login.test.ts` (responde tudo com um cartão). Rodar os do servidor de `worker` e `core`. Commit.

### Tarefa 2: os acessos

**Entrega:**

```ts
// servidor
countVisit(signed: boolean, env: BankEnv): Promise<Reply<null>>
POST /api/visit  { signed: boolean }  → 204, sempre
// web, app/visit.ts
SITE_HOST = 'jogodocoringa.com.br'; VISIT_GAP_MS = 1_800_000   // chave 'coringa:acesso'
reportVisit(deps: { host: string; store: KeyValueStore; now: number; send: (signed: boolean) => void }): void
```

- [x] **Testes que falham, servidor** (`test/worker/visit.test.ts`): `{ signed: true }` e `{ signed: false }` da própria origem → 204 e um `count_visit` com o valor; origem de fora, sem origem, corpo quebrado, grande ou de outro tipo, e acima do limite → 204 e nenhum pedido ao banco; a resposta sai com o banco ainda pendurado; 60 acessos não gastam o limite de entrar em sala do mesmo IP; `GET` → 404; nada no log além do motivo da falha.
- [x] Escrever: chave `visit:` + IP no `JOIN_LIMITER`, que conta à parte, sem limitador novo. `waitUntil` vem de `cloudflare:workers`, que já está nos tipos: `handle` não muda. Se o ambiente de teste não o tiver, um terceiro parâmetro opcional.
- [x] **Testes que falham, web** (`test/model/visit.test.ts`): manda uma vez e guarda a hora **antes** de mandar; de novo com 29 min 59 s, não; com 30 min, sim; hora guardada no futuro ou estragada, sim; `localhost`, `127.0.0.1` e outro endereço, nunca; com e sem conta, `true` e `false`; o corpo só tem `signed`, e o pedido não leva cabeçalho de login. Mais um: `SITE_HOST` é o da rota do `wrangler.jsonc`.
- [x] Escrever e chamar do `main.tsx`, com `keepalive` e o erro calado. Quem decide é o endereço, e não `import.meta.env.PROD`: o E2E serve a mesma construção. Ver passar. Commit.

### Tarefa 3: o envelope e o aviso no Início

**Entrega:**

```ts
// AuthPort (account.ts, supabase.ts)
mail(): Promise<unknown>; letters(): Promise<unknown>; takeGift(letter: string): Promise<unknown>
bankCode(error: unknown): string | null              // o `code` do banco; o PR 3 usa para o 42501
// app/mail.ts, um por controlador, como o ProgressStore
interface MailSnapshot { count: number | null; blocked: boolean }
class MailStore { subscribe; getSnapshot; refresh(): Promise<void>; noteBlock(blocked: boolean): void; noteCount(count: number): void }
mailOf(controller: AccountController): MailStore
// ui/mail-context.ts
useMail(): MailSnapshot & { store: MailStore | null }
```

- [x] **Testes que falham, o guarda** (`test/model/mail-store.test.ts`): resposta 2 → `count: 2`; 0 → 0; `BLOCK` → `blocked`, e a próxima resposta boa o tira; sem rede, pendurado (10 s) ou resposta estranha → fica o que já se sabia; a resposta velha não desfaz a nova, nem o `noteCount` que veio depois dela; trocar de conta zera tudo, também com o pedido no ar; o convidado não pergunta nada.
- [x] **Testes que falham, o Início:** o convidado não tem envelope; com conta, link para `/correio` chamado "Correio", e "Correio, 2 por abrir" com o número; sem resposta, o envelope sem número; bloqueada → aviso com `role="status"`, sem envelope e sem Jornada, com três itens, e o menu do avatar inteiro (partidas anteriores, sair e excluir a conta); cada volta pergunta de novo; axe sem violação.
- [x] Escrever. `my_progress` também passa por `private.me()`: `ProgressStore.refresh` conta ao `MailStore` a recusa e a resposta boa, e assim a Jornada aberta pelo endereço também sabe. No aviso, "Privacidade" é link.
- [x] CSS: envelope fixo a 10 px do alto e 88 da direita nos celulares baixos (92 nos outros), e a 58 e 130 px no PC, **igual com e sem o nível**, para não pular quando ele chega. O aviso mediu 116 px a 320 de largura, 94 de 360 a 412 e 71 de 600 em diante, e entra na conta de `--emblema-alto`, como `--conta-alto`, e a lista de três itens com ele usa, nos celulares baixos, as mesmas regras da de quatro (`data-itens='4'`: item de 64 px, mini carta e letra menores), com a altura de três.
- [x] E2E, no teste dos cantos do `conta.spec.ts`: o envelope entra na lista dos cantos e não toca em nenhum desenho da logo (menos em 320 px); com a conta bloqueada, os sete tamanhos de hoje e mais 412 × 915, 600 × 600 e 768 × 600 não rolam. O Chromium escreve no console toda resposta 4xx, e `failOnConsoleErrors` não abre exceção: os casos da conta bloqueada não o usam, como já faz o do apelido recusado. `mockAccount` ganha `mail`, `letters`, `take` e `blocked`; `fakeAccount`, os mesmos. Commit.

### Tarefa 4: tentar jogar bloqueada, a Jornada e o treino

**Entrega:** `Claim` ganha `{ kind: 'blocked' }`; `NicknameState` ganha `blocked: boolean` e `block(): void`; `TrainingAnswer` responde `{ kind: 'off' }` na recusa `BLOCK`. `BlockedPanel` é o aviso com o botão **Treinar**.

- [x] **Testes que falham, Jogar online e o link da sala:** `ACCOUNT_BLOCKED` ao criar, ao entrar ou ao reservar o apelido → o aviso no lugar dos formulários, sem assento guardado, sem mudar de tela e sem "O servidor não conseguiu responder"; na reserva, também com um apelido já confirmado, que hoje cairia em "não deu para guardar o apelido"; o Início já abre com o aviso.
- [x] **Teste que falha, desbloqueada com a aba aberta:** com o guarda ainda dizendo "bloqueada", `/jogar` mostra os formulários, e criar funciona.
- [x] **Testes que falham, a busca:** `ended` com `ACCOUNT_BLOCKED` → título e linha da Tarefa 1, só **Treinar com o bot**; sem "Buscar de novo" nem "Chamar um amigo".
- [x] **Testes que falham, a Jornada e o treino:** `my_progress` com `BLOCK` → o aviso, sem "Tentar de novo", também quando o nível já tinha chegado antes (o `ProgressStore` guarda o último, e a Jornada olha para ele primeiro); vitória no treino → um pedido só, e nada de XP na faixa do fim; sem rede, as três tentativas de sempre.
- [x] Escrever, ver passar com os testes de hoje dessas telas. Commit.

### Tarefa 5: o correio

**Usa:** `MailStore`, `BlockedPanel`. **Entrega:**

```ts
// model/mail.ts: a forma exata de `private.letter_json`
interface Letter { id: string; body: string; coins: number; items: Record<string, number>; sentAt: string; read: boolean; taken: boolean }
interface Mail { letters: Letter[]; coins: number | null }          // `null`: guizos desligados
parseMail(value: unknown): Mail | null                              // carta estragada sai, e as boas ficam
giftWaits(letter: Letter): boolean
// app/letters.ts: nenhum rejeita
type MailAnswer = { kind: 'mail'; mail: Mail } | { kind: 'blocked' } | { kind: 'silent' }
askLetters(controller): Promise<MailAnswer>; askGift(controller, letter: string): Promise<MailAnswer>
```

| Quando | Texto |
|---|---|
| Embaixo do título | Recados e presentes do Jogo do Coringa. |
| Vazio | Nenhuma carta por aqui. |
| Convidado | Entre com a sua conta para receber cartas e presentes. |
| Carregando | Buscando as suas cartas… |
| Sem resposta | Não deu para buscar as suas cartas agora. Nada se perdeu. |
| Pegar não deu certo | Não deu para pegar agora. O presente continua seu. |
| Guizos desligados | Os guizos estão desligados agora. O presente espera por você. |

- [x] **Testes que falham, o modelo e os pedidos** (`test/model/mail.test.ts`, `mail-ask.test.ts`): a resposta do banco como veio, com o ovo, sem presente e com `coins: null`; uma carta estragada sai; `BLOCK` → `blocked`; `55000`, sem rede e pendurado → `silent`; conta que mudou antes ou no meio → `silent`, sem pegar nada.
- [x] **Testes que falham, a tela** (`test/ui/mail.test.tsx`): da mais nova para a mais velha, com data, texto com quebra de linha, presente e assinatura; as não lidas com "Nova", que fica depois de **Pegar** e com a tela montada duas vezes (`StrictMode`); **Pegar** → um pedido por vez, o saldo do alto sobe, o carimbo "Recebido", o foco vai para ele e o leitor de tela ouve o prêmio; sem resposta → o erro, e tentar de novo manda o mesmo id; carta desfeita no meio some; item que a web não conhece → "Um presente", ainda com **Pegar**; guizos desligados → o texto, sem botão nem saldo; vazio, convidado, sem resposta e bloqueada; axe.
- [x] **Testes que falham, a volta ao Início, antes da resposta nova:** tudo lido e pego → sem número; carta nova sem presente, só lida → sem número; carta aberta com o presente deixado lá → 1. `noteCount` recebe quantas têm presente à espera (`giftWaits`), nunca as `read: false`: a resposta que marca como lida ainda as traz assim.
- [x] Escrever: rota `correio` em `lazyScreen`, com `key` pela conta; os ids não lidos se somam a cada resposta e nunca se trocam; o saldo é o `useCountUp` da Jornada. O visual é o do protótipo (`co-*` do `panel.css.txt`).
- [x] No `smoke.ts`, a marca do correio (`co-cartas` e "Nenhuma carta por aqui.") fora do JavaScript inicial. E2E `correio.spec.ts`, nos três tamanhos: o envelope com 2, abrir, pegar, voltar sem número; a conta bloqueada no Início, em criar e em `/correio`. Commit.

### Tarefa 6: o ovo na mochila

- [x] **Testes que falham** (`wallet.test.ts`, `journey-wallet.test.tsx`): `GIFT` com `{ ovo: 1 }` e 0 guizos → "Presente: Ovo surpresa", sem "0 guizos"; `{ ovo: -1 }` → "Acerto: Ovo surpresa"; com 30 guizos e o ovo → "Presente: Ovo surpresa" e +30; −30 → "Acerto", como hoje; `GIFT` só com item desconhecido e `LEVEL` só com item → fora da lista, como hoje.
- [x] Escrever: `Move.items` passa a aceitar inteiro negativo (só nele; `Prize` não muda), e `moveTitle` diz "Acerto" também quando o item é que saiu. Commit.

### Tarefa 7: a privacidade, os documentos, as fotos e o PR

- [x] O texto da `/privacidade` aprovado no quadro. `CLAUDE.md` da web (uma seção curta do correio e do bloqueio) e do servidor (a única pergunta que segura quem joga, e por quê; o acesso).
- [x] Fotos em 360 × 740, 390 × 844 e 1366 × 768, nos dois temas: o Início com o envelope, o Início bloqueado, o correio com cartas, o vazio, a recusa em Jogar online e a `/privacidade`. Uma folha por tela.
- [x] Autorrevisão contra o §4, o §6 e o §7, e o advisor. **Parar: mostrar o texto e as fotos ao autor.**
- [x] Com o ok dele: trazer a `main`, enviar (o pre-push roda o `pnpm check`), abrir o PR e ver `check` e `e2e` verdes na CI.

### Tarefa 8: no ar (só com o sim do autor, um por passo)

- [x] Mesclar. Apagar o worktree e a branch.
- [x] Deploy, dele ou meu com o pedido dele. O servidor e a web vão juntos, e o banco já está pronto: não há ordem a cuidar. Conferir `/api/health`, um acesso contado e uma sala criada com a conta dele.
- [x] **A prova da parte 2, com a conta dele:** uma carta com 1 guizo → o envelope mostra 1, a carta abre, **Pegar** paga uma vez, e a Jornada diz "Presente". Vai por `admin_send_letter`, numa consulta com o login dele simulado, como na conferência do PR 1: SQL solto é recusado (`42501`). O id não entra em arquivo nenhum. Depois, `admin_undo_letter`: ficam no extrato dele duas linhas, "Presente" e "Acerto", e o saldo volta ao de antes.
- [ ] O bloqueio de verdade só com uma conta de teste, se ele quiser criar uma. Na conta dele, não: ela administra.

## Como se prova a "Pronta quando" antes do deploy

| O desenho pede | Onde fica provado |
|---|---|
| A carta chega e paga uma vez | No banco, pelos testes do PR 1 (`letters.test.ts`, em PGlite) |
| A carta é lida | Na web, com respostas na forma exata do `letter_json`; e ao vivo, na Tarefa 8 |
| A bloqueada não entra em sala nem na fila | No servidor, no workerd de verdade, com o banco de mentira (Tarefa 1) |

## Confiança

**Média.** O servidor e os pedidos seguem moldes que já existem e estão testados. O que mais pode mudar é o visual do Início: medi o envelope e o aviso com peças de mentira, e as fotos de verdade
podem pedir um acerto de poucos pixels. Um ponto técnico em aberto: o `waitUntil` importado no ambiente de teste, com a saída já escrita na Tarefa 2.
