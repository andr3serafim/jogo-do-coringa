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
