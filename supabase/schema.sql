-- ============================================================================
-- Ballentine's Tavern — esquema Supabase (idempotente: se puede re-ejecutar)
-- Pegar completo en SQL Editor > New query > Run.
-- ============================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- Tablas ----------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 32),
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  pace text not null default 'directo' check (pace in ('directo','asincrono')),
  config jsonb not null default '{}'::jsonb,
  status text not null default 'activa' check (status in ('activa','finalizada')),
  turn_state text not null default 'idle' check (turn_state in ('idle','awaiting_ai')),
  turn_seq integer not null default 0,
  round_no integer not null default 1,
  lock_holder uuid references auth.users(id) on delete set null,
  lock_expires timestamptz,
  failed_players uuid[] not null default '{}',
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  role text not null default 'player' check (role in ('host','player','spectator')),
  has_key boolean not null default false,
  typing_until timestamptz,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Secretos de personaje: solo visibles para su dueño (RLS).
create table if not exists public.character_secrets (
  character_id uuid primary key references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  secret text not null default ''
);

create table if not exists public.campaign_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  channel text not null default 'ic' check (channel in ('ic','ooc')),
  role text not null default 'player' check (role in ('player','narrator','system')),
  kind text not null default 'msg' check (kind in ('msg','summary','system','roll')),
  text text not null check (char_length(text) <= 12000),
  visibility text not null default 'public' check (visibility in ('public','private')),
  recipient_id uuid references auth.users(id) on delete cascade,
  chapter integer not null default 1,
  meta jsonb,
  created_at timestamptz not null default now()
);
alter table public.campaign_messages add column if not exists meta jsonb;

create table if not exists public.round_actions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  round_no integer not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  text text not null check (char_length(text) <= 4000),
  ready boolean not null default true,
  created_at timestamptz not null default now(),
  unique (room_id, round_no, user_id)
);

create table if not exists public.world_entities (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  kind text not null check (kind in ('npc','lugar','objeto','faccion','hilo')),
  name text not null,
  summary text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.story_clocks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null,
  kind text not null default 'peligro' check (kind in ('peligro','progreso')),
  segments integer not null default 6 check (segments between 3 and 12),
  filled integer not null default 0 check (filled >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.dice_rolls (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.scene_assets (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('retrato','escena')),
  caption text not null default '',
  data_url text not null check (char_length(data_url) <= 400000),
  created_at timestamptz not null default now()
);

-- ---------- Índices ---------------------------------------------------------
create index if not exists idx_msgs_room_time on public.campaign_messages (room_id, created_at);
create index if not exists idx_msgs_recipient on public.campaign_messages (recipient_id) where recipient_id is not null;
create index if not exists idx_players_user on public.room_players (user_id);
create index if not exists idx_actions_round on public.round_actions (room_id, round_no);
create index if not exists idx_rolls_room on public.dice_rolls (room_id, created_at);
create index if not exists idx_chars_room on public.characters (room_id);
create index if not exists idx_entities_room on public.world_entities (room_id);
create index if not exists idx_clocks_room on public.story_clocks (room_id);

-- ---------- Helpers ---------------------------------------------------------
create or replace function public.is_room_member(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_players where room_id = p_room and user_id = auth.uid());
$$;

create or replace function public.is_room_host(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rooms where id = p_room and host_id = auth.uid());
$$;

create or replace function public.is_active_player(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_players where room_id = p_room and user_id = auth.uid() and role <> 'spectator');
$$;

create or replace function public.is_lock_holder(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.rooms where id = p_room and lock_holder = auth.uid() and lock_expires > now());
$$;

-- ---------- RPC: salas ------------------------------------------------------
create or replace function public.create_room(p_name text, p_pace text, p_config jsonb, p_nickname text)
returns public.rooms language plpgsql security definer set search_path = public, extensions as $$
declare
  v_code text;
  v_room public.rooms;
  v_try int := 0;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  loop
    v_code := upper(substr(translate(encode(extensions.gen_random_bytes(6), 'base64'), '+/=OIl01', 'ABCDEFGH'), 1, 5));
    exit when not exists (select 1 from public.rooms where code = v_code);
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'No se pudo generar un código único'; end if;
  end loop;
  insert into public.rooms (code, host_id, name, pace, config)
  values (v_code, auth.uid(), left(p_name, 80), coalesce(p_pace, 'directo'), coalesce(p_config, '{}'::jsonb))
  returning * into v_room;
  insert into public.room_players (room_id, user_id, nickname, role) values (v_room.id, auth.uid(), left(p_nickname, 32), 'host');
  return v_room;
end $$;

create or replace function public.join_room(p_code text, p_nickname text, p_spectator boolean default false)
returns public.rooms language plpgsql security definer set search_path = public, extensions as $$
declare v_room public.rooms;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into v_room from public.rooms where code = upper(trim(p_code)) and status = 'activa';
  if not found then raise exception 'Sala no encontrada'; end if;
  insert into public.room_players (room_id, user_id, nickname, role)
  values (v_room.id, auth.uid(), left(p_nickname, 32), case when p_spectator then 'spectator' else 'player' end)
  on conflict (room_id, user_id) do update set nickname = excluded.nickname;
  return v_room;
end $$;

-- ---------- RPC: Turn Lock atómico -----------------------------------------
-- Pide el turno de IA (pasa a awaiting_ai y limpia fallos). Cualquier jugador activo.
create or replace function public.request_ai_turn(p_room uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.rooms;
begin
  if not public.is_active_player(p_room) then raise exception 'Sin permiso'; end if;
  select * into r from public.rooms where id = p_room for update;
  if r.turn_state = 'awaiting_ai' and r.lock_holder is not null and r.lock_expires > now() then
    return jsonb_build_object('requested', false, 'seq', r.turn_seq, 'reason', 'busy');
  end if;
  update public.rooms set turn_state = 'awaiting_ai', failed_players = '{}', last_error = null, updated_at = now() where id = p_room;
  return jsonb_build_object('requested', true, 'seq', r.turn_seq);
end $$;

create or replace function public.claim_ai_turn(p_room uuid, p_ttl integer default 45)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.rooms;
begin
  if not public.is_active_player(p_room) then raise exception 'Sin permiso'; end if;
  select * into r from public.rooms where id = p_room for update;   -- serializa reclamaciones concurrentes
  if r.turn_state <> 'awaiting_ai' then
    return jsonb_build_object('granted', false, 'seq', r.turn_seq, 'reason', 'not_awaiting');
  end if;
  if r.lock_holder is not null and r.lock_expires > now() and r.lock_holder <> auth.uid() then
    return jsonb_build_object('granted', false, 'seq', r.turn_seq, 'reason', 'busy');
  end if;
  update public.rooms
     set lock_holder = auth.uid(), lock_expires = now() + make_interval(secs => greatest(5, least(p_ttl, 120))), updated_at = now()
   where id = p_room;
  return jsonb_build_object('granted', true, 'seq', r.turn_seq);
end $$;

drop function if exists public.release_ai_turn(uuid, boolean, text);
create or replace function public.release_ai_turn(p_room uuid, p_success boolean, p_error text default null, p_end_chapter boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare r public.rooms;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or r.lock_holder is distinct from auth.uid() then return false; end if;
  if p_success then
    update public.rooms
       set turn_state = 'idle', turn_seq = turn_seq + 1, lock_holder = null, lock_expires = null,
           failed_players = '{}', last_error = null,
           round_no = case when pace = 'asincrono' then round_no + 1 else round_no end,
           -- el cierre de capítulo se hace aquí (atómico): el titular del lock puede no ser el anfitrión (RLS rooms_upd)
           config = case when p_end_chapter then jsonb_set(config, '{chapter}', to_jsonb(coalesce((config->>'chapter')::int, 1) + 1)) else config end,
           updated_at = now()
     where id = p_room;
  else
    update public.rooms
       set lock_holder = null, lock_expires = null,
           failed_players = (select array(select distinct unnest(failed_players || auth.uid()))),
           last_error = left(coalesce(p_error, 'error'), 200), updated_at = now()
     where id = p_room;
  end if;
  return true;
end $$;

-- Modo asíncrono: avanza cuando todos los jugadores activos han enviado acción (o el anfitrión fuerza).
create or replace function public.advance_async_round(p_room uuid, p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.rooms; v_total int; v_ready int;
begin
  if not public.is_active_player(p_room) then raise exception 'Sin permiso'; end if;
  select * into r from public.rooms where id = p_room for update;
  if r.pace <> 'asincrono' then raise exception 'La sala no es asíncrona'; end if;
  if r.turn_state = 'awaiting_ai' then return jsonb_build_object('advanced', false, 'reason', 'ya_en_curso'); end if;
  select count(*) into v_total from public.room_players where room_id = p_room and role <> 'spectator';
  select count(*) into v_ready from public.round_actions ra
   where ra.room_id = p_room and ra.round_no = r.round_no and ra.ready
     and exists (select 1 from public.room_players rp where rp.room_id = p_room and rp.user_id = ra.user_id and rp.role <> 'spectator');
  if v_ready = 0 then return jsonb_build_object('advanced', false, 'missing', v_total, 'reason', 'sin_acciones'); end if;
  if v_ready < v_total and not (p_force and r.host_id = auth.uid()) then
    return jsonb_build_object('advanced', false, 'missing', v_total - v_ready, 'reason', 'faltan');
  end if;
  update public.rooms set turn_state = 'awaiting_ai', failed_players = '{}', last_error = null, updated_at = now() where id = p_room;
  return jsonb_build_object('advanced', true, 'round', r.round_no);
end $$;

revoke all on function public.create_room(text, text, jsonb, text) from public, anon;
revoke all on function public.join_room(text, text, boolean) from public, anon;
revoke all on function public.request_ai_turn(uuid) from public, anon;
revoke all on function public.claim_ai_turn(uuid, integer) from public, anon;
revoke all on function public.release_ai_turn(uuid, boolean, text, boolean) from public, anon;
revoke all on function public.advance_async_round(uuid, boolean) from public, anon;
revoke all on function public.is_room_member(uuid) from public, anon;
revoke all on function public.is_room_host(uuid) from public, anon;
revoke all on function public.is_active_player(uuid) from public, anon;
revoke all on function public.is_lock_holder(uuid) from public, anon;
grant execute on function public.create_room(text, text, jsonb, text) to authenticated;
grant execute on function public.join_room(text, text, boolean) to authenticated;
grant execute on function public.request_ai_turn(uuid) to authenticated;
grant execute on function public.claim_ai_turn(uuid, integer) to authenticated;
grant execute on function public.release_ai_turn(uuid, boolean, text, boolean) to authenticated;
grant execute on function public.advance_async_round(uuid, boolean) to authenticated;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_room_host(uuid) to authenticated;
grant execute on function public.is_active_player(uuid) to authenticated;
grant execute on function public.is_lock_holder(uuid) to authenticated;

-- ---------- RLS -------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.characters enable row level security;
alter table public.character_secrets enable row level security;
alter table public.campaign_messages enable row level security;
alter table public.round_actions enable row level security;
alter table public.world_entities enable row level security;
alter table public.story_clocks enable row level security;
alter table public.dice_rolls enable row level security;
alter table public.scene_assets enable row level security;

do $$ declare t text; p record; begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in ('profiles','rooms','room_players','characters','character_secrets','campaign_messages','round_actions','world_entities','story_clocks','dice_rolls','scene_assets')
  loop execute format('drop policy if exists %I on %I.%I', p.policyname, p.schemaname, p.tablename); end loop;
end $$;

create policy profiles_sel on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_ins on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_upd on public.profiles for update to authenticated using (id = auth.uid());

create policy rooms_sel on public.rooms for select to authenticated using (public.is_room_member(id));
create policy rooms_upd on public.rooms for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());

create policy players_sel on public.room_players for select to authenticated using (public.is_room_member(room_id));
create policy players_upd on public.room_players for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and role = (select role from public.room_players rp where rp.room_id = room_players.room_id and rp.user_id = auth.uid()));
create policy players_del on public.room_players for delete to authenticated using (user_id = auth.uid());

create policy chars_sel on public.characters for select to authenticated using (public.is_room_member(room_id));
create policy chars_ins on public.characters for insert to authenticated with check (owner_id = auth.uid() and public.is_active_player(room_id));
create policy chars_upd on public.characters for update to authenticated using (public.is_room_member(room_id) and (owner_id = auth.uid() or public.is_lock_holder(room_id)))
  with check (
    public.is_room_member(room_id) and (owner_id = auth.uid() or public.is_lock_holder(room_id))
    -- room_id y owner_id inmutables
    and exists (select 1 from public.characters c where c.id = characters.id and c.room_id = characters.room_id and c.owner_id = characters.owner_id)
  );
create policy chars_del on public.characters for delete to authenticated using (owner_id = auth.uid());

create policy secrets_all on public.character_secrets for all to authenticated using (owner_id = auth.uid() and exists (select 1 from public.characters c where c.id = character_id and c.owner_id = auth.uid()))
  with check (owner_id = auth.uid() and exists (select 1 from public.characters c where c.id = character_id and c.owner_id = auth.uid()));

-- Mensajes: los privados solo los ven autor y destinatario. El narrador público exige ser el titular del lock.
create policy msgs_sel on public.campaign_messages for select to authenticated using (
  public.is_room_member(room_id) and (visibility = 'public' or author_id = auth.uid() or recipient_id = auth.uid())
);
create policy msgs_ins on public.campaign_messages for insert to authenticated with check (
  author_id = auth.uid() and public.is_active_player(room_id) and (
    role <> 'narrator'
    or (visibility = 'public' and public.is_lock_holder(room_id))
    or (visibility = 'private' and recipient_id = auth.uid())
  )
);
create policy msgs_del on public.campaign_messages for delete to authenticated using (public.is_room_host(room_id));

create policy actions_sel on public.round_actions for select to authenticated using (public.is_room_member(room_id));
create policy actions_ins on public.round_actions for insert to authenticated with check (user_id = auth.uid() and public.is_active_player(room_id));
create policy actions_upd on public.round_actions for update to authenticated using (user_id = auth.uid());

create policy entities_sel on public.world_entities for select to authenticated using (public.is_room_member(room_id));
create policy entities_ins on public.world_entities for insert to authenticated with check (public.is_active_player(room_id));
create policy entities_upd on public.world_entities for update to authenticated using (public.is_active_player(room_id));
create policy clocks_sel on public.story_clocks for select to authenticated using (public.is_room_member(room_id));
create policy clocks_ins on public.story_clocks for insert to authenticated with check (public.is_active_player(room_id));
create policy clocks_upd on public.story_clocks for update to authenticated using (public.is_active_player(room_id));

create policy rolls_sel on public.dice_rolls for select to authenticated using (public.is_room_member(room_id));
create policy rolls_ins on public.dice_rolls for insert to authenticated with check (user_id = auth.uid() and public.is_active_player(room_id));

create policy assets_sel on public.scene_assets for select to authenticated using (public.is_room_member(room_id));
create policy assets_ins on public.scene_assets for insert to authenticated with check (owner_id = auth.uid() and public.is_active_player(room_id));

-- ---------- Realtime --------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['rooms','room_players','characters','campaign_messages','round_actions','world_entities','story_clocks','dice_rolls','scene_assets']
  loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
