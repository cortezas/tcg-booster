import { HttpClient } from '@angular/common/http';
import { Injectable, inject, isDevMode } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../../auth/auth.service';
import { APP_CONFIG } from '../../../config/app-config';
import { Card, Expansion, PackConfigFile, RarityTier } from '../../../models';
import { GameDataAdapter } from '../../game-data-adapter';
import { CardImagesService, backId, isLandscapeUrl } from '../../card-images.service';
import wwePackConfigs from '../../../pack/configs/wwe.pack-configs.json';
import { wweCardArt } from './wwe-card-art';
import { wweRarityTier } from './wwe-rarities';

const DATA_ROOT = 'assets/data/wwe';

/**
 * Expansiones que ve todo el mundo (el admin las ve todas). En ellas, además, solo salen las cartas con foto subida
 * (si no se ha podido leer ninguna foto, p. ej. sin red o en modo demo, salen todas con el diseño propio).
 */
export const WWE_PUBLIC_EXPANSIONS: readonly string[] = ['stadium-club-2026', 'prizm-2024'];

/** Admin: «Ver como usuario» (WWE tal y como la ve la gente). Se guarda en este navegador; al cambiarlo se recarga. */
const AS_USER_KEY = 'tb-wwe-as-user';
export function wweViewAsUser(): boolean {
  try {
    return localStorage.getItem(AS_USER_KEY) === '1';
  } catch {
    return false;
  }
}
export function setWweViewAsUser(on: boolean): void {
  try {
    if (on) localStorage.setItem(AS_USER_KEY, '1');
    else localStorage.removeItem(AS_USER_KEY);
  } catch {
    /* sin localStorage */
  }
}

/** URL de la Edge Function `cardsight-image`. En desarrollo se puede apuntar a otra (localStorage `tb-cardsight-base`). */
export function cardsightBase(supabaseUrl: string): string {
  if (isDevMode()) {
    try {
      const dev = localStorage.getItem('tb-cardsight-base');
      if (dev) return dev;
    } catch {
      /* sin localStorage */
    }
  }
  return `${supabaseUrl}/functions/v1/cardsight-image?id=`;
}

/**
 * WWE (Topps Chrome). Datos copiados a mano de la lista oficial (`scripts/build-wwe.ts`). Imagen, por orden: la foto
 * que haya subido el admin, la de CardSight AI (`imageSmall = "cs:<id>"`, servida al momento por la Edge Function
 * `cardsight-image`: no se guarda en ningún sitio) y, si no hay ninguna, un diseño propio (`wweCardArt`).
 */
@Injectable({ providedIn: 'root' })
export class WweAdapter implements GameDataAdapter {
  private readonly http = inject(HttpClient);
  private readonly images = inject(CardImagesService);
  private readonly csBase = cardsightBase(inject(APP_CONFIG).supabase.url);
  private readonly auth = inject(AuthService);

  private async isAdmin(): Promise<boolean> {
    await this.auth.whenReady();
    return this.auth.isAdmin() && !wweViewAsUser();
  }

  readonly gameId = 'wwe' as const;
  readonly packConfigs = wwePackConfigs as unknown as PackConfigFile;

  async loadExpansions(): Promise<Expansion[]> {
    const [all, admin] = await Promise.all([firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`)), this.isAdmin()]);
    const sets = admin ? all : all.filter((s) => WWE_PUBLIC_EXPANSIONS.includes(s.id));
    if (!admin) {
      // El total de cada expansión pública es el de cartas con foto.
      for (const [i, s] of sets.entries()) {
        const cards = await this.loadCards(s.id);
        sets[i] = { ...s, totalCards: cards.length };
      }
    }
    return sets.map((s) => ({
      ...s,
      coverUrl: s.coverUrl?.startsWith('cs:')
        ? this.csBase + s.coverUrl.slice(3)
        : s.coverUrl || wweCardArt({ name: 'Alternate Persona', number: '', rarity: 'Alternate Persona', supertype: 'Legend' }),
    }));
  }

  async loadCards(expansionId: string): Promise<Card[]> {
    const [cards, uploaded, sets] = await Promise.all([
      firstValueFrom(this.http.get<Card[]>(`${DATA_ROOT}/cards/${encodeURIComponent(expansionId)}.json`)),
      this.images.imagesFor(this.gameId, expansionId),
      firstValueFrom(this.http.get<Expansion[]>(`${DATA_ROOT}/sets.json`)),
    ]);
    const setName = sets.find((s) => s.id === expansionId)?.name;
    const onlyWithPhoto = uploaded.size > 0 && WWE_PUBLIC_EXPANSIONS.includes(expansionId) && !(await this.isAdmin());
    return cards.filter((c) => !onlyWithPhoto || uploaded.has(c.id)).map((c) => {
      const cs = c.imageSmall.startsWith('cs:') ? this.csBase + c.imageSmall.slice(3) : c.imageSmall;
      const url = uploaded.get(c.id) || cs || wweCardArt(c, setName);
      const back = uploaded.get(backId(c.id));
      return { ...c, imageSmall: url, imageLarge: url, photo: true, ...(isLandscapeUrl(url) ? { fit: 'contain' as const, landscape: true } : {}), ...(back ? { imageBack: back } : {}) };
    });
  }

  rarityTier(rarity: string): RarityTier {
    return wweRarityTier(rarity);
  }
}
