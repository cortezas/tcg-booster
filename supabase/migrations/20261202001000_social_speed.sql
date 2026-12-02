-- TCG Booster — Social más rápido.
-- social_tier_counts, social_best_pulls y social_top_pulls recorrían TODAS las cartas de TODOS los sobres
-- (≈37.000 sobres × 10 cartas en jsonb) en cada llamada: 1-2 s de media y hasta el tiempo máximo (8 s), así que el
-- ranking y los amigos fallaban. Ahora leen `pulled_cards`: una fila por usuario y carta sacada de sobres (la mejor
-- copia: más rara/inversa y, a igualdad, la más reciente), que mantiene un trigger al guardar cada sobre.
-- Va sola (antes que las de la tienda, que esperan al lanzamiento): no cambia nada a la vista, solo la velocidad.
-- Borrar un sobre no la quita (igual que el contador diario): son "cartas que te han salido alguna vez".

-- ───────────── Historial ordenado ─────────────
-- getOpenings ordena por (opened_at desc, id): con este índice no hay que ordenar todos los sobres del usuario.
create index if not exists pack_openings_user_opened_id_idx on public.pack_openings (user_id, opened_at desc, id);

-- ───────────── Cartas sacadas de sobres ─────────────
create table public.pulled_cards (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  card_id        text not null,
  game_id        text not null,
  expansion_id   text not null,
  expansion_name text not null,
  tier           text,
  score          integer not null,
  card           jsonb not null,
  opened_at      timestamptz not null,
  primary key (user_id, card_id)
);

create index pulled_cards_best_idx on public.pulled_cards (user_id, game_id, score desc, opened_at desc);

alter table public.pulled_cards enable row level security;
create policy "pulled_cards: lectura para autenticados"
  on public.pulled_cards for select to authenticated using (true);
-- Sin escrituras: solo el trigger (security definer).
grant select on public.pulled_cards to authenticated;

-- Relleno inicial con todo el histórico.
insert into public.pulled_cards (user_id, card_id, game_id, expansion_id, expansion_name, tier, score, card, opened_at)
select distinct on (o.user_id, c.card ->> 'cardId')
       o.user_id, c.card ->> 'cardId', o.game_id, o.expansion_id, o.expansion_name, c.card ->> 'tier',
       public.pull_score(c.card), c.card, o.opened_at
from public.pack_openings o
cross join lateral jsonb_array_elements(o.cards) as c(card)
where c.card ->> 'cardId' is not null
order by o.user_id, c.card ->> 'cardId', public.pull_score(c.card) desc, o.opened_at desc;

create function public.pulled_cards_track()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.pulled_cards (user_id, card_id, game_id, expansion_id, expansion_name, tier, score, card, opened_at)
  select distinct on (c.card ->> 'cardId')
         new.user_id, c.card ->> 'cardId', new.game_id, new.expansion_id, new.expansion_name, c.card ->> 'tier',
         public.pull_score(c.card), c.card, new.opened_at
  from jsonb_array_elements(new.cards) as c(card)
  where c.card ->> 'cardId' is not null
  order by c.card ->> 'cardId', public.pull_score(c.card) desc
  on conflict (user_id, card_id) do update
    set game_id = excluded.game_id,
        expansion_id = excluded.expansion_id,
        expansion_name = excluded.expansion_name,
        tier = excluded.tier,
        score = excluded.score,
        card = excluded.card,
        opened_at = excluded.opened_at
    where (excluded.score, excluded.opened_at) >= (public.pulled_cards.score, public.pulled_cards.opened_at);
  return null;
exception when others then
  -- Nunca impedir que se guarde un sobre por esto: como mucho, el ranking no ve esa carta.
  raise warning 'pulled_cards_track: %', sqlerrm;
  return null;
end;
$$;

revoke all on function public.pulled_cards_track() from public, anon, authenticated;

create trigger pack_openings_track_pulls
  after insert on public.pack_openings
  for each row execute function public.pulled_cards_track();

-- ───────────── Funciones del ranking (misma firma y resultado) ─────────────
create or replace function public.social_tier_counts()
returns table (user_id uuid, tier text, cards bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.user_id, p.tier, count(*)
  from public.pulled_cards p
  where p.tier in ('rare', 'holo', 'ultra', 'illustration', 'special', 'hyper')
  group by p.user_id, p.tier;
$$;

create or replace function public.social_best_pulls()
returns table (user_id uuid, game_id text, card jsonb, expansion_name text, opened_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (p.user_id, p.game_id)
         p.user_id, p.game_id, p.card, p.expansion_name, p.opened_at
  from public.pulled_cards p
  order by p.user_id, p.game_id, p.score desc, p.opened_at desc;
$$;

create or replace function public.social_top_pulls(p_game text, p_limit integer default 12)
returns table (user_id uuid, expansion_id text, card jsonb, opened_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.user_id, x.expansion_id, x.card, x.opened_at
  from (
    select p.user_id, p.expansion_id, p.card, p.opened_at,
           row_number() over (partition by p.user_id order by p.score desc, p.opened_at desc) as rn
    from public.pulled_cards p
    where p.game_id = p_game and p.score >= 4
  ) x
  where x.rn <= least(greatest(p_limit, 1), 30);
$$;
