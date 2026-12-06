-- TCG Booster — dorso del pase guardado en la cuenta (06-12-2026).
-- Antes solo se guardaba en el dispositivo (localStorage): quitarlo en Safari no lo quitaba en la app instalada.
-- null = nunca elegido (cada dispositivo sigue con el suyo); '' = sin dorso; si no, el archivo de public/backs.
alter table public.profiles
  add column card_back text check (card_back is null or char_length(card_back) <= 60);
grant update (card_back) on public.profiles to authenticated;
