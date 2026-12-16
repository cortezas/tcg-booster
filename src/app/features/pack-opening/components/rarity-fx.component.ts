import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, signal } from '@angular/core';

import { RarityTier } from '../../../core/models';
import { FxPhase, fxSpec } from './rarity-fx';

/**
 * Capas de efecto de una rareza en un momento (sobre, preaviso, carga, revelado o estela). Se pone DENTRO del
 * contenedor de la carta (posicionado): `layer="back"` antes de la carta y `layer="front"` después. Ocupa la caja de
 * diseño (300×380, la carta en 50,50 de 200×280) y la escala al tamaño real de la carta. Solo `transform` y `opacity`
 * en las partículas; sin canvas. Se quita del DOM al acabar (lo decide quien lo usa).
 */
@Component({
  selector: 'app-rarity-fx',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[attr.data-layer]': 'layer()', '[class.is-box]': 'box()', '[class.is-shaped]': 'shaped()' },
  templateUrl: './rarity-fx.component.html',
  styleUrl: './rarity-fx.component.scss',
})
export class RarityFxComponent {
  readonly tier = input.required<RarityTier>();
  /** Caja de videojuego (no es una carta): los efectos se encogen a la caja y sin las capas con forma de carta. */
  readonly box = input(false);
  /** Carta con su propia forma (Hearthstone, `fit: 'shape'`): sin filo ni contorno rectangular. */
  readonly shaped = input(false);
  readonly phase = input.required<FxPhase>();
  readonly layer = input<'back' | 'front'>('front');

  protected readonly spec = computed(() => fxSpec(this.tier(), this.phase()));
  /** El sobre y el preaviso se repiten; carga, revelado y estela, una vez. */
  protected readonly iterations = computed(() => (this.phase() === 'pack' || this.phase() === 'omen' ? 'infinite' : '1'));
  protected readonly k = signal(1);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const measure = () => this.k.set((el.clientWidth || 300) / 300);
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      destroyRef.onDestroy(() => ro.disconnect());
    });
  }
}
