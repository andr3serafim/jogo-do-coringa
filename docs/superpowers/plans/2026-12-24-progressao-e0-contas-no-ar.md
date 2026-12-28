# E0 da progressão: contas no ar

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a mesma conta com o mesmo histórico em qualquer aparelho, conferida em produção, e uma cópia semanal do banco que já foi restaurada uma vez.

**Architecture:** a cópia sai de um repositório **privado** do GitHub: entra no banco com um papel só de leitura, cifra o arquivo e o guarda por 56 dias.
Um fluxo à parte restaura a cópia num Supabase descartável e confere. No repositório público entram só a migração do papel, os textos, a consulta e os
documentos, num PR e num deploy.

**Tech Stack:** GitHub Actions, `pg_dump` 17, GnuPG, Supabase CLI, React e Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-progressao-design.md` (§2, §12.5, §12.6 e E0 no §15.3) e `2026-12-23-contas-design.md` (§5 a §7).

**Execução:** nesta sessão, uma tarefa por vez, parando em cada passo do autor. Ele aprovou as quatro decisões em 24/12/2026.

## O que o autor decide

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | Onde a cópia fica | Repositório privado `jogo-do-coringa-copias`, no GitHub | Grátis, roda sozinho, apaga sozinho e avisa por e-mail se falhar |
| 2 | O texto novo da `/privacidade` | O da Tarefa 4 | O §12.5 pede, e o texto é do autor |
| 3 | Criar o repositório privado e o papel de leitura no banco | Sim | Sem os dois não há cópia |
| 4 | Quando a E0 fecha | Com a segunda medição, a partir de 31/12, com a amostra que houver. A E1 pode começar antes | Em 7 dias nenhuma partida online chegou ao fim: esperar amostra boa não teria prazo |

**Os outros lugares para a cópia**

- **Cloudflare R2:** só guarda. Ainda faltaria quem fizesse a cópia toda semana.
- **PC do autor ou OneDrive:** depende do PC ligado e espalha dados de outras pessoas por uma máquina de uso comum.
- **Supabase Pro, US$ 25 por mês:** cópia diária, mas só dos últimos 7 dias. É o caminho se o jogo crescer.

## O que só o autor faz

1. Aprovar este plano, marcando as quatro decisões.
2. Publicar o acesso no Google (Tarefa 1, passo 1).
3. Seguir o roteiro no PC, no celular e com uma segunda conta Google (Tarefa 1, passo 2).
4. Rodar um comando e colar uma linha no Supabase: é a senha do papel de leitura, que ninguém vê (Tarefa 3, passo 2).
5. Baixar o certificado, criar a frase que tranca as cópias, guardá-la e colá-la no GitHub (Tarefa 3, passo 3).
6. Confirmar que o e-mail de falha chegou e abrir o arquivo de conferência com a frase (Tarefa 3, passo 8).
7. Pedir o deploy do texto novo (Tarefa 5).

## Como está (24/12/2026, fim da tarde)

- **No ar desde as 16h01:** `3f4299b6`, igual à `main`. Levou login, histórico na conta, mesa maior, regras 24 e 25 e Fala. Desde então, nenhum erro no
  servidor nem no serviço das contas.
- **Já funciona em produção, no PC:** entrar com Google e gravar partida online, com replay.
- **Falta ver:** a lista e o replay, o celular, uma segunda conta e "Excluir conta".
- **A limpeza das partidas antigas foi junto.** A spec das contas (§6 e §7) pedia o login conferido antes. Não tem volta, e segurá-la agora não ajuda: a
  versão nova não mostra a lista do navegador.
- **Google:** pela documentação, quem pede só nome, e-mail e foto dispensa a lista de testadores e a verificação. Só uma conta de fora prova. Sem a
  verificação da marca, a tela mostra o endereço do Supabase, e não o nome do jogo.
- **Papel de leitura:** provado numa transação desfeita. Lê contas e partidas, não grava e é recusado nas sessões de login.
- **Conexão:** `aws-1-sa-east-1.pooler.supabase.com`, porta 5432 (Session pooler), com certificado da autoridade do Supabase.
- **Armadilha para as próximas etapas:** tabela nova em `public` nasce com escrita liberada a `anon`. Toda migração precisa do `revoke`.

## Global Constraints

- **A cópia semanal só liga com a `/privacidade` nova no ar.** Antes disso, só cópia à mão, e só enquanto não houver conta de outra pessoa.
- Repositório público: nenhum dado pessoal, e-mail, senha, chave ou segredo em arquivo, log ou commit. Nos logs do privado, só datas, contagens e hashes.
- Só o projeto `ixzazahwpjkhyhbemieo`. A referência é conferida antes de cada comando.
- Senha e segredo quem define é o autor, no computador dele. O Claude nunca os vê.
- Nada na mesa, no menu ou no fim da partida espera o banco. JavaScript inicial ≤ 205 KB.
- Nada de XP, nível, guizos ou outra etapa. O que está marcado **[A]** não muda sem o autor.
- Nunca `--no-verify`. As suítes ficam na CI, e o merge espera `check` e `e2e` verdes.
- Deploy só a pedido, com `pnpm deploy:server`. Nunca `pnpm deploy`.

## Review Focus

1. **Partida gravada no meio da cópia:** tudo sai da mesma fotografia do banco, sem partida sem dono (Tarefa 3, passo 4).
2. **Conta restaurada que não abre** (campo vazio que virou nulo derruba o login): o ensaio entra de verdade na conta restaurada (Tarefa 3, passo 7).
3. **Cópia vazia ou incompleta com sinal verde:** zero conta, erro de leitura ou esquema novo de fora reprovam (Tarefa 3, passo 4).
4. **Dado pessoal no log:** um erro de carga imprime a linha da pessoa. Só o código do erro aparece, provado com uma linha falsa (Tarefa 3, passo 8).
5. **O agendamento parar em silêncio:** toda etapa que mexe no banco começa vendo a data da última cópia (Tarefa 4, passo 3).

---

### Task 1: Conferir o login que já está no ar

Vem primeiro porque o botão "Entrar com Google" já aparece para todos. Não depende de código.

- [x] **Step 1: O autor publica o acesso** em `console.cloud.google.com/auth`, no projeto do jogo:
  - **Branding:** nome "Jogo do Coringa", página inicial `https://jogodocoringa.com.br`, política `https://jogodocoringa.com.br/privacidade` e domínio
    autorizado `jogodocoringa.com.br`. Sem logotipo por enquanto: ele abre a verificação da marca;
  - **Audience:** "Publish app" e confirmar. O estado passa a "In production".
- [x] **Step 2: O autor segue o roteiro**, no fim deste plano. A cada bloco, o Claude confere no banco, só por contagem, e nos logs.
- [x] **Step 3: O que falhar** vira correção no PR da Tarefa 4, ou num PR à parte se estiver atrapalhando quem joga.
- [ ] **Step 4 (opcional): verificação da marca**, para a tela do Google dizer "Jogo do Coringa". Pode ser recusada, porque `supabase.co` não é nosso, e não
  segura a E0.

### Task 2: O papel só de leitura

**Files:**
- Create: `supabase/migrations/<n>_papel_da_copia.sql`

**Interfaces:**
- Produces: papel `backup_reader`; `private.backup_users()` e `private.backup_identities()`, só para ele.

- [x] **Step 1: Escrever a migração**

```sql
create role backup_reader with login bypassrls connection limit 5;
alter role backup_reader set default_transaction_read_only = on;

grant usage on schema public, private, supabase_migrations to backup_reader;
grant select on all tables in schema public, private, supabase_migrations to backup_reader;
grant select on all sequences in schema public, private to backup_reader;
alter default privileges in schema public, private grant select on tables to backup_reader;
alter default privileges in schema public, private grant select on sequences to backup_reader;

create function private.backup_users() returns setof auth.users
language sql stable security definer set search_path = '' as $$ select * from auth.users $$;
create function private.backup_identities() returns setof auth.identities
language sql stable security definer set search_path = '' as $$ select * from auth.identities $$;
revoke all on function private.backup_users(), private.backup_identities() from public;
grant execute on function private.backup_users(), private.backup_identities() to backup_reader;
```

O papel nasce sem senha, e sem senha ninguém entra. As funções existem porque o `postgres` do Supabase não pode abrir o esquema `auth` a outro papel; o
atalho pronto, `pg_read_all_data`, leria também as sessões de login, e quem as lê entra na conta dos outros.

- [x] **Step 2: Provar** num bloco `do` que termina em `raise exception`: lê contas, identidades e partidas; `INSERT`, `UPDATE` e `DELETE` negados, também
  numa tabela criada depois; `auth.sessions` e `auth.refresh_tokens` recusados; `anon` e `authenticated` não chamam as funções.
- [x] **Step 3: Aplicar** com `apply_migration`, nome `papel_da_copia`, só depois de os testes da Tarefa 3 ficarem verdes com esta migração; dar ao
  arquivo o número do banco; `get_advisors` (security) sem aviso novo.
- [x] **Step 4: Commit** `feat(supabase): papel só de leitura para a cópia de segurança`

### Task 3: A cópia e o ensaio de restauração

**Files** (todos no repositório privado):
- Create: `.github/workflows/copia.yml`, `ensaio.yml` e `testes.yml` (o caminho inteiro com contas de mentira, a cada mudança)
- Create: `scripts/senha.ts`, `lib.sh`, `pg.sh` (roda na imagem do Postgres), `copiar.sh` e `.sql`, `cofre.sh` (tranca e abre), `descartavel.sh` (o Supabase
  de mentira), `restaurar.sh`, `conferir.sh` e `.sql`, `entrar.sh`
- Create: `certs/supabase-ca.crt`, `LEIAME.md`, `package.json` com a CLI do Supabase travada
- Test: `test/rapidos.sh`, `test/copia.sh`, `test/volta.sh`, `test/senha.test.ts`

**Interfaces:**
- Consumes: a Tarefa 2. Segredos do repositório: `DB_PASSWORD` e `BACKUP_PASSPHRASE`.
- Produces: artefatos `copia-AAAA-MM-DD` (`copia.tar.gpg`) e `confere-a-senha` (`confere-a-senha.txt.gpg`, sem dado de ninguém).

- [x] **Step 1: Criar o repositório** e conferir que `gh repo view --json visibility` responde `PRIVATE`.
- [x] **Step 2: `scripts/senha.ts`**, que o **autor** roda: sorteia a senha do papel, manda-a a `gh secret set DB_PASSWORD` pela entrada padrão e mostra só
  o `alter role … password 'SCRAM-SHA-256$4096:…'` para ele colar no editor SQL. O banco registra em log todo comando desse tipo: a senha em claro ficaria lá.
- [x] **Step 3: O autor** baixa o certificado do banco no painel do Supabase, cria uma frase longa no gerenciador de senhas dele e a cola no GitHub como
  `BACKUP_PASSPHRASE`. Sem essa frase, nenhuma cópia abre.
- [x] **Step 4: `scripts/copiar.sh`**, na imagem oficial `postgres:17.12` fixada por digest:
  - usuário `backup_reader.ixzazahwpjkhyhbemieo`, `PGSSLMODE=verify-full` com o certificado do painel, senha só por `PGPASSWORD`;
  - uma fotografia só (`pg_export_snapshot`): `pg_dump -Fc --snapshot` de `public` e `private`, e `COPY` das contas e das identidades sem as colunas
    geradas (`users.confirmed_at` e `identities.email`);
  - `manifesto.txt`: data, versão do banco, última migração e totais; `conferencia.txt`: linhas e hash de cada tabela e contador;
  - reprova com zero conta, conta sem identidade, partida sem conta, ou tabela do `postgres` fora de `public`, `private` e `supabase_migrations`;
  - reprova com mais de uma conta (`MAX_CONTAS: 1`) enquanto a `/privacidade` nova não estiver no ar.
- [x] **Step 5: `copia.yml`**, por enquanto só à mão, com `permissions: contents: read`. Cifra com `gpg --symmetric --cipher-algo AES256`, abre o que cifrou
  e compara antes de guardar com `retention-days: 56`. O resumo diz data, contas, partidas e o dia em que a cópia some. A entrada `falhar` a reprova de
  propósito.
- [x] **Step 6: `scripts/restaurar.sh`**, para um Supabase vazio: cria o papel; carrega contas e identidades com os gatilhos desligados
  (`session_replication_role = replica`); roda `pg_restore --single-transaction --exit-on-error --no-owner` por uma lista sem o `CREATE SCHEMA public` e sem as
  permissões padrão do `supabase_admin`; compara linhas, hashes e estrutura com a cópia. Recusa um banco que não esteja vazio.
- [x] **Step 7: `ensaio.yml`**, separado para nunca derrubar a cópia, com `actions: read`: baixa a última, abre, sobe um Supabase descartável na máquina do
  GitHub, restaura e **entra na conta restaurada** (`admin/generate_link` e `verify`, sem mandar e-mail). Pela mesma API do jogo, ela lê as partidas dela e
  nenhuma outra.
- [x] **Step 8: Provar as cinco coisas**, depois de contar as contas (Global Constraints)
  - a primeira cópia fica verde, e o log não tem e-mail nem nome;
  - uma carga com linha falsa estragada mostra só o código do erro: `copiar.sh` e `restaurar.sh` rodam tudo pelo `run_quiet` do `lib.sh`, que não deixa o
    resto da mensagem chegar ao log;
  - com `falhar`, o e-mail de aviso chega ao autor;
  - o ensaio fica verde, com contagens e hashes iguais;
  - o autor abre `confere-a-senha.txt.gpg` no PC dele e lê a mensagem. Só isso prova que a frase guardada é a certa.
- [x] **Step 9: `LEIAME.md`** do privado: como rodar à mão, como trocar a senha e a frase, e o guia de restauração em dois casos.
  - **Uma tabela estragou:** restaurar no ensaio e trazer só as linhas perdidas.
  - **O projeto se perdeu:** projeto novo (o plano grátis dá dois por conta: pode ser preciso liberar uma vaga); `restaurar.sh`; Google ligado e Email
    desligado; Site URL e Redirect URLs; o endereço de volta no Google; URL e chave em `packages/web/src/app/supabase.ts`; a CSP em
    `packages/web/public/_headers`; senha nova para o papel.
  - Nos dois, conta excluída depois da cópia volta a existir: avisar no site e pedir que a pessoa a exclua de novo.

### Task 4: O PR, com privacidade, LEIAME e números

**Files:**
- Create: `supabase/consultas/numeros-do-jogo.sql`
- Modify: `packages/web/src/ui/screens/Privacy.tsx`, `supabase/LEIAME.md`, `docs/superpowers/specs/2026-12-23-progressao-design.md` (Anexo B)
- Test: `packages/web/test/ui/sign-in.test.tsx`

- [x] **Step 1: Teste da privacidade (falha):** a lista ganha `'cópia de segurança'` e `'GitHub'`, e as regiões "Onde fica" e "Como apagar" têm `'8 semanas'`.
- [x] **Step 2: O texto**, depois de aprovado pelo autor, e a foto da página no celular e no PC para ele:
  - **Onde fica**, parágrafo novo: "Uma vez por semana, guardamos uma cópia de segurança, trancada com senha, no GitHub, que pode mantê-la fora do Brasil.
    Cada cópia é apagada depois de 8 semanas."
  - **Como apagar**, no fim: "É apagado na hora, e não dá para desfazer. Das cópias de segurança, some em até 8 semanas."
- [x] **Step 3: `supabase/LEIAME.md`** ganha "Cópia de segurança": onde fica, como rodar à mão, "antes de toda migração, veja a data da última cópia e rode
  uma nova; depois, rode o ensaio", e o `revoke` obrigatório em tabela nova.
- [x] **Step 4: A consulta**, que já rodou no banco e só devolve totais:

```sql
with semana as (
  select user_id, id, data from public.partidas where created_at >= now() - interval '7 days'
), jogo as (
  select distinct on (id) id, data -> 'mode' ->> 'kind' as modo,
    (data -> 'outcome' ->> 'cause') = 'NORMAL' as completa,
    (data -> 'outcome' ->> 'durationMs')::numeric / 60000 as minutos
  from semana order by id
)
select coalesce(modo, 'todas') as modo, count(*) as partidas, count(*) filter (where completa) as completas,
  round((percentile_cont(0.5) within group (order by minutos) filter (where completa))::numeric, 1) as mediana_min,
  round(count(*) / 7.0, 1) as por_dia,
  (select count(distinct user_id) from semana) as contas,
  (select count(*) from (select 1 from semana group by user_id having count(*) >= 10) t) as contas_no_teto
from jogo group by rollup (modo) order by 1;
```

- [x] **Step 5: Anexo B, "Partidas de verdade"**, com a data, o tamanho da amostra e o que ela não diz. O online vem do log do Worker, que dura 7 dias;
  o treino, das partidas guardadas nas contas.
- [x] **Step 6: Commits** `feat(web): a política de privacidade fala da cópia de segurança` e `docs: os números do jogo e a cópia de segurança`
- [x] **Step 7: Revisão** com o advisor, push e PR para a `main`. Merge com `check` e `e2e` verdes.

### Task 5: Deploy e a cópia de toda semana

- [x] **Step 1: Antes:** `main` verde; `wrangler whoami`; versão no ar anotada (`wrangler deployments list`); ninguém no meio de uma partida.
- [x] **Step 2: O autor pede o deploy.** Neste worktree: `git switch --detach origin/main`, `pnpm install --frozen-lockfile` e `pnpm deploy:server` em segundo
  plano, com o app aberto (a tentativa de 23/12 foi interrompida no meio da checagem).
- [x] **Step 3: Conferir:** `/api/health` responde o commit da `main`; `/privacidade` fala da cópia; treino, sala por link e busca abrem; nenhum erro novo nos
  logs em 30 minutos. Se algo quebrar, `wrangler rollback` para a versão anotada.
- [x] **Step 4: Ligar os agendamentos** no privado: a cópia, segunda às 4h17 de Brasília; o ensaio, dia 1 de cada mês às 5h23. No mesmo commit, sai o
  `MAX_CONTAS`; e a variável `BRANCH_DO_JOGO` é apagada, para os testes lerem a `main`.
- [x] **Step 5: Apagar** o worktree e a branch `feat/contas-no-ar`, com o PR mesclado e o deploy conferido. O fechamento usa outros.

### Task 6: Fechamento, a partir de 31/12

- [x] **Step 1: Medir de novo** com as duas fontes e completar o Anexo B, com a amostra que houver. **Não feita: dispensada pelo autor em 27/12/2026**,
  porque ainda não havia quem medir.
- [x] **Step 2: Conferir** que uma cópia de segunda saiu sozinha. A de 28/12/2026 saiu às 14h54, sete horas e meia depois do marcado: o agendamento do
  GitHub pode atrasar horas.
- [x] **Step 3: Marcar a E0 como feita** na spec, com a lista do "Pronto quando" cumprida. PR só de documentos.
- [ ] **Step 4: Apagar** worktree e branch do fechamento.

## Roteiro do teste com login real

Tudo em `https://jogodocoringa.com.br`. A parte do PC que já funciona (entrar e gravar partida online) ficou de fora.

| # | Onde | Faça | Deve acontecer |
|---|---|---|---|
| 1 | PC | Toque na sua foto, abra "Partidas anteriores" e use "Rever" numa partida online | A lista traz as partidas de hoje, e o replay abre |
| 2 | Celular | "Entrar com Google", com a mesma conta | Volta ao Início com a sua foto no canto |
| 3 | Celular | "Partidas anteriores", e "Rever" uma delas | A mesma lista do PC, na mesma ordem, e o replay abre |
| 4 | PC, depois celular | Troque o deck e o tema no PC. Recarregue o jogo no celular | O celular acompanha |
| 5 | Celular | "Sair" | O celular volta ao jeito do convidado, e o PC continua na conta |
| 6 | PC e celular | Uma partida online **até o fim**: o PC na conta, o celular como convidado | O convidado vê o convite para entrar, e a partida aparece na lista do PC |
| 7 | Celular | Mande o endereço do jogo para você pelo WhatsApp, abra por lá e entre com Google | Entra. Se o Google recusar, foto da mensagem |
| 8 | Qualquer um | Numa janela anônima, entre com **outra** conta Google, que nunca usou o jogo | Entra sem aviso, com a lista vazia |
| 9 | Nessa outra conta | Comece um treino, use "Desistir", veja a lista e use "Excluir conta" | Volta ao Início como convidado, e no banco não sobra nada dela |

Se algo sair diferente: foto da tela e a hora. O resto se acha nos logs.

## Riscos aceitos

- **Pausa do plano grátis:** com poucos acessos por dia, o Supabase pausa o projeto, e uma cópia por semana não impede. Ele avisa por e-mail cerca de uma
  semana antes, e abrir o painel resolve. Enquanto pausado, só login e histórico param.
- **Espaço:** o GitHub grátis dá 500 MB. Pela estimativa, as oito cópias cabem até uns milhares de contas; se encher, a cópia falha e o aviso chega.
- **A tela do Google** mostra o endereço do Supabase até a marca ser verificada. Se for recusada, a saída vira um estudo à parte.
