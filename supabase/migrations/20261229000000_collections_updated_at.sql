-- Descarga incremental de la colección (16-12-2026): aviso de Supabase por pasar el tráfico del plan gratis.
-- La app guardaba en cada arranque la colección entera (hasta 15.000 filas, 16 páginas); ahora se guarda una copia en
-- el dispositivo y solo pide las filas con `updated_at` posterior a la última que vio. Las filas no se borran nunca
-- (al convertir en polvo o vender, `count` baja a 0), salvo al vaciar la colección, que borra también la copia local.

alter table public.collections add column if not exists updated_at timestamptz not null default now();

create index if not exists collections_user_updated_idx on public.collections (user_id, updated_at);

create or replace function public.collections_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Hora real (no la del inicio de la transacción): la app pide desde la última que vio, con margen.
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists collections_touch on public.collections;
create trigger collections_touch
  before insert or update on public.collections
  for each row execute function public.collections_touch();
