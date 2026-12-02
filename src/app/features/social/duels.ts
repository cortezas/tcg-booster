import { DUEL_LEVELS, MEDAL_LABEL, MEDALS, Medal } from '../../core/economy/achievements';
import { pullScore } from '../../core/pack/pack-opener';
import { PulledCardRecord } from '../../core/models';
import { Duel } from '../../core/social/extras.service';

export type DuelResult = 'win' | 'lose' | 'tie';

/** Un duelo visto desde ti: tu puntuación, la del rival y el resultado (si ya acabó). */
export interface DuelView {
  duel: Duel;
  rival: { id: string; username: string };
  /** Lo retaste tú. */
  mine: number | null;
  theirs: number | null;
  iChallenged: boolean;
  result: DuelResult | null;
}

export function duelView(d: Duel, me: string): DuelView {
  const iChallenged = d.challenger.id === me;
  const mine = iChallenged ? d.challengerScore : d.opponentScore;
  const theirs = iChallenged ? d.opponentScore : d.challengerScore;
  const result: DuelResult | null =
    d.status !== 'done' || mine === null || theirs === null ? null : mine > theirs ? 'win' : mine < theirs ? 'lose' : 'tie';
  return { duel: d, rival: iChallenged ? d.opponent : d.challenger, mine, theirs, iChallenged, result };
}

/**
 * Los duelos en tres grupos: retos que esperan tu sobre (te retaron y no has abierto), en curso (el resto de los
 * pendientes: esperas al rival o aún no abriste el tuyo tras retar) y terminados (con resultado o rechazados).
 */
export function duelGroups(duels: readonly Duel[], me: string): { challenges: DuelView[]; ongoing: DuelView[]; finished: DuelView[] } {
  const views = [...duels].sort((a, b) => b.createdAt - a.createdAt).map((d) => duelView(d, me));
  return {
    challenges: views.filter((v) => v.duel.status === 'pending' && !v.iChallenged && v.mine === null),
    ongoing: views.filter((v) => v.duel.status === 'pending' && (v.iChallenged || v.mine !== null)),
    finished: views.filter((v) => v.duel.status !== 'pending'),
  };
}

/** Marcador: victorias, derrotas, empates, racha de victorias (desde el último) y % ganados de los decididos. */
export function duelRecord(duels: readonly Duel[], me: string): { wins: number; losses: number; ties: number; streak: number; pct: number } {
  const done = [...duels]
    .filter((d) => d.status === 'done')
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((d) => duelView(d, me).result);
  const wins = done.filter((r) => r === 'win').length;
  const losses = done.filter((r) => r === 'lose').length;
  const ties = done.filter((r) => r === 'tie').length;
  let streak = 0;
  for (const r of done) {
    if (r !== 'win') break;
    streak++;
  }
  const decided = wins + losses;
  return { wins, losses, ties, streak, pct: decided ? Math.round((wins / decided) * 100) : 0 };
}

/** Medalla Duelista con las victorias: la que tienes, la siguiente y cuánto falta. */
export function duelistMedal(wins: number): { medal: Medal | null; label: string; next: number | null; pct: number } {
  const reached = DUEL_LEVELS.filter((n) => wins >= n).length;
  const medal = reached ? MEDALS[reached - 1] : null;
  const next = DUEL_LEVELS[reached] ?? null;
  const prev = reached ? DUEL_LEVELS[reached - 1] : 0;
  const pct = next === null ? 100 : Math.round(((wins - prev) / (next - prev)) * 100);
  return { medal, label: medal ? `Duelista · ${MEDAL_LABEL[medal]}` : 'Duelista', next, pct };
}

/** Puntuación oficial de un sobre en un duelo (igual que `submit_duel` en SQL): mejor carta ×100 + la suma. */
export function duelScore(cards: readonly Pick<PulledCardRecord, 'tier' | 'reverse'>[]): number {
  if (!cards.length) return 0;
  const scores = cards.map((c) => pullScore(c));
  return Math.max(...scores) * 100 + scores.reduce((s, n) => s + n, 0);
}

/** La mejor carta de un sobre (la que decide el duelo). */
export function bestCard<T extends Pick<PulledCardRecord, 'tier' | 'reverse'>>(cards: readonly T[]): T | null {
  let best: T | null = null;
  for (const c of cards) if (!best || pullScore(c) > pullScore(best)) best = c;
  return best;
}
