-- As partidas anteriores de cada conta (desenho das contas, 2026-12-23): as 10 últimas, gravadas pelo navegador do dono. Ele pode forjá-las:
-- servem para rever, nunca para level ou ranking. `json`, e não `jsonb`: o replay volta com as chaves na mesma ordem. O dono, o `id` e a
-- hora não mudam depois de gravados; só `data`, que ganha o replay.
create table public.partidas (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[0-9a-z]+(-[0-9a-z]+)*$' and length(id) <= 40),
  created_at timestamptz not null default now(),
  data json not null check (json_typeof(data) = 'object' and octet_length(data::text) <= 200000),
  primary key (user_id, id)
);

alter table public.partidas enable row level security;
revoke all on public.partidas from public, anon, authenticated;
grant select, delete, insert (user_id, id, data), update (data) on public.partidas to authenticated;

create policy "ler as suas" on public.partidas for select to authenticated using ((select auth.uid()) = user_id);
create policy "gravar as suas" on public.partidas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "completar as suas" on public.partidas for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apagar as suas" on public.partidas for delete to authenticated using ((select auth.uid()) = user_id);

-- Só as 10 últimas de cada pessoa. A trava faz duas gravações ao mesmo tempo contarem uma depois da outra. Roda com os direitos de quem gravou.
create function private.keep_last_games() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  delete from public.partidas as p
  where p.user_id = new.user_id
    and p.id not in (
      select k.id from public.partidas as k
      where k.user_id = new.user_id
      order by k.created_at desc, k.id desc
      limit 10
    );
  return null;
end $$;
revoke all on function private.keep_last_games() from public;

create trigger keep_last_games after insert on public.partidas for each row execute function private.keep_last_games();
