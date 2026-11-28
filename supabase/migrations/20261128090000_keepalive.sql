-- TCG Booster — ping para mantener vivo el proyecto (el plan gratis se pausa tras 7 días sin uso).
-- La llama a diario .github/workflows/keepalive.yml con la clave publishable. No devuelve datos.
create function public.ping()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now();
$$;

grant execute on function public.ping() to anon, authenticated;
