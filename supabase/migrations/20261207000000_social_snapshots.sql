-- TCG Booster — agregados de Social calculados una vez para todos (06-12-2026).
-- social_leaderboard (2,4 s), social_tier_counts (1,2 s) y social_best_pulls (0,7 s) se calculaban en cada visita de
-- cada usuario a Social, la ficha de un amigo o el perfil. Con varios amigos a la vez la base de datos se quedaba sin
-- CPU y todo lo demás (guardar un sobre, cargar la colección) se iba a 4-8 s y llegaba al tiempo máximo.
-- Ahora `social_snapshot(clave)` devuelve el último resultado guardado si tiene menos de 60 s; si es más viejo lo
-- recalcula UNO solo (cerrojo) y los demás reciben el anterior mientras tanto. El coste ya no crece con la gente.
-- Mismas filas que las funciones originales (que se quedan: el cliente vuelve a ellas si esta no existe).

create table public.social_snapshots (
  key         text primary key,
  value       jsonb not null,
  computed_at timestamptz not null
);

-- Nadie la lee directamente: solo la función (security definer).
alter table public.social_snapshots enable row level security;
revoke all on public.social_snapshots from public, anon, authenticated;

create function public.social_snapshot(p_key text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v   jsonb;
  at  timestamptz;
  ttl constant interval := interval '60 seconds';
begin
  if auth.uid() is null then
    raise exception 'social_snapshot: sin sesión' using errcode = '42501';
  end if;
  if p_key not in ('leaderboard', 'tier_counts', 'best_pulls', 'expansion_counts') then
    raise exception 'social_snapshot: clave desconocida %', p_key using errcode = '22023';
  end if;

  select s.value, s.computed_at into v, at from public.social_snapshots s where s.key = p_key;
  if v is not null and at > clock_timestamp() - ttl then
    return v;
  end if;

  if v is not null then
    -- Viejo: si otro ya lo está recalculando, se devuelve el anterior sin esperar.
    if not pg_try_advisory_xact_lock(hashtext('social_snapshot:' || p_key)) then
      return v;
    end if;
  else
    -- Primera vez: se espera al que lo esté calculando y se usa lo suyo.
    perform pg_advisory_xact_lock(hashtext('social_snapshot:' || p_key));
    select s.value, s.computed_at into v, at from public.social_snapshots s where s.key = p_key;
    if v is not null and at > clock_timestamp() - ttl then
      return v;
    end if;
  end if;

  v := case p_key
    when 'leaderboard'      then (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.social_leaderboard() x)
    when 'tier_counts'      then (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.social_tier_counts() x)
    when 'best_pulls'       then (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.social_best_pulls() x)
    when 'expansion_counts' then (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.social_expansion_counts() x)
  end;

  insert into public.social_snapshots (key, value, computed_at)
  values (p_key, v, clock_timestamp())
  on conflict (key) do update set value = excluded.value, computed_at = excluded.computed_at;
  return v;
end;
$$;

revoke all on function public.social_snapshot(text) from public, anon;
grant execute on function public.social_snapshot(text) to authenticated;

-- ───────────── Pase de temporada sin bajar los sobres enteros ─────────────
-- Al arrancar, la app se bajaba TODOS los sobres de la temporada con sus cartas para calcular la XP y los retos
-- diarios (hasta 6.600 sobres, decenas de MB, en páginas de 1000). Ahora el servidor manda un resumen por sobre:
-- [id, opened_at (ms), game_id, kind, nuevas, holo+, ultra+, especial+] (mismos umbrales que tierScore en el cliente).
create function public.my_opening_digests(p_since timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_array(d.id, d.ms, d.game_id, d.kind, d.new_cards, d.holo, d.ultra, d.big)
                            order by d.ms desc), '[]'::jsonb)
  from (
    select o.id,
           (extract(epoch from o.opened_at) * 1000)::bigint as ms,
           o.game_id,
           o.kind,
           count(*) filter (where coalesce((c.card ->> 'isNew')::boolean, false)) as new_cards,
           count(*) filter (where c.card ->> 'tier' in ('holo', 'ultra', 'illustration', 'special', 'hyper')) as holo,
           count(*) filter (where c.card ->> 'tier' in ('ultra', 'illustration', 'special', 'hyper')) as ultra,
           count(*) filter (where c.card ->> 'tier' in ('special', 'hyper')) as big
    from public.pack_openings o
    left join lateral jsonb_array_elements(o.cards) as c(card) on true
    where o.user_id = auth.uid() and o.opened_at >= p_since
    group by o.id
  ) d;
$$;

revoke all on function public.my_opening_digests(timestamptz) from public, anon;
grant execute on function public.my_opening_digests(timestamptz) to authenticated;
