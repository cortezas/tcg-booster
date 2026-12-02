import { DOCUMENT, Injectable, inject } from '@angular/core';

/**
 * Con ratón, la rueda vertical no mueve las filas que solo se desplazan en horizontal (chips, estantes, pestañas):
 * aquí se traduce a scroll horizontal mientras a esa fila le quede recorrido; al llegar al final sigue la página.
 * Un solo listener en el documento para toda la app (las filas ocultan su barra con `scrollbar-width: none`).
 */
@Injectable({ providedIn: 'root' })
export class WheelScrollService {
  private readonly doc = inject(DOCUMENT);
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    this.doc.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
  }

  private onWheel(e: WheelEvent): void {
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || e.deltaY === 0) return;
    const win = this.doc.defaultView;
    if (!win) return;
    let el = e.target instanceof Element ? e.target : null;
    while (el && el !== this.doc.body) {
      if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1) {
        const st = win.getComputedStyle(el);
        const scrollsX = st.overflowX === 'auto' || st.overflowX === 'scroll';
        const scrollsY = (st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
        if (scrollsX && !scrollsY) {
          const max = el.scrollWidth - el.clientWidth;
          const canMove = e.deltaY > 0 ? el.scrollLeft < max - 1 : el.scrollLeft > 1;
          if (!canMove) return;
          e.preventDefault();
          const step = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * el.clientWidth : e.deltaY;
          el.scrollLeft += step;
          return;
        }
        if (scrollsY) return;
      }
      el = el.parentElement;
    }
  }
}
