/**
 * Colecciones de CardSight AI que corresponden a cada expansión de WWE de la app (para `scripts/cardsight-wwe.ts`).
 * Las cartas se emparejan por número; si una expansión junta varias colecciones de CardSight, manda la primera.
 */
export const WWE_CARDSIGHT_SETS: { expansionId: string; setIds: string[] }[] = [
  // 2026 Topps Chrome WWE → Base Set (1-301: base, Alternate Persona e Iconic Imprints).
  { expansionId: 'chrome-2026', setIds: ['9f6393f6-5502-4585-8fed-1fd4035e4178'] },
];
