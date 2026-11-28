-- TCG Booster — holo inverso como versión aparte.
-- collections.reverse_count = cuántas de las `count` copias son holo inverso (0..count).
-- Reglas: convertir en polvo y dar en un cambio gastan primero las normales y conservan
-- una inversa si la hay; cada inversa convertida da ×1,5 de polvo.

alter table public.collections add column reverse_count integer not null default 0;
alter table public.collections
  add constraint collections_reverse_count_check check (reverse_count >= 0 and reverse_count <= count);

-- Recupera los inversos ya sacados a partir del histórico de sobres.
update public.collections c
   set reverse_count = least(c.count, x.n)
  from (
    select o.user_id, card ->> 'cardId' as card_id, count(*)::int as n
    from public.pack_openings o
    cross join lateral jsonb_array_elements(o.cards) as card
    where coalesce((card ->> 'reverse')::boolean, false)
    group by 1, 2
  ) x
 where c.user_id = x.user_id and c.card_id = x.card_id;

-- add_cards: ahora suma también los inversos ("reverse": true en cada carta).
create or replace function public.add_cards(p_cards jsonb, p_obtained_at timestamptz default now())
returns setof public.collections
language sql
security invoker
set search_path = ''
as $$
  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count, first_obtained_at)
  select auth.uid(), x.card_id, x.game_id, x.expansion_id,
         sum(x.qty)::int,
         sum(case when coalesce(x.reverse, false) then x.qty else 0 end)::int,
         p_obtained_at
  from jsonb_to_recordset(p_cards) as x(card_id text, game_id text, expansion_id text, qty int, reverse boolean)
  group by x.card_id, x.game_id, x.expansion_id
  on conflict (user_id, card_id) do update
    set count = c.count + excluded.count,
        reverse_count = c.reverse_count + excluded.reverse_count
  returning c.*;
$$;

-- Polvo: primero las copias normales; se conserva una inversa si la hay. Inversa = ×1,5.
create or replace function public.dust_duplicates(p_items jsonb)
returns public.wallets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_dust integer := 0;
  v_cards integer := 0;
  r record;
  col public.collections;
  v_norm_free integer;
  v_rev_free integer;
  v_remove integer;
  v_from_norm integer;
  v_from_rev integer;
  w public.wallets;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  perform public.my_wallet();
  select * into w from public.wallets where user_id = v_uid for update;

  for r in
    select x.card_id, sum(x.qty)::int as qty, max(x.tier) as tier
    from jsonb_to_recordset(p_items) as x(card_id text, qty int, tier text)
    where x.qty > 0
    group by x.card_id
  loop
    select * into col from public.collections
      where user_id = v_uid and card_id = r.card_id for update;
    if col.card_id is null or col.count <= 1 then
      continue;
    end if;
    -- Se queda 1 copia: una inversa si existe, si no una normal.
    v_norm_free := col.count - col.reverse_count - case when col.reverse_count > 0 then 0 else 1 end;
    v_rev_free := greatest(col.reverse_count - 1, 0);
    v_remove := least(r.qty, v_norm_free + v_rev_free);
    if v_remove <= 0 then
      continue;
    end if;
    v_from_norm := least(v_remove, v_norm_free);
    v_from_rev := v_remove - v_from_norm;
    update public.collections
       set count = count - v_remove, reverse_count = reverse_count - v_from_rev
     where user_id = v_uid and card_id = r.card_id;
    v_dust := v_dust + v_from_norm * public.dust_value(r.tier)
                     + v_from_rev * ceil(public.dust_value(r.tier) * 1.5)::int;
    v_cards := v_cards + v_remove;
  end loop;

  update public.wallets
     set dust = dust + v_dust, dusted = dusted + v_cards, updated_at = now()
   where user_id = v_uid
  returning * into w;
  return w;
end;
$$;

-- Cambios: quien da entrega primero copias normales; el inverso viaja con la carta si hace falta.
create or replace function public.trade_move(p_from uuid, p_to uuid, p_items jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l record;
  src public.collections;
  v_norm_free integer;
  v_from_norm integer;
  v_from_rev integer;
begin
  for l in select * from public.trade_lines(p_items) loop
    select * into src from public.collections
      where user_id = p_from and card_id = l.card_id for update;
    if src.card_id is null or src.count < l.qty + 1 then
      raise exception 'Ya no tiene repetida %', l.card_id using errcode = 'P0001', hint = 'stale';
    end if;
    v_norm_free := src.count - src.reverse_count - case when src.reverse_count > 0 then 0 else 1 end;
    v_from_norm := least(l.qty, greatest(v_norm_free, 0));
    v_from_rev := l.qty - v_from_norm;
    update public.collections
       set count = count - l.qty, reverse_count = reverse_count - v_from_rev
     where user_id = p_from and card_id = l.card_id;
    insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, reverse_count)
    values (p_to, l.card_id, src.game_id, src.expansion_id, l.qty, v_from_rev)
    on conflict (user_id, card_id) do update
      set count = c.count + excluded.count, reverse_count = c.reverse_count + excluded.reverse_count;
  end loop;
end;
$$;

revoke execute on function public.trade_move(uuid, uuid, jsonb) from public, anon, authenticated;
