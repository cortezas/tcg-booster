-- TCG Booster — pase de temporada.
-- La experiencia y el nivel se calculan en el cliente (del histórico de sobres, como los logros); aquí se guarda lo
-- reclamado y lo gastado. Entre amigos se confía en el cliente para el nivel (igual que con los retos).
-- kind: 'dust' (polvo, se suma al monedero al reclamar), 'wild_rare' | 'wild_ultra' | 'wild_special' | 'wild_star'
-- (comodines: una carta que te falte), 'hit_pack' | 'gold_pack' (sobres con hit / dorados), 'back' (dorso),
-- 'title' (título del perfil), 'card' (carta exclusiva de la temporada).

create table public.season_claims (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  season     text not null,
  reward_id  text not null,
  kind       text not null,
  amount     integer not null default 1 check (amount between 0 and 5000),
  claimed_at timestamptz not null default now(),
  primary key (user_id, season, reward_id)
);

create table public.season_uses (
  id       bigint generated always as identity primary key,
  user_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  season   text not null,
  kind     text not null,
  card_id  text,
  used_at  timestamptz not null default now()
);

create index season_uses_user_idx on public.season_uses (user_id, season, kind);

alter table public.season_claims enable row level security;
alter table public.season_uses enable row level security;
create policy "season_claims: ver los propios" on public.season_claims for select to authenticated using (user_id = auth.uid());
create policy "season_uses: ver los propios" on public.season_uses for select to authenticated using (user_id = auth.uid());
grant select on public.season_claims, public.season_uses to authenticated;

-- Título del perfil (lo ven los amigos).
alter table public.profiles add column title text check (title is null or char_length(title) <= 40);
grant update (title) on public.profiles to authenticated;

-- Unidades disponibles de un tipo: reclamadas menos gastadas.
create function public.season_available(p_user uuid, p_season text, p_kind text)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce((select sum(amount) from public.season_claims where user_id = p_user and season = p_season and kind = p_kind), 0)::int
       - (select count(*) from public.season_uses where user_id = p_user and season = p_season and kind = p_kind)::int;
$$;

-- Reclamar un premio (una vez). El polvo va al monedero.
create function public.season_claim(p_season text, p_reward text, p_kind text, p_amount integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_kind not in ('dust', 'wild_rare', 'wild_ultra', 'wild_special', 'wild_star', 'hit_pack', 'gold_pack', 'back', 'title', 'card') then
    raise exception 'Premio no válido' using errcode = '22023';
  end if;
  insert into public.season_claims (user_id, season, reward_id, kind, amount)
  values (v_uid, p_season, p_reward, p_kind, greatest(0, least(coalesce(p_amount, 1), 5000)));
  if p_kind = 'dust' then
    perform public.my_wallet();
    update public.wallets set dust = dust + greatest(0, least(p_amount, 2000)), updated_at = now() where user_id = v_uid;
  end if;
exception
  when unique_violation then
    raise exception 'Ya reclamado' using errcode = 'P0001', hint = 'already';
end;
$$;

-- Gastar un sobre con hit o dorado.
create function public.season_use_pack(p_season text, p_kind text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_left integer;
begin
  if p_kind not in ('hit_pack', 'gold_pack') then
    raise exception 'Tipo no válido' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text || p_season || p_kind));
  v_left := public.season_available(v_uid, p_season, p_kind);
  if v_left < 1 then
    raise exception 'No te quedan' using errcode = 'P0001', hint = 'none_left';
  end if;
  insert into public.season_uses (user_id, season, kind) values (v_uid, p_season, p_kind);
  return v_left - 1;
end;
$$;

-- Canjear un comodín por una carta (+1 copia).
create function public.season_redeem_wildcard(p_season text, p_kind text, p_card_id text, p_game_id text, p_expansion_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if p_kind not in ('wild_rare', 'wild_ultra', 'wild_special', 'wild_star') then
    raise exception 'Comodín no válido' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_uid::text || p_season || p_kind));
  if public.season_available(v_uid, p_season, p_kind) < 1 then
    raise exception 'No te quedan' using errcode = 'P0001', hint = 'none_left';
  end if;
  insert into public.season_uses (user_id, season, kind, card_id) values (v_uid, p_season, p_kind, p_card_id);
  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count)
  values (v_uid, p_card_id, p_game_id, p_expansion_id, 1)
  on conflict (user_id, card_id) do update set count = c.count + 1;
end;
$$;

grant execute on function public.season_claim(text, text, text, integer) to authenticated;
grant execute on function public.season_use_pack(text, text) to authenticated;
grant execute on function public.season_redeem_wildcard(text, text, text, text, text) to authenticated;
