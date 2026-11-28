-- TCG Booster — favoritas y lista de deseos.
-- Cada uno marca las suyas; los amigos pueden VER la lista de deseos (útil para los cambios).

create table public.card_marks (
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  card_id      text not null,
  kind         text not null check (kind in ('fav', 'wish')),
  game_id      text not null,
  expansion_id text not null,
  created_at   timestamptz not null default now(),
  primary key (user_id, card_id, kind)
);

create index card_marks_user_kind_idx on public.card_marks (user_id, kind);

alter table public.card_marks enable row level security;

create policy "card_marks: lectura para autenticados"
  on public.card_marks for select to authenticated using (true);

create policy "card_marks: insertar las propias"
  on public.card_marks for insert to authenticated with check (user_id = auth.uid());

create policy "card_marks: borrar las propias"
  on public.card_marks for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.card_marks to authenticated;
