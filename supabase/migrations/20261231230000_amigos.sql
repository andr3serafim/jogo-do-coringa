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
  return jsonb_build_object(
    'code', profile.friend_code,
    'asked', profile.doors_at is not null,
    'doors', jsonb_build_object('nickname', coalesce(profile.by_nickname, false), 'queue', coalesce(profile.from_queue, false)),
    'limit', private.number_of('friend_limit'),
    'friends', '[]'::jsonb,
    'received', '[]'::jsonb,
    'sent', '[]'::jsonb,
    'barred', '[]'::jsonb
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

create function public.my_friends() returns jsonb
language sql security invoker set search_path = '' as $$ select private.my_friends() $$;
create function public.set_doors(nickname boolean, queue boolean) returns jsonb
language sql security invoker set search_path = '' as $$ select private.set_doors(nickname, queue) $$;
create function public.new_friend_code() returns jsonb
language sql security invoker set search_path = '' as $$ select private.new_friend_code() $$;

revoke all on function
  private.friends_open(), private.lock_pair(uuid, uuid), private.new_code(), private.my_friends(), private.friends_answer(text),
  private.set_doors(boolean, boolean), private.new_friend_code(),
  public.my_friends(), public.set_doors(boolean, boolean), public.new_friend_code()
from public, anon, authenticated, service_role;
grant execute on function
  private.my_friends(), private.set_doors(boolean, boolean), private.new_friend_code(),
  public.my_friends(), public.set_doors(boolean, boolean), public.new_friend_code()
to authenticated;
