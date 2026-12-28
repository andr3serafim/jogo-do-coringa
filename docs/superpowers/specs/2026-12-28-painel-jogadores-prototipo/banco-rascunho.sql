-- RASCUNHO, não é migração: provado em 28/12/2026 num Postgres descartável, em cima de `20261227060000_guizos_e_carta.sql`. Falta o `note` no `my_wallet`.
-- Quem administra o jogo. Nasce vazia: a conta do autor entra à mão, porque o repositório é público.
create table private.admins (account uuid primary key references auth.users (id) on delete cascade);
alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated, service_role;

alter table private.wallet_log add column note text check (char_length(note) between 1 and 60);

drop function private.deliver(uuid, text, text, integer, jsonb);
create function private.deliver(player uuid, source text, reason text, coins integer, items jsonb default '{}', note text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moment timestamptz := date_trunc('milliseconds', clock_timestamp());
begin
  if deliver.coins = 0 and deliver.items = '{}' then
    return false;
  end if;
  insert into private.wallet_log (account, source, reason, coins, items, day, at, note)
  values (player, deliver.source, deliver.reason, deliver.coins, deliver.items, private.game_day(moment), moment, deliver.note)
  on conflict on constraint wallet_log_pkey do nothing;
  return found;
end $$;

create function private.admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not exists (select from private.admins as a where a.account = player) then
    raise exception 'só quem administra' using errcode = '42501';
  end if;
  return player;
end $$;

create function private.admin_players() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  admin uuid := private.admin();
begin
  return jsonb_build_object(
    'total', (select count(*) from auth.users),
    'players', (
      select coalesce(jsonb_agg(to_jsonb(p) order by p."lastPlayed" desc nulls last, p."createdAt" desc), '[]')
      from (
        select u.id, u.id = admin as me, private.nickname_of(u.id) as nickname, u.created_at as "createdAt",
          private.level_of(coalesce(f.xp, 0)) as level, private.shown_coins(u.id) as coins,
          r.games, r.wins, r.minutes, r.last as "lastPlayed"
        from auth.users as u
        left join private.profiles as f on f.account = u.id
        cross join lateral (
          select count(*) filter (where c.result <> 'NONE') as games, count(*) filter (where c.result = 'WIN') as wins,
            coalesce(round(sum(extract(epoch from c.ended_at - c.started_at)) / 60), 0)::integer as minutes, max(c.ended_at) as last
          from private.receipts as c where c.account = u.id
        ) as r
        order by r.last desc nulls last, u.created_at desc
        limit 200
      ) as p
    )
  );
end $$;

create function private.admin_give_coins(player uuid, gift uuid, coins integer, note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  words text := btrim(regexp_replace(admin_give_coins.note, '\s+', ' ', 'g'));
begin
  perform private.admin();
  if gift is null or coalesce(admin_give_coins.coins, 0) not between 1 and 1000 or coalesce(char_length(words), 0) not between 1 and 60 then
    raise exception 'presente inválido' using errcode = '22023';
  end if;
  if private.value_of('coins_on') is distinct from '1' then
    raise exception 'guizos desligados' using errcode = '55000';
  end if;
  if (private.lock_profile(admin_give_coins.player)).account is null then
    raise exception 'conta não existe' using errcode = 'P0002';
  end if;
  perform private.deliver(admin_give_coins.player, 'autor:' || gift, 'GIFT', admin_give_coins.coins, '{}', words);
  return jsonb_build_object('coins', private.coins_of(admin_give_coins.player));
end $$;

create function public.admin_players() returns jsonb
language sql security invoker set search_path = '' as $$ select private.admin_players() $$;
create function public.admin_give_coins(player uuid, gift uuid, coins integer, note text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.admin_give_coins(player, gift, coins, note) $$;
revoke all on function private.deliver(uuid, text, text, integer, jsonb, text), private.admin(), private.admin_players(),
  private.admin_give_coins(uuid, uuid, integer, text), public.admin_players(), public.admin_give_coins(uuid, uuid, integer, text)
from public, anon, authenticated, service_role;
grant execute on function private.admin_players(), private.admin_give_coins(uuid, uuid, integer, text), public.admin_players(),
  public.admin_give_coins(uuid, uuid, integer, text) to authenticated;
