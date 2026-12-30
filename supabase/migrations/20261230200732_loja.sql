-- Loja e coleção (progressão, E5). A compra é mais uma linha de `wallet_log`, com os guizos que saem e o item que entra, e o que a pessoa tem é a soma
-- dos itens ali. O preço, o saldo e a posse são decididos aqui. O nome, a frase e a figura de cada item moram na web.

-- A fonte da compra é `compra:<item>:<n>`: `n` conta as compras daquele item, para quem devolveu poder comprar de novo.
alter table private.wallet_log
  drop constraint wallet_log_reason_check,
  add constraint wallet_log_reason_check check (reason in ('GAME', 'LEVEL', 'CARD', 'GIFT', 'ACHIEVEMENT', 'BUY'));

-- O que a pessoa escolheu usar. Só vale enquanto o item for dela: quem lê é `private.worn`.
alter table private.profiles
  add column frame text,
  add column title text;

-- A loja nasce desligada. O catálogo vai na ordem da tela, e o `id` nunca muda: é o nome do item no extrato de quem comprou.
insert into private.game_values (key, since, value) values
  ('shop_on', '-infinity', '0'),
  ('shop', '-infinity', '[
    {"id": "moldura-borboleta", "price": 200},
    {"id": "moldura-eclipse", "price": 300},
    {"id": "moldura-casa", "price": 400},
    {"id": "titulo-cara-de-pau", "price": 100},
    {"id": "titulo-carta-na-manga", "price": 150},
    {"id": "titulo-lenda-de-cordel", "price": 200}
  ]');

create function private.shop_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.value_of('coins_on') = '1' and private.value_of('shop_on') = '1', false)
$$;

-- O que está à venda agora. Estragado é erro: senão um item sairia de graça, sumiria ou teria dois preços.
create function private.shop_items() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  items jsonb := private.value_of('shop');
begin
  if jsonb_typeof(items) is distinct from 'array' or items = '[]' then
    raise exception 'valor shop inválido' using errcode = 'data_exception';
  end if;
  if exists (
    select from jsonb_array_elements(items) as i (item)
    -- O que falta é nulo, e também cai aqui.
    where (
      jsonb_typeof(i.item -> 'id') = 'string' and jsonb_typeof(i.item -> 'price') = 'number' and (i.item ->> 'price') ~ '^[1-9][0-9]{0,8}$'
    ) is not true
  ) or (select count(*) <> count(distinct i.item ->> 'id') from jsonb_array_elements(items) as i (item)) then
    raise exception 'valor shop inválido' using errcode = 'data_exception';
  end if;
  return items;
end $$;

-- Se o item é da pessoa agora: o que foi dado e depois tirado já não é.
create function private.owned(player uuid, item text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((w.items ->> owned.item)::integer), 0) > 0 from private.wallet_log as w where w.account = owned.player and w.items ? owned.item
$$;

-- Quantas vezes a pessoa já comprou o item. Passa de uma só depois de uma devolução.
create function private.times_bought(player uuid, item text) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from private.wallet_log as w
  where w.account = times_bought.player and w.reason = 'BUY' and starts_with(w.source, 'compra:' || times_bought.item || ':')
$$;

-- Compra um item. `price` é o preço que a pessoa viu: se já não é esse, recusa e diz o de agora, que só vem em `PRICE` e `SHORT`. O que já é dela
-- responde `YOURS` antes de tudo, sem olhar a loja: a resposta que se perdeu volta igual, sem cobrar, mesmo que o preço tenha mudado no meio.
create function private.buy(item text, price integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
  outcome text;
  price_now integer;
  bought integer;
begin
  perform private.apply_pending(player);
  profile := private.lock_profile(player);
  if profile.account is null then
    outcome := 'GONE';
  else
    -- As medalhas já devidas entram no saldo e não parecem prêmio da compra. O `apply_pending` acima não basta: o título que um recibo acabou de dar
    -- só conta para outra conquista na passada seguinte.
    perform private.apply_achievements(player);
    if private.owned(player, buy.item) then
      outcome := 'YOURS';
    else
      if private.shop_open() then
        price_now := (select (i.item ->> 'price')::integer from jsonb_array_elements(private.shop_items()) as i (item) where i.item ->> 'id' = buy.item);
      end if;
      if price_now is null then
        outcome := 'GONE';
      elsif buy.price is distinct from price_now then
        outcome := 'PRICE';
      elsif private.coins_of(player) < price_now then
        outcome := 'SHORT';
      else
        outcome := 'YOURS';
        bought := 1 + private.times_bought(player, buy.item);
        if not private.deliver(player, 'compra:' || buy.item || ':' || bought, 'BUY', -price_now, jsonb_build_object(buy.item, 1)) then
          raise exception 'compra sem entrega' using errcode = 'data_exception';
        end if;
        perform private.apply_achievements(player, 'compra:' || buy.item || ':' || bought);
        price_now := null;
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'result', outcome,
    'price', price_now,
    -- O que veio de presente não tem compra, e por isso não tem causa.
    'achievements', case when outcome = 'YOURS' then
      private.won_by(player, 'compra:' || buy.item || ':' || nullif(private.times_bought(player, buy.item), 0))
    else '[]' end,
    'wallet', private.my_wallet()
  );
end $$;

-- O que a pessoa usa, só enquanto for dela: o item que foi embora sai do retrato sem ninguém clicar em nada. É sempre um objeto, também sem perfil:
-- nulo, ele apagaria o nível da cadeira.
create function private.worn(player uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'frame', (select p.frame from private.profiles as p where p.account = worn.player and private.owned(p.account, p.frame)),
    'title', (select p.title from private.profiles as p where p.account = worn.player and private.owned(p.account, p.title))
  )
$$;

-- Usa um item, ou nenhum, se `item` é nulo. O que não é da pessoa ou não é daquele lugar não muda nada: a resposta é o que ficou em uso, e a tela vê
-- que não é o que pediu.
create function private.wear(slot text, item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  prefix text := case wear.slot when 'frame' then 'moldura-' when 'title' then 'titulo-' end;
begin
  if prefix is null then
    raise exception 'lugar inválido' using errcode = '22023';
  end if;
  perform private.lock_profile(player);
  if wear.item is null or starts_with(wear.item, prefix) and private.owned(player, wear.item) then
    update private.profiles as p set
      frame = case when wear.slot = 'frame' then wear.item else p.frame end,
      title = case when wear.slot = 'title' then wear.item else p.title end
    where p.account = player;
  end if;
  return private.worn(player);
end $$;

-- A de antes, mais o que a pessoa usa e se a loja está aberta.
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

-- A de antes, mais a moldura e o título. O servidor do jogo que não os conhece os ignora.
create or replace function private.seat_card(account uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'level', case
      when private.value_of('xp_on') = '1'
      then private.level_of(coalesce((select p.xp from private.profiles as p where p.account = seat_card.account), 0))
    end,
    'nickname', private.nickname_of(seat_card.account)
  ) || private.worn(seat_card.account)
$$;

-- A de antes, mais o que está à venda, nulo com a loja fechada. A compra entra no extrato como os outros movimentos, sem a fonte.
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
            'reason', m.reason, 'level', m.level, 'card', m.card, 'won', m.won, 'achievement', m.achievement, 'coins', m.coins, 'items', m.items, 'at', m.at
          )
          order by m.place
        ),
        '[]'
      )
      from (
        select w.reason, w.coins, w.items, w.at, k.level, k.card,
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
            case when w.reason = 'CARD' then split_part(w.source, ':', 2)::integer end as card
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

-- A de antes, mais o Colecionador.
create or replace function private.achievement_counts(player uuid) returns table (id text, best integer, current integer)
language sql stable security definer set search_path = '' as $$
  with rules as materialized (
    select private.achievement_rule('por-um-fio') as thread, private.achievement_rule('virada-de-mesa') as comeback,
      private.achievement_rule('ultima-gargalhada') as last_laugh
  ),
  games as materialized (
    select l.source, l.game_no, l.ended_at, l.xp > 0 and l.reason in ('WIN', 'LOSS') as counts, l.xp > 0 and l.reason = 'WIN' as won,
      -- O que quebra o Embalo: perder a que conta, ou sair.
      l.xp > 0 and l.reason = 'LOSS' or l.reason in ('LEFT', 'LEFT_FREE') as broke,
      r.opponent, r.origin, r.hp, r.hp_left, r.final_blow, r.look ->> 'deck' as deck,
      coalesce(f.quads, 0) as quads, coalesce(f.steals, 0) as steals, coalesce(f."buffSteals", 0) as buff_steals, coalesce(f.traps, 0) as traps,
      coalesce(f."reflectedDamage", 0) as reflected_damage, coalesce(f.devastations, 0) + coalesce(f."reflectedDevastations", 0) as devastations,
      coalesce(f."absoluteAttacks", 0) as absolute_attacks, coalesce(f."absoluteDefenses", 0) as absolute_defenses,
      coalesce(f.resurrections, 0) + coalesce(f."specialResurrections", 0) as resurrections, coalesce(f.mausoleums, 0) as mausoleums,
      coalesce(f."luckSlots", 0) as luck_slots, coalesce(f."extraDrawsEarned", 0) as extra_draws, coalesce(f."largestDeficit", 0) as largest_deficit
    from private.xp_log as l
    join private.receipts as r on r.account = l.account and r.room = l.source and r.game_no = l.game_no
    left join lateral jsonb_to_record(r.feats) as f (
      quads integer, steals integer, "buffSteals" integer, traps integer, "reflectedDamage" integer, devastations integer,
      "reflectedDevastations" integer, "absoluteAttacks" integer, "absoluteDefenses" integer, resurrections integer, "specialResurrections" integer,
      mausoleums integer, "luckSlots" integer, "extraDrawsEarned" integer, "largestDeficit" integer
    ) on true
    where l.account = achievement_counts.player
  ),
  totals as (
    select count(*) filter (where g.counts) as played, count(*) filter (where g.won) as won,
      -- Sem `deck` no recibo, a pessoa jogou com o padrão. O Cordel só anda com o Bufão: basta olhar o deck.
      count(*) filter (where g.counts and g.deck <> 'cordel') as dressed,
      -- Depois da primeira partida ninguém troca de lugar na sala: a segunda é sempre revanche.
      count(*) filter (where g.counts and g.game_no > 1) as rematches,
      count(*) filter (where g.counts and g.origin = 'QUEUE') as found,
      count(distinct g.opponent) filter (where g.counts) as people,
      count(distinct g.hp) filter (where g.won and g.hp in (300, 500, 800)) as sizes,
      sum(g.quads) filter (where g.counts) as quads, sum(g.steals) filter (where g.counts) as steals, sum(g.traps) filter (where g.counts) as traps,
      sum(g.resurrections) filter (where g.counts) as resurrections, sum(g.extra_draws) filter (where g.counts) as extra_draws,
      count(*) filter (where g.counts and g.devastations > 0) as devastated,
      count(*) filter (where g.counts and g.absolute_defenses > 0) as defended,
      count(*) filter (where g.counts and g.absolute_attacks > 0) as all_in,
      count(*) filter (where g.counts and g.reflected_damage > 0) as reflected,
      count(*) filter (where g.counts and g.buff_steals > 0) as buffs_stolen,
      count(*) filter (where g.counts and g.luck_slots > 0) as lucky,
      count(*) filter (where g.counts and g.luck_slots > 1) as lucky_twice,
      count(*) filter (where g.counts and g.mausoleums > 0) as entombed,
      count(*) filter (where g.won and g.hp_left * 100 <= g.hp * u.thread) as by_a_thread,
      count(*) filter (where g.won and g.largest_deficit * 100 >= g.hp * u.comeback) as comebacks,
      count(*) filter (where g.won and g.final_blow = 'EXODIA') as judged,
      count(*) filter (where g.won and g.final_blow = 'EXODIA' and g.hp_left * 100 <= g.hp * u.last_laugh) as laughed_last
    from rules as u left join games as g on true
  ),
  streaks as (
    select s.turn, count(*) filter (where s.won) as wins
    from (select g.won, count(*) filter (where g.broke) over (order by g.ended_at, g.source, g.game_no) as turn from games as g) as s
    group by s.turn
  ),
  streak as (
    select coalesce(max(s.wins), 0) as best, coalesce((array_agg(s.wins order by s.turn desc))[1], 0) as current from streaks as s
  ),
  -- O extrato não guarda o nível do robô, só o XP dele: vale a tabela da hora da partida. Dois níveis com o mesmo XP contariam juntos.
  training as (
    select count(*) filter (where t.full_xp = (t.levels ->> 'facil')::integer) as easy,
      count(*) filter (where t.full_xp = (t.levels ->> 'medio')::integer) as medium,
      count(*) filter (where t.full_xp = (t.levels ->> 'dificil')::integer) as hard
    from (
      select l.full_xp, private.value_of('xp_training', l.ended_at) as levels from private.xp_log as l
      where l.account = achievement_counts.player and l.reason = 'TRAINING' and l.xp > 0
    ) as t
  ),
  cards as (select count(*) as turned from private.wallet_log as w where w.account = achievement_counts.player and w.reason = 'CARD'),
  -- Os itens diferentes que são para sempre e que a pessoa tem agora: o ovo e a comida se gastam, e não contam.
  collection as (
    select count(*) as items
    from (
      select e.key from private.wallet_log as w cross join lateral jsonb_each_text(w.items) as e
      where w.account = achievement_counts.player and e.key ~ '^(moldura|titulo|deck|coringa)-'
      group by e.key having sum(e.value::integer) > 0
    ) as i
  )
  select c.id, coalesce(c.best, 0)::integer, coalesce(c.current, c.best, 0)::integer
  from totals as t, streak as s, training as b, cards as d, collection as o, lateral (values
    ('estreia', t.played, null),
    ('primeiro-riso', t.won, null),
    ('roupa-nova', t.dressed, null),
    ('me-da-outra', t.rematches, null),
    ('achei-alguem', t.found, null),
    ('aquecimento', b.easy, null),
    ('treino-puxado', b.medium, null),
    ('domador-de-robos', b.hard, null),
    ('fregues-da-feira', t.played, null),
    ('riso-solto', t.won, null),
    ('embalo', s.best, s.current),
    ('roda-grande', t.people, null),
    ('tres-tamanhos', t.sizes, null),
    ('quatro-na-mesa', t.quads, null),
    ('mao-leve', t.steals, null),
    ('armadilheiro', t.traps, null),
    ('de-volta-a-mesa', t.resurrections, null),
    ('troco-a-mais', t.extra_draws, null),
    ('terra-arrasada', t.devastated, null),
    ('muralha', t.defended, null),
    ('com-tudo', t.all_in, null),
    ('espelho-espelho-meu', t.reflected, null),
    ('roubo-do-seculo', t.buffs_stolen, null),
    ('quinta-igual', t.lucky, null),
    ('guardiao-do-mausoleu', t.entombed, null),
    ('por-um-fio', t.by_a_thread, null),
    ('virada-de-mesa', t.comebacks, null),
    ('juizo-final', t.judged, null),
    ('ultima-gargalhada', t.laughed_last, null),
    ('dois-raios', t.lucky_twice, null),
    ('da-casa', d.turned, null),
    ('colecionador', o.items, null)
  ) as c (id, best, current)
$$;

-- O Colecionador, no fim da lista. É uma versão nova dela, a partir de agora: a de antes fica como estava.
insert into private.game_values (key, value)
select 'achievements', private.value_of('achievements') || '[{"id": "colecionador", "steps": [
  {"goal": 3, "medal": "bronze", "coins": 15}, {"goal": 8, "medal": "prata", "coins": 40}, {"goal": 15, "medal": "ouro", "coins": 75}]}]';

create function public.buy(item text, price integer) returns jsonb
language sql security invoker set search_path = '' as $$ select private.buy(item, price) $$;
create function public.wear(slot text, item text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.wear(slot, item) $$;

revoke all on function
  private.shop_open(), private.shop_items(), private.owned(uuid, text), private.times_bought(uuid, text), private.buy(text, integer),
  private.worn(uuid), private.wear(text, text), public.buy(text, integer), public.wear(text, text)
from public, anon, authenticated, service_role;
-- As trocadas acima guardam a permissão que já tinham.
grant execute on function private.buy(text, integer), private.wear(text, text), public.buy(text, integer), public.wear(text, text) to authenticated;
