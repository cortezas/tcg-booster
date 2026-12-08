-- Misiones (fase 4 de «Bóveda · Tasación», 08-12-2026).
-- Las misiones se generan en el cliente a partir del catálogo (`core/missions/missions.ts`); aquí solo se guarda lo
-- reclamado y se paga el polvo. Mismo límite conocido que el pase: el progreso lo calcula el cliente. Para acotarlo:
-- cada misión se reclama una vez, como mucho 3.000 de polvo por misión (`MISSION_MAX_REWARD`) y 30.000 al día (Madrid).

create table if not exists public.mission_claims (
  user_id uuid not null references auth.users (id) on delete cascade,
  mission_id text not null,
  title text not null,
  reward integer not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, mission_id),
  constraint mission_claims_reward check (reward between 0 and 3000),
  constraint mission_claims_id check (char_length(mission_id) between 1 and 200),
  constraint mission_claims_title check (char_length(title) between 1 and 200)
);

create index if not exists mission_claims_day on public.mission_claims (user_id, claimed_at);

alter table public.mission_claims enable row level security;

drop policy if exists mission_claims_own on public.mission_claims;
create policy mission_claims_own on public.mission_claims
  for select to authenticated using (user_id = auth.uid());

-- Solo lectura: se escribe con mission_claim (security definer).
grant select on public.mission_claims to authenticated;

create or replace function public.mission_claim(p_id text, p_title text, p_reward integer)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Madrid')::date;
  v_day_total integer;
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

  select coalesce(sum(reward), 0) into v_day_total
  from public.mission_claims
  where user_id = v_uid and (claimed_at at time zone 'Europe/Madrid')::date = v_today;
  if v_day_total + p_reward > 30000 then
    raise exception 'Has llegado al máximo de premios de misiones de hoy' using errcode = 'P0001', hint = 'daily';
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
