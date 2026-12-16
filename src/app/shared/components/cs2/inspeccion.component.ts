import { isTopCaseRarity } from '../../../core/data/adapters/cs2/cs2-rarities';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { cs2RarityKey, cs2RarityLabel } from '../../../core/data/adapters/cs2/cs2-rarities';
import { Card } from '../../../core/models';
import { floatText, wearOf } from '../../../core/pack/cs2-wear';
import { cs2Img } from './cs2-img';
import { VinylComponent } from '../vinyl/vinyl.component';
import { MusicLinksComponent } from '../music-links/music-links.component';
import { GameCardComponent } from '../game-card/game-card.component';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Inspección 2.5D de un arma (diseño `docs/diseno-cajas/project/Inspeccion*`): solo hay imágenes 2D, así que el arma
 * se gira en un pivote por detrás de ella (`translateZ(-R) rotate… translateZ(R)`), con grosor (3 copias oscuras
 * detrás), reflejo que se mueve con el giro y un brillo que barre (máscaras con la misma imagen, por eso va por el
 * proxy `/cs2-img/`). Un dedo/ratón gira, dos dedos o la rueda hacen zoom y, con zoom, arrastrar mueve la imagen.
 * Teclado: flechas giran, + y − zoom, 0 centra; Esc cierra. Los cuchillos y guantes ★ entran girando.
 */
@Component({
  selector: 'app-inspeccion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VinylComponent, GameCardComponent, MusicLinksComponent],
  host: {
    '[attr.data-cs]': 'carta() ? null : key()',
    '[attr.data-tier]': 'carta() ? tier() : null',
    '[class.is-carta]': 'carta()',
    '[class.is-desk]': 'desk',
    '(document:keydown)': 'onDocKey($event)',
    '(window:resize)': 'fit()',
  },
  template: `
    <div class="ins" role="dialog" aria-modal="true" [attr.aria-label]="'Inspeccionar ' + card().name">

      <div
        class="stage"
        tabindex="0"
        [style.height.px]="stageH()"
        role="img"
        aria-roledescription="visor de inspección"
        [attr.aria-label]="card().name + '. Arrastra o usa las flechas para girarla, más y menos para el zoom, 0 para centrarla.'"
        [class.is-drag]="drag()"
        (pointerdown)="pd($event)"
        (pointermove)="pm($event)"
        (pointerup)="pu($event)"
        (pointercancel)="pu($event)"
        (wheel)="wheel($event)"
        (dblclick)="reset()"
        (keydown)="onKey($event)"
      >
        <span class="floor" aria-hidden="true" [style.top.px]="floorTop()"></span>
        <span class="spot" aria-hidden="true" [style.top.px]="floorTop() - 40" [style.width.px]="objW() * 1.2" [style.margin-left.px]="-objW() * 0.6"></span>
        <span
          class="shadow"
          aria-hidden="true"
          [style.top.px]="shTop()"
          [style.width.px]="shW()"
          [style.margin-left.px]="-shW() / 2"
          [style.height.px]="shH()"
          [style.opacity]="shOp()"
          [style.transform]="'translateX(' + shX() + 'px)'"
          [style.transition]="trans()"
        ></span>
        <div class="scene" [class.is-missing]="count() <= 0" [style.top.px]="sceneTop()" [style.width.px]="objW()" [style.height.px]="objH()" [style.margin-left.px]="-objW() / 2">
          <div class="pivot" [style.transform]="transform()" [style.transition]="trans()">
            <div class="sway" [class.on]="!touched()">
              <div class="entry" [class.kd-a]="entry() > 0 && entry() % 2 === 1" [class.kd-b]="entry() > 0 && entry() % 2 === 0">
                @if (card().vinyl) {
                  <!-- Vinilos: la funda con el disco girando, no una carta. -->
                  <app-vinyl [card]="card()" [large]="true" [spin]="true" />
                } @else if (card().videogame) {
                  <app-game-card class="gc" [card]="card()" [large]="true" [boxed]="true" [still]="true" />
                } @else {
                  <img class="mirror" [src]="src()" alt="" draggable="false" [style.transform]="'translateY(' + objH() * (carta() ? 1.03 : 0.62) + 'px) scaleY(-1)'" />
                  <img class="depth d3" [src]="src()" alt="" draggable="false" />
                  <img class="depth d2" [src]="src()" alt="" draggable="false" />
                  <img class="depth d1" [src]="src()" alt="" draggable="false" />
                  <img class="main" [src]="src()" [alt]="card().name" draggable="false" />
                  <div class="shine" aria-hidden="true" [style.mask-image]="mask()" [style.-webkit-mask-image]="mask()" [style.background-position]="refl() + '% 0'" [style.transition]="trans()"></div>
                  <div class="sweep" aria-hidden="true" [style.mask-image]="mask()" [style.-webkit-mask-image]="mask()"></div>
                }
              </div>
            </div>
          </div>
          @if (special()) {
            <span class="ring" aria-hidden="true" [class.kr-a]="entry() > 0 && entry() % 2 === 1" [class.kr-b]="entry() > 0 && entry() % 2 === 0"></span>
          }
        </div>
        @if (!touched()) {
          <span class="hint" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-2a1.5 1.5 0 0 1 3 0V12M14 10.5a1.5 1.5 0 0 1 3 0V12M17 11.5a1.5 1.5 0 0 1 3 0V16a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L4.5 15a1.5 1.5 0 0 1 2.4-1.8L8 14.5" /></svg>
            {{ desk ? 'Arrastra para girar · rueda para zoom' : 'Arrastra para girar · pellizca para zoom' }}
          </span>
        }
      </div>

      <header class="head">
        <button type="button" class="close" aria-label="Cerrar la inspección" (click)="closed.emit()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div class="head__t">
          <span class="eyebrow-s">Inspeccionar</span>
          <span class="head__name">{{ card().name }}</span>
        </div>
        @if (special()) {
          <button type="button" class="replay" (click)="replay()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" /></svg>
            Repetir entrada
          </button>
        }
      </header>

      <div class="zoombar" role="toolbar" aria-label="Zoom">
        <button type="button" aria-label="Alejar" (click)="zoomTo(zoom() / 1.25)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <span class="mono" aria-live="polite">×{{ zoomLabel() }}</span>
        <button type="button" aria-label="Acercar" (click)="zoomTo(zoom() * 1.25)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg>
        </button>
        <button type="button" aria-label="Centrar la vista" (click)="reset()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" /></svg>
        </button>
      </div>

      <section class="panel" aria-label="Datos del objeto">
        <div class="p-title">
          <span class="tier">{{ carta() ? rarityText() : tierLabel() }}</span>
          @if (carta()) {
            <h2>{{ card().name }}</h2>
          } @else {
            <h2><span class="dim">{{ weapon() }} |</span> {{ skin() }}</h2>
          }
          <span class="dim sub">{{ expansionName() }} · tienes <span class="mono strong">{{ count() }}</span></span>
        </div>
        @if (!carta() && wear(); as w) {
          <div class="wear">
            <div class="wear__top">
              <span>{{ w.label }} <span class="mono dim">· {{ w.code }}</span></span>
              <span class="mono">{{ floatStr() }}</span>
            </div>
            <div class="wear__bar" role="img" [attr.aria-label]="'Float ' + floatStr() + ': ' + w.label + ', en la escala de 0 a 1'">
              <span [style.left.%]="floatPct()"></span>
            </div>
            <div class="wear__legend mono" aria-hidden="true"><span>RF</span><span>CN</span><span>AD</span><span>BD</span><span>DP</span><span>1,00</span></div>
          </div>
        }
        @if (carta()) {
          @if (facts().length) {
            <dl class="facts">
              @for (f of facts(); track f.label) {
                <div>
                  <dt>{{ f.label }}</dt>
                  <dd class="mono" [class.gold]="f.gold">{{ f.value }}</dd>
                </div>
              }
            </dl>
          }
          @if (card().vinyl) {
            <app-music-links class="music" [card]="card()" />
          }
        } @else {
        <dl class="facts">
          <div>
            <dt>StatTrak™</dt>
            <dd class="mono" [class.st]="stattrak()">{{ stattrak() ? 'Sí' : 'No' }}</dd>
          </div>
          <div>
            <dt>Copias</dt>
            <dd class="mono">{{ count() }}</dd>
          </div>
          <div>
            <dt>{{ sellGain() !== null ? 'Al venderla' : 'Al convertirla' }}</dt>
            <dd class="mono gold">✦ {{ dust().toLocaleString('es-ES') }}</dd>
          </div>
          @if (buyCost(); as c) {
            <div>
              <dt>Comprarla</dt>
              <dd class="mono gold">✦ {{ c.toLocaleString('es-ES') }}</dd>
            </div>
          }
        </dl>
        }
        @if (buyCost() !== null || canOffer() || canConvert()) {
          <div class="actions">
            @if (buyCost(); as c) {
              <button type="button" class="btn btn--primary" [disabled]="!canBuy() || busy()" (click)="buy.emit()">
                {{ canBuy() ? 'Comprar por ✦ ' + c.toLocaleString('es-ES') : 'Te falta polvo (tienes ✦ ' + wallet().toLocaleString('es-ES') + ')' }}
              </button>
            }
            @if (canOffer()) {
              <button type="button" class="btn btn--ghost" (click)="offer.emit()">Ofrecer en un cambio</button>
            }
            @if (canConvert()) {
              <button type="button" class="btn btn--ghost" [disabled]="busy()" (click)="convert.emit()">
                {{ sellGain() !== null ? 'Vender repetidas · ✦ ' + sellGain()!.toLocaleString('es-ES') : 'Convertir repetidas en polvo' }}
              </button>
            }
          </div>
        }
        @if (desk) {
          <p class="help">Arrastra para girarla, usa la rueda para acercarte y, con zoom, arrastra para moverte por la imagen. Doble clic o la tecla 0 la centran.</p>
        }
      </section>
    </div>
  `,
  styleUrl: './inspeccion.component.scss',
})
export class InspeccionComponent {
  readonly card = input.required<Card>();
  readonly float = input<number | null | undefined>(null);
  readonly stattrak = input(false);
  readonly count = input(1);
  readonly expansionName = input('');
  /** Polvo que vale una copia. */
  readonly dust = input(0);
  readonly canOffer = input(false);
  readonly canConvert = input(false);
  /** Precio en polvo para comprarla (null = no se ofrece). */
  readonly buyCost = input<number | null>(null);
  readonly canBuy = input(false);
  /** Polvo que tienes (para el "te falta"). */
  readonly wallet = input(0);
  /** Comprando o vendiendo: botones desactivados. */
  readonly busy = input(false);
  readonly buy = output<void>();
  /** Polvo por vender las repetidas (cambia el texto del botón de convertir). */
  readonly sellGain = input<number | null>(null);
  /** «carta»: la misma inspección para cartas (imagen vertical, sin desgaste ni StatTrak™). */
  readonly kind = input<'arma' | 'carta'>('arma');
  /** Cartas: nivel de rareza (color, `data-tier`) y rareza en texto. */
  readonly tier = input<string | null>(null);
  readonly rarityText = input('');
  /** Cartas: datos de la hoja (copias, holo inverso, polvo…). */
  readonly facts = input<readonly { label: string; value: string; gold?: boolean }[]>([]);
  readonly closed = output<void>();
  readonly offer = output<void>();
  readonly convert = output<void>();

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  protected readonly desk = typeof window !== 'undefined' && window.matchMedia('(min-width: 960px)').matches;
  private readonly reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly carta = computed(() => this.kind() === 'carta');
  protected readonly key = computed(() => cs2RarityKey(this.card().rarity));
  protected readonly special = computed(() => !this.carta() && isTopCaseRarity(this.card().rarity));
  protected readonly tierLabel = computed(() => cs2RarityLabel(this.card().rarity));
  protected readonly weapon = computed(() => this.card().cs2?.weapon ?? this.card().name.split(' | ')[0]);
  protected readonly skin = computed(() => this.card().cs2?.skin ?? this.card().name.split(' | ')[1] ?? '');
  protected readonly src = computed(() =>
    this.carta() ? this.card().imageLarge || this.card().imageSmall : cs2Img(this.card().imageSmall, 512),
  );
  /** Las cartas son rectángulos: el brillo va recortado con bordes redondos, sin máscara (y sin pedir CORS). */
  protected readonly mask = computed(() => (this.carta() ? 'none' : `url("${this.src()}")`));
  protected readonly wear = computed(() => {
    const f = this.float();
    return f === null || f === undefined ? null : wearOf(f);
  });
  protected readonly floatStr = computed(() => floatText(this.float() ?? 0, 4));
  protected readonly floatPct = computed(() => Math.round((this.float() ?? 0) * 1000) / 10);

  // ── Estado del visor ──
  protected readonly ry = signal(0);
  /** Giro máximo a los lados: las cajas de videojuego son un objeto 3D de verdad y se giran entera (lomo, trasera…). */
  private readonly ryMax = computed(() => (this.card().videogame ? Infinity : 70));
  protected readonly rx = signal(0);
  protected readonly zoom = signal(1);
  protected readonly px = signal(0);
  protected readonly py = signal(0);
  protected readonly drag = signal(false);
  protected readonly touched = signal(this.reduced);
  protected readonly entry = signal(0);
  private readonly vw = signal(typeof window !== 'undefined' ? window.innerWidth : 390);
  private readonly vh = signal(typeof window !== 'undefined' ? window.innerHeight : 844);

  /** Tamaño del arma: las imágenes de Steam son 4:3 (el arma ocupa casi todo el ancho). */
  protected readonly objW = computed(() => {
    if (this.carta()) {
      // Carta 63:88, que quepa de alto.
      const h = this.desk ? this.vh() * 0.68 : this.stageH() * 0.78;
      return Math.round(Math.min((h * 63) / 88, this.desk ? 440 : this.vw() - 80));
    }
    return this.desk
      ? Math.round(Math.min(clamp((this.vw() - 460) * 0.78, 420, 760), this.vh() * 0.85))
      : Math.round(clamp(this.vw() - 16, 240, 440));
  });
  protected readonly objH = computed(() => Math.round(this.objW() * (this.carta() ? 88 / 63 : 0.75)));
  /** Qué parte de la caja ocupa la imagen hacia abajo (las armas tienen aire arriba y abajo). */
  private readonly fill = computed(() => (this.carta() ? 1 : 0.72));
  /** Alto del escenario: en el móvil va de la cabecera a la hoja de datos (el CSS usa el mismo alto). */
  protected readonly stageH = computed(() => (this.desk ? this.vh() : Math.max(260, Math.min(560, this.vh() - 74 - this.panelH()))));
  /** Alto de la hoja de datos en el móvil (se mide). */
  private readonly panelH = signal(330);
  protected readonly sceneTop = computed(() => Math.round(this.stageH() * (this.desk ? 0.42 : 0.46) - this.objH() / 2));
  protected readonly floorTop = computed(() => this.sceneTop() + Math.round(this.objH() * (0.5 + this.fill() / 2) + (this.carta() ? 22 : 0)));
  // Pivote detrás del objeto (armas y cartas); la caja de videojuego gira sobre sí misma (da la vuelta entera).
  private readonly R = computed(() => Math.round(this.objW() * (this.card().videogame ? 0 : 0.35)));
  protected readonly transform = computed(
    () =>
      `translate(${Math.round(this.px())}px, ${Math.round(this.py())}px) scale(${this.zoom().toFixed(3)}) ` +
      `translateZ(${-this.R()}px) rotateY(${this.ry().toFixed(2)}deg) rotateX(${this.rx().toFixed(2)}deg) translateZ(${this.R()}px)`,
  );
  protected readonly trans = computed(() =>
    this.drag() ? 'none' : 'transform .5s cubic-bezier(.2,.8,.2,1), background-position .5s, width .5s',
  );
  protected readonly refl = computed(() => Math.round(50 - this.ry() * 1.1 + this.rx() * 0.7));
  protected readonly shTop = computed(() => this.sceneTop() + Math.round(this.objH() / 2 + this.objH() * (this.fill() / 2 - 0.06) * this.zoom()) + (this.carta() ? 16 : 0));
  protected readonly shW = computed(() => {
    const cosY = Math.cos((this.ry() * Math.PI) / 180);
    return Math.round((this.objW() * 0.78 * Math.abs(cosY) + this.objW() * 0.18) * this.zoom());
  });
  protected readonly shH = computed(() => Math.round((this.desk ? 34 : 22) * (1 + Math.abs(this.rx()) / 40)));
  protected readonly shX = computed(() => Math.round((this.card().videogame ? 0 : this.ry() * 1.3) + this.px() * 0.6));
  protected readonly shOp = computed(() => (0.75 - Math.abs(this.rx()) / 120).toFixed(2));
  protected readonly zoomLabel = computed(() => this.zoom().toFixed(1).replace('.', ','));

  private readonly ptrs = new Map<number, { x: number; y: number }>();
  private g:
    | { mode: 'pan' | 'rot'; x0: number; y0: number; ry0: number; rx0: number; px0: number; py0: number }
    | { mode: 'pinch'; d0: number; z0: number }
    | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    destroyRef.onDestroy(() => (document.body.style.overflow = overflow));
    afterNextRender(() => {
      // Los ★ entran girando (las entradas aún no existen en el constructor).
      if (this.special() && !this.reduced) this.entry.set(1);
      const previous = document.activeElement as HTMLElement | null;
      // Foco en «Cerrar» (en el escenario se veía el anillo de foco nada más abrir); el escenario va después con Tab.
      this.host.querySelector<HTMLElement>('.close')?.focus({ preventScroll: true });
      const panel = this.host.querySelector<HTMLElement>('.panel');
      if (panel && typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => this.panelH.set(panel.offsetHeight));
        ro.observe(panel);
        destroyRef.onDestroy(() => ro.disconnect());
      }
      destroyRef.onDestroy(() => previous?.focus?.({ preventScroll: true }));
    });
  }

  protected fit(): void {
    this.vw.set(window.innerWidth);
    this.vh.set(window.innerHeight);
  }

  private limits(z: number): { mx: number; my: number } {
    return { mx: ((z - 1) * this.objW()) / 2, my: ((z - 1) * this.objH()) / 2 + 40 * (z - 1) };
  }
  protected zoomTo(z: number): void {
    z = clamp(z, 1, 3.5);
    const { mx, my } = this.limits(z);
    this.zoom.set(z);
    this.touched.set(true);
    this.px.set(z <= 1.01 ? 0 : clamp(this.px(), -mx, mx));
    this.py.set(z <= 1.01 ? 0 : clamp(this.py(), -my, my));
  }
  private panTo(x: number, y: number): void {
    const { mx, my } = this.limits(this.zoom());
    this.px.set(clamp(x, -mx, mx));
    this.py.set(clamp(y, -my, my));
  }
  protected reset(): void {
    this.ry.set(0);
    this.rx.set(0);
    this.zoom.set(1);
    this.px.set(0);
    this.py.set(0);
  }
  protected replay(): void {
    this.reset();
    this.entry.update((n) => n + 1);
  }

  private startG(x: number, y: number): void {
    this.g = { mode: this.zoom() > 1.05 ? 'pan' : 'rot', x0: x, y0: y, ry0: this.ry(), rx0: this.rx(), px0: this.px(), py0: this.py() };
  }
  protected pd(e: PointerEvent): void {
    if (e.button > 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptrs.size >= 2) {
      const [a, b] = [...this.ptrs.values()];
      this.g = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: this.zoom() };
    } else this.startG(e.clientX, e.clientY);
    this.drag.set(true);
    this.touched.set(true);
  }
  protected pm(e: PointerEvent): void {
    if (!this.ptrs.has(e.pointerId) || !this.g) return;
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = this.g;
    if (g.mode === 'pinch') {
      if (this.ptrs.size < 2) return;
      const [a, b] = [...this.ptrs.values()];
      this.zoomTo((g.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0);
      return;
    }
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (g.mode === 'pan') this.panTo(g.px0 + dx, g.py0 + dy);
    else {
      this.ry.set(clamp(g.ry0 + dx * 0.4, -this.ryMax(), this.ryMax()));
      this.rx.set(clamp(g.rx0 - dy * 0.3, -28, 28));
    }
  }
  protected pu(e: PointerEvent): void {
    this.ptrs.delete(e.pointerId);
    if (!this.ptrs.size) {
      this.g = null;
      this.drag.set(false);
    } else {
      const p = [...this.ptrs.values()][0];
      this.startG(p.x, p.y);
    }
  }
  protected wheel(e: WheelEvent): void {
    e.preventDefault();
    this.zoomTo(this.zoom() * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
  }
  protected onKey(e: KeyboardEvent): void {
    let used = true;
    switch (e.key) {
      case 'ArrowLeft':
        this.ry.set(clamp(this.ry() - 8, -this.ryMax(), this.ryMax()));
        break;
      case 'ArrowRight':
        this.ry.set(clamp(this.ry() + 8, -this.ryMax(), this.ryMax()));
        break;
      case 'ArrowUp':
        this.rx.set(clamp(this.rx() + 5, -28, 28));
        break;
      case 'ArrowDown':
        this.rx.set(clamp(this.rx() - 5, -28, 28));
        break;
      case '+':
      case '=':
        this.zoomTo(this.zoom() * 1.25);
        break;
      case '-':
        this.zoomTo(this.zoom() / 1.25);
        break;
      case '0':
        this.reset();
        break;
      default:
        used = false;
    }
    if (used) {
      this.touched.set(true);
      e.preventDefault();
    }
  }

  protected onDocKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.closed.emit();
      return;
    }
    if (e.key !== 'Tab') return;
    // Foco atrapado dentro del visor.
    const items = Array.from(this.host.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')).filter(
      (el) => el.offsetParent !== null,
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !this.host.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !this.host.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }
}
