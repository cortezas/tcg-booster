import { RarityTier } from '../../core/models';
import { Segment, segmentAngles } from '../../core/economy/gamble';

/** Geometría de la rueda (SVG de 400×400, centro 200,200), sacada de los mismos datos que las probabilidades. */
export interface WheelSlice {
  d: string;
  fill: string;
  opacity: number;
  glow: boolean;
}
export interface WheelLabel {
  rot: number;
  /** Las de la mitad izquierda se giran al revés para leerse de dentro afuera. */
  flip: boolean;
  text: string;
  dark: boolean;
  mono: boolean;
  /** Casilla estrecha (< 10°): solo icono. */
  icon: '' | 'star' | 'card';
}
export interface WheelDrawing {
  slices: WheelSlice[];
  seps: { x1: number; y1: number; x2: number; y2: number }[];
  studs: { cx: number; cy: number }[];
  labels: WheelLabel[];
  bulbs: { cx: number; cy: number; i: number }[];
}

export const TIER_HEX: Record<RarityTier, string> = {
  common: '#9aa3b5',
  uncommon: '#4cc38a',
  rare: '#5b9bff',
  holo: '#a77bff',
  ultra: '#f06fc8',
  illustration: '#ff8a5b',
  special: '#e9e4ff',
  hyper: '#f2c14e',
};
/** Cuanto mejor la rareza, más opaco el relleno. */
const OPACITY: Partial<Record<RarityTier, number>> = {
  common: 0.16,
  uncommon: 0.22,
  rare: 0.34,
  holo: 0.4,
  ultra: 0.5,
  illustration: 0.6,
};

const R = 178;
const pt = (a: number, r: number) => {
  const rad = (a * Math.PI) / 180;
  return { x: +(200 + r * Math.sin(rad)).toFixed(2), y: +(200 - r * Math.cos(rad)).toFixed(2) };
};

export function drawWheel(wheel: readonly Segment[], ids: { gold: string; rainbow: string }): WheelDrawing {
  const angles = segmentAngles(wheel);
  const slices: WheelSlice[] = [];
  const seps: WheelDrawing['seps'] = [];
  const studs: WheelDrawing['studs'] = [];
  const labels: WheelLabel[] = [];
  wheel.forEach((sg, i) => {
    const [a0, a1] = angles[i];
    const p0 = pt(a0, R);
    const p1 = pt(a1, R);
    const large = a1 - a0 > 180 ? 1 : 0;
    const special = sg.tier === 'hyper' || sg.tier === 'special';
    slices.push({
      d: `M200 200 L${p0.x} ${p0.y} A${R} ${R} 0 ${large} 1 ${p1.x} ${p1.y} Z`,
      fill: sg.tier === 'hyper' ? `url(#${ids.gold})` : sg.tier === 'special' ? `url(#${ids.rainbow})` : TIER_HEX[sg.tier],
      opacity: special ? (sg.tier === 'hyper' ? 1 : 0.88) : (OPACITY[sg.tier] ?? 0.3),
      glow: special,
    });
    const i0 = pt(a0, 58);
    seps.push({ x1: i0.x, y1: i0.y, x2: p0.x, y2: p0.y });
    studs.push({ cx: pt(a0, 181.5).x, cy: pt(a0, 181.5).y });
    const c = (a0 + a1) / 2;
    const narrow = a1 - a0 < 10;
    labels.push({
      rot: +c.toFixed(2),
      flip: c >= 180,
      text: narrow ? '' : sg.short,
      dark: special,
      mono: sg.short.startsWith('✦'),
      icon: narrow ? (sg.reward.wild ? 'card' : 'star') : '',
    });
  });
  const bulbs = Array.from({ length: 24 }, (_, i) => ({ ...(({ x, y }) => ({ cx: x, cy: y }))(pt(7.5 + i * 15, 191)), i }));
  return { slices, seps, studs, labels, bulbs };
}
