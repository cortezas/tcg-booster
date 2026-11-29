import { Card } from '../../../models';

/** Colores de cada equipo (para el diseño propio mientras no haya foto subida). */
const TEAM_COLORS: Record<string, [string, string]> = {
  'Atlanta Hawks': ['#E03A3E', '#26282A'], 'Boston Celtics': ['#007A33', '#BA9653'], 'Brooklyn Nets': ['#3a3a3a', '#000000'],
  'Charlotte Hornets': ['#1D1160', '#00788C'], 'Chicago Bulls': ['#CE1141', '#000000'], 'Cleveland Cavaliers': ['#860038', '#041E42'],
  'Dallas Mavericks': ['#00538C', '#002B5E'], 'Denver Nuggets': ['#0E2240', '#FEC524'], 'Detroit Pistons': ['#C8102E', '#1D42BA'],
  'Golden State Warriors': ['#1D428A', '#FFC72C'], 'Houston Rockets': ['#CE1141', '#000000'], 'Indiana Pacers': ['#002D62', '#FDBB30'],
  'Los Angeles Clippers': ['#C8102E', '#1D428A'], 'Los Angeles Lakers': ['#552583', '#FDB927'], 'Memphis Grizzlies': ['#5D76A9', '#12173F'],
  'Miami Heat': ['#98002E', '#F9A01B'], 'Milwaukee Bucks': ['#00471B', '#EEE1C6'], 'Minnesota Timberwolves': ['#0C2340', '#236192'],
  'New Orleans Pelicans': ['#0C2340', '#C8102E'], 'New York Knicks': ['#006BB6', '#F58426'], 'Oklahoma City Thunder': ['#007AC1', '#EF3B24'],
  'Orlando Magic': ['#0077C0', '#C4CED4'], 'Philadelphia 76ers': ['#006BB6', '#ED174C'], 'Phoenix Suns': ['#1D1160', '#E56020'],
  'Portland Trail Blazers': ['#E03A3E', '#000000'], 'Sacramento Kings': ['#5A2D81', '#63727A'], 'San Antonio Spurs': ['#8a949c', '#000000'],
  'Toronto Raptors': ['#CE1141', '#000000'], 'Utah Jazz': ['#002B5C', '#F9A01B'], 'Washington Wizards': ['#002B5C', '#E31837'],
  'Seattle SuperSonics': ['#00653A', '#FFC200'],
};

const FRAME: Record<string, { frame: string; tag: string | null }> = {
  Base: { frame: '#d4d9e2', tag: null },
  Rookie: { frame: '#9ef0c0', tag: 'ROOKIE' },
  Insert: { frame: '#8fd3ff', tag: 'INSERT' },
  Variation: { frame: '#f6c86b', tag: 'VARIATION' },
  'Case Hit': { frame: '#f06fc8', tag: 'CASE HIT' },
  Autograph: { frame: '#ffe27a', tag: 'AUTÓGRAFO' },
};

/**
 * Diseño propio de carta (SVG como data URL) para Topps NBA mientras no haya foto subida: colores del equipo,
 * marco por rareza, nombre y número. Sin logos ni marcas.
 */
export function toppsNbaCardArt(card: Pick<Card, 'name' | 'number' | 'rarity' | 'supertype' | 'typeLine'>): string {
  const [c1, c2] = TEAM_COLORS[card.supertype] ?? ['#2a2f3d', '#0a0c12'];
  const f = FRAME[card.rarity] ?? FRAME['Base'];
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '“');
  const words = esc(card.name.toUpperCase()).split(' ');
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + w).length <= 15) lines[lines.length - 1] = last + ' ' + w;
    else lines.push(w);
  }
  const nameY = 286 - (Math.min(lines.length, 3) - 1) * 22;
  const sub = esc((card.typeLine ?? card.supertype).toUpperCase());
  const initials = card.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const tag = f.tag
    ? `<rect x="40" y="56" width="${f.tag.length * 8 + 28}" height="22" rx="11" fill="${f.frame}"/>` +
      `<text x="${40 + (f.tag.length * 8 + 28) / 2}" y="71.5" text-anchor="middle" font-size="10.5" font-weight="800" letter-spacing="1.2" fill="#0a0c12">${f.tag}</text>`
    : '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350" font-family="Arial, Helvetica, sans-serif">` +
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>` +
    `<linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="${f.frame}"/><stop offset=".6" stop-color="#5a6070"/><stop offset="1" stop-color="${f.frame}"/></linearGradient></defs>` +
    `<rect width="250" height="350" rx="14" fill="url(#chrome)"/>` +
    `<rect x="9" y="9" width="232" height="332" rx="9" fill="url(#bg)"/>` +
    `<g opacity=".16" stroke="#fff" stroke-width="3" fill="none"><circle cx="125" cy="160" r="70"/><path d="M55 160h140M125 90v140M75 110a70 70 0 0 1 0 100M175 110a70 70 0 0 0 0 100"/></g>` +
    `<text x="125" y="186" text-anchor="middle" font-size="64" font-weight="900" fill="#fff" fill-opacity=".9">${initials}</text>` +
    tag +
    `<text x="210" y="72" text-anchor="end" font-size="13" font-weight="800" fill="#fff" fill-opacity=".85">#${esc(card.number)}</text>` +
    lines.slice(0, 3).map((l, i) => `<text x="125" y="${nameY + i * 22}" text-anchor="middle" font-size="19" font-weight="900" fill="#fff">${l}</text>`).join('') +
    `<text x="125" y="318" text-anchor="middle" font-size="8.5" font-weight="700" letter-spacing=".6" fill="#fff" fill-opacity=".75">${sub.length > 36 ? sub.slice(0, 35) + "…" : sub}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
