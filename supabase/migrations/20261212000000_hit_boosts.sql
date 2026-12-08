-- Horas x2 de hits que activa el admin (08-12-2026).
-- Cada fila es una ventana [starts_at, ends_at) en la que todos los sobres tienen doble de probabilidad de ultra o mejor
-- (la misma «Hora de hits» de los fines de semana, `core/economy/events.ts`). La leen todos los usuarios con sesión;
-- solo el admin (`is_admin()`) puede crearlas, acortarlas o borrarlas.

create table if not exists public.hit_boosts (
  id bigint generated always as identity primary key,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint hit_boosts_range check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours')
);

create index if not exists hit_boosts_ends_at on public.hit_boosts (ends_at);

alter table public.hit_boosts enable row level security;

drop policy if exists hit_boosts_read on public.hit_boosts;
create policy hit_boosts_read on public.hit_boosts
  for select to authenticated using (true);

drop policy if exists hit_boosts_admin_insert on public.hit_boosts;
create policy hit_boosts_admin_insert on public.hit_boosts
  for insert to authenticated with check (public.is_admin());

drop policy if exists hit_boosts_admin_update on public.hit_boosts;
create policy hit_boosts_admin_update on public.hit_boosts
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists hit_boosts_admin_delete on public.hit_boosts;
create policy hit_boosts_admin_delete on public.hit_boosts
  for delete to authenticated using (public.is_admin());

grant select, insert, update, delete on public.hit_boosts to authenticated;
