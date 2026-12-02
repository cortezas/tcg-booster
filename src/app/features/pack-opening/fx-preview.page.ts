import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { RARITY_TIER_ORDER, RarityTier, TIER_LABELS, tierScore } from '../../core/models';
import { RevealItem } from './components/reveal-item';
import { RevealStackComponent } from './components/reveal-stack.component';
import { BoosterPackComponent } from './components/booster-pack.component';
import { FanRevealComponent } from './components/fan-reveal.component';
import { DuelRevealComponent } from './components/duel-reveal.component';
import { DuelCard } from './duel-pairs';
import { PackHint } from '../../core/pack/pack-art';

/** De dónde sacar una carta real de cada rareza (151 no tiene holo: la saca de Base). */
const SOURCES = [
  { gameId: 'pokemon' as const, expansionId: 'sv03.5' },
  { gameId: 'pokemon' as const, expansionId: 'base1' },
];

/**
 * Probador de efectos (`/efectos`, fase 7): la pila de revelado de verdad con una carta de cada rareza, de común a
 * hiper (o solo las que elijas), para ver cada firma: preaviso, carga, revelado y estela. No guarda nada.
 */
@Component({
  selector: 'app-fx-preview-page',
  imports: [RevealStackComponent, BoosterPackComponent, FanRevealComponent, DuelRevealComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page fxp">
      <header>
        <span class="eyebrow">Pruebas</span>
        <h1>Efectos por rareza</h1>
        <p class="muted">La pila de verdad con una carta de cada rareza. Toca para revelar y pasar. No se guarda nada.</p>
      </header>
      <div class="chip-row" role="group" aria-label="Rarezas">
        <button type="button" class="chip" [class.active]="only() === null" [attr.aria-pressed]="only() === null" (click)="pick(null)">Todas</button>
        @for (t of tiers; track t) {
          <button type="button" class="chip" [attr.data-tier]="t" [class.active]="only() === t" [attr.aria-pressed]="only() === t" (click)="pick(t)">
            <span class="chip__dot"></span>{{ labels[t] }}
          </button>
        }
      </div>
      <div class="chip-row" role="group" aria-label="Pila o sobre">
        <button type="button" class="chip" [class.active]="mode() === 'stack'" [attr.aria-pressed]="mode() === 'stack'" (click)="mode.set('stack')">Pila</button>
        <button type="button" class="chip" [class.active]="mode() === 'pack'" [attr.aria-pressed]="mode() === 'pack'" (click)="mode.set('pack')">Sobre (aviso al rasgar)</button>
        <button type="button" class="chip" [class.active]="mode() === 'fan'" [attr.aria-pressed]="mode() === 'fan'" (click)="mode.set('fan')">Abanico</button>
        <button type="button" class="chip" [class.active]="mode() === 'duel'" [attr.aria-pressed]="mode() === 'duel'" (click)="mode.set('duel'); round.set(round() + 1)">Duelo</button>
        <button type="button" class="chip" [class.active]="mode() === 'sealed'" [attr.aria-pressed]="mode() === 'sealed'" (click)="mode.set('sealed'); round.set(round() + 1)">Sellado</button>
      </div>
      @if (mode() === 'pack') {
        <div class="chip-row" role="group" aria-label="Aviso del sobre">
          @for (h of hints; track h.id) {
            <button type="button" class="chip" [class.active]="hint() === h.id" [attr.aria-pressed]="hint() === h.id" (click)="pickHint(h.id)">{{ h.label }}</button>
          }
        </div>
        @for (r of [round()]; track r) {
          <app-booster-pack name="151" gameName="Pokémon TCG" gameId="pokemon" series="Escarlata y Púrpura" [hint]="hint()" [hintTier]="hint() === 'serial' ? 'ultra' : null" (opened)="later()" />
        }
      } @else if (mode() === 'duel' && duel(); as d) {
        @for (r of [round()]; track r) {
          <app-duel-reveal [mine]="d.mine" [theirs]="d.theirs" rival="marta" (finished)="round.set(round() + 1)" />
        }
      } @else if (mode() === 'sealed') {
        @for (r of [round()]; track r) {
          <app-booster-pack name="151" gameName="Pokémon TCG" gameId="pokemon" series="Escarlata y Púrpura" [sealed]="true" (opened)="later()" />
        }
      } @else if (mode() === 'fan' && items().length) {
        @for (r of [round()]; track r) {
          <app-fan-reveal [items]="items()" gameId="pokemon" (finished)="round.set(round() + 1)" />
        }
      } @else if (items().length) {
        @for (r of [round()]; track r) {
          <app-reveal-stack [items]="items()" gameId="pokemon" (finished)="round.set(round() + 1)" />
        }
      } @else {
        <p class="muted" role="status">Cargando cartas…</p>
      }
    </section>
  `,
  styles: `
    .fxp {
      display: flex;
      flex-direction: column;
      gap: 16px;
      align-items: center;
    }
    header {
      align-self: stretch;
    }
    h1 {
      margin: 4px 0;
      font-family: var(--font-display);
    }
    .chip-row {
      justify-content: center;
      flex-wrap: wrap;
    }
  `,
})
export class FxPreviewPage {
  private readonly catalog = inject(CatalogService);
  protected readonly tiers = RARITY_TIER_ORDER;
  protected readonly labels = TIER_LABELS;
  protected readonly only = signal<RarityTier | null>(null);
  /** Al terminar la pila se vuelve a empezar. */
  protected readonly round = signal(0);

  private readonly byTier = resource({
    loader: async () => {
      const out = new Map<RarityTier, RevealItem>();
      for (const src of SOURCES) {
        const adapter = this.catalog.adapter(src.gameId);
        const cards = await this.catalog.cards(src.gameId, src.expansionId).catch(() => []);
        for (const card of cards) {
          const tier = adapter.rarityTier(card.rarity);
          if (!out.has(tier)) out.set(tier, { pulled: { card, tier, reverse: false, slotIndex: 0 }, isNew: true });
        }
      }
      return out;
    },
  });

  protected readonly items = computed(() => {
    const map = this.byTier.value();
    if (!map) return [];
    const only = this.only();
    const all = [...map.values()].sort((a, b) => tierScore(a.pulled.tier) - tierScore(b.pulled.tier));
    // Una rareza sola: una común delante para ver también el preaviso "Algo brilla debajo…".
    if (!only) return all;
    const picked = only === 'common' ? [map.get('common')] : [map.get('common'), map.get(only)];
    return picked.filter((x): x is RevealItem => !!x);
  });

  // ── Sobre: aviso al rasgar ──
  protected readonly mode = signal<'stack' | 'pack' | 'fan' | 'sealed' | 'duel'>('stack');
  protected readonly hints: { id: PackHint; label: string }[] = [
    { id: 'none', label: 'Nada' },
    { id: 'ultra', label: 'Ultra' },
    { id: 'illustration', label: 'Ilustración' },
    { id: 'special', label: 'Especial' },
    { id: 'hyper', label: 'Hiper' },
    { id: 'serial', label: 'Numerada' },
    { id: 'god', label: 'Sobre dios' },
  ];
  protected readonly hint = signal<PackHint>('hyper');
  protected pickHint(h: PackHint): void {
    this.hint.set(h);
    this.round.update((r) => r + 1);
  }
  /** Tras abrirlo, otro sobre cerrado al rato. */
  protected later(): void {
    setTimeout(() => this.round.update((r) => r + 1), 1500);
  }

  /** Duelo de muestra: tú sin la especial (y una poco común de más), el rival sin la hiper (y una común de más). */
  protected readonly duel = computed(() => {
    const map = this.byTier.value();
    if (!map) return null;
    const card = (t: RarityTier, price: number): DuelCard | null => {
      const it = map.get(t);
      return it ? { cardId: it.pulled.card.id, name: it.pulled.card.name, imageSmall: it.pulled.card.imageSmall, tier: t, reverse: false, price } : null;
    };
    const ok = (x: DuelCard | null): x is DuelCard => !!x;
    const mine = (['common', 'uncommon', 'uncommon', 'rare', 'holo', 'ultra', 'illustration', 'hyper'] as RarityTier[]).map((t, i) => card(t, 0.1 + i * 2)).filter(ok);
    const theirs = (['common', 'common', 'uncommon', 'rare', 'holo', 'ultra', 'illustration', 'special'] as RarityTier[]).map((t, i) => card(t, 0.1 + i * 1.5)).filter(ok);
    return { mine, theirs };
  });

  protected pick(t: RarityTier | null): void {
    this.only.set(t);
    this.round.update((r) => r + 1);
  }
}
