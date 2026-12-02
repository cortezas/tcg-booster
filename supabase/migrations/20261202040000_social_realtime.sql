-- Social en tiempo real: el muro, los cambios, los duelos, el mercadillo y el perfil de un amigo se actualizan solos
-- (SocialService.live). Realtime respeta las RLS de cada tabla (las mismas que las consultas normales).
-- Va DESPUÉS de *_shop_golden.sql (golden_cards).
alter publication supabase_realtime add table public.pack_openings;
alter publication supabase_realtime add table public.golden_cards;
alter publication supabase_realtime add table public.trades;
alter publication supabase_realtime add table public.duels;
alter publication supabase_realtime add table public.market_listings;
