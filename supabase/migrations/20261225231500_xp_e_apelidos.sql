-- XP, nível e apelido único (progressão, E2). Tudo é conta feita em cima dos recibos: cada recibo ganha uma linha no extrato, mesmo quando vale
-- zero, e recibo sem linha está pendente. Nenhuma tabela aparece na API; cada pessoa lê só o que é dela, por função.

-- Os números do jogo, com a data em que passam a valer. Mudar um valor é inserir outra linha; nenhum mora no código.
create table private.game_values (
  key text not null,
  since timestamptz not null default now(),
  value jsonb not null,
  primary key (key, since)
);

create table private.profiles (
  account uuid primary key references auth.users (id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  top_level integer not null default 1 check (top_level >= 1),
  -- Até onde a pessoa já viu o que perdeu por sair.
  losses_seen_at timestamptz not null default '-infinity'
);

create table private.xp_log (
  account uuid not null references auth.users (id) on delete cascade,
  -- A sala do recibo; no treino, `treino:` e o número da partida.
  source text not null,
  game_no integer not null,
  ended_at timestamptz not null,
  -- O dia em Brasília, da hora em que a partida acabou.
  day date not null,
  reason text not null check (reason in ('WIN', 'LOSS', 'LEFT', 'LEFT_FREE', 'OPPONENT_LEFT', 'NO_RESULT', 'TRAINING')),
  -- De qual limite do dia ela gasta.
  pool text not null check (pool in ('PEOPLE', 'GUEST', 'TRAINING')),
  -- Quanto valeria sem os limites, e quanto entrou de fato.
  full_xp integer not null,
  xp integer not null,
  level_before integer not null check (level_before >= 1),
  level_after integer not null check (level_after >= 1),
  -- A hora de escrever, e não a do começo da transação: quem esperou a trava fica depois. Em milissegundos, para o navegador devolvê-la igual.
  applied_at timestamptz not null default date_trunc('milliseconds', clock_timestamp()),
  primary key (account, source, game_no)
);
create index xp_log_day_idx on private.xp_log (account, day);

alter table private.game_values enable row level security;
alter table private.profiles enable row level security;
alter table private.xp_log enable row level security;
revoke all on private.game_values, private.profiles, private.xp_log from public, anon, authenticated, service_role;

-- O XP e a punição nascem desligados.
insert into private.game_values (key, since, value) values
  ('xp_on', '-infinity', '0'),
  ('leave_on', '-infinity', '0'),
  ('xp_win', '-infinity', '100'),
  ('xp_special', '-infinity', '150'),
  ('xp_final', '-infinity', '300'),
  ('xp_loss', '-infinity', '20'),
  ('xp_training', '-infinity', '{"facil": 10, "medio": 20, "dificil": 40}'),
  ('leave_xp', '-infinity', '[50, 100, 150]'),
  ('pair_wins', '-infinity', '3'),
  ('guest_cap', '-infinity', '100'),
  ('training_cap', '-infinity', '100'),
  ('curve', '-infinity', '[0, 100, 300, 600, 1000, 1400, 1800, 2200, 2600, 3000, 3600, 4200, 4800, 5400, 6000, 6600, 7200, 7800, 8400, 9000, 9900,
    10800, 11700, 12600, 13500, 14400, 15300, 16200, 17100, 18000, 19300, 20600, 21900, 23200, 24500, 25800, 27100, 28400, 29700, 31000, 32900,
    34800, 36700, 38600, 40500, 42400, 44300, 46200, 48100, 50000]'),
  ('level_step', '-infinity', '2000'),
  ('nickname_days', '-infinity', '30');

create function private.value_of(key text, at timestamptz default now()) returns jsonb
language sql stable security definer set search_path = '' as $$
  select v.value from private.game_values as v where v.key = value_of.key and v.since <= value_of.at order by v.since desc limit 1
$$;

-- Um número do jogo. Se falta, é erro: o recibo espera o conserto, em vez de valer zero para sempre.
create function private.number_of(key text, at timestamptz default now()) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  number integer := (private.value_of(number_of.key, number_of.at))::integer;
begin
  if number is null then
    raise exception 'falta o valor %', number_of.key using errcode = 'no_data_found';
  end if;
  return number;
end $$;

create function private.game_day(at timestamptz) returns date
language sql stable security definer set search_path = '' as $$ select (at at time zone 'America/Sao_Paulo')::date $$;

-- `curve` é o XP em que cada nível começa; depois do último, `level_step` por nível, sem fim.
create function private.level_of(xp integer) returns integer
language sql stable security definer set search_path = '' as $$
  select (count(*) filter (where c.start <= level_of.xp))::integer
    + greatest(0, (level_of.xp - max(c.start)) / private.number_of('level_step'))
  from (select e.value::integer as start from jsonb_array_elements_text(private.value_of('curve')) as e) as c
$$;

create function private.level_start(level integer) returns integer
language sql stable security definer set search_path = '' as $$
  select (c.curve ->> (least(level_start.level, c.levels) - 1))::integer
    + greatest(0, level_start.level - c.levels) * private.number_of('level_step')
  from (select v.curve, jsonb_array_length(v.curve) as levels from (select private.value_of('curve') as curve) as v) as c
$$;

-- O perfil nasce no primeiro uso, e não num gatilho em `auth.users`, que reprovaria a cópia de segurança. Travado, é a única trava da conta: duas
-- entregas correm uma depois da outra. Conta que não existe mais volta nula.
create function private.lock_profile(player uuid) returns private.profiles
language plpgsql security definer set search_path = '' as $$
declare
  profile private.profiles;
begin
  insert into private.profiles (account) select u.id from auth.users as u where u.id = player on conflict (account) do nothing;
  select * into profile from private.profiles as p where p.account = player for update;
  return profile;
end $$;

-- Escreve a linha do extrato e atualiza o perfil, já travado por quem chama. Devolve o que entrou: a perda para no zero.
create function private.write_xp(
  player uuid, source text, game_no integer, ended_at timestamptz, reason text, pool text, full_xp integer, gain integer
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  old_xp integer := (select p.xp from private.profiles as p where p.account = player);
  new_xp integer := greatest(0, old_xp + gain);
  new_level integer := private.level_of(new_xp);
begin
  insert into private.xp_log (account, source, game_no, ended_at, day, reason, pool, full_xp, xp, level_before, level_after)
  values (player, source, game_no, ended_at, private.game_day(ended_at), reason, pool, full_xp, new_xp - old_xp, private.level_of(old_xp), new_level);
  update private.profiles as p set xp = new_xp, top_level = greatest(p.top_level, new_level) where p.account = player;
  return new_xp - old_xp;
end $$;

-- Quanto custa a próxima saída da conta naquele dia.
create function private.leave_cost(player uuid, at timestamptz) returns integer
language sql stable security definer set search_path = '' as $$
  select (c.costs ->> least(n.leaves, jsonb_array_length(c.costs) - 1))::integer
  from (select private.value_of('leave_xp', leave_cost.at) as costs) as c,
    (
      select count(*)::integer as leaves from private.xp_log as l
      where l.account = player and l.day = private.game_day(leave_cost.at) and l.reason = 'LEFT'
    ) as n
$$;

-- O que ainda cabe no limite do dia. O que a pessoa perde não devolve limite.
create function private.room_left(player uuid, pool text, cap text, at timestamptz) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, private.number_of(cap, room_left.at) - coalesce(sum(l.xp), 0)::integer) from private.xp_log as l
  where l.account = player and l.day = private.game_day(room_left.at) and l.pool = room_left.pool and l.xp > 0
$$;

-- A régua do §3, para um recibo. Valem os números da hora em que a partida acabou, e nunca os da hora em que o recibo chegou.
create function private.apply_receipt(receipt private.receipts) returns void
language plpgsql security definer set search_path = '' as $$
declare
  played_at timestamptz := receipt.ended_at;
  pool text := case when receipt.against_guest then 'GUEST' else 'PEOPLE' end;
  reason text;
  full_xp integer := 0;
  gain integer;
begin
  if receipt.result = 'NONE' then
    reason := 'NO_RESULT';
  elsif receipt.left_by = 'SELF' then
    if private.value_of('leave_on', played_at) = '1' then
      reason := 'LEFT';
      full_xp := -private.leave_cost(receipt.account, played_at);
    else
      reason := 'LEFT_FREE';
    end if;
  elsif receipt.left_by = 'OPPONENT' then
    reason := 'OPPONENT_LEFT';
  else
    reason := receipt.result;
    full_xp := private.number_of(
      case
        when receipt.result = 'LOSS' then 'xp_loss'
        when receipt.final_blow = 'EXODIA' then 'xp_final'
        when receipt.final_blow in ('ABSOLUTE_ATTACK', 'REFLECT') then 'xp_special'
        else 'xp_win'
      end,
      played_at
    );
  end if;

  gain := full_xp;
  if reason in ('WIN', 'LOSS') then
    if receipt.against_guest then
      gain := least(full_xp, private.room_left(receipt.account, 'GUEST', 'guest_cap', played_at));
    elsif (
      -- Só os recibos da própria conta, já pagos ou zerados: o do adversário pode nem ter chegado.
      select greatest(count(*) filter (where r.result = 'WIN'), count(*) filter (where r.result = 'LOSS')) >= private.number_of('pair_wins', played_at)
      from private.receipts as r
      join private.xp_log as l on l.account = r.account and l.source = r.room and l.game_no = r.game_no
      where r.account = receipt.account and r.opponent = receipt.opponent and r.cause = 'NORMAL' and l.day = private.game_day(played_at)
    ) then
      gain := 0;
    end if;
  end if;
  perform private.write_xp(receipt.account, receipt.room, receipt.game_no, played_at, reason, pool, full_xp, gain);
end $$;

-- Paga os recibos da conta que ainda não têm linha no extrato: o que acabou de chegar, os de antes de ligar o XP e os que falharam. Cada um num
-- bloco próprio: o que falha espera a próxima vez, sem segurar os outros. No aviso, só o código do erro, nunca a conta.
create function private.apply_pending(player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  profile private.profiles;
  receipt private.receipts;
begin
  if private.value_of('xp_on') is distinct from '1' then
    return;
  end if;
  profile := private.lock_profile(player);
  if profile.account is null then
    return;
  end if;
  for receipt in
    select r.* from private.receipts as r
    where r.account = player
      and not exists (select from private.xp_log as l where l.account = r.account and l.source = r.room and l.game_no = r.game_no)
    order by r.ended_at, r.room, r.game_no
  loop
    begin
      perform private.apply_receipt(receipt);
    exception when others then
      raise warning 'recibo sem XP: %', sqlstate;
    end;
  end loop;
end $$;

-- A de antes, mais a conta do XP no fim. Se a conta falhar, o recibo fica, e é pago depois.
create or replace function private.save_receipt(receipt jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := (receipt ->> 'account')::uuid;
  rival uuid := (receipt ->> 'opponent')::uuid;
begin
  if not exists (select from auth.users where id = player) then
    return;
  end if;
  insert into private.receipts (
    account, room, game_no, opponent, against_guest, origin, hp, result, cause, final_blow, hp_left, left_by, rounds, started_at, ended_at,
    rules_version, look, feats
  ) values (
    player,
    receipt ->> 'room',
    (receipt ->> 'gameNo')::integer,
    (select id from auth.users where id = rival),
    rival is null,
    receipt ->> 'origin',
    (receipt ->> 'hp')::integer,
    receipt ->> 'result',
    receipt ->> 'cause',
    receipt ->> 'finalBlow',
    (receipt ->> 'hpLeft')::integer,
    receipt ->> 'leftBy',
    (receipt ->> 'rounds')::integer,
    to_timestamp((receipt ->> 'startedAt')::numeric / 1000),
    to_timestamp((receipt ->> 'endedAt')::numeric / 1000),
    (receipt ->> 'rulesVersion')::integer,
    nullif(receipt -> 'look', 'null'::jsonb),
    receipt -> 'feats'
  )
  on conflict (account, room, game_no) do nothing;
  begin
    perform private.apply_pending(player);
  exception when others then
    raise warning 'XP pendente: %', sqlstate;
  end;
end $$;

revoke all on function
  private.value_of(text, timestamptz), private.number_of(text, timestamptz), private.game_day(timestamptz), private.level_of(integer), private.level_start(integer),
  private.lock_profile(uuid), private.write_xp(uuid, text, integer, timestamptz, text, text, integer, integer),
  private.leave_cost(uuid, timestamptz), private.room_left(uuid, text, text, timestamptz), private.apply_receipt(private.receipts),
  private.apply_pending(uuid), private.save_receipt(jsonb)
from public, anon, authenticated;

-- O apelido único. A chave é o que faz dois apelidos serem o mesmo: sem caixa, acento, espaço nem letra invisível. Pontuação e emoji diferenciam.
create function private.nickname_key(nickname text) returns text
language sql immutable security definer set search_path = '' as $$
  select regexp_replace(
    normalize(lower(normalize(nickname, NFKD)), NFKD),
    '[\u0300-\u036f\s\u00ad\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u2800\ufe00-\ufe0f\ufeff]', '', 'g'
  )
$$;

-- As mesmas regras de `normalizeNickname`, do protocolo, mais a chave, que não pode ser vazia.
create function private.nickname_ok(nickname text) returns boolean
language sql immutable security definer set search_path = '' as $$
  select coalesce(
    char_length(nickname) between 1 and 20 and nickname !~ '[\u0001-\u001f\u007f-\u009f]' and private.nickname_key(nickname) <> '', false
  )
$$;

-- Um dono por chave, e um apelido em uso por conta. O que a pessoa solta fica com ela por `nickname_days`, para ninguém se passar por ela.
create table private.nicknames (
  key text primary key,
  account uuid not null references auth.users (id) on delete cascade,
  nickname text not null,
  -- Nulo: em uso.
  released_at timestamptz
);
create unique index nicknames_in_use_idx on private.nicknames (account) where released_at is null;
create index nicknames_account_idx on private.nicknames (account);

alter table private.nicknames enable row level security;
revoke all on private.nicknames from public, anon, authenticated, service_role;

create function private.nickname_of(player uuid) returns text
language sql stable security definer set search_path = '' as $$
  select n.nickname from private.nicknames as n where n.account = player and n.released_at is null
$$;

-- Quando a conta pode trocar de apelido; nulo: já. A primeira escolha não solta nenhum, e por isso não conta.
create function private.nickname_free_at(player uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select max(f.free_at)
  from (
    select n.released_at + make_interval(days => private.number_of('nickname_days')) as free_at from private.nicknames as n where n.account = player
  ) as f
  where f.free_at > now()
$$;

-- Quem decide a disputa é a chave primária, e não uma consulta antes. O filtro de palavras é do servidor do jogo, o único que chama esta função.
create function private.claim_nickname(account uuid, nickname text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := claim_nickname.account;
  wanted text := claim_nickname.nickname;
  wanted_key text := private.nickname_key(wanted);
  hold interval := make_interval(days => private.number_of('nickname_days'));
  profile private.profiles;
  free_at timestamptz;
begin
  if not private.nickname_ok(wanted) then
    return jsonb_build_object('ok', false, 'error', 'EMPTY');
  end if;
  profile := private.lock_profile(player);
  if profile.account is null then
    return jsonb_build_object('ok', false, 'error', 'NO_ACCOUNT');
  end if;

  update private.nicknames as n set nickname = wanted where n.account = player and n.key = wanted_key and n.released_at is null;
  if found then
    return jsonb_build_object('ok', true, 'nickname', wanted);
  end if;
  free_at := private.nickname_free_at(player);
  if free_at is not null then
    return jsonb_build_object('ok', false, 'error', 'TOO_SOON', 'until', free_at);
  end if;

  -- Num bloco próprio: se o novo é de outro, o antigo volta.
  begin
    update private.nicknames as n set released_at = now() where n.account = player and n.released_at is null;
    insert into private.nicknames as n (key, account, nickname) values (wanted_key, player, wanted)
    on conflict (key) do update set account = excluded.account, nickname = excluded.nickname, released_at = null
      where n.released_at <= now() - hold;
    if not found then
      raise unique_violation;
    end if;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'TAKEN');
  end;
  return jsonb_build_object('ok', true, 'nickname', wanted);
end $$;

-- Dá a cada conta sem apelido o que ela já usava, a mais antiga primeiro, e pula os inválidos e os tomados. Quem a chama é a entrega das telas, no
-- dia dela. O apelido de antes é escrito pela própria pessoa: passe a lista pelo filtro de palavras antes.
create function private.seed_nicknames() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  seeded integer;
begin
  insert into private.nicknames (key, account, nickname)
  select private.nickname_key(old.nickname), old.account, old.nickname
  from (select u.id as account, u.created_at, u.raw_user_meta_data ->> 'apelido' as nickname from auth.users as u) as old
  where private.nickname_ok(old.nickname) and private.nickname_of(old.account) is null
  order by old.created_at, old.account
  on conflict (key) do nothing;
  get diagnostics seeded = row_count;
  return seeded;
end $$;

-- Uma linha do extrato, como a web a vê: a sala só pelo código, e nada de quem era o adversário.
create function private.game_json(line private.xp_log) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', case when line.pool <> 'TRAINING' then split_part(line.source, '-', 1) end,
    'gameNo', line.game_no,
    'endedAt', line.ended_at,
    'appliedAt', line.applied_at,
    'reason', line.reason,
    'pool', line.pool,
    'fullXp', line.full_xp,
    'xp', line.xp,
    'levelBefore', line.level_before,
    'levelAfter', line.level_after
  )
$$;

-- Quem está com a sessão aberta. Sem sessão, recusa.
create function private.me() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := (select auth.uid());
begin
  if player is null then
    raise exception 'sem sessão' using errcode = '42501';
  end if;
  return player;
end $$;

-- O progresso de quem pede, já com os recibos que esperavam.
create function private.my_progress() returns jsonb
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

-- A pessoa viu o que perdeu, até aquela linha. Nunca além de agora, nem para trás; e hora vazia não cala nada (`least` a ignoraria).
create function private.dismiss_losses(until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if until is null then
    return;
  end if;
  perform private.lock_profile(player);
  update private.profiles as p set losses_seen_at = greatest(p.losses_seen_at, least(until, now())) where p.account = player;
end $$;

-- A vitória no treino, que o navegador declara: é o único número que o servidor não confere, e por isso o limite do dia. A hora é a do banco.
create function private.record_training(id text, level text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
  full_xp integer := (private.value_of('xp_training') ->> level)::integer;
  gain integer;
begin
  if full_xp is null or id is null or id !~ '^[0-9a-z]+(-[0-9a-z]+)*$' or length(id) > 40 then
    raise exception 'treino inválido' using errcode = '22023';
  end if;
  if private.value_of('xp_on') is distinct from '1' then
    return jsonb_build_object('xp', 0);
  end if;
  profile := private.lock_profile(player);
  select l.xp into gain from private.xp_log as l where l.account = player and l.source = 'treino:' || id and l.game_no = 1;
  if gain is null then
    gain := least(full_xp, private.room_left(player, 'TRAINING', 'training_cap', now()));
    if gain > 0 and profile.account is not null then
      gain := private.write_xp(player, 'treino:' || id, 1, now(), 'TRAINING', 'TRAINING', full_xp, gain);
    else
      gain := 0;
    end if;
  end if;
  return jsonb_build_object('xp', gain);
end $$;

-- O que o servidor do jogo mostra na cadeira. Com o XP desligado não há nível a mostrar.
create function private.seat_card(account uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'level', case
      when private.value_of('xp_on') = '1'
      then private.level_of(coalesce((select p.xp from private.profiles as p where p.account = seat_card.account), 0))
    end,
    'nickname', private.nickname_of(seat_card.account)
  )
$$;

-- Quanto uma partida vale, para dizer ao convidado.
create function private.xp_table() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when private.value_of('xp_on') = '1' then jsonb_build_object(
    'win', private.number_of('xp_win'), 'special', private.number_of('xp_special'), 'final', private.number_of('xp_final'),
    'loss', private.number_of('xp_loss')
  ) end
$$;

create function public.my_progress() returns jsonb
language sql security invoker set search_path = '' as $$ select private.my_progress() $$;
create function public.dismiss_losses(until timestamptz) returns void
language sql security invoker set search_path = '' as $$ select private.dismiss_losses(until) $$;
create function public.record_training(id text, level text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.record_training(id, level) $$;
create function public.seat_card(account uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.seat_card(account) $$;
create function public.xp_table() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.xp_table() $$;
create function public.claim_nickname(account uuid, nickname text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.claim_nickname(account, nickname) $$;

revoke all on function
  private.nickname_key(text), private.nickname_ok(text), private.nickname_of(uuid), private.nickname_free_at(uuid),
  private.claim_nickname(uuid, text), private.seed_nicknames(), private.game_json(private.xp_log), private.me(),
  private.my_progress(), private.dismiss_losses(timestamptz), private.record_training(text, text), private.seat_card(uuid), private.xp_table(),
  public.my_progress(), public.dismiss_losses(timestamptz), public.record_training(text, text), public.seat_card(uuid), public.xp_table(),
  public.claim_nickname(uuid, text)
from public, anon, authenticated, service_role;
grant execute on function
  private.my_progress(), private.dismiss_losses(timestamptz), private.record_training(text, text),
  public.my_progress(), public.dismiss_losses(timestamptz), public.record_training(text, text)
to authenticated;
grant execute on function
  private.seat_card(uuid), private.xp_table(), private.claim_nickname(uuid, text),
  public.seat_card(uuid), public.xp_table(), public.claim_nickname(uuid, text)
to service_role;
