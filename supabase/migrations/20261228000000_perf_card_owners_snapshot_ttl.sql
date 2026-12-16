-- Rendimiento (16-12-2026): la base de datos volvía a ir lenta (CPU al límite del servidor pequeño).
-- 1) «¿Quién tiene esta carta?» (`collections` por card_id, ~2.600 llamadas) recorría la tabla entera: 150-650 ms.
--    Con este índice, unos milisegundos.
-- 2) Los agregados de Social (`social_snapshot`: ranking, rarezas, mejores tiradas; 1-2,5 s cada uno) se recalculaban
--    cada minuto: ahora cada 5 minutos (el ranking tarda un poco más en moverse; el resto igual).
create index if not exists collections_card_count_idx on public.collections (card_id, count desc);

create or replace function public.social_snapshot(p_key text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v   jsonb;
  at  timestamptz;
  ttl constant interval := interval '5 minutes';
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

