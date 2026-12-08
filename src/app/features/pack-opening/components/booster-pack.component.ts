import {
  computed,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { PackHint } from '../../../core/pack/pack-art';
import { RarityTier } from '../../../core/models';
import { RarityFxComponent } from './rarity-fx.component';
import { PackSealComponent } from './pack-seal.component';
import { CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { FeedbackService } from '../../../shared/services/feedback.service';

/**
 * Sobre cerrado, al estilo de un envoltorio real: foil metalizado del color de la
 * expansión, ilustración de una carta destacada, logo y bordes dentados.
 * - Deslizar por la tira superior lo rasga: la tira se levanta y una chispa sigue al dedo,
 *   con crujido de envoltorio; al terminar, la tira sale volando y asoman las cartas.
 * - Un toque le da la vuelta para ver el dorso; otro toque lo devuelve.
 * - Con teclado: Enter/Espacio lo rasga, "Dar la vuelta" lo gira.
 * - `hint`: aura (y temblor si es muy buena) cuando dentro hay algo bueno, sin decir qué.
 */
@Component({
  selector: 'app-booster-pack',
  imports: [CardBackComponent, RarityFxComponent, PackSealComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './booster-pack.component.html',
  styleUrl: './booster-pack.component.scss',
  host: {
    '[class.is-torn]': 'torn()',
    '[class.is-flipped]': 'flipped()',
    '[class.is-tearing]': 'progress() > 0 && !torn()',
    '[class.from-right]': "direction() === 'left'",
    '[attr.data-hint]': 'hint()',
    '[style.--hint-c]': "fxTier() && torn() ? 'var(--tier-' + fxTier() + ')' : null",
    '[class.is-fx]': 'showFx()',
    '[class.is-sealed]': 'sealed()',
    '[class.is-split]': 'split()',
    '[attr.data-game]': 'gameId() || null',
    '[style.--tear]': 'progress()',
    '[style.--pack-color]': 'color()',
    '(document:keydown)': 'onDocKey($event)',
  },
})
export class BoosterPackComponent {
  private readonly feedback = inject(FeedbackService);

  readonly logoUrl = input<string>('');
  readonly name = input.required<string>();
  /** Juego (para la parte de abajo del sobre). */
  readonly gameName = input<string>('');
  /** Juego: ajusta el encuadre de la ilustración (cada juego la tiene a una altura distinta de la carta). */
  readonly gameId = input<string>('');
  readonly series = input<string>('');
  readonly cardCount = input<number>(10);
  /** Color del envoltorio (sale de la ilustración de la portada; si no, el del juego). */
  readonly color = input('#ff8a5b');
  /** Imagen de la carta de portada (se recorta su ventana de ilustración). */
  readonly artUrl = input<string | null>(null);
  /** Imagen que asoma al rasgar en vez del dorso de carta (LEGO: una bolsa cerrada sin número). */
  readonly peekImage = input<string | null>(null);
  readonly hint = input<PackHint>('none');
  /** Sobre premium (fase 8): sello de lacre que se mantiene pulsado; no se rasga. */
  readonly sealed = input(false);
  /** El sello se ha roto: el sobre (partido en dos) desaparece. */
  protected readonly split = signal(false);

  protected onSealStarted(): void {
    this.notify();
  }
  protected onSealOpened(): void {
    this.split.set(true);
    this.opened.emit();
  }

  /** Rarezas de las cartas en el orden en que se revelan: el abanico al abrir (las buenas llevan su color). */
  readonly fanTiers = input<readonly RarityTier[]>([]);
  /** Abanico de salida (arco de ~9° entre cartas) y vuelta a la pila; las de ultra o mejor con su borde. */
  protected readonly fan = computed(() => {
    const tiers = this.fanTiers();
    const n = tiers.length;
    return tiers.map((tier, i) => {
      const a = (i - (n - 1) / 2) * 9;
      const rad = (a * Math.PI) / 180;
      return {
        i,
        tier,
        hit: tier === 'ultra' || tier === 'illustration' || tier === 'special' || tier === 'hyper',
        // En % del ancho del sobre (el abanico gira alrededor de un punto bajo el sobre).
        x: Math.round(Math.sin(rad) * 95),
        y: Math.round(-Math.cos(rad) * 60 + 30),
        r: a,
        r2: ((i % 3) - 1) * 2,
      };
    });
  });
  /** Chispas en la punta del corte (fijas, deterministas). */
  protected readonly tipSparks = Array.from({ length: 6 }, (_, i) => ({
    i,
    dx: Math.round(Math.cos(i * 1.1) * 30 - 10),
    dy: Math.round(-Math.abs(Math.sin(i * 1.7)) * 34),
    d: i * 80,
  }));
  /** La mejor rareza del sobre: decide la firma al rasgar (numerada = la de su rareza + sello). */
  readonly hintTier = input<RarityTier | null>(null);

  /** Firma del sobre (fase 7): la rareza que manda el aviso. Sobre dios = hiper amplificada. */
  protected readonly fxTier = computed<RarityTier | null>(() => {
    const hint = this.hint();
    if (hint === 'none') return null;
    if (hint === 'god') return 'hyper';
    if (hint === 'serial') return this.hintTier() ?? 'ultra';
    return hint;
  });
  /**
   * Sin spoiler (usuario, 02-12-2026): mientras se rasga todo es neutro (luz perla); la firma de la rareza (la estela de
   * fondo) sale solo AL ABRIR el sobre y se apaga al poco.
   */
  protected readonly fxDone = signal(false);
  protected readonly showFx = computed(() => !!this.fxTier() && this.torn() && !this.fxDone());

  /** Se emite al empezar a rasgar (gesto del usuario: sirve para pedir permisos). */
  readonly interacted = output<void>();
  /** Se emite cuando termina la animación de apertura. */
  readonly opened = output<void>();

  protected readonly progress = signal(0);
  protected readonly torn = signal(false);
  protected readonly flipped = signal(false);
  protected readonly logoFailed = signal(false);
  /** Sentido del rasgado: hacia la derecha o hacia la izquierda. */
  protected readonly direction = signal<'right' | 'left' | null>(null);
  private readonly packEl = viewChild.required<ElementRef<HTMLElement>>('pack');

  private startX: number | null = null;
  private moved = false;
  private notified = false;

  protected onPointerDown(e: PointerEvent): void {
    if (this.torn() || this.sealed()) return;
    this.startX = e.clientX;
    this.moved = false;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  protected onPointerMove(e: PointerEvent): void {
    if (this.startX === null || this.torn()) return;
    const dx = e.clientX - this.startX;
    if (Math.abs(dx) > 6) this.moved = true;
    // Con el sobre girado no se rasga: el gesto solo sirve para darle la vuelta.
    if (this.flipped() || !this.moved) return;
    if (!this.direction()) this.direction.set(dx > 0 ? 'right' : 'left');
    const sign = this.direction() === 'right' ? 1 : -1;
    const width = this.packEl().nativeElement.getBoundingClientRect().width;
    const p = Math.max(0, Math.min(1, (dx * sign) / (width * 0.8)));
    if (p > 0) this.notify();
    const before = this.progress();
    if (p > before) {
      this.progress.set(p);
      // Crujido proporcional a lo que avanza el corte.
      this.feedback.tearStep(p - before);
    }
    if (p >= 1) this.complete();
  }

  protected onPointerUp(): void {
    if (this.startX === null || this.torn()) return;
    this.startX = null;
    if (!this.moved || this.flipped()) {
      this.toggleFlip();
      return;
    }
    if (this.progress() > 0.55) this.autoTear();
  }

  protected toggleFlip(): void {
    if (this.torn() || this.progress() > 0) return;
    this.flipped.update((f) => !f);
  }

  /** Para teclado / lectores de pantalla. */
  protected onActivate(): void {
    if (this.torn() || this.sealed()) return;
    this.flipped.set(false);
    this.direction.set('right');
    this.notify();
    this.autoTear();
  }

  /**
   * Ordenador: Espacio o Intro rasgan el sobre aunque no tenga el foco. No con la tecla mantenida (venía de pasar
   * cartas y abriría el siguiente sin querer) ni escribiendo o pulsando un botón. Espacio nunca desplaza la pantalla
   * mientras está el sobre (mantenerlo hacía scroll con cada repetición).
   */
  protected onDocKey(e: KeyboardEvent): void {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    const target = e.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName)) return;
    const handled = e.defaultPrevented;
    if (e.key === ' ') e.preventDefault();
    if (e.repeat || handled || this.torn() || this.sealed() || target === this.packEl().nativeElement) return;
    e.preventDefault();
    this.onActivate();
  }

  private notify(): void {
    if (this.notified) return;
    this.notified = true;
    this.interacted.emit();
  }

  private autoTear(): void {
    const from = this.progress();
    const start = performance.now();
    const duration = 380 * (1 - from) + 60;
    let last = from;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const p = from + (1 - from) * t;
      this.feedback.tearStep(p - last);
      last = p;
      this.progress.set(p);
      if (t < 1) requestAnimationFrame(step);
      else this.complete();
    };
    requestAnimationFrame(step);
  }

  private complete(): void {
    if (this.torn()) return;
    this.notify();
    this.torn.set(true);
    this.feedback.tear();
    // La firma no se queda detrás de las cartas: se apaga cuando sale la tira.
    setTimeout(() => this.fxDone.set(true), 900);
    // Tira volando → asoman las cartas por arriba → el sobre cae y empieza el revelado (sin abanico desde el 04-12-2026).
    setTimeout(() => this.opened.emit(), 1050);
  }
}
