-- Amigos (progressão, E6): código, busca, pedidos, amizades, bloqueios, o perfil que só amigos veem e o pedido no fim da partida. O banco decide quem
-- acha quem e o que cada um vê. Duas regras valem em tudo daqui: o identificador da conta do outro nunca sai, e quem foi bloqueado ou recusado recebe,
-- campo por campo, a resposta que uma causa inocente daria.

alter table private.profiles
  add column friend_code text unique,
  -- As duas chaves. Desligadas, só pede amizade quem tem o código ou jogou numa sala por link.
  add column by_nickname boolean not null default false,
  add column from_queue boolean not null default false,
  -- Quando a pessoa respondeu à primeira visita; nulo: ainda não.
  add column doors_at timestamptz,
  -- As buscas e os pedidos já gastos em `friend_day`. De outro dia, valem zero.
  add column friend_day date,
  add column friend_finds integer not null default 0,
  add column friend_asks integer not null default 0;

-- Uma amizade é uma linha só para os dois, com o id do pedido que a fez: é o que faz a repetição do aceite achar o que a primeira já fez.
create table private.friendships (
  id uuid primary key,
  low uuid not null references auth.users (id) on delete cascade,
  high uuid not null references auth.users (id) on delete cascade,
  since timestamptz not null default now(),
  unique (low, high),
  check (low < high)
);
create index friendships_high_idx on private.friendships (high);

create table private.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references auth.users (id) on delete cascade,
  target uuid not null references auth.users (id) on delete cascade,
  origin text not null check (origin in ('CODE', 'NICKNAME', 'INVITE', 'QUEUE')),
  -- Surdo: quem pediu vê "enviado", e quem recebeu não vê nada.
  muted boolean not null,
  sent_at timestamptz not null default now(),
  refused_at timestamptz,
  -- O cancelado fica até vencer, porque a linha guarda a recusa.
  cancelled_at timestamptz,
  check (sender <> target)
);
create index friend_requests_sender_idx on private.friend_requests (sender);
create index friend_requests_target_idx on private.friend_requests (target);

-- Quem uma pessoa bloqueou. Não é o `private.blocks`, que é o bloqueio de conta, do painel. O id é o que pediu o bloqueio: o da amizade ou o do pedido.
create table private.barred (
  account uuid not null references auth.users (id) on delete cascade,
  other uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  since timestamptz not null default now(),
  primary key (account, other),
  unique (account, id),
  check (account <> other)
);
create index barred_other_idx on private.barred (other);

alter table private.friendships enable row level security;
alter table private.friend_requests enable row level security;
alter table private.barred enable row level security;
revoke all on private.friendships, private.friend_requests, private.barred from public, anon, authenticated, service_role;

-- Os amigos nascem desligados. `friend_days` é quanto um pedido vive sem resposta e quanto dura uma recusa.
insert into private.game_values (key, since, value) values
  ('friends_on', '-infinity', '0'),
  ('friend_limit', '-infinity', '100'),
  ('friend_asks_day', '-infinity', '20'),
  ('friend_finds_day', '-infinity', '100'),
  ('friend_days', '-infinity', '30');

create function private.friends_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.value_of('friends_on') = '1', false)
$$;

-- Trava os dois, sempre na mesma ordem, e diz se as duas contas ainda existem. Quem escreve entre duas contas começa por aqui, antes de qualquer outra
-- trava e de qualquer `update` em `profiles`: com o próprio perfil já preso, dois pedidos cruzados esperariam um pelo outro. As contas vêm antes dos
-- perfis porque é a ordem de quem exclui a conta.
create function private.lock_pair(one uuid, two uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  first private.profiles;
  second private.profiles;
begin
  perform from auth.users as u where u.id in (lock_pair.one, lock_pair.two) order by u.id for key share;
  first := private.lock_profile(least(lock_pair.one, lock_pair.two));
  second := private.lock_profile(greatest(lock_pair.one, lock_pair.two));
  return first.account is not null and second.account is not null;
end $$;

-- Um código que ninguém tem: 8 letras do alfabeto das salas (`CODE_ALPHABET`, do protocolo). O sorteio vem de `gen_random_uuid`, porque o de `random`
-- dá para adivinhar, e só dos quatro primeiros bytes de cada um: os outros têm bits fixos.
create function private.new_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  letters constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  bytes bytea;
  code text;
begin
  loop
    bytes := substr(uuid_send(gen_random_uuid()), 1, 4) || substr(uuid_send(gen_random_uuid()), 1, 4);
    select string_agg(substr(letters, get_byte(bytes, n) % length(letters) + 1, 1), '' order by n) into code from generate_series(0, 7) as n;
    exit when not exists (select from private.profiles as p where p.friend_code = code);
  end loop;
  return code;
end $$;

-- Desta hora para trás, um pedido venceu e uma recusa foi esquecida.
create function private.friend_cutoff() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select now() - make_interval(days => private.number_of('friend_days'))
$$;

-- Vivo, mesmo recusado ou surdo: é o que quem pediu vê como "enviado".
create function private.request_alive(request private.friend_requests) returns boolean
language sql stable security definer set search_path = '' as $$
  select request.cancelled_at is null and request.sent_at > private.friend_cutoff()
$$;

-- À vista de quem recebeu.
create function private.request_shown(request private.friend_requests) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.request_alive(request) and not request.muted and request.refused_at is null
$$;

-- O pedido vivo de uma pessoa a outra; nulo se não há.
create function private.request_of(sender uuid, target uuid) returns private.friend_requests
language sql stable security definer set search_path = '' as $$
  select r.* from private.friend_requests as r
  where r.sender = request_of.sender and r.target = request_of.target and private.request_alive(r)
$$;

-- O id do pedido de uma pessoa a outra, se está à vista de quem recebeu.
create function private.shown_request(sender uuid, target uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select r.id from private.friend_requests as r
  where r.sender = shown_request.sender and r.target = shown_request.target and private.request_shown(r)
$$;

create function private.friendship_of(one uuid, two uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select f.id from private.friendships as f
  where f.low = least(friendship_of.one, friendship_of.two) and f.high = greatest(friendship_of.one, friendship_of.two)
$$;

create function private.friends_of(player uuid) returns table (id uuid, other uuid, since timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, case when f.low = friends_of.player then f.high else f.low end, f.since from private.friendships as f
  where f.low = friends_of.player or f.high = friends_of.player
$$;

create function private.list_full(player uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= private.number_of('friend_limit') from private.friends_of(list_full.player)
$$;

-- Se `account` bloqueou `other`.
create function private.has_barred(account uuid, other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from private.barred as b where b.account = has_barred.account and b.other = has_barred.other)
$$;

-- Uma pessoa como se mostra a quem ainda não é amigo.
create function private.person(account uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.seat_card(person.account) - array['frame', 'title']
$$;

-- A lista inteira de quem pede. O código nasce aqui, na primeira visita de quem já tem apelido: um pedido sem nome não diria de quem é.
create function private.my_friends() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
begin
  if not private.friends_open() then
    return null;
  end if;
  profile := private.lock_profile(player);
  if profile.friend_code is null and private.nickname_of(player) is not null then
    update private.profiles as p set friend_code = private.new_code() where p.account = player returning * into profile;
  end if;
  -- O que venceu, de todas as contas: nada roda de madrugada, e a promessa da `/privacidade` se cumpre aqui. É a última trava da função, e não espera
  -- por ninguém.
  delete from private.friend_requests as r where r.id in (
    select x.id from private.friend_requests as x where greatest(x.sent_at, x.refused_at) <= private.friend_cutoff() for update skip locked
  );
  return jsonb_build_object(
    'code', profile.friend_code,
    'asked', profile.doors_at is not null,
    'doors', jsonb_build_object('nickname', coalesce(profile.by_nickname, false), 'queue', coalesce(profile.from_queue, false)),
    'limit', private.number_of('friend_limit'),
    'friends', (
      select coalesce(jsonb_agg(jsonb_build_object('id', f.id) || (private.seat_card(f.other) - 'title') order by f.since, f.id), '[]')
      from private.friends_of(player) as f
    ),
    'received', (
      select coalesce(
        jsonb_agg(jsonb_build_object('id', r.id, 'origin', r.origin, 'at', r.sent_at) || private.person(r.sender) order by r.sent_at desc, r.id), '[]'
      )
      from private.friend_requests as r where r.target = player and private.request_shown(r)
    ),
    'sent', (
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'at', r.sent_at) || private.person(r.target) order by r.sent_at desc, r.id), '[]')
      from private.friend_requests as r where r.sender = player and private.request_alive(r)
    ),
    'barred', (
      select coalesce(jsonb_agg(jsonb_build_object('id', b.id) || private.person(b.other) order by b.since desc, b.id), '[]')
      from private.barred as b where b.account = player
    )
  );
end $$;

-- O que toda função que escreve devolve: o que aconteceu e a lista como ficou. A tela não faz conta.
create function private.friends_answer(outcome text) returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('result', friends_answer.outcome, 'friends', private.my_friends())
$$;

create function private.set_doors(nickname boolean, queue boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  perform private.lock_profile(player);
  update private.profiles as p set by_nickname = set_doors.nickname, from_queue = set_doors.queue, doors_at = coalesce(p.doors_at, now())
  where p.account = player;
  return private.friends_answer('OK');
end $$;

-- O código de antes e os links com ele param de valer na hora. Amigos e pedidos continuam.
create function private.new_friend_code() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  perform private.lock_profile(player);
  if private.nickname_of(player) is null then
    return private.friends_answer('NO_NICKNAME');
  end if;
  update private.profiles as p set friend_code = private.new_code() where p.account = player;
  return private.friends_answer('OK');
end $$;

-- Gasta uma busca ('FIND') ou um pedido ('ASK') do dia, com o perfil já travado. Falso: não cabe mais hoje, e nada mudou.
create function private.spend(player uuid, what text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  today date := private.game_day(now());
begin
  update private.profiles as p set friend_day = today, friend_finds = 0, friend_asks = 0 where p.account = player and p.friend_day is distinct from today;
  if what = 'FIND' then
    update private.profiles as p set friend_finds = p.friend_finds + 1
    where p.account = player and p.friend_finds < private.number_of('friend_finds_day');
  else
    update private.profiles as p set friend_asks = p.friend_asks + 1
    where p.account = player and p.friend_asks < private.number_of('friend_asks_day');
  end if;
  return found;
end $$;

-- De quem é o código ou o apelido inteiro. O código vem antes, e com ele o apelido nem é olhado: senão, quem registrasse como apelido o código de
-- outra pessoa receberia os pedidos dela. Só lê, e não diz se quem procura pode ver a pessoa: isso é de `standing`.
create function private.reach(handle text) returns table (account uuid, origin text)
language sql stable security definer set search_path = '' as $$
  with owner as (
    select p.account from private.profiles as p where p.friend_code = upper(regexp_replace(reach.handle, '[\s-]', '', 'g'))
  )
  select o.account, 'CODE' from owner as o
  union all
  select n.account, 'NICKNAME' from private.nicknames as n
  where n.key = private.nickname_key(reach.handle) and n.released_at is null and not exists (select from owner)
$$;

-- O que `player` pode saber de quem achou por `origin`, com o id da amizade ou do pedido, se há.
create function private.standing(player uuid, other uuid, origin text, out result text, out id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  result := 'NOBODY';
  if standing.other is null then
    return;
  end if;
  if standing.other = standing.player then
    result := 'SELF';
    return;
  end if;
  -- Antes do pedido vivo: quem foi bloqueado pode pedir no fim de uma partida por link, e então o código que dava "ninguém" diria "enviado".
  if standing.origin = 'CODE' and private.has_barred(standing.other, standing.player) then
    return;
  end if;
  id := private.friendship_of(standing.player, standing.other);
  if id is not null then
    result := 'FRIEND';
    return;
  end if;
  id := (private.request_of(standing.player, standing.other)).id;
  if id is not null then
    result := 'SENT';
    return;
  end if;
  id := private.shown_request(standing.other, standing.player);
  if id is not null then
    result := 'RECEIVED';
    return;
  end if;
  if private.has_barred(standing.player, standing.other) or private.has_barred(standing.other, standing.player) or private.is_blocked(standing.other)
    or standing.origin = 'NICKNAME' and not exists (select from private.profiles as p where p.account = standing.other and p.by_nickname)
  then
    return;
  end if;
  result := 'FOUND';
end $$;

create function private.find_friend(handle text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  target record;
  seen record;
  outcome text;
begin
  if not private.friends_open() then
    return null;
  end if;
  if private.nickname_of(player) is null then
    outcome := 'NO_NICKNAME';
  else
    perform private.lock_profile(player);
    if private.spend(player, 'FIND') then
      select r.account, r.origin into target from private.reach(find_friend.handle) as r;
      select s.result, s.id into seen from private.standing(player, target.account, target.origin) as s;
      if seen.result not in ('NOBODY', 'SELF') then
        return jsonb_build_object('result', seen.result, 'id', seen.id, 'person', private.person(target.account));
      end if;
      outcome := seen.result;
    else
      outcome := 'WAIT';
    end if;
  end if;
  return jsonb_build_object('result', outcome, 'id', null, 'person', null);
end $$;

-- Faz a amizade de um pedido vivo, com o par travado. Se uma das listas está cheia, o pedido fica.
create function private.befriend(request uuid, player uuid, other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if private.list_full(player) then
    return 'FULL';
  elsif private.list_full(other) then
    return 'FULL_OTHER';
  end if;
  delete from private.friend_requests as r where r.sender = player and r.target = other or r.sender = other and r.target = player;
  insert into private.friendships (id, low, high) values (request, least(player, other), greatest(player, other));
  return 'FRIENDS';
end $$;

-- O miolo de pedir, com o par já travado e a pessoa já achada. O pedido nasce surdo se o outro bloqueou quem pede, ou o recusou há pouco, e passa pelos
-- mesmos limites: um "enviado" onde todos leriam `DAY` ou `FULL` contaria do bloqueio. A lista cheia do outro só aparece no aceite.
create function private.ask(player uuid, other uuid, origin text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  theirs uuid;
begin
  if private.friendship_of(player, other) is not null then
    return 'FRIEND';
  elsif (private.request_of(player, other)).id is not null then
    return 'SENT';
  end if;
  -- Os dois quiseram, mesmo que eu tenha recusado o pedido dele ou nunca o tenha visto.
  theirs := (private.request_of(other, player)).id;
  if theirs is not null then
    return private.befriend(theirs, player, other);
  elsif private.list_full(player) then
    return 'FULL';
  elsif not private.spend(player, 'ASK') then
    return 'DAY';
  end if;
  insert into private.friend_requests (sender, target, origin, muted) values (
    player, other, ask.origin,
    private.has_barred(other, player) or exists (
      select from private.friend_requests as r where r.sender = player and r.target = other and r.refused_at > private.friend_cutoff()
    )
  );
  return 'SENT';
end $$;

-- Também gasta uma busca: senão, pedir serviria para testar apelidos sem limite.
create function private.ask_friend(handle text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
  target record;
  outcome text;
begin
  if not private.friends_open() then
    return null;
  end if;
  if private.nickname_of(player) is null then
    return private.friends_answer('NO_NICKNAME');
  end if;
  other := (select r.account from private.reach(ask_friend.handle) as r);
  if other is null or other = player then
    perform private.lock_profile(player);
  else
    perform private.lock_pair(player, other);
  end if;
  if not private.spend(player, 'FIND') then
    return private.friends_answer('WAIT');
  end if;
  -- De novo, com o par parado: o código pode ter sido trocado, ou a conta excluída, enquanto se esperava.
  select r.account, r.origin into target from private.reach(ask_friend.handle) as r;
  if target.account is distinct from other then
    return private.friends_answer('NOBODY');
  end if;
  outcome := (select s.result from private.standing(player, other, target.origin) as s);
  if outcome not in ('NOBODY', 'SELF') then
    outcome := private.ask(player, other, target.origin);
  end if;
  return private.friends_answer(outcome);
end $$;

-- De quem fala o id de uma amizade, de um pedido ou de um bloqueio de `player`. Só para saber quem travar: depois da trava, tudo se confere de novo.
create function private.other_of(player uuid, id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select f.other from private.friends_of(other_of.player) as f where f.id = other_of.id),
    (
      select case when r.sender = other_of.player then r.target else r.sender end from private.friend_requests as r
      where r.id = other_of.id and other_of.player in (r.sender, r.target)
    ),
    (select b.other from private.barred as b where b.account = other_of.player and b.id = other_of.id)
  )
$$;

create function private.answer_friend(request uuid, accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
  outcome text := 'GONE';
begin
  if not private.friends_open() then
    return null;
  end if;
  other := private.other_of(player, answer_friend.request);
  if other is null or not private.lock_pair(player, other) then
    return private.friends_answer('GONE');
  end if;
  -- Primeiro o bloqueio: bloquear recusa o pedido, e aceitar o recusado faria amizade com quem se acabou de bloquear, por uma tela velha noutro aparelho.
  if private.has_barred(player, other) or private.has_barred(other, player) then
    return private.friends_answer('GONE');
  end if;
  if private.friendship_of(player, other) = answer_friend.request then
    outcome := 'FRIENDS';
  elsif exists (
    select from private.friend_requests as r where r.id = answer_friend.request and r.target = player and not r.muted and private.request_alive(r)
  ) then
    if answer_friend.accept then
      outcome := private.befriend(answer_friend.request, player, other);
    else
      update private.friend_requests as r set refused_at = coalesce(r.refused_at, now()) where r.id = answer_friend.request;
      outcome := 'REFUSED';
    end if;
  end if;
  return private.friends_answer(outcome);
end $$;

create function private.cancel_request(request uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
  outcome text := 'GONE';
begin
  if not private.friends_open() then
    return null;
  end if;
  other := private.other_of(player, cancel_request.request);
  if other is not null then
    perform private.lock_pair(player, other);
    update private.friend_requests as r set cancelled_at = coalesce(r.cancelled_at, now()) where r.id = cancel_request.request and r.sender = player;
    if found then
      outcome := 'OK';
    elsif private.friendship_of(player, other) = cancel_request.request then
      outcome := 'FRIENDS';
    end if;
  end if;
  return private.friends_answer(outcome);
end $$;

create function private.remove_friend(friendship uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
begin
  if not private.friends_open() then
    return null;
  end if;
  other := private.other_of(player, remove_friend.friendship);
  if other is not null then
    perform private.lock_pair(player, other);
    delete from private.friendships as f where f.id = remove_friend.friendship;
  end if;
  return private.friends_answer('OK');
end $$;

-- O id é o da amizade ou o de um pedido que a pessoa viu, também o que recusou. Quem o tenta por uma amizade que o outro já desfez lê `GONE`, tenha
-- sido removido ou bloqueado: um `OK` só para o bloqueado contaria do bloqueio.
create function private.bar_friend(id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
begin
  if not private.friends_open() then
    return null;
  end if;
  other := private.other_of(player, bar_friend.id);
  if other is null or not private.lock_pair(player, other) then
    return private.friends_answer('GONE');
  end if;
  if exists (select from private.barred as b where b.account = player and b.id = bar_friend.id) then
    return private.friends_answer('OK');
  end if;
  if private.friendship_of(player, other) is distinct from bar_friend.id
    and not exists (select from private.friend_requests as r where r.id = bar_friend.id and r.target = player and not r.muted)
  then
    return private.friends_answer('GONE');
  end if;
  delete from private.friendships as f where f.id = private.friendship_of(player, other);
  update private.friend_requests as r set refused_at = coalesce(r.refused_at, now())
  where r.sender = other and r.target = player and private.request_alive(r);
  update private.friend_requests as r set cancelled_at = now() where r.sender = player and r.target = other and private.request_alive(r);
  insert into private.barred (account, other, id) values (player, other, bar_friend.id) on conflict on constraint barred_pkey do nothing;
  return private.friends_answer('OK');
end $$;

create function private.unbar(id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
begin
  if not private.friends_open() then
    return null;
  end if;
  other := private.other_of(player, unbar.id);
  if other is not null then
    perform private.lock_pair(player, other);
    delete from private.barred as b where b.account = player and b.id = unbar.id;
  end if;
  return private.friends_answer('OK');
end $$;

-- Quem jogou contra `player` naquela partida, pelo recibo dele: a web só conhece o código da sala, que pode ter servido a duas, e vale a mais nova.
create function private.rival_of(player uuid, room text, game_no integer) returns table (other uuid, origin text, fresh boolean)
language sql stable security definer set search_path = '' as $$
  select r.opponent, r.origin, r.ended_at > now() - interval '1 day' from private.receipts as r
  where r.account = rival_of.player and r.game_no = rival_of.game_no and split_part(r.room, '-', 1) = rival_of.room
  order by r.ended_at desc limit 1
$$;

-- O que o fim da partida mostra. Quem foi bloqueado numa sala por link continua com o botão: sumir com ele contaria do bloqueio, e o pedido nasce
-- surdo. Pela Busca, some: é o mesmo que a chave desligada.
create function private.rival_state(player uuid, other uuid, origin text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if other is null or other = player or private.nickname_of(player) is null or private.nickname_of(other) is null or private.is_blocked(other)
    or private.has_barred(player, other) or private.friendship_of(player, other) is not null
  then
    return 'NONE';
  elsif (private.request_of(player, other)).id is not null then
    return 'SENT';
  elsif private.list_full(player) then
    return 'NONE';
  elsif private.shown_request(other, player) is not null then
    return 'RECEIVED';
  elsif rival_state.origin = 'QUEUE' and (
    private.has_barred(other, player) or not exists (select from private.profiles as p where p.account = other and p.from_queue)
  ) then
    return 'NONE';
  elsif exists (
    select from private.profiles as p
    where p.account = player and p.friend_day = private.game_day(now()) and p.friend_asks >= private.number_of('friend_asks_day')
  ) then
    return 'NONE';
  end if;
  return 'ASK';
end $$;

create function private.game_friend(room text, game_no integer) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := private.me();
  rival record;
begin
  if not private.friends_open() then
    return null;
  end if;
  select r.other, r.origin, r.fresh into rival from private.rival_of(player, game_friend.room, game_friend.game_no) as r;
  if not found then
    return 'WAIT';
  elsif not rival.fresh then
    return 'NONE';
  end if;
  return private.rival_state(player, rival.other, rival.origin);
end $$;

create function private.ask_rival(room text, game_no integer) returns text
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  state text := private.game_friend(ask_rival.room, ask_rival.game_no);
  rival record;
begin
  if state is null or state in ('WAIT', 'NONE') then
    return state;
  end if;
  select r.other, r.origin into rival from private.rival_of(player, ask_rival.room, ask_rival.game_no) as r;
  perform private.lock_pair(player, rival.other);
  -- De novo, com o par parado.
  state := private.rival_state(player, rival.other, rival.origin);
  if state = 'NONE' then
    return state;
  end if;
  return private.ask(player, rival.other, rival.origin);
end $$;

-- As conquistas de `other` como `player` as vê, na ordem do catálogo: a secreta que ele mesmo não ganhou é só um segredo, tenha o outro ganhado ou não.
create function private.medals_seen(player uuid, other uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as materialized (select m.id from private.medals_of(medals_seen.player, null) as m),
  theirs as materialized (select m.id, m.step, m.at from private.medals_of(medals_seen.other, null) as m)
  select jsonb_agg(
    case
      when a.entry -> 'secret' = 'true' and not exists (select from mine as m where m.id = a.entry ->> 'id') then '{"secret": true}'
      else jsonb_build_object('id', a.entry ->> 'id', 'secret', coalesce(a.entry -> 'secret', 'false'), 'steps', s.steps)
    end
    order by a.place
  )
  from jsonb_array_elements(private.achievement_catalog()) with ordinality as a (entry, place)
  cross join lateral (
    select jsonb_agg(jsonb_build_object('medal', g.step -> 'medal', 'at', t.at) order by g.place) as steps
    from jsonb_array_elements(a.entry -> 'steps') with ordinality as g (step, place)
    left join theirs as t on t.id = a.entry ->> 'id' and t.step = g.place
  ) as s
$$;

-- O perfil que só amigos veem; sem id, o próprio, como os amigos o veem. Ler não escreve na conta de ninguém: as medalhas são as já pagas. A aparência
-- fica nos dados que a própria pessoa muda, e por isso só saem dois textos curtos. Derrotas, guizos e foto não saem daqui.
create function private.friend_profile(friendship uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid := player;
begin
  if not private.friends_open() then
    return null;
  end if;
  if friend_profile.friendship is not null then
    other := (select f.other from private.friends_of(player) as f where f.id = friend_profile.friendship);
    if other is null then
      return '{"result": "GONE"}';
    end if;
  end if;
  return jsonb_build_object(
    'result', 'OK',
    'worn', private.worn(other),
    'look', (
      select case when jsonb_typeof(l.look -> 'deck') = 'string' and jsonb_typeof(l.look -> 'race') = 'string'
        and char_length(l.look ->> 'deck') <= 40 and char_length(l.look ->> 'race') <= 40
      then jsonb_build_object('deck', l.look -> 'deck', 'race', l.look -> 'race') end
      from (select u.raw_user_meta_data -> 'coringa_look' as look from auth.users as u where u.id = other) as l
    ),
    -- A vitória porque o outro saiu não conta.
    'wins', (select count(*) from private.receipts as r where r.account = other and r.result = 'WIN' and r.left_by is null),
    'items', (
      select coalesce(jsonb_agg(i.item order by i.item collate "C"), '[]')
      from (
        select e.key as item from private.wallet_log as w cross join lateral jsonb_each_text(w.items) as e
        where w.account = other and e.key ~ '^(moldura|titulo)-'
        group by e.key having sum(e.value::integer) > 0
      ) as i
    ),
    'medals', case when private.achievements_open() then (select count(*) from private.medals_of(other, null)) end,
    'achievements', case when private.achievements_open() then private.medals_seen(player, other) end
  ) || private.person(other);
end $$;

-- O que há de novo para o Início. É perguntada muitas vezes: só lê.
create function private.friend_news() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  return jsonb_build_object(
    'requests', (select count(*) from private.friend_requests as r where r.target = player and private.request_shown(r))
  );
end $$;

-- A de antes, mais se os amigos estão ligados.
create or replace function private.my_progress() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
  current_level integer;
  floor_xp integer;
begin
  perform private.apply_pending(player);
  select * into profile from private.profiles as p where p.account = player;
  profile.xp := coalesce(profile.xp, 0);
  current_level := private.level_of(profile.xp);
  floor_xp := private.level_start(current_level);
  return jsonb_build_object(
    'on', private.value_of('xp_on') is not distinct from '1',
    'xp', profile.xp,
    'level', current_level,
    'topLevel', coalesce(profile.top_level, current_level),
    'have', profile.xp - floor_xp,
    'need', private.level_start(current_level + 1) - floor_xp,
    'nextLoss', case when private.value_of('leave_on') = '1' then private.leave_cost(player, now()) end,
    'nickname', private.nickname_of(player),
    'nicknameFreeAt', private.nickname_free_at(player),
    'coins', private.shown_coins(player),
    'card', private.card_state(player),
    'achievements', private.achievements_open(),
    'worn', private.worn(player),
    'shop', private.shop_open(),
    'friends', private.friends_open(),
    'games', (
      select coalesce(jsonb_agg(private.game_json(g) order by g.ended_at desc, g.applied_at desc), '[]')
      from (select l.* from private.xp_log as l where l.account = player order by l.ended_at desc, l.applied_at desc limit 10) as g
    ),
    'losses', (
      select coalesce(jsonb_agg(private.game_json(l) order by l.applied_at), '[]') from private.xp_log as l
      where l.account = player and l.reason = 'LEFT' and l.applied_at > coalesce(profile.losses_seen_at, '-infinity')
    )
  );
end $$;

create function public.my_friends() returns jsonb
language sql security invoker set search_path = '' as $$ select private.my_friends() $$;
create function public.set_doors(nickname boolean, queue boolean) returns jsonb
language sql security invoker set search_path = '' as $$ select private.set_doors(nickname, queue) $$;
create function public.new_friend_code() returns jsonb
language sql security invoker set search_path = '' as $$ select private.new_friend_code() $$;
create function public.find_friend(handle text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.find_friend(handle) $$;
create function public.ask_friend(handle text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.ask_friend(handle) $$;
create function public.answer_friend(request uuid, accept boolean) returns jsonb
language sql security invoker set search_path = '' as $$ select private.answer_friend(request, accept) $$;
create function public.cancel_request(request uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.cancel_request(request) $$;
create function public.remove_friend(friendship uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.remove_friend(friendship) $$;
create function public.bar_friend(id uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.bar_friend(id) $$;
create function public.unbar(id uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.unbar(id) $$;
create function public.game_friend(room text, game_no integer) returns text
language sql security invoker set search_path = '' as $$ select private.game_friend(room, game_no) $$;
create function public.ask_rival(room text, game_no integer) returns text
language sql security invoker set search_path = '' as $$ select private.ask_rival(room, game_no) $$;
create function public.friend_profile(friendship uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.friend_profile(friendship) $$;
create function public.friend_news() returns jsonb
language sql security invoker set search_path = '' as $$ select private.friend_news() $$;

revoke all on function
  private.friends_open(), private.lock_pair(uuid, uuid), private.new_code(), private.friend_cutoff(), private.request_alive(private.friend_requests),
  private.request_shown(private.friend_requests), private.request_of(uuid, uuid), private.shown_request(uuid, uuid),
  private.friendship_of(uuid, uuid), private.friends_of(uuid), private.list_full(uuid), private.has_barred(uuid, uuid), private.person(uuid),
  private.my_friends(), private.friends_answer(text), private.set_doors(boolean, boolean), private.new_friend_code(),
  private.spend(uuid, text), private.reach(text), private.standing(uuid, uuid, text), private.find_friend(text),
  private.befriend(uuid, uuid, uuid), private.ask(uuid, uuid, text), private.ask_friend(text), private.other_of(uuid, uuid),
  private.answer_friend(uuid, boolean), private.cancel_request(uuid), private.remove_friend(uuid), private.bar_friend(uuid), private.unbar(uuid),
  private.rival_of(uuid, text, integer), private.rival_state(uuid, uuid, text), private.game_friend(text, integer), private.ask_rival(text, integer),
  private.medals_seen(uuid, uuid), private.friend_profile(uuid), private.friend_news(),
  public.my_friends(), public.set_doors(boolean, boolean), public.new_friend_code(), public.find_friend(text), public.ask_friend(text),
  public.answer_friend(uuid, boolean), public.cancel_request(uuid), public.remove_friend(uuid), public.bar_friend(uuid), public.unbar(uuid),
  public.game_friend(text, integer), public.ask_rival(text, integer), public.friend_profile(uuid), public.friend_news()
from public, anon, authenticated, service_role;
grant execute on function
  private.my_friends(), private.set_doors(boolean, boolean), private.new_friend_code(), private.find_friend(text), private.ask_friend(text),
  private.answer_friend(uuid, boolean), private.cancel_request(uuid), private.remove_friend(uuid), private.bar_friend(uuid), private.unbar(uuid),
  private.game_friend(text, integer), private.ask_rival(text, integer), private.friend_profile(uuid), private.friend_news(),
  public.my_friends(), public.set_doors(boolean, boolean), public.new_friend_code(), public.find_friend(text), public.ask_friend(text),
  public.answer_friend(uuid, boolean), public.cancel_request(uuid), public.remove_friend(uuid), public.bar_friend(uuid), public.unbar(uuid),
  public.game_friend(text, integer), public.ask_rival(text, integer), public.friend_profile(uuid), public.friend_news()
to authenticated;
