-- Endurecer la economía (05-12-2026): varias funciones se fiaban de lo que mandaba el cliente.
--  1. season_claim: aceptaba cualquier reward_id, tipo y cantidad (p. ej. 5.000 sobres dorados con un id inventado).
--     Ahora el premio tiene que existir en season_rewards (generado de ALL_REWARDS en season.ts) y el tipo y la
--     cantidad salen de la tabla; la pista élite exige haber comprado el pase élite o 5 retos semanales en la temporada.
--  2. challenge_claims: se podían insertar retos con cualquier semana e id (+100 puntos cada uno). Ahora solo la semana
--     actual o la anterior, 100 puntos y como mucho 3 por semana.
--  3. submit_duel: valía cualquier sobre tuyo de esa expansión (abrías 100 y mandabas el mejor). Ahora solo uno de duelo.
--  4. import_local_collection: con otro device_id se podía importar otra vez (cartas gratis). Ahora una vez por usuario.
--  5. craft_card de 4 argumentos (precio según el tier que mandaba el cliente): fuera; la app usa la de 5.
-- Al cambiar los premios del pase (season.ts) hay que regenerar los valores de season_rewards.

create table if not exists public.season_rewards (
  season text not null,
  reward_id text not null,
  lane text not null check (lane in ('free', 'elite')),
  level integer not null,
  kind text not null,
  amount integer not null,
  season_start date not null,
  primary key (season, reward_id)
);
alter table public.season_rewards enable row level security;
drop policy if exists "season_rewards: lectura" on public.season_rewards;
create policy "season_rewards: lectura" on public.season_rewards for select to authenticated using (true);
grant select on public.season_rewards to authenticated;

delete from public.season_rewards;
insert into public.season_rewards (season, reward_id, lane, level, kind, amount, season_start) values
  ('s1', 'f1', 'free', 1, 'dust', 100, '2026-11-29'),
  ('s1', 'f3', 'free', 3, 'hit_pack', 1, '2026-11-29'),
  ('s1', 'f5', 'free', 5, 'back', 1, '2026-11-29'),
  ('s1', 'f8', 'free', 8, 'dust', 250, '2026-11-29'),
  ('s1', 'f10', 'free', 10, 'hit_pack', 1, '2026-11-29'),
  ('s1', 'f12', 'free', 12, 'wild_rare', 1, '2026-11-29'),
  ('s1', 'f15', 'free', 15, 'dust', 300, '2026-11-29'),
  ('s1', 'f18', 'free', 18, 'hit_pack', 2, '2026-11-29'),
  ('s1', 'f20', 'free', 20, 'title', 1, '2026-11-29'),
  ('s1', 'f23', 'free', 23, 'wild_rare', 1, '2026-11-29'),
  ('s1', 'f25', 'free', 25, 'back', 1, '2026-11-29'),
  ('s1', 'f28', 'free', 28, 'dust', 500, '2026-11-29'),
  ('s1', 'f30', 'free', 30, 'gold_pack', 1, '2026-11-29'),
  ('s1', 'f33', 'free', 33, 'wild_ultra', 1, '2026-11-29'),
  ('s1', 'f36', 'free', 36, 'hit_pack', 2, '2026-11-29'),
  ('s1', 'f40', 'free', 40, 'wild_special', 1, '2026-11-29'),
  ('s1', 'f43', 'free', 43, 'dust', 800, '2026-11-29'),
  ('s1', 'f45', 'free', 45, 'gold_pack', 1, '2026-11-29'),
  ('s1', 'f48', 'free', 48, 'title', 1, '2026-11-29'),
  ('s1', 'f50', 'free', 50, 'choice', 1, '2026-11-29'),
  ('s1', 'e2', 'elite', 2, 'dust', 400, '2026-11-29'),
  ('s1', 'e6', 'elite', 6, 'gold_pack', 1, '2026-11-29'),
  ('s1', 'e9', 'elite', 9, 'wild_rare', 1, '2026-11-29'),
  ('s1', 'e13', 'elite', 13, 'back', 1, '2026-11-29'),
  ('s1', 'e16', 'elite', 16, 'hit_pack', 3, '2026-11-29'),
  ('s1', 'e19', 'elite', 19, 'title', 1, '2026-11-29'),
  ('s1', 'e22', 'elite', 22, 'wild_ultra', 1, '2026-11-29'),
  ('s1', 'e26', 'elite', 26, 'gold_pack', 2, '2026-11-29'),
  ('s1', 'e31', 'elite', 31, 'dust', 1000, '2026-11-29'),
  ('s1', 'e35', 'elite', 35, 'back', 1, '2026-11-29'),
  ('s1', 'e38', 'elite', 38, 'wild_special', 1, '2026-11-29'),
  ('s1', 'e42', 'elite', 42, 'gold_pack', 2, '2026-11-29'),
  ('s1', 'e46', 'elite', 46, 'wild_ultra', 2, '2026-11-29'),
  ('s1', 'e50', 'elite', 50, 'wild_star', 1, '2026-11-29'),
  ('s2', 'e1', 'elite', 1, 'dust', 400, '2026-12-04'),
  ('s2', 'f1', 'free', 1, 'dust', 500, '2026-12-04'),
  ('s2', 'e2', 'elite', 2, 'dust', 1000, '2026-12-04'),
  ('s2', 'f2', 'free', 2, 'dust', 200, '2026-12-04'),
  ('s2', 'e3', 'elite', 3, 'dust', 400, '2026-12-04'),
  ('s2', 'f3', 'free', 3, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e4', 'elite', 4, 'dust', 400, '2026-12-04'),
  ('s2', 'f4', 'free', 4, 'dust', 200, '2026-12-04'),
  ('s2', 'e5', 'elite', 5, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f5', 'free', 5, 'back', 1, '2026-12-04'),
  ('s2', 'e6', 'elite', 6, 'gold_pack', 1, '2026-12-04'),
  ('s2', 'f6', 'free', 6, 'dust', 200, '2026-12-04'),
  ('s2', 'e7', 'elite', 7, 'dust', 400, '2026-12-04'),
  ('s2', 'f7', 'free', 7, 'dust', 500, '2026-12-04'),
  ('s2', 'e8', 'elite', 8, 'dust', 400, '2026-12-04'),
  ('s2', 'f8', 'free', 8, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e9', 'elite', 9, 'wild_rare', 1, '2026-12-04'),
  ('s2', 'f9', 'free', 9, 'dust', 200, '2026-12-04'),
  ('s2', 'e10', 'elite', 10, 'dust', 400, '2026-12-04'),
  ('s2', 'f10', 'free', 10, 'hit_pack', 2, '2026-12-04'),
  ('s2', 'e11', 'elite', 11, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f11', 'free', 11, 'dust', 200, '2026-12-04'),
  ('s2', 'e12', 'elite', 12, 'dust', 400, '2026-12-04'),
  ('s2', 'f12', 'free', 12, 'wild_rare', 1, '2026-12-04'),
  ('s2', 'e13', 'elite', 13, 'back', 1, '2026-12-04'),
  ('s2', 'f13', 'free', 13, 'dust', 200, '2026-12-04'),
  ('s2', 'e14', 'elite', 14, 'dust', 400, '2026-12-04'),
  ('s2', 'f14', 'free', 14, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e15', 'elite', 15, 'dust', 400, '2026-12-04'),
  ('s2', 'f15', 'free', 15, 'dust', 1000, '2026-12-04'),
  ('s2', 'e16', 'elite', 16, 'hit_pack', 3, '2026-12-04'),
  ('s2', 'f16', 'free', 16, 'dust', 200, '2026-12-04'),
  ('s2', 'e17', 'elite', 17, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f17', 'free', 17, 'dust', 200, '2026-12-04'),
  ('s2', 'e18', 'elite', 18, 'dust', 400, '2026-12-04'),
  ('s2', 'f18', 'free', 18, 'hit_pack', 2, '2026-12-04'),
  ('s2', 'e19', 'elite', 19, 'title', 1, '2026-12-04'),
  ('s2', 'f19', 'free', 19, 'dust', 200, '2026-12-04'),
  ('s2', 'e20', 'elite', 20, 'dust', 400, '2026-12-04'),
  ('s2', 'f20', 'free', 20, 'title', 1, '2026-12-04'),
  ('s2', 'e21', 'elite', 21, 'dust', 400, '2026-12-04'),
  ('s2', 'f21', 'free', 21, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e22', 'elite', 22, 'wild_ultra', 1, '2026-12-04'),
  ('s2', 'f22', 'free', 22, 'dust', 200, '2026-12-04'),
  ('s2', 'e23', 'elite', 23, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f23', 'free', 23, 'wild_rare', 1, '2026-12-04'),
  ('s2', 'e24', 'elite', 24, 'dust', 400, '2026-12-04'),
  ('s2', 'f24', 'free', 24, 'dust', 200, '2026-12-04'),
  ('s2', 'e25', 'elite', 25, 'dust', 400, '2026-12-04'),
  ('s2', 'f25', 'free', 25, 'back', 1, '2026-12-04'),
  ('s2', 'e26', 'elite', 26, 'gold_pack', 2, '2026-12-04'),
  ('s2', 'f26', 'free', 26, 'dust', 300, '2026-12-04'),
  ('s2', 'e27', 'elite', 27, 'dust', 600, '2026-12-04'),
  ('s2', 'f27', 'free', 27, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e28', 'elite', 28, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f28', 'free', 28, 'dust', 1000, '2026-12-04'),
  ('s2', 'e29', 'elite', 29, 'dust', 600, '2026-12-04'),
  ('s2', 'f29', 'free', 29, 'dust', 300, '2026-12-04'),
  ('s2', 'e30', 'elite', 30, 'dust', 600, '2026-12-04'),
  ('s2', 'f30', 'free', 30, 'gold_pack', 1, '2026-12-04'),
  ('s2', 'e31', 'elite', 31, 'dust', 2000, '2026-12-04'),
  ('s2', 'f31', 'free', 31, 'dust', 300, '2026-12-04'),
  ('s2', 'e32', 'elite', 32, 'dust', 600, '2026-12-04'),
  ('s2', 'f32', 'free', 32, 'dust', 300, '2026-12-04'),
  ('s2', 'e33', 'elite', 33, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f33', 'free', 33, 'wild_ultra', 1, '2026-12-04'),
  ('s2', 'e34', 'elite', 34, 'dust', 600, '2026-12-04'),
  ('s2', 'f34', 'free', 34, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e35', 'elite', 35, 'back', 1, '2026-12-04'),
  ('s2', 'f35', 'free', 35, 'dust', 300, '2026-12-04'),
  ('s2', 'e36', 'elite', 36, 'dust', 600, '2026-12-04'),
  ('s2', 'f36', 'free', 36, 'hit_pack', 3, '2026-12-04'),
  ('s2', 'e37', 'elite', 37, 'dust', 600, '2026-12-04'),
  ('s2', 'f37', 'free', 37, 'dust', 300, '2026-12-04'),
  ('s2', 'e38', 'elite', 38, 'wild_special', 1, '2026-12-04'),
  ('s2', 'f38', 'free', 38, 'dust', 300, '2026-12-04'),
  ('s2', 'e39', 'elite', 39, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f39', 'free', 39, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e40', 'elite', 40, 'dust', 600, '2026-12-04'),
  ('s2', 'f40', 'free', 40, 'wild_special', 1, '2026-12-04'),
  ('s2', 'e41', 'elite', 41, 'dust', 600, '2026-12-04'),
  ('s2', 'f41', 'free', 41, 'dust', 300, '2026-12-04'),
  ('s2', 'e42', 'elite', 42, 'gold_pack', 2, '2026-12-04'),
  ('s2', 'f42', 'free', 42, 'dust', 300, '2026-12-04'),
  ('s2', 'e43', 'elite', 43, 'dust', 600, '2026-12-04'),
  ('s2', 'f43', 'free', 43, 'dust', 1500, '2026-12-04'),
  ('s2', 'e44', 'elite', 44, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f44', 'free', 44, 'dust', 300, '2026-12-04'),
  ('s2', 'e45', 'elite', 45, 'dust', 600, '2026-12-04'),
  ('s2', 'f45', 'free', 45, 'gold_pack', 1, '2026-12-04'),
  ('s2', 'e46', 'elite', 46, 'wild_ultra', 2, '2026-12-04'),
  ('s2', 'f46', 'free', 46, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e47', 'elite', 47, 'dust', 600, '2026-12-04'),
  ('s2', 'f47', 'free', 47, 'dust', 300, '2026-12-04'),
  ('s2', 'e48', 'elite', 48, 'dust', 600, '2026-12-04'),
  ('s2', 'f48', 'free', 48, 'title', 1, '2026-12-04'),
  ('s2', 'e49', 'elite', 49, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f49', 'free', 49, 'dust', 300, '2026-12-04'),
  ('s2', 'e50', 'elite', 50, 'wild_star', 1, '2026-12-04'),
  ('s2', 'f50', 'free', 50, 'back', 1, '2026-12-04'),
  ('s2', 'e51', 'elite', 51, 'dust', 800, '2026-12-04'),
  ('s2', 'f51', 'free', 51, 'dust', 400, '2026-12-04'),
  ('s2', 'e52', 'elite', 52, 'dust', 800, '2026-12-04'),
  ('s2', 'f52', 'free', 52, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e53', 'elite', 53, 'dust', 800, '2026-12-04'),
  ('s2', 'f53', 'free', 53, 'wild_rare', 2, '2026-12-04'),
  ('s2', 'e54', 'elite', 54, 'dust', 2000, '2026-12-04'),
  ('s2', 'f54', 'free', 54, 'dust', 400, '2026-12-04'),
  ('s2', 'e55', 'elite', 55, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f55', 'free', 55, 'dust', 400, '2026-12-04'),
  ('s2', 'e56', 'elite', 56, 'dust', 800, '2026-12-04'),
  ('s2', 'f56', 'free', 56, 'hit_pack', 3, '2026-12-04'),
  ('s2', 'e57', 'elite', 57, 'dust', 800, '2026-12-04'),
  ('s2', 'f57', 'free', 57, 'dust', 400, '2026-12-04'),
  ('s2', 'e58', 'elite', 58, 'gold_pack', 2, '2026-12-04'),
  ('s2', 'f58', 'free', 58, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e59', 'elite', 59, 'dust', 800, '2026-12-04'),
  ('s2', 'f59', 'free', 59, 'dust', 400, '2026-12-04'),
  ('s2', 'e60', 'elite', 60, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f60', 'free', 60, 'gold_pack', 2, '2026-12-04'),
  ('s2', 'e61', 'elite', 61, 'dust', 800, '2026-12-04'),
  ('s2', 'f61', 'free', 61, 'dust', 400, '2026-12-04'),
  ('s2', 'e62', 'elite', 62, 'wild_special', 1, '2026-12-04'),
  ('s2', 'f62', 'free', 62, 'dust', 400, '2026-12-04'),
  ('s2', 'e63', 'elite', 63, 'dust', 800, '2026-12-04'),
  ('s2', 'f63', 'free', 63, 'dust', 2000, '2026-12-04'),
  ('s2', 'e64', 'elite', 64, 'dust', 800, '2026-12-04'),
  ('s2', 'f64', 'free', 64, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e65', 'elite', 65, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f65', 'free', 65, 'dust', 400, '2026-12-04'),
  ('s2', 'e66', 'elite', 66, 'hit_pack', 3, '2026-12-04'),
  ('s2', 'f66', 'free', 66, 'wild_ultra', 1, '2026-12-04'),
  ('s2', 'e67', 'elite', 67, 'dust', 800, '2026-12-04'),
  ('s2', 'f67', 'free', 67, 'dust', 400, '2026-12-04'),
  ('s2', 'e68', 'elite', 68, 'dust', 800, '2026-12-04'),
  ('s2', 'f68', 'free', 68, 'dust', 400, '2026-12-04'),
  ('s2', 'e69', 'elite', 69, 'dust', 800, '2026-12-04'),
  ('s2', 'f69', 'free', 69, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e70', 'elite', 70, 'back', 1, '2026-12-04'),
  ('s2', 'f70', 'free', 70, 'wild_special', 1, '2026-12-04'),
  ('s2', 'e71', 'elite', 71, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f71', 'free', 71, 'dust', 400, '2026-12-04'),
  ('s2', 'e72', 'elite', 72, 'dust', 800, '2026-12-04'),
  ('s2', 'f72', 'free', 72, 'dust', 400, '2026-12-04'),
  ('s2', 'e73', 'elite', 73, 'dust', 800, '2026-12-04'),
  ('s2', 'f73', 'free', 73, 'hit_pack', 3, '2026-12-04'),
  ('s2', 'e74', 'elite', 74, 'wild_ultra', 2, '2026-12-04'),
  ('s2', 'f74', 'free', 74, 'dust', 400, '2026-12-04'),
  ('s2', 'e75', 'elite', 75, 'dust', 800, '2026-12-04'),
  ('s2', 'f75', 'free', 75, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e76', 'elite', 76, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f76', 'free', 76, 'dust', 2000, '2026-12-04'),
  ('s2', 'e77', 'elite', 77, 'dust', 1000, '2026-12-04'),
  ('s2', 'f77', 'free', 77, 'dust', 500, '2026-12-04'),
  ('s2', 'e78', 'elite', 78, 'gold_pack', 3, '2026-12-04'),
  ('s2', 'f78', 'free', 78, 'dust', 500, '2026-12-04'),
  ('s2', 'e79', 'elite', 79, 'dust', 1000, '2026-12-04'),
  ('s2', 'f79', 'free', 79, 'dust', 500, '2026-12-04'),
  ('s2', 'e80', 'elite', 80, 'dust', 1000, '2026-12-04'),
  ('s2', 'f80', 'free', 80, 'title', 1, '2026-12-04'),
  ('s2', 'e81', 'elite', 81, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f81', 'free', 81, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e82', 'elite', 82, 'dust', 2000, '2026-12-04'),
  ('s2', 'f82', 'free', 82, 'dust', 500, '2026-12-04'),
  ('s2', 'e83', 'elite', 83, 'dust', 1000, '2026-12-04'),
  ('s2', 'f83', 'free', 83, 'gold_pack', 2, '2026-12-04'),
  ('s2', 'e84', 'elite', 84, 'dust', 1000, '2026-12-04'),
  ('s2', 'f84', 'free', 84, 'dust', 500, '2026-12-04'),
  ('s2', 'e85', 'elite', 85, 'title', 1, '2026-12-04'),
  ('s2', 'f85', 'free', 85, 'dust', 500, '2026-12-04'),
  ('s2', 'e86', 'elite', 86, 'dust', 1000, '2026-12-04'),
  ('s2', 'f86', 'free', 86, 'wild_ultra', 2, '2026-12-04'),
  ('s2', 'e87', 'elite', 87, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f87', 'free', 87, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e88', 'elite', 88, 'wild_special', 2, '2026-12-04'),
  ('s2', 'f88', 'free', 88, 'dust', 500, '2026-12-04'),
  ('s2', 'e89', 'elite', 89, 'dust', 1000, '2026-12-04'),
  ('s2', 'f89', 'free', 89, 'dust', 500, '2026-12-04'),
  ('s2', 'e90', 'elite', 90, 'dust', 1000, '2026-12-04'),
  ('s2', 'f90', 'free', 90, 'wild_special', 1, '2026-12-04'),
  ('s2', 'e91', 'elite', 91, 'dust', 1000, '2026-12-04'),
  ('s2', 'f91', 'free', 91, 'dust', 500, '2026-12-04'),
  ('s2', 'e92', 'elite', 92, 'gold_pack', 3, '2026-12-04'),
  ('s2', 'f92', 'free', 92, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e93', 'elite', 93, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f93', 'free', 93, 'dust', 2000, '2026-12-04'),
  ('s2', 'e94', 'elite', 94, 'dust', 1000, '2026-12-04'),
  ('s2', 'f94', 'free', 94, 'dust', 500, '2026-12-04'),
  ('s2', 'e95', 'elite', 95, 'dust', 1000, '2026-12-04'),
  ('s2', 'f95', 'free', 95, 'dust', 500, '2026-12-04'),
  ('s2', 'e96', 'elite', 96, 'dust', 2000, '2026-12-04'),
  ('s2', 'f96', 'free', 96, 'gold_pack', 2, '2026-12-04'),
  ('s2', 'e97', 'elite', 97, 'dust', 1000, '2026-12-04'),
  ('s2', 'f97', 'free', 97, 'dust', 500, '2026-12-04'),
  ('s2', 'e98', 'elite', 98, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'f98', 'free', 98, 'hit_pack', 1, '2026-12-04'),
  ('s2', 'e99', 'elite', 99, 'dust', 1000, '2026-12-04'),
  ('s2', 'f99', 'free', 99, 'dust', 500, '2026-12-04'),
  ('s2', 'e100', 'elite', 100, 'wild_star', 2, '2026-12-04'),
  ('s2', 'f100', 'free', 100, 'choice', 1, '2026-12-04');

create or replace function public.season_claim(p_season text, p_reward text, p_kind text, p_amount integer)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  r public.season_rewards;
  v_kind text;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  select * into r from public.season_rewards where season = p_season and reward_id = p_reward;
  if not found then
    raise exception 'Premio no válido' using errcode = '22023';
  end if;
  -- El premio "a elegir" (nivel 50 gratis de la T1): la carta exclusiva o el comodín estelar.
  v_kind := case when r.kind = 'choice' then (case when p_kind in ('card', 'wild_star') then p_kind else 'card' end) else r.kind end;
  if r.lane = 'elite'
     and not exists (select 1 from public.season_elite e where e.user_id = v_uid and e.season = p_season)
     and (select count(*) from public.challenge_claims c where c.user_id = v_uid
            and c.week >= to_char(date_trunc('week', r.season_start)::date, 'YYYY-MM-DD')) < 5 then
    raise exception 'Necesitas el pase élite' using errcode = 'P0001', hint = 'elite';
  end if;
  insert into public.season_claims (user_id, season, reward_id, kind, amount)
  values (v_uid, p_season, p_reward, v_kind, r.amount);
  if v_kind = 'dust' then
    perform public.my_wallet();
    update public.wallets set dust = dust + r.amount, updated_at = now() where user_id = v_uid;
  end if;
exception
  when unique_violation then
    raise exception 'Ya reclamado' using errcode = 'P0001', hint = 'already';
end;
$function$;

create or replace function public.challenge_claims_check()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_week date := (date_trunc('week', (now() at time zone 'Europe/Madrid')))::date;
begin
  if new.week not in (to_char(v_week, 'YYYY-MM-DD'), to_char(v_week - 7, 'YYYY-MM-DD')) then
    raise exception 'Semana no válida' using errcode = '22023';
  end if;
  new.points := 100;
  if (select count(*) from public.challenge_claims where user_id = new.user_id and week = new.week) >= 3 then
    raise exception 'Ya has reclamado los 3 retos de esa semana' using errcode = 'P0001', hint = 'already';
  end if;
  return new;
end;
$function$;
drop trigger if exists challenge_claims_check on public.challenge_claims;
create trigger challenge_claims_check before insert on public.challenge_claims
  for each row execute function public.challenge_claims_check();

create or replace function public.submit_duel(p_duel bigint, p_opening bigint)
returns public.duels
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  d public.duels;
  o public.pack_openings;
  v_score integer;
begin
  select * into d from public.duels where id = p_duel for update;
  if not found or d.status <> 'pending' or v_uid not in (d.challenger, d.opponent) then
    raise exception 'Duelo no válido' using errcode = 'P0001', hint = 'not_pending';
  end if;
  select * into o from public.pack_openings where id = p_opening;
  if not found or o.user_id <> v_uid or o.game_id <> d.game_id or o.expansion_id <> d.expansion_id
     or o.kind is distinct from 'duel'
     or o.opened_at < d.created_at - interval '1 minute' then
    raise exception 'Ese sobre no vale para el duelo' using errcode = 'P0001', hint = 'bad_opening';
  end if;
  select max(public.pull_score(c)) * 100 + sum(public.pull_score(c)) into v_score
    from jsonb_array_elements(o.cards) as c;
  if v_uid = d.challenger then
    if d.challenger_opening is not null then
      raise exception 'Ya has abierto tu sobre' using errcode = 'P0001', hint = 'already';
    end if;
    update public.duels set challenger_opening = p_opening, challenger_score = v_score where id = p_duel returning * into d;
  else
    if d.opponent_opening is not null then
      raise exception 'Ya has abierto tu sobre' using errcode = 'P0001', hint = 'already';
    end if;
    update public.duels set opponent_opening = p_opening, opponent_score = v_score where id = p_duel returning * into d;
  end if;
  if d.challenger_score is not null and d.opponent_score is not null then
    update public.duels set status = 'done', resolved_at = now() where id = p_duel returning * into d;
  end if;
  return d;
end;
$function$;

create or replace function public.import_local_collection(p_device_id uuid, p_cards jsonb, p_openings jsonb)
returns boolean
language plpgsql
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_inserted int;
begin
  if v_uid is null then
    raise exception 'Necesitas iniciar sesión' using errcode = '28000';
  end if;
  -- Una sola importación por usuario (antes, una por dispositivo: con otro device_id se duplicaba todo).
  if exists (select 1 from public.local_imports where user_id = v_uid) then
    return false;
  end if;
  insert into public.local_imports (user_id, device_id, cards, openings)
  values (v_uid, p_device_id, jsonb_array_length(p_cards), jsonb_array_length(p_openings))
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return false;
  end if;

  insert into public.collections as c (user_id, card_id, game_id, expansion_id, count, first_obtained_at)
  select v_uid, x.card_id, x.game_id, x.expansion_id, sum(x.count)::int, min(x.first_obtained_at)
  from jsonb_to_recordset(p_cards)
    as x(card_id text, game_id text, expansion_id text, count int, first_obtained_at timestamptz)
  where x.count > 0
  group by x.card_id, x.game_id, x.expansion_id
  on conflict (user_id, card_id) do update
    set count = c.count + excluded.count,
        first_obtained_at = least(c.first_obtained_at, excluded.first_obtained_at);

  insert into public.pack_openings (user_id, game_id, expansion_id, expansion_name, seed, opened_at, cards)
  select v_uid, o.game_id, o.expansion_id, o.expansion_name, o.seed, o.opened_at, o.cards
  from jsonb_to_recordset(p_openings)
    as o(game_id text, expansion_id text, expansion_name text, seed text, opened_at timestamptz, cards jsonb);

  return true;
end;
$function$;

drop function if exists public.craft_card(text, text, text, text);
