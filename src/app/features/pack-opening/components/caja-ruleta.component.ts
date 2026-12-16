import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { CollectionService } from '../../../core/collection/collection.service';
import { InspeccionComponent } from '../../../shared/components/cs2/inspeccion.component';
import { Cs2RarityKey, caseFill, cs2RarityKey, isTopCaseRarity } from '../../../core/data/adapters/cs2/cs2-rarities';
import { CardValuesService } from '../../../core/economy/card-values.service';
import { Card } from '../../../core/models';
import { floatText, wearOf } from '../../../core/pack/cs2-wear';
import { OpenedPack } from '../../../core/pack/pack.service';
import { FeedbackService } from '../../../shared/services/feedback.service';
import { CajaArtComponent } from '../../../shared/components/cs2/caja-art.component';
import { cs2Img } from '../../../shared/components/cs2/cs2-img';

/** Fases de la apertura (diseño `docs/diseno-cajas/project/RuletaMovil`). */
type Phase = 'idle' | 'opening' | 'spin' | 'land' | 'pause' | 'reveal';

interface Tile {
  /** null = ★ objeto excepcional (no se enseña cuál). */
  card: Card | null;
  key: Cs2RarityKey;
  src: string;
  alt: string;
}

/** Objetos en la tira y posición del ganador. */
const COUNT = 60;
const WIN = 52;
/** Duraciones (ms): abrir la caja, giro, empujón final, aterrizaje y pausa del ★. */
const T_OPEN = 850;
const T_SPIN = 3600;
const T_NUDGE = 450;
const T_LAND = 600;
const T_PAUSE = 1200;
const SPIN_EASE = 'cubic-bezier(.05,.75,.12,1)';

/** Curva bezier invertida: progreso de la posición → progreso del tiempo (para programar los tics). */
function bezierTimeAt(a: number, b: number, c: number, d: number): (p: number) => number {
  const N = 900;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const m = 1 - s;
    xs.push(3 * m * m * s * a + 3 * m * s * s * c + s * s * s);
    ys.push(3 * m * m * s * b + 3 * m * s * s * d + s * s * s);
  }
  return (p) => {
    for (let i = 0; i <= N; i++) if (ys[i] >= p) return xs[i];
    return 1;
  };
}
const spinTime = bezierTimeAt(0.05, 0.75, 0.12, 1);

/**
 * Apertura de una caja de armas: la caja se abre, la tira de 60 objetos pasa por el marcador (una sola transición CSS;
 * el 45 % de las veces se queda en el borde y avanza un poco más), el ganador se ilumina y sale el revelado según su
 * rareza (destello, onda roja con temblor en Encubierto, rayos y chispas doradas en ★). «Saltar» (o tocar) y
 * «reducir movimiento» van directos al revelado. `started` se emite al empezar: ahí se guarda la caja.
 */
@Component({
  selector: 'app-caja-ruleta',
  imports: [RouterLink, CajaArtComponent, InspeccionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-phase]': 'phase()',
    '[class.is-desk]': 'desk',
  },
  templateUrl: './caja-ruleta.component.html',
  styleUrl: './caja-ruleta.component.scss',
})
export class CajaRuletaComponent implements OnInit {
  private readonly collection = inject(CollectionService);
  private readonly values = inject(CardValuesService);
  private readonly feedback = inject(FeedbackService);

  readonly pack = input.required<OpenedPack>();
  /** Todos los objetos de la caja (para rellenar la tira). */
  readonly cards = input.required<readonly Card[]>();
  /** Empieza sola (2.ª caja y siguientes de una tanda). */
  readonly autoStart = input(false);
  /** Texto del botón para seguir; null = caja suelta («Otra caja»). */
  readonly nextLabel = input<string | null>(null);
  readonly boosted = input(false);
  /** Cajas que quedan en la tanda después de esta (0 = suelta o última). */
  readonly rest = input(0);
  /** Ya guardada (hasta entonces no se puede convertir en polvo). */
  readonly saved = input(false);

  /** Al empezar a abrir (se guarda la caja). */
  readonly started = output<void>();
  /** Otra caja (suelta) o la siguiente de la tanda. */
  readonly done = output<void>();
  /** Abrir de golpe las que quedan de la tanda (sin ruleta) e ir al resumen. */
  readonly skipAll = output<void>();

  protected readonly desk = typeof window !== 'undefined' && window.innerWidth >= 960;
  /** Medidas de cada objeto de la tira. */
  protected readonly W = this.desk ? 172 : 112;
  protected readonly H = this.desk ? 132 : 88;
  protected readonly G = this.desk ? 8 : 6;

  protected readonly phase = signal<Phase>('idle');
  protected readonly tiles = signal<Tile[]>([]);
  protected readonly x = signal(0);
  protected readonly trans = signal('none');
  protected readonly tick = signal(0);
  protected readonly converted = signal<number | null>(null);
  protected readonly converting = signal(false);

  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private timers: ReturnType<typeof setTimeout>[] = [];
  private lastTick = 0;
  /** «¡NUEVO!»: se mira la colección al empezar, antes de guardar. */
  private readonly wasNew = signal(true);

  protected readonly pulled = computed(() => this.pack().cards[0]);
  /** La rareza más baja y la más alta de la caja, para las probabilidades («Grado militar 79,92 % · ★ 0,26 %»). */
  protected readonly isValorant = computed(() => this.pack().expansion.gameId === 'valorant');
  protected readonly lowName = computed(() => (this.isValorant() ? 'Selecta' : 'Grado militar'));
  protected readonly win = computed(() => {
    const p = this.pulled();
    const c = p.card;
    const special = isTopCaseRarity(c.rarity);
    const f = p.float ?? null;
    const wear = f === null ? null : wearOf(f);
    return {
      card: c,
      key: (special ? 'rare-special' : cs2RarityKey(c.rarity)) as Cs2RarityKey,
      special,
      tierLabel: special ? (c.rarity === 'Excepcional' ? '★ Objeto excepcional' : c.rarity) : c.rarity,
      weapon: c.cs2?.weapon ?? c.supertype ?? '',
      skin: c.cs2?.skin ?? c.typeLine ?? '',
      src: cs2Img(c.imageLarge || c.imageSmall, 512),
      st: !!p.reverse,
      float: f,
      floatText: f === null ? '' : floatText(f, 4),
      floatPct: f === null ? 0 : Math.round(f * 1000) / 10,
      wear: wear?.label ?? (special && c.rarity === 'Excepcional' ? 'De serie' : ''),
      fx: special ? 'gold' : ['Encubierto', 'Exclusiva', 'Ultra'].includes(c.rarity) ? 'wave' : ['Clasificado', 'Restringido', 'Prémium', 'De lujo'].includes(c.rarity) ? 'flash' : 'none',
    };
  });
  protected readonly isNew = computed(() => this.wasNew());
  /** Inspección 2.5D del arma que ha salido (tocando la imagen). */
  protected readonly inspecting = signal(false);
  protected readonly ownedCount = computed(() => this.collection.entries().get(this.pulled().card.id)?.count ?? 1);
  protected readonly dustValue = computed(() => {
    const p = this.pulled();
    return this.values.dust({ gameId: this.pack().expansion.gameId, expansionId: p.card.expansionId, rarity: p.card.rarity, tier: p.tier }, !!p.reverse);
  });
  protected readonly running = computed(() => ['opening', 'spin', 'land', 'pause'].includes(this.phase()));
  protected readonly sub = computed(() => {
    switch (this.phase()) {
      case 'idle':
        return 'Caja de armas · gratis';
      case 'opening':
        return 'Abriendo…';
      case 'spin':
        return 'Toca en cualquier sitio para saltar';
      case 'reveal':
        return ''; // La rareza ya sale encima del nombre.
      default:
        return '…';
    }
  });
  /** Chispas doradas del ★ (posiciones fijas). */
  protected readonly parts = Array.from({ length: 30 }, (_, i) => ({
    l: (i * 37) % 100,
    s: 3 + ((i * 7) % 6),
    d: 2.6 + (i % 5) * 0.5,
    dl: ((i * 13) % 30) / 10,
    gold: i % 3 !== 0,
  }));

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clear());
  }

  ngOnInit(): void {
    this.tiles.set(this.buildTiles());
    // La imagen grande del revelado, ya bajada cuando se pare la tira.
    if (typeof Image !== 'undefined') new Image().src = this.win().src;
    if (this.autoStart()) this.start();
  }

  private reduced(): boolean {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  private clear(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }

  private after(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(fn, ms));
  }

  /** La tira: relleno al azar con las probabilidades de la caja, el ganador en el 52 y algún ★ «casi» al lado. */
  private buildTiles(): Tile[] {
    const cards = this.cards();
    const byRarity = new Map<string, Card[]>();
    for (const c of cards) {
      if (isTopCaseRarity(c.rarity)) continue;
      byRarity.set(c.rarity, [...(byRarity.get(c.rarity) ?? []), c]);
    }
    const tile = (c: Card | null): Tile =>
      c
        ? { card: c, key: cs2RarityKey(c.rarity), src: cs2Img(c.imageSmall, 256), alt: `${c.cs2 ? `${c.cs2.weapon} | ${c.cs2.skin}` : c.name}, ${c.rarity}` }
        : { card: null, key: 'rare-special', src: '', alt: 'Objeto excepcional' };
    const fill = caseFill(this.pack().expansion.gameId);
    const low = fill[fill.length - 1][0];
    const top = fill[0][0];
    const pickOf = (rarity: string): Card | null => {
      const list = byRarity.get(rarity) ?? byRarity.get(low) ?? [];
      return list.length ? list[Math.floor(Math.random() * list.length)] : null;
    };
    const roll = (): string => {
      let r = Math.random() * 100;
      for (const [rarity, p] of fill) {
        if ((r -= p) < 0) return rarity;
      }
      return low;
    };
    const win = this.pack().cards[0].card;
    const out: Tile[] = Array.from({ length: COUNT }, (_, i) => {
      if (i === WIN) return isTopCaseRarity(win.rarity) ? { ...tile(null), card: win } : tile(win);
      const r = roll();
      // Sin ★ lejos del ganador (solo de «casi»).
      return r === top ? tile(pickOf(low)) : tile(pickOf(r));
    });
    if (!isTopCaseRarity(win.rarity) && Math.random() < 0.6) out[WIN + (Math.random() < 0.5 ? -1 : 1)] = tile(null);
    if (Math.random() < 0.5) {
      const j = WIN + (Math.random() < 0.5 ? 2 : -2);
      if (out[j].card?.rarity === low) out[j] = tile(pickOf(fill[1][0]));
    }
    return out;
  }

  private width(): number {
    return this.track()?.nativeElement.clientWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 390);
  }

  private xFor(pos: number): number {
    return this.width() / 2 - pos;
  }

  protected start(): void {
    if (this.phase() !== 'idle') return;
    this.wasNew.set(!this.collection.entries().has(this.pulled().card.id));
    this.started.emit();
    this.clear();
    if (this.reduced()) {
      this.reveal();
      return;
    }
    this.phase.set('opening');
    this.after(T_OPEN, () => this.spin());
  }

  private spin(): void {
    const P = this.W + this.G;
    const pos0 = 2 * P + this.W / 2;
    const winLeft = WIN * P;
    const nudge = Math.random() < 0.45;
    const pos1 = nudge ? winLeft - this.G / 2 - 1 - Math.random() * 2 : winLeft + this.W * (0.18 + Math.random() * 0.64);
    const pos2 = winLeft + 7 + Math.random() * this.W * 0.16;
    const T0 = 60;
    this.phase.set('spin');
    this.trans.set('none');
    this.x.set(this.xFor(pos0));
    this.after(T0, () => {
      this.trans.set(`transform ${T_SPIN}ms ${SPIN_EASE}`);
      this.x.set(this.xFor(pos1));
    });
    for (let k = 3; k * P <= pos1; k++) {
      const p = (k * P - pos0) / (pos1 - pos0);
      this.after(T0 + spinTime(p) * T_SPIN, () => this.tickOnce());
    }
    if (nudge) {
      const t1 = T0 + T_SPIN + 260;
      this.after(t1, () => {
        this.trans.set(`transform ${T_NUDGE}ms cubic-bezier(.45,0,.2,1)`);
        this.x.set(this.xFor(pos2));
      });
      this.after(t1 + T_NUDGE * 0.42, () => this.tickOnce());
      this.after(t1 + T_NUDGE + 150, () => this.land());
    } else {
      this.after(T0 + T_SPIN + 220, () => this.land());
    }
  }

  private tickOnce(): void {
    this.tick.update((n) => n + 1);
    const now = performance.now();
    // Al principio pasan muy seguidos: un tic cada 40 ms como mucho.
    if (now - this.lastTick > 40) {
      this.lastTick = now;
      this.feedback.tick();
    }
  }

  private land(): void {
    this.phase.set('land');
    this.after(T_LAND, () => {
      if (this.win().special) {
        this.phase.set('pause');
        this.after(T_PAUSE, () => this.reveal());
      } else this.reveal();
    });
  }

  private reveal(): void {
    this.clear();
    this.trans.set('none');
    this.x.set(this.xFor(WIN * (this.W + this.G) + this.W / 2));
    this.phase.set('reveal');
    this.feedback.reveal(this.pulled().tier);
  }

  protected skip(): void {
    if (this.running()) this.reveal();
  }

  /** Convertir en polvo (solo si es repetida: siempre te queda una). */
  protected async convert(): Promise<void> {
    if (this.converting() || this.converted() !== null || this.isNew() || !this.saved()) return;
    this.converting.set(true);
    try {
      const p = this.pulled();
      const got = await this.collection.dustDuplicates([
        { cardId: p.card.id, qty: 1, tier: p.tier, rarity: p.card.rarity, value: this.dustValue() },
      ]);
      this.converted.set(got);
    } catch (err) {
      console.error(err);
    } finally {
      this.converting.set(false);
    }
  }

  protected next(): void {
    this.done.emit();
  }

  protected fmt(n: number): string {
    return n.toLocaleString('es-ES');
  }
}
