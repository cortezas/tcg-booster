import { Injectable, signal } from '@angular/core';

const KEY = 'tb-open-fan';

/**
 * Preferencias de la apertura (por dispositivo). `fan`: "Elegir el orden" — las cartas salen boca abajo en abanico y
 * eres tú quien elige cuál revelar (en lugar de la pila de peor a mejor).
 */
@Injectable({ providedIn: 'root' })
export class OpeningPrefsService {
  readonly fan = signal(read());

  setFan(on: boolean): void {
    this.fan.set(on);
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      /* sin almacenamiento: solo esta visita */
    }
  }
}

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
