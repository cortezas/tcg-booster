import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface DropdownOption {
  value: string;
  label: string;
  /** Texto pequeño a la derecha (p. ej. un contador). */
  hint?: string;
}

let nextId = 0;

/**
 * Desplegable propio (sustituye a `<select>`: su lista nativa no se puede pintar y en Windows salía blanca y sin estilo).
 * Botón + lista (`role="listbox"`) en posición fija para que no la recorte una hoja con scroll. Teclado: flechas, Inicio/
 * Fin, Intro/Espacio, Esc y la primera letra. Se cierra al tocar fuera, con Esc o al hacer scroll fuera de la lista.
 */
@Component({
  selector: 'app-dropdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      #trigger
      type="button"
      class="trigger"
      role="combobox"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="listId"
      [attr.aria-label]="label()"
      [disabled]="disabled()"
      (click)="toggle()"
      (keydown)="onTriggerKey($event)"
    >
      <span class="trigger__text">{{ selected()?.label ?? placeholder() }}</span>
      <svg class="trigger__chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    @if (open()) {
      <ul
        #list
        class="list"
        role="listbox"
        [id]="listId"
        [attr.aria-label]="label()"
        [attr.aria-activedescendant]="listId + '-' + active()"
        tabindex="-1"
        [style.top.px]="pos().top"
        [style.left.px]="pos().left"
        [style.min-width.px]="pos().width"
        [style.max-height.px]="pos().maxHeight"
        (keydown)="onListKey($event)"
      >
        @for (o of options(); track o.value; let i = $index) {
          <li
            role="option"
            class="opt"
            [id]="listId + '-' + i"
            [class.is-active]="i === active()"
            [attr.aria-selected]="o.value === value()"
            (mouseenter)="active.set(i)"
            (click)="pick(o)"
          >
            <span class="opt__label">{{ o.label }}</span>
            @if (o.hint) { <span class="opt__hint num">{{ o.hint }}</span> }
            @if (o.value === value()) {
              <svg class="opt__check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>
            }
          </li>
        }
      </ul>
    }
  `,
  styleUrl: './dropdown.component.scss',
})
export class DropdownComponent {
  readonly options = input.required<readonly DropdownOption[]>();
  readonly value = input<string | null>(null);
  /** Nombre accesible (lo que se elige: "Juego", "Ordenar por"…). */
  readonly label = input.required<string>();
  readonly placeholder = input('Elegir…');
  readonly disabled = input(false);
  readonly changed = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly list = viewChild<ElementRef<HTMLUListElement>>('list');
  protected readonly listId = `dd-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected readonly pos = signal({ top: 0, left: 0, width: 0, maxHeight: 320 });
  protected readonly selected = computed(() => this.options().find((o) => o.value === this.value()) ?? null);

  protected toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  private show(): void {
    const r = this.trigger().nativeElement.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 200 && above > below;
    const maxHeight = Math.min(320, Math.max(140, up ? above : below));
    const left = Math.min(r.left, window.innerWidth - Math.max(r.width, 200) - 8);
    this.pos.set({ top: up ? r.top - 6 - Math.min(maxHeight, this.options().length * 44 + 8) : r.bottom + 6, left: Math.max(8, left), width: r.width, maxHeight });
    this.active.set(Math.max(0, this.options().findIndex((o) => o.value === this.value())));
    this.open.set(true);
    setTimeout(() => {
      const list = this.list()?.nativeElement;
      list?.focus();
      list?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
    });
  }

  private close(focus = true): void {
    this.open.set(false);
    if (focus) this.trigger().nativeElement.focus();
  }

  protected pick(o: DropdownOption): void {
    if (o.value !== this.value()) this.changed.emit(o.value);
    this.close();
  }

  protected onTriggerKey(e: KeyboardEvent): void {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key) && !this.open()) {
      e.preventDefault();
      this.show();
    }
  }

  protected onListKey(e: KeyboardEvent): void {
    const n = this.options().length;
    const move = (i: number) => {
      this.active.set((i + n) % n);
      this.list()?.nativeElement.querySelector(`#${this.listId}-${this.active()}`)?.scrollIntoView({ block: 'nearest' });
    };
    switch (e.key) {
      case 'ArrowDown':
        move(this.active() + 1);
        break;
      case 'ArrowUp':
        move(this.active() - 1);
        break;
      case 'Home':
        move(0);
        break;
      case 'End':
        move(n - 1);
        break;
      case 'Enter':
      case ' ':
        this.pick(this.options()[this.active()]);
        break;
      case 'Escape':
      case 'Tab':
        this.close(e.key === 'Escape');
        if (e.key === 'Tab') return;
        break;
      default:
        if (e.key.length === 1) {
          const k = e.key.toLowerCase();
          const start = this.active() + 1;
          const order = [...this.options().keys()].map((i) => (start + i) % n);
          const hit = order.find((i) => this.options()[i].label.toLowerCase().startsWith(k));
          if (hit !== undefined) move(hit);
        }
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  @HostListener('document:pointerdown', ['$event'])
  protected onDocDown(e: PointerEvent): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.close(false);
  }

  /** Con la lista en posición fija, si se mueve la página se cierra (no se queda flotando en otro sitio). */
  @HostListener('window:scroll', ['$event'])
  @HostListener('window:resize')
  protected onScroll(e?: Event): void {
    if (!this.open()) return;
    if (e && this.list()?.nativeElement.contains(e.target as Node)) return;
    this.close(false);
  }
}
