import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { ContractInput } from '../../core/collection/collection.repository';
import { CollectionService } from '../../core/collection/collection.service';
import { cs2RarityKey, cs2RarityLabel } from '../../core/data/adapters/cs2/cs2-rarities';
import { ContractsUnavailableError } from '../../core/collection/collection.repository';
import { CatalogService } from '../../core/data/catalog.service';
import { reverseName } from '../../core/data/reverse-name';
import { CardValuesService } from '../../core/economy/card-values.service';
import { contractFloat, contractFree, contractLadder, ContractRung, meanFloats, pickContractExpansion } from '../../core/economy/contract';
import { Card, GameId, RarityTier } from '../../core/models';
import { slotProbabilities } from '../../core/pack/pack-opener';
import { PackService } from '../../core/pack/pack.service';
import { floatText, wearOf } from '../../core/pack/cs2-wear';
import { ArmaTileComponent } from '../../shared/components/cs2/arma-tile.component';
import { InspeccionComponent } from '../../shared/components/cs2/inspeccion.component';
import { DropdownComponent } from '../../shared/components/dropdown/dropdown.component';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { SelloContratoComponent, SelloVista } from '../../shared/components/contracts/sello-contrato.component';
import { cs2Img } from '../../shared/components/cs2/cs2-img';
import { ContratoFirmaComponent, FirmaDatos } from './components/contrato-firma.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { ToastService } from '../../shared/services/toast.service';

/** Una expansión con repetidas: sus cartas y su escalera de contratos. */
interface ExpData {
  id: string;
  name: string;
  cards: Card[];
  byId: Map<string, Card>;
  ladder: ContractRung[];
  tierOf: (rarity: string) => RarityTier;
}

/** Una repetida que se puede meter. */
interface Candidate {
  card: Card;
  exp: ExpData;
  tier: RarityTier;
  /** Copias libres (del acabado elegido). */
  free: number;
  float: number | null;
}

interface ContractResult {
  card: Card;
  tier: RarityTier;
  expName: string;
  float: number | null;
  st: boolean;
  count: number;
}

const CS2 = 'cs2';

/** Tono de cada caja en el anillo: el color de salida, aclarado (+) u oscurecido (−). */
const CASE_SHADES = [0, 0.34, -0.32, 0.6];
function shade(color: string, a: number): string {
  if (!a) return color;
  return `color-mix(in srgb, ${color}, ${a > 0 ? '#fff' : '#000'} ${Math.round(Math.abs(a) * 100)}%)`;
}

/**
 * Contratos (06-12-2026): repetidas de una rareza → una de la siguiente (`core/economy/contract.ts`). Armas de cajas
 * distintas a la vez; cartas, de una expansión. Con cuenta aún no (falta la función del servidor): solo en local.
 */
@Component({
  selector: 'app-contracts-page',
  imports: [RouterLink, DropdownComponent, ArmaTileComponent, HoloCardComponent, InspeccionComponent, SelloContratoComponent, ContratoFirmaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contracts.page.html',
  styleUrl: './contracts.page.scss',
})
export class ContractsPage {
  private readonly collection = inject(CollectionService);
  private readonly catalog = inject(CatalogService);
  private readonly packs = inject(PackService);
  private readonly values = inject(CardValuesService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** `?juego=cs2&exp=…` (enlaces desde la caja y el inventario). */
  readonly juego = input<string | undefined>();
  readonly exp = input<string | undefined>();

  /** Con cuenta, hasta que el servidor tenga `trade_up` no se puede firmar (se sabe al primer intento). */
  protected readonly available = signal(this.collection.contractsAvailable());
  protected readonly labelPipe = new RarityLabelPipe();

  /** Juegos con repetidas (las del contrato salen de ahí). */
  protected readonly gameOptions = computed(() => {
    const dupes = new Map<string, number>();
    for (const e of this.collection.entries().values()) {
      if (e.count > 1) dupes.set(e.gameId, (dupes.get(e.gameId) ?? 0) + e.count - 1);
    }
    return [...dupes]
      .filter(([id]) => !this.catalog.game(id)?.adminOnly || this.auth.isAdmin() || id === this.juego())
      .sort((a, b) => b[1] - a[1])
      .map(([id, n]) => ({ value: id, label: this.catalog.game(id)?.name ?? id, hint: `${n.toLocaleString('es-ES')} repetidas` }));
  });
  protected readonly gameId = linkedSignal<GameId | null>(() => (this.juego() as GameId) ?? (this.gameOptions()[0]?.value as GameId) ?? null);
  protected readonly isCs2 = computed(() => this.gameId() === CS2);
  protected readonly finishName = computed(() => reverseName(this.gameId() ?? undefined));

  /** Expansiones del juego con repetidas, con sus cartas y escalera (las cajas de CS2 se mezclan). */
  protected readonly data = resource({
    params: () => {
      const gameId = this.gameId();
      if (!gameId) return undefined;
      const ids = new Set<string>();
      for (const e of this.collection.entries().values()) if (e.gameId === gameId && e.count > 1) ids.add(e.expansionId);
      return { gameId, ids: [...ids].sort() };
    },
    loader: async ({ params }) => {
      const adapter = this.catalog.adapter(params.gameId);
      const tierOf = (r: string) => adapter.rarityTier(r);
      const out = new Map<string, ExpData>();
      await Promise.all(
        params.ids.map(async (id) => {
          const expansion = await this.catalog.expansion(params.gameId, id);
          if (!expansion) return;
          const cards = await this.catalog.cards(params.gameId, id);
          const config = this.packs.configFor(params.gameId, expansion);
          const perPack: Record<string, number> = {};
          for (const slot of config.slots) {
            for (const [r, q] of Object.entries(slotProbabilities(slot, cards, tierOf))) perPack[r] = (perPack[r] ?? 0) + q * slot.count;
          }
          const ladder = contractLadder(perPack, tierOf, new Set(config.groupDust ?? []));
          out.set(id, { id, name: expansion.name, cards, byId: new Map(cards.map((c) => [c.id, c])), ladder, tierOf });
        }),
      );
      return out;
    },
  });
  private readonly exps = computed(() => (this.data.hasValue() ? (this.data.value() ?? new Map<string, ExpData>()) : new Map<string, ExpData>()));

  /** Cartas: la expansión elegida (la de `?exp` o la de más repetidas). */
  protected readonly expOptions = computed(() =>
    [...this.exps().values()]
      .map((x) => ({ x, n: this.freeIn(x) }))
      .filter((o) => o.n > 0 && o.x.ladder.length > 0)
      .sort((a, b) => b.n - a.n)
      .map(({ x, n }) => ({ value: x.id, label: x.name, hint: `${n}` })),
  );
  protected readonly expansionId = linkedSignal<string | null>(() => {
    const opts = this.expOptions();
    const wanted = this.exp();
    return opts.find((o) => o.value === wanted)?.value ?? opts[0]?.value ?? null;
  });
  /** Expansiones que entran: todas las cajas o la expansión elegida. */
  private readonly scope = computed(() => {
    if (this.isCs2()) return [...this.exps().values()];
    const x = this.exps().get(this.expansionId() ?? '');
    return x ? [x] : [];
  });

  /** CS2: normales o StatTrak™ (no se mezclan). Cartas: da igual (el resultado sale normal). */
  protected readonly mode = signal<'normal' | 'st'>('normal');

  /** Escalones con lo que tienes libre de la rareza de entrada. */
  protected readonly rungs = computed(() => {
    const map = new Map<string, { rung: ContractRung; have: number; tier: RarityTier }>();
    for (const x of this.scope()) {
      for (const rung of x.ladder) {
        const cur = map.get(rung.from) ?? { rung, have: 0, tier: x.tierOf(rung.to) };
        map.set(rung.from, cur);
      }
    }
    for (const c of this.allCandidates()) {
      const r = map.get(c.card.rarity);
      if (r) r.have += c.free;
    }
    return [...map.values()];
  });
  protected readonly rungFrom = linkedSignal<string | null>(() => {
    const list = this.rungs();
    return (list.find((r) => r.have >= r.rung.need) ?? list[0])?.rung.from ?? null;
  });
  protected readonly rung = computed(() => this.rungs().find((r) => r.rung.from === this.rungFrom()) ?? null);

  /** Desgaste medio de cada arma (para el del resultado). */
  private readonly floats = resource({
    params: () => (this.isCs2() ? this.collection.packsOpened() : undefined),
    loader: async () => {
      const [openings, extra] = await Promise.all([this.collection.gameOpenings('cs2'), this.collection.getContractFloats()]);
      const mean = meanFloats(openings.filter((o) => o.gameId === CS2));
      for (const [id, f] of Object.entries(extra)) if (!mean.has(id)) mean.set(id, f);
      return mean;
    },
  });

  private freeOf(count: number, reverse: number): number {
    const f = contractFree(count, reverse);
    if (!this.isCs2()) return f.normal + f.reverse;
    return this.mode() === 'st' ? f.reverse : f.normal;
  }
  private freeIn(x: ExpData): number {
    let n = 0;
    for (const e of this.collection.entries().values()) if (e.expansionId === x.id && e.gameId === this.gameId()) n += Math.max(0, e.count - 1);
    return n;
  }

  /** Todas las repetidas libres del ámbito (cualquier rareza). */
  private readonly allCandidates = computed<Candidate[]>(() => {
    const out: Candidate[] = [];
    const floats = this.floats.hasValue() ? this.floats.value() : undefined;
    const scope = new Map(this.scope().map((x) => [x.id, x]));
    for (const e of this.collection.entries().values()) {
      const x = e.gameId === this.gameId() ? scope.get(e.expansionId) : undefined;
      const card = x?.byId.get(e.cardId);
      if (!x || !card) continue;
      const free = this.freeOf(e.count, e.reverseCount ?? 0);
      if (free > 0) out.push({ card, exp: x, tier: x.tierOf(card.rarity), free, float: floats?.get(card.id) ?? null });
    }
    return out;
  });
  protected readonly candidates = computed(() =>
    this.allCandidates()
      .filter((c) => c.card.rarity === this.rungFrom())
      .sort((a, b) => b.free - a.free || a.card.name.localeCompare(b.card.name)),
  );

  // ── Lo que metes ──
  protected readonly picks = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly total = computed(() => {
    const f = this.frozen();
    return f ? f.reduce((s, p) => s + p.n, 0) : [...this.picks().values()].reduce((s, n) => s + n, 0);
  });
  protected readonly need = computed(() => this.rung()?.rung.need ?? 0);
  protected readonly slotList = computed(() => Array.from({ length: this.need() }, (_, i) => i));
  protected picked(id: string): number {
    return this.picks().get(id) ?? 0;
  }
  /** Vista grande de una carta o arma: tocando una de «Puede salir» o manteniendo pulsada una repetida. */
  protected readonly preview = signal<{
    card: Card;
    tier: RarityTier;
    expName: string;
    float: number | null;
    count: number;
    facts: { label: string; value: string }[];
  } | null>(null);

  protected showOut(o: { card: Card; tier: RarityTier; p: number }, expName: string): void {
    const count = this.collection.entries().get(o.card.id)?.count ?? 0;
    this.preview.set({ card: o.card, tier: o.tier, expName, float: null, count, facts: [{ label: 'Probabilidad', value: this.pct(o.p) }] });
  }

  protected showCand(c: Candidate): void {
    const count = this.collection.entries().get(c.card.id)?.count ?? 0;
    this.preview.set({ card: c.card, tier: c.tier, expName: c.exp.name, float: c.float, count, facts: [{ label: 'Libres', value: '' + c.free }] });
  }

  // Mantener pulsada una repetida (táctil) la enseña en grande; un toque normal la mete.
  private pressTimer: ReturnType<typeof setTimeout> | null = null;
  private longPressed = false;
  protected pressStart(c: Candidate, ev: PointerEvent): void {
    if (ev.pointerType === 'mouse') return;
    this.pressCancel();
    this.longPressed = false;
    this.pressTimer = setTimeout(() => {
      this.pressTimer = null;
      this.longPressed = true;
      navigator.vibrate?.(10);
      this.showCand(c);
    }, 450);
  }
  protected pressCancel(): void {
    if (this.pressTimer) clearTimeout(this.pressTimer);
    this.pressTimer = null;
  }
  protected tapCand(c: Candidate): void {
    if (this.longPressed) {
      this.longPressed = false;
      return;
    }
    this.add(c);
  }

  protected add(c: Candidate): void {
    if (this.total() >= this.need() || this.picked(c.card.id) >= c.free) return;
    this.picks.update((m) => new Map(m).set(c.card.id, (m.get(c.card.id) ?? 0) + 1));
  }
  protected remove(c: Candidate): void {
    this.picks.update((m) => {
      const next = new Map(m);
      const n = (next.get(c.card.id) ?? 0) - 1;
      if (n > 0) next.set(c.card.id, n);
      else next.delete(c.card.id);
      return next;
    });
  }
  /** Polvo de una copia (lo que vale soltarla). */
  private unitDust(c: Candidate): number {
    return this.values.dust({ gameId: this.gameId()!, expansionId: c.exp.id, rarity: c.card.rarity, tier: c.tier }, this.isCs2() && this.mode() === 'st');
  }
  /** Rellena con lo que menos vale (y, a igual valor, con lo que más copias libres tienes). */
  protected fill(): void {
    const next = new Map(this.picks());
    let left = this.need() - this.total();
    const order = [...this.candidates()].sort((a, b) => this.unitDust(a) - this.unitDust(b) || b.free - a.free);
    for (const c of order) {
      while (left > 0 && (next.get(c.card.id) ?? 0) < c.free) {
        next.set(c.card.id, (next.get(c.card.id) ?? 0) + 1);
        left--;
      }
    }
    this.picks.set(next);
  }
  protected clear(): void {
    this.picks.set(new Map());
  }
  /** Tocar un hueco del sello: saca lo que hay en él. */
  protected removeAt(i: number): void {
    const c = this.slots()[i];
    if (c && !this.signing()) this.remove(c);
  }
  /** Huecos (1, 2…) que ocupa una repetida, para su insignia. */
  protected readonly slotNums = computed(() => {
    const m = new Map<string, number[]>();
    this.slots().forEach((c, i) => {
      if (c) m.set(c.card.id, [...(m.get(c.card.id) ?? []), i + 1]);
    });
    return m;
  });
  protected slotText(id: string): string {
    const n = this.slotNums().get(id) ?? [];
    return n.length > 2 ? `${n[0]}…${n[n.length - 1]}` : n.join(' · ');
  }

  /** Móvil: pestaña de abajo («Tus repetidas» / «Puede salir»). */
  protected readonly cs2Img = cs2Img;
  /** Cuántas repetidas faltan para el paso elegido (0 si llegas). */
  protected readonly shortBy = computed(() => {
    const r = this.rung();
    return r ? Math.max(0, r.rung.need - r.have) : 0;
  });
  /** Se pueden abrir cajas (CS2 no está oculto para esta cuenta). */
  protected readonly canCases = computed(() => !!this.catalog.game(CS2) && (!this.catalog.game(CS2)?.adminOnly || this.auth.isAdmin()));
  protected readonly tab = signal<'rep' | 'sale'>('rep');
  /** Ordenador (≥1024 px): sello grande y tres columnas. */
  private readonly wideMq = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)') : null;
  protected readonly wide = signal(this.wideMq?.matches ?? false);
  constructor() {
    const onWide = (e: MediaQueryListEvent) => this.wide.set(e.matches);
    this.wideMq?.addEventListener('change', onWide);
    inject(DestroyRef).onDestroy(() => this.wideMq?.removeEventListener('change', onWide));
    // El aviso de error es un diálogo: se lleva el foco al abrirse.
    effect(() => {
      if (this.error()) setTimeout(() => (document.querySelector('.dlg .btn') as HTMLElement | null)?.focus());
    });
  }
  protected setGame(id: string): void {
    this.gameId.set(id as GameId);
    this.mode.set('normal');
    this.clear();
  }
  protected setExp(id: string): void {
    this.expansionId.set(id);
    this.clear();
  }
  protected setRung(from: string): void {
    this.rungFrom.set(from);
    this.clear();
  }
  protected setMode(m: 'normal' | 'st'): void {
    this.mode.set(m);
    this.clear();
  }

  /** Lo metido, congelado mientras se firma (la colección cambia al guardar y la hoja se vaciaría antes del sello). */
  private readonly frozen = signal<{ c: Candidate; n: number }[] | null>(null);
  private readonly pickedCandidates = computed(() => this.frozen() ?? this.livePicked());
  private readonly livePicked = computed(() => {
    const byId = new Map(this.candidates().map((c) => [c.card.id, c]));
    return [...this.picks()].map(([id, n]) => ({ c: byId.get(id)!, n })).filter((p) => !!p.c);
  });

  /**
   * Lo que puede salir, por caja (o expansión): su peso son las que metes de ella y, dentro, todo igual de probable
   * (lo mismo que `pickContractExpansion` al firmar). Cada caja lleva un tono del color de salida.
   */
  protected readonly saleGroups = computed(() => {
    const r = this.rung();
    const to = r?.rung.to;
    const picks = this.pickedCandidates();
    const N = picks.reduce((s, p) => s + p.n, 0);
    if (!r || !to || !N) return [];
    const weight = new Map<ExpData, number>();
    for (const p of picks) if (p.c.exp.cards.some((c) => c.rarity === to)) weight.set(p.c.exp, (weight.get(p.c.exp) ?? 0) + p.n);
    const sum = [...weight.values()].reduce((s, w) => s + w, 0);
    const base = this.colorOf(to, r.tier);
    const cs2 = this.isCs2();
    const one = cs2 ? 'armas' : 'cartas';
    return [...weight]
      .sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name))
      .map(([x, w], gi) => {
        const pool = x.cards.filter((c) => c.rarity === to).sort((a, b) => a.name.localeCompare(b.name));
        const p = w / sum;
        const color = cs2 ? shade(base, CASE_SHADES[gi % CASE_SHADES.length]) : base;
        const why = !cs2
          ? `${pool.length} cartas posibles, todas igual de probables`
          : weight.size === 1
            ? `Todas las ${one} son de esta caja`
            : `${w} de ${N} ${one} son de esta caja`;
        return {
          x,
          p,
          color,
          why,
          items: pool.map((card, i) => ({
            card,
            tier: x.tierOf(to),
            p: p / pool.length,
            // Cartas: una sola expansión, así que se alternan dos tonos para ver las porciones.
            color: cs2 ? color : i % 2 ? shade(base, 0.3) : base,
            weapon: card.cs2 ? card.cs2.weapon : '',
            skin: card.cs2 ? card.cs2.skin : card.name,
          })),
        };
      });
  });
  protected readonly outcomes = computed(() => this.saleGroups().flatMap((g) => g.items));
  /** Barra de cada resultado, relativa al más probable. */
  protected readonly maxP = computed(() => Math.max(0, ...this.outcomes().map((o) => o.p)));
  protected pct(p: number): string {
    const v = p * 100;
    return (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)).replace('.', ',') + ' %';
  }
  /**
   * Desgaste que saldría, de 0 a 1: la media de lo que metes, cada una relativa al rango de su skin. Al firmar se
   * lleva al rango de la skin que sale.
   */
  protected readonly outFloat = computed(() => {
    if (!this.isCs2()) return null;
    const rel = this.pickedCandidates().flatMap((p) => {
      const f = p.c.float;
      const [min, max] = p.c.card.cs2?.float ?? [0, 1];
      const v = f === null ? undefined : max > min ? (f - min) / (max - min) : f;
      return Array<number | undefined>(p.n).fill(v);
    });
    return contractFloat(rel) ?? null;
  });
  protected readonly wear = computed(() => {
    const f = this.outFloat();
    if (f === null) return null;
    const w = wearOf(f);
    return { f, text: floatText(f, 4), label: w.label, code: w.code, pos: Math.round(f * 1000) / 10 };
  });
  /** Polvo que darían las que metes si las convirtieras (para comparar). */
  protected readonly inputDust = computed(() =>
    this.pickedCandidates().reduce(
      (s, p) => s + p.n * this.values.dust({ gameId: this.gameId()!, expansionId: p.c.exp.id, rarity: p.c.card.rarity, tier: p.c.tier }, this.mode() === 'st'),
      0,
    ),
  );

  protected rarityText(rarity: string): string {
    return this.isCs2() ? cs2RarityLabel(rarity) : this.labelPipe.transform(rarity);
  }
  /** Color de una rareza: el de CS2 (`--tier-cs-*`) o el del color de la carta. */
  protected colorOf(rarity: string, tier: RarityTier | null | undefined): string {
    return this.isCs2() ? `var(--tier-cs-${cs2RarityKey(rarity)})` : `var(--tier-${tier ?? 'common'})`;
  }
  protected readonly fromColor = computed(() => {
    const r = this.rung();
    const c = r ? this.candidates()[0] : undefined;
    return r ? this.colorOf(r.rung.from, c?.tier ?? this.tierOfRarity(r.rung.from)) : 'var(--text-dim)';
  });
  protected readonly toColor = computed(() => {
    const r = this.rung();
    return r ? this.colorOf(r.rung.to, r.tier) : 'var(--text-dim)';
  });
  private tierOfRarity(rarity: string): RarityTier {
    const x = this.scope()[0];
    return x ? x.tierOf(rarity) : 'common';
  }
  protected rungFromColor(from: string): string {
    return this.colorOf(from, this.tierOfRarity(from));
  }
  /** Huecos del contrato: lo metido, en orden, y los vacíos. */
  protected readonly slots = computed(() => {
    const filled = this.pickedCandidates().flatMap((p) => Array.from({ length: p.n }, () => p.c));
    return Array.from({ length: this.need() }, (_, i) => filled[i] ?? null);
  });
  protected readonly showAllOuts = signal(false);

  /** Lo que dibuja el sello. */
  protected readonly sello = computed<SelloVista>(() => {
    const r = this.rung();
    const cs2 = this.isCs2();
    const huecos = this.slots().map((c) =>
      c
        ? {
            img: cs2 ? cs2Img(c.card.imageSmall, 96) : c.card.imageSmall,
            color: this.colorOf(c.card.rarity, c.tier),
            label: cs2 ? `${c.card.name}, ${c.exp.name}` : c.card.name,
            arma: cs2,
          }
        : null,
    );
    const full = this.total() === this.need() && this.need() > 0;
    return {
      size: this.wide() ? 440 : 300,
      need: this.need(),
      huecos,
      inColor: this.fromColor(),
      outColor: this.toColor(),
      porciones: this.outcomes().map((o) => ({ p: o.p, color: o.color })),
      centro: full ? 'ready' : 'count',
      sub: r ? `${this.rarityText(r.rung.from)} → ${this.rarityText(r.rung.to)}` : '',
      interactive: !this.signing(),
      glow: full ? `color-mix(in srgb, ${this.toColor()} 22%, transparent)` : 'transparent',
      date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '·'),
    };
  });

  // ── Firmar ──
  protected readonly signing = signal(false);
  protected readonly result = signal<ContractResult | null>(null);
  /** La firma en marcha (`ContratoFirmaComponent`): qué ha salido y el guardado. */
  protected readonly firma = signal<{ datos: FirmaDatos; save: Promise<unknown>; res: ContractResult } | null>(null);
  protected readonly error = signal('');

  /**
   * Firmar: decide lo que sale (`contract.ts`), empieza a guardar y abre la firma, que solo gira el anillo cuando el
   * guardado ha ido bien.
   */
  protected sign(): void {
    const rung = this.rung();
    const gameId = this.gameId();
    if (!rung || !gameId || this.signing() || !this.available() || this.total() !== this.need()) return;
    this.error.set('');
    const picks = this.pickedCandidates();
    const inputs = picks.flatMap((p) => Array<{ expansionId: string }>(p.n).fill({ expansionId: p.c.exp.id }));
    const exps = new Map(picks.map((p) => [p.c.exp.id, p.c.exp]));
    const to = rung.rung.to;
    const rng = { next: () => Math.random() };
    const expId = pickContractExpansion(inputs, (id) => !!exps.get(id)?.cards.some((c) => c.rarity === to), rng);
    const x = expId ? exps.get(expId) : undefined;
    if (!x) {
      this.error.set('En esta rareza no hay nada que pueda salir de lo que has metido.');
      return;
    }
    const pool = x.cards.filter((c) => c.rarity === to);
    const card = pool[Math.floor(rng.next() * pool.length)];
    const cs2 = this.isCs2();
    const st = cs2 && this.mode() === 'st' && card.cs2?.stattrak !== false;
    const mean = cs2 ? this.outFloat() : null;
    const range = card.cs2?.float;
    const float = mean === null || !range ? null : Math.round((range[0] + mean * (range[1] - range[0])) * 1e6) / 1e6;
    const consume: ContractInput[] = picks.map((p) => {
      const e = this.collection.entries().get(p.c.card.id)!;
      const f = contractFree(e.count, e.reverseCount ?? 0);
      if (cs2) return { cardId: p.c.card.id, normal: this.mode() === 'st' ? 0 : p.n, reverse: this.mode() === 'st' ? p.n : 0 };
      const normal = Math.min(p.n, f.normal);
      return { cardId: p.c.card.id, normal, reverse: p.n - normal };
    });

    const tier = x.tierOf(to);
    const outs = this.outcomes();
    const sello = this.sello();
    const key = cs2 ? cs2RarityKey(to) : null;
    const wear = float === null ? null : wearOf(float);
    const datos: FirmaDatos = {
      need: this.need(),
      huecos: sello.huecos,
      inColor: sello.inColor,
      outColor: sello.outColor,
      porciones: sello.porciones,
      winner: Math.max(0, outs.findIndex((o) => o.card.id === card.id)),
      card,
      tier,
      arma: cs2,
      tierName: this.rarityText(to),
      tierColor: this.colorOf(to, tier),
      big: cs2 ? key === 'covert' || key === 'rare-special' : ['ultra', 'illustration', 'special', 'hyper'].includes(tier),
      gold: cs2 ? key === 'rare-special' : tier === 'hyper',
      expName: x.name,
      float,
      wearText: wear && float !== null ? `${wear.label} · ${floatText(float, 4)}` : null,
      st,
    };
    this.signing.set(true);
    this.frozen.set(picks);
    const save = this.collection.tradeUp(consume, { cardId: card.id, gameId, expansionId: x.id, reverse: st }, rung.rung, float ?? undefined);
    // La firma la espera; aquí solo se evita un «Unhandled rejection» si se cierra antes.
    save.catch(() => undefined);
    this.firma.set({ datos, save, res: { card, tier, expName: x.name, float, st, count: 0 } });
  }

  /** La firma terminó mal: no ha pasado nada (el guardado es de una vez). */
  protected onFailed(err: unknown): void {
    console.error(err);
    this.firma.set(null);
    this.frozen.set(null);
    this.signing.set(false);
    if (err instanceof ContractsUnavailableError) this.available.set(false);
    else this.error.set(contractError(err));
  }
  /** Cierra la firma y deja el contrato vacío para otro. */
  private closeFirma(): ContractResult | null {
    const f = this.firma();
    this.firma.set(null);
    this.frozen.set(null);
    this.signing.set(false);
    this.clear();
    return f ? { ...f.res, count: this.collection.entries().get(f.res.card.id)?.count ?? 1 } : null;
  }
  protected onInspect(): void {
    this.result.set(this.closeFirma());
  }
  protected onAgain(): void {
    this.closeFirma();
  }
  protected onInventory(): void {
    this.closeFirma();
    void this.router.navigate(['/inventario']);
  }

  protected resultDust(r: ContractResult): number {
    return this.values.dust({ gameId: this.gameId()!, expansionId: r.card.expansionId, rarity: r.card.rarity, tier: r.tier }, r.st);
  }
}

/** Texto del aviso: el servidor dice por qué no (copias gastadas en otro dispositivo…); si no, la conexión. */
function contractError(err: unknown): string {
  const e = (err ?? {}) as { hint?: unknown; message?: unknown };
  if (e.hint === 'contract_copies') return 'Ya no tienes esas copias libres (¿las has usado en otro dispositivo?). Recarga y vuelve a intentarlo.';
  const msg = typeof e.message === 'string' ? e.message : '';
  if (msg && !/fetch|network|failed|timeout/i.test(msg)) return `${msg}.`.replace(/\.\.$/, '.');
  return 'Revisa la conexión y vuelve a intentarlo.';
}
