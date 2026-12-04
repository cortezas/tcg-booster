-- Hotfix 02-12-2026: el límite diario de sobres sube de 1.000 a 3.000 por persona (día de Madrid).
-- Solo cambia el valor: el trigger pack_openings_daily_limit (pack_limit_check) ya lee public.daily_pack_limit().
-- Duplicado en el cliente: DAILY_PACK_LIMIT en src/app/core/economy/limits.ts.

create or replace function public.daily_pack_limit() returns integer
language sql immutable as $$ select 3000 $$;
