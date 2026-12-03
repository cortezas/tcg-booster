import { Injectable, inject } from '@angular/core';

import { SupabaseClientProvider } from '../auth/supabase-client';
import { GameId } from '../models';

const BUCKET = 'card-images';
/** Las URL firmadas duran 30 días; se reutilizan (localStorage) para que el SW pueda cachear la imagen. */
const SIGNED_TTL_S = 60 * 60 * 24 * 30;
const STORE_KEY = 'tb-card-image-urls';

/**
 * Dorso propio de una carta: se guarda como otra imagen con este sufijo en el id (`<id>__back`), en la misma tabla y
 * el mismo bucket (sin migración). Los adaptadores lo ponen en `Card.imageBack` y la ficha lo enseña al girarla.
 */
export const BACK_SUFFIX = '__back';
export const backId = (cardId: string): string => cardId + BACK_SUFFIX;

interface StoredUrl {
  url: string;
  /** ms epoch */
  expires: number;
}

/**
 * Imágenes de cartas subidas por el admin (juegos sin fuente de imágenes con permiso, p. ej. WWE).
 * Bucket privado de Supabase Storage + tabla `card_images`: solo las ven usuarios con cuenta.
 */
@Injectable({ providedIn: 'root' })
export class CardImagesService {
  private readonly supabase = inject(SupabaseClientProvider);

  /** card_id → URL firmada de las cartas con imagen de una expansión. Vacío sin Supabase o sin red. */
  async imagesFor(gameId: GameId, expansionId: string): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    if (!this.supabase.enabled) return out;
    try {
      const db = await this.supabase.client();
      const { data, error } = await db
        .from('card_images')
        .select('card_id, path, updated_at')
        .eq('game_id', gameId)
        .eq('expansion_id', expansionId);
      if (error || !data?.length) return out;
      const stored = readStore();
      const now = Date.now();
      const missing: { cardId: string; key: string; path: string }[] = [];
      for (const row of data as { card_id: string; path: string; updated_at: string }[]) {
        const key = `${row.path}@${row.updated_at}`;
        const hit = stored[key];
        // Margen de un día para no servir una URL a punto de caducar.
        if (hit && hit.expires - now > 86_400_000) out.set(row.card_id, hit.url);
        else missing.push({ cardId: row.card_id, key, path: row.path });
      }
      if (missing.length) {
        const signed = await db.storage.from(BUCKET).createSignedUrls(
          missing.map((m) => m.path),
          SIGNED_TTL_S,
        );
        for (const [i, s] of (signed.data ?? []).entries()) {
          if (!s.signedUrl) continue;
          out.set(missing[i].cardId, s.signedUrl);
          stored[missing[i].key] = { url: s.signedUrl, expires: now + SIGNED_TTL_S * 1000 };
        }
        writeStore(stored, now);
      }
    } catch {
      /* sin red o sin permisos: se usa el diseño propio */
    }
    return out;
  }

  /**
   * Sube (o sustituye) la imagen de una carta. Solo admin (lo impone RLS en Storage y en la tabla).
   * La imagen se reduce a 734 px de alto en WebP antes de subirla.
   */
  async upload(gameId: GameId, expansionId: string, cardId: string, file: File): Promise<string> {
    const blob = await shrink(file);
    const db = await this.supabase.client();
    const path = `${gameId}/${expansionId}/${cardId}.webp`;
    const up = await db.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: 'image/webp' });
    if (up.error) throw up.error;
    const { error } = await db.from('card_images').upsert({
      game_id: gameId,
      expansion_id: expansionId,
      card_id: cardId,
      path,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return URL.createObjectURL(blob);
  }

  /** Quita la foto de una carta (vuelve al diseño propio). Solo admin. */
  async remove(gameId: GameId, expansionId: string, cardId: string): Promise<void> {
    const db = await this.supabase.client();
    const path = `${gameId}/${expansionId}/${cardId}.webp`;
    const rm = await db.storage.from(BUCKET).remove([path]);
    if (rm.error) throw rm.error;
    const { error } = await db.from('card_images').delete().eq('game_id', gameId).eq('card_id', cardId);
    if (error) throw error;
  }
}

async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 734 / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo convertir la imagen'))), 'image/webp', 0.86),
  );
}

function readStore(): Record<string, StoredUrl> {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}') as Record<string, StoredUrl>;
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, StoredUrl>, now: number): void {
  try {
    for (const [k, v] of Object.entries(store)) if (v.expires < now) delete store[k];
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    /* sin almacenamiento */
  }
}
