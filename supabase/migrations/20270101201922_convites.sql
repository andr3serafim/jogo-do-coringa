-- O convite para uma partida (progressão, E6, Entrega 3) e dois acertos nos amigos: quem é desbloqueado deixa também de estar recusado, e o título que só
-- uma conquista secreta dá não a entrega no perfil. O servidor do jogo não sabe do convite: a sala é a de sempre, por link, e quem confere se ela ainda
-- está aberta é a web.

-- Um convite por pessoa em cada amizade: o novo toma o lugar do anterior, com outro id. Acaba junto com a amizade, e por isso `sender` não aponta para
-- `auth.users`: com as duas referências, convidar e excluir a conta ao mesmo tempo esperariam um pelo outro.
create table private.friend_invites (
  id uuid not null unique default gen_random_uuid(),
  friendship uuid not null references private.friendships (id) on delete cascade,
  sender uuid not null,
  room text not null,
  -- O apelido de quem convidou, na hora: é por ele que a web confere que a sala daquele código ainda é esta.
  host text not null,
  hp integer not null,
  sent_at timestamptz not null default now(),
  accepted_at timestamptz,
  -- "Agora não", de quem recebeu. Quem mandou nunca fica sabendo.
  declined_at timestamptz,
  -- Quem mandou já viu que o amigo chegou.
  seen_at timestamptz,
  constraint friend_invites_pkey primary key (friendship, sender)
);
alter table private.friend_invites enable row level security;
revoke all on private.friend_invites from public, anon, authenticated, service_role;

-- As horas que um convite vale: as mesmas que a sala espera.
insert into private.game_values (key, since, value) values ('friend_invite_hours', '-infinity', '24');

-- Desta hora para trás, um convite venceu.
create function private.invite_cutoff() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select now() - make_interval(hours => private.number_of('friend_invite_hours'))
$$;

-- O que há de novo para o Início e para o aviso: os pedidos, os convites que esperam resposta e os que a pessoa mandou. É perguntada muitas vezes. O
-- convite vencido, de qualquer conta, sai aqui, sem esperar por ninguém.
create or replace function private.friend_news() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  delete from private.friend_invites as i where i.id in (
    select x.id from private.friend_invites as x where x.sent_at <= private.invite_cutoff() for update skip locked
  );
  return jsonb_build_object(
    'requests', (select count(*) from private.friend_requests as r where r.target = player and private.request_shown(r)),
    'invites', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('id', i.id, 'friend', f.id, 'room', i.room, 'host', i.host, 'hp', i.hp, 'at', i.sent_at) || (private.seat_card(f.other) - 'title')
          order by i.sent_at desc, i.id
        ), '[]'
      )
      from private.friends_of(player) as f join private.friend_invites as i on i.friendship = f.id and i.sender = f.other
      where i.accepted_at is null and i.declined_at is null and i.sent_at > private.invite_cutoff()
    ),
    'mine', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', i.id, 'friend', f.id, 'room', i.room, 'hp', i.hp, 'at', i.sent_at, 'accepted', i.accepted_at is not null, 'seen', i.seen_at is not null
          ) || (private.seat_card(f.other) - 'title')
          order by i.sent_at desc, i.id
        ), '[]'
      )
      from private.friends_of(player) as f join private.friend_invites as i on i.friendship = f.id and i.sender = player
      where i.sent_at > private.invite_cutoff()
    )
  );
end $$;

-- O que toda função do convite devolve: o que aconteceu e as novidades como ficaram.
create function private.invites_answer(outcome text) returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object('result', invites_answer.outcome, 'news', private.friend_news())
$$;

-- Avisa um amigo de que há uma sala à espera dele. Sem amizade, `GONE`, tenha ela acabado por remoção ou por bloqueio.
create function private.invite_friend(friendship uuid, room text, hp integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  if (invite_friend.room ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$' and invite_friend.hp between 1 and 1000) is not true then
    raise exception 'convite sem sala ou sem vida' using errcode = '22023';
  end if;
  -- Presa até o fim: removida no mesmo instante, ou o convite sai junto com ela, ou já não há a quem convidar.
  perform from private.friendships as f where f.id = invite_friend.friendship and player in (f.low, f.high) for key share;
  if not found then
    return private.invites_answer('GONE');
  end if;
  insert into private.friend_invites (friendship, sender, room, host, hp)
  values (invite_friend.friendship, player, invite_friend.room, private.nickname_of(player), invite_friend.hp)
  on conflict on constraint friend_invites_pkey do update
  set id = excluded.id, room = excluded.room, host = excluded.host, hp = excluded.hp, sent_at = excluded.sent_at,
    accepted_at = null, declined_at = null, seen_at = null;
  return private.invites_answer('SENT');
end $$;

-- Quem recebeu já está na sala. Vale também depois de "Agora não": a pessoa mudou de ideia. Repetir diz o mesmo.
create function private.accept_invite(invite uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  update private.friend_invites as i set accepted_at = coalesce(i.accepted_at, now()) from private.friends_of(player) as f
  where i.id = accept_invite.invite and i.friendship = f.id and i.sender = f.other and i.sent_at > private.invite_cutoff();
  return private.invites_answer(case when found then 'OK' else 'GONE' end);
end $$;

-- De quem recebeu, "Agora não"; de quem mandou, já viu que o amigo chegou. Um não muda o que o outro vê.
create function private.dismiss_invite(invite uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  update private.friend_invites as i
  set declined_at = case when i.sender = player then i.declined_at else coalesce(i.declined_at, now()) end,
    seen_at = case when i.sender = player then coalesce(i.seen_at, now()) else i.seen_at end
  from private.friends_of(player) as f where i.id = dismiss_invite.invite and i.friendship = f.id;
  return private.invites_answer('OK');
end $$;

create function private.undo_invite(invite uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
begin
  if not private.friends_open() then
    return null;
  end if;
  delete from private.friend_invites as i where i.id = undo_invite.invite and i.sender = player;
  return private.invites_answer('OK');
end $$;

-- Desbloquear esquece também a recusa, e nada muda para o outro, que sempre leu "enviado": o pedido dele que ainda vive volta à lista, e um novo chega.
create or replace function private.unbar(id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid;
begin
  if not private.friends_open() then
    return null;
  end if;
  other := private.other_of(player, unbar.id);
  if other is not null then
    perform private.lock_pair(player, other);
    delete from private.barred as b where b.account = player and b.id = unbar.id;
    if found then
      update private.friend_requests as r set refused_at = null, muted = false where r.sender = other and r.target = player;
    end if;
  end if;
  return private.friends_answer('OK');
end $$;

-- O que só as conquistas secretas que `player` não ganhou dão: visto com outra pessoa, contaria qual delas ela ganhou.
create function private.secret_items(player uuid) returns table (item text)
language sql stable security definer set search_path = '' as $$
  select k.item from jsonb_array_elements(private.achievement_catalog()) as a (entry)
  cross join lateral jsonb_array_elements(a.entry -> 'steps') as s (step)
  cross join lateral jsonb_object_keys(coalesce(s.step -> 'items', '{}')) as k (item)
  where a.entry -> 'secret' = 'true' and not exists (select from private.medals_of(secret_items.player, null) as m where m.id = a.entry ->> 'id')
$$;

-- A de antes, sem esses itens na coleção do amigo. O que ele está usando continua à vista: todo oponente já o vê na abertura da partida.
create or replace function private.friend_profile(friendship uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := private.me();
  other uuid := player;
begin
  if not private.friends_open() then
    return null;
  end if;
  if friend_profile.friendship is not null then
    other := (select f.other from private.friends_of(player) as f where f.id = friend_profile.friendship);
    if other is null then
      return '{"result": "GONE"}';
    end if;
  end if;
  return jsonb_build_object(
    'result', 'OK',
    'worn', private.worn(other),
    'look', (
      select case when jsonb_typeof(l.look -> 'deck') = 'string' and jsonb_typeof(l.look -> 'race') = 'string'
        and char_length(l.look ->> 'deck') <= 40 and char_length(l.look ->> 'race') <= 40
      then jsonb_build_object('deck', l.look -> 'deck', 'race', l.look -> 'race') end
      from (select u.raw_user_meta_data -> 'coringa_look' as look from auth.users as u where u.id = other) as l
    ),
    -- A vitória porque o outro saiu não conta.
    'wins', (select count(*) from private.receipts as r where r.account = other and r.result = 'WIN' and r.left_by is null),
    'items', (
      select coalesce(jsonb_agg(i.item order by i.item collate "C"), '[]')
      from (
        select e.key as item from private.wallet_log as w cross join lateral jsonb_each_text(w.items) as e
        where w.account = other and e.key ~ '^(moldura|titulo)-'
          and (other = player or e.key not in (select s.item from private.secret_items(player) as s))
        group by e.key having sum(e.value::integer) > 0
      ) as i
    ),
    'medals', case when private.achievements_open() then (select count(*) from private.medals_of(other, null)) end,
    'achievements', case when private.achievements_open() then private.medals_seen(player, other) end
  ) || private.person(other);
end $$;

create function public.invite_friend(friendship uuid, room text, hp integer) returns jsonb
language sql security invoker set search_path = '' as $$ select private.invite_friend(friendship, room, hp) $$;
create function public.accept_invite(invite uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.accept_invite(invite) $$;
create function public.dismiss_invite(invite uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.dismiss_invite(invite) $$;
create function public.undo_invite(invite uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.undo_invite(invite) $$;

revoke all on function
  private.invite_cutoff(), private.invites_answer(text), private.secret_items(uuid),
  private.invite_friend(uuid, text, integer), private.accept_invite(uuid), private.dismiss_invite(uuid), private.undo_invite(uuid),
  public.invite_friend(uuid, text, integer), public.accept_invite(uuid), public.dismiss_invite(uuid), public.undo_invite(uuid)
from public, anon, authenticated, service_role;
grant execute on function
  private.invite_friend(uuid, text, integer), private.accept_invite(uuid), private.dismiss_invite(uuid), private.undo_invite(uuid),
  public.invite_friend(uuid, text, integer), public.accept_invite(uuid), public.dismiss_invite(uuid), public.undo_invite(uuid)
to authenticated;
