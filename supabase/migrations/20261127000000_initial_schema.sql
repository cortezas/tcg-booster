-- TCG Booster — esquema inicial
-- Tablas: profiles, collections, pack_openings (todas con RLS).
-- Modelo social: entre amigos todos los usuarios autenticados pueden VER
-- perfiles, colecciones y sobres de los demás, pero solo MODIFICAR lo suyo.

-- ───────────── profiles ─────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text unique check (char_length(username) between 2 and 32),
  avatar_url  text,
  created_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: lectura para autenticados"
  on public.profiles for select to authenticated using (true);

create policy "profiles: insertar el propio"
  on public.profiles for insert to authenticated with check (id = auth.uid());

create policy "profiles: actualizar el propio"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Crea el perfil automáticamente al registrarse.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── collections ─────────────
create table public.collections (
  user_id           uuid not null references public.profiles (id) on delete cascade,
  card_id           text not null,
  game_id           text not null,
  expansion_id      text not null,
  count             integer not null default 1 check (count > 0),
  first_obtained_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create index collections_user_expansion_idx on public.collections (user_id, expansion_id);

alter table public.collections enable row level security;

create policy "collections: lectura para autenticados"
  on public.collections for select to authenticated using (true);

create policy "collections: insertar las propias"
  on public.collections for insert to authenticated with check (user_id = auth.uid());

create policy "collections: actualizar las propias"
  on public.collections for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "collections: borrar las propias"
  on public.collections for delete to authenticated using (user_id = auth.uid());

-- ───────────── pack_openings ─────────────
create table public.pack_openings (
  id             bigint generated always as identity primary key,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  game_id        text not null,
  expansion_id   text not null,
  expansion_name text not null,
  seed           text not null,
  opened_at      timestamptz not null default now(),
  -- [{cardId, name, rarity, tier, reverse, isNew, imageSmall}]
  cards          jsonb not null
);

create index pack_openings_user_opened_idx on public.pack_openings (user_id, opened_at desc);

alter table public.pack_openings enable row level security;

create policy "pack_openings: lectura para autenticados"
  on public.pack_openings for select to authenticated using (true);

create policy "pack_openings: insertar las propias"
  on public.pack_openings for insert to authenticated with check (user_id = auth.uid());

create policy "pack_openings: borrar las propias"
  on public.pack_openings for delete to authenticated using (user_id = auth.uid());

-- ───────────── add_cards (suma atómica) ─────────────
-- p_cards: [{"card_id": "...", "game_id": "...", "expansion_id": "...", "qty": 1}, ...]
-- Se ejecuta con los permisos del usuario (security invoker): RLS aplica.
create function public.add_cards(p_cards jsonb, p_obtained_at timestamptz default now())
returns setof public.collections
language sql
security invoker
set search_path = ''
as $$
  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, first_obtained_at)
  select auth.uid(), x.card_id, x.game_id, x.expansion_id, sum(x.qty)::int, p_obtained_at
  from jsonb_to_recordset(p_cards) as x(card_id text, game_id text, expansion_id text, qty int)
  group by x.card_id, x.game_id, x.expansion_id
  on conflict (user_id, card_id) do update set count = c.count + excluded.count
  returning c.*;
$$;

grant execute on function public.add_cards(jsonb, timestamptz) to authenticated;
