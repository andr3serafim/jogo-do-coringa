-- O painel de jogadores, o correio e o bloqueio de conta (desenho de 2026-12-28). Quem administra é recusado ou aceito aqui, e não na tela. O presente
-- da carta entra por `private.deliver`, que já impede pagar duas vezes.

-- Quem administra o jogo. Nasce vazia: a linha entra à mão, porque o repositório é público.
create table private.admins (account uuid primary key references auth.users (id) on delete cascade);

-- As contas bloqueadas. O motivo é só de quem administra.
create table private.blocks (
  account uuid primary key references auth.users (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 100),
  at timestamptz not null default now()
);

-- O que o jogo escreve a uma pessoa, com ou sem presente. O id vem da tela, e é o que impede a carta repetida. Carta desfeita fica, com a hora.
create table private.letters (
  id uuid primary key,
  account uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  coins integer not null default 0 check (coins between 0 and 1000),
  -- `{"ovo": 1}`: um de cada.
  items jsonb not null default '{}' check (jsonb_typeof(items) = 'object'),
  sent_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  read_at timestamptz,
  taken_at timestamptz,
  undone_at timestamptz
);
create index letters_account_idx on private.letters (account, sent_at desc);

-- Quantas vezes o jogo foi aberto em cada dia de Brasília, por gente com e sem conta. Só o número: nada de quem abriu.
create table private.visits (
  day date not null,
  signed boolean not null,
  total integer not null check (total > 0),
  primary key (day, signed)
);

alter table private.admins enable row level security;
alter table private.blocks enable row level security;
alter table private.letters enable row level security;
alter table private.visits enable row level security;
revoke all on private.admins, private.blocks, private.letters, private.visits from public, anon, authenticated, service_role;

-- O que uma carta pode levar além dos guizos. A Moldura do Almanaque fica de fora: a Carta do dia promete que ela só sai dali.
insert into private.game_values (key, since, value) values ('letter_items', '-infinity', '["ovo"]');

create function private.is_blocked(account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from private.blocks as b where b.account = is_blocked.account)
$$;

-- A de antes, e agora recusa a conta bloqueada, com um código que a web distingue da falta de resposta. Excluir a conta não passa por aqui.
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

-- Quem pede, se administra o jogo. É a primeira linha de toda função do painel.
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

-- Soma um acesso de hoje. Quem chama é o servidor do jogo, que não diz de quem foi.
create function private.count_visit(signed boolean) returns void
language sql security definer set search_path = '' as $$
  insert into private.visits as v (day, signed, total) values (private.game_day(clock_timestamp()), coalesce(count_visit.signed, false), 1)
  on conflict on constraint visits_pkey do update set total = v.total + 1
$$;

-- Uma carta, como a tela a vê: das horas, só a de enviar.
create function private.letter_json(letter private.letters) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', letter.id, 'body', letter.body, 'coins', letter.coins, 'items', letter.items, 'sentAt', letter.sent_at,
    'read', letter.read_at is not null, 'taken', letter.taken_at is not null)
$$;

-- Uma conta como o painel a mostra. Toda ação sobre ela devolve isto, para a tela nunca fazer conta de saldo. O apelido é só o reservado: o nome do
-- Google não sai daqui.
create function private.player_json(player uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', u.id,
    'me', u.id = (select auth.uid()),
    'nickname', private.nickname_of(u.id),
    'createdAt', u.created_at,
    'level', private.level_of(coalesce((select f.xp from private.profiles as f where f.account = u.id), 0)),
    'coins', private.shown_coins(u.id),
    'games', r.games,
    'wins', r.wins,
    'minutes', r.minutes,
    'trainings', t.trainings,
    'lastPlayed', greatest(r.last, t.last),
    'blocked', (select jsonb_build_object('reason', b.reason, 'at', b.at) from private.blocks as b where b.account = u.id),
    'letters', (
      select coalesce(jsonb_agg(private.letter_json(l) order by l.sent_at desc, l.id), '[]')
      from (select x.* from private.letters as x where x.account = u.id and x.undone_at is null order by x.sent_at desc, x.id limit 5) as l
    )
  )
  from auth.users as u
  cross join lateral (
    -- A abandonada pelos dois conta no tempo, e não nas partidas.
    select count(*) filter (where c.result <> 'NONE') as games, count(*) filter (where c.result = 'WIN') as wins,
      coalesce(round(sum(extract(epoch from c.ended_at - c.started_at)) / 60), 0)::integer as minutes, max(c.ended_at) as last
    from private.receipts as c where c.account = u.id
  ) as r
  cross join lateral (
    select count(*) as trainings, max(l.ended_at) as last from private.xp_log as l where l.account = u.id and l.reason = 'TRAINING'
  ) as t
  where u.id = player
$$;

-- Vinte por página, quem jogou por último primeiro. O id desempata, para ninguém aparecer em duas páginas nem sumir entre elas.
create function private.admin_players(page integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  size constant integer := 20;
  total integer;
  pages integer;
  shown integer;
begin
  perform private.admin();
  select count(*) into total from auth.users;
  pages := greatest(1, ceil(total::numeric / size)::integer);
  shown := least(greatest(1, coalesce(admin_players.page, 1)), pages);
  return jsonb_build_object('page', shown, 'pages', pages, 'total', total, 'letterItems', private.value_of('letter_items'), 'players', (
    select coalesce(jsonb_agg(private.player_json(o.id) order by o.last desc nulls last, o.created_at desc, o.id), '[]')
    from (
      select u.id, u.created_at, greatest(
        (select max(c.ended_at) from private.receipts as c where c.account = u.id),
        (select max(l.ended_at) from private.xp_log as l where l.account = u.id and l.reason = 'TRAINING')
      ) as last
      from auth.users as u order by last desc nulls last, u.created_at desc, u.id limit size offset (shown - 1) * size
    ) as o
  ));
end $$;

-- Os números de um período, em dias de Brasília: os `days` últimos, contando hoje; nulo, tudo.
create function private.history_of(days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with span as (
    -- `before` é onde começa o período anterior, do mesmo tamanho.
    select case when days is null then '-infinity'::date else private.game_day(now()) - days + 1 end as since,
      case when days is null then '-infinity'::date else private.game_day(now()) - 2 * days + 1 end as before
  ), games as (
    -- Uma partida entre duas contas tem dois recibos.
    select r.room, r.game_no, bool_or(r.left_by is not null) as left_early from private.receipts as r, span as s
    where private.game_day(r.ended_at) >= s.since group by r.room, r.game_no
  ), played as (
    select r.account, private.game_day(r.ended_at) as day from private.receipts as r
    union
    select l.account, l.day from private.xp_log as l where l.reason = 'TRAINING'
  ), people as (
    -- Em tudo não há período anterior: vale quem jogou, e volta quem jogou em mais de um dia.
    select p.account, bool_or(p.day >= s.since) as active,
      case when days is null then true else bool_or(p.day >= s.before and p.day < s.since) end as earlier,
      case when days is null then count(*) > 1 else bool_or(p.day >= s.since) end as again
    from played as p, span as s group by p.account
  )
  select jsonb_build_object(
    'visits', (select coalesce(sum(v.total), 0) from private.visits as v, span as s where v.day >= s.since),
    'signedVisits', (select coalesce(sum(v.total), 0) from private.visits as v, span as s where v.day >= s.since and v.signed),
    'newAccounts', (select count(*) from auth.users as u, span as s where private.game_day(u.created_at) >= s.since),
    'active', (select count(*) from people as p where p.active),
    'earlier', (select count(*) from people as p where p.earlier),
    'back', (select count(*) from people as p where p.earlier and p.again),
    'games', (select count(*) from games),
    'left', (select count(*) from games as g where g.left_early)
  )
$$;

-- Os quatro períodos num pedido só. `visitsSince`: o primeiro dia com acesso contado.
create function private.admin_history() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.admin();
  return jsonb_build_object('day', private.history_of(1), 'week', private.history_of(7), 'month', private.history_of(30), 'all', private.history_of(null),
    'visitsSince', (select min(v.day) from private.visits as v));
end $$;

create function public.is_blocked(account uuid) returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_blocked(account) $$;
create function public.count_visit(signed boolean) returns void
language sql security invoker set search_path = '' as $$ select private.count_visit(signed) $$;
create function public.admin_players(page integer) returns jsonb
language sql security invoker set search_path = '' as $$ select private.admin_players(page) $$;
create function public.admin_history() returns jsonb
language sql security invoker set search_path = '' as $$ select private.admin_history() $$;

revoke all on function
  private.history_of(integer), private.admin_history(), public.admin_history(),
  private.letter_json(private.letters), private.player_json(uuid), private.admin_players(integer), public.admin_players(integer),
  private.is_blocked(uuid), private.admin(), private.count_visit(boolean), public.is_blocked(uuid), public.count_visit(boolean)
from public, anon, authenticated, service_role;
grant execute on function private.is_blocked(uuid), private.count_visit(boolean), public.is_blocked(uuid), public.count_visit(boolean) to service_role;
grant execute on function private.admin_players(integer), public.admin_players(integer) to authenticated;
grant execute on function private.admin_history(), public.admin_history() to authenticated;
