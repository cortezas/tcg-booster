-- TCG Booster — Ruleta «Gambling» (09-12-2026).
-- El resultado lo decide el servidor: `gamble_spin` cobra, elige la casilla con su probabilidad, guarda la tirada y
-- entrega el premio (polvo al monedero, sobres al inventario de la tienda, sobres extra de hoy al límite diario,
-- comodines al pase con la «temporada» 'ruleta'). Los niveles del pase se suman en el cliente (el pase se calcula allí)
-- a partir de las tiradas guardadas.
-- OJO: las ruedas están duplicadas en `src/app/core/economy/gamble.ts` (WHEELS): si cambias premios o
-- probabilidades, cambia las dos.

create table if not exists public.gamble_spins (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  mode       text not null check (mode in ('gratis', 'polvo', 'premium')),
  wheel      text not null check (wheel in ('normal', 'premium')),
  seg        smallint not null check (seg between 0 and 11),
  tier       text not null,
  levels     smallint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists gamble_spins_user_idx on public.gamble_spins (user_id, created_at desc);
create index if not exists gamble_spins_big_idx on public.gamble_spins (created_at desc) where tier in ('ultra', 'illustration', 'special', 'hyper');

alter table public.gamble_spins enable row level security;

drop policy if exists gamble_spins_own on public.gamble_spins;
create policy gamble_spins_own on public.gamble_spins for select to authenticated using (user_id = auth.uid());

grant select on public.gamble_spins to authenticated;

-- ── La tirada ──
create or replace function public.gamble_spin(p_mode text, p_qty integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_day date := (now() at time zone 'Europe/Madrid')::date;
  v_wheel text;
  v_cost integer := 0;
  v_dust integer;
  v_r numeric;
  v_acc integer;
  v_seg integer;
  v_id bigint;
  v_out jsonb := '[]'::jsonb;
  -- Rueda normal (1-based; la casilla 1 es el jackpot, arriba).
  n_prob   integer[] := array[1, 22, 5, 12, 3, 14, 2, 14, 4, 9, 6, 8];
  n_tier   text[]    := array['hyper', 'common', 'holo', 'uncommon', 'illustration', 'common', 'special', 'uncommon', 'ultra', 'rare', 'holo', 'rare'];
  n_dust   integer[] := array[50000, 1000, 0, 0, 0, 0, 0, 2500, 0, 0, 0, 5000];
  n_pack   text[]    := array['legend', null, 'mega', null, 'gold', null, null, null, null, 'hit', null, null];
  n_bonus  integer[] := array[0, 0, 0, 0, 0, 25, 0, 0, 0, 0, 100, 0];
  n_levels integer[] := array[0, 0, 0, 1, 0, 0, 0, 0, 3, 0, 0, 0];
  n_wild   text[]    := array[null, null, null, null, null, null, 'wild_ultra', null, null, null, null, null];
  -- Rueda premium (sin premios flojos).
  p_prob   integer[] := array[2, 14, 8, 12, 6, 14, 7, 14, 3, 10, 6, 4];
  p_tier   text[]    := array['hyper', 'rare', 'ultra', 'holo', 'illustration', 'rare', 'ultra', 'rare', 'special', 'holo', 'ultra', 'special'];
  p_dust   integer[] := array[50000, 10000, 0, 0, 0, 0, 0, 10000, 0, 0, 25000, 0];
  p_pack   text[]    := array[null, null, 'mega', null, 'gold', null, null, null, 'legend', 'hit', null, null];
  p_bonus  integer[] := array[0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0];
  p_levels integer[] := array[0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0];
  p_wild   text[]    := array['wild_star', null, null, null, null, null, 'wild_ultra', null, null, null, null, 'wild_special'];
  probs integer[];
  r_dust integer;
  r_pack text;
  r_bonus integer;
  r_levels integer;
  r_wild text;
  r_tier text;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_mode is null or p_mode not in ('gratis', 'polvo', 'premium') or p_qty is null or p_qty not in (1, 5)
     or (p_mode = 'gratis' and p_qty <> 1) then
    raise exception 'Tirada no válida' using errcode = '22023';
  end if;

  -- Una tirada a la vez por persona (dos pestañas no pueden gastar la gratis dos veces).
  perform pg_advisory_xact_lock(hashtext(v_uid::text || ':gamble'));

  if p_mode = 'gratis' then
    if exists (select 1 from public.gamble_spins where user_id = v_uid and day = v_day and mode = 'gratis') then
      raise exception 'Ya has usado la tirada gratis de hoy' using errcode = 'P0001', hint = 'free_used';
    end if;
    -- Domingo con tiradas de lunes a sábado: la gratis usa la rueda premium.
    v_wheel := case
      when extract(isodow from v_day) = 7
       and (select count(distinct day) from public.gamble_spins where user_id = v_uid and day between v_day - 6 and v_day - 1) = 6
      then 'premium' else 'normal' end;
  else
    v_wheel := case when p_mode = 'premium' then 'premium' else 'normal' end;
    v_cost := (case when p_mode = 'premium' then 10000 else 2500 end) * p_qty;
    perform public.my_wallet();
    select dust into v_dust from public.wallets where user_id = v_uid for update;
    if coalesce(v_dust, 0) < v_cost then
      raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
    end if;
    update public.wallets set dust = dust - v_cost, updated_at = now() where user_id = v_uid;
  end if;

  probs := case when v_wheel = 'premium' then p_prob else n_prob end;

  for i in 1 .. p_qty loop
    v_r := random() * 100;
    v_acc := 0;
    v_seg := 12;
    for k in 1 .. 12 loop
      v_acc := v_acc + probs[k];
      if v_r < v_acc then v_seg := k; exit; end if;
    end loop;

    if v_wheel = 'premium' then
      r_dust := p_dust[v_seg]; r_pack := p_pack[v_seg]; r_bonus := p_bonus[v_seg]; r_levels := p_levels[v_seg];
      r_wild := p_wild[v_seg]; r_tier := p_tier[v_seg];
    else
      r_dust := n_dust[v_seg]; r_pack := n_pack[v_seg]; r_bonus := n_bonus[v_seg]; r_levels := n_levels[v_seg];
      r_wild := n_wild[v_seg]; r_tier := n_tier[v_seg];
    end if;

    insert into public.gamble_spins (user_id, day, mode, wheel, seg, tier, levels)
    values (v_uid, v_day, p_mode, v_wheel, v_seg - 1, r_tier, r_levels)
    returning id into v_id;

    if r_dust > 0 then
      perform public.my_wallet();
      update public.wallets set dust = dust + r_dust, updated_at = now() where user_id = v_uid;
    end if;
    if r_pack is not null then
      -- Sin expansión: se abre en la que quieras (como los de precio fijo).
      insert into public.shop_packs (user_id, kind, price) values (v_uid, r_pack, 0);
    end if;
    if r_bonus > 0 then
      insert into public.pack_daily_bonus as b (user_id, day, extra)
      values (v_uid, v_day, r_bonus)
      on conflict (user_id, day) do update set extra = least(100000, b.extra + excluded.extra);
    end if;
    if r_wild is not null then
      insert into public.season_claims (user_id, season, reward_id, kind, amount)
      values (v_uid, 'ruleta', 'spin:' || v_id, r_wild, 1);
    end if;

    v_out := v_out || jsonb_build_object('id', v_id, 'wheel', v_wheel, 'seg', v_seg - 1);
  end loop;

  select dust into v_dust from public.wallets where user_id = v_uid;
  return jsonb_build_object('spins', v_out, 'dust', v_dust, 'day', v_day);
end;
$$;

revoke all on function public.gamble_spin(text, integer) from public, anon;
grant execute on function public.gamble_spin(text, integer) to authenticated;

-- ── Lo tuyo: últimas 20, días con tirada (racha), si la gratis de hoy está gastada y niveles del pase ganados ──
create or replace function public.gamble_summary(p_since timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'day', (now() at time zone 'Europe/Madrid')::date,
    'free_used', exists (
      select 1 from public.gamble_spins
       where user_id = auth.uid() and mode = 'gratis' and day = (now() at time zone 'Europe/Madrid')::date),
    'days', coalesce((
      select jsonb_agg(distinct day) from public.gamble_spins
       where user_id = auth.uid() and day >= (now() at time zone 'Europe/Madrid')::date - 13), '[]'::jsonb),
    'levels', coalesce((
      select sum(levels) from public.gamble_spins where user_id = auth.uid() and created_at >= p_since), 0),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'day', day, 'mode', mode, 'wheel', wheel, 'seg', seg, 'at', created_at) order by created_at desc)
        from (select * from public.gamble_spins where user_id = auth.uid() order by created_at desc limit 20) t), '[]'::jsonb)
  );
$$;

revoke all on function public.gamble_summary(timestamptz) from public, anon;
grant execute on function public.gamble_summary(timestamptz) to authenticated;

-- ── Premios gordos de los demás (últimas dos semanas): solo nombre, premio y cuándo ──
create or replace function public.gamble_feed()
returns table (username text, wheel text, seg smallint, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, g.wheel, g.seg, g.created_at
    from public.gamble_spins g
    join public.profiles p on p.id = g.user_id
   where g.tier in ('ultra', 'illustration', 'special', 'hyper')
     and g.user_id <> auth.uid()
     and g.created_at > now() - interval '14 days'
   order by g.created_at desc
   limit 12;
$$;

revoke all on function public.gamble_feed() from public, anon;
grant execute on function public.gamble_feed() to authenticated;
