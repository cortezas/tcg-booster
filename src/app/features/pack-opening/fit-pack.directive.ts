import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

/** Ancho del sobre: el de siempre (hasta 260 px), sin bajar de este para que su texto se lea. */
const MIN_W = 200;
const MAX_W = 260;
/** Alto / ancho del sobre (aspect-ratio 5 / 8.6). */
const RATIO = 8.6 / 5;

/**
 * Ajusta el sobre cerrado al hueco que de verdad queda en la pantalla (pone `--pack-w`), para que quepa sin scroll y
 * sin dejar un hueco enorme debajo. Mide en vez de restar una cuenta fija: los avisos y selectores de encima cambian
 * (expansión del día, sobres del pase, cola de sobres…).
 */
@Directive({ selector: '[appFitPack]' })
export class FitPackDirective {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      let raf = 0;
      const schedule = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => fit(el));
      };
      const ro = new ResizeObserver(schedule);
      ro.observe(el);
      // El escenario cambia de alto cuando cambia lo que tiene encima dentro de la página.
      const stage = el.closest('.stage');
      if (stage) ro.observe(stage);
      // …y el documento, cuando un aviso de encima de la página (fuera de ella) sale o se va.
      ro.observe(document.body);
      addEventListener('resize', schedule);
      destroyRef.onDestroy(() => {
        ro.disconnect();
        removeEventListener('resize', schedule);
        cancelAnimationFrame(raf);
      });
    });
  }
}

function fit(desk: HTMLElement): void {
  const pack = desk.querySelector<HTMLElement>('.pack');
  const stage = desk.closest<HTMLElement>('.stage');
  const page = desk.closest<HTMLElement>('.opening');
  if (!pack || !stage || !page) return;
  const st = getComputedStyle(stage);
  // Todo lo que no es el contenido del escenario: cabecera, márgenes de la página y del escenario, avisos de encima.
  const around = page.offsetHeight - stage.offsetHeight + parseFloat(st.paddingTop) + parseFloat(st.paddingBottom);
  const top = page.getBoundingClientRect().top + scrollY;
  const free = innerHeight - top - around - desk.offsetHeight;
  const cur = pack.offsetWidth;
  const maxW = Math.min(MAX_W, innerWidth * 0.64);
  const w = Math.max(MIN_W, Math.min(maxW, cur + free / RATIO));
  if (Math.abs(w - cur) > 1) desk.style.setProperty('--pack-w', `${Math.floor(w)}px`);
}
