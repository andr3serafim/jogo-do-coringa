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

revoke all on function
  private.pair_spent(private.receipts), private.rank_now(), private.week_of(timestamptz), private.rank_start(), private.rank_open(),
  private.on_ranking(uuid), private.rank_scores(text, date), private.rank_list(text, date), private.rank_place(text, date, uuid),
  private.week_played(date)
from public, anon, authenticated;
