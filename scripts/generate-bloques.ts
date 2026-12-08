/**
 * Colección «LEGO» (08-12-2026, id `lego`): genera los datos (`src/assets/data/lego/`) y el dibujo de cada bolsa
 * (`public/bloques/bolsas/*.svg`) a partir de la lista de sets de abajo.
 *
 * Cada set se reparte en bolsas (1 bolsa ≈ 15 piezas, de 2 a 6; los grandes hasta 12): las bolsas son las «cartas» de la colección y salen
 * en el «Sobre de LEGO». Con todas las bolsas de un set se desbloquea «Montarlo yo» (`/montar/<set>`).
 * La rareza va por tamaño del set (más piezas, más rara). Los modelos son de LDraw.org (CC BY 2.0).
 *
 * Uso: `npx tsx scripts/generate-bloques.ts`. Para añadir un set: su `.mpd` empaquetado (con LDConfig y todas las piezas
 * dentro) y comprimido con gzip en `public/bloques/`, su foto en `public/bloques/fotos/<id>.webp` y una línea en
 * `scripts/data/lego-omr.json` (piezas: las que cuenta el visor en `/montar/<set>`). Cómo se bajaron, empaquetaron y
 * fotografiaron los del OMR: `docs/arquitectura/juegos.md` → LEGO.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface SetDef {
  id: string;
  name: string;
  /** Número del set original (referencia, en pequeño; vacío si el modelo no es un set oficial). */
  number: string;
  /** Modelo empaquetado y comprimido con gzip (`.mpd.gz`). */
  file: string;
  /** Foto del set montado (`public/bloques/fotos/<id>.webp`). */
  photo: string;
  /** Piezas: las que cuenta el visor en `/montar/<set>`. */
  pieces: number;
  theme: string;
  /** Expansión (tema grande) en la que salen sus bolsas. */
  expansion: string;
  year?: number;
}

/** Una expansión por tema grande (Star Wars, Ciudad, Espacio…), cada una con su sobre. */
const EXPANSIONS = [
  // Colores de la placa de tacos de la portada del sobre: base y dos de acento.
  { id: 'star-wars', name: 'Star Wars clásico', releaseDate: '2026-12-08', plate: '#23262f', accents: ['#f2c14e', '#d9dde6'] },
  { id: 'star-wars-2', name: 'Star Wars · Nuevas eras', releaseDate: '2026-12-08', plate: '#38294d', accents: ['#e2483d', '#d9dde6'] },
  { id: 'star-wars-ucs', name: 'Star Wars · Coleccionista', releaseDate: '2026-12-08', plate: '#121419', accents: ['#c9a227', '#8a8f99'] },
  { id: 'ciudad', name: 'Ciudad', releaseDate: '2026-12-08', plate: '#c8312b', accents: ['#f2c14e', '#f4f1ea'] },
  { id: 'espacio', name: 'Espacio clásico', releaseDate: '2026-12-08', plate: '#2457b5', accents: ['#9aa3b5', '#f2c14e'] },
  { id: 'arquitectura', name: 'Arquitectura', releaseDate: '2026-12-08', plate: '#8c8577', accents: ['#2b2f3a', '#efe9dc'] },
  { id: 'skylines', name: 'Skylines', releaseDate: '2026-12-08', plate: '#1d3b5c', accents: ['#f2c14e', '#e8eef6'] },
  { id: 'castillo', name: 'Castillo', releaseDate: '2026-12-08', plate: '#5f636c', accents: ['#d33b2c', '#f2c14e'] },
  { id: 'piratas', name: 'Piratas', releaseDate: '2026-12-08', plate: '#5a3a22', accents: ['#f4f1ea', '#c8312b'] },
  { id: 'harry-potter', name: 'Harry Potter', releaseDate: '2026-12-08', plate: '#5b1a20', accents: ['#d8a93b', '#1a1a1a'] },
  { id: 'tierra-media', name: 'El Señor de los Anillos', releaseDate: '2026-12-08', plate: '#2f4a2a', accents: ['#c9a227', '#8b6a3e'] },
];

/**
 * Portada del sobre de una expansión: una placa vista desde arriba, toda de tacos, del color del tema y con una
 * banda diagonal de tacos de acento (diseño propio; sin logos ni personajes).
 */
function coverSvg(exp: (typeof EXPANSIONS)[number]): string {
  const step = 70;
  const studs: string[] = [];
  for (let row = 0; row < 13; row++) {
    for (let col = 0; col < 9; col++) {
      const cx = 35 + col * step;
      const cy = 35 + row * step;
      const d = row - col; // diagonal
      const fill = d === 3 || d === 4 ? exp.accents[0] : (row * 7 + col * 3) % 11 === 0 ? exp.accents[1] : '';
      studs.push(
        `<g${fill ? ` fill="${fill}"` : ''}><circle cx="${cx + 3}" cy="${cy + 5}" r="24" fill="#000" opacity="0.35"/>` +
          `<circle cx="${cx}" cy="${cy}" r="24"${fill ? '' : ' fill="url(#stud)"'}/>` +
          `<circle cx="${cx}" cy="${cy}" r="24" fill="url(#shine)"/></g>`,
      );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 880" width="630" height="880">
<defs>
<radialGradient id="stud" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity="0.18"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></radialGradient>
<radialGradient id="shine" cx="35%" cy="30%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></linearGradient>
</defs>
<rect width="630" height="880" fill="${exp.plate}"/>
<g fill="${exp.plate}">${studs.join('')}</g>
<rect width="630" height="880" fill="url(#fade)"/>
</svg>
`;
}

/**
 * Modelos de LDraw.org (CC BY 2.0): los primeros, de los ejemplos de three.js r171; el resto, del Official Model
 * Repository (OMR) en `scripts/data/lego-omr.json` (nombre, expansión y piezas que cuenta el visor).
 */
const FIRST_SETS: Omit<SetDef, 'photo'>[] = [
  // Star Wars
  { id: 'at-st-ucs', name: 'AT-ST UCS', number: '10174', file: 'bloques/10174-at-st-ucs.mpd.gz', pieces: 1065, theme: 'Star Wars', expansion: 'star-wars', year: 2006 },
  { id: 'x-wing', name: 'X-wing', number: '7140', file: 'bloques/7140-x-wing.mpd.gz', pieces: 290, theme: 'Star Wars', expansion: 'star-wars', year: 1999 },
  { id: 'lanzadera', name: 'Lanzadera imperial mini', number: '4494', file: 'bloques/4494-lanzadera-mini.mpd.gz', pieces: 84, theme: 'Star Wars', expansion: 'star-wars', year: 2003 },
  { id: 'at-at-mini', name: 'AT-AT mini', number: '4489', file: 'bloques/4489-at-at-mini.mpd.gz', pieces: 82, theme: 'Star Wars', expansion: 'star-wars', year: 2003 },
  { id: 'xwing', name: 'X-wing mini', number: '30051', file: 'bloques/30051-xwing-mini.mpd.gz', pieces: 61, theme: 'Star Wars', expansion: 'star-wars', year: 2010 },
  { id: 'at-st-mini', name: 'AT-ST mini', number: '30054', file: 'bloques/30054-at-st-mini.mpd.gz', pieces: 47, theme: 'Star Wars', expansion: 'star-wars', year: 2011 },
  { id: 'caza-jedi', name: 'Caza Jedi mini', number: '6966', file: 'bloques/6966-caza-jedi-mini.mpd.gz', pieces: 39, theme: 'Star Wars', expansion: 'star-wars', year: 2005 },
  { id: 'tie-interceptor', name: 'TIE Interceptor mini', number: '6965', file: 'bloques/6965-tie-interceptor-mini.mpd.gz', pieces: 32, theme: 'Star Wars', expansion: 'star-wars', year: 2004 },
  // Ciudad
  { id: 'hidroavion', name: 'Hidroavión', number: '5935', file: 'bloques/5935-hidroavion.mpd.gz', pieces: 207, theme: 'Ciudad', expansion: 'ciudad', year: 2000 },
  { id: 'minivehiculos', name: 'Minivehículos', number: '4838', file: 'bloques/4838-minivehiculos.mpd.gz', pieces: 79, theme: 'Ciudad', expansion: 'ciudad', year: 2003 },
  { id: 'mini-voladores', name: 'Mini voladores', number: '4918', file: 'bloques/4918-mini-voladores.mpd.gz', pieces: 76, theme: 'Ciudad', expansion: 'ciudad', year: 2006 },
  { id: 'mini-construccion', name: 'Mini construcción', number: '4915', file: 'bloques/4915-mini-construccion.mpd.gz', pieces: 68, theme: 'Ciudad', expansion: 'ciudad', year: 2006 },
  { id: 'coche', name: 'Coche', number: '', file: 'bloques/coche.mpd.gz', pieces: 62, theme: 'Ciudad', expansion: 'ciudad' },
  { id: 'faro', name: 'Faro', number: '30023', file: 'bloques/30023-faro.mpd.gz', pieces: 25, theme: 'Ciudad', expansion: 'ciudad', year: 2007 },
  // Espacio clásico
  { id: 'vehiculo-lunar', name: 'Vehículo lunar', number: '1621', file: 'bloques/1621-vehiculo-lunar.mpd.gz', pieces: 104, theme: 'Espacio', expansion: 'espacio' },
  { id: 'radar', name: 'Camión radar', number: '889', file: 'bloques/889-camion-radar.mpd.gz', pieces: 42, theme: 'Espacio', expansion: 'espacio', year: 1979 },
];
const SETS: SetDef[] = [
  ...FIRST_SETS.map((s) => ({ ...s, photo: `bloques/fotos/${s.id}.webp` })),
  ...(JSON.parse(readFileSync(join(process.cwd(), 'scripts/data/lego-omr.json'), 'utf8')) as SetDef[]),
];

/** Rareza por tamaño (las mismas palabras que en el resto de colecciones; «Mítica» para los de más de 1.000). */
export function bagRarity(pieces: number): string {
  if (pieces >= 1000) return 'Mítica';
  if (pieces >= 200) return 'Ultra rara';
  if (pieces >= 100) return 'Holo';
  if (pieces >= 55) return 'Rara';
  if (pieces >= 35) return 'Poco común';
  return 'Común';
}

/** Bolsas de un set: ~15 piezas por bolsa hasta 6; los grandes, una más cada ~120 piezas (máx. 12). */
export function bagCount(pieces: number): number {
  if (pieces <= 90) return Math.max(2, Math.round(pieces / 15));
  return Math.min(12, 6 + Math.round((pieces - 90) / 120));
}

const GLOW: Record<string, string> = {
  Común: '#9aa3b5',
  'Poco común': '#4cc38a',
  Rara: '#5b9bff',
  Holo: '#a77bff',
  'Ultra rara': '#f06fc8',
  Mítica: '#ffb547',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Bolsa de plástico translúcido con cierres dentados y etiqueta con el número (diseño «Revelado · bolsa cerrada»).
 *  Fondo transparente: la app la pinta como bolsa, sin marco de carta (`is-bag` en `<app-holo-card>`). */
function bagSvg(set: SetDef, n: number, bags: number, rarity: string, closed = false): string {
  const glow = GLOW[rarity] ?? '#9aa3b5';
  const teeth = (y: number) => {
    let d = `M96 ${y}`;
    for (let x = 96; x < 534; x += 18) d += ` l9 ${y < 400 ? -9 : 9} l9 ${y < 400 ? 9 : -9}`;
    return d;
  };
  // Piezas borrosas dentro (formas fijas por bolsa, para que cada una sea distinta).
  let seed = (set.id.length * 31 + n * 17) % 97;
  const rnd = () => (seed = (seed * 73 + 41) % 101) / 101;
  const bricks = Array.from({ length: 9 }, () => {
    const w = 50 + rnd() * 70;
    const h = 26 + rnd() * 20;
    const x = 130 + rnd() * (370 - w);
    const y = 420 + rnd() * 250;
    const r = -25 + rnd() * 50;
    const c = ['#e8e4dc', '#c33b32', '#3d6fd1', '#6b7280', '#f2c14e', '#2f3440'][Math.floor(rnd() * 6)];
    return `<g transform="rotate(${r.toFixed(1)} ${(x + w / 2).toFixed(0)} ${(y + h / 2).toFixed(0)})"><rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="5" fill="${c}" opacity="0.55"/><circle cx="${(x + w * 0.3).toFixed(0)}" cy="${(y - 5).toFixed(0)}" r="8" fill="${c}" opacity="0.5"/><circle cx="${(x + w * 0.7).toFixed(0)}" cy="${(y - 5).toFixed(0)}" r="8" fill="${c}" opacity="0.5"/></g>`;
  }).join('');
  const themeLine = set.theme.length > 9 ? set.theme.toUpperCase() : `LEGO · ${set.theme.toUpperCase()}`;
  const label = `<rect x="150" y="210" width="330" height="170" rx="18" fill="#ece8e1"/>
<circle cx="230" cy="295" r="56" fill="#0a0c12"/>
<text x="230" y="318" text-anchor="middle" font-family="system-ui, sans-serif" font-size="64" font-weight="800" fill="#ece8e1">${n}</text>
<text x="306" y="268" font-family="system-ui, sans-serif" font-size="26" font-weight="800" fill="#0a0c12">${esc(set.name.length > 13 ? set.name.slice(0, 12) + '…' : set.name)}</text>
<text x="306" y="304" font-family="ui-monospace, monospace" font-size="21" font-weight="700" fill="#3a3f4b">Bolsa ${n} de ${bags}</text>
<text x="306" y="340" font-family="ui-monospace, monospace" font-size="${themeLine.length > 16 ? Math.max(11, Math.floor(17 * 16 / themeLine.length)) : 17}" fill="#3a3f4b">${esc(themeLine)}</text>
<rect x="196" y="722" width="238" height="36" rx="18" fill="#0a0c12" stroke="${glow}" stroke-width="2"/>
<circle cx="222" cy="740" r="6" fill="${glow}"/>
<text x="326" y="747" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="#ece8e1">${esc(rarity)} · ${set.pieces} piezas</text>`;
  // Bolsa cerrada genérica (asoma del sobre al rasgarlo): sin número ni set, para no destripar cuál toca.
  const closedLabel = `<rect x="150" y="210" width="330" height="170" rx="18" fill="#ece8e1"/>
<circle cx="230" cy="295" r="56" fill="#0a0c12"/>
<text x="230" y="318" text-anchor="middle" font-family="system-ui, sans-serif" font-size="64" font-weight="800" fill="#ece8e1">?</text>
<text x="306" y="286" font-family="system-ui, sans-serif" font-size="28" font-weight="800" fill="#0a0c12">Sorpresa</text>
<text x="306" y="324" font-family="ui-monospace, monospace" font-size="19" font-weight="700" fill="#3a3f4b">¿Qué set será?</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 630 880" width="630" height="880">
<defs>
<radialGradient id="gl" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${glow}" stop-opacity="0.35"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
<filter id="bl"><feGaussianBlur stdDeviation="7"/></filter>
<linearGradient id="sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<ellipse cx="315" cy="455" rx="300" ry="420" fill="url(#gl)"/>
<g transform="translate(315 455) scale(1.2) translate(-315 -455)">
<path d="M96 120 L534 120 L534 790 L96 790 Z" fill="#11141b"/>
<path d="M96 120 L534 120 L534 790 L96 790 Z" fill="#ece8e1" fill-opacity="0.09" stroke="#ece8e1" stroke-opacity="0.38" stroke-width="3"/>
<path d="${teeth(120)}" fill="none" stroke="#ece8e1" stroke-opacity="0.45" stroke-width="3"/>
<path d="${teeth(790)}" fill="none" stroke="#ece8e1" stroke-opacity="0.45" stroke-width="3"/>
<line x1="96" y1="168" x2="534" y2="168" stroke="#ece8e1" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="10 8"/>
<g filter="url(#bl)">${bricks}</g>
<path d="M96 120 L534 120 L534 790 L96 790 Z" fill="url(#sh)"/>
${closed ? closedLabel : label}
</g>
</svg>
`;
}

function main(): void {
  const root = process.cwd();
  const dataDir = join(root, 'src/assets/data/lego');
  const bagDir = join(root, 'public/bloques/bolsas');
  mkdirSync(join(dataDir, 'cards'), { recursive: true });
  mkdirSync(bagDir, { recursive: true });
  writeFileSync(join(bagDir, 'bolsa.svg'), bagSvg(SETS[0], 0, 0, '', true));
  const coverDir = join(root, 'public/bloques/sobres');
  mkdirSync(coverDir, { recursive: true });
  for (const exp of EXPANSIONS) writeFileSync(join(coverDir, `${exp.id}.svg`), coverSvg(exp));

  const sets = [];
  let total = 0;
  for (const exp of EXPANSIONS) {
    const mine = SETS.filter((s) => s.expansion === exp.id);
    const cards = mine.flatMap((set, si) => {
      const bags = bagCount(set.pieces);
      const rarity = bagRarity(set.pieces);
      return Array.from({ length: bags }, (_, i) => {
        const n = i + 1;
        const id = `bq-${set.id}-${n}`;
        writeFileSync(join(bagDir, `${id}.svg`), bagSvg(set, n, bags, rarity));
        const img = `bloques/bolsas/${id}.svg`;
        return {
          id,
          expansionId: exp.id,
          number: `${String(si + 1).padStart(2, '0')}-${n}`,
          name: `${set.name} · Bolsa ${n}`,
          rarity,
          imageSmall: img,
          imageLarge: img,
          supertype: 'Bolsa',
          subtypes: [set.theme],
          typeLine: `Bolsa ${n} de ${bags}`,
          facts: [
            { label: 'Set', value: set.number ? `${set.name} (${set.number})` : set.name },
            { label: 'Bolsa', value: `${n} de ${bags}` },
            { label: 'Piezas del set', value: String(set.pieces) },
            { label: 'Tema', value: set.theme },
            ...(set.year ? [{ label: 'Año', value: String(set.year) }] : []),
          ],
          artist: 'Modelo de LDraw.org (CC BY 2.0)',
          bloques: { set: set.id, setName: set.name, number: set.number, bag: n, bags, pieces: set.pieces, theme: set.theme, file: set.file, photo: set.photo },
        };
      });
    });
    writeFileSync(join(dataDir, 'cards', `${exp.id}.json`), JSON.stringify(cards));
    total += cards.length;
    sets.push({
      id: exp.id,
      gameId: 'lego',
      name: exp.name,
      series: 'LEGO',
      era: 'MAIN',
      releaseDate: exp.releaseDate,
      logoUrl: '',
      symbolUrl: '',
      coverUrl: `bloques/sobres/${exp.id}.svg`,
      totalCards: cards.length,
    });
  }
  writeFileSync(join(dataDir, 'sets.json'), JSON.stringify(sets));
  console.log(`LEGO: ${EXPANSIONS.length} expansiones, ${SETS.length} sets, ${total} bolsas.`);
}

main();
