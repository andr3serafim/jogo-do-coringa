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

create function public.buy(item text, price integer) returns jsonb
language sql security invoker set search_path = '' as $$ select private.buy(item, price) $$;

revoke all on function
  private.shop_open(), private.shop_items(), private.owned(uuid, text), private.times_bought(uuid, text), private.buy(text, integer),
  public.buy(text, integer)
from public, anon, authenticated, service_role;
grant execute on function private.buy(text, integer), public.buy(text, integer) to authenticated;
