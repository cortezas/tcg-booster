-- Rediseño v2 (fase 10): Pase Élite comprado con polvo (incluye lo ya alcanzado).
-- Precio DUPLICADO en src/app/core/economy/season.ts (`ELITE_PRICE`): cambia los dos.
-- Sigue valiendo el desbloqueo antiguo (5 retos semanales en la temporada); eso lo decide el cliente, como antes.

create table public.season_elite (
  user_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  season    text not null,
  price     integer not null,
  bought_at timestamptz not null default now(),
  primary key (user_id, season)
);

alter table public.season_elite enable row level security;
create policy "season_elite: ver el propio" on public.season_elite for select to authenticated using (user_id = auth.uid());
grant select on public.season_elite to authenticated;

create function public.season_elite_price()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 20000;
$$;

-- Compra atómica: descuenta el polvo con el precio del SERVIDOR. Si ya lo tenías, no cobra.
create function public.season_buy_elite(p_season text)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_price integer := public.season_elite_price();
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_season is null or char_length(p_season) > 20 then
    raise exception 'Temporada no válida' using errcode = '22023';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if exists (select 1 from public.season_elite where user_id = v_uid and season = p_season) then
    return w;
  end if;
  if w.dust < v_price then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;
  insert into public.season_elite (user_id, season, price) values (v_uid, p_season, v_price);
  update public.wallets set dust = dust - v_price, updated_at = now() where user_id = v_uid returning * into w;
  return w;
end;
$$;

revoke execute on function public.season_buy_elite(text) from public, anon;
grant execute on function public.season_buy_elite(text) to authenticated;
