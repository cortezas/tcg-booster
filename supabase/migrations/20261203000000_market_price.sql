-- Rediseño fase 13: cambiar el precio de un anuncio abierto (solo su vendedor; tope 5.000.000, el de *_card_values.sql). Sin aplicar: la app, si falta,
-- retira y vuelve a poner la carta (dos pasos).
create or replace function public.update_listing_price(p_id bigint, p_price integer)
returns public.market_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  l public.market_listings;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_price is null or p_price < 1 or p_price > 5000000 then
    raise exception 'Precio no válido' using errcode = '22023';
  end if;
  update public.market_listings set price = p_price
   where id = p_id and seller = v_uid and status = 'open'
  returning * into l;
  if not found then
    raise exception 'No se puede cambiar' using errcode = 'P0001', hint = 'not_open';
  end if;
  return l;
end;
$$;

grant execute on function public.update_listing_price(bigint, integer) to authenticated;
