-- Crea el perfil de los usuarios que ya existían antes del trigger on_auth_user_created
-- (p. ej. el admin creado en el panel antes de aplicar las migraciones). Idempotente.
insert into public.profiles (id, username)
select u.id, coalesce(u.raw_user_meta_data ->> 'username', split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict do nothing;
