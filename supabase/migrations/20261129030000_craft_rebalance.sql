-- Comprar cartas con polvo: las rarezas altas cuestan mucho más (la mejor carta salía por un día de sobres).
-- Igual que CRAFT_COST en src/app/core/economy/dust.ts.
create or replace function public.craft_cost(tier text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case tier
    when 'common' then 40 when 'uncommon' then 80 when 'rare' then 250 when 'holo' then 600
    when 'ultra' then 4000 when 'illustration' then 8000 when 'special' then 60000 when 'hyper' then 100000
    else null end;
$$;
