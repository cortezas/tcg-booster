-- TCG Booster — puntos para el ranking: cartas distintas sacadas de sobres por usuario y nivel de rareza
-- (desde rara). El resto del cálculo (cartas, expansiones completas, juegos) se hace en el cliente con
-- social_expansion_counts y los totales de cada expansión (points.ts).
create function public.social_tier_counts()
returns table (user_id uuid, tier text, cards bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.user_id, c.card ->> 'tier', count(distinct c.card ->> 'cardId')
  from public.pack_openings o
  cross join lateral jsonb_array_elements(o.cards) as c(card)
  where c.card ->> 'tier' in ('rare', 'holo', 'ultra', 'illustration', 'special', 'hyper')
  group by o.user_id, c.card ->> 'tier';
$$;

grant execute on function public.social_tier_counts() to authenticated;
