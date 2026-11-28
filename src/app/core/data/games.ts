import { Game } from '../models';

export const GAMES: readonly Game[] = [
  { id: 'pokemon', name: 'Pokémon TCG', enabled: true, accentColor: '#ff8a5b', emoji: '⚡' },
  { id: 'one-piece', name: 'One Piece Card Game', enabled: true, accentColor: '#e8423f', emoji: '🏴‍☠️' },
  { id: 'magic', name: 'Magic: The Gathering', enabled: true, accentColor: '#c8a24a', emoji: '🪄' },
  { id: 'yugioh', name: 'Yu-Gi-Oh!', enabled: true, accentColor: '#a0742a', emoji: '🃏' },
  { id: 'riftbound', name: 'Riftbound: League of Legends', enabled: true, accentColor: '#c89b3c', emoji: '⚔️' },
  { id: 'digimon', name: 'Digimon Card Game', enabled: true, accentColor: '#3b82f6', emoji: '🦖' },
  { id: 'dragon-ball-fw', name: 'Dragon Ball Fusion World', enabled: true, accentColor: '#ff8a1f', emoji: '🐉' },
  // En pruebas: solo el admin (adminOnly + gameGuard).
  { id: 'wwe', name: 'WWE', enabled: true, adminOnly: true, accentColor: '#d4202a', emoji: '🤼' },
];
