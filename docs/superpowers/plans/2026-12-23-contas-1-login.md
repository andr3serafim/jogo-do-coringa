# Contas, PR 1: entrar com Google

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** quem quiser entra com Google pelo Início, vê a sua foto no canto, sai e exclui a conta; quem não quiser joga como hoje.

**Architecture:** o cliente do Supabase só chega por `import()`, quando a pessoa entra, volta do Google, sai ou exclui a conta. Quem está na conta é lido
da sessão que o próprio cliente guarda no navegador, sem rede ao abrir. Um controlador único (`AccountController`), criado no `App` como o de som,
publica o estado às telas por contexto. O servidor do jogo não muda.

**Tech Stack:** React 19, Vite, `@supabase/supabase-js` 2.121.0 (61 KB gzip, fora do inicial), Postgres no Supabase.

**Spec:** `docs/superpowers/specs/2026-12-23-contas-design.md`. O visual é o do protótipo em `2026-12-23-contas-direcoes/`, depois de aprovado.

## Global Constraints

- O histórico local não muda neste PR: "Partidas anteriores" segue no Início, para todos.
- JavaScript inicial ≤ 205 KB gzip; `supabase-js` nunca nele.
- `script-src` continua `'self'`. Entram só `https://ixzazahwpjkhyhbemieo.supabase.co` (`connect-src`) e `https://lh3.googleusercontent.com` (`img-src`).
- No repositório, só a URL e a chave `sb_publishable_…`. Nunca a chave de serviço nem o segredo do Google.
- Nome, e-mail e foto do Google nunca vão ao servidor do jogo, ao oponente nem ao diagnóstico.
- Nada da mesa, da busca ou do treino espera pela conta.
- Textos em pt-BR, identificadores em inglês, imports relativos com extensão.
- A conta do autor no Supabase tem outro projeto, que não é deste jogo: confira a referência antes de aplicar qualquer coisa.

## Review Focus

- Voltar da página do Google com o botão do navegador: o botão "Entrar com Google" não pode ficar travado em "Abrindo…" (Tarefa 3).
- Recarregar ou reabrir `/entrar?code=…` já usado: vai à mensagem de falha com saída, sem laço nem tela em branco (Tarefa 4).
- Sessão guardada estragada ou de outro formato: conta como convidado, sem quebrar o Início (Tarefa 2).
- Sair ou entrar em outra aba: esta aba acompanha (Tarefa 2).
- Nome muito comprido, sem nome ou foto que não carrega: o menu não estoura e mostra a inicial (Tarefa 3).

---

### Task 1: Exclusão da conta no banco

**Files:**
- Create: `supabase/migrations/20261223000000_excluir_conta.sql`
- Create: `supabase/LEIAME.md` (projeto certo, ordem banco → web, como aplicar, o que nunca vai ao repositório)

**Interfaces:**
- Produces: `rpc('delete_my_account')`, sem parâmetros nem retorno, só para `authenticated`.

- [ ] **Step 1: Escrever a migração**

A função com privilégio fica num esquema não exposto; a pública só a chama, com os direitos de quem chamou.

```sql
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'sem sessão' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end $$;
revoke all on function private.delete_own_account() from public;
grant execute on function private.delete_own_account() to authenticated;

create function public.delete_my_account() returns void
language sql security invoker set search_path = '' as $$ select private.delete_own_account() $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
```

- [ ] **Step 2: Provar antes de aplicar**, no projeto `ixzazahwpjkhyhbemieo`, com `execute_sql`: uma transação que cria as funções e dois usuários fictícios em `auth.users`, testa e termina em `rollback`:
  - com o papel `authenticated` e o `sub` do primeiro, a chamada apaga o primeiro e só ele;
  - com `anon`, erro `42501` (permissão negada);
  - com `authenticated` sem `sub`, erro `42501`.
- [ ] **Step 3: Aplicar** com `apply_migration`, nome `excluir_conta`; ver a versão em `list_migrations` e dar ao arquivo local o mesmo número.
- [ ] **Step 4: `get_advisors` (security).** Expected: nenhum aviso sobre estas funções.
- [ ] **Step 5: Commit** `feat(supabase): exclusão da própria conta`

### Task 2: Modelo e controlador da conta

**Files:**
- Create: `packages/web/src/model/account.ts`, `packages/web/src/app/supabase.ts`, `packages/web/src/app/account.ts`
- Modify: `packages/web/package.json` (`@supabase/supabase-js` fixo em `2.121.0`), `pnpm-lock.yaml`
- Test: `packages/web/test/model/account.test.ts`, `packages/web/test/model/account-controller.test.ts`

**Interfaces:**
- Produces, em `model/account.ts`:
  - `ACCOUNT_KEY = 'coringa:conta'`
  - `interface Account { id: string; name: string; photo: string | null }`
  - `readAccount(store: KeyValueStore): Account | null`
  - `initialOf(name: string): string`
  - `type SignInReturn = { kind: 'code'; code: string } | { kind: 'cancelled' } | { kind: 'failed' } | { kind: 'none' }`
  - `parseSignInReturn(search: string, hash: string): SignInReturn`
- Produces, em `app/account.ts`:
  - `interface AuthPort { signIn(redirectTo: string): Promise<void>; exchange(code: string): Promise<void>; signOut(): Promise<void>; deleteAccount(): Promise<void> }` (cada um rejeita em caso de erro)
  - `class AccountController { constructor(deps: { store: KeyValueStore; loadAuth: () => Promise<AuthPort>; origin: string }); getSnapshot(): Account | null; subscribe(fn: () => void): () => void; attach(target: Window): () => void; signIn(): Promise<void>; finish(code: string): Promise<void>; signOut(): Promise<void>; deleteAccount(): Promise<void> }`
- Produces, em `app/supabase.ts`: `loadAuth(store: KeyValueStore): Promise<AuthPort>`, o único arquivo que cita `@supabase/supabase-js`, por `import()`.

- [ ] **Step 1: Testes do modelo (falham)**
  - `readAccount`: sessão válida dá `{ id, name, photo }`; o nome vem de `full_name`, senão `name`, senão `'Jogador'`; a foto vem de `avatar_url`, senão `picture`, e só vale se for `https://lh3.googleusercontent.com/…`, senão `null`.
  - `readAccount`: chave ausente, JSON quebrado, `user` sem `id` e lista no lugar de objeto dão `null`.
  - `initialOf('  érica') === 'É'`; `initialOf('') === '?'`; `initialOf('🃏 Zé') === '🃏'`.
  - `parseSignInReturn`: `?code=abc` → `code`; `?error=access_denied` → `cancelled`; o mesmo erro só no hash → `cancelled`; `?error=server_error` → `failed`; vazio → `none`.
- [ ] **Step 2: Implementar `model/account.ts`** e ver passar: `pnpm --filter @coringa/web exec vitest run test/model/account.test.ts`
- [ ] **Step 3: Testes do controlador com `AuthPort` falso (falham)**
  - Criar o controlador com sessão guardada publica a conta e **não** chama `loadAuth`.
  - `signIn()` chama `auth.signIn('<origin>/entrar')`.
  - `finish('abc')` chamado duas vezes troca o código **uma** vez (o modo estrito do React monta duas) e publica a conta.
  - `finish` que falha rejeita e deixa `getSnapshot() === null`; uma nova chamada com outro código tenta de novo.
  - `signOut()` publica `null`.
  - Depois de toda operação, com sucesso ou falha, o controlador relê `readAccount(store)` e publica o que achou (o evento `storage` não dispara na própria aba).
  - `deleteAccount()` que falha com a sessão ainda guardada mantém a conta; se a biblioteca apagou a sessão antes de falhar, publica `null`; que dá certo publica `null`.
  - `loadAuth` que falha uma vez não fica guardado: a chamada seguinte tenta de novo.
  - Evento `storage` com a chave `coringa:conta`, ou com `key: null`, relê a conta e avisa; outra chave não avisa.
  - `getSnapshot()` devolve o mesmo objeto enquanto nada muda (exigência do `useSyncExternalStore`).
- [ ] **Step 4: Implementar `app/account.ts` e `app/supabase.ts`**

Opções do cliente: `{ auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: ACCOUNT_KEY, storage } }`, com `storage` adaptado do `KeyValueStore`. Sair usa
`signOut({ scope: 'local' })`: só este aparelho, e funciona sem rede. `deleteAccount` chama o `rpc` e, se der certo, sai.

- [ ] **Step 5: Teste com o cliente de verdade e `fetch` falso:** depois de `exchange`, `readAccount` lê o que o `supabase-js` guardou. É o que avisa se uma versão nova mudar o formato.
- [ ] **Step 6: Commit** `feat(web): a conta, lida da sessão guardada, e o cliente do Supabase sob demanda`

### Task 3: Início, avatar e menu do usuário

**Files:**
- Create: `packages/web/src/ui/account-context.ts`, `packages/web/src/ui/menu/SignInButton.tsx`, `packages/web/src/ui/menu/UserMenu.tsx`, `packages/web/src/ui/menu/account.css`
- Modify: `packages/web/src/app/App.tsx`, `packages/web/src/ui/screens/Home.tsx`, `packages/web/src/ui/menu/menu.css`, `packages/web/src/model/copy.ts`
- Test: `packages/web/test/ui/account-menu.test.tsx`, `packages/web/test/ui/home.test.tsx`

**Interfaces:**
- Consumes: `AccountController`, `Account`, `initialOf` (Tarefa 2).
- Produces: `AccountContext`; `useAccount(): { account: Account | null; controller: AccountController | null }`. Sem provedor, `null` nos dois: os testes que já existem seguem como convidado.
- Produces, em `copy.ts`: `SIGN_IN_LABEL = 'Entrar com Google'`, `SIGN_IN_BUSY = 'Abrindo o Google…'`, `SIGN_IN_FAILED = 'Não deu para entrar agora. Você pode jogar como convidado.'`, `PRIVACY_LABEL = 'Política de privacidade'`, `USER_MENU_LABEL = 'Sua conta'`, `SIGN_OUT_LABEL = 'Sair'`, `DELETE_ACCOUNT_LABEL = 'Excluir conta'`, `DELETE_ACCOUNT_TEXT = 'Sua conta e tudo o que ela guarda somem. Não dá para desfazer.'`, `DELETE_ACCOUNT_FAILED = 'Não deu para excluir a conta. Tente de novo.'`

- [ ] **Step 1: Testes (falham)**
  - Convidado: botão "Entrar com Google" depois do menu, na ordem do teclado; nenhum "Sua conta". Os quatro itens do menu continuam iguais.
  - Quem entrou: sem o botão de entrar; "Sua conta" com `aria-expanded="false"`; aberto, mostra o nome, "Sair" e "Excluir conta".
  - Esc fecha e devolve o foco ao avatar; toque fora fecha; Tab depois do último item fecha.
  - Foto com `referrerPolicy="no-referrer"` e `alt=""`; no `error` da imagem, aparece a inicial.
  - Nome de 80 letras sem espaço: o texto inteiro está no DOM, com corte só visual.
  - `signIn` pendente: "Abrindo o Google…" e botão desabilitado; rejeitado: `role="alert"` com `SIGN_IN_FAILED` e botão de volta; `pageshow` com `persisted: true`: botão de volta.
  - "Excluir conta" pede confirmação pelo `ConfirmDialog`; Cancelar não chama nada; a falha mostra `DELETE_ACCOUNT_FAILED`.
  - axe sem violações sérias: convidado, quem entrou com o menu fechado e aberto.
- [ ] **Step 2: Implementar**, com o visual do protótipo. As regras de `data-etapa='1'` só têm esse nome no protótipo: aqui valem sempre, e o PR 2 as remove. `.menu-tema` passa para `left: 22px`; o avatar fica em `right: 22px`, alvo de 44 px.
- [ ] **Step 3: O Início cabe sem rolar.** A conta de `--emblema-alto` passa a descontar o bloco de entrar e o link de privacidade (`--conta-alto`). Abaixo de 640 px de altura, com quatro itens ou com a mensagem de falha, o emblema sai e a lista começa 40 px mais abaixo, para os botões dos cantos não cobrirem "Jogar online". As regras exatas estão em `2026-12-23-contas-direcoes/tela.html`.
- [ ] **Step 4: Rodar** `pnpm --filter @coringa/web exec vitest run test/ui/account-menu.test.tsx test/ui/home.test.tsx test/ui/app.test.tsx`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): entrar com Google no Início e o menu da conta`

### Task 4: `/entrar` e `/privacidade`

**Files:**
- Create: `packages/web/src/ui/screens/SignIn.tsx`, `packages/web/src/ui/screens/Privacy.tsx` (as duas por `lazyScreen`)
- Modify: `packages/web/src/app/router.ts`, `packages/web/src/app/App.tsx`
- Test: `packages/web/test/ui/sign-in.test.tsx`, `packages/web/test/ui/privacy.test.tsx`, o teste do roteador que já existe

**Interfaces:**
- Consumes: `parseSignInReturn`, `controller.finish`.
- Produces: rotas `{ name: 'signIn' }` (`/entrar`) e `{ name: 'privacy' }` (`/privacidade`).

- [ ] **Step 1: Testes (falham)**
  - `/entrar?code=abc`: "Entrando…" em `role="status"`; o código sai da barra de endereço antes da troca; no fim, está em `/` por `replace`.
  - `?error=access_denied` e sem parâmetros: vai ao Início sem mensagem.
  - Falha, inclusive código já usado: `SIGN_IN_FAILED` e o link "Início"; nenhuma nova tentativa sozinha.
  - No modo estrito, uma troca só: a volta é lida uma vez, na criação da tela e fora do efeito, e reaproveitada. Se cada montagem lesse o endereço, a segunda o acharia já limpo e iria ao Início no meio da troca.
  - A abertura do jogo não toca em `/entrar` nem depois de ir ao Início.
  - `/privacidade` diz o que é guardado (nome, e-mail, foto), para quê, onde (Supabase, em São Paulo), quem vê (a pessoa e quem administra o jogo; nunca o oponente), e como apagar. Em `PR 1` não fala de partidas guardadas na conta.
- [ ] **Step 2: Implementar** e ver passar.
- [ ] **Step 3: Commit** `feat(web): a volta do Google e a política de privacidade`

O texto da política é do autor: ele o lê e aprova antes do merge, e informa o contato que quer publicar (não usar o e-mail pessoal dele sem pedido).

### Task 5: Política de segurança do site e orçamento

**Files:**
- Modify: `packages/web/public/_headers`, `packages/server/test/core/assets-config.test.ts`, `packages/web/scripts/smoke.ts`

- [ ] **Step 1: Mudar o teste primeiro:** `connect-src 'self' https://ixzazahwpjkhyhbemieo.supabase.co` e `img-src 'self' data: https://lh3.googleusercontent.com`; o resto da linha idêntico. Conferir também que a URL do `_headers` é a mesma do `app/supabase.ts`. Expected: FAIL.
- [ ] **Step 2: Mudar o `_headers`.** Expected: PASS.
- [ ] **Step 3: Smoke:** uma marca do `supabase-js` tem de estar num pedaço à parte e em nenhum `.js` inicial. Rodar `pnpm --filter @coringa/web smoke`. Expected: total ≤ 205 KB.
- [ ] **Step 4: Commit** `feat(web): libera só o Supabase do jogo e as fotos do Google na CSP`

### Task 6: Ponta a ponta

**Files:**
- Create: `packages/web/e2e/conta.spec.ts`
- Modify: `packages/web/e2e/helpers.ts` (`mockAccount(page)`), `packages/web/playwright.config.ts` (projeto `desktop`), `packages/web/CLAUDE.md`

**Interfaces:**
- Produces: `mockAccount(page: Page): Promise<void>`, que intercepta só o endereço do projeto e responde `/authorize` com a volta a `/entrar?code=e2e`, `/token`, `/logout` e o `rpc`. O PR 2 o reaproveita para o histórico.

- [ ] **Step 1: Escrever os testes**
  - Entra, vê o avatar, recarrega e continua na conta, sai.
  - Cancela no Google e volta ao Início sem aviso.
  - Com o Supabase fora do ar: a mensagem aparece, e o treino abre normalmente.
  - Início sem rolagem em 360×520, 360×560 e 390×664 (celulares com a barra do navegador), 360×640, 390×844 e 1366×657, como convidado e na conta. A 320×568 o convidado rola 18 px enquanto os quatro itens existirem (até o PR 2): o teste aceita até 24 px ali.
  - Em todos esses tamanhos, os botões dos cantos não cobrem nenhum item do menu.
  - Nenhuma violação da CSP no console.
- [ ] **Step 2: Rodar só este arquivo.** Expected: PASS. A suíte inteira fica com a CI.
- [ ] **Step 3: Registrar no `CLAUDE.md` da web:** a conta nunca bloqueia nada, o cliente só por `import()`, `mockAccount` nos testes.
- [ ] **Step 4: Commit** `test(web): a conta de ponta a ponta, sem projeto real`

## Decisões durante a execução

- **O apelido fica na conta** (pedido do autor, 2026-12-23): segue obrigatório antes de buscar, criar ou entrar numa sala, e aparece no lugar do
  nome do Google. Mora em `user_metadata.apelido`, sem tabela nova: some junto com a conta, e chega com a sessão, sem outra leitura. A pessoa pode
  mudá-lo por fora da tela, então serve para mostrar, nunca para permitir algo; um ranking vai querer uma tabela própria.
- `Account` tem `nickname` em vez de `name`; `AuthPort` ganhou `setNickname`, e o controlador, `keepNickname`, que não falha nem segura o jogo.
- Sem apelido na conta, o menu mostra "Escolher apelido", que leva a `/jogar`.
- Sair nunca falha: se o cliente não chegar, a sessão é apagada deste aparelho do mesmo jeito.
- Sem o emblema, a lista desce 48 px, e não 40: no jogo o vão em volta dele também some.

## Painel (o autor)

- Google: cliente OAuth no Google Cloud; ID e segredo colados no provedor Google do Supabase.
- **Desligar o provedor Email:** em 2026-12-23 ele estava aberto, e a chave publicável deixaria qualquer um criar conta por fora da tela.
- Site URL `https://jogodocoringa.com.br`; Redirect URLs `https://jogodocoringa.com.br/entrar` e `http://localhost:5173/entrar`. O `wrangler.jsonc` só publica esse domínio.
- Conferência, só leitura: `GET /auth/v1/settings` com `google: true` e `email: false`.

## Fechamento

- Fotos do Início (convidado e conta) no celular e no PC, para o autor.
- PR para a `main`. Merge só com `check` e `e2e` verdes.
- Depois do deploy, o autor entra com uma conta real no PC e no celular. Isso confirma o endereço das fotos. Só então começa o PR 2.
