-- Economía del polvo (03-12-2026): el valor de cada carta depende de lo difícil que es sacarla EN SU EXPANSIÓN, no
-- solo de su color. `scripts/card-values.ts` calcula fabricar y convertir por (juego, expansión, rareza) y genera
-- `supabase/card-values.sql`, que rellena esta tabla (aplicarlo DESPUÉS de esta migración y cada vez que se regenere).
-- Sin fila (expansión nueva sin regenerar) se usa el precio por tier de siempre (`craft_cost`, `dust_value`).

create table public.card_values (
  game_id      text not null,
  expansion_id text not null,
  rarity       text not null,
  craft        integer not null check (craft > 0),
  dust         integer not null check (dust > 0),
  primary key (game_id, expansion_id, rarity)
);

alter table public.card_values enable row level security;
create policy "card_values: lectura" on public.card_values for select to authenticated using (true);
grant select on public.card_values to authenticated;

-- Fabricar: valor de la expansión o, sin dato, el del tier.
create or replace function public.card_craft_cost(p_game_id text, p_expansion_id text, p_rarity text, p_tier text)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select v.craft from public.card_values v
      where v.game_id = p_game_id and v.expansion_id = p_expansion_id and v.rarity = p_rarity),
    public.craft_cost(p_tier));
$$;

-- Convertir una copia: valor de la expansión o, sin dato, el del tier.
create or replace function public.card_dust_value(p_game_id text, p_expansion_id text, p_rarity text, p_tier text)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select v.dust from public.card_values v
      where v.game_id = p_game_id and v.expansion_id = p_expansion_id and v.rarity = p_rarity),
    public.dust_value(p_tier));
$$;

-- Fabricar con el precio de su expansión (la versión de 4 argumentos sigue funcionando con el precio por tier).
create or replace function public.craft_card(p_card_id text, p_game_id text, p_expansion_id text, p_tier text, p_rarity text)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cost integer := public.card_craft_cost(p_game_id, p_expansion_id, p_rarity, p_tier);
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

-- Convertir repetidas: cada copia vale lo de su expansión (la rareza la manda el cliente; el juego y la expansión
-- salen de la fila de la colección). Inversa = ×1,5. Se queda 1 copia (una inversa si la hay).
create or replace function public.dust_duplicates(p_items jsonb)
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
  col public.collections;
  v_norm_free integer;
  v_rev_free integer;
  v_remove integer;
  v_from_norm integer;
  v_from_rev integer;
  v_value integer;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;

  for r in
    select x.card_id, sum(x.qty)::int as qty, max(x.tier) as tier, max(x.rarity) as rarity
    from jsonb_to_recordset(p_items) as x(card_id text, qty int, tier text, rarity text)
    where x.qty > 0
    group by x.card_id
  loop
    select * into col from public.collections
      where user_id = v_uid and card_id = r.card_id for update;
    if col.card_id is null or col.count <= 1 then
      continue;
    end if;
    v_norm_free := col.count - col.reverse_count - case when col.reverse_count > 0 then 0 else 1 end;
    v_rev_free := greatest(col.reverse_count - 1, 0);
    v_remove := least(r.qty, v_norm_free + v_rev_free);
    if v_remove <= 0 then
      continue;
    end if;
    v_from_norm := least(v_remove, v_norm_free);
    v_from_rev := v_remove - v_from_norm;
    update public.collections
       set count = count - v_remove, reverse_count = reverse_count - v_from_rev
     where user_id = v_uid and card_id = r.card_id;
    v_value := coalesce(public.card_dust_value(col.game_id, col.expansion_id, r.rarity, r.tier), 0);
    v_dust := v_dust + v_from_norm * v_value + v_from_rev * ceil(v_value * 1.5)::int;
    v_cards := v_cards + v_remove;
  end loop;

  update public.wallets
     set dust = dust + v_dust, dusted = dusted + v_cards, updated_at = now()
   where user_id = v_uid
  returning * into w;
  return w;
end;
$$;

revoke execute on function public.card_craft_cost(text, text, text, text) from public, anon;
revoke execute on function public.card_dust_value(text, text, text, text) from public, anon;
revoke execute on function public.craft_card(text, text, text, text, text) from public, anon;
grant execute on function public.card_craft_cost(text, text, text, text) to authenticated;
grant execute on function public.card_dust_value(text, text, text, text) to authenticated;
grant execute on function public.craft_card(text, text, text, text, text) to authenticated;

-- Mercadillo: con los valores por expansión una carta difícil vale bastante más de 100.000 (la God Rare se fabrica
-- por ~760.000 y su sugerido es la mitad). Tope del precio: 5.000.000.
alter table public.market_listings drop constraint if exists market_listings_price_check;
alter table public.market_listings add constraint market_listings_price_check check (price between 1 and 5000000);

create or replace function public.list_card(p_card_id text, p_price integer, p_card jsonb)
returns public.market_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c public.collections;
  v_rev boolean;
  l public.market_listings;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_price is null or p_price < 1 or p_price > 5000000 then
    raise exception 'Precio no válido' using errcode = '22023';
  end if;
  select * into c from public.collections where user_id = v_uid and card_id = p_card_id for update;
  if not found or c.count < 2 then
    raise exception 'Solo puedes vender repetidas' using errcode = 'P0001', hint = 'not_duplicate';
  end if;
  if c.count - c.reverse_count >= 1 then
    v_rev := false;
    update public.collections set count = count - 1 where user_id = v_uid and card_id = p_card_id;
  else
    v_rev := true;
    update public.collections set count = count - 1, reverse_count = reverse_count - 1
     where user_id = v_uid and card_id = p_card_id;
  end if;
  insert into public.market_listings (seller, card_id, game_id, expansion_id, reverse, price, card)
  values (v_uid, p_card_id, c.game_id, c.expansion_id, v_rev, p_price, coalesce(p_card, '{}'::jsonb))
  returning * into l;
  return l;
end;
$$;
