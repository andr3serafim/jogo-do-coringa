-- Duas perguntas sobre o jogo, que só devolvem totais. No editor SQL do Supabase, selecione uma e rode: com as duas juntas, só aparece a última.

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
