-- QA del 09-12-2026: cierra dos huecos de la economía que se podían usar desde la consola.
-- 1) mission_claim: los sobres de premio (con hit / dorados) los decide el servidor por el id de la misión, igual que
--    `missionBonus` del cliente (src/app/core/missions/missions.ts); `p_pack`/`p_pack_n` se ignoran. Antes cualquiera
--    podía pedir 3 sobres dorados en cada llamada con ids inventados.
-- 2) grade_card: LEGO y cine tampoco se tasan (el cliente ya no lo ofrecía; el servidor lo dejaba).

create or replace function public.mission_bonus(p_id text, out kind text, out amount integer)
language plpgsql
immutable
set search_path to ''
as $$
declare
  p text := split_part(p_id, ':', 1);
  last text := regexp_replace(p_id, '^.*:', '');
  n numeric := case when last ~ '^[0-9]+(\.[0-9]+)?$' then last::numeric else null end;
begin
  kind := null; amount := 0;
  if p in ('full', 'hits') then kind := 'hit_pack'; amount := 1;
  elsif p in ('ps', 'ef') then kind := 'gold_pack'; amount := 1;
  elsif p = 'ed' then
    if n >= 10 then kind := 'gold_pack'; amount := 1;
    else kind := 'hit_pack'; amount := case when n >= 3 then 2 else 1 end; end if;
  elsif p = 'pg' then
    if n = 100 then kind := 'gold_pack'; amount := 3;
    elsif n >= 50 then kind := 'gold_pack'; amount := 1;
    elsif n >= 25 then kind := 'hit_pack'; amount := 1; end if;
  elsif p = 'g10' then kind := 'hit_pack'; amount := case when n >= 5 then 2 else 1 end;
  elsif p = 'gold' then if n >= 10 then kind := 'gold_pack'; amount := 1; end if;
  elsif p = 'gu' then if n >= 5000 then kind := 'gold_pack'; amount := 1; end if;
  end if;
end;
$$;

create or replace function public.mission_claim(p_id text, p_title text, p_reward integer, p_pack text default null, p_pack_n integer default 0)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_dust integer;
  b record;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  if p_id is null or char_length(p_id) not between 1 and 200 or p_title is null or char_length(p_title) not between 1 and 200 then
    raise exception 'Misión no válida' using errcode = '22023';
  end if;
  if p_reward is null or p_reward < 0 or p_reward > 3000 then
    raise exception 'Premio no válido' using errcode = '22023';
  end if;
  if p_id like 'w:%' then
    raise exception 'Este premio se recoge en el pase' using errcode = '22023';
  end if;

  insert into public.mission_claims (user_id, mission_id, title, reward)
  values (v_uid, p_id, p_title, p_reward);

  perform public.my_wallet();
  update public.wallets set dust = dust + p_reward, updated_at = now() where user_id = v_uid
  returning dust into v_dust;

  -- Sobres de premio: los que tocan a esta misión según su id (no los que diga el cliente).
  select * into b from public.mission_bonus(p_id);
  if b.kind is not null and b.amount > 0 then
    insert into public.season_claims (user_id, season, reward_id, kind, amount)
    values (v_uid, 'misiones', p_id, b.kind, b.amount)
    on conflict do nothing;
  end if;
  return v_dust;
exception
  when unique_violation then
    raise exception 'Ya reclamada' using errcode = 'P0001', hint = 'already';
end;
$function$;

revoke all on function public.mission_claim(text, text, integer, text, integer) from public, anon;
grant execute on function public.mission_claim(text, text, integer, text, integer) to authenticated;

create or replace function public.grade_card(p_card_id text, p_tier text, p_rarity text, p_express boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  c public.collections;
  w public.wallets;
  g public.graded_cards;
  v_price integer;
  v_grade smallint;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into c from public.collections where user_id = v_uid and card_id = p_card_id for update;
  if c.user_id is null or c.count < 2 then
    raise exception 'Necesitas una repetida: la copia del álbum no se toca' using errcode = 'P0001', hint = 'not_enough';
  end if;
  if c.game_id in ('vinilos', 'videojuegos', 'cs2', 'lego', 'cine') then
    raise exception 'Solo se tasan cartas de juegos de cartas' using errcode = 'P0001', hint = 'not_card';
  end if;
  v_price := public.grading_price(c.game_id, c.expansion_id, coalesce(p_rarity, ''), p_tier, coalesce(p_express, false));
  if v_price is null then
    raise exception 'Rareza no válida' using errcode = '22023';
  end if;

  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;
  if w.dust < v_price then
    raise exception 'Polvo insuficiente' using errcode = 'P0001', hint = 'insufficient_dust';
  end if;

  -- Sale una copia (primero las normales, como al fundir).
  update public.collections
     set count = c.count - 1, reverse_count = least(c.reverse_count, c.count - 1)
   where user_id = v_uid and card_id = p_card_id;

  update public.wallets set dust = dust - v_price, updated_at = now() where user_id = v_uid returning * into w;

  v_grade := public.grading_roll();
  insert into public.graded_cards (user_id, card_id, game_id, expansion_id, rarity, grade, subgrades, express, price, ready_at)
  values (
    v_uid, p_card_id, c.game_id, c.expansion_id, coalesce(p_rarity, ''), v_grade, public.grading_subgrades(v_grade),
    coalesce(p_express, false),
    -- Se guarda el precio normal: «Acabar ya» cobra otra vez lo mismo (exprés = el doble).
    case when p_express then v_price / 2 else v_price end,
    case when p_express then now() else now() + interval '1 hour' end
  )
  returning * into g;

  return jsonb_build_object('wallet', to_jsonb(w), 'grading', public.grading_json(g));
end;
$$;
