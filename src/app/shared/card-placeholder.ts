/**
 * Carta de reserva cuando la imagen no existe (p. ej. TCGplayer aún no ha subido la foto de las Signature de una
 * expansión nueva): SVG como data URL con el nombre, la rareza y un aviso. Así no sale el icono de imagen rota.
 */
export function cardPlaceholder(name: string, rarity = ''): string {
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '“');
  const words = esc(name).split(/\s+/);
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + w).length <= 16) lines[lines.length - 1] = last + ' ' + w;
    else lines.push(w);
  }
  const shown = lines.slice(0, 4);
  const y0 = 165 - (shown.length - 1) * 12;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350" font-family="Arial, Helvetica, sans-serif">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a3150"/><stop offset="1" stop-color="#0d1020"/></linearGradient></defs>` +
    `<rect width="250" height="350" rx="14" fill="url(#g)"/>` +
    `<rect x="10" y="10" width="230" height="330" rx="10" fill="none" stroke="#8f9bc4" stroke-opacity=".45" stroke-width="2"/>` +
    shown.map((l, i) => `<text x="125" y="${y0 + i * 24}" text-anchor="middle" font-size="19" font-weight="800" fill="#eef0ff">${l}</text>`).join('') +
    (rarity ? `<text x="125" y="${y0 + shown.length * 24 + 10}" text-anchor="middle" font-size="12" font-weight="700" fill="#c9b6ff">${esc(rarity)}</text>` : '') +
    `<text x="125" y="318" text-anchor="middle" font-size="10" fill="#9aa3c0">Imagen aún no disponible</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Para `(error)` de un <img>: pone la carta de reserva (una sola vez, para no entrar en bucle). */
export function useCardPlaceholder(event: Event, name: string, rarity = ''): void {
  const img = event.target as HTMLImageElement | null;
  if (!img || img.dataset['fallback']) return;
  img.dataset['fallback'] = '1';
  img.src = cardPlaceholder(name, rarity);
}
