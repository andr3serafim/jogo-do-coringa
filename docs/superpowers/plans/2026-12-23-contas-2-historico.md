# Contas 2: o histórico na conta

> **Para quem executa:** use superpowers:executing-plans. Um PR só, na branch `feat/contas-historico`.

**Objetivo:** as 10 últimas partidas de quem entrou ficam na conta, em qualquer aparelho; o navegador não guarda mais nenhuma. As escolhas de quem
entrou também ficam na conta (pedido do autor durante a execução).

**Desenho:** `docs/superpowers/specs/2026-12-23-contas-design.md` (§3.4 a §3.6, §4 e §8), aprovado pelo autor.

## Regras gerais

- O servidor do jogo, o protocolo e as regras não mudam. Sem `RULES_VERSION`.
- Nada na mesa, no menu ou no fim de partida espera pelo banco. O cliente do Supabase segue só por `import()`.
- JavaScript inicial ≤ 205 KB gzip.
- Primeiro a tabela no banco, depois o deploy da web. Apagar `coringa:partidas` não tem volta: só vai ao ar com o login conferido em produção.
- A política de privacidade muda neste PR.

## Decisões técnicas

- **Um identificador só, sem a coluna `key` do desenho.** Online, o `id` vem da sala e do número da partida (`abc234-3`); no treino, da hora mais um
  sorteio. A chave primária `(user_id, id)` já impede a repetida, e o endereço `/partidas/<id>` é o mesmo antes e depois de recarregar.
- **Gravar é repetível:** insere e ignora a repetida; se já existia e a partida em mãos tem replay, completa só a linha que ainda está sem ele.
- **Uma fila só** por conta: gravar, listar e apagar entram em ordem, então a lista nunca chega antes da partida que acabou. Cada pedido tem prazo de
  10 s, e a espera entre as tentativas de gravar fica fora da fila: a lista nunca fica presa em "Carregando…".
- **`json`, e não `jsonb`:** o `jsonb` troca a ordem das chaves, e o replay é reexecutado pelo motor.
- **Memória da página:** as partidas jogadas nesta página e a última lista lida. "Rever a partida" sai dela, sem rede. Trocar ou sair da conta a limpa.
- **O dono vai na linha** (`user_id` explícito): se a conta trocar no meio, o banco recusa em vez de gravar na conta errada.
- **A hora da linha é do banco:** o navegador não tem permissão de escrever `created_at` nem de trocar dono e `id` de uma linha.

## Etapas

### 1. Banco: `supabase/migrations/<n>_partidas.sql`

Tabela `public.partidas (user_id, id, created_at, data)`; RLS com quatro regras para `authenticated`; permissões por coluna; `data` é objeto de até
200 mil bytes; gatilho que deixa só as 10 últimas, com trava por pessoa. Provar antes numa transação desfeita:

- anônimo não lê nem grava; uma pessoa não lê, altera, apaga nem grava em nome de outra;
- a 11ª tira a mais velha, e só as da pessoa; repetida não duplica; acima do teto é recusada; `created_at` não é aceito;
- excluir a conta apaga as partidas dela e só as dela.

Aplicar, salvar com o número do banco e rodar o verificador de segurança.

### 2. Modelo e controlador

- `model/past-games.ts`: ficam os tipos, `parsePastGame` (exportado); sai tudo o que fala com o armazenamento, o prazo de 30 dias
  e o teto de 1 MB. Sai o campo `key`.
- `app/account.ts`: `AuthPort` ganha `listGames`, `saveGame`, `deleteGame` e `clearGames`; o controlador expõe `run`.
- `app/history.ts`: `GameHistory` (`record`, `attach`, `list`, `peek`, `find`, `remove`, `clear`, `failed`), um por controlador (`historyOf`). Três
  tentativas para gravar (na hora, 2 s e 5 s).
- `app/App.tsx`: apaga `coringa:partidas` ao abrir.

### 3. Telas

- `useRecordPastGame`: decide o dono no instante do fim; convidado não grava.
- `EndPanel`: "Rever a partida" para quem entrou; o convite para o convidado; o aviso quando as três tentativas falham.
- `PastGames` e `ReplayScreen`: convidado (convite e botão de entrar), carregando, sem conexão com "Tentar de novo", e a lista.
- `Home` e `UserMenu`: "Partidas anteriores" sai do menu do Início e entra no da pessoa. O emblema volta às telas baixas.
- `past-games-copy.ts` e `scripts/smoke.ts`: os textos que ainda dizem "neste navegador".
- `menu.css` (`--lista-alto` com três itens) e `account.css` (saem as regras que escondiam o emblema).
- `Privacy`: as partidas entram em "O que guardamos", "Para quê" e "Como apagar".

### 3b. Escolhas na conta (desenho §4.4)

- `app/account.ts`: `keep` (junta e envia), `sync` (ao abrir) e `unsaved`; `AuthPort` ganha `refresh` e `updateData`, no lugar de `setNickname`.
- `model/storage.ts`: `loadPrefs`, `loadNickname`, `loadLevel` e `loadTutorialState` leem a conta antes do navegador.
- `useKeep(store)`: por onde toda tela guarda uma escolha. Conta de quem entrou, navegador do convidado.

### 4. Testes

- Unidade: o histórico com relógio falso (ordem, três tentativas, troca de conta, replay que chega depois), `supabase-js` de verdade com rede falsa.
- Tela: cada estado da lista e do replay, o fim como convidado e na conta, foco e axe.
- Ponta a ponta: **um só** auxiliar, `mockAccount`, que passa a guardar as partidas, substitui todo `coringa:partidas` plantado no navegador.
  A sessão entra direto no armazenamento, sem passar pelo Google de mentira, e só nos testes que abrem o replay ou a lista: a CI está perto do teto.
- Medir o Início sem rolagem em todos os tamanhos do `conta.spec.ts`, também a 320 × 568.

### 5. Documentos

O desenho (§4.1, sem `key`), `packages/web/CLAUDE.md` e `supabase/LEIAME.md`.

## Antes do merge

- O autor aprova o texto novo da política e autoriza este merge.
- O login conferido em produção, num deploy sem este PR.

## Atenção na revisão

- Banco fora do ar: treino, sala, busca e tutorial inteiros, e o fim de partida sem travar.
- Sair da conta (ou trocar, em outra aba) entre o fim e a gravação.
- Voltar a uma sala terminada: nem repete, nem perde o replay já guardado.
- Dado estragado no banco: a linha ruim sai da lista e as boas ficam.
- Duas abas gravando ao mesmo tempo: continuam no máximo 10.
