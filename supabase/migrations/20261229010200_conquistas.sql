-- Conquistas (progressão, E4). Nada do que a pessoa já fez é guardado: conta-se na hora, em cima dos recibos, do extrato de XP e das Cartas do dia.
-- O nome, a frase e a figura de cada uma moram na web; aqui, só o que ela pede e o que paga. A linha paga em `wallet_log` é a prova da conquista:
-- a conta pode cair depois, e ela fica.

-- A fonte da conquista é `conquista:<id>:<grau>`, com os guizos, e `conquista:<id>:<grau>:<item>`, com o item. O `id` e a ordem dos graus nunca mudam.
alter table private.wallet_log
  drop constraint wallet_log_reason_check,
  add constraint wallet_log_reason_check check (reason in ('GAME', 'LEVEL', 'CARD', 'GIFT', 'ACHIEVEMENT')),
  -- O que deu a conquista: `partida:<sala>:<número>`, também no treino, ou `carta:<n>`. Nula: nada a deu na hora, porque já estava cumprida ao
  -- ligar, a meta baixou, o item veio depois ou o catálogo foi consertado.
  add column cause text check (length(cause) between 1 and 100);

-- Tudo nasce desligado.
insert into private.game_values (key, since, value) values
  ('achievements_on', '-infinity', '0'),
  -- Porcentagens da vida inicial da partida.
  ('achievement_rules', '-infinity', '{"por-um-fio": 10, "virada-de-mesa": 50, "ultima-gargalhada": 25}'),
  -- Na ordem da tela. Cada grau é `{ "goal", "medal", "coins", "items" }`: a cor fica escrita, para um prêmio mudar sem mudar a cor de quem já tem.
  ('achievements', '-infinity', '[
    {"id": "estreia", "steps": [{"goal": 1, "medal": "bronze", "coins": 10}]},
    {"id": "primeiro-riso", "steps": [{"goal": 1, "medal": "bronze", "coins": 15}]},
    {"id": "roupa-nova", "steps": [{"goal": 1, "medal": "bronze", "coins": 5}]},
    {"id": "me-da-outra", "steps": [{"goal": 1, "medal": "bronze", "coins": 5}]},
    {"id": "achei-alguem", "steps": [{"goal": 1, "medal": "bronze", "coins": 10}]},
    {"id": "aquecimento", "steps": [{"goal": 1, "medal": "bronze", "coins": 5}]},
    {"id": "treino-puxado", "steps": [{"goal": 1, "medal": "bronze", "coins": 10}]},
    {"id": "domador-de-robos", "steps": [{"goal": 1, "medal": "bronze", "coins": 20}]},
    {"id": "fregues-da-feira", "steps": [
      {"goal": 10, "medal": "bronze", "coins": 15}, {"goal": 50, "medal": "prata", "coins": 40}, {"goal": 200, "medal": "ouro", "coins": 100}]},
    {"id": "riso-solto", "steps": [
      {"goal": 5, "medal": "bronze", "coins": 15}, {"goal": 25, "medal": "prata", "coins": 40},
      {"goal": 100, "medal": "ouro", "coins": 100, "items": {"titulo-cem-risos": 1}}]},
    {"id": "embalo", "steps": [
      {"goal": 3, "medal": "bronze", "coins": 20}, {"goal": 5, "medal": "prata", "coins": 40}, {"goal": 8, "medal": "ouro", "coins": 75}]},
    {"id": "roda-grande", "steps": [
      {"goal": 3, "medal": "bronze", "coins": 15}, {"goal": 10, "medal": "prata", "coins": 40},
      {"goal": 30, "medal": "ouro", "coins": 100, "items": {"titulo-dono-da-roda": 1}}]},
    {"id": "tres-tamanhos", "steps": [{"goal": 3, "medal": "prata", "coins": 25}]},
    {"id": "quatro-na-mesa", "steps": [
      {"goal": 1, "medal": "bronze", "coins": 5}, {"goal": 25, "medal": "prata", "coins": 25}, {"goal": 100, "medal": "ouro", "coins": 60}]},
    {"id": "mao-leve", "steps": [
      {"goal": 10, "medal": "bronze", "coins": 5}, {"goal": 100, "medal": "prata", "coins": 25}, {"goal": 500, "medal": "ouro", "coins": 60}]},
    {"id": "armadilheiro", "steps": [
      {"goal": 5, "medal": "bronze", "coins": 5}, {"goal": 50, "medal": "prata", "coins": 25}, {"goal": 200, "medal": "ouro", "coins": 60}]},
    {"id": "de-volta-a-mesa", "steps": [
      {"goal": 1, "medal": "bronze", "coins": 5}, {"goal": 20, "medal": "prata", "coins": 25}, {"goal": 80, "medal": "ouro", "coins": 60}]},
    {"id": "troco-a-mais", "steps": [
      {"goal": 1, "medal": "bronze", "coins": 5}, {"goal": 40, "medal": "prata", "coins": 25}, {"goal": 160, "medal": "ouro", "coins": 60}]},
    {"id": "terra-arrasada", "steps": [{"goal": 1, "medal": "bronze", "coins": 20}]},
    {"id": "muralha", "steps": [{"goal": 1, "medal": "bronze", "coins": 20}]},
    {"id": "com-tudo", "steps": [{"goal": 1, "medal": "bronze", "coins": 20}]},
    {"id": "espelho-espelho-meu", "steps": [{"goal": 1, "medal": "prata", "coins": 30}]},
    {"id": "roubo-do-seculo", "steps": [{"goal": 1, "medal": "prata", "coins": 30}]},
    {"id": "quinta-igual", "steps": [{"goal": 1, "medal": "bronze", "coins": 20}]},
    {"id": "guardiao-do-mausoleu", "steps": [{"goal": 1, "medal": "prata", "coins": 30}]},
    {"id": "por-um-fio", "steps": [{"goal": 1, "medal": "prata", "coins": 30}]},
    {"id": "virada-de-mesa", "steps": [{"goal": 1, "medal": "prata", "coins": 40}]},
    {"id": "juizo-final", "steps": [{"goal": 1, "medal": "ouro", "coins": 75, "items": {"titulo-arauto-do-juizo": 1}}]},
    {"id": "ultima-gargalhada", "secret": true, "steps": [{"goal": 1, "medal": "ouro", "coins": 100, "items": {"titulo-quem-ri-por-ultimo": 1}}]},
    {"id": "dois-raios", "secret": true, "steps": [{"goal": 1, "medal": "prata", "coins": 40}]},
    {"id": "da-casa", "steps": [
      {"goal": 7, "medal": "bronze", "coins": 10}, {"goal": 30, "medal": "prata", "coins": 30}, {"goal": 100, "medal": "ouro", "coins": 75}]}
  ]');

-- Uma porcentagem de `achievement_rules`. Faltando é erro: senão ninguém mais ganharia aquela, e nada avisaria.
create function private.achievement_rule(id text) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  percent integer := (private.table_of('achievement_rules') ->> achievement_rule.id)::integer;
begin
  if percent is null then
    raise exception 'falta % em achievement_rules', achievement_rule.id using errcode = 'data_exception';
  end if;
  return percent;
end $$;

-- Quanto a conta já fez de cada uma. `best` decide a medalha; `current` é o que a barra mostra. Só diferem no Embalo: a maior sequência e a de agora.
-- Uma partida conta (`counts`) se foi até o fim e valeu algum XP. O recibo de antes de um feito existir não o traz: o que falta vale zero.
create function private.achievement_counts(player uuid) returns table (id text, best integer, current integer)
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
  cards as (select count(*) as turned from private.wallet_log as w where w.account = achievement_counts.player and w.reason = 'CARD')
  select c.id, coalesce(c.best, 0)::integer, coalesce(c.current, c.best, 0)::integer
  from totals as t, streak as s, training as b, cards as d, lateral (values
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
    ('da-casa', d.turned, null)
  ) as c (id, best, current)
$$;

-- A de antes, mais a causa. Um parâmetro novo cria outra função em vez de trocar a antiga, e a chamada sem ele ficaria ambígua: sai a antiga antes.
drop function private.deliver(uuid, text, text, integer, jsonb);
create function private.deliver(
  player uuid, source text, reason text, coins integer, items jsonb default '{}', cause text default null
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  moment timestamptz := date_trunc('milliseconds', clock_timestamp());
begin
  if deliver.coins = 0 and deliver.items = '{}' then
    return false;
  end if;
  insert into private.wallet_log (account, source, reason, coins, items, cause, day, at)
  values (player, deliver.source, deliver.reason, deliver.coins, deliver.items, deliver.cause, private.game_day(moment), moment)
  -- Só a chave da fonte: duas Cartas no mesmo dia seguem sendo erro.
  on conflict on constraint wallet_log_pkey do nothing;
  return found;
end $$;

-- Só com o XP e os guizos ligados também: sem eles não há o que contar nem o que pagar.
create function private.achievements_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.value_of('xp_on') = '1' and private.value_of('coins_on') = '1' and private.value_of('achievements_on') = '1', false
  )
$$;

-- O catálogo. Faltando ou vazio é erro: senão pareceria que não há conquistas.
create function private.achievement_catalog() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  catalog jsonb := private.value_of('achievements');
begin
  if jsonb_typeof(catalog) is distinct from 'array' or catalog = '[]' then
    raise exception 'valor achievements inválido' using errcode = 'data_exception';
  end if;
  return catalog;
end $$;

-- Paga todo grau que a conta já alcançou; o que já foi pago é ignorado. Quem chama já travou o perfil, e chama duas vezes: antes do que vai
-- acontecer, sem causa, para as antigas não parecerem dele, e depois, com a causa. Se falhar, nada entra, quem chamou segue, e a próxima pergunta
-- tenta de novo.
create function private.apply_achievements(player uuid, cause text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  step record;
  item record;
begin
  if not private.achievements_open() then
    return;
  end if;
  for step in
    select 'conquista:' || (a.entry ->> 'id') || ':' || s.place as source, (s.step ->> 'goal')::integer as goal,
      (s.step ->> 'coins')::integer as coins, coalesce(s.step -> 'items', '{}') as items, c.best
    from jsonb_array_elements(private.achievement_catalog()) with ordinality as a (entry, place)
    left join lateral jsonb_array_elements(a.entry -> 'steps') with ordinality as s (step, place) on true
    left join private.achievement_counts(player) as c on c.id = a.entry ->> 'id'
    order by a.place, s.place
  loop
    -- Sem guizos não haveria linha, e sem ela a conquista não teria prova. O que falta é nulo, e também cai aqui.
    if (step.goal > 0 and step.coins > 0 and step.best is not null) is not true then
      raise exception 'valor achievements inválido' using errcode = 'data_exception';
    end if;
    if step.best >= step.goal then
      perform private.deliver(player, step.source, 'ACHIEVEMENT', step.coins, cause => apply_achievements.cause);
      for item in select e.key as name, e.value::integer as amount from jsonb_each_text(step.items) as e loop
        perform private.deliver(
          player, step.source || ':' || item.name, 'ACHIEVEMENT', 0, jsonb_build_object(item.name, item.amount), apply_achievements.cause
        );
      end loop;
    end if;
  end loop;
exception when others then
  raise warning 'conquistas pendentes: %', sqlstate;
end $$;

-- A de antes, mais as conquistas: as que já estavam cumpridas, e depois as de cada recibo.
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
end $$;

-- A de antes, mais as conquistas do treino.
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
      perform private.apply_achievements(player);
      gain := private.write_xp(player, 'treino:' || id, 1, now(), 'TRAINING', 'TRAINING', full_xp, gain);
      perform private.apply_achievements(player, 'partida:treino:' || id || ':1');
    else
      gain := 0;
    end if;
  end if;
  if profile.account is not null then
    perform private.apply_prizes(player);
  end if;
  return jsonb_build_object('xp', gain);
end $$;

-- As medalhas pagas de uma conta, uma por grau: o item, que o extrato guarda numa linha própria, volta para junto dos guizos. Com `cause`, só o
-- que ela deu; nula, todas.
create function private.medals_of(player uuid, cause text) returns table (id text, step integer, coins integer, items jsonb, at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.step, (m.prize ->> 'coins')::integer, m.prize -> 'items', m.at
  from (
    select split_part(w.source, ':', 2) as id, split_part(w.source, ':', 3)::integer as step, min(w.at) as at,
      private.sum_prizes(array_agg(jsonb_build_object('coins', w.coins, 'items', w.items))) as prize
    from private.wallet_log as w
    where w.account = medals_of.player and w.reason = 'ACHIEVEMENT' and (medals_of.cause is null or w.cause = medals_of.cause)
    group by 1, 2
  ) as m
$$;

-- As medalhas que uma partida ou uma carta deu, a de maior prêmio primeiro; vazia se nenhuma ou com as conquistas desligadas. Um catálogo estragado
-- só tira a cor: quem pergunta pelo progresso não fica sem resposta.
create function private.won_by(player uuid, cause text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', m.id, 'step', m.step, 'coins', m.coins, 'items', m.items,
        'medal', jsonb_path_query_first(
          private.value_of('achievements'), '$[*] ? (@.id == $id).steps[$at].medal', jsonb_build_object('id', m.id, 'at', m.step - 1), true
        )
      )
      order by m.coins desc, m.id
    ),
    '[]'
  )
  from private.medals_of(won_by.player, won_by.cause) as m
  -- Sem causa viriam todas.
  where won_by.cause is not null and private.achievements_open()
$$;

-- A de antes, mais as medalhas que a partida deu.
create or replace function private.game_json(line private.xp_log) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', case when line.pool <> 'TRAINING' then split_part(line.source, '-', 1) end,
    'gameNo', line.game_no,
    'endedAt', line.ended_at,
    'appliedAt', line.applied_at,
    'reason', line.reason,
    'pool', line.pool,
    'fullXp', line.full_xp,
    'xp', line.xp,
    'levelBefore', line.level_before,
    'levelAfter', line.level_after,
    'coins', coalesce(
      (select w.coins from private.wallet_log as w where w.account = line.account and w.source = 'partida:' || line.source || ':' || line.game_no), 0
    ),
    'prize', private.prize_of_line(line),
    'achievements', private.won_by(line.account, 'partida:' || line.source || ':' || line.game_no)
  )
$$;

-- A de antes, mais se há conquistas.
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

-- A de antes, mais de que conquista é cada movimento. A causa, que tem a sala, fica aqui dentro.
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
          -- Na mesma hora, a conquista e o nível ficam acima da partida ou da carta que os deu, e o nível mais alto primeiro.
          row_number() over (order by w.at desc, w.reason in ('GAME', 'CARD'), k.level desc, w.source) as place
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
    'worth', jsonb_build_object(
      'win', private.number_of('coins_win'), 'hp', private.number_of('coins_hp'), 'loss', private.number_of('coins_loss')
    ),
    'nextLevel', jsonb_build_object('level', next_level) || private.level_prize(next_level)
  );
end $$;

-- Todas, na ordem do catálogo. Nula: desligadas, ou a conta já não existe. A secreta por ganhar só diz que existe. O grau ganho mostra o que
-- pagou, e o por ganhar, o que paga hoje. `have` pode ficar abaixo de um grau já ganho. Sem catálogo ou sem uma
-- porcentagem é erro, e não nula; um grau torto no meio dele sai como está, e quem avisa é a entrega.
create function private.my_achievements() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  perform private.apply_pending(player);
  if not private.achievements_open() or not exists (select from private.profiles as p where p.account = player) then
    return null;
  end if;
  return (
    with paid as materialized (select m.* from private.medals_of(player, null) as m)
    select jsonb_agg(
      case
        when a.entry -> 'secret' = 'true' and not exists (select from paid as p where p.id = a.entry ->> 'id') then '{"secret": true}'
        else jsonb_build_object(
          'id', a.entry ->> 'id', 'secret', coalesce(a.entry -> 'secret', 'false'), 'have', least(c.current, s.top), 'steps', s.steps
        )
      end
      order by a.place
    )
    from jsonb_array_elements(private.achievement_catalog()) with ordinality as a (entry, place)
    left join private.achievement_counts(player) as c on c.id = a.entry ->> 'id'
    cross join lateral (
      select max((g.step ->> 'goal')::integer) as top,
        jsonb_agg(
          jsonb_build_object(
            'goal', g.step -> 'goal', 'medal', g.step -> 'medal', 'coins', coalesce(to_jsonb(p.coins), g.step -> 'coins'),
            'items', coalesce(p.items, g.step -> 'items', '{}'), 'at', p.at
          )
          order by g.place
        ) as steps
      from jsonb_array_elements(a.entry -> 'steps') with ordinality as g (step, place)
      left join paid as p on p.id = a.entry ->> 'id' and p.step = g.place
    ) as s
  );
end $$;

-- A de antes, mais as conquistas que a carta deu; a resposta repetida as traz de novo.
create or replace function private.turn_card(card integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  profile private.profiles;
  wanted text := 'carta:' || turn_card.card;
  state jsonb;
  prize jsonb;
begin
  profile := private.lock_profile(player);
  if profile.account is not null then
    state := private.card_state(player);
    if (state ->> 'open')::boolean and turn_card.card = (state ->> 'turned')::integer + 1 then
      perform private.apply_achievements(player);
      prize := private.card_prize(turn_card.card);
      if not private.deliver(player, wanted, 'CARD', (prize ->> 'coins')::integer, prize -> 'items') then
        raise exception 'carta sem prêmio' using errcode = 'data_exception';
      end if;
      perform private.apply_achievements(player, wanted);
    end if;
  end if;
  return jsonb_build_object(
    'card', (
      select jsonb_build_object('number', turn_card.card, 'coins', w.coins, 'items', w.items) from private.wallet_log as w
      where w.account = player and w.source = wanted
    ),
    'achievements', private.won_by(player, wanted),
    'wallet', private.my_wallet()
  );
end $$;

create function public.my_achievements() returns jsonb
language sql security invoker set search_path = '' as $$ select private.my_achievements() $$;

revoke all on function
  private.achievement_rule(text), private.achievement_counts(uuid), private.achievements_open(), private.achievement_catalog(),
  private.apply_achievements(uuid, text), private.deliver(uuid, text, text, integer, jsonb, text), private.medals_of(uuid, text),
  private.won_by(uuid, text), private.my_achievements(), public.my_achievements()
from public, anon, authenticated, service_role;
grant execute on function private.my_achievements(), public.my_achievements() to authenticated;
