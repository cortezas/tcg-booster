-- Premios de misión que no son polvo (08-12-2026): algunas misiones dan además sobres (con hit o dorados), que se
-- guardan como los del pase en `season_claims` con la temporada «misiones». Los títulos y dorsos de misiones no
-- necesitan servidor: salen de las misiones reclamadas (`mission_claims`).
-- Cambia la firma (dos parámetros opcionales): se quita la de tres para que no haya dos versiones.
drop function if exists public.mission_claim(text, text, integer);

create or replace function public.mission_claim(p_id text, p_title text, p_reward integer, p_pack text default null, p_pack_n integer default 0)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_dust integer;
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
  if p_pack is not null and (p_pack not in ('hit_pack', 'gold_pack') or p_pack_n not between 1 and 3) then
    raise exception 'Premio no válido' using errcode = '22023';
  end if;
  -- Los retos semanales del pase se recogen en el pase, no aquí.
  if p_id like 'w:%' then
    raise exception 'Este premio se recoge en el pase' using errcode = '22023';
  end if;

  insert into public.mission_claims (user_id, mission_id, title, reward)
  values (v_uid, p_id, p_title, p_reward);

  perform public.my_wallet();
  update public.wallets set dust = dust + p_reward, updated_at = now() where user_id = v_uid
  returning dust into v_dust;

  -- Sobres de premio: van con los del pase (temporada «misiones») y se abren igual (`season_use_pack`).
  if p_pack is not null then
    insert into public.season_claims (user_id, season, reward_id, kind, amount)
    values (v_uid, 'misiones', p_id, p_pack, p_pack_n)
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
