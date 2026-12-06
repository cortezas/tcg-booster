import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { CS2_RARITY_TIERS } from '../../core/data/adapters/cs2/cs2-rarities';
import { Card } from '../../core/models';
import { OpenedPack } from '../../core/pack/pack.service';
import { CajaRuletaComponent } from '../pack-opening/components/caja-ruleta.component';
import { CS2_RARITY_ORDER } from '../../core/data/adapters/cs2/cs2-rarities';
import { cs2Float } from '../../core/pack/cs2-wear';
import { ArmaTileComponent } from '../../shared/components/cs2/arma-tile.component';
import { CajaArtComponent } from '../../shared/components/cs2/caja-art.component';
import { SkinCardComponent } from '../../shared/components/cs2/skin-card.component';

/**
 * Página de pruebas de las cajas de armas (sin entrada en el menú, como /piezas): las piezas compartidas con datos
 * reales de una caja. No guarda nada.
 */
@Component({
  selector: 'app-cs2-preview-page',
  imports: [CajaArtComponent, SkinCardComponent, ArmaTileComponent, CajaRuletaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page cs2p">
      <h1 class="display">Piezas · cajas de armas</h1>
      @if (data.value(); as d) {
        <h2 class="eyebrow">Arte de caja</h2>
        <div class="row">
          <app-caja-art [name]="d.exp.name" [image]="d.exp.coverUrl" [width]="240" color="#ff9f43" [eager]="true" />
          <app-caja-art [name]="d.exp.name" [image]="d.exp.coverUrl" [width]="120" />
          <app-caja-art name="Fever Case" image="https://ejemplo.invalid/rota.png" [width]="160" color="#7fb2c9" />
        </div>
        <h2 class="eyebrow">Contenido de la caja</h2>
        <div class="grid skins">
          @for (c of d.skins; track c.id; let i = $index) {
            <app-skin-card [card]="c" [have]="i % 3 !== 1" [stattrak]="i % 5 === 0" />
          }
          <app-skin-card [special]="true" [have]="true" sub="3 de 52 · cuchillo o guante" />
        </div>
        <h2 class="eyebrow">Armas en la rejilla</h2>
        <div class="grid tiles">
          @for (c of d.tiles; track c.id; let i = $index) {
            <app-arma-tile [card]="c" [float]="c.cs2?.float ? floatOf(c.id, c.cs2!.float!) : null" [stattrak]="i % 3 === 0" [missing]="i === 4" />
          }
        </div>
        <h2 class="eyebrow">Probador de la ruleta (no guarda nada)</h2>
        <div class="row" role="group" aria-label="Forzar rareza">
          @for (r of rarities; track r) {
            <button type="button" class="chip" [class.active]="forced() === r" (click)="force(r)">{{ r }}</button>
          }
        </div>
        @if (testPack(); as p) {
          @for (k of [p]; track k.seed) {
            <app-caja-ruleta [pack]="k" [cards]="d.all" [saved]="false" (done)="force(forced())" />
          }
        }
      } @else {
        <p class="empty-state">Cargando…</p>
      }
    </section>
  `,
  styles: `
    .cs2p {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding-bottom: 60px;
    }
    .row {
      display: flex;
      gap: 24px;
      align-items: center;
      flex-wrap: wrap;
    }
    .grid {
      display: grid;
      gap: 10px;
    }
    .skins {
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    }
    .tiles {
      grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    }
  `,
})
export class Cs2PreviewPage {
  private readonly catalog = inject(CatalogService);

  protected readonly data = resource({
    loader: async () => {
      const exp = (await this.catalog.expansion('cs2', 'fever-case'))!;
      const cards = await this.catalog.cards('cs2', 'fever-case');
      const rank = (r: string) => CS2_RARITY_ORDER.indexOf(r);
      const skins = cards.filter((c) => c.rarity !== 'Excepcional').sort((a, b) => rank(a.rarity) - rank(b.rarity));
      const knives = cards.filter((c) => c.rarity === 'Excepcional');
      return { exp, skins, all: cards, tiles: [...knives.slice(0, 3), ...skins.slice(0, 7)] };
    },
  });
  protected readonly ready = computed(() => this.data.hasValue());

  protected readonly rarities = ['Excepcional', 'Encubierto', 'Clasificado', 'Restringido', 'Grado militar'];
  protected readonly forced = signal('Encubierto');
  private readonly run = signal(0);
  protected force(r: string): void {
    this.forced.set(r);
    this.run.update((n) => n + 1);
  }
  /** Una caja de mentira con la rareza elegida (StatTrak una de cada dos). */
  protected readonly testPack = computed((): OpenedPack | null => {
    if (!this.data.hasValue()) return null;
    const { exp, all } = this.data.value();
    const n = this.run();
    const pool = all.filter((c: Card) => c.rarity === this.forced());
    const card = pool[n % pool.length];
    const range = card.cs2?.float;
    return {
      seed: `prueba-${n}`,
      expansion: exp,
      config: { slots: [] } as unknown as OpenedPack['config'],
      cards: [{ card, tier: CS2_RARITY_TIERS[card.rarity], reverse: n % 2 === 1, slotIndex: 0, ...(range ? { float: cs2Float(`p${n}`, 0, range) } : {}) }],
      god: false,
    };
  });

  protected floatOf(id: string, range: [number, number]): number {
    return cs2Float(id, 0, range);
  }
}
