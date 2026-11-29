-- TCG Booster — mejores cartas de cada usuario en un juego (hasta p_limit, por rareza), para que el cliente
-- elija la de más valor de mercado (ranking "Mejor carta" por precio; si no hay precio, por rareza).
create function public.social_top_pulls(p_game text, p_limit integer default 12)
returns table (user_id uuid, expansion_id text, card jsonb, opened_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.user_id, x.expansion_id, x.card, x.opened_at
  from (
    select o.user_id, o.expansion_id, c.card, o.opened_at,
           row_number() over (partition by o.user_id order by public.pull_score(c.card) desc, o.opened_at desc) as rn
    from public.pack_openings o
    cross join lateral jsonb_array_elements(o.cards) as c(card)
    where o.game_id = p_game and public.pull_score(c.card) >= 4
  ) x
  where x.rn <= least(greatest(p_limit, 1), 30);
$$;

grant execute on function public.social_top_pulls(text, integer) to authenticated;
