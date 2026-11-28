-- TCG Booster — avisos push (Web Push con claves VAPID).
-- Cada dispositivo guarda aquí su suscripción; la Edge Function `notify` envía los avisos:
--   · cambios: al proponer / aceptar (la llama la app tras la acción)
--   · racha: tarea diaria (pg_cron) — se programa a mano, ver docs/supabase.md (lleva un secreto).

create table public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push: ver las propias"
  on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy "push: crear las propias"
  on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy "push: actualizar las propias"
  on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "push: borrar las propias"
  on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Usuarios a los que recordar la racha: abrieron ayer (racha viva) y hoy aún no (hora de Madrid).
create function public.streak_reminders()
returns table (user_id uuid, streak integer)
language sql
stable
security definer
set search_path = ''
as $$
  with days as (
    select distinct user_id, (opened_at at time zone 'Europe/Madrid')::date as d
    from public.pack_openings
    where opened_at > now() - interval '400 days'
  ),
  today as (select (now() at time zone 'Europe/Madrid')::date as t),
  -- "Islas" de días seguidos: fecha - nº de fila es constante dentro de cada racha.
  islands as (
    select user_id, d, d - (row_number() over (partition by user_id order by d))::int as grp
    from days
  ),
  runs as (
    select user_id, max(d) as last_day, count(*)::int as len
    from islands
    group by user_id, grp
  )
  select r.user_id, r.len
  from runs r cross join today
  where r.last_day = today.t - 1
    and not exists (select 1 from days x where x.user_id = r.user_id and x.d = today.t);
$$;

revoke execute on function public.streak_reminders() from public, anon, authenticated;

-- La Edge Function notify la llama con la service key.
grant execute on function public.streak_reminders() to service_role;
