import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';

import { cardPlaceholder } from '../../card-placeholder';
import { RarityTier, VideoGameInfo, VinylInfo } from '../../../core/models';
import { VinylComponent } from '../vinyl/vinyl.component';
import { GameCardComponent } from '../game-card/game-card.component';
import { vinylOf } from '../../../core/data/vinyl';
import { TiltService } from '../../services/tilt.service';

export interface HoloCardData {
  name: string;
  imageSmall: string;
  imageLarge?: string;
  /** Placa con nombre y subtítulo encima de la imagen (cartas hechas a partir de una foto). */
  plate?: { title: string; sub: string; color: string; color2?: string };
  /** Carta exclusiva del pase (ver `Card.exclusive`): estilos en rojo. */
  exclusive?: boolean;
  /** Imagen entera sobre fondo difuminado en vez de recortada; 'shape': la imagen ya tiene forma de carta. */
  fit?: 'contain' | 'shape';
  /** Fondo de color detrás de una imagen recortada (ver `Card.bg`). */
  bg?: [string, string];
  /** Recorte de la carta dentro de la imagen (ver `Card.crop`). */
  crop?: [number, number, number, number];
  /** Carta apaisada (ver `Card.landscape`). */
  landscape?: boolean;
  /** Foto real subida (ver `Card.photo`). */
  photo?: boolean;
  /** Vinilo (juego «Vinilos»): se dibuja el disco con `<app-vinyl>` en vez de la imagen. */
  vinyl?: VinylInfo;
  /** Videojuego: se dibuja con `<app-game-card>` (arte de Steam con su edición). */
  videogame?: VideoGameInfo;
  /** Bolsa de LEGO: se pinta como bolsa (sin marco ni brillo de carta). */
  bloques?: unknown;
  typeLine?: string;
  subtypes?: string[];
  /** Ficha técnica: la contraportada del vinilo y la trasera de la caja sacan de aquí sus datos. */
  facts?: { label: string; value: string }[];
}

/**
 * Carta con efecto holográfico en CSS (implementación propia).
 * Capas: imagen → brillo/foil (según rareza) → reflejo (glare) que sigue al puntero.
 * La inclinación llega del puntero (ratón; y dedo si `touchTilt`) o del giroscopio.
 * Las variables CSS se escriben directamente en el DOM (sin change detection).
 */
/** Diseños de la versión fundida: oro, blanco y negro, cromada o humo. */
/** `[golden]` admite booleano (dorada de 1 estrella) o el nº de estrellas (0-3). */
export function goldenStars(v: unknown): number {
  if (v === true || v === '') return 1;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(3, Math.round(n))) : 0;
}

export type GoldStyle = 'boveda' | 'gold' | 'noir' | 'chrome' | 'smoke';

/** Un solo IntersectionObserver para todas las cartas: marca `is-offscreen` en las que no se ven. */
let sharedObserver: IntersectionObserver | null | undefined;
function offscreenObserver(): IntersectionObserver | null {
  if (sharedObserver !== undefined) return sharedObserver;
  sharedObserver =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(
          (entries) => {
            for (const e of entries) e.target.classList.toggle('is-offscreen', !e.isIntersecting);
          },
          { rootMargin: '200px' },
        )
      : null;
  return sharedObserver;
}

@Component({
  selector: 'app-holo-card',
  imports: [VinylComponent, GameCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './holo-card.component.html',
  styleUrl: './holo-card.component.scss',
  host: {
    '[attr.data-tier]': 'tier()',
    '[attr.data-excl]': "card().exclusive ? '' : null",
    '[class.is-reverse]': 'reverse()',
    '[class.is-golden]': 'golden()',
    '[class.is-missing]': 'missing()',
    '[attr.data-gold]': "golden() ? goldStyle() : null",
    '[attr.data-stars]': 'golden() || null',
    '[class.is-foil]': 'hasFoil()',
    '[class.is-vinyl]': '!!vinylCard()',
    '[class.is-bag]': '!!card().bloques',
    '[class.is-boxed]': '!!card().videogame && highRes()',
    '[class.is-interactive]': 'interactive()',
    '[class.is-landscape]': 'isLandscape()',
    '[class.is-turned]': 'turned()',
    '[class.is-shaped]': "card().fit === 'shape' && !isLandscape() && !turned()",
    '[style.--crop-h]': 'card().crop ? card().crop![3] - card().crop![1] : null',
    '[style.--crop-t]': 'card().crop?.[1] ?? null',
    '[style.--crop-cx]': 'card().crop ? (card().crop![0] + card().crop![2]) / 2 : null',
    '[class.is-photo]': '!!card().photo || !!card().landscape',
    '[class.touch-tilt]': 'touchTilt()',
    '[class.is-calm]': 'calm()',
    '[class.is-driven]': 'driven()',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerleave)': 'onPointerLeave()',
    '(pointercancel)': 'onPointerLeave()',
  },
})
export class HoloCardComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly tiltService = inject(TiltService);

  readonly card = input.required<HoloCardData>();
  readonly tier = input<RarityTier>('common');
  readonly reverse = input(false, { transform: booleanAttribute });
  readonly interactive = input(true, { transform: booleanAttribute });
  /** Permitir inclinar arrastrando el dedo (desactívalo si el padre usa swipe). */
  readonly touchTilt = input(false, { transform: booleanAttribute });
  readonly gyro = input(true, { transform: booleanAttribute });
  readonly highRes = input(false, { transform: booleanAttribute });
  /** Enseña apaisadas las cartas que lo son (`Card.landscape`): solo donde cabe (la ficha). */
  readonly landscape = input(false, { transform: booleanAttribute });
  protected readonly isLandscape = computed(() => this.landscape() && !!this.card().landscape);
  /** Imagen entera sobre su fondo difuminado (no si se enseña apaisada: ya encaja). */
  /** Apaisada donde no se enseña en horizontal (rejillas, resumen): la foto se gira 90° y llena la carta vertical. */
  protected readonly turned = computed(() => !this.landscape() && !!this.card().landscape);
  /** Fondo de color detrás de las imágenes recortadas (`Card.bg`). */
  protected readonly faceBg = computed(() => {
    const bg = this.card().bg;
    return bg ? `radial-gradient(circle at 50% 38%, ${bg[0]}, ${bg[1]})` : null;
  });
  protected readonly contained = computed(() => this.card().fit === 'contain' && !this.isLandscape() && !this.turned());
  /**
   * Versión fundida: nº de estrellas (0 = normal; `true` = 1). Mismo lenguaje que va a más (FundidaCard del rediseño):
   * ★ marco metálico, barrido de luz y emblema con la gema de la rareza; ★★ además esquinas, ilustración teñida y más
   * halo; ★★★ además toda la carta teñida, cresta con estrella arriba y chispas que suben.
   */
  readonly golden = input(0, { transform: goldenStars });
  /** Diseño de la versión fundida: `boveda` (rediseño fase 12, el de siempre); el resto se comparan en /doradas. */
  readonly goldStyle = input<GoldStyle>('boveda');
  /**
   * Rejillas largas (inventario, buscador): efectos quietos y sin capa 3D propia; solo se animan al pasar el ratón.
   * Con 60 doradas animadas a la vez el móvil iba a 12 fps al hacer scroll (05-12-2026).
   */
  readonly calm = input(false, { transform: booleanAttribute });
  /** Te falta: gris y apagada (el texto «Te falta» lo pone quien la usa). */
  readonly missing = input(false, { transform: booleanAttribute });
  /** Cara de atrás de la ficha: la caja del videojuego por detrás o la contraportada del vinilo. */
  readonly backSide = input(false, { transform: booleanAttribute });
  /**
   * El brillo lo mueve quien la contiene (la funda tasada escribe --px/--py/--bgx/--bgy/--strength en este elemento):
   * sin inclinación propia, sin puntero ni giroscopio.
   */
  readonly driven = input(false, { transform: booleanAttribute });

  /** Estrellas del emblema y chispas de ★★★ (fijas). */
  protected readonly starList = computed(() => Array.from({ length: this.golden() }, (_, i) => i));
  protected readonly goldParts = Array.from({ length: 7 }, (_, i) => ({
    i,
    x: 10 + ((i * 83) % 80),
    y: (i * 37) % 30,
    d: 3.2 + (i % 4) * 0.6,
    delay: i * 0.55,
  }));
  protected readonly loaded = signal(false);
  protected readonly failed = signal(false);
  /** Datos para `<app-vinyl>` (la imagen grande solo en la ficha). */
  protected readonly vinylCard = computed(() => {
    const c = this.card() as HoloCardData & { rarity?: string; id?: string | number; cardId?: string };
    // También las cartas ligeras (mercadillo, feed), que solo traen la rareza: de ella sale el acabado.
    const vinyl = vinylOf(c);
    return vinyl ? { ...c, vinyl, imageLarge: c.imageLarge ?? c.imageSmall } : null;
  });
  /** Carta de reserva si la imagen no existe. */
  protected readonly placeholder = computed(() => cardPlaceholder(this.card().name, (this.card() as { rarity?: string }).rarity ?? ''));
  protected readonly src = computed(() =>
    this.highRes() ? (this.card().imageLarge ?? this.card().imageSmall) : this.card().imageSmall,
  );
  /** Marco animado: ultra, ilustración, especial e hiper. */
  protected readonly hasFrame = computed(() => !this.golden() && !this.missing() && ['ultra', 'illustration', 'special', 'hyper'].includes(this.tier()));
  protected readonly hasFoil = computed(
    () => this.reverse() || !['common', 'uncommon', 'rare'].includes(this.tier()),
  );

  private pointerActive = false;
  private frame = 0;
  private pending: { x: number; y: number; strength: number } | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Rendimiento: el foil y los marcos animados se pausan fuera de la pantalla (rejillas largas en el móvil).
    afterNextRender(() => {
      const el = this.host.nativeElement;
      const io = offscreenObserver();
      if (!io) return;
      io.observe(el);
      destroyRef.onDestroy(() => io.unobserve(el));
    });
    afterNextRender(() => {
      // Con `driven`, el brillo siempre encendido: lo coloca la funda (sin tocar las clases que pone `apply`).
      if (this.driven()) return void this.host.nativeElement.classList.add('is-active');
      this.apply(0.5, 0.5, 0);
      const unsubscribe = this.tiltService.subscribe((t) => {
        if (!this.pointerActive && this.interactive() && this.gyro()) {
          this.schedule(0.5 + t.x / 2, 0.5 + t.y / 2, Math.min(1, Math.hypot(t.x, t.y) + 0.35));
        }
      });
      destroyRef.onDestroy(() => {
        unsubscribe();
        cancelAnimationFrame(this.frame);
      });
    });
  }

  protected onPointerMove(e: PointerEvent): void {
    if (!this.interactive() || this.driven()) return;
    if (e.pointerType === 'touch' && !this.touchTilt()) return;
    const rect = this.host.nativeElement.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    this.pointerActive = true;
    this.schedule(x, y, 1);
  }

  protected onPointerLeave(): void {
    if (!this.pointerActive) return;
    this.pointerActive = false;
    this.schedule(0.5, 0.5, 0);
  }

  /** Agrupa actualizaciones en un requestAnimationFrame, fuera de Angular. */
  private schedule(x: number, y: number, strength: number): void {
    this.pending = { x, y, strength };
    if (this.frame) return;
    this.zone.runOutsideAngular(() => {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        if (this.pending) this.apply(this.pending.x, this.pending.y, this.pending.strength);
        this.pending = null;
      });
    });
  }

  private apply(x: number, y: number, strength: number): void {
    const cx = Math.max(0, Math.min(1, x));
    const cy = Math.max(0, Math.min(1, y));
    const style = this.host.nativeElement.style;
    const fromCenter = Math.min(1, Math.hypot(cx - 0.5, cy - 0.5) * 2);
    style.setProperty('--px', `${(cx * 100).toFixed(2)}%`);
    style.setProperty('--py', `${(cy * 100).toFixed(2)}%`);
    style.setProperty('--rx', `${((0.5 - cy) * 26).toFixed(2)}deg`);
    style.setProperty('--ry', `${((cx - 0.5) * 30).toFixed(2)}deg`);
    // Posición del fondo del foil: se mueve menos que el puntero (efecto paralaje).
    style.setProperty('--bgx', `${(37 + cx * 26).toFixed(2)}%`);
    style.setProperty('--bgy', `${(33 + cy * 34).toFixed(2)}%`);
    style.setProperty('--from-center', fromCenter.toFixed(3));
    style.setProperty('--strength', strength.toFixed(3));
    this.host.nativeElement.classList.toggle('is-active', strength > 0);
  }
}
