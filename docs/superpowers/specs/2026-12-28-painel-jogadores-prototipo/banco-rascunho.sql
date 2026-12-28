-- RASCUNHO, não é migração: provado em 28/12/2026 num Postgres descartável, em cima de `20261228161607_guizos_e_carta.sql`. Falta o `mail` no
-- `my_progress` (`private.mail_of`), que o desenho pede no §5.
-- Quem administra o jogo. Nasce vazia: a conta do autor entra à mão, porque o repositório é público.
create table private.admins (account uuid primary key references auth.users (id) on delete cascade);

-- As contas bloqueadas. O motivo é só de quem administra.
create table private.blocks (
  account uuid primary key references auth.users (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 100),
  at timestamptz not null default now()
);

-- O correio: o que o jogo escreve a uma pessoa, com ou sem presente. O id vem da tela, e é o que impede a carta repetida.
create table private.letters (
  id uuid primary key,
  account uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  coins integer not null default 0 check (coins between 0 and 1000),
  items jsonb not null default '{}' check (jsonb_typeof(items) = 'object'),
  sent_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  read_at timestamptz,
  taken_at timestamptz,
  undone_at timestamptz
);
create index letters_account_idx on private.letters (account, sent_at desc);

alter table private.admins enable row level security;
alter table private.blocks enable row level security;
alter table private.letters enable row level security;
revoke all on private.admins, private.blocks, private.letters from public, anon, authenticated, service_role;

-- O que uma carta pode levar além dos guizos. A Moldura do Almanaque fica de fora: a Carta do dia promete que ela só sai dali.
insert into private.game_values (key, since, value) values ('letter_items', '-infinity', '["ovo"]');

create function private.is_blocked(account uuid) returns boolean
language sql stable security definer set search_path = '' as $$ select exists (select from private.blocks as b where b.account = is_blocked.account) $$;

-- A de antes, e agora recusa a conta bloqueada: por ela passa tudo o que a pessoa pede. Excluir a conta não passa, e segue valendo.
create or replace function private.me() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := (select auth.uid());
begin
  if player is null then
    raise exception 'sem sessão' using errcode = '42501';
  end if;
  if private.is_blocked(player) then
    raise exception 'conta bloqueada' using errcode = 'BLOCK';
  end if;
  return player;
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

create function private.letter_json(letter private.letters) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', letter.id, 'body', letter.body, 'coins', letter.coins, 'items', letter.items, 'sentAt', letter.sent_at,
    'read', letter.read_at is not null, 'taken', letter.taken_at is not null)
$$;

create function private.admin_panel() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  boss uuid := private.admin();
  week timestamptz := now() - interval '7 days';
  before timestamptz := now() - interval '14 days';
begin
  return jsonb_build_object(
    'week', (
      with games as (
        -- Uma partida entre duas contas tem dois recibos.
        select r.room, r.game_no, bool_or(r.left_by is not null) as left_early from private.receipts as r where r.ended_at >= week group by r.room, r.game_no
      ), played as (
        select r.account, r.ended_at from private.receipts as r where r.ended_at >= before
        union all
        select l.account, l.ended_at from private.xp_log as l where l.reason = 'TRAINING' and l.ended_at >= before
      ), people as (
        select p.account, bool_or(p.ended_at >= week) as now, bool_or(p.ended_at < week) as earlier from played as p group by p.account
      )
      select jsonb_build_object(
        'newAccounts', (select count(*) from auth.users as u where u.created_at >= week),
        'active', (select count(*) from people as p where p.now),
        'earlier', (select count(*) from people as p where p.earlier),
        'back', (select count(*) from people as p where p.earlier and p.now),
        'games', (select count(*) from games),
        'left', (select count(*) from games as g where g.left_early)
      )
    ),
    'total', (select count(*) from auth.users),
    'players', (
      select coalesce(jsonb_agg(to_jsonb(p) order by p."lastPlayed" desc nulls last, p."createdAt" desc), '[]')
      from (
        select u.id, u.id = boss as me, private.nickname_of(u.id) as nickname, u.created_at as "createdAt",
          private.level_of(coalesce(f.xp, 0)) as level, private.shown_coins(u.id) as coins,
          r.games, r.wins, r.minutes, t.trainings, greatest(r.last, t.last) as "lastPlayed",
          (select jsonb_build_object('reason', b.reason, 'at', b.at) from private.blocks as b where b.account = u.id) as blocked,
          (
            select coalesce(jsonb_agg(private.letter_json(l) order by l.sent_at desc), '[]')
            from (select x.* from private.letters as x where x.account = u.id and x.undone_at is null order by x.sent_at desc limit 5) as l
          ) as letters
        from auth.users as u
        left join private.profiles as f on f.account = u.id
        cross join lateral (
          select count(*) filter (where c.result <> 'NONE') as games, count(*) filter (where c.result = 'WIN') as wins,
            coalesce(round(sum(extract(epoch from c.ended_at - c.started_at)) / 60), 0)::integer as minutes, max(c.ended_at) as last
          from private.receipts as c where c.account = u.id
        ) as r
        cross join lateral (
          select count(*) as trainings, max(l.ended_at) as last from private.xp_log as l where l.account = u.id and l.reason = 'TRAINING'
        ) as t
        order by greatest(r.last, t.last) desc nulls last, u.created_at desc
        limit 200
      ) as p
    )
  );
end $$;

create function private.admin_send_letter(player uuid, letter uuid, body text, coins integer, items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  words text := btrim(admin_send_letter.body);
begin
  perform private.admin();
  if letter is null or words is null or char_length(words) not between 1 and 300 or admin_send_letter.coins is null
    or admin_send_letter.coins not between 0 and 1000 or jsonb_typeof(admin_send_letter.items) is distinct from 'object'
    or exists (
      select from jsonb_each(admin_send_letter.items) as e where e.value <> '1' or not private.value_of('letter_items') ? e.key
    )
  then
    raise exception 'carta inválida' using errcode = '22023';
  end if;
  if (admin_send_letter.coins > 0 or admin_send_letter.items <> '{}') and private.value_of('coins_on') is distinct from '1' then
    raise exception 'guizos desligados' using errcode = '55000';
  end if;
  if not exists (select from auth.users as u where u.id = player) then
    raise exception 'conta não existe' using errcode = 'P0002';
  end if;
  insert into private.letters (id, account, body, coins, items) values (letter, player, words, admin_send_letter.coins, admin_send_letter.items)
  on conflict (id) do nothing;
end $$;

-- A carta some do correio. Se o presente já saiu dela, volta o que a pessoa ainda tiver: o saldo nunca fica negativo.
create function private.admin_undo_letter(letter uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  sent private.letters;
  back_coins integer;
  back_items jsonb;
begin
  perform private.admin();
  perform private.lock_profile((select l.account from private.letters as l where l.id = letter));
  select * into sent from private.letters as l where l.id = letter for update;
  if sent.id is null or sent.undone_at is not null then
    return;
  end if;
  if sent.taken_at is not null then
    back_coins := -least(sent.coins, greatest(0, private.coins_of(sent.account)));
    select coalesce(jsonb_object_agg(e.key, -1), '{}') into back_items from jsonb_each(sent.items) as e
    where (select coalesce(sum((w.items ->> e.key)::integer), 0) from private.wallet_log as w where w.account = sent.account) > 0;
    perform private.deliver(sent.account, 'correio:' || sent.id || ':volta', 'GIFT', back_coins, back_items);
  end if;
  update private.letters as l set undone_at = now() where l.id = sent.id;
end $$;

create function private.admin_block(player uuid, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  boss uuid := private.admin();
  words text := btrim(admin_block.reason);
begin
  if player is null or player = boss or words is null or char_length(words) not between 1 and 100 then
    raise exception 'bloqueio inválido' using errcode = '22023';
  end if;
  insert into private.blocks (account, reason) select u.id, words from auth.users as u where u.id = player
  on conflict (account) do update set reason = excluded.reason;
end $$;

create function private.admin_unblock(player uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.admin();
  delete from private.blocks as b where b.account = player;
end $$;

-- O correio de quem pede, da carta mais nova para a mais velha. Ler marca todas como lidas; a resposta ainda diz o que era novo.
create function private.my_letters() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  found_letters jsonb;
begin
  select coalesce(jsonb_agg(private.letter_json(l) order by l.sent_at desc), '[]') into found_letters
  from (select x.* from private.letters as x where x.account = player and x.undone_at is null order by x.sent_at desc limit 50) as l;
  update private.letters as l set read_at = now() where l.account = player and l.read_at is null and l.undone_at is null;
  return jsonb_build_object('letters', found_letters, 'coins', private.shown_coins(player));
end $$;

-- Tira o presente da carta. Repetir não paga outra vez; carta desfeita não paga.
create function private.take_gift(letter uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  mine private.letters;
begin
  perform private.lock_profile(player);
  select * into mine from private.letters as l where l.id = letter and l.account = player and l.undone_at is null and l.taken_at is null for update;
  if mine.id is not null and (mine.coins > 0 or mine.items <> '{}') then
    if private.value_of('coins_on') is distinct from '1' then
      raise exception 'guizos desligados' using errcode = '55000';
    end if;
    perform private.deliver(player, 'correio:' || mine.id, 'GIFT', mine.coins, mine.items);
    update private.letters as l set taken_at = now() where l.id = mine.id;
  end if;
  return private.my_letters();
end $$;

-- Quantas cartas pedem atenção: por ler, ou com presente por pegar.
create function private.mail_of(player uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from private.letters as l where l.account = player and l.undone_at is null
    and (l.read_at is null or (l.taken_at is null and (l.coins > 0 or l.items <> '{}')))
$$;

-- O que o servidor do jogo pergunta antes de sentar uma conta.
create function public.is_blocked(account uuid) returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_blocked(account) $$;
create function public.admin_panel() returns jsonb language sql security invoker set search_path = '' as $$ select private.admin_panel() $$;
create function public.admin_send_letter(player uuid, letter uuid, body text, coins integer, items jsonb) returns void
language sql security invoker set search_path = '' as $$ select private.admin_send_letter(player, letter, body, coins, items) $$;
create function public.admin_undo_letter(letter uuid) returns void language sql security invoker set search_path = '' as $$ select private.admin_undo_letter(letter) $$;
create function public.admin_block(player uuid, reason text) returns void language sql security invoker set search_path = '' as $$ select private.admin_block(player, reason) $$;
create function public.admin_unblock(player uuid) returns void language sql security invoker set search_path = '' as $$ select private.admin_unblock(player) $$;
create function public.my_letters() returns jsonb language sql security invoker set search_path = '' as $$ select private.my_letters() $$;
create function public.take_gift(letter uuid) returns jsonb language sql security invoker set search_path = '' as $$ select private.take_gift(letter) $$;

revoke all on function private.is_blocked(uuid), private.admin(), private.letter_json(private.letters), private.admin_panel(),
  private.admin_send_letter(uuid, uuid, text, integer, jsonb), private.admin_undo_letter(uuid), private.admin_block(uuid, text), private.admin_unblock(uuid),
  private.my_letters(), private.take_gift(uuid), private.mail_of(uuid), public.is_blocked(uuid), public.admin_panel(),
  public.admin_send_letter(uuid, uuid, text, integer, jsonb), public.admin_undo_letter(uuid), public.admin_block(uuid, text), public.admin_unblock(uuid),
  public.my_letters(), public.take_gift(uuid)
from public, anon, authenticated, service_role;
grant execute on function private.admin_panel(), private.admin_send_letter(uuid, uuid, text, integer, jsonb), private.admin_undo_letter(uuid),
  private.admin_block(uuid, text), private.admin_unblock(uuid), private.my_letters(), private.take_gift(uuid), public.admin_panel(),
  public.admin_send_letter(uuid, uuid, text, integer, jsonb), public.admin_undo_letter(uuid), public.admin_block(uuid, text), public.admin_unblock(uuid),
  public.my_letters(), public.take_gift(uuid)
to authenticated;
grant execute on function private.is_blocked(uuid), public.is_blocked(uuid) to service_role;
