import { ChangeDetectionStrategy, Component, computed, HostListener, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CollectionService } from '../../../core/collection/collection.service';
import { InspeccionComponent } from '../../../shared/components/cs2/inspeccion.component';
import { caseRarityOrder, cs2RarityKey, isTopCaseRarity } from '../../../core/data/adapters/cs2/cs2-rarities';
import { CardValuesService } from '../../../core/economy/card-values.service';
import { Card, Expansion } from '../../../core/models';
import { floatText, wearOf } from '../../../core/pack/cs2-wear';
import { ArmaTileComponent } from '../../../shared/components/cs2/arma-tile.component';
import { cs2Img } from '../../../shared/components/cs2/cs2-img';
import { RevealItem } from './reveal-item';


/**
 * Resumen tras abrir varias cajas (diseño `docs/diseno-cajas/project/ResumenDiez`): lo mejor arriba, la barra por
 * rareza, nuevos / StatTrak™ / repetidos y la colección antes → después, y los objetos de mejor a peor en rejilla
 * (armas 63:88 como las cartas) o en lista. Convertir los repetidos en polvo de una vez.
 */
@Component({
  selector: 'app-caja-resumen',
  imports: [RouterLink, ArmaTileComponent, InspeccionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-desk]': 'desk', '[style.max-width.px]': '1320 * scale()' },
  template: `
    <div class="rz" [style.zoom]="scale()">
      <header class="rz-head">
        <a class="rz-close" [routerLink]="['/', expansion().gameId, expansion().id]" aria-label="Cerrar el resumen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </a>
        <div class="rz-title">
          <h2>{{ list().length }} {{ list().length === 1 ? 'caja abierta' : 'cajas abiertas' }}</h2>
          <span class="dim">{{ expansion().name }} · gratis</span>
        </div>
        <div class="rz-views" role="tablist" aria-label="Vista del resumen">
          <button type="button" role="tab" [attr.aria-selected]="view() === 'grid'" aria-label="Rejilla" (click)="view.set('grid')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>
          </button>
          <button type="button" role="tab" [attr.aria-selected]="view() === 'list'" aria-label="Lista" (click)="view.set('list')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h0M4 12h0M4 18h0" /></svg>
          </button>
        </div>
      </header>

      <div class="rz-body">
        @if (best(); as b) {
          <section class="rz-best" [attr.data-cs]="b.key" aria-label="Lo mejor de la tirada">
            <button type="button" class="rz-best__img" [attr.aria-label]="'Inspeccionar ' + b.weapon + ' | ' + b.skin" (click)="inspect.set(b)">
              <img [src]="b.src" alt="" decoding="async" draggable="false" />
            </button>
            <div class="rz-best__info">
              <span class="rz-best__tier">Lo mejor · {{ b.tierLabel }}</span>
              <strong><span class="dim">{{ b.weapon }} |</span> {{ b.skin }}</strong>
              <div class="chips">
                @if (b.isNew) {
                  <span class="c-new">¡NUEVO!</span>
                }
                @if (b.wear) {
                  <span class="c-wear">{{ b.wear }} <span class="mono dim">{{ b.float }}</span></span>
                }
                @if (b.st) {
                  <span class="c-st">StatTrak™</span>
                }
              </div>
            </div>
          </section>
        }

        <div class="rz-col">
          <div class="rz-stats">
            <div class="segs" role="img" [attr.aria-label]="segsLabel()">
              @for (s of segs(); track s.rarity) {
                <span [attr.data-cs]="s.key" [style.flex]="s.n"></span>
              }
            </div>
            <div class="nums">
              <span><span class="mono strong">{{ counts().nuevos }}</span> {{ counts().nuevos === 1 ? 'nuevo' : 'nuevos' }}</span>
              <span><span class="mono st">{{ counts().st }}</span> StatTrak™</span>
              <span><span class="mono strong">{{ counts().repes }}</span> {{ counts().repes === 1 ? 'repetido' : 'repetidos' }}</span>
              @if (coll(); as c) {
                <span>Colección <span class="mono strong">{{ c.before }} → {{ c.after }}</span>/{{ c.total }}</span>
              }
            </div>
          </div>

          @if (view() === 'grid') {
            <ol class="rz-grid" aria-label="Resultados, de mejor a peor">
              @for (k of list(); track $index; let i = $index) {
                <li [style.animation-delay.s]="i * 0.05" [attr.aria-label]="k.aria">
                  <button type="button" class="tile" [attr.aria-label]="'Inspeccionar ' + k.weapon + ' | ' + k.skin" (click)="inspect.set(k)">
                    <app-arma-tile [card]="k.card" [float]="k.floatNum" [stattrak]="k.st" [wide]="desk" />
                    @if (k.isNew) {
                      <span class="dot-new" aria-hidden="true"></span>
                    }
                  </button>
                  @if (desk) {
                    <span class="tname"><span class="dim">{{ k.weapon }} |</span> {{ k.skin }}</span>
                    <span class="tmeta"><span>{{ k.isNew ? 'Nuevo' : 'Repetido' }}</span><span class="mono gold">✦ {{ fmt(k.dust) }}</span></span>
                  }
                </li>
              }
            </ol>
            @if (!desk) {
              <span class="legend"><span class="dot-new dot-new--inline"></span>Nuevo en tu colección</span>
            }
          } @else {
            <ol class="rz-list" aria-label="Resultados, de mejor a peor">
              @for (k of list(); track $index) {
                <li [attr.aria-label]="k.aria">
                  <div class="mini"><app-arma-tile [card]="k.card" /></div>
                  <div class="lt">
                    <span class="ln"><span class="dim">{{ k.weapon }} |</span> {{ k.skin }}</span>
                    <span class="lm" [attr.data-cs]="k.key"><span class="ldot"></span>{{ k.card.rarity }}@if (k.wear) { · {{ k.wear }}}@if (k.st) {<span class="mono st"> · ST™</span>}</span>
                  </div>
                  @if (k.isNew) {
                    <span class="c-new c-new--sm">NUEVO</span>
                  } @else {
                    <span class="mono gold">+{{ fmt(k.dustPlain) }} ✦</span>
                  }
                </li>
              }
            </ol>
          }

          <div class="rz-actions">
            <button type="button" class="btn btn--primary rz-again" (click)="again.emit()">{{ againLabel() }}</button>
            @if (counts().repes > 0) {
              <button type="button" class="btn btn--ghost rz-dust" [disabled]="converting() || converted() !== null" [attr.aria-pressed]="converted() !== null" (click)="convert()">
                {{ converted() !== null ? 'Repetidos convertidos' : 'Convertir ' + (counts().repes === 1 ? 'el repetido' : 'los ' + counts().repes + ' repetidos') }}
                <span class="mono gold">+{{ fmt(converted() ?? repesDust()) }} ✦</span>
              </button>
            }
            <a class="rz-inv" [routerLink]="['/', expansion().gameId, expansion().id]">
              Ver la caja
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </a>
          </div>
        </div>
      </div>
    </div>
    @if (inspect(); as k) {
      <app-inspeccion
        [card]="k.card"
        [float]="k.floatNum"
        [stattrak]="k.st"
        [count]="countOf(k.card.id)"
        [expansionName]="expansion().name"
        [dust]="k.dustPlain"
        (closed)="inspect.set(null)"
      />
    }
  `,
  styleUrl: './caja-resumen.component.scss',
})
export class CajaResumenComponent {
  private readonly collection = inject(CollectionService);
  private readonly values = inject(CardValuesService);

  readonly items = input.required<readonly RevealItem[]>();
  readonly expansion = input.required<Expansion>();
  /** Objetos de la caja (para «Colección antes → después»). */
  private rank(r: string): number {
    return caseRarityOrder(this.expansion().gameId).indexOf(r);
  }
  readonly cards = input<readonly Card[]>([]);
  readonly packs = input(10);
  readonly again = output<void>();

  protected readonly desk = typeof window !== 'undefined' && window.innerWidth >= 960;
  /**
   * En ordenador el resumen se escala con la pantalla (CSS `zoom`): con el navegador al 100 % en una pantalla
   * grande se veía enano y con sitio de sobra a los lados. Base: 1.400 × 720 px; nunca más pequeño, como mucho ×1,7.
   */
  protected readonly scale = signal(this.fit());

  private fit(): number {
    if (!this.desk) return 1;
    const s = Math.min(window.innerWidth / 1400, (window.innerHeight - 40) / 720);
    return Math.round(Math.min(1.7, Math.max(1, s)) * 100) / 100;
  }

  @HostListener('window:resize')
  protected onResize(): void {
    this.scale.set(this.fit());
  }
  protected readonly view = signal<'grid' | 'list'>('grid');
  /** Arma abierta en la inspección 2.5D. */
  protected readonly inspect = signal<{ card: Card; floatNum: number | null; st: boolean; dustPlain: number } | null>(null);
  protected countOf(id: string): number {
    return this.collection.entries().get(id)?.count ?? 1;
  }
  protected readonly converting = signal(false);
  protected readonly converted = signal<number | null>(null);

  protected readonly againLabel = computed(() => `Abrir ${this.packs()} más`);

  protected readonly list = computed(() =>
    [...this.items()]
      .sort((a, b) => this.rank(a.pulled.card.rarity) - this.rank(b.pulled.card.rarity) || Number(b.pulled.reverse) - Number(a.pulled.reverse))
      .map((it) => {
        const p = it.pulled;
        const c = p.card;
        const f = p.float ?? null;
        const wear = f === null ? null : wearOf(f);
        const weapon = c.cs2?.weapon ?? c.supertype ?? '';
        const skin = c.cs2?.skin ?? c.typeLine ?? '';
        return {
          card: c,
          key: isTopCaseRarity(c.rarity) ? 'rare-special' : cs2RarityKey(c.rarity),
          weapon,
          skin,
          isNew: it.isNew,
          st: !!p.reverse,
          floatNum: f,
          wear: wear?.label ?? '',
          dust: this.values.dust({ gameId: this.expansion().gameId, expansionId: c.expansionId, rarity: c.rarity, tier: p.tier }, !!p.reverse),
          /** Lo que da al convertirla en repetida (sin el extra de StatTrak™, como el servidor). */
          dustPlain: this.values.dust({ gameId: this.expansion().gameId, expansionId: c.expansionId, rarity: c.rarity, tier: p.tier }),
          tier: p.tier,
          aria: `${weapon} | ${skin}, ${c.rarity}${wear ? `, ${wear.label}` : ''}${p.reverse ? ', StatTrak' : ''}${it.isNew ? ', nuevo' : ', repetido'}`,
        };
      }),
  );

  protected readonly best = computed(() => {
    const k = this.list()[0];
    if (!k) return null;
    return {
      ...k,
      tierLabel: k.card.rarity === 'Excepcional' ? '★ Excepcional' : k.card.rarity,
      src: cs2Img(k.card.imageLarge || k.card.imageSmall, 512),
      float: k.floatNum === null ? '' : floatText(k.floatNum, 4),
    };
  });

  protected readonly counts = computed(() => {
    const l = this.list();
    return { nuevos: l.filter((k) => k.isNew).length, st: l.filter((k) => k.st).length, repes: l.filter((k) => !k.isNew).length };
  });

  protected readonly segs = computed(() =>
    caseRarityOrder(this.expansion().gameId).map((r) => ({
      rarity: r,
      key: isTopCaseRarity(r) ? 'rare-special' : cs2RarityKey(r),
      n: this.list().filter((k) => k.card.rarity === r).length,
    })).filter((s) => s.n > 0),
  );
  protected readonly segsLabel = computed(() =>
    this.segs()
      .map((s) => `${s.n} ${s.rarity}`)
      .join(', '),
  );

  /** Skins de la caja (sin ★): cuántas tenías antes de la tirada y cuántas ahora. */
  protected readonly coll = computed(() => {
    const skins = this.cards().filter((c) => !isTopCaseRarity(c.rarity));
    if (!skins.length) return null;
    const entries = this.collection.entries();
    const after = skins.filter((c) => entries.has(c.id)).length;
    const gained = new Set(this.items().filter((i) => i.isNew && !isTopCaseRarity(i.pulled.card.rarity)).map((i) => i.pulled.card.id)).size;
    return { before: Math.max(0, after - gained), after, total: skins.length };
  });

  protected readonly repesDust = computed(() =>
    this.list()
      .filter((k) => !k.isNew)
      .reduce((n, k) => n + k.dustPlain, 0),
  );

  protected async convert(): Promise<void> {
    if (this.converting() || this.converted() !== null) return;
    const qty = new Map<string, { cardId: string; qty: number; tier: RevealItem['pulled']['tier']; rarity: string; value: number }>();
    for (const k of this.list()) {
      if (k.isNew) continue;
      const cur = qty.get(k.card.id);
      if (cur) cur.qty++;
      else
        qty.set(k.card.id, {
          cardId: k.card.id,
          qty: 1,
          tier: k.tier,
          rarity: k.card.rarity,
          value: this.values.dust({ gameId: this.expansion().gameId, expansionId: k.card.expansionId, rarity: k.card.rarity, tier: k.tier }),
        });
    }
    this.converting.set(true);
    try {
      this.converted.set(await this.collection.dustDuplicates([...qty.values()]));
    } catch (err) {
      console.error(err);
    } finally {
      this.converting.set(false);
    }
  }

  protected fmt(n: number): string {
    return n.toLocaleString('es-ES');
  }
}
