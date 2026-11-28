-- TCG Booster — economía: sobre dios, polvo (convertir repetidas) y comprar cartas con polvo.
-- Los sobres son ilimitados: no hay límite diario. Rachas y logros se calculan en el
-- cliente a partir del histórico de sobres (no se guardan).

-- ───────────── Sobre dios ─────────────
alter table public.pack_openings add column god boolean not null default false;

-- ───────────── Monedero ─────────────
create table public.wallets (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  dust       integer not null default 0 check (dust >= 0),
  crafted    integer not null default 0,
  dusted     integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.wallets enable row level security;

-- Cada uno ve el suyo; nadie lo escribe directamente: solo las funciones de abajo.
create policy "wallets: lectura del propio"
  on public.wallets for select to authenticated using (user_id = auth.uid());

grant select on public.wallets to authenticated;

-- Precios por nivel de rareza. OJO: duplicados en src/app/core/economy/dust.ts.
create function public.dust_value(tier text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case tier
    when 'common' then 5 when 'uncommon' then 10 when 'rare' then 20 when 'holo' then 40
    when 'ultra' then 100 when 'illustration' then 150 when 'special' then 400 when 'hyper' then 600
    else 0 end;
$$;

create function public.craft_cost(tier text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case tier
    when 'common' then 40 when 'uncommon' then 80 when 'rare' then 150 when 'holo' then 300
    when 'ultra' then 800 when 'illustration' then 1200 when 'special' then 4000 when 'hyper' then 6000
    else null end;
$$;

-- Monedero del usuario actual (lo crea a cero si no existe).
create function public.my_wallet()
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  insert into public.wallets (user_id) values (v_uid) on conflict do nothing;
  select * into w from public.wallets where user_id = v_uid;
  return w;
end;
$$;

-- Convierte repetidas en polvo. p_items: [{"card_id","qty","tier"}]. Siempre deja 1 copia.
-- Atómica: bloquea las filas de la colección y el monedero.
create function public.dust_duplicates(p_items jsonb)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_dust integer := 0;
  v_cards integer := 0;
  r record;
  v_count integer;
  v_remove integer;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;

  for r in
    select x.card_id, sum(x.qty)::int as qty, max(x.tier) as tier
    from jsonb_to_recordset(p_items) as x(card_id text, qty int, tier text)
    where x.qty > 0
    group by x.card_id
  loop
    select count into v_count from public.collections
      where user_id = v_uid and card_id = r.card_id for update;
    if v_count is null or v_count <= 1 then
      continue;
    end if;
    v_remove := least(r.qty, v_count - 1);
    update public.collections set count = count - v_remove
      where user_id = v_uid and card_id = r.card_id;
    v_dust := v_dust + v_remove * public.dust_value(r.tier);
    v_cards := v_cards + v_remove;
  end loop;

  update public.wallets
     set dust = dust + v_dust, dusted = dusted + v_cards, updated_at = now()
   where user_id = v_uid
  returning * into w;
  return w;
end;
$$;

-- Compra una carta concreta con polvo (+1 copia). Falla si no hay polvo suficiente.
create function public.craft_card(p_card_id text, p_game_id text, p_expansion_id text, p_tier text)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cost integer := public.craft_cost(p_tier);
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if v_cost is null then
    raise exception 'Rareza no válida' using errcode = '22023';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < v_cost then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;

  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count)
  values (v_uid, p_card_id, p_game_id, p_expansion_id, 1)
  on conflict (user_id, card_id) do update set count = c.count + 1;

  update public.wallets
     set dust = dust - v_cost, crafted = crafted + 1, updated_at = now()
   where user_id = v_uid
  returning * into w;
  return w;
end;
$$;

revoke execute on function public.my_wallet() from public, anon;
revoke execute on function public.dust_duplicates(jsonb) from public, anon;
revoke execute on function public.craft_card(text, text, text, text) from public, anon;
grant execute on function public.my_wallet() to authenticated;
grant execute on function public.dust_duplicates(jsonb) to authenticated;
grant execute on function public.craft_card(text, text, text, text) to authenticated;
grant execute on function public.dust_value(text) to authenticated;
grant execute on function public.craft_cost(text) to authenticated;
