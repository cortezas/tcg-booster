import { Game } from '../models';
import { AUTO_GAMES } from './adapters/auto/auto-games.generated';

export const GAMES: readonly Game[] = [
  { id: 'pokemon', name: 'Pokémon TCG', enabled: true, accentColor: '#ff8a5b', emoji: '⚡' },
  { id: 'one-piece', name: 'One Piece Card Game', enabled: true, accentColor: '#e8423f', emoji: '🏴‍☠️' },
  { id: 'magic', name: 'Magic: The Gathering', enabled: true, accentColor: '#c8a24a', emoji: '🪄' },
  { id: 'yugioh', name: 'Yu-Gi-Oh!', enabled: true, accentColor: '#a0742a', emoji: '🃏' },
  { id: 'riftbound', name: 'Riftbound: League of Legends', enabled: true, accentColor: '#c89b3c', emoji: '⚔️' },
  { id: 'star-wars-unlimited', name: "Star Wars: Unlimited", enabled: true, accentColor: '#e8c547', emoji: '⭐' },
  { id: 'lorcana', name: "Disney Lorcana", enabled: true, accentColor: '#7c6cf2', emoji: '✨' },
  { id: 'gundam', name: "Gundam Card Game", enabled: true, accentColor: '#e04848', emoji: '🤖' },
  { id: 'football', name: 'Fútbol · Ligas de Europa', enabled: true, accentColor: '#1f9d55', emoji: '⚽' },
  { id: 'nba', name: 'NBA', enabled: true, accentColor: '#c9082a', emoji: '🏀' },
  { id: 'lol', name: 'League of Legends · Skins', enabled: true, accentColor: '#c89b3c', emoji: '⚔️' },
  { id: 'digimon', name: 'Digimon Card Game', enabled: true, accentColor: '#3b82f6', emoji: '🦖' },
  { id: 'dragon-ball-fw', name: 'Dragon Ball Fusion World', enabled: true, accentColor: '#ff8a1f', emoji: '🐉' },
  // En pruebas: solo el admin (adminOnly + gameGuard).
  { id: 'wwe', name: 'WWE', enabled: true, adminOnly: true, accentColor: '#d4202a', emoji: '🤼' },
  { id: 'topps-nba', name: 'NBA · Topps Chrome', enabled: true, adminOnly: true, accentColor: '#1d428a', emoji: '🏀' },
  // Juegos de la ingesta automática (scripts/ingest-auto.ts): van en "Más juegos".
  ...AUTO_GAMES.map((g): Game => ({ id: g.id, name: g.name, enabled: true, auto: true, accentColor: g.accent, emoji: '' })),
];
