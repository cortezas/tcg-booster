-- TCG Booster — rol de administrador e importación de la colección local.
--
-- Rol admin: vive en auth.users.raw_app_meta_data ->> 'role' = 'admin'. Solo se puede
-- escribir con la service key (panel de Supabase o la Edge Function admin-users), nunca
-- desde el cliente, y viaja dentro del JWT (auth.jwt() -> 'app_metadata').
-- Dar admin a alguien (SQL Editor o `supabase db query`):
--   update auth.users
--      set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
--    where email = 'raul@tcg-booster.app';
-- (el usuario tiene que volver a iniciar sesión para que su JWT lo incluya).

-- ───────────── is_admin() ─────────────
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

grant execute on function public.is_admin() to authenticated;

-- ───────────── profiles: el nombre de usuario no se cambia desde el cliente ─────────────
-- El login depende de él (raul → raul@dominio); solo lo cambia el admin vía Edge Function.
drop policy "profiles: actualizar el propio" on public.profiles;

create policy "profiles: actualizar el propio"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

revoke update on public.profiles from authenticated;
grant update (avatar_url) on public.profiles to authenticated;

-- ───────────── local_imports ─────────────
-- Una fila por (usuario, dispositivo) que ya subió su colección local de IndexedDB.
-- Hace la importación idempotente aunque el cliente la reintente.
create table public.local_imports (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  device_id   uuid not null,
  cards       integer not null,
  openings    integer not null,
  imported_at timestamptz not null default now(),
  primary key (user_id, device_id)
);

alter table public.local_imports enable row level security;

create policy "local_imports: lectura de las propias"
  on public.local_imports for select to authenticated using (user_id = auth.uid());

-- ───────────── import_local_collection (atómica e idempotente) ─────────────
-- p_cards:    [{"card_id","game_id","expansion_id","count","first_obtained_at"}, ...]
-- p_openings: [{"game_id","expansion_id","expansion_name","seed","opened_at","cards"}, ...]
-- Suma las cartas a lo que ya haya en la cuenta (conserva la fecha más antigua) y añade
-- el histórico. Si este dispositivo ya importó para este usuario, no hace nada y devuelve false.
create function public.import_local_collection(
  p_device_id uuid,
  p_cards     jsonb,
  p_openings  jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_inserted int;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;

  insert into public.local_imports (user_id, device_id, cards, openings)
  values (v_uid, p_device_id, jsonb_array_length(p_cards), jsonb_array_length(p_openings))
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return false;
  end if;

  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, first_obtained_at)
  select v_uid, x.card_id, x.game_id, x.expansion_id, sum(x.count)::int, min(x.first_obtained_at)
  from jsonb_to_recordset(p_cards)
    as x(card_id text, game_id text, expansion_id text, count int, first_obtained_at timestamptz)
  where x.count > 0
  group by x.card_id, x.game_id, x.expansion_id
  on conflict (user_id, card_id) do update
    set count = c.count + excluded.count,
        first_obtained_at = least(c.first_obtained_at, excluded.first_obtained_at);

  insert into public.pack_openings (user_id, game_id, expansion_id, expansion_name, seed, opened_at, cards)
  select v_uid, o.game_id, o.expansion_id, o.expansion_name, o.seed, o.opened_at, o.cards
  from jsonb_to_recordset(p_openings)
    as o(game_id text, expansion_id text, expansion_name text, seed text, opened_at timestamptz, cards jsonb);

  return true;
end;
$$;

grant execute on function public.import_local_collection(uuid, jsonb, jsonb) to authenticated;

-- Los INSERT de local_imports solo ocurren dentro de la función (security invoker),
-- así que el usuario necesita poder insertar su propia fila.
create policy "local_imports: insertar las propias"
  on public.local_imports for insert to authenticated with check (user_id = auth.uid());
