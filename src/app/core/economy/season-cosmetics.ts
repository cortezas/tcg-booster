import { signal } from '@angular/core';

const BACK_KEY = 'tb-season-back';

function read(): string | null {
  try {
    const raw = localStorage.getItem(BACK_KEY);
    return raw ? (JSON.parse(raw) as string | null) : null;
  } catch {
    return null;
  }
}

/**
 * Dorso del pase de temporada en uso (por dispositivo). Lo lee el servicio de dorsos sin depender del pase,
 * así card-back no arrastra Supabase ni la colección.
 */
export const activeSeasonBack = signal<string | null>(read());

export function setSeasonBack(back: string | null): void {
  activeSeasonBack.set(back);
  try {
    localStorage.setItem(BACK_KEY, JSON.stringify(back));
  } catch {
    /* sin almacenamiento */
  }
}
