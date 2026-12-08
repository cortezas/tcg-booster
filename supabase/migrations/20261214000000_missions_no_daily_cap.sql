-- Misiones sin tope diario (08-12-2026): lo completado se reclama entero, el mismo día.
-- Sigue el límite de 3.000 por misión y una sola vez por misión (clave primaria).
create or replace function public.mission_claim(p_id text, p_title text, p_reward integer)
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
  -- Los retos semanales del pase se recogen en el pase, no aquí.
  if p_id like 'w:%' then
    raise exception 'Este premio se recoge en el pase' using errcode = '22023';
  end if;

  insert into public.mission_claims (user_id, mission_id, title, reward)
  values (v_uid, p_id, p_title, p_reward);

  perform public.my_wallet();
  update public.wallets set dust = dust + p_reward, updated_at = now() where user_id = v_uid
  returning dust into v_dust;
  return v_dust;
exception
  when unique_violation then
    raise exception 'Ya reclamada' using errcode = 'P0001', hint = 'already';
end;
$function$;

revoke all on function public.mission_claim(text, text, integer) from public, anon;
grant execute on function public.mission_claim(text, text, integer) to authenticated;
