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
  ('coins_hp', '-infinity', '100');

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

revoke all on function private.deliver(uuid, text, text, integer, jsonb), private.coins_of(uuid) from public, anon, authenticated;
