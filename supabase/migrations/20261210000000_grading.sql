-- Tasación «Bóveda · Tasación» (07-12-2026, fase 2). Una copia concreta de una carta se manda a tasar: sale de la
-- colección normal (no se puede convertir ni fundir) y vuelve en una funda con su nota del 1 al 10.
-- La nota la sortea el servidor al mandarla y NO se ve hasta que está lista (`ready_at`): la columna `grade` no es
-- legible directamente (solo con `my_gradings()`), para que nadie la mire antes de tiempo.
-- Valores provisionales: los mismos que `src/app/core/grading/grading-config.ts` (si cambian allí, cambiarlos aquí).

create sequence if not exists public.graded_cert_seq start 10000001;

create table if not exists public.graded_cards (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  card_id      text not null,
  game_id      text not null,
  expansion_id text not null,
  rarity       text not null default '',
  grade        smallint not null check (grade between 1 and 10),
  subgrades    jsonb not null,
  cert         bigint not null unique default nextval('public.graded_cert_seq'),
  express      boolean not null default false,
  price        integer not null check (price >= 0),
  created_at   timestamptz not null default now(),
  ready_at     timestamptz not null,
  revealed_at  timestamptz
);

create index if not exists graded_cards_user_idx on public.graded_cards (user_id, created_at desc);

alter table public.graded_cards enable row level security;
create policy "graded_cards: lectura del propio" on public.graded_cards for select to authenticated using (user_id = auth.uid());
-- Todas las columnas menos la nota y las subnotas (esas, con my_gradings() cuando ya está lista).
grant select (id, user_id, card_id, game_id, expansion_id, rarity, cert, express, price, created_at, ready_at, revealed_at)
  on public.graded_cards to authenticated;

-- Nota al azar: 1 1,5 % · 2 3 % · 3 5 % · 4 10 % · 5 15 % · 6 22 % · 7 24 % · 8 15 % · 9 4 % · 10 0,5 %.
create or replace function public.grading_roll()
returns smallint
language plpgsql
volatile
set search_path = ''
as $$
declare
  r numeric := random() * 100;
  odds numeric[] := array[1.5, 3, 5, 10, 15, 22, 24, 15, 4, 0.5];
  i int;
begin
  for i in 1..10 loop
    r := r - odds[i];
    if r < 0 then
      return i;
    end if;
  end loop;
  return 10;
end;
$$;

-- Subnotas: una (al azar) es la nota y el resto la superan en 0, 0,5 o 1 (hasta 10). Igual que `subgradesFor`.
create or replace function public.grading_subgrades(p_grade smallint)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  keys text[] := array['centering', 'corners', 'edges', 'surface'];
  low int := 1 + floor(random() * 4)::int;
  v_out jsonb := '{}'::jsonb;
  i int;
begin
  for i in 1..4 loop
    v_out := v_out || jsonb_build_object(
      keys[i],
      case when i = low then p_grade::numeric else least(10, p_grade + floor(random() * 3) * 0.5) end
    );
  end loop;
  return v_out;
end;
$$;

-- Precio: 10 % de lo que cuesta fabricarla (mínimo 20); exprés, el doble.
create or replace function public.grading_price(p_game_id text, p_expansion_id text, p_rarity text, p_tier text, p_express boolean)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(20, round(public.card_craft_cost(p_game_id, p_expansion_id, p_rarity, p_tier) * 0.1)::int)
         * case when p_express then 2 else 1 end;
$$;

-- Lo que ve el cliente de una tasación: la nota solo si ya está lista.
create or replace function public.grading_json(g public.graded_cards)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id, 'card_id', g.card_id, 'game_id', g.game_id, 'expansion_id', g.expansion_id, 'rarity', g.rarity,
    'cert', g.cert, 'express', g.express, 'price', g.price, 'created_at', g.created_at, 'ready_at', g.ready_at,
    'revealed_at', g.revealed_at,
    'grade', case when g.ready_at <= now() then g.grade end,
    'subgrades', case when g.ready_at <= now() then g.subgrades end
  );
$$;

-- Mandar a tasar una copia repetida (la del álbum no se toca). Cobra el polvo y sortea la nota.
create or replace function public.grade_card(p_card_id text, p_tier text, p_rarity text, p_express boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c public.collections;
  w public.wallets;
  g public.graded_cards;
  v_price integer;
  v_grade smallint;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into c from public.collections where user_id = v_uid and card_id = p_card_id for update;
  if c.user_id is null or c.count < 2 then
    raise exception 'Necesitas una repetida: la copia del álbum no se toca' using errcode = 'P0001', hint = 'not_enough';
  end if;
  if c.game_id in ('vinilos', 'videojuegos', 'cs2') then
    raise exception 'Solo se tasan cartas de juegos de cartas' using errcode = 'P0001', hint = 'not_card';
  end if;
  v_price := public.grading_price(c.game_id, c.expansion_id, coalesce(p_rarity, ''), p_tier, coalesce(p_express, false));
  if v_price is null then
    raise exception 'Rareza no válida' using errcode = '22023';
  end if;

  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < v_price then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;

  -- Sale una copia (primero las normales, como al fundir).
  update public.collections
     set count = c.count - 1, reverse_count = least(c.reverse_count, c.count - 1)
   where user_id = v_uid and card_id = p_card_id;

  update public.wallets set dust = dust - v_price, updated_at = now() where user_id = v_uid returning * into w;

  v_grade := public.grading_roll();
  insert into public.graded_cards (user_id, card_id, game_id, expansion_id, rarity, grade, subgrades, express, price, ready_at)
  values (
    v_uid, p_card_id, c.game_id, c.expansion_id, coalesce(p_rarity, ''), v_grade, public.grading_subgrades(v_grade),
    coalesce(p_express, false),
    -- Se guarda el precio normal: «Acabar ya» cobra otra vez lo mismo (exprés = el doble).
    case when p_express then v_price / 2 else v_price end,
    case when p_express then now() else now() + interval '1 hour' end
  )
  returning * into g;

  return jsonb_build_object('wallet', to_jsonb(w), 'grading', public.grading_json(g));
end;
$$;

-- Acabar ya con Exprés: cobra la diferencia (otra vez el precio normal) y la deja lista.
create or replace function public.rush_grading(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  g public.graded_cards;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into g from public.graded_cards where id = p_id and user_id = v_uid for update;
  if g.id is null then
    raise exception 'No existe esa tasación' using errcode = 'P0001', hint = 'not_found';
  end if;
  if g.ready_at <= now() then
    return jsonb_build_object('wallet', to_jsonb(public.my_wallet()), 'grading', public.grading_json(g));
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < g.price then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  update public.wallets set dust = dust - g.price, updated_at = now() where user_id = v_uid returning * into w;
  update public.graded_cards set ready_at = now(), express = true where id = p_id returning * into g;
  return jsonb_build_object('wallet', to_jsonb(w), 'grading', public.grading_json(g));
end;
$$;

-- Revelar (después de mantener pulsado): marca la fecha. Solo si ya está lista.
create or replace function public.reveal_grading(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  g public.graded_cards;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  update public.graded_cards
     set revealed_at = coalesce(revealed_at, now())
   where id = p_id and user_id = v_uid and ready_at <= now()
  returning * into g;
  if g.id is null then
    raise exception 'Aún no está lista' using errcode = 'P0001', hint = 'not_ready';
  end if;
  return public.grading_json(g);
end;
$$;

-- Mis tasaciones (las más recientes primero), con la nota de las que ya están listas.
create or replace function public.my_gradings()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.grading_json(g) from public.graded_cards g where g.user_id = auth.uid() order by g.created_at desc;
$$;

revoke execute on function public.grading_roll() from public, anon, authenticated;
revoke execute on function public.grading_subgrades(smallint) from public, anon, authenticated;
revoke execute on function public.grading_json(public.graded_cards) from public, anon, authenticated;
revoke execute on function public.grading_price(text, text, text, text, boolean) from public, anon;
revoke execute on function public.grade_card(text, text, text, boolean) from public, anon;
revoke execute on function public.rush_grading(bigint) from public, anon;
revoke execute on function public.reveal_grading(bigint) from public, anon;
revoke execute on function public.my_gradings() from public, anon;
grant execute on function public.grading_price(text, text, text, text, boolean) to authenticated;
grant execute on function public.grade_card(text, text, text, boolean) to authenticated;
grant execute on function public.rush_grading(bigint) to authenticated;
grant execute on function public.reveal_grading(bigint) to authenticated;
grant execute on function public.my_gradings() to authenticated;
