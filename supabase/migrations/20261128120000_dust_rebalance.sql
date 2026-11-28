-- TCG Booster — las repetidas daban demasiado polvo: valores ~a la mitad (mismos que DUST_VALUE en dust.ts).
create or replace function public.dust_value(tier text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case tier
    when 'common' then 2 when 'uncommon' then 5 when 'rare' then 10 when 'holo' then 20
    when 'ultra' then 50 when 'illustration' then 75 when 'special' then 200 when 'hyper' then 300
    else 0 end;
$$;
