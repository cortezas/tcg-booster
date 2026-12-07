import { ChangeDetectionStrategy, Component, inject, resource, signal } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { GAMES } from '../../core/data/games';
import { GRADE_WORDS, Grade, SlabLabel, shortGameName, slabName } from '../../core/grading/grading';
import { GameId } from '../../core/models';
import { GradedSlabThumbComponent } from '../../shared/components/graded-slab/graded-slab-thumb.component';
import { GradedSlabComponent } from '../../shared/components/graded-slab/graded-slab.component';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';

const SAMPLES = [
  { label: 'Charizard ex', gameId: 'pokemon' as GameId, expansionId: 'sv03.5', cardId: 'sv03.5-199' },
  { label: 'Luffy', gameId: 'one-piece' as GameId, expansionId: 'EB-02', cardId: 'EB02-061_p1' },
  { label: 'Dark Magician Girl', gameId: 'yugioh' as GameId, expansionId: 'ALIN', cardId: 'ygo-629374' },
  { label: 'Black Lotus', gameId: 'magic' as GameId, expansionId: '2ed', cardId: 'mtg-2ed-233' },
  { label: 'Pikachu (común)', gameId: 'pokemon' as GameId, expansionId: 'sv03.5', cardId: 'sv03.5-025' },
];

const GRADES: Grade[] = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/** Página de pruebas (`/tasacion`): la funda tasada (fase 1 del diseño de Claude Design) con cualquier carta y nota. */
@Component({
  selector: 'app-grading-preview-page',
  imports: [GradedSlabComponent, GradedSlabThumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page preview">
      <header>
        <span class="eyebrow">Pruebas · Bóveda · Tasación</span>
        <h1>La funda tasada</h1>
        <p class="muted">Arrástrala en cualquier eje, usa las flechas del teclado o «Girar». En el móvil se mueve con el giroscopio.</p>
      </header>

      <div class="chip-row" role="radiogroup" aria-label="Carta">
        @for (s of samples; track s.cardId; let i = $index) {
          <button type="button" role="radio" class="chip" [class.active]="sample() === i" [attr.aria-checked]="sample() === i" (click)="sample.set(i)">{{ s.label }}</button>
        }
      </div>
      <div class="chip-row" role="radiogroup" aria-label="Nota">
        @for (n of grades; track n) {
          <button type="button" role="radio" class="chip" [class.active]="grade() === n" [attr.aria-checked]="grade() === n" (click)="grade.set(n)">{{ n }} · {{ words[n] }}</button>
        }
      </div>
      <div class="chip-row">
        <button type="button" class="chip" [class.active]="sealed()" [attr.aria-pressed]="sealed()" (click)="sealed.set(!sealed())">Precintada</button>
        <button type="button" class="chip" [class.active]="exploded()" [attr.aria-pressed]="exploded()" (click)="exploded.set(!exploded())">Despiezada</button>
      </div>

      @if (data.hasValue()) {
        @let d = data.value();
        <div class="stage">
          <app-graded-slab
            [card]="d.card"
            [tier]="d.tier"
            [gameId]="d.gameId"
            [grade]="grade()"
            [label]="d.label"
            [width]="exploded() ? 230 : 300"
            [sealed]="sealed()"
            [exploded]="exploded() ? 1 : 0"
            [startRx]="exploded() ? -14 : 0"
            [startRy]="exploded() ? -40 : 0"
            [still]="exploded()"
          />
        </div>

        <h2>Etiqueta según la nota (quietas)</h2>
        <ul class="row4">
          @for (n of labelGrades; track n) {
            <li>
              <app-graded-slab [card]="d.card" [tier]="d.tier" [gameId]="d.gameId" [grade]="n" [label]="d.label" [width]="180" still [startRx]="4" [startRy]="-14" />
              <p class="small">{{ n }} · {{ words[n] }}</p>
            </li>
          }
        </ul>

        <h2>Miniaturas (rejillas)</h2>
        <ul class="thumbs">
          @for (n of thumbGrades; track n) {
            <li><app-graded-slab-thumb [image]="d.card.imageSmall" [name]="d.label.name" [grade]="n" [tier]="d.tier" foot [sub]="d.label.expansion" /></li>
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
    h2 {
      margin: 12px 0 0;
      font-family: var(--font-display);
      font-size: 1rem;
    }
    header p {
      margin: 0;
    }
    .stage {
      display: flex;
      justify-content: center;
      padding: 12px 0;
      border-radius: var(--radius-lg);
      background: radial-gradient(60% 60% at 50% 45%, var(--bg-elev-2), var(--bg) 72%);
      overflow: hidden;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 16px;
    }
    .row4 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      overflow: hidden;
    }
    .row4 li {
      display: grid;
      justify-items: center;
      gap: 4px;
    }
    .thumbs {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    @media (min-width: 900px) {
      .row4,
      .thumbs {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }
  `,
})
export class GradingPreviewPage {
  private readonly catalog = inject(CatalogService);
  private readonly rarityLabel = new RarityLabelPipe();
  protected readonly samples = SAMPLES;
  protected readonly grades = GRADES;
  protected readonly words = GRADE_WORDS;
  protected readonly labelGrades: Grade[] = [10, 9, 8, 4];
  protected readonly thumbGrades: Grade[] = [10, 9, 7, 3];
  protected readonly sample = signal(0);
  protected readonly grade = signal<Grade>(10);
  protected readonly sealed = signal(false);
  protected readonly exploded = signal(false);

  protected readonly data = resource({
    params: () => SAMPLES[this.sample()],
    loader: async ({ params }) => {
      const [cards, expansion] = await Promise.all([
        this.catalog.cards(params.gameId, params.expansionId),
        this.catalog.expansion(params.gameId, params.expansionId),
      ]);
      const card = cards.find((c) => c.id === params.cardId) ?? cards[cards.length - 1];
      const game = GAMES.find((g) => g.id === params.gameId);
      const label: SlabLabel = {
        name: slabName(card.name),
        game: shortGameName(game?.name ?? ''),
        year: expansion?.releaseDate?.slice(0, 4),
        expansion: expansion?.name ?? params.expansionId,
        number: card.number,
        rarity: this.rarityLabel.transform(card.rarity),
        cert: '00481293',
      };
      return { card, label, gameId: params.gameId, tier: this.catalog.adapter(params.gameId).rarityTier(card.rarity) };
    },
  });

}
