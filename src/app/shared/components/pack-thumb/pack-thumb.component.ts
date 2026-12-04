import { ChangeDetectionStrategy, Component, computed, inject, input, resource } from '@angular/core';

import { CatalogService } from '../../../core/data/catalog.service';
import { GameId } from '../../../core/models';
import { coverCard, dominantColor, proxiedImage } from '../../../core/pack/pack-art';

/**
 * El sobre REAL de una expansión en pequeño (como el de la apertura): la ilustración de la carta de portada a sangre,
 * logo, tira de foil y bordes dentados como el grande, y el color dominante. Para listas (tienda, cola…). `premium` añade la pastilla PREMIUM.
 */
@Component({
  selector: 'app-pack-thumb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    '[attr.aria-label]': "'Sobre de ' + (name() || data.value()?.name || '') + (premium() ? ', premium' : '')",
    '[attr.data-game]': 'gameId()',
    '[style.--pack-color]': 'color()',
  },
  template: `
    @if (art(); as a) {
      <span class="art" [style.background-image]="'url(&quot;' + a + '&quot;)'"></span>
    }
    <span class="shade"></span>
    <span class="crimp"></span>
    <span class="crimp crimp--bottom"></span>
    @if (premium()) { <span class="premium">PREMIUM</span> }
    @if (data.value()?.logoUrl; as logo) {
      <img class="logo" [src]="logo" alt="" decoding="async" (error)="$any($event.target).style.display = 'none'" />
    } @else {
      <strong class="name">{{ name() || data.value()?.name }}</strong>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      aspect-ratio: 5 / 8.6;
      border-radius: 2px;
      overflow: hidden;
      /* Bordes dentados del sellado, arriba y abajo, como el sobre grande de la apertura. */
      mask:
        conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top / 6px 51% repeat-x,
        conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom / 6px 51% repeat-x;
      background: color-mix(in srgb, var(--pack-color, var(--accent)) 45%, #0a0c12);
      box-shadow:
        inset 0 0 0 1px rgb(255 255 255 / 0.14),
        0 10px 22px rgb(0 0 0 / 0.45);
    }
    .art {
      position: absolute;
      inset: 0;
      background-repeat: no-repeat;
      background-size: 232% auto;
      background-position: 50% 17%;
    }
    :host([data-game='magic']) .art {
      background-position: 50% 22%;
    }
    :host([data-game='yugioh']) .art {
      background-size: 290% auto;
      background-position: 50% 29%;
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(to bottom, rgb(0 0 0 / 0.35), transparent 26%, transparent 58%, rgb(0 0 0 / 0.78));
    }
    .crimp {
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 9%;
      /* Tira de arriba metálica (foil del color del sobre), como el grande. */
      background:
        linear-gradient(112deg, transparent 30%, rgb(255 255 255 / 0.35) 45%, transparent 60%),
        repeating-linear-gradient(90deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 3px),
        linear-gradient(160deg, color-mix(in srgb, var(--pack-color, var(--accent)) 55%, #fff) 0%, var(--pack-color, var(--accent)) 30%,
          color-mix(in srgb, var(--pack-color, var(--accent)) 55%, #000) 60%, var(--pack-color, var(--accent)) 100%);
    }
    .crimp--bottom {
      top: auto;
      bottom: 0;
      height: 6%;
      background:
        repeating-linear-gradient(90deg, rgb(0 0 0 / 0.22) 0 2px, rgb(255 255 255 / 0.12) 2px 4px),
        color-mix(in srgb, var(--pack-color, var(--accent)) 45%, #0a0c12);
    }
    .logo {
      position: absolute;
      left: 12%;
      top: 11%;
      width: 76%;
      max-height: 24%;
      object-fit: contain;
      filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.6));
    }
    .name {
      position: absolute;
      left: 8%;
      right: 8%;
      bottom: 12%;
      font: 700 0.7rem/1.15 var(--font-display);
      text-align: center;
      color: var(--accent);
    }
    /* Con la pastilla PREMIUM abajo, el nombre (si no hay logo) sube para no quedar tapado. */
    .premium ~ .name {
      bottom: 24%;
    }
    .premium {
      position: absolute;
      left: 50%;
      bottom: 11%;
      translate: -50% 0;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--elite);
      color: #2a1e00;
      font: 800 0.55rem var(--font-body);
      letter-spacing: 0.1em;
    }
  `,
})
export class PackThumbComponent {
  private readonly catalog = inject(CatalogService);
  readonly gameId = input.required<GameId>();
  readonly expansionId = input.required<string>();
  readonly name = input<string>('');
  readonly premium = input(false);

  protected readonly data = resource({
    params: () => ({ gameId: this.gameId(), expansionId: this.expansionId() }),
    loader: async ({ params }) => {
      const [exp, cards] = await Promise.all([
        this.catalog.expansion(params.gameId, params.expansionId),
        this.catalog.cards(params.gameId, params.expansionId).catch(() => []),
      ]);
      const adapter = this.catalog.adapter(params.gameId);
      const cover = coverCard(cards, (r) => adapter.rarityTier(r), params.expansionId);
      const art = cover?.imageLarge || cover?.imageSmall || exp?.coverUrl || null;
      const color = cover ? await dominantColor(proxiedImage(cover.imageSmall)).catch(() => null) : null;
      return { name: exp?.name ?? '', logoUrl: exp?.logoUrl ?? '', art, color };
    },
  });
  protected readonly art = computed(() => this.data.value()?.art ?? null);
  protected readonly color = computed(() => this.data.value()?.color ?? this.catalog.game(this.gameId())?.accentColor ?? null);
}
