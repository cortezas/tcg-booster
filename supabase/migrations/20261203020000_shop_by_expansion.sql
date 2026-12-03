-- Tienda por expansión (economía del polvo, 03-12-2026). Va DESPUÉS de *_shop_golden.sql, *_shop_premium_qty.sql y
-- *_card_values.sql. Los sobres con algo asegurado (Hit, Mega, Dorado, Leyenda) cuestan según lo difícil que es sacar
-- ese color EN LA EXPANSIÓN (`shopPrices` en src/app/core/economy/card-value.ts) y se compran para una expansión: solo
-- se abren en ella (si no, se compraría donde es barato y se abriría donde es caro). Premium, Jumbo y Potenciado siguen
-- con precio fijo (`shop_price(kind)`). `supabase/card-values.sql` rellena `shop_values` (aplicarlo después).

create table public.shop_values (
  game_id      text not null,
  expansion_id text not null,
  kind         text not null,
  price        integer not null check (price > 0),
  primary key (game_id, expansion_id, kind)
);

alter table public.shop_values enable row level security;
create policy "shop_values: lectura" on public.shop_values for select to authenticated using (true);
grant select on public.shop_values to authenticated;

-- De qué expansión es cada sobre comprado (null: precio fijo, se abre en cualquiera).
alter table public.shop_packs add column game_id text, add column expansion_id text;

-- Precio en una expansión: el de `shop_values` o, sin dato, el fijo.
create function public.shop_price(p_kind text, p_game_id text, p_expansion_id text)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select v.price from public.shop_values v
      where v.game_id = p_game_id and v.expansion_id = p_expansion_id and v.kind = p_kind),
    public.shop_price(p_kind));
$$;

-- ¿Su precio depende de la expansión? OJO: duplicado en card-value.ts (`EXPANSION_PRICED`).
create function public.shop_by_expansion(p_kind text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_kind in ('hit', 'mega', 'gold', 'legend');
$$;

-- Compra de 1 a 20 sobres para una expansión (atómica: precio del SERVIDOR, con el descuento de `shop_total`).
create function public.shop_buy_many(p_kind text, p_qty integer, p_game_id text, p_expansion_id text)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_by_exp boolean := public.shop_by_expansion(p_kind);
  v_price integer;
  v_cost integer;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if v_by_exp and (p_game_id is null or p_expansion_id is null) then
    raise exception 'Elige la expansión' using errcode = '22023';
  end if;
  v_price := case when v_by_exp then public.shop_price(p_kind, p_game_id, p_expansion_id) else public.shop_price(p_kind) end;
  if v_price is null or p_qty is null or p_qty < 1 or p_qty > 20 then
    raise exception 'Compra no válida' using errcode = '22023';
  end if;
  v_cost := (round(v_price * p_qty
    * (1 - case when p_qty >= 10 then 0.10 when p_qty >= 5 then 0.06 else 0 end) / 10.0) * 10)::integer;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < v_cost then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  insert into public.shop_packs (user_id, kind, price, game_id, expansion_id)
    select v_uid, p_kind, v_cost / p_qty,
           case when v_by_exp then p_game_id end, case when v_by_exp then p_expansion_id end
      from generate_series(1, p_qty);
  update public.wallets set dust = dust - v_cost, updated_at = now() where user_id = v_uid returning * into w;
  return w;
end;
$$;

-- Gasta un sobre al abrirlo en una expansión: uno comprado para ella o, si no hay, uno sin expansión (precio fijo o
-- comprado antes de este cambio). Devuelve cuántos quedan de ese tipo para esa expansión.
create function public.shop_use(p_kind text, p_game_id text, p_expansion_id text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id bigint;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select id into v_id from public.shop_packs
   where user_id = v_uid and kind = p_kind and used_at is null
     and ((game_id = p_game_id and expansion_id = p_expansion_id) or game_id is null)
   order by (game_id is null), bought_at
   limit 1
   for update skip locked;
  if v_id is null then
    raise exception 'No te quedan' using errcode = 'P0001', hint = 'none_left';
  end if;
  update public.shop_packs set used_at = now() where id = v_id;
  return (select count(*) from public.shop_packs
           where user_id = v_uid and kind = p_kind and used_at is null
             and ((game_id = p_game_id and expansion_id = p_expansion_id) or game_id is null));
end;
$$;

-- Las versiones sin expansión ya no deben vender Hit/Mega/Dorado/Leyenda a precio fijo (se abrirían en cualquiera).
create or replace function public.shop_buy(p_kind text)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.shop_by_expansion(p_kind) then
    raise exception 'Elige la expansión' using errcode = '22023';
  end if;
  return public.shop_buy_many(p_kind, 1, null, null);
end;
$$;

create or replace function public.shop_buy_many(p_kind text, p_qty integer)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.shop_by_expansion(p_kind) then
    raise exception 'Elige la expansión' using errcode = '22023';
  end if;
  return public.shop_buy_many(p_kind, p_qty, null, null);
end;
$$;

-- Y la de gastar sin expansión solo gasta sobres sin expansión.
create or replace function public.shop_use(p_kind text)
returns integer
language sql
security definer
set search_path = ''
as $$
  select public.shop_use(p_kind, null, null);
$$;

revoke execute on function public.shop_buy_many(text, integer, text, text) from public, anon;
revoke execute on function public.shop_use(text, text, text) from public, anon;
grant execute on function public.shop_price(text, text, text) to authenticated;
grant execute on function public.shop_by_expansion(text) to authenticated;
grant execute on function public.shop_buy_many(text, integer, text, text) to authenticated;
grant execute on function public.shop_use(text, text, text) to authenticated;
