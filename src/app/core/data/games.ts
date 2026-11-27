import { Game } from '../models';

export const GAMES: readonly Game[] = [
  { id: 'pokemon', name: 'Pokémon TCG', enabled: true, accentColor: '#ffcb3d', emoji: '⚡' },
  { id: 'one-piece', name: 'One Piece Card Game', enabled: false, accentColor: '#e8423f', emoji: '🏴‍☠️' },
  { id: 'dragon-ball-fw', name: 'Dragon Ball Fusion World', enabled: false, accentColor: '#ff8a1f', emoji: '🐉' },
];
