-- Lanzamiento de la v2 (04-12-2026): hasta la presentación de las 22:00 (Madrid) nadie salvo los admins puede abrir
-- sobres, aunque siga con la versión anterior abierta (sin pantalla de bloqueo hasta que recarga). Límite 0 hasta
-- entonces; después vuelve solo a 5.000 (DAILY_PACK_LIMIT en limits.ts). La usa el trigger pack_limit_check.
create or replace function public.daily_pack_limit() returns integer
language sql stable set search_path = '' as $$
  select case
    when now() < timestamptz '2026-12-04 22:00:00 Europe/Madrid' and not public.is_admin() then 0
    else 5000
  end
$$;
