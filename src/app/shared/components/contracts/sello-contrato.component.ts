import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** Lo que hay en un hueco del sello. */
export interface SelloHueco {
  img: string;
  /** Color de su rareza (CSS: `var(--tier-…)`). */
  color: string;
  /** Nombre para el lector de pantalla («AUG | Luxe Trim, Gallery Case»). */
  label: string;
  arma: boolean;
}

/** Una porción del anillo «Puede salir»: su probabilidad y su color. */
export interface SelloPorcion {
  p: number;
  color: string;
}

/**
 * Lo que enseña el sello. El centro: `count` (7/10), `ready` (Listo para firmar), `q` (?, girando) o `tier`
 * (Sale · RESTRINGIDO, un momento antes de parar).
 */
export interface SelloVista {
  /** Diámetro en px (móvil 300, ordenador 440; firmando, 320 y 520). */
  size: number;
  need: number;
  /** Un elemento por hueco (`need`), null si está vacío. */
  huecos: readonly (SelloHueco | null)[];
  inColor: string;
  outColor: string;
  porciones: readonly SelloPorcion[];
  centro: 'count' | 'ready' | 'q' | 'tier';
  /** Debajo del 7/10 («Grado militar → Restringido»). */
  sub: string;
  interactive: boolean;
  /** Giro del anillo (grados) y su transición CSS. */
  rot?: number;
  rotTrans?: string;
  /** Lo metido se va al centro (firmando). */
  absorb?: boolean;
  /** Cambia en cada tic: el puntero da un saltito. */
  tick?: number;
  /** Contador mientras se entregan los huecos (si no, los llenos). */
  count?: number;
  tierName?: string;
  tierColor?: string;
  stamp?: boolean;
  stampColor?: string;
  /** Halo de detrás (CSS color o `transparent`). */
  glow?: string;
  /** Fecha del sello («06·12·2026»). */
  date?: string;
}

/**
 * Sello circular del contrato (diseño `docs/diseno-contratos` → SelloContrato): huecos alrededor, núcleo con el
 * contador, anillo exterior con lo que puede salir (una porción por resultado, del tamaño de su probabilidad), puntero
 * arriba y el sello «Firmado». Solo dibuja; la página y la firma (`ContratoFirmaComponent`) le pasan la vista.
 * Medidas con k = diámetro / 300.
 */
@Component({
  selector: 'app-sello-contrato',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'v().size', '[style.height.px]': 'v().size' },
  template: `
    @let g = geo();
    <div class="glow" aria-hidden="true" [style.background]="'radial-gradient(closest-side,' + (v().glow ?? 'transparent') + ',transparent 72%)'"></div>

    <div class="ring" aria-hidden="true" [style.transform]="'rotate(' + (v().rot ?? 0) + 'deg)'" [style.transition]="v().rotTrans ?? 'none'">
      <svg [attr.viewBox]="'0 0 ' + g.S + ' ' + g.S" [attr.width]="g.S" [attr.height]="g.S">
        <circle [attr.cx]="g.half" [attr.cy]="g.half" [attr.r]="g.R2" fill="none" class="ring__base" [attr.stroke-width]="g.sw" />
        @for (s of segs(); track $index) {
          <circle
            [attr.cx]="g.half"
            [attr.cy]="g.half"
            [attr.r]="g.R2"
            fill="none"
            [style.stroke]="s.color"
            [attr.stroke-width]="g.sw"
            [attr.stroke-dasharray]="s.da"
            [attr.stroke-dashoffset]="s.off"
            [attr.transform]="'rotate(-90 ' + g.half + ' ' + g.half + ')'"
          />
        }
        @for (t of ticks(); track $index) {
          <line [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" class="ring__tick" />
        }
      </svg>
    </div>

    <span
      class="ptr"
      aria-hidden="true"
      [class.ptr--a]="(v().tick ?? 0) % 2 === 1"
      [class.ptr--b]="(v().tick ?? 0) % 2 === 0 && (v().tick ?? 0) > 0"
      [style.top.px]="g.ptrTop"
      [style.border-left-width.px]="g.ptrHalf"
      [style.border-right-width.px]="g.ptrHalf"
      [style.border-top-width.px]="g.ptrH"
      [style.margin-left.px]="-g.ptrHalf"
    ></span>

    @for (h of huecos(); track $index) {
      <button
        type="button"
        class="slot"
        [class.slot--full]="!!h.item"
        [class.is-absorbed]="v().absorb && !!h.item"
        [style.left.px]="h.l"
        [style.top.px]="h.t"
        [style.width.px]="h.sz"
        [style.height.px]="h.sz"
        [style.--c]="h.item?.color ?? null"
        [style.--dx.px]="-h.x"
        [style.--dy.px]="-h.y"
        [style.--delay.ms]="$index * 120"
        [disabled]="!v().interactive || !h.item"
        [attr.aria-label]="h.item ? 'Hueco ' + ($index + 1) + ': ' + h.item.label + '. Toca para sacarla' : 'Hueco ' + ($index + 1) + ', vacío'"
        (click)="h.item && removeAt.emit($index)"
      >
        @if (h.item; as it) {
          <img [src]="it.img" alt="" decoding="async" [class.is-arma]="it.arma" [class.is-carta]="!it.arma" />
        } @else {
          <span class="slot__n" aria-hidden="true" [style.font-size.px]="g.slotFs">{{ $index + 1 }}</span>
        }
      </button>
    }

    <div
      class="core"
      [class.is-ready]="v().centro === 'ready'"
      [style.width.px]="g.core"
      [style.height.px]="g.core"
      [style.left.px]="g.coreL"
      [style.top.px]="g.coreL"
      [style.padding.px]="g.ringW"
      [style.background]="coreRing()"
    >
      <div class="core__in" [style.gap.px]="g.coreGap">
        @switch (v().centro) {
          @case ('count') {
            <span class="core__big" aria-live="polite" [style.font-size.px]="g.bigFs">
              {{ countShown() }}<span class="core__of" [style.font-size.px]="g.midFs">/{{ v().need }}</span>
            </span>
            <span class="core__sub" [style.font-size.px]="g.smFs" [style.max-width.px]="g.core * 0.78">{{ v().sub }}</span>
          }
          @case ('ready') {
            <svg [attr.width]="g.icon" [attr.height]="g.icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 17c3-1 4-6 7-6s2 5 5 5 3-3 6-4" />
              <path d="M3 21h18" />
            </svg>
            <span class="core__ready" [style.font-size.px]="g.midFs">Listo</span>
            <span class="core__sub" [style.font-size.px]="g.smFs">para firmar</span>
          }
          @case ('q') {
            <span class="core__q" [style.font-size.px]="g.bigFs" aria-hidden="true">?</span>
          }
          @case ('tier') {
            <span class="core__sale" [style.font-size.px]="g.smFs">Sale</span>
            <strong class="core__tier" [style.font-size.px]="g.tierFs" [style.color]="v().tierColor ?? v().outColor" [style.text-shadow]="'0 0 18px ' + (v().tierColor ?? v().outColor)">
              {{ v().tierName }}
            </strong>
          }
        }
      </div>
    </div>

    @if (v().stamp) {
      <div class="shock" aria-hidden="true" [style.width.px]="g.stampSz" [style.height.px]="g.stampSz" [style.margin]="g.stampM" [style.--sc]="v().stampColor ?? v().outColor"></div>
      <div
        class="stamp"
        role="img"
        aria-label="Contrato firmado"
        [style.width.px]="g.stampSz"
        [style.height.px]="g.stampSz"
        [style.margin]="g.stampM"
        [style.border-width.px]="g.stampB"
        [style.--sc]="v().stampColor ?? v().outColor"
      >
        <span [style.font-size.px]="g.smFs" class="stamp__k">CONTRATO</span>
        <strong [style.font-size.px]="g.stampFs">FIRMADO</strong>
        <span [style.font-size.px]="g.smFs" class="stamp__d">{{ v().date }}</span>
      </div>
    }
  `,
  styleUrl: './sello-contrato.component.scss',
})
export class SelloContratoComponent {
  readonly v = input.required<SelloVista>();
  /** Tocar un hueco lleno: sacar lo que hay. */
  readonly removeAt = output<number>();

  protected readonly geo = computed(() => {
    const S = this.v().size;
    const k = S / 300;
    const half = S / 2;
    const core = 116 * k;
    const stampSz = core * 1.6;
    return {
      S,
      k,
      half,
      R2: 136 * k,
      sw: 14 * k,
      R1: 97 * k,
      core,
      coreL: half - core / 2,
      ringW: Math.max(3, 4 * k),
      coreGap: Math.round(3 * k),
      ptrTop: half - 136 * k - 7 * k - 7 * k,
      ptrHalf: 9 * k,
      ptrH: 16 * k,
      bigFs: Math.round(34 * k),
      midFs: Math.round(16 * k),
      smFs: Math.max(10, Math.round(10.5 * k)),
      tierFs: Math.round(15 * k),
      icon: Math.round(26 * k),
      slotFs: Math.round(Math.max(10, 11 * k)),
      stampSz,
      stampM: `${-stampSz / 2}px 0 0 ${-stampSz / 2}px`,
      stampB: Math.round(6 * k),
      stampFs: Math.round(20 * k),
    };
  });

  /** Huecos repartidos en círculo, empezando arriba. */
  protected readonly huecos = computed(() => {
    const { R1, k, half } = this.geo();
    const n = this.v().need;
    const sz = Math.min(42 * k, (2 * Math.PI * R1) / n - 6 * k);
    return Array.from({ length: n }, (_, i) => {
      const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
      const x = R1 * Math.cos(a);
      const y = R1 * Math.sin(a);
      return { x, y, sz, l: half + x - sz / 2, t: half + y - sz / 2, item: this.v().huecos[i] ?? null };
    });
  });

  /** Porciones del anillo, separadas 1,4° si hay más de una. */
  protected readonly segs = computed(() => {
    const { R2, half } = this.geo();
    const C = 2 * Math.PI * R2;
    const list = this.v().porciones;
    const gap = list.length > 1 ? 1.4 : 0;
    let acc = 0;
    void half;
    return list.map((g) => {
      const deg = g.p * 360;
      const start = acc;
      acc += deg;
      const len = Math.max(0.5, ((deg - gap) / 360) * C);
      return { color: g.color, da: `${len.toFixed(2)} ${C.toFixed(2)}`, off: ((-(start + gap / 2) / 360) * C).toFixed(2) };
    });
  });

  /** 60 marcas por fuera del anillo (cada 5, más largas). */
  protected readonly ticks = computed(() => {
    const { R2, sw, k, half } = this.geo();
    return Array.from({ length: 60 }, (_, i) => {
      const a = ((i * 6 - 90) * Math.PI) / 180;
      const r1 = R2 + sw / 2 + 3 * k;
      const r2 = r1 + (i % 5 ? 3 : 6) * k;
      return {
        x1: (half + r1 * Math.cos(a)).toFixed(1),
        y1: (half + r1 * Math.sin(a)).toFixed(1),
        x2: (half + r2 * Math.cos(a)).toFixed(1),
        y2: (half + r2 * Math.sin(a)).toFixed(1),
      };
    });
  });

  protected readonly filled = computed(() => this.v().huecos.filter((h) => !!h).length);
  protected readonly countShown = computed(() => this.v().count ?? this.filled());
  /** Aro del núcleo: del color de entrada al de salida según lo lleno que esté. */
  protected readonly coreRing = computed(() => {
    const pct = Math.round((this.filled() / Math.max(1, this.v().need)) * 100);
    return `conic-gradient(from 0deg, ${this.v().inColor} 0%, ${this.v().outColor} ${pct}%, var(--bg-elev-3, #232838) ${pct}%)`;
  });
}
