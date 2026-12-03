import { Card } from '../../../models';

/**
 * Diseño propio de carta para WWE mientras no haya foto subida: SVG como data URL, así funciona en
 * cualquier <img> de la app (colección, sobre, social…) sin cambiar componentes.
 * Color por marca; el marco y la etiqueta cambian con la rareza. Sin logos ni marcas registradas.
 */
const BRAND_STYLE: Record<string, { label: string; from: string; to: string; ink: string }> = {
  Raw: { label: 'RAW', from: '#7a0f16', to: '#1b0507', ink: '#ff5a5f' },
  SmackDown: { label: 'SMACKDOWN', from: '#0d2f7a', to: '#050b1d', ink: '#5b9bff' },
  NXT: { label: 'NXT', from: '#5c4a12', to: '#120f05', ink: '#f2c14e' },
  Legend: { label: 'LEYENDA', from: '#3d1b6b', to: '#0d0617', ink: '#c9a3ff' },
};
const DEFAULT_STYLE = { label: 'WWE', from: '#2a2f3d', to: '#0a0c12', ink: '#e9e4ff' };

const RARITY_FRAME: Record<string, { frame: string; tag: string | null }> = {
  Base: { frame: '#c9ced9', tag: null },
  Legend: { frame: '#e8c66a', tag: null },
  Uncommon: { frame: '#8fd3a8', tag: null },
  Rare: { frame: '#e8c66a', tag: 'RARA' },
  Insert: { frame: '#f06fc8', tag: 'INSERTO' },
  Variation: { frame: '#9ef0ff', tag: 'VARIANTE' },
  'Iconic Imprints': { frame: '#f06fc8', tag: 'ICONIC IMPRINTS' },
  'Alternate Persona': { frame: '#9ef0ff', tag: 'ALTERNATE PERSONA' },
};

export function wweCardArt(card: Pick<Card, 'name' | 'number' | 'rarity' | 'supertype'>, setName = 'Chrome 2026'): string {
  const style = BRAND_STYLE[card.supertype] ?? DEFAULT_STYLE;
  const rarity = RARITY_FRAME[card.rarity] ?? RARITY_FRAME['Base'];
  const name = card.name.replace(/"/g, '“').replace(/&/g, '＆').replace(/</g, '');
  const initials = monogram(card.name);
  const lines = wrap(name.toUpperCase(), 16).slice(0, 3);
  const nameY = 300 - (lines.length - 1) * 22;
  const tag = rarity.tag
    ? `<rect x="40" y="58" width="170" height="22" rx="11" fill="${rarity.frame}"/>` +
      `<text x="125" y="73.5" text-anchor="middle" font-size="10.5" font-weight="800" letter-spacing="1.2" fill="#0a0c12">${rarity.tag}</text>`
    : '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350" font-family="Arial, Helvetica, sans-serif">` +
    `<defs>` +
    `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${style.from}"/><stop offset="1" stop-color="${style.to}"/></linearGradient>` +
    `<linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="${rarity.frame}"/><stop offset=".6" stop-color="#5a6070"/><stop offset="1" stop-color="${rarity.frame}"/></linearGradient>` +
    `</defs>` +
    `<rect width="250" height="350" rx="14" fill="url(#chrome)"/>` +
    `<rect x="9" y="9" width="232" height="332" rx="9" fill="url(#bg)"/>` +
    `<g opacity=".14" stroke="${style.ink}" stroke-width="2">` +
    `<path d="M-20 260L270 60M-20 300L270 100M-20 340L270 140"/></g>` +
    `<text x="125" y="200" text-anchor="middle" font-size="118" font-weight="900" fill="${style.ink}" opacity=".9">${initials}</text>` +
    `<text x="22" y="40" font-size="13" font-weight="800" letter-spacing="2" fill="${style.ink}">${style.label}</text>` +
    `<text x="228" y="40" text-anchor="end" font-size="13" font-weight="700" fill="#ffffff" opacity=".85">#${card.number}</text>` +
    tag +
    lines
      .map(
        (l, i) =>
          `<text x="125" y="${nameY + i * 22}" text-anchor="middle" font-size="19" font-weight="900" fill="#ffffff">${escapeXml(l)}</text>`,
      )
      .join('') +
    `<text x="125" y="328" text-anchor="middle" font-size="9" font-weight="700" letter-spacing="2.4" fill="#ffffff" opacity=".55">${setName.toUpperCase().replace(/[<&]/g, '')}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function monogram(name: string): string {
  const words = name
    .replace(/"[^"]*"/g, ' ')
    .split(/[\s.-]+/)
    .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w) && !/^(the|el|of|mr|dds)$/i.test(w));
  const letters = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((w) => w[0].toUpperCase());
  return escapeXml(letters.join('') || '?');
}

function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&apos;');
}
