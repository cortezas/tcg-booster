-- TCG Booster — imágenes de cartas subidas por el admin (juegos sin fuente de imágenes con permiso, p. ej. WWE).
-- Bucket PRIVADO: solo usuarios con cuenta pueden leerlas (con URL firmada); solo el admin las sube.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-images', 'card-images', false, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "card-images: leer con cuenta"
  on storage.objects for select to authenticated
  using (bucket_id = 'card-images');

create policy "card-images: subir admin"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'card-images' and public.is_admin());

create policy "card-images: cambiar admin"
  on storage.objects for update to authenticated
  using (bucket_id = 'card-images' and public.is_admin())
  with check (bucket_id = 'card-images' and public.is_admin());

create policy "card-images: borrar admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'card-images' and public.is_admin());

create table public.card_images (
  game_id      text not null,
  expansion_id text not null,
  card_id      text not null,
  path         text not null,
  updated_at   timestamptz not null default now(),
  primary key (game_id, card_id)
);

create index card_images_expansion_idx on public.card_images (game_id, expansion_id);

alter table public.card_images enable row level security;

create policy "card_images: leer con cuenta" on public.card_images
  for select to authenticated using (true);

create policy "card_images: escribir admin" on public.card_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.card_images to authenticated;
