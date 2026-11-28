import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

import { Card, Expansion } from '../models';

export type CardLanguage = 'es' | 'en';

const STORAGE_KEY = 'tb-card-lang';

/**
 * Idioma de las cartas (nombres, imágenes y nombres de expansión). Por defecto español
 * donde exista (TCGdex lo tiene casi todo desde Blanco y Negro) y si no, inglés.
 * Preferencia por dispositivo; al cambiarla se recarga la app (el catálogo está en caché).
 */
@Injectable({ providedIn: 'root' })
export class CardLanguageService {
  private readonly win = inject(DOCUMENT).defaultView;
  readonly language = signal<CardLanguage>(this.read());

  set(lang: CardLanguage): void {
    if (lang === this.language()) return;
    try {
      this.win?.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* sin almacenamiento */
    }
    this.language.set(lang);
    this.win?.location.reload();
  }

  private read(): CardLanguage {
    try {
      return this.win?.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'es';
    } catch {
      return 'es';
    }
  }
}

/** es/sets.json */
export type SetNamesEs = Record<string, { n: string; l?: string }>;
/** es/cards/<set>.json */
export type CardNamesEs = Record<string, { n: string; i?: string; t?: string; u?: string; ul?: string; ub?: string }>;

/** Aplica nombre (y logo) en español a las expansiones que lo tengan. */
export function localizeExpansions(sets: readonly Expansion[], es: SetNamesEs | null): Expansion[] {
  if (!es) return [...sets];
  return sets.map((s) => {
    const t = es[s.id];
    return t ? { ...s, name: t.n, ...(t.l ? { logoUrl: `${t.l}.png` } : {}) } : s;
  });
}

/** Aplica nombre e imagen en español a las cartas que lo tengan (si no, se queda en inglés). */
export function localizeCards(cards: readonly Card[], es: CardNamesEs | null): Card[] {
  if (!es) return [...cards];
  return cards.map((c) => {
    const t = es[c.id];
    if (!t) return c;
    // u/ul = URL completas de la imagen (Magic); i = base de TCGdex (+ /low.webp, /high.webp); t = tipo.
    if (t.u)
      return {
        ...c,
        name: t.n,
        imageSmall: t.u,
        imageLarge: t.ul ?? t.u,
        ...(t.ub ? { imageBack: t.ub } : {}),
        ...(t.t ? { typeLine: t.t } : {}),
      };
    return t.i ? { ...c, name: t.n, imageSmall: `${t.i}/low.webp`, imageLarge: `${t.i}/high.webp` } : { ...c, name: t.n };
  });
}
