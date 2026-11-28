import { Pipe, PipeTransform } from '@angular/core';

/** "hace 5 min", "hace 3 h", "ayer", "hace 4 d", o la fecha si es más antiguo. */
export function timeAgo(epochMs: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - epochMs) / 1000));
  if (s < 60) return 'ahora';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return 'ayer';
  if (d < 7) return `hace ${d} d`;
  return new Date(epochMs).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

@Pipe({ name: 'timeAgo' })
export class TimeAgoPipe implements PipeTransform {
  transform(epochMs: number | null | undefined): string {
    return epochMs == null ? '' : timeAgo(epochMs);
  }
}
