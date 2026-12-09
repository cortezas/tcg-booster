-- TCG Booster — Ruleta más barata y sin niveles del pase (09-12-2026, a petición del usuario).
-- Tirada ✦ 1.500 (antes 2.500) y premium ✦ 6.000 (antes 10.000). Las casillas de niveles pasan a sobres extra de hoy:
-- normal «+1 nivel» → «+50 sobres» y «+3 niveles» → «+200 sobres»; premium «+3 niveles» → «+200 sobres».
-- El polvo que se espera ganar sigue por debajo del precio (normal ≈ 1.470 por 1.500; premium ≈ 5.300 por 6.000).
-- OJO: las ruedas están duplicadas en `src/app/core/economy/gamble.ts` (WHEELS y SPIN_COST).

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
  n_bonus  integer[] := array[0, 0, 0, 50, 0, 25, 0, 0, 200, 0, 100, 0];
  n_levels integer[] := array[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  n_wild   text[]    := array[null, null, null, null, null, null, 'wild_ultra', null, null, null, null, null];
  -- Rueda premium (sin premios flojos).
  p_prob   integer[] := array[2, 14, 8, 12, 6, 14, 7, 14, 3, 10, 6, 4];
  p_tier   text[]    := array['hyper', 'rare', 'ultra', 'holo', 'illustration', 'rare', 'ultra', 'rare', 'special', 'holo', 'ultra', 'special'];
  p_dust   integer[] := array[50000, 10000, 0, 0, 0, 0, 0, 10000, 0, 0, 25000, 0];
  p_pack   text[]    := array[null, null, 'mega', null, 'gold', null, null, null, 'legend', 'hit', null, null];
  p_bonus  integer[] := array[0, 0, 0, 200, 0, 100, 0, 0, 0, 0, 0, 0];
  p_levels integer[] := array[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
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
    v_cost := (case when p_mode = 'premium' then 6000 else 1500 end) * p_qty;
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
