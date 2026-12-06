/** Cómo se llama la versión "holo inverso" en cada juego (Magic: foil; WWE: refractor). */
export function reverseName(gameId: string | undefined): string {
  if (gameId === 'cs2') return 'StatTrak™';
  return gameId === 'magic' || gameId === 'riftbound' || gameId === 'lorcana' || gameId === 'star-wars-unlimited' || gameId === 'comics' || gameId === 'anime' ? 'foil' : gameId === 'wwe' || gameId === 'topps-nba' ? 'refractor' : 'holo inverso';
}
