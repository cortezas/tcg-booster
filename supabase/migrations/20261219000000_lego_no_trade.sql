-- LEGO (09-12-2026): las bolsas son para montar tus sets, no se cambian ni se venden en el mercadillo.
-- Triggers en vez de rehacer propose_trade / list_card: cortan cualquier camino que inserte la fila.
-- Las bolsas de LEGO tienen siempre id `bq-…` (comprobado con las 1.401 del catálogo).

create or replace function public.no_lego_trade()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if exists (select 1 from jsonb_array_elements(new.offer || new.request) x where x->>'card_id' like 'bq-%') then
    raise exception 'Las bolsas de LEGO no se pueden cambiar' using errcode = 'P0001', hint = 'not_tradeable';
  end if;
  return new;
end;
$$;

drop trigger if exists trades_no_lego on public.trades;
create trigger trades_no_lego before insert on public.trades
  for each row execute function public.no_lego_trade();

create or replace function public.no_lego_listing()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if new.game_id = 'lego' or new.card_id like 'bq-%' then
    raise exception 'Las bolsas de LEGO no se pueden vender' using errcode = 'P0001', hint = 'not_tradeable';
  end if;
  return new;
end;
$$;

drop trigger if exists market_no_lego on public.market_listings;
create trigger market_no_lego before insert on public.market_listings
  for each row execute function public.no_lego_listing();

revoke all on function public.no_lego_trade() from public, anon, authenticated;
revoke all on function public.no_lego_listing() from public, anon, authenticated;
