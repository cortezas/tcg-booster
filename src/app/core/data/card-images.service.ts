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

/**
 * Foto horizontal (más ancha que alta, p. ej. cartas apaisadas de WWE): se guarda como `<id>.h.webp` y su URL lleva
 * `#h`; los adaptadores la enseñan entera (`fit: 'contain'`) en vez de recortarla en vertical.
 */
export const isLandscapeUrl = (url: string | undefined): boolean => !!url?.endsWith('#h');
const pathOf = (gameId: string, expansionId: string, cardId: string, landscape: boolean) =>
  `${gameId}/${expansionId}/${cardId}${landscape ? '.h' : ''}.webp`;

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
        if (hit && hit.expires - now > 86_400_000) out.set(row.card_id, withOrientation(hit.url, row.path));
        else missing.push({ cardId: row.card_id, key, path: row.path });
      }
      if (missing.length) {
        const signed = await db.storage.from(BUCKET).createSignedUrls(
          missing.map((m) => m.path),
          SIGNED_TTL_S,
        );
        for (const [i, s] of (signed.data ?? []).entries()) {
          if (!s.signedUrl) continue;
          out.set(missing[i].cardId, withOrientation(s.signedUrl, missing[i].path));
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
   * La imagen se reduce en WebP antes de subirla (`shrink`); si es horizontal se guarda como tal (`isLandscapeUrl`).
   */
  async upload(gameId: GameId, expansionId: string, cardId: string, file: File): Promise<string> {
    const { blob, landscape } = await shrink(file);
    const db = await this.supabase.client();
    const path = pathOf(gameId, expansionId, cardId, landscape);
    const up = await db.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: 'image/webp' });
    if (up.error) throw up.error;
    // La de la otra orientación (si la había) sobra.
    await db.storage.from(BUCKET).remove([pathOf(gameId, expansionId, cardId, !landscape)]).catch(() => undefined);
    const { error } = await db.from('card_images').upsert({
      game_id: gameId,
      expansion_id: expansionId,
      card_id: cardId,
      path,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return URL.createObjectURL(blob) + (landscape ? '#h' : '');
  }

  /** Quita la foto de una carta (vuelve al diseño propio). Solo admin. */
  async remove(gameId: GameId, expansionId: string, cardId: string): Promise<void> {
    const db = await this.supabase.client();
    const rm = await db.storage.from(BUCKET).remove([pathOf(gameId, expansionId, cardId, false), pathOf(gameId, expansionId, cardId, true)]);
    if (rm.error) throw rm.error;
    const { error } = await db.from('card_images').delete().eq('game_id', gameId).eq('card_id', cardId);
    if (error) throw error;
  }
}

function withOrientation(url: string, path: string): string {
  return path.endsWith('.h.webp') ? `${url}#h` : url;
}

/** Reduce la imagen: 734 px de alto si es vertical; 1028 de ancho si es horizontal (el lado largo de una carta). */
async function shrink(file: File): Promise<{ blob: Blob; landscape: boolean }> {
  const bitmap = await createImageBitmap(file);
  // Un poco de margen: una foto casi cuadrada sigue siendo vertical.
  const landscape = bitmap.width > bitmap.height * 1.1;
  const scale = Math.min(1, landscape ? 1028 / bitmap.width : 734 / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo convertir la imagen'))), 'image/webp', 0.86),
  );
  return { blob, landscape };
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
