-- Registro de avisos push (11-12-2026): cada envío de la Edge Function `notify` con su resultado (enviado, o el código
-- que devuelve Apple/Google), para saber por qué no llegan. Solo lo escribe y lee la service key (sin políticas ni grants).
-- Se borra lo de más de 30 días al escribir.

create table if not exists public.push_log (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id    uuid,
  kind       text,
  host       text,
  status     integer,
  ok         boolean not null,
  error      text
);

create index if not exists push_log_created_idx on public.push_log (created_at desc);

alter table public.push_log enable row level security;
revoke all on public.push_log from public, anon, authenticated;
