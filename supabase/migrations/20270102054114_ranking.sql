-- O ranking (progressão, E7). Três listas em cima do extrato de XP: vitórias da semana, vitórias no geral e nível. Quem quiser aparece, e a chave nasce
-- desligada. Nada roda de madrugada: a semana é fechada pelo primeiro que abrir o jogo depois dela. Nasce desligado (`rank_on`).

-- 1: vitória; -1: derrota, com a saída; 0: não conta.
alter table private.xp_log add column ranked smallint not null default 0 check (ranked in (-1, 0, 1));
create index xp_log_ranked_idx on private.xp_log (day, account) include (ranked, ended_at) where ranked <> 0;

-- As partidas completas entre os dois já gastaram o dia? Só os recibos da própria conta, já pagos ou zerados: o do adversário pode nem ter chegado.
create function private.pair_spent(receipt private.receipts) returns boolean
language sql stable security definer set search_path = '' as $$
  select greatest(count(*) filter (where r.result = 'WIN'), count(*) filter (where r.result = 'LOSS')) >= private.number_of('pair_wins', receipt.ended_at)
  from private.receipts as r
  join private.xp_log as l on l.account = r.account and l.source = r.room and l.game_no = r.game_no
  where r.account = receipt.account and r.opponent = receipt.opponent and r.cause = 'NORMAL' and l.day = private.game_day(receipt.ended_at)
$$;

-- A de antes, mais o que conta no ranking: a mesma resposta sobre o par decide o XP e a linha. Acima do limite, nem a saída conta.
create or replace function private.apply_receipt(receipt private.receipts) returns void
language plpgsql security definer set search_path = '' as $$
declare
  played_at timestamptz := receipt.ended_at;
  pool text := case when receipt.against_guest then 'GUEST' else 'PEOPLE' end;
  spent boolean := private.pair_spent(receipt);
  reason text;
  full_xp integer := 0;
  gain integer;
  counts smallint := 0;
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
    elsif spent then
      gain := 0;
    end if;
  end if;
  gain := private.write_xp(receipt.account, receipt.room, receipt.game_no, played_at, reason, pool, full_xp, gain);
  if pool = 'PEOPLE' and reason in ('WIN', 'LOSS', 'LEFT', 'LEFT_FREE') and not spent then
    counts := case when reason = 'WIN' then 1 else -1 end;
    update private.xp_log as l set ranked = counts
    where l.account = receipt.account and l.source = receipt.room and l.game_no = receipt.game_no;
  end if;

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

-- As partidas que já têm linha. A completa conta se pagou XP; a saída não pagava nunca, e a conta do par é refeita com as completas de antes dela.
update private.xp_log as l set ranked = case when l.reason = 'WIN' then 1 else -1 end
where l.pool = 'PEOPLE'
  and case
    when l.reason in ('WIN', 'LOSS') then l.xp > 0
    when l.reason in ('LEFT', 'LEFT_FREE') then (
      select greatest(count(*) filter (where o.result = 'WIN'), count(*) filter (where o.result = 'LOSS')) < private.number_of('pair_wins', l.ended_at)
      from private.receipts as r
      left join private.receipts as o on o.account = r.account and o.opponent = r.opponent and o.cause = 'NORMAL' and o.ended_at < r.ended_at
        and private.game_day(o.ended_at) = l.day
      where r.account = l.account and r.room = l.source and r.game_no = l.game_no
    )
    else false
  end;

-- Os números do ranking. `podium_prizes`: o que ganha cada lugar, do 1º ao 3º. `rank_since`: de quando o Geral conta, que a tela mostra.
insert into private.game_values (key, since, value) values
  ('rank_on', '-infinity', '0'),
  ('rank_goal', '-infinity', '10'),
  ('rank_since', '-infinity', '"2026-12-25"'),
  ('podium_prizes', '-infinity',
    '[{"coins": 100, "items": {"coleira-guizo": 1}}, {"coins": 60, "items": {"coleira-guizo": 1}}, {"coins": 30, "items": {"coleira-guizo": 1}}]');

alter table private.profiles
  -- Quer aparecer nas listas? Só a pessoa liga.
  add column rank_shown boolean not null default false,
  -- Nula: ainda não respondeu à pergunta da primeira visita.
  add column rank_asked_at timestamptz,
  -- Tirada pelo painel: não aparece, seja qual for a chave.
  add column rank_out_at timestamptz;

-- A hora do ranking: nenhuma função dele lê `now()`. Existe para os testes, que param o relógio na virada da semana.
create function private.rank_now() returns timestamptz
language sql stable security definer set search_path = '' as $$ select now() $$;

-- A segunda-feira da semana de uma hora, em Brasília.
create function private.week_of(at timestamptz) returns date
language sql stable security definer set search_path = '' as $$
  select d.day - (extract(isodow from d.day)::integer - 1) from (select private.game_day(week_of.at) as day) as d
$$;

-- A primeira segunda-feira depois de ligar: a semana em que se ligou já ia pelo meio. Nula se nunca ligou, ou se ligaram sem data, e aí o ranking não
-- abre: senão, fecharia semanas desde o começo dos tempos.
create function private.rank_start() returns date
language sql stable security definer set search_path = '' as $$
  select case when isfinite(min(v.since)) then private.week_of(min(v.since)) + 7 end
  from private.game_values as v where v.key = 'rank_on' and v.value = '1'
$$;

create function private.rank_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.value_of('rank_on', private.rank_now()) = '1' and private.value_of('xp_on', private.rank_now()) = '1' and private.rank_start() is not null,
    false
  )
$$;

-- Aparece nas listas? Quem quis, com apelido, e que o painel não tirou nem bloqueou.
create function private.on_ranking(account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from private.profiles as p
    join private.nicknames as n on n.account = p.account and n.released_at is null
    where p.account = on_ranking.account and p.rank_shown and p.rank_out_at is null and not private.is_blocked(p.account)
  )
$$;

-- Os pontos de toda conta que tem algum, apareça ou não. `WEEK` e `ALL` são vitórias; `LEVEL`, o XP, que não sai do banco. `reached` é a hora em que
-- se chegou a eles, e desempata.
create function private.rank_scores(board text, week date) returns table (account uuid, score integer, losses integer, reached timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  first_day date := case when board = 'WEEK' then rank_scores.week else (private.value_of('rank_since', private.rank_now()) #>> '{}')::date end;
  last_day date := case when board = 'WEEK' then rank_scores.week + 6 else 'infinity' end;
begin
  if board = 'LEVEL' then
    return query
      select p.account, p.xp, 0, max(l.ended_at)
      from private.profiles as p join private.xp_log as l on l.account = p.account and l.xp <> 0
      where p.xp > 0
      group by p.account;
  else
    return query
      select l.account, (count(*) filter (where l.ranked = 1))::integer, (count(*) filter (where l.ranked = -1))::integer,
        max(l.ended_at) filter (where l.ranked = 1)
      from private.xp_log as l
      where l.ranked <> 0 and l.day between first_day and last_day
      group by l.account
      having count(*) filter (where l.ranked = 1) > 0;
  end if;
end $$;

-- A lista que se vê: só quem aparece, numerado sem falhas. A conta fecha o desempate, para duas leituras darem a mesma ordem.
create function private.rank_list(board text, week date) returns table (place integer, account uuid, score integer)
language sql stable security definer set search_path = '' as $$
  select (row_number() over (order by s.score desc, s.losses, s.reached, s.account))::integer, s.account, s.score
  from private.rank_scores(rank_list.board, rank_list.week) as s
  where private.on_ranking(s.account)
  order by 1
$$;

-- O lugar de uma conta ou, se ela não aparece, o que teria. Nulo sem ponto.
create function private.rank_place(board text, week date, account uuid) returns integer
language sql stable security definer set search_path = '' as $$
  with scores as materialized (select * from private.rank_scores(rank_place.board, rank_place.week))
  select (
    select count(*)::integer + 1 from scores as s
    where (-s.score, s.losses, s.reached, s.account) < (-me.score, me.losses, me.reached, me.account) and private.on_ranking(s.account)
  )
  from scores as me where me.account = rank_place.account
$$;

-- Quantas contas jogaram online na semana, contra qualquer um, também as que não aparecem. O treino e a partida que os dois abandonaram não contam.
create function private.week_played(week date) returns integer
language sql stable security definer set search_path = '' as $$
  select count(distinct l.account)::integer from private.xp_log as l
  where l.day between week_played.week and week_played.week + 6 and l.pool <> 'TRAINING' and l.reason <> 'NO_RESULT'
$$;

-- As semanas que já fecharam. A linha é também a trava: quem a insere escolhe o pódio, e quem chega junto espera e não faz nada.
create table private.rank_weeks (
  week date primary key check (extract(isodow from week) = 1),
  played integer not null,
  -- Juntou gente bastante (`rank_goal`)?
  opened boolean not null,
  closed_at timestamptz not null default now()
);

-- O pódio de cada semana. A conta excluída deixa o lugar vago, e ninguém sobe.
create table private.podiums (
  week date not null references private.rank_weeks (week) on delete cascade,
  place smallint not null check (place between 1 and 3),
  account uuid not null references auth.users (id) on delete cascade,
  wins integer not null check (wins > 0),
  -- Quando a pessoa viu a janela.
  seen_at timestamptz,
  primary key (week, place),
  unique (account, week)
);

alter table private.rank_weeks enable row level security;
alter table private.podiums enable row level security;
revoke all on private.rank_weeks, private.podiums from public, anon, authenticated, service_role;

alter table private.wallet_log
  drop constraint wallet_log_reason_check,
  add constraint wallet_log_reason_check check (reason in ('GAME', 'LEVEL', 'CARD', 'GIFT', 'ACHIEVEMENT', 'BUY', 'PODIUM'));

-- O instante em que uma semana acaba: a 0h da segunda-feira seguinte, em Brasília.
create function private.week_end(week date) returns timestamptz
language sql stable security definer set search_path = '' as $$ select (week_end.week + 7)::timestamp at time zone 'America/Sao_Paulo' $$;

-- Fecha cada semana que já acabou e ainda não fechou, 10 minutos depois do fim: a folga é para o recibo da última partida de domingo. Quem a chama é o
-- primeiro que abre o jogo. Vem sempre antes de qualquer trava de perfil: a linha da semana fica presa até o fim da transação, e pedi-la com o próprio
-- perfil travado travaria dois pedidos um no outro.
create function private.close_weeks() returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare
  next_week date;
  last_week date;
  people integer;
  enough boolean;
begin
  if not private.rank_open() then
    return;
  end if;
  next_week := greatest(private.rank_start(), (select max(w.week) + 7 from private.rank_weeks as w));
  last_week := private.week_of(private.rank_now() - interval '10 minutes') - 7;
  while next_week <= last_week loop
    people := private.week_played(next_week);
    enough := people >= private.number_of('rank_goal', private.week_end(next_week));
    insert into private.rank_weeks (week, played, opened, closed_at) values (next_week, people, enough, private.rank_now()) on conflict do nothing;
    -- Com o ranking desligado na hora em que ela acabou, não há pódio, nem depois de religar.
    if found and enough and private.value_of('rank_on', private.week_end(next_week)) = '1' then
      insert into private.podiums (week, place, account, wins)
      select next_week, l.place, l.account, l.score from private.rank_list('WEEK', next_week) as l where l.place <= 3;
    end if;
    next_week := next_week + 7;
  end loop;
end $$;

-- O lugar da conta no pódio da semana passada, se ela está no ranking agora. É o que decide se a peça aparece, no Início, no perfil e nas listas.
create function private.podium_place(account uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select p.place::integer from private.podiums as p
  where p.account = podium_place.account and p.week = private.week_of(private.rank_now()) - 7
    and private.rank_open() and private.on_ranking(p.account)
$$;

-- O pódio de quem pergunta: `from` e `to` são a semana vencida, e `until`, o domingo em que a peça some. Os guizos e os itens são os que entraram.
create function private.podium_json(player uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'place', p.place, 'wins', p.wins, 'from', p.week, 'to', p.week + 6, 'until', p.week + 13,
    'coins', coalesce(w.coins, 0), 'items', coalesce(w.items, '{}'), 'seen', p.seen_at is not null
  )
  from private.podiums as p
  left join private.wallet_log as w on w.account = p.account and w.source = 'podio:' || p.week || ':' || p.place
  where p.account = player and p.week = private.week_of(private.rank_now()) - 7 and private.podium_place(player) is not null
$$;

-- Paga os pódios da conta que ainda não têm linha, do mais velho para o mais novo. Do prêmio, só entra o item que a pessoa não tem: a Coleira não
-- acumula. O que falha espera a próxima vez, sem segurar a carteira, a compra nem a Carta.
create function private.apply_podiums(player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  podium private.podiums;
  prize jsonb;
begin
  if private.value_of('coins_on', private.rank_now()) is distinct from '1' then
    return;
  end if;
  for podium in
    select p.* from private.podiums as p
    where p.account = player
      and not exists (select from private.wallet_log as w where w.account = p.account and w.source = 'podio:' || p.week || ':' || p.place)
    order by p.week
  loop
    prize := private.value_of('podium_prizes', private.rank_now()) -> (podium.place - 1);
    perform private.deliver(
      player,
      'podio:' || podium.week || ':' || podium.place,
      'PODIUM',
      (prize ->> 'coins')::integer,
      (
        select coalesce(jsonb_object_agg(e.key, e.value::integer), '{}') from jsonb_each_text(prize -> 'items') as e
        where not private.owned(player, e.key)
      )
    );
  end loop;
exception when others then
  raise warning 'pódio pendente: %', sqlstate;
end $$;

-- A de antes, mais o pódio.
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
  perform private.apply_achievements(player);
  for receipt in
    select r.* from private.receipts as r
    where r.account = player
      and not exists (select from private.xp_log as l where l.account = r.account and l.source = r.room and l.game_no = r.game_no)
    order by r.ended_at, r.room, r.game_no
  loop
    begin
      perform private.apply_receipt(receipt);
      perform private.apply_achievements(player, 'partida:' || receipt.room || ':' || receipt.game_no);
    exception when others then
      raise warning 'recibo sem XP: %', sqlstate;
    end;
  end loop;
  perform private.apply_prizes(player);
  perform private.apply_podiums(player);
end $$;

-- A de antes, mais o fim da semana, se o ranking está ligado e o pódio de quem pergunta.
create or replace function private.my_progress() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
  current_level integer;
  floor_xp integer;
begin
  -- Antes de `apply_pending`, que trava o perfil. Num bloco próprio: um número estragado não derruba o Início.
  begin
    perform private.close_weeks();
  exception when others then
    raise warning 'semana por fechar: %', sqlstate;
  end;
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
    'ranking', private.rank_open(),
    'podium', private.podium_json(player),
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

-- A de antes, mais o lugar, nas linhas do pódio.
create or replace function private.my_wallet() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  card jsonb;
  turned integer;
  shown integer;
  size integer;
  every integer;
  next_level integer;
  shop jsonb;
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
  if private.shop_open() then
    -- Num bloco próprio: um catálogo estragado fecha a loja, e não a Jornada.
    begin
      shop := private.shop_items();
    exception when others then
      raise warning 'loja fechada: %', sqlstate;
    end;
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
          jsonb_build_object(
            'reason', m.reason, 'level', m.level, 'card', m.card, 'won', m.won, 'achievement', m.achievement, 'place', m.podium, 'coins', m.coins, 'items', m.items, 'at', m.at
          )
          order by m.place
        ),
        '[]'
      )
      from (
        select w.reason, w.coins, w.items, w.at, k.level, k.card, k.podium,
          case when w.reason = 'ACHIEVEMENT' then
            jsonb_build_object('id', split_part(w.source, ':', 2), 'step', split_part(w.source, ':', 3)::integer)
          end as achievement,
          -- A sala fica aqui dentro.
          case when w.reason = 'GAME' then (
            select l.reason = 'WIN' from private.xp_log as l
            where l.account = w.account and l.source = split_part(w.source, ':', 2) and l.game_no = split_part(w.source, ':', 3)::integer
          ) end as won,
          -- Na mesma hora, a conquista e o nível ficam acima da partida, da carta ou da compra que os deu, e o nível mais alto primeiro.
          row_number() over (order by w.at desc, w.reason in ('GAME', 'CARD', 'BUY'), k.level desc, w.source) as place
        from private.wallet_log as w
        cross join lateral (
          select
            case when w.reason = 'LEVEL' then split_part(w.source, ':', 2)::integer end as level,
            case when w.reason = 'CARD' then split_part(w.source, ':', 2)::integer end as card,
            case when w.reason = 'PODIUM' then split_part(w.source, ':', 3)::integer end as podium
        ) as k
        where w.account = player
        order by place
        limit 20
      ) as m
    ),
    'card', card,
    'shop', shop,
    'worth', jsonb_build_object(
      'win', private.number_of('coins_win'), 'hp', private.number_of('coins_hp'), 'loss', private.number_of('coins_loss')
    ),
    'nextLevel', jsonb_build_object('level', next_level) || private.level_prize(next_level)
  );
end $$;

-- O deck e o Coringa que a conta usa. Quem os escreve é a própria pessoa: só passa o que tem a forma certa.
create function private.look_of(account uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when jsonb_typeof(l.look -> 'deck') = 'string' and jsonb_typeof(l.look -> 'race') = 'string'
    and char_length(l.look ->> 'deck') <= 40 and char_length(l.look ->> 'race') <= 40
  then jsonb_build_object('deck', l.look -> 'deck', 'race', l.look -> 'race') end
  from (select u.raw_user_meta_data -> 'coringa_look' as look from auth.users as u where u.id = look_of.account) as l
$$;

-- A de antes, mais o lugar no pódio. Não fecha semana: só lê, e quem abriu um perfil já passou pelo Início.
create or replace function private.friend_profile(friendship uuid) returns jsonb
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
    'podium', private.podium_place(other),
    'look', private.look_of(other),
    -- A vitória porque o outro saiu não conta.
    'wins', (select count(*) from private.receipts as r where r.account = other and r.result = 'WIN' and r.left_by is null),
    'items', (
      select coalesce(jsonb_agg(i.item order by i.item collate "C"), '[]')
      from (
        select e.key as item from private.wallet_log as w cross join lateral jsonb_each_text(w.items) as e
        where w.account = other and e.key ~ '^(moldura|titulo)-'
          and (other = player or e.key not in (select s.item from private.secret_items(player) as s))
        group by e.key having sum(e.value::integer) > 0
      ) as i
    ),
    'medals', case when private.achievements_open() then (select count(*) from private.medals_of(other, null)) end,
    'achievements', case when private.achievements_open() then private.medals_seen(player, other) end
  ) || private.person(other);
end $$;

-- A pessoa viu a janela daquela semana. A semana vem da tela: uma aba esquecida aberta não cala o pódio novo.
create function private.dismiss_podium(week date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  update private.podiums as p set seen_at = private.rank_now() where p.account = player and p.week = dismiss_podium.week and p.seen_at is null;
end $$;

create function public.dismiss_podium(week date) returns void
language sql security invoker set search_path = '' as $$ select private.dismiss_podium(week) $$;

-- Uma das três listas, como `player` a vê. Fechada, só diz se está fechada: nada de quem mais está nela. `tally` são as vitórias e as derrotas dele, e
-- as derrotas de outra pessoa não saem daqui. No nível, `score` é o nível, e nunca o XP.
create function private.board_json(player uuid, board text, week date, opened boolean, tally jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case
    when not opened then jsonb_build_object('open', false, 'me', tally)
    else (
      with list as materialized (select * from private.rank_list(board, week))
      select jsonb_build_object(
        'open', true,
        'total', (select count(*) from list),
        'rows', (
          select coalesce(
            jsonb_agg(
              jsonb_build_object(
                'place', r.place, 'nickname', r.nickname, 'level', r.level, 'race', private.look_of(r.account) -> 'race',
                'score', case when board = 'LEVEL' then r.level else r.score end, 'podium', private.podium_place(r.account), 'me', r.account = player
              )
              order by r.place
            ),
            '[]'
          )
          from (
            select l.*, n.nickname, private.level_of(p.xp) as level from list as l
            join private.profiles as p on p.account = l.account
            join private.nicknames as n on n.account = l.account and n.released_at is null
            where l.place <= 50
          ) as r
        ),
        -- Quem está na lista já tem o lugar ali; a conta à parte é só para quem não aparece.
        'me', tally || jsonb_build_object('place', coalesce((select l.place from list as l where l.account = player), private.rank_place(board, week, player)))
      )
    )
  end
$$;

-- Tudo o que a tela do ranking mostra a `player`.
create function private.ranking_json(player uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  moment timestamptz := private.rank_now();
  this_week date := private.week_of(moment);
  last_week date := this_week - 7;
  start date := private.rank_start();
  -- Antes da primeira, a que vai começar.
  shown_week date := greatest(this_week, start);
  since date := (private.value_of('rank_since', moment) #>> '{}')::date;
  goal integer := private.number_of('rank_goal', moment);
  played integer := private.week_played(shown_week);
  week_open boolean := this_week >= start and played >= goal;
  closing boolean;
  ever_open boolean;
  tally record;
  profile private.profiles;
  places jsonb;
begin
  -- De 0h a 0h10 de segunda, o pódio está a caminho, se há um: as mesmas contas de `close_weeks`.
  closing := last_week >= start and private.week_of(moment - interval '10 minutes') = last_week
    and not exists (select from private.rank_weeks as w where w.week = last_week)
    and private.value_of('rank_on', private.week_end(last_week)) = '1'
    and private.week_played(last_week) >= private.number_of('rank_goal', private.week_end(last_week));
  -- O geral e o nível abrem na primeira semana que junta gente bastante, e não fecham mais.
  ever_open := week_open or closing or exists (select from private.rank_weeks as w where w.opened);
  select
    count(*) filter (where l.ranked = 1 and l.day between shown_week and shown_week + 6) as week_wins,
    count(*) filter (where l.ranked = -1 and l.day between shown_week and shown_week + 6) as week_losses,
    count(*) filter (where l.ranked = 1 and l.day >= since) as all_wins,
    count(*) filter (where l.ranked = -1 and l.day >= since) as all_losses
  into tally from private.xp_log as l where l.account = player;
  select * into profile from private.profiles as p where p.account = player;
  -- O lugar de quem não está no ranking agora fica nulo, igual ao que ninguém ganhou.
  select jsonb_agg(
    case when p.account is not null then
      jsonb_build_object(
        'nickname', private.nickname_of(p.account), 'race', private.look_of(p.account) -> 'race', 'wins', p.wins, 'me', p.account = player
      )
    end
    order by n.place
  ) into places
  from generate_series(1, 3) as n (place)
  left join private.podiums as p on p.week = last_week and p.place = n.place and private.podium_place(p.account) is not null;
  return jsonb_build_object(
    'phase', case when this_week < start then 'BEFORE' when week_open then 'OPEN' else 'CLOSED' end,
    'start', start,
    'week', jsonb_build_object('from', shown_week, 'to', shown_week + 6),
    'since', since,
    'played', played,
    'goal', goal,
    'closing', closing,
    'named', private.nickname_of(player) is not null,
    'asked', profile.rank_asked_at is not null,
    'shown', coalesce(profile.rank_shown, false),
    'out', profile.rank_out_at is not null,
    'level', private.level_of(coalesce(profile.xp, 0)),
    'prizes', private.value_of('podium_prizes', moment),
    'boards', jsonb_build_object(
      'week', private.board_json(player, 'WEEK', shown_week, week_open, jsonb_build_object('wins', tally.week_wins, 'losses', tally.week_losses)),
      'all', private.board_json(player, 'ALL', shown_week, ever_open, jsonb_build_object('wins', tally.all_wins, 'losses', tally.all_losses)),
      'level', private.board_json(player, 'LEVEL', shown_week, ever_open, '{"wins": null, "losses": null}')
    ),
    'podium', case when places <> '[null, null, null]' then jsonb_build_object('from', last_week, 'to', last_week + 6, 'places', places) end
  );
end $$;

-- A tela do ranking. Nula com ele desligado.
create function private.my_ranking() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.rank_open() then
    return null;
  end if;
  begin
    perform private.close_weeks();
  exception when others then
    raise warning 'semana por fechar: %', sqlstate;
  end;
  perform private.apply_pending(player);
  return private.ranking_json(player);
end $$;

-- A chave de aparecer nas listas. Fecha a semana antes de mudar: o pódio é de quem aparecia no fim dela. Se não conseguir fechar, falha e nada muda.
-- Quem foi tirada pelo painel não volta por aqui.
create function private.set_ranking(shown boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if set_ranking.shown is null then
    raise exception 'falta a resposta' using errcode = '22023';
  end if;
  if not private.rank_open() then
    return null;
  end if;
  perform private.close_weeks();
  perform private.lock_profile(player);
  update private.profiles as p set rank_shown = set_ranking.shown, rank_asked_at = coalesce(p.rank_asked_at, private.rank_now())
  where p.account = player and p.rank_out_at is null;
  return private.ranking_json(player);
end $$;

create function public.my_ranking() returns jsonb
language sql security invoker set search_path = '' as $$ select private.my_ranking() $$;
create function public.set_ranking(shown boolean) returns jsonb
language sql security invoker set search_path = '' as $$ select private.set_ranking(shown) $$;

-- Os apelidos que o painel proibiu, pela chave, que junta caixa, acento e espaço. Não diz de quem era, e fica depois de a conta sair.
create table private.banned_nicknames (
  key text primary key,
  at timestamptz not null default now()
);
alter table private.banned_nicknames enable row level security;
revoke all on private.banned_nicknames from public, anon, authenticated, service_role;

-- O painel trocou o apelido dela: pode escolher outro sem esperar os 30 dias, uma vez.
alter table private.profiles add column rename_free boolean not null default false;

-- A de antes, e agora nula para quem teve o apelido trocado pelo painel.
create or replace function private.nickname_free_at(player uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select max(f.free_at)
  from (
    select n.released_at + make_interval(days => private.number_of('nickname_days')) as free_at from private.nicknames as n where n.account = player
  ) as f
  where f.free_at > now() and not exists (select from private.profiles as p where p.account = player and p.rename_free)
$$;

-- A de antes, e agora recusa o apelido proibido, com o mesmo `TAKEN`, e gasta a troca livre.
create or replace function private.claim_nickname(account uuid, nickname text) returns jsonb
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
    -- O proibido é visto depois de reservar: quem reserva na hora em que o painel proíbe espera por ele na chave, e só então o enxerga.
    if not found or exists (select from private.banned_nicknames as b where b.key = wanted_key) then
      raise unique_violation;
    end if;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'TAKEN');
  end;
  update private.profiles as p set rename_free = false where p.account = player and p.rename_free;
  return jsonb_build_object('ok', true, 'nickname', wanted);
end $$;

-- A de antes, mais o ranking: nulo com ele desligado. Os lugares são os de quem aparece; de quem não aparece, nulos.
create or replace function private.player_json(player uuid) returns jsonb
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
    'ranking', case when private.rank_open() then (
      select jsonb_build_object(
        'shown', coalesce(s.rank_shown, false),
        'out', s.rank_out_at is not null,
        'week', case when k.listed then private.rank_place('WEEK', private.week_of(private.rank_now()), u.id) end,
        'all', case when k.listed then private.rank_place('ALL', null, u.id) end
      )
      from (select private.on_ranking(u.id) as listed) as k left join private.profiles as s on s.account = u.id
    ) end,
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

-- As de antes, e agora fecham a semana antes: o pódio é de quem aparecia no fim dela.
create or replace function private.admin_block(player uuid, reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  boss uuid := private.admin();
  words text := btrim(admin_block.reason, E' \t\r\n');
begin
  if player is null or player = boss or words is null or char_length(words) not between 1 and 100 then
    raise exception 'bloqueio inválido' using errcode = '22023';
  end if;
  perform private.close_weeks();
  insert into private.blocks (account, reason) select u.id, words from auth.users as u where u.id = player
  on conflict (account) do update set reason = excluded.reason;
  if not found then
    raise exception 'conta não existe' using errcode = 'P0002';
  end if;
  return private.player_json(player);
end $$;

create or replace function private.admin_unblock(player uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  sheet jsonb;
begin
  perform private.admin();
  perform private.close_weeks();
  delete from private.blocks as b where b.account = player;
  sheet := private.player_json(player);
  if sheet is null then
    raise exception 'conta não existe' using errcode = 'P0002';
  end if;
  return sheet;
end $$;

-- Troca um apelido ofensivo por outro, proíbe o antigo para todos e avisa a pessoa por carta, tudo ou nada. `old` é o que o autor leu na tela: se a
-- pessoa já trocou, o novo não tem culpa, e nada acontece. Repetir com a mesma carta devolve a ficha. O filtro de palavras não passa por aqui.
create function private.admin_rename(player uuid, old text, nickname text, letter uuid, body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  boss uuid := private.admin();
  words text := btrim(admin_rename.body, E' \t\r\n');
  wanted text := admin_rename.nickname;
  old_key text := private.nickname_key(admin_rename.old);
  wanted_key text := private.nickname_key(wanted);
  hold interval := make_interval(days => private.number_of('nickname_days'));
  profile private.profiles;
  sent private.letters;
begin
  if player is null or player = boss or letter is null or words is null or char_length(words) not between 1 and 300 or old_key is null
    or not private.nickname_ok(wanted) or wanted_key = old_key
  then
    raise exception 'troca inválida' using errcode = '22023';
  end if;
  profile := private.lock_profile(player);
  if profile.account is null then
    raise exception 'conta não existe' using errcode = 'P0002';
  end if;
  select * into sent from private.letters as l where l.id = letter;
  if sent.id is not null then
    if (sent.account, sent.body, sent.coins, sent.items) is distinct from (player, words, 0, '{}'::jsonb) then
      raise exception 'o id já é de outra carta' using errcode = '23505';
    end if;
    return private.player_json(player);
  end if;
  if private.is_blocked(player) then
    raise exception 'conta bloqueada não abre o correio' using errcode = 'NMAIL';
  end if;

  insert into private.banned_nicknames (key) values (old_key) on conflict do nothing;
  delete from private.nicknames as n where n.account = player and n.key = old_key and n.released_at is null;
  if not found then
    raise exception 'o apelido já é outro' using errcode = 'NMOVE';
  end if;
  insert into private.nicknames as n (key, account, nickname) values (wanted_key, player, wanted)
  on conflict (key) do update set account = excluded.account, nickname = excluded.nickname, released_at = null
    where n.released_at <= now() - hold;
  if not found or exists (select from private.banned_nicknames as b where b.key = wanted_key) then
    raise exception 'o apelido tem dono' using errcode = 'NTAKE';
  end if;
  update private.profiles as p set rename_free = true where p.account = player;
  insert into private.letters (id, account, body) values (letter, player, words);
  return private.player_json(player);
end $$;

-- Tira a conta do ranking, ou a põe de volta. A chave dela fica como estava.
create function private.admin_rank(player uuid, removed boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  boss uuid := private.admin();
  profile private.profiles;
begin
  if player is null or player = boss or admin_rank.removed is null then
    raise exception 'pedido inválido' using errcode = '22023';
  end if;
  perform private.close_weeks();
  profile := private.lock_profile(player);
  if profile.account is null then
    raise exception 'conta não existe' using errcode = 'P0002';
  end if;
  update private.profiles as p set rank_out_at = case when admin_rank.removed then coalesce(p.rank_out_at, private.rank_now()) end
  where p.account = player;
  return private.player_json(player);
end $$;

create function public.admin_rename(player uuid, old text, nickname text, letter uuid, body text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.admin_rename(player, old, nickname, letter, body) $$;
create function public.admin_rank(player uuid, removed boolean) returns jsonb
language sql security invoker set search_path = '' as $$ select private.admin_rank(player, removed) $$;

revoke all on function
  private.pair_spent(private.receipts), private.rank_now(), private.week_of(timestamptz), private.rank_start(), private.rank_open(),
  private.on_ranking(uuid), private.rank_scores(text, date), private.rank_list(text, date), private.rank_place(text, date, uuid),
  private.week_played(date), private.week_end(date), private.close_weeks(), private.podium_place(uuid), private.podium_json(uuid),
  private.apply_podiums(uuid), private.dismiss_podium(date), private.look_of(uuid), private.board_json(uuid, text, date, boolean, jsonb),
  private.ranking_json(uuid), private.my_ranking(), private.set_ranking(boolean),
  private.admin_rename(uuid, text, text, uuid, text), private.admin_rank(uuid, boolean),
  public.dismiss_podium(date), public.my_ranking(), public.set_ranking(boolean), public.admin_rename(uuid, text, text, uuid, text),
  public.admin_rank(uuid, boolean)
from public, anon, authenticated, service_role;
grant execute on function
  private.dismiss_podium(date), private.my_ranking(), private.set_ranking(boolean),
  private.admin_rename(uuid, text, text, uuid, text), private.admin_rank(uuid, boolean),
  public.dismiss_podium(date), public.my_ranking(), public.set_ranking(boolean), public.admin_rename(uuid, text, text, uuid, text),
  public.admin_rank(uuid, boolean)
to authenticated;
