-- O papel da cópia de segurança (plano da E0, 2026-12-24). Só lê, e só o que precisa voltar depois de uma perda. Nasce sem senha, e sem senha
-- ninguém entra: quem a define é o autor, fora do repositório. `bypassrls` porque a cópia leva as partidas de todos.
create role backup_reader with login bypassrls connection limit 5;
alter role backup_reader set default_transaction_read_only = on;

-- As tabelas de hoje e as que as próximas etapas criarem.
grant usage on schema public, private, supabase_migrations to backup_reader;
grant select on all tables in schema public, private, supabase_migrations to backup_reader;
grant select on all sequences in schema public, private to backup_reader;
alter default privileges in schema public, private grant select on tables to backup_reader;
alter default privileges in schema public, private grant select on sequences to backup_reader;

-- As contas, por duas funções que só este papel chama. O `postgres` daqui não pode abrir o esquema `auth` a outro papel, e o atalho pronto
-- (`pg_read_all_data`) leria também as sessões de login: quem as lê entra na conta dos outros.
create function private.backup_users() returns setof auth.users
language sql stable security definer set search_path = '' as $$ select * from auth.users $$;
create function private.backup_identities() returns setof auth.identities
language sql stable security definer set search_path = '' as $$ select * from auth.identities $$;
revoke all on function private.backup_users(), private.backup_identities() from public;
grant execute on function private.backup_users(), private.backup_identities() to backup_reader;
