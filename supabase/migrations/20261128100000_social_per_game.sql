-- TCG Booster — Social por juego: la mejor carta de cada usuario se calcula por juego
-- (antes una sola por usuario, mezclando Pokémon y One Piece).
create or replace function public.social_best_pulls()
returns table (user_id uuid, game_id text, card jsonb, expansion_name text, opened_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (o.user_id, o.game_id)
         o.user_id, o.game_id, c.card, o.expansion_name, o.opened_at
  from public.pack_openings o
  cross join lateral jsonb_array_elements(o.cards) as c(card)
  order by o.user_id, o.game_id, public.pull_score(c.card) desc, o.opened_at desc;
$$;
