-- Montajes de LEGO en la cuenta (08-12-2026): hasta ahora solo en el dispositivo (localStorage), así que se perdían al
-- cambiar de móvil o borrar datos. Una fila por set: lo que llevas a medias, tu mejor tiempo y cuántas veces lo has
-- montado. Lo usan la Vitrina, los logros y las misiones de montaje (`features/bloques/builds.service.ts`).
-- Mismo límite conocido que las misiones: el progreso lo escribe el cliente; se acota con los checks de abajo.

create table if not exists public.lego_builds (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  set_id text not null,
  -- Mejor tiempo en ms (null: aún no lo has terminado nunca).
  best_ms integer,
  -- Veces que lo has terminado.
  builds integer not null default 0,
  -- Set a medias: índices de las piezas colocadas y tiempo (`{ placed: number[], ms: number }`), o null.
  save jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, set_id),
  constraint lego_builds_set check (char_length(set_id) between 1 and 80),
  constraint lego_builds_best check (best_ms is null or best_ms > 0),
  constraint lego_builds_count check (builds between 0 and 100000),
  -- El set más grande tiene ~5.300 piezas: 64 KB de sobra.
  constraint lego_builds_save check (save is null or pg_column_size(save) <= 65536)
);

alter table public.lego_builds enable row level security;

drop policy if exists lego_builds_own on public.lego_builds;
create policy lego_builds_own on public.lego_builds
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.lego_builds to authenticated;
