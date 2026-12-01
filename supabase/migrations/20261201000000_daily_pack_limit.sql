-- Hotfix 01-12-2026: máximo 1.000 sobres por persona y día (día de Madrid).
-- Había gente abriendo 8.000+ sobres al día (cajas seguidas) y completando colecciones en nada.
-- Contador aparte (no se puede "resetear" borrando sobres) que sube con cada sobre insertado.
-- El sobre del día no cuenta. Si se pasa, el insert falla con 'daily_pack_limit'.

create table if not exists public.pack_daily_counts (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  n integer not null default 0,
  primary key (user_id, day)
);

alter table public.pack_daily_counts enable row level security;

drop policy if exists "pack_daily_counts: leer los propios" on public.pack_daily_counts;
create policy "pack_daily_counts: leer los propios"
  on public.pack_daily_counts for select to authenticated
  using (user_id = auth.uid());

grant select on public.pack_daily_counts to authenticated;

create or replace function public.daily_pack_limit() returns integer
language sql immutable as $$ select 1000 $$;

create or replace function public.pack_limit_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Europe/Madrid')::date;
  v_n integer;
begin
  if new.kind is not distinct from 'daily' then
    return new;
  end if;
  insert into public.pack_daily_counts as c (user_id, day, n)
  values (new.user_id, v_day, 1)
  on conflict (user_id, day) do update set n = c.n + 1
  returning c.n into v_n;
  if v_n > public.daily_pack_limit() then
    raise exception 'daily_pack_limit' using errcode = 'P0001',
      hint = 'Has llegado al máximo de sobres de hoy.';
  end if;
  return new;
end;
$$;

drop trigger if exists pack_openings_daily_limit on public.pack_openings;
create trigger pack_openings_daily_limit
  before insert on public.pack_openings
  for each row execute function public.pack_limit_check();

-- Rellena el contador de hoy con lo ya abierto (para que el límite cuente desde ya).
insert into public.pack_daily_counts (user_id, day, n)
select user_id, (opened_at at time zone 'Europe/Madrid')::date, count(*)
from public.pack_openings
where opened_at >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid')
  and kind is distinct from 'daily'
group by 1, 2
on conflict (user_id, day) do update set n = excluded.n;
