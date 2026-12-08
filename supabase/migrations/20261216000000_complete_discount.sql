-- Premio por completar una expansión (08-12-2026): sus cartas se fabrican a mitad de precio.
-- El servidor necesita saber cuántas cartas tiene cada expansión (el catálogo vive en el cliente): `expansion_sizes`
-- la rellena `supabase/card-values.sql` (npm run economy:values), que se aplica DESPUÉS de esta migración.
-- Sin fila para una expansión no hay descuento (nunca se cobra de menos por error).

create table if not exists public.expansion_sizes (
  game_id      text not null,
  expansion_id text not null,
  cards        integer not null check (cards > 0),
  primary key (game_id, expansion_id)
);
alter table public.expansion_sizes enable row level security;
drop policy if exists "expansion_sizes: leer" on public.expansion_sizes;
create policy "expansion_sizes: leer" on public.expansion_sizes for select to authenticated using (true);
grant select on public.expansion_sizes to authenticated;

-- ¿Tiene el usuario todas las cartas de la expansión?
create or replace function public.expansion_complete(p_uid uuid, p_game_id text, p_expansion_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select count(*) from public.collections c
      where c.user_id = p_uid and c.game_id = p_game_id and c.expansion_id = p_expansion_id and c.count > 0)
    >= (select s.cards from public.expansion_sizes s where s.game_id = p_game_id and s.expansion_id = p_expansion_id),
    false);
$$;
revoke execute on function public.expansion_complete(uuid, text, text) from public, anon, authenticated;

-- Fabricar: igual que en *_card_values.sql, a mitad de precio si la expansión está completa.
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
  if public.expansion_complete(v_uid, p_game_id, p_expansion_id) then
    v_cost := ceil(v_cost * 0.5)::integer;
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
revoke execute on function public.craft_card(text, text, text, text, text) from public, anon;
grant execute on function public.craft_card(text, text, text, text, text) to authenticated;
