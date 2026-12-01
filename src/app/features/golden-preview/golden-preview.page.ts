import { ChangeDetectionStrategy, Component, inject, resource, signal } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { GameId } from '../../core/models';
import { GoldStyle, HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';

/** Cartas de muestra para comparar (una de Riftbound y una SIR de Pokémon). */
const SAMPLES = [
  { label: 'Jinx (Riftbound)', gameId: 'riftbound' as GameId, expansionId: 'OGN', cardId: 'rb-652803' },
  { label: 'Charizard ex (151)', gameId: 'pokemon' as GameId, expansionId: 'sv03.5', cardId: 'sv03.5-199' },
];

const STYLES: { id: GoldStyle | 'none'; name: string; desc: string }[] = [
  { id: 'none', name: 'Normal', desc: 'La carta tal cual, para comparar.' },
  { id: 'gold', name: 'Oro', desc: 'Tinte de oro viejo, marco grabado y sello con estrella.' },
  { id: 'noir', name: 'Blanco y negro', desc: 'Grises con mucho contraste, laca negra y filo de plata.' },
  { id: 'chrome', name: 'Cromada', desc: 'Espejo de cromo frío con reflejos rosa y cian.' },
  { id: 'smoke', name: 'Humo', desc: 'Apagada, viñeta violeta y humo que sube.' },
];

/** Página de pruebas (`/doradas`): la versión fundida de una carta en cada diseño, para elegir uno. */
@Component({
  selector: 'app-golden-preview-page',
  imports: [HoloCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page preview">
      <header>
        <span class="eyebrow">Pruebas</span>
        <h1>Versión fundida · diseños</h1>
        <p class="muted">Así quedaría una carta al fundir 10 copias. Pasa el ratón o el dedo por encima para ver el brillo.</p>
      </header>
      <div class="chip-row" role="radiogroup" aria-label="Carta de muestra">
        @for (s of samples; track s.cardId; let i = $index) {
          <button type="button" role="radio" class="chip" [class.active]="sample() === i" [attr.aria-checked]="sample() === i" (click)="sample.set(i)">
            {{ s.label }}
          </button>
        }
      </div>
      @if (card.value(); as c) {
        <ul class="grid">
          @for (st of styles; track st.id) {
            <li class="item">
              <app-holo-card
                class="card"
                [card]="c.card"
                [tier]="c.tier"
                [golden]="st.id !== 'none'"
                [goldStyle]="st.id === 'none' ? 'gold' : st.id"
                highRes
                touchTilt
              />
              <h2>{{ st.name }}</h2>
              <p class="muted small">{{ st.desc }}</p>
            </li>
          }
        </ul>
      } @else {
        <p class="muted">Cargando carta…</p>
      }
    </section>
  `,
  styles: `
    .preview {
      display: grid;
      gap: 16px;
    }
    h1 {
      margin: 4px 0;
      font-family: var(--font-display);
      font-size: clamp(1.4rem, 5vw, 2rem);
    }
    header p {
      margin: 0;
    }
    .grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 22px 16px;
    }
    @media (min-width: 900px) {
      .grid {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }
    }
    .item {
      display: grid;
      gap: 6px;
      align-content: start;
    }
    .card {
      display: block;
      width: 100%;
      aspect-ratio: 63 / 88;
    }
    h2 {
      margin: 8px 0 0;
      font-family: var(--font-display);
      font-size: 1rem;
    }
    .item p {
      margin: 0;
    }
  `,
})
export class GoldenPreviewPage {
  private readonly catalog = inject(CatalogService);
  protected readonly samples = SAMPLES;
  protected readonly styles = STYLES;
  protected readonly sample = signal(0);

  protected readonly card = resource({
    params: () => SAMPLES[this.sample()],
    loader: async ({ params }) => {
      const cards = await this.catalog.cards(params.gameId, params.expansionId);
      const card = cards.find((c) => c.id === params.cardId) ?? cards[cards.length - 1];
      return { card, tier: this.catalog.adapter(params.gameId).rarityTier(card.rarity) };
    },
  });
}
