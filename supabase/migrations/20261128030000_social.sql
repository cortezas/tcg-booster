-- TCG Booster — social: ranking, mejores cartas y progreso por expansión de cada usuario.
-- Todas son `security invoker`: se ejecutan con RLS, que ya deja a los autenticados leer
-- perfiles, colecciones y sobres de los demás (y a nadie sin sesión).

-- Puntuación de una carta del histórico (pack_openings.cards[]): igual que pullScore() en el cliente.
create function public.pull_score(card jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(
           array_position(
             array['common','uncommon','rare','holo','ultra','illustration','special','hyper'],
             card ->> 'tier'
           ) - 1,
           0
         ) * 2
         + case when coalesce((card ->> 'reverse')::boolean, false) then 1 else 0 end;
$$;

-- Una fila por usuario: cartas distintas, cartas totales, sobres y último sobre.
create function public.social_leaderboard()
returns table (
  user_id        uuid,
  username       text,
  unique_cards   bigint,
  total_cards    bigint,
  packs          bigint,
  last_opened_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id,
         p.username,
         coalesce(c.unique_cards, 0),
         coalesce(c.total_cards, 0),
         coalesce(o.packs, 0),
         o.last_opened_at
  from public.profiles p
  left join (
    select user_id, count(*) as unique_cards, sum(count) as total_cards
    from public.collections
    group by user_id
  ) c on c.user_id = p.id
  left join (
    select user_id, count(*) as packs, max(opened_at) as last_opened_at
    from public.pack_openings
    group by user_id
  ) o on o.user_id = p.id;
$$;

-- Cartas distintas por usuario y expansión (para el % completado y las expansiones completas).
create function public.social_expansion_counts()
returns table (user_id uuid, game_id text, expansion_id text, unique_cards bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select user_id, game_id, expansion_id, count(*)
  from public.collections
  group by user_id, game_id, expansion_id;
$$;

-- Mejor carta sacada por cada usuario (a igual valor, la más reciente).
create function public.social_best_pulls()
returns table (user_id uuid, game_id text, card jsonb, expansion_name text, opened_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (o.user_id)
         o.user_id, o.game_id, c.card, o.expansion_name, o.opened_at
  from public.pack_openings o
  cross join lateral jsonb_array_elements(o.cards) as c(card)
  order by o.user_id, public.pull_score(c.card) desc, o.opened_at desc;
$$;

-- Muro de actividad: busca por fecha de todos los usuarios.
create index pack_openings_opened_idx on public.pack_openings (opened_at desc);

grant execute on function public.pull_score(jsonb) to authenticated;
grant execute on function public.social_leaderboard() to authenticated;
grant execute on function public.social_expansion_counts() to authenticated;
grant execute on function public.social_best_pulls() to authenticated;
