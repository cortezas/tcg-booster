import { ChangeDetectionStrategy, Component, computed, inject, resource } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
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
  imports: [CajaArtComponent, SkinCardComponent, ArmaTileComponent],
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
      return { exp, skins, tiles: [...knives.slice(0, 3), ...skins.slice(0, 7)] };
    },
  });
  protected readonly ready = computed(() => this.data.hasValue());

  protected floatOf(id: string, range: [number, number]): number {
    return cs2Float(id, 0, range);
  }
}
