-- A própria pessoa apaga a sua conta (desenho das contas, 2026-12-23). A função com privilégio mora num esquema que a API não expõe e só
-- apaga quem a chamou; a pública só a chama, com os direitos de quem chamou. O que é da conta sai junto, por `on delete cascade`.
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
