import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

/** Zonas donde sí se permite ampliar con dos dedos (vista "Ampliar" de una carta). */
const PINCH_ALLOWED = '.zoom__scroller';

/**
 * En la app instalada (acceso directo) no hay barra del navegador para deshacer un zoom: al abrir sobres
 * muy rápido, en iPhone se quedaba la pantalla ampliada. El doble toque ya no amplía en ninguna parte
 * (`touch-action: manipulation` en styles.scss); aquí, SOLO en modo app instalada:
 *  - se bloquea el pellizco con dos dedos (salvo en la vista "Ampliar" de una carta), y
 *  - si aun así se queda ampliada, se devuelve a su tamaño (al soltar y al cambiar de pantalla).
 * En el navegador normal no se toca nada: ampliar sigue disponible por accesibilidad.
 */
@Injectable({ providedIn: 'root' })
export class ZoomGuardService {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  start(): void {
    const win = this.doc.defaultView;
    if (!win || !this.isStandalone(win)) return;

    const allowed = (target: EventTarget | null) => target instanceof Element && !!target.closest(PINCH_ALLOWED);
    const onGesture = (e: Event) => {
      if (!allowed(e.target)) e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1 && !allowed(e.target)) e.preventDefault();
    };
    const onTouchEnd = () => {
      if (this.isZoomed(win) && !this.doc.querySelector(PINCH_ALLOWED)) this.resetZoom();
    };
    // gesturestart/gesturechange: pellizco en Safari de iOS.
    this.doc.addEventListener('gesturestart', onGesture, { passive: false });
    this.doc.addEventListener('gesturechange', onGesture, { passive: false });
    this.doc.addEventListener('touchmove', onTouchMove, { passive: false });
    this.doc.addEventListener('touchend', onTouchEnd, { passive: true });

    const sub = this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      if (this.isZoomed(win)) this.resetZoom();
    });

    this.destroyRef.onDestroy(() => {
      this.doc.removeEventListener('gesturestart', onGesture);
      this.doc.removeEventListener('gesturechange', onGesture);
      this.doc.removeEventListener('touchmove', onTouchMove);
      this.doc.removeEventListener('touchend', onTouchEnd);
      sub.unsubscribe();
    });
  }

  private isStandalone(win: Window): boolean {
    const nav = win.navigator as Navigator & { standalone?: boolean };
    return nav.standalone === true || !!win.matchMedia?.('(display-mode: standalone)').matches;
  }

  private isZoomed(win: Window): boolean {
    return (win.visualViewport?.scale ?? 1) > 1.01;
  }

  /** Truco conocido: fijar maximum-scale=1 un instante obliga a iOS a volver a escala 1; luego se restaura. */
  private resetZoom(): void {
    const meta = this.doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const original = meta.content;
    if (original.includes('maximum-scale')) return;
    meta.content = `${original}, maximum-scale=1`;
    setTimeout(() => (meta.content = original), 300);
  }
}
