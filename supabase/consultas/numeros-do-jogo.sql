-- Seis perguntas sobre o jogo, que só devolvem totais. No editor SQL do Supabase, selecione uma e rode: com todas juntas, só aparece a última.

-- 1. Os números dos últimos 7 dias, para o Anexo B da progressão (docs/superpowers/specs/2026-12-23-progressao-design.md).
--
-- Conta menos do que se joga: só quem entrou com o Google, e só as 10 últimas partidas de cada um. Se `contas_no_teto` não for zero, essas
-- pessoas podem ter jogado mais. Uma partida entre duas contas aparece nas duas, e aqui conta uma vez.
-- A medida completa do online é o log do Worker, que dura 7 dias: no painel da Cloudflare, `evt` = `game.ended`, contagem e mediana de
-- `durationMs`, separadas por `cause` (`NORMAL` é a partida que foi até o fim).
with semana as (
  select user_id, id, data from public.partidas where created_at >= now() - interval '7 days'
), jogo as (
  select distinct on (id) id, data -> 'mode' ->> 'kind' as modo,
    (data -> 'outcome' ->> 'cause') = 'NORMAL' as completa,
    (data -> 'outcome' ->> 'durationMs')::numeric / 60000 as minutos
  from semana
  order by id
)
select coalesce(modo, 'todas') as modo, count(*) as partidas, count(*) filter (where completa) as completas,
  round((percentile_cont(0.5) within group (order by minutos) filter (where completa))::numeric, 1) as mediana_min,
  round(count(*) / 7.0, 1) as por_dia,
  (select count(distinct user_id) from semana) as contas,
  (select count(*) from (select 1 from semana group by user_id having count(*) >= 10) t) as contas_no_teto
from jogo
group by rollup (modo)
order by 1;

-- 2. Quantas contas têm cada medalha, na ordem da tela, para rever as metas (§6 da progressão). `por_cento` é das contas que já abriram o jogo com o XP
-- ligado. Um grau que ninguém tem aparece com zero.
with catalogo as (
  select c.lugar, c.conquista ->> 'id' as conquista, g.lugar as grau, g.grau ->> 'medal' as medalha, (g.grau ->> 'goal')::integer as meta
  from jsonb_array_elements(private.value_of('achievements')) with ordinality as c (conquista, lugar)
  cross join lateral jsonb_array_elements(c.conquista -> 'steps') with ordinality as g (grau, lugar)
), pagas as (
  select source, coins from private.wallet_log where reason = 'ACHIEVEMENT' and coins > 0
)
select c.conquista, c.medalha, c.meta, count(p.source) as contas,
  round(100.0 * count(p.source) / nullif((select count(*) from private.profiles), 0)) as por_cento, coalesce(sum(p.coins), 0) as guizos
from catalogo as c
left join pagas as p on p.source = 'conquista:' || c.conquista || ':' || c.grau
group by c.lugar, c.conquista, c.grau, c.medalha, c.meta
order by c.lugar, c.grau;

-- 3. Quantas contas têm cada item agora, quantas o compraram e quantos guizos ele tirou de circulação, já sem as compras devolvidas à mão, para rever os
-- preços (§4.2 da progressão). O que está à venda vem primeiro, na ordem da tela, mesmo que ninguém tenha; depois, o que só se ganha.
with vitrine as (
  select v.item ->> 'id' as item, (v.item ->> 'price')::integer as preco, v.lugar
  from jsonb_array_elements(private.value_of('shop')) with ordinality as v (item, lugar)
), movimentos as (
  select w.account, w.reason, w.source, w.coins, m.key as item, m.value::integer as quantos
  from private.wallet_log as w cross join lateral jsonb_each_text(w.items) as m
), posse as (
  select account, item, sum(quantos) as tem, bool_or(reason = 'BUY') as comprou,
    -- A devolução à mão leva os guizos e o item no mesmo movimento. O presente desfeito no painel também tira os dois, mas não é compra.
    -coalesce(sum(coins) filter (where reason = 'BUY' or starts_with(source, 'autor:') and quantos < 0), 0) as gastou
  from movimentos group by account, item
)
select coalesce(v.item, p.item) as item, v.preco, count(*) filter (where p.tem > 0) as contas, count(*) filter (where p.comprou) as compraram,
  coalesce(sum(p.gastou), 0) as guizos
from vitrine as v full join posse as p on p.item = v.item
group by coalesce(v.item, p.item), v.preco, v.lugar
order by v.lugar nulls last, 1;

-- 4. Os amigos (§7 da progressão): quantas amizades, quantos pedidos vivos vieram de cada lugar, e quantas contas abriram cada chave. O pedido recusado e o
-- surdo contam à parte, porque quem pediu ainda os vê como enviados.
with vivos as (
  select r.origin, r.muted or r.refused_at is not null as calado from private.friend_requests as r where private.request_alive(r)
)
select (select count(*) from private.friendships) as amizades,
  (select count(*) from vivos where not calado and origin = 'CODE') as pelo_codigo,
  (select count(*) from vivos where not calado and origin = 'NICKNAME') as pelo_apelido,
  (select count(*) from vivos where not calado and origin = 'INVITE') as da_sala_por_link,
  (select count(*) from vivos where not calado and origin = 'QUEUE') as da_busca,
  (select count(*) from vivos where calado) as recusados_ou_surdos,
  (select count(*) from private.barred) as bloqueios,
  (select count(*) from private.friend_invites as i where i.sent_at > private.invite_cutoff()) as convites_de_hoje,
  (select count(*) from private.friend_invites as i where i.sent_at > private.invite_cutoff() and i.accepted_at is not null) as convites_aceitos,
  count(*) filter (where p.doors_at is not null) as responderam_a_primeira_visita,
  count(*) filter (where p.by_nickname) as achar_pelo_apelido,
  count(*) filter (where p.from_queue) as pedidos_da_busca
from private.profiles as p;

-- 5. O ranking (§8 da progressão): quantas contas responderam à primeira visita, quantas aparecem e quantas o painel tirou.
select count(*) filter (where p.rank_asked_at is not null) as responderam, count(*) filter (where private.on_ranking(p.account)) as aparecem,
  count(*) filter (where p.rank_out_at is not null) as tiradas, (select count(*) from private.banned_nicknames) as apelidos_proibidos
from private.profiles as p;

-- 6. Cada semana fechada: quantas contas jogaram, se abriu, quantos lugares do pódio saíram e quantos já foram vistos.
select w.week as semana, w.played as jogaram, w.opened as abriu, count(p.place) as lugares, count(p.seen_at) as vistos
from private.rank_weeks as w left join private.podiums as p on p.week = w.week
group by w.week order by w.week desc;
