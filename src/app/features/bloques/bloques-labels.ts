/**
 * Nombres en español de las piezas de LDraw para la bandeja de «Montarlo yo» («Placa 2×4 · azul»).
 * La descripción sale de la cabecera de cada pieza en el `.mpd` («0 Plate  2 x  4»); el color, del LDConfig.
 */

const TYPES: [RegExp, string][] = [
  [/^slope/i, 'Pendiente'],
  [/^technic brick/i, 'Ladrillo técnico'],
  [/^technic/i, 'Pieza técnica'],
  [/^brick/i, 'Ladrillo'],
  [/^plate/i, 'Placa'],
  [/^tile/i, 'Loseta'],
  [/^wing/i, 'Ala'],
  [/^wedge/i, 'Cuña'],
  [/^dish/i, 'Antena'],
  [/^cone/i, 'Cono'],
  [/^tyre|^tire/i, 'Rueda'],
  [/^wheel/i, 'Rueda'],
  [/^axle/i, 'Eje'],
  [/^minifig (helmet|hat|hair)/i, 'Casco'],
  [/^minifig torch/i, 'Linterna'],
  [/^minifig/i, 'Minifigura'],
  [/^car steering/i, 'Volante'],
  [/^window/i, 'Ventana'],
  [/^door/i, 'Puerta'],
  [/^bar/i, 'Barra'],
  [/^antenna/i, 'Antena'],
  [/^panel/i, 'Panel'],
];

export interface PartLabel {
  /** Tipo en español («Placa», «Ladrillo»…). */
  name: string;
  /** Medida «2×4» (o «» si la pieza no tiene). */
  size: string;
}

export function partLabel(desc: string): PartLabel {
  const d = desc.replace(/^~/, '').trim();
  const name = TYPES.find(([re]) => re.test(d))?.[1] ?? 'Pieza';
  const m = /(\d+)\s*x\s*(\d+)(?:\s*x\s*(\d+(?:\.\d+)?))?/i.exec(d);
  // «Slope Brick 45 2 x 2»: el 45 son grados, no medida (la regex ya salta porque no va seguido de «x»).
  const size = m ? `${m[1]}×${m[2]}` : '';
  return { name, size };
}

const COLORS: Record<string, string> = {
  black: 'negro',
  white: 'blanco',
  red: 'rojo',
  blue: 'azul',
  green: 'verde',
  yellow: 'amarillo',
  orange: 'naranja',
  brown: 'marrón',
  tan: 'beige',
  pink: 'rosa',
  purple: 'morado',
  violet: 'violeta',
  lime: 'lima',
  grey: 'gris',
  gray: 'gris',
  gold: 'dorado',
  silver: 'plateado',
  copper: 'cobre',
  azure: 'celeste',
  aqua: 'aguamarina',
  turquoise: 'turquesa',
  magenta: 'magenta',
  lilac: 'lila',
  lavender: 'lavanda',
  salmon: 'salmón',
  flesh: 'carne',
  nougat: 'turrón',
  rust: 'óxido',
  clear: 'transparente',
};

/** «Dark_Bluish_Grey» → «gris oscuro»; «Trans_Clear» → «transparente»; «Light_Bluish_Grey» → «gris claro». */
export function colorEs(ldraw: string): string {
  const w = ldraw.toLowerCase().split(/[_\s]+/).filter(Boolean);
  const trans = w.includes('trans');
  const base = [...w].reverse().find((x) => COLORS[x]);
  if (!base) return trans ? 'translúcido' : ldraw.replace(/_/g, ' ').toLowerCase();
  let out = COLORS[base];
  if (w.includes('dark')) out += ' oscuro';
  else if (w.includes('light') || w.includes('very')) out += ' claro';
  if (trans && base !== 'clear') out += ' translúcido';
  return out;
}

/** Concuerda el color con el tipo (Placa azul / Pieza blanca): solo los colores que cambian en femenino. */
export function colorFor(name: string, color: string): string {
  const first = name.split(' ')[0];
  if (!/a$/.test(first) && first !== 'Pendiente') return color;
  return color
    .split(' ')
    .map((w) => (/^(negro|blanco|rojo|amarillo|morado|dorado|plateado|oscuro|claro|translúcido)$/.test(w) ? w.replace(/o$/, 'a') : w))
    .join(' ');
}
