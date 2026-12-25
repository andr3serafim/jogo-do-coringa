-- O registro oficial das partidas online (progressão, E1): um recibo por conta e por partida, gravado só pelo servidor do jogo. Guarda o fato, e
-- não o prêmio. A tabela mora fora da API porque traz a conta do adversário: nem o dono a lê. Excluir a conta apaga os recibos dela, e os de
-- quem jogou com ela ficam sem apontar para ninguém.
create table private.receipts (
  account uuid not null references auth.users (id) on delete cascade,
  -- O código e o instante de criação: o mesmo código pode ser sorteado de novo.
  room text not null check (length(room) between 1 and 40),
  game_no integer not null check (game_no > 0),
  opponent uuid references auth.users (id) on delete set null,
  -- Decidido no fim da partida: não muda se a conta do adversário for excluída depois.
  against_guest boolean not null,
  origin text not null check (origin in ('INVITE', 'QUEUE')),
  hp integer not null check (hp > 0),
  result text not null check (result in ('WIN', 'LOSS', 'NONE')),
  cause text not null check (cause in ('NORMAL', 'CONCEDE', 'RECONNECT_TIMEOUT', 'AFK', 'ABANDONED')),
  final_blow text check (final_blow in ('ATTACK', 'ABSOLUTE_ATTACK', 'REFLECT', 'EXODIA')),
  hp_left integer not null check (hp_left >= 0),
  left_by text check (left_by in ('SELF', 'OPPONENT')),
  rounds integer not null check (rounds >= 0),
  -- Do relógio do servidor do jogo. `received_at` é do banco: o recibo pode chegar dias depois.
  started_at timestamptz not null,
  ended_at timestamptz not null,
  received_at timestamptz not null default now(),
  rules_version integer not null check (rules_version > 0),
  look jsonb check (jsonb_typeof(look) = 'object' and octet_length(look::text) <= 1024),
  feats jsonb not null check (jsonb_typeof(feats) = 'object' and octet_length(feats::text) <= 4096),
  primary key (account, room, game_no)
);
create index receipts_opponent_idx on private.receipts (opponent);

alter table private.receipts enable row level security;
revoke all on private.receipts from public, anon, authenticated, service_role;

-- Repetir não duplica. Conta que não existe mais não é erro: o recibo dela não tem dono. Mudou o recibo: aceite também o formato de antes, que
-- pode esperar até 7 dias no servidor do jogo.
create function private.save_receipt(receipt jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  player uuid := (receipt ->> 'account')::uuid;
  rival uuid := (receipt ->> 'opponent')::uuid;
begin
  if not exists (select from auth.users where id = player) then
    return;
  end if;
  insert into private.receipts (
    account, room, game_no, opponent, against_guest, origin, hp, result, cause, final_blow, hp_left, left_by, rounds, started_at, ended_at,
    rules_version, look, feats
  ) values (
    player,
    receipt ->> 'room',
    (receipt ->> 'gameNo')::integer,
    (select id from auth.users where id = rival),
    rival is null,
    receipt ->> 'origin',
    (receipt ->> 'hp')::integer,
    receipt ->> 'result',
    receipt ->> 'cause',
    receipt ->> 'finalBlow',
    (receipt ->> 'hpLeft')::integer,
    receipt ->> 'leftBy',
    (receipt ->> 'rounds')::integer,
    to_timestamp((receipt ->> 'startedAt')::numeric / 1000),
    to_timestamp((receipt ->> 'endedAt')::numeric / 1000),
    (receipt ->> 'rulesVersion')::integer,
    nullif(receipt -> 'look', 'null'::jsonb),
    receipt -> 'feats'
  )
  on conflict (account, room, game_no) do nothing;
end $$;
revoke all on function private.save_receipt(jsonb) from public, anon, authenticated;

create function public.record_receipt(receipt jsonb) returns void
language sql security invoker set search_path = '' as $$ select private.save_receipt(receipt) $$;
revoke all on function public.record_receipt(jsonb) from public, anon, authenticated;

-- A chave secreta do servidor do jogo entra como `service_role`.
grant usage on schema private to service_role;
grant execute on function private.save_receipt(jsonb), public.record_receipt(jsonb) to service_role;
