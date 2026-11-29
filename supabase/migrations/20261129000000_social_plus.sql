-- TCG Booster — más social: sobre del día, retos semanales, reacciones, binder, mercadillo y duelos.

-- ───────────── Tipo de sobre y sobre del día ─────────────
-- kind: null = normal; 'daily' = sobre del día (1 por usuario y día local, `daily_day`); 'box' = de una caja;
-- 'duel' = de un duelo.
alter table public.pack_openings add column kind text check (kind in ('daily', 'box', 'duel'));
alter table public.pack_openings add column daily_day date;
create unique index pack_openings_daily_once on public.pack_openings (user_id, daily_day) where daily_day is not null;
create index pack_openings_daily_idx on public.pack_openings (daily_day) where daily_day is not null;

-- ───────────── Retos semanales ─────────────
-- Los retos y su progreso se calculan en el cliente (del histórico); al completarlos se "reclaman" aquí y suman
-- puntos al ranking (points.ts). Entre amigos: se confía en el cliente, como con las rarezas del polvo.
create table public.challenge_claims (
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  week         text not null,
  challenge_id text not null,
  points       integer not null default 100 check (points between 0 and 500),
  claimed_at   timestamptz not null default now(),
  primary key (user_id, week, challenge_id)
);

alter table public.challenge_claims enable row level security;
create policy "challenge_claims: lectura para autenticados"
  on public.challenge_claims for select to authenticated using (true);
create policy "challenge_claims: reclamar los propios"
  on public.challenge_claims for insert to authenticated with check (user_id = auth.uid());
grant select, insert on public.challenge_claims to authenticated;

-- ───────────── Reacciones en el muro ─────────────
create table public.reactions (
  opening_id bigint not null references public.pack_openings (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji      text not null check (emoji in ('fire', 'wow', 'cry', 'clap')),
  created_at timestamptz not null default now(),
  primary key (opening_id, user_id, emoji)
);

alter table public.reactions enable row level security;
create policy "reactions: lectura para autenticados"
  on public.reactions for select to authenticated using (true);
create policy "reactions: poner las propias"
  on public.reactions for insert to authenticated with check (user_id = auth.uid());
create policy "reactions: quitar las propias"
  on public.reactions for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.reactions to authenticated;

-- ───────────── Binder ("mi top 9") ─────────────
-- [{gameId, expansionId, cardId}] (máx. 9), visible para los amigos en su perfil.
alter table public.profiles
  add column binder jsonb not null default '[]'::jsonb
  check (jsonb_typeof(binder) = 'array' and jsonb_array_length(binder) <= 9);
grant update (binder) on public.profiles to authenticated;

-- ───────────── Mercadillo ─────────────
-- Vender una repetida por polvo: al ponerla a la venta la copia sale de la colección (queda "en el puesto");
-- al venderse, el polvo va al vendedor y la carta al comprador; al retirarla, vuelve. Todo por funciones atómicas.
create table public.market_listings (
  id           bigint generated always as identity primary key,
  seller       uuid not null references public.profiles (id) on delete cascade,
  buyer        uuid references public.profiles (id) on delete set null,
  card_id      text not null,
  game_id      text not null,
  expansion_id text not null,
  reverse      boolean not null default false,
  price        integer not null check (price between 1 and 100000),
  -- {name, rarity, tier, imageSmall, expansionName}: solo para mostrar.
  card         jsonb not null default '{}'::jsonb,
  status       text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);

create index market_open_idx on public.market_listings (status, created_at desc);

alter table public.market_listings enable row level security;
create policy "market_listings: lectura para autenticados"
  on public.market_listings for select to authenticated using (true);
grant select on public.market_listings to authenticated;

create function public.list_card(p_card_id text, p_price integer, p_card jsonb)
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
  if p_price is null or p_price < 1 or p_price > 100000 then
    raise exception 'Precio no válido' using errcode = '22023';
  end if;
  select * into c from public.collections where user_id = v_uid and card_id = p_card_id for update;
  if not found or c.count < 2 then
    raise exception 'Solo puedes vender repetidas' using errcode = 'P0001', hint = 'not_duplicate';
  end if;
  -- Se vende primero una copia normal; si todas son holo inverso, una inversa (siempre queda ≥1 copia).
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

create function public.buy_listing(p_id bigint)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  l public.market_listings;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into l from public.market_listings where id = p_id for update;
  if not found or l.status <> 'open' then
    raise exception 'Ya no está a la venta' using errcode = 'P0001', hint = 'not_open';
  end if;
  if l.seller = v_uid then
    raise exception 'Es tu propia carta' using errcode = 'P0001', hint = 'own_listing';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < l.price then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  update public.wallets set dust = dust - l.price, updated_at = now() where user_id = v_uid returning * into w;
  insert into public.wallets (user_id) values (l.seller) on conflict do nothing;
  update public.wallets set dust = dust + l.price, updated_at = now() where user_id = l.seller;
  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count)
  values (v_uid, l.card_id, l.game_id, l.expansion_id, 1, case when l.reverse then 1 else 0 end)
  on conflict (user_id, card_id) do update
    set count = c.count + 1, reverse_count = c.reverse_count + excluded.reverse_count;
  update public.market_listings set status = 'sold', buyer = v_uid, resolved_at = now() where id = p_id;
  return w;
end;
$$;

create function public.cancel_listing(p_id bigint)
returns public.market_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  l public.market_listings;
begin
  select * into l from public.market_listings where id = p_id for update;
  if not found or l.seller <> v_uid or l.status <> 'open' then
    raise exception 'No se puede retirar' using errcode = 'P0001', hint = 'not_open';
  end if;
  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count)
  values (v_uid, l.card_id, l.game_id, l.expansion_id, 1, case when l.reverse then 1 else 0 end)
  on conflict (user_id, card_id) do update
    set count = c.count + 1, reverse_count = c.reverse_count + excluded.reverse_count;
  update public.market_listings set status = 'cancelled', resolved_at = now() where id = p_id returning * into l;
  return l;
end;
$$;

grant execute on function public.list_card(text, integer, jsonb) to authenticated;
grant execute on function public.buy_listing(bigint) to authenticated;
grant execute on function public.cancel_listing(bigint) to authenticated;

-- ───────────── Duelos de sobres ─────────────
-- Un amigo reta a otro en una expansión; cada uno abre un sobre de duelo y gana el de mejor carta
-- (puntuación = mejor pull_score × 100 + suma de pull_score, para desempatar).
create table public.duels (
  id                 bigint generated always as identity primary key,
  challenger         uuid not null references public.profiles (id) on delete cascade,
  opponent           uuid not null references public.profiles (id) on delete cascade,
  game_id            text not null,
  expansion_id       text not null,
  expansion_name     text not null,
  status             text not null default 'pending' check (status in ('pending', 'done', 'declined')),
  challenger_opening bigint references public.pack_openings (id) on delete set null,
  opponent_opening   bigint references public.pack_openings (id) on delete set null,
  challenger_score   integer,
  opponent_score     integer,
  created_at         timestamptz not null default now(),
  resolved_at        timestamptz,
  check (challenger <> opponent)
);

create index duels_people_idx on public.duels (challenger, opponent, created_at desc);

alter table public.duels enable row level security;
create policy "duels: ver los propios"
  on public.duels for select to authenticated using (auth.uid() in (challenger, opponent));
grant select on public.duels to authenticated;

create function public.create_duel(p_opponent uuid, p_game_id text, p_expansion_id text, p_expansion_name text)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  d public.duels;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_opponent = v_uid then
    raise exception 'No puedes retarte a ti mismo' using errcode = '22023';
  end if;
  insert into public.duels (challenger, opponent, game_id, expansion_id, expansion_name)
  values (v_uid, p_opponent, p_game_id, p_expansion_id, p_expansion_name)
  returning * into d;
  return d;
end;
$$;

create function public.submit_duel(p_duel bigint, p_opening bigint)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  d public.duels;
  o public.pack_openings;
  v_score integer;
begin
  select * into d from public.duels where id = p_duel for update;
  if not found or d.status <> 'pending' or v_uid not in (d.challenger, d.opponent) then
    raise exception 'Duelo no válido' using errcode = 'P0001', hint = 'not_pending';
  end if;
  select * into o from public.pack_openings where id = p_opening;
  if not found or o.user_id <> v_uid or o.game_id <> d.game_id or o.expansion_id <> d.expansion_id
     or o.opened_at < d.created_at - interval '1 minute' then
    raise exception 'Ese sobre no vale para el duelo' using errcode = 'P0001', hint = 'bad_opening';
  end if;
  select max(public.pull_score(c)) * 100 + sum(public.pull_score(c)) into v_score
    from jsonb_array_elements(o.cards) as c;
  if v_uid = d.challenger then
    if d.challenger_opening is not null then
      raise exception 'Ya has abierto tu sobre' using errcode = 'P0001', hint = 'already';
    end if;
    update public.duels set challenger_opening = p_opening, challenger_score = v_score where id = p_duel returning * into d;
  else
    if d.opponent_opening is not null then
      raise exception 'Ya has abierto tu sobre' using errcode = 'P0001', hint = 'already';
    end if;
    update public.duels set opponent_opening = p_opening, opponent_score = v_score where id = p_duel returning * into d;
  end if;
  if d.challenger_score is not null and d.opponent_score is not null then
    update public.duels set status = 'done', resolved_at = now() where id = p_duel returning * into d;
  end if;
  return d;
end;
$$;

create function public.decline_duel(p_duel bigint)
returns public.duels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  d public.duels;
begin
  select * into d from public.duels where id = p_duel for update;
  if not found or d.status <> 'pending' or d.opponent <> v_uid or d.opponent_opening is not null then
    raise exception 'No se puede rechazar' using errcode = 'P0001', hint = 'not_pending';
  end if;
  update public.duels set status = 'declined', resolved_at = now() where id = p_duel returning * into d;
  return d;
end;
$$;

grant execute on function public.create_duel(uuid, text, text, text) to authenticated;
grant execute on function public.submit_duel(bigint, bigint) to authenticated;
grant execute on function public.decline_duel(bigint) to authenticated;
