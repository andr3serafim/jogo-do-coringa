-- Guizos e Carta do dia (progressão, E3). Uma tabela só é o extrato e a mochila: cada linha é um movimento, com guizos, itens ou os dois. O saldo é
-- sempre a soma dela, e nunca mora em outro lugar. Uma função só escreve ali, e a chave da linha é o que impede pagar duas vezes.

create table private.wallet_log (
  account uuid not null references auth.users (id) on delete cascade,
  -- De onde veio: `partida:<sala>:<número>`, `nivel:<n>`, `nivel:<n>:<item>`, `carta:<n>` ou `autor:<motivo>`.
  source text not null check (length(source) between 1 and 100),
  reason text not null check (reason in ('GAME', 'LEVEL', 'CARD', 'GIFT')),
  -- O que sai entra negativo.
  coins integer not null default 0,
  -- `{"ovo": 1}`.
  items jsonb not null default '{}' check (jsonb_typeof(items) = 'object'),
  origin text not null default 'EARNED' check (origin in ('EARNED', 'BOUGHT')),
  -- O dia em Brasília e a hora de escrever, em milissegundos, como em `xp_log`.
  day date not null,
  at timestamptz not null,
  primary key (account, source),
  check (coins <> 0 or items <> '{}')
);
create index wallet_log_at_idx on private.wallet_log (account, at);
-- Uma Carta por dia, mesmo que a função erre.
create unique index wallet_log_card_day_idx on private.wallet_log (account, day) where reason = 'CARD';

alter table private.wallet_log enable row level security;
revoke all on private.wallet_log from public, anon, authenticated, service_role;

-- Tudo nasce desligado, e vale para qualquer hora: o recibo de antes desta migração também acha os valores.
insert into private.game_values (key, since, value) values
  ('coins_on', '-infinity', '0'),
  ('daily_on', '-infinity', '0'),
  ('coins_win', '-infinity', '10'),
  ('coins_loss', '-infinity', '2'),
  -- A cada quantos pontos de vida que sobram vem mais um guizo; 0: nenhum.
  ('coins_hp', '-infinity', '100'),
  -- O prêmio de cada nível: `level_coins` para todo o que não está em `level_prizes`, também acima do 50.
  ('level_coins', '-infinity', '20'),
  ('level_prizes', '-infinity', '{"3": 30, "5": 50, "6": 60, "10": 100, "12": 120, "15": 150, "20": 200, "30": 300, "40": 400, "50": 500}'),
  ('level_items', '-infinity', '{"5": {"ovo": 1}}'),
  -- A fila das Cartas do dia, em que cada uma é `{ "coins", "items" }`, e o prêmio a mais a cada `every` cartas: o primeiro, e os seguintes em rodízio.
  ('daily_cards', '-infinity', '[{"coins": 5}, {"coins": 3}, {"coins": 5}, {"coins": 3}, {"coins": 10}, {"coins": 3}, {"coins": 30}]'),
  ('daily_bonus', '-infinity', '{"every": 28, "first": {"items": {"moldura-almanaque": 1}}, "then": [{"coins": 60}, {"coins": 40}]}');

-- Escreve o movimento uma vez só; falso se aquela fonte já foi paga. Sem guizos e sem item não escreve nada, e também é falso: um prêmio posto em
-- zero não é erro. Quem chama já travou o perfil. À mão, para o autor: motivo `GIFT` e fonte `autor:<motivo>`.
create function private.deliver(player uuid, source text, reason text, coins integer, items jsonb default '{}') returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moment timestamptz := date_trunc('milliseconds', clock_timestamp());
begin
  if deliver.coins = 0 and deliver.items = '{}' then
    return false;
  end if;
  insert into private.wallet_log (account, source, reason, coins, items, day, at)
  values (player, deliver.source, deliver.reason, deliver.coins, deliver.items, private.game_day(moment), moment)
  -- Só a chave da fonte: duas Cartas no mesmo dia seguem sendo erro.
  on conflict on constraint wallet_log_pkey do nothing;
  return found;
end $$;

create function private.coins_of(player uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(w.coins), 0)::integer from private.wallet_log as w where w.account = player
$$;

-- A de antes, mais os guizos da partida completa que valeu XP. Vão inteiros, mesmo quando o limite do dia cortou o XP. Se um valor falta, o recibo
-- todo espera o conserto, XP e guizos juntos.
create or replace function private.apply_receipt(receipt private.receipts) returns void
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
  gain := private.write_xp(receipt.account, receipt.room, receipt.game_no, played_at, reason, pool, full_xp, gain);

  if reason in ('WIN', 'LOSS') and gain > 0 and private.value_of('coins_on', played_at) = '1' then
    perform private.deliver(
      receipt.account,
      'partida:' || receipt.room || ':' || receipt.game_no,
      'GAME',
      case
        when reason = 'LOSS' then private.number_of('coins_loss', played_at)
        else private.number_of('coins_win', played_at) + coalesce(receipt.hp_left / nullif(private.number_of('coins_hp', played_at), 0), 0)
      end
    );
  end if;
end $$;

-- Uma tabela dos números do jogo. Faltando ou de outro tipo é erro: senão o nível pagaria o valor comum, e a fonte já estaria gasta.
create function private.table_of(key text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  found_table jsonb := private.value_of(table_of.key);
begin
  if jsonb_typeof(found_table) is distinct from 'object' then
    raise exception 'valor % inválido', table_of.key using errcode = 'data_exception';
  end if;
  return found_table;
end $$;

-- O que se ganha ao chegar a um nível: `{ "coins", "items" }`.
create function private.level_prize(level integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'coins', coalesce((private.table_of('level_prizes') ->> level_prize.level::text)::integer, private.number_of('level_coins')),
    'items', coalesce(private.table_of('level_items') -> level_prize.level::text, '{}')
  )
$$;

-- Entrega os prêmios de todos os níveis já alcançados; o que já foi pago é ignorado, e por isso cair e subir não paga outra vez. Os guizos e cada
-- item têm fontes separadas: um item novo num nível antigo chega a quem já passou dele. Quem chama já travou o perfil. Se falhar, nada entra,
-- quem chamou segue, e a próxima pergunta tenta de novo.
create function private.apply_prizes(player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  top integer := (select p.top_level from private.profiles as p where p.account = player);
  prize jsonb;
  item record;
begin
  if private.value_of('coins_on') is distinct from '1' then
    return;
  end if;
  for level in 2..coalesce(top, 1) loop
    prize := private.level_prize(level);
    perform private.deliver(player, 'nivel:' || level, 'LEVEL', (prize ->> 'coins')::integer);
    for item in select e.key as name, e.value::integer as amount from jsonb_each_text(prize -> 'items') as e loop
      perform private.deliver(player, 'nivel:' || level || ':' || item.name, 'LEVEL', 0, jsonb_build_object(item.name, item.amount));
    end loop;
  end loop;
exception when others then
  raise warning 'prêmios de nível pendentes: %', sqlstate;
end $$;

-- A de antes, mais os prêmios de nível, depois de todos os recibos.
create or replace function private.apply_pending(player uuid) returns void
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
  perform private.apply_prizes(player);
end $$;

-- A de antes, mais os prêmios de nível: o treino não paga guizos, mas o nível a que ele leva paga.
create or replace function private.record_training(id text, level text) returns jsonb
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
  if profile.account is not null then
    perform private.apply_prizes(player);
  end if;
  return jsonb_build_object('xp', gain);
end $$;

-- Vários prêmios somados num só, com os itens de mesmo nome juntos. Sem nenhum, nulo.
create function private.sum_prizes(prizes jsonb[]) returns jsonb
language sql immutable strict security definer set search_path = '' as $$
  select jsonb_build_object(
    'coins', (select coalesce(sum((p.prize ->> 'coins')::integer), 0) from unnest(prizes) as p (prize)),
    'items', (
      select coalesce(jsonb_object_agg(i.name, i.amount), '{}')
      from (
        select e.key as name, sum(e.value::integer) as amount from unnest(prizes) as p (prize), jsonb_each_text(p.prize -> 'items') as e
        group by e.key having sum(e.value::integer) > 0
      ) as i
    )
  )
$$;

-- De quantas em quantas cartas vem o prêmio a mais. Faltando é erro: senão a carta dele pagaria só o de sempre, e a fonte já estaria gasta.
create function private.bonus_every() returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  every integer := (private.table_of('daily_bonus') ->> 'every')::integer;
begin
  if every is null or every < 1 then
    raise exception 'valor daily_bonus inválido' using errcode = 'data_exception';
  end if;
  return every;
end $$;

-- O prêmio a mais da `turn`ª vez. Vazio também é erro, pelo mesmo motivo.
create function private.bonus_prize(turn integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  bonus jsonb := private.table_of('daily_bonus');
  prize jsonb := private.sum_prizes(array[
    case when turn = 1 then bonus -> 'first' else bonus -> 'then' -> ((turn - 2) % jsonb_array_length(bonus -> 'then')) end
  ]);
begin
  if prize = '{"coins": 0, "items": {}}' then
    raise exception 'valor daily_bonus inválido' using errcode = 'data_exception';
  end if;
  return prize;
end $$;

-- O que a carta `number` dá, contada desde a primeira de todas, já com o prêmio a mais.
create function private.card_prize(number integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  cards jsonb := private.value_of('daily_cards');
  every integer := private.bonus_every();
begin
  if jsonb_typeof(cards) is distinct from 'array' or cards = '[]' then
    raise exception 'valor daily_cards inválido' using errcode = 'data_exception';
  end if;
  return private.sum_prizes(
    array[cards -> ((number - 1) % jsonb_array_length(cards))]
      || case when number % every = 0 then array[private.bonus_prize(number / every)] else '{}' end
  );
end $$;

-- Há Carta para virar agora, e quantas a pessoa já virou. Nulo com a Carta ou os guizos desligados. A hora é a de agora, e não a do começo da
-- transação: o pedido que esperou a trava pode ter cruzado a meia-noite.
create function private.card_state(player uuid) returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('open', coalesce(max(w.day) < private.game_day(clock_timestamp()), true), 'turned', count(*))
  from private.wallet_log as w
  where w.account = player and w.reason = 'CARD'
  having private.value_of('coins_on') = '1' and private.value_of('daily_on') = '1'
$$;

-- O saldo, como a pessoa o vê: nulo com os guizos desligados.
create function private.shown_coins(player uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case when private.value_of('coins_on') = '1' then private.coins_of(player) end
$$;

-- O que uma linha do XP deu por subir de nível; nulo se nada. O prêmio é da primeira partida que chegou àquele nível: quem cai e sobe de novo não o
-- lê outra vez, mesmo que as duas tenham sido pagas juntas.
create function private.prize_of_line(line private.xp_log) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.sum_prizes(array_agg(jsonb_build_object('coins', w.coins, 'items', w.items)))
  from (
    select coalesce(max(l.level_after), 1) as top from private.xp_log as l
    where l.account = line.account and (l.applied_at, l.ended_at, l.source, l.game_no) < (line.applied_at, line.ended_at, line.source, line.game_no)
  ) as before
  cross join generate_series(greatest(before.top, line.level_before) + 1, line.level_after) as n (level)
  join private.wallet_log as w
    on w.account = line.account and w.reason = 'LEVEL' and (w.source = 'nivel:' || n.level or starts_with(w.source, 'nivel:' || n.level || ':'))
$$;

-- A de antes, mais os guizos da partida e o que ela deu ao subir de nível.
create or replace function private.game_json(line private.xp_log) returns jsonb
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
    'levelAfter', line.level_after,
    'coins', coalesce(
      (select w.coins from private.wallet_log as w where w.account = line.account and w.source = 'partida:' || line.source || ':' || line.game_no), 0
    ),
    'prize', private.prize_of_line(line)
  )
$$;

-- A de antes, mais o saldo e a Carta do dia. A web que não os conhece os ignora.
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

-- Os guizos, a mochila, de onde vieram, e a Carta. Quem pede é só a Jornada, quase junto com o progresso: também paga o que esperava, para os dois
-- saldos serem o mesmo.
create function private.my_wallet() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  card jsonb;
  turned integer;
  shown integer;
  size integer;
  every integer;
  next_level integer;
begin
  perform private.apply_pending(player);
  card := private.card_state(player);
  if card is not null then
    turned := (card ->> 'turned')::integer;
    -- A volta que se vê é a da próxima carta. Depois de virar, a da que acabou de sair: a fila só recomeça no dia seguinte.
    shown := case when (card ->> 'open')::boolean then turned + 1 else turned end;
    size := jsonb_array_length(private.value_of('daily_cards'));
    every := private.bonus_every();
    card := card || jsonb_build_object(
      'next', (private.game_day(clock_timestamp()) + 1)::timestamp at time zone 'America/Sao_Paulo',
      'row', (select jsonb_agg(private.card_prize((shown - 1) / size * size + n) order by n) from generate_series(1, size) as n),
      'bonus', jsonb_build_object(
        'every', every,
        'in', ((shown - 1) / every + 1) * every - turned,
        'prize', private.bonus_prize((shown - 1) / every + 1)
      )
    );
  end if;
  -- O próximo que ainda não foi pago: quem caiu de nível já recebeu o do nível a que volta.
  next_level := coalesce((select p.top_level from private.profiles as p where p.account = player), 1) + 1;
  return jsonb_build_object(
    'coins', private.shown_coins(player),
    'items', coalesce(
      (
        select private.sum_prizes(array_agg(jsonb_build_object('items', w.items))) -> 'items' from private.wallet_log as w
        where w.account = player and w.items <> '{}'
      ),
      '{}'
    ),
    'log', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('reason', m.reason, 'level', m.level, 'card', m.card, 'won', m.won, 'coins', m.coins, 'items', m.items, 'at', m.at)
          order by m.place
        ),
        '[]'
      )
      from (
        select w.reason, w.coins, w.items, w.at, k.level, k.card,
          -- A sala fica aqui dentro.
          case when w.reason = 'GAME' then (
            select l.reason = 'WIN' from private.xp_log as l
            where l.account = w.account and l.source = split_part(w.source, ':', 2) and l.game_no = split_part(w.source, ':', 3)::integer
          ) end as won,
          -- Na mesma hora, o nível fica acima da partida que o deu, e o mais alto primeiro.
          row_number() over (order by w.at desc, w.reason = 'GAME', k.level desc, w.source) as place
        from private.wallet_log as w
        cross join lateral (
          select
            case when w.reason = 'LEVEL' then split_part(w.source, ':', 2)::integer end as level,
            case when w.reason = 'CARD' then split_part(w.source, ':', 2)::integer end as card
        ) as k
        where w.account = player
        order by place
        limit 20
      ) as m
    ),
    'card', card,
    'worth', jsonb_build_object(
      'win', private.number_of('coins_win'), 'hp', private.number_of('coins_hp'), 'loss', private.number_of('coins_loss')
    ),
    'nextLevel', jsonb_build_object('level', next_level) || private.level_prize(next_level)
  );
end $$;

-- Vira a Carta do dia. `card` é o número que a tela mostrava: a resposta que se perdeu volta igual, sem gastar outro dia, e a que não é a da vez
-- devolve a carteira de agora, para a tela se acertar. Nada se lê antes da trava.
create function private.turn_card(card integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
  wanted text := 'carta:' || turn_card.card;
  state jsonb;
  prize jsonb;
begin
  profile := private.lock_profile(player);
  if profile.account is not null then
    state := private.card_state(player);
    if (state ->> 'open')::boolean and turn_card.card = (state ->> 'turned')::integer + 1 then
      prize := private.card_prize(turn_card.card);
      if not private.deliver(player, wanted, 'CARD', (prize ->> 'coins')::integer, prize -> 'items') then
        raise exception 'carta sem prêmio' using errcode = 'data_exception';
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'card', (
      select jsonb_build_object('number', turn_card.card, 'coins', w.coins, 'items', w.items) from private.wallet_log as w
      where w.account = player and w.source = wanted
    ),
    'wallet', private.my_wallet()
  );
end $$;

create function public.my_wallet() returns jsonb
language sql security invoker set search_path = '' as $$ select private.my_wallet() $$;
create function public.turn_card(card integer) returns jsonb
language sql security invoker set search_path = '' as $$ select private.turn_card(card) $$;

revoke all on function
  private.deliver(uuid, text, text, integer, jsonb), private.coins_of(uuid), private.table_of(text), private.level_prize(integer), private.apply_prizes(uuid),
  private.sum_prizes(jsonb[]), private.bonus_every(), private.bonus_prize(integer), private.card_prize(integer), private.card_state(uuid),
  private.shown_coins(uuid),
  private.prize_of_line(private.xp_log), private.my_wallet(), private.turn_card(integer), public.my_wallet(), public.turn_card(integer)
from public, anon, authenticated, service_role;
grant execute on function private.my_wallet(), private.turn_card(integer), public.my_wallet(), public.turn_card(integer) to authenticated;
