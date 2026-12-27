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
  ('level_items', '-infinity', '{"5": {"ovo": 1}}');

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

revoke all on function
  private.deliver(uuid, text, text, integer, jsonb), private.coins_of(uuid), private.table_of(text), private.level_prize(integer), private.apply_prizes(uuid)
from public, anon, authenticated;
