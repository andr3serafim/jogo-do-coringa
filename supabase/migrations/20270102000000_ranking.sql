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

revoke all on function private.pair_spent(private.receipts) from public, anon, authenticated;
