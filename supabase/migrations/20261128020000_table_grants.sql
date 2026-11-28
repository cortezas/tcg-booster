-- Permisos explícitos para el rol `authenticated`.
-- Los proyectos nuevos de Supabase ya no conceden privilegios por defecto sobre las
-- tablas de `public` a la Data API: sin GRANT, PostgREST responde 42501 aunque RLS
-- lo permita. RLS sigue decidiendo QUÉ filas; esto solo abre la tabla.
-- `anon` no recibe nada: sin sesión no hay acceso a datos.
-- Toda tabla nueva necesita su GRANT en la misma migración que la crea.

grant usage on schema public to authenticated;

grant select, insert on public.profiles to authenticated;
grant update (avatar_url) on public.profiles to authenticated;

grant select, insert, update, delete on public.collections to authenticated;

grant select, insert, delete on public.pack_openings to authenticated;

grant select, insert on public.local_imports to authenticated;
