-- Cajas de CS2 y contratos (06-12-2026). Pide permiso antes de aplicarla (producción).
--
-- 1) Límite propio de 300 cajas al día (además de los 5.000 sobres). Duplicado en el cliente: DAILY_CASE_LIMIT y
--    CASE_GAMES en src/app/core/economy/limits.ts (cambia los dos). Si se pasa, el insert falla con 'daily_case_limit'.
-- 2) Contratos (src/app/core/economy/contract.ts): repetidas de una rareza → una de la siguiente. La rareza la manda el
--    cliente (como en dust_duplicates); aquí se comprueba que tienes esas copias libres, cuántas metes, que la rareza de
--    salida vale más que la de entrada en esa expansión y, en cartas, que todo es de la misma expansión.

-- ── 1) Límite de cajas ──
create table if not exists public.pack_daily_game_counts (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  game_id text not null,
  n integer not null default 0,
  primary key (user_id, day, game_id)
);
alter table public.pack_daily_game_counts enable row level security;
drop policy if exists "pack_daily_game_counts: leer los propios" on public.pack_daily_game_counts;
create policy "pack_daily_game_counts: leer los propios"
  on public.pack_daily_game_counts for select to authenticated
  using (user_id = auth.uid());
grant select on public.pack_daily_game_counts to authenticated;

create or replace function public.daily_case_limit() returns integer
language sql immutable as $$ select 300 $$;

create or replace function public.case_limit_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Europe/Madrid')::date;
  v_n integer;
begin
  if new.kind is not distinct from 'daily' or new.game_id <> 'cs2' then
    return new;
  end if;
  insert into public.pack_daily_game_counts as c (user_id, day, game_id, n)
  values (new.user_id, v_day, new.game_id, 1)
  on conflict (user_id, day, game_id) do update set n = c.n + 1
  returning c.n into v_n;
  if v_n > public.daily_case_limit() then
    raise exception 'daily_case_limit' using errcode = 'P0001',
      hint = 'Has llegado al máximo de cajas de hoy.';
  end if;
  return new;
end;
$$;

drop trigger if exists pack_openings_case_limit on public.pack_openings;
create trigger pack_openings_case_limit
  before insert on public.pack_openings
  for each row execute function public.case_limit_check();

insert into public.pack_daily_game_counts (user_id, day, game_id, n)
select user_id, (opened_at at time zone 'Europe/Madrid')::date, game_id, count(*)
from public.pack_openings
where opened_at >= (date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid')
  and kind is distinct from 'daily'
  and game_id = 'cs2'
group by 1, 2, 3
on conflict (user_id, day, game_id) do update set n = excluded.n;

-- ── 2) Contratos ──
create table if not exists public.contract_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  game_id text not null,
  from_rarity text not null,
  to_rarity text not null,
  inputs jsonb not null,
  out_card_id text not null,
  out_expansion_id text not null,
  out_reverse boolean not null default false,
  out_float real,
  created_at timestamptz not null default now()
);
create index if not exists contract_log_user on public.contract_log (user_id, created_at desc);
alter table public.contract_log enable row level security;
drop policy if exists "contract_log: leer los propios" on public.contract_log;
create policy "contract_log: leer los propios"
  on public.contract_log for select to authenticated
  using (user_id = auth.uid());
grant select on public.contract_log to authenticated;

create or replace function public.trade_up(
  p_game_id text,
  p_from_rarity text,
  p_to_rarity text,
  p_items jsonb,
  p_out_card_id text,
  p_out_expansion_id text,
  p_out_reverse boolean,
  p_float real
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_total integer := 0;
  r record;
  col public.collections;
  v_norm_free integer;
  v_rev_free integer;
  v_out_craft integer;
  v_in_craft integer;
  v_from_out boolean := false;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select craft into v_out_craft from public.card_values
    where game_id = p_game_id and expansion_id = p_out_expansion_id and rarity = p_to_rarity;
  if v_out_craft is null then
    raise exception 'Rareza de salida no válida' using errcode = '22023';
  end if;

  for r in
    select x.card_id, sum(x.normal)::int as normal, sum(x.reverse)::int as reverse
    from jsonb_to_recordset(p_items) as x(card_id text, normal int, reverse int)
    group by x.card_id
  loop
    if r.normal < 0 or r.reverse < 0 or r.normal + r.reverse = 0 then
      raise exception 'Copias no válidas' using errcode = '22023';
    end if;
    select * into col from public.collections
      where user_id = v_uid and card_id = r.card_id for update;
    if col.card_id is null or col.game_id <> p_game_id then
      raise exception 'No tienes esa carta' using errcode = '22023';
    end if;
    if p_game_id <> 'cs2' and col.expansion_id <> p_out_expansion_id then
      raise exception 'Todas las cartas tienen que ser de la misma expansión' using errcode = '22023';
    end if;
    if col.expansion_id = p_out_expansion_id then
      v_from_out := true;
    end if;
    select craft into v_in_craft from public.card_values
      where game_id = p_game_id and expansion_id = col.expansion_id and rarity = p_from_rarity;
    if v_in_craft is null or v_in_craft >= v_out_craft then
      raise exception 'Rareza de entrada no válida' using errcode = '22023';
    end if;
    v_norm_free := col.count - col.reverse_count - case when col.reverse_count > 0 then 0 else 1 end;
    v_rev_free := greatest(col.reverse_count - 1, 0);
    if r.normal > v_norm_free or r.reverse > v_rev_free then
      raise exception 'Ya no tienes esas copias libres' using errcode = 'P0001', hint = 'contract_copies';
    end if;
    update public.collections
       set count = count - r.normal - r.reverse, reverse_count = reverse_count - r.reverse
     where user_id = v_uid and card_id = r.card_id;
    v_total := v_total + r.normal + r.reverse;
  end loop;

  if v_total < 5 or v_total > 50 then
    raise exception 'Número de copias no válido' using errcode = '22023';
  end if;
  if not v_from_out then
    raise exception 'La de salida tiene que ser de una de las expansiones que metes' using errcode = '22023';
  end if;

  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count)
  values (v_uid, p_out_card_id, p_game_id, p_out_expansion_id, 1, case when p_out_reverse then 1 else 0 end)
  on conflict (user_id, card_id) do update
    set count = c.count + 1, reverse_count = c.reverse_count + case when p_out_reverse then 1 else 0 end;

  insert into public.contract_log (user_id, game_id, from_rarity, to_rarity, inputs, out_card_id, out_expansion_id, out_reverse, out_float)
  values (v_uid, p_game_id, p_from_rarity, p_to_rarity, p_items, p_out_card_id, p_out_expansion_id, p_out_reverse,
          case when p_float between 0 and 1 then p_float else null end);
end;
$$;

revoke execute on function public.trade_up(text, text, text, jsonb, text, text, boolean, real) from public, anon;
grant execute on function public.trade_up(text, text, text, jsonb, text, text, boolean, real) to authenticated;
