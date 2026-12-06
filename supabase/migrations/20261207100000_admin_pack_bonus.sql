-- TCG Booster — sobres extra de hoy, dados por un admin (06-12-2026).
-- El admin puede darle a alguien +500, +1.000… sobres más sobre el límite diario (`daily_pack_limit()`), solo para hoy
-- (día de Madrid, como el contador `pack_daily_counts`). Al día siguiente vuelve a su límite normal.
-- Va antes que 20261208000000 (contratos), que sigue sin aplicar: no la toca.

create table public.pack_daily_bonus (
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null,
  extra      integer not null default 0 check (extra between 0 and 100000),
  granted_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.pack_daily_bonus enable row level security;

create policy "pack_daily_bonus: leer los propios"
  on public.pack_daily_bonus for select to authenticated
  using (user_id = auth.uid());

grant select on public.pack_daily_bonus to authenticated;

-- Extra de hoy de una persona (0 si no tiene). Solo la usa el trigger.
create function public.pack_bonus_today(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select b.extra from public.pack_daily_bonus b
      where b.user_id = p_user and b.day = (now() at time zone 'Europe/Madrid')::date),
    0)
$$;
revoke all on function public.pack_bonus_today(uuid) from public, anon, authenticated;

-- El límite que comprueba el trigger pasa a ser el de todos + el extra de hoy de esa persona.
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
  if v_n > public.daily_pack_limit() + public.pack_bonus_today(new.user_id) then
    raise exception 'daily_pack_limit' using errcode = 'P0001',
      hint = 'Has llegado al máximo de sobres de hoy.';
  end if;
  return new;
end;
$$;

-- Admin: sumar (o restar, con negativo) sobres extra de hoy a alguien. Devuelve el extra que le queda.
create function public.admin_grant_packs(p_user uuid, p_add integer) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Europe/Madrid')::date;
  v integer;
begin
  if not public.is_admin() then
    raise exception 'admin_grant_packs: solo admin' using errcode = '42501';
  end if;
  if p_add is null or p_add not between -100000 and 100000 then
    raise exception 'admin_grant_packs: cantidad no válida' using errcode = '22023';
  end if;
  insert into public.pack_daily_bonus as b (user_id, day, extra, granted_by, updated_at)
  values (p_user, v_day, least(100000, greatest(0, p_add)), auth.uid(), now())
  on conflict (user_id, day) do update
    set extra = least(100000, greatest(0, b.extra + p_add)), granted_by = auth.uid(), updated_at = now()
  returning extra into v;
  return v;
end;
$$;
revoke all on function public.admin_grant_packs(uuid, integer) from public, anon;
grant execute on function public.admin_grant_packs(uuid, integer) to authenticated;

-- Admin: sobres gastados hoy y extra de cada persona (para la lista de usuarios).
create function public.admin_packs_today()
returns table (user_id uuid, used integer, extra integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not public.is_admin() then
    raise exception 'admin_packs_today: solo admin' using errcode = '42501';
  end if;
  return query
    select coalesce(c.user_id, b.user_id), coalesce(c.n, 0), coalesce(b.extra, 0)
    from (select * from public.pack_daily_counts where day = v_day) c
    full join (select * from public.pack_daily_bonus where day = v_day) b on b.user_id = c.user_id;
end;
$$;
revoke all on function public.admin_packs_today() from public, anon;
grant execute on function public.admin_packs_today() to authenticated;
