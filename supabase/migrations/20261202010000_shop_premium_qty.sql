-- Rediseño v2 (fase 9): sobre premium (holo o mejor asegurada) y compra de varios sobres con descuento por cantidad.
-- Va DESPUÉS de *_shop_golden.sql (crea shop_price, shop_packs y shop_buy). Precios duplicados en
-- src/app/core/economy/shop.ts (`SHOP_PACKS`, `shopDiscount`, `shopTotal`, `SHOP_MAX_QTY`): cambia los dos.

create or replace function public.shop_price(p_kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'premium' then 1500
    when 'jumbo' then 2500 when 'boost' then 4000 when 'hit' then 10000
    when 'mega' then 15000 when 'gold' then 30000 when 'legend' then 60000
    else null end;
$$;

-- Total de una compra: −6 % desde 5 sobres, −10 % desde 10; redondeado a decenas (como `shopTotal` en el cliente).
create function public.shop_total(p_kind text, p_qty integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (round(public.shop_price(p_kind) * p_qty
    * (1 - case when p_qty >= 10 then 0.10 when p_qty >= 5 then 0.06 else 0 end) / 10.0) * 10)::integer;
$$;

-- Compra de 1 a 20 sobres del mismo tipo de una vez (atómica: precio del SERVIDOR).
create function public.shop_buy_many(p_kind text, p_qty integer)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cost integer;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if public.shop_price(p_kind) is null or p_qty is null or p_qty < 1 or p_qty > 20 then
    raise exception 'Compra no válida' using errcode = '22023';
  end if;
  v_cost := public.shop_total(p_kind, p_qty);
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < v_cost then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  insert into public.shop_packs (user_id, kind, price)
    select v_uid, p_kind, v_cost / p_qty from generate_series(1, p_qty);
  update public.wallets set dust = dust - v_cost, updated_at = now() where user_id = v_uid returning * into w;
  return w;
end;
$$;

revoke execute on function public.shop_buy_many(text, integer) from public, anon;
grant execute on function public.shop_total(text, integer) to authenticated;
grant execute on function public.shop_buy_many(text, integer) to authenticated;
