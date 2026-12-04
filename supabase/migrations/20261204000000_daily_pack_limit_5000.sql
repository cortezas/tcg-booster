-- Límite diario de sobres: 5.000 por persona (04-12-2026; antes 3.000). Duplicado en el cliente:
-- DAILY_PACK_LIMIT en src/app/core/economy/limits.ts (cambia los dos).
create or replace function public.daily_pack_limit() returns integer
language sql immutable as $$ select 5000 $$;
