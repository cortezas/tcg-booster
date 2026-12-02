-- Cartas fundidas con estrellas (rediseño v2, FundidaCard). Va DESPUÉS de *_shop_golden.sql.
-- ★ fundida (10 copias), ★★ forjada (15 copias más), ★★★ ascendida (25 copias más).
-- Para subir al nivel n hacen falta golden_star_cost(n) copias y se gastan todas menos una (normales primero).
-- OJO: los costes están duplicados en el cliente (GOLDEN_STAR_COSTS en collection.repository.ts): cambia los dos.

alter table public.golden_cards
  add column stars smallint not null default 1 check (stars between 1 and 3);

create function public.golden_star_cost(p_stars int)
returns int
language sql
immutable
set search_path = ''
as $$
  select case p_stars when 1 then 10 when 2 then 16 when 3 then 26 else null end;
$$;

-- Sustituye a la de *_shop_golden.sql: ahora sube un nivel cada vez.
create or replace function public.fuse_golden(p_card_id text, p_game_id text, p_expansion_id text)
returns public.collections
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c public.collections;
  v_stars int;
  v_cost int;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into c from public.collections where user_id = v_uid and card_id = p_card_id for update;
  select coalesce(max(stars), 0) into v_stars from public.golden_cards where user_id = v_uid and card_id = p_card_id;
  if v_stars >= 3 then
    raise exception 'Ya tiene el nivel máximo' using errcode = 'P0001', hint = 'already';
  end if;
  v_cost := public.golden_star_cost(v_stars + 1);
  if c.user_id is null or c.count < v_cost then
    raise exception 'Hacen falta % copias', v_cost using errcode = 'P0001', hint = 'not_enough';
  end if;
  if v_stars = 0 then
    insert into public.golden_cards (user_id, card_id, game_id, expansion_id, stars)
    values (v_uid, p_card_id, c.game_id, c.expansion_id, 1);
  else
    update public.golden_cards set stars = v_stars + 1, created_at = now()
     where user_id = v_uid and card_id = p_card_id;
  end if;
  -- Se gastan primero las normales: las inversas solo se pierden si no quedan normales.
  update public.collections
     set count = c.count - (v_cost - 1), reverse_count = least(c.reverse_count, c.count - (v_cost - 1))
   where user_id = v_uid and card_id = p_card_id
  returning * into c;
  return c;
end;
$$;

revoke execute on function public.fuse_golden(text, text, text) from public, anon;
grant execute on function public.fuse_golden(text, text, text) to authenticated;
grant execute on function public.golden_star_cost(int) to authenticated;
