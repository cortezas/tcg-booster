import { Game } from '../models';

export const GAMES: readonly Game[] = [
  { id: 'pokemon', name: 'Pokémon TCG', enabled: true, accentColor: '#ff8a5b', emoji: '⚡' },
  { id: 'one-piece', name: 'One Piece Card Game', enabled: true, accentColor: '#e8423f', emoji: '🏴‍☠️' },
  { id: 'magic', name: 'Magic: The Gathering', enabled: true, accentColor: '#c8a24a', emoji: '🪄' },
  // En pruebas: solo el admin (adminOnly + gameGuard).
  { id: 'wwe', name: 'WWE', enabled: true, adminOnly: true, accentColor: '#d4202a', emoji: '🤼' },
  { id: 'dragon-ball-fw', name: 'Dragon Ball Fusion World', enabled: false, accentColor: '#ff8a1f', emoji: '🐉' },
];
