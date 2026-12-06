import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, resource, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CollectionService } from '../../core/collection/collection.service';
import { CS2_RARITY_ORDER, cs2RarityKey } from '../../core/data/adapters/cs2/cs2-rarities';
import { CatalogService } from '../../core/data/catalog.service';
import { boostReason } from '../../core/economy/daily';
import { DAILY_PACK_LIMIT } from '../../core/economy/limits';
import { WEARS } from '../../core/pack/cs2-wear';
import { boostRule } from '../../core/pack/pack-boost';
import { resolvePackConfig } from '../../core/pack/pack-config.resolver';
import { boostOdds, packOdds } from '../../core/pack/pack-odds';
import { CajaArtComponent } from '../../shared/components/cs2/caja-art.component';
import { SkinCardComponent } from '../../shared/components/cs2/skin-card.component';

const SPECIAL = 'Excepcional';
/** Colores de los tramos de desgaste (de nuevo a deplorable) y su peso en la barra. */
const WEAR_BAR = [
  { c: '#EEF0F6', f: 7 },
  { c: '#C3C8D6', f: 8 },
  { c: '#8C93A8', f: 23 },
  { c: '#5E6579', f: 7 },
  { c: '#3A4055', f: 55 },
];

const pct = (p: number) =>
  `${(p * 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
const dateEs = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
};

/**
 * Página de una caja de armas (diseños `docs/diseno-cajas/project/Main` y `CajaEscritorio`): la caja, lo que llevas,
 * los botones de abrir (gratis, cuentan para el límite diario como cualquier sobre), las probabilidades con lo que
 * te falta y el ×2, StatTrak™ y desgaste, y el contenido de mejor a peor. En móvil una columna; en ordenador, dos.
 */
@Component({
  selector: 'app-caja-page',
  imports: [RouterLink, CajaArtComponent, SkinCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page caja">
      <nav class="crumbs" aria-label="Migas de pan">
        <a routerLink="/">Juegos</a><span aria-hidden="true">/</span><a routerLink="/cs2">Cajas de armas</a><span aria-hidden="true">/</span>
        <span>{{ exp()?.name ?? '…' }}</span>
      </nav>
      <header class="head">
        <a class="back" routerLink="/cs2" aria-label="Volver a las cajas">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </a>
        <div>
          <h1>{{ exp()?.name ?? 'Caja' }}</h1>
          <p class="sub">Cajas de armas · {{ cases().length || 42 }} cajas@if (casesDone(); as n) { · has completado {{ n }}}</p>
        </div>
      </header>

      <div class="picker">
        <button type="button" class="nav prev" aria-label="Cajas anteriores" (click)="scrollPicker(-1)">‹</button>
        <ul class="strip" #strip>
          @for (c of cases(); track c.id) {
            <li>
              <a
                class="pick"
                [routerLink]="['/cs2', c.id]"
                [class.active]="c.id === expansionId()"
                [attr.aria-current]="c.id === expansionId() ? 'page' : null"
                [attr.aria-label]="c.name + ', ' + c.state"
              >
                <app-caja-art [name]="c.name" [image]="c.image" [width]="72" [glow]="false" />
                <span class="pname">{{ c.short }}</span>
                <span class="pbar"><span [style.width.%]="c.pct"></span></span>
                <span class="pstate" [class.done]="c.done">{{ c.state }}</span>
              </a>
            </li>
          }
        </ul>
        <button type="button" class="nav next" aria-label="Cajas siguientes" (click)="scrollPicker(1)">›</button>
        <a class="all" routerLink="/cs2">Ver todas</a>
      </div>

      @if (view(); as v) {
        <div class="layout">
          <div class="side">
            <div class="card-hero">
            <div class="hero">
              <span class="halo" aria-hidden="true"></span>
              <app-caja-art class="float" [name]="v.exp.name" [image]="v.exp.coverUrl" [width]="heroWidth" [zoom]="1.55" color="#ff9f43" [eager]="true" />
              <span class="eyebrow">Caja de armas · {{ v.skins.length }} skins + ★</span>
              <h2 class="name">{{ v.exp.name }}</h2>
              @if (v.done) {
                <span class="pill-done">✓ Colección completa</span>
              }
            </div>

            <dl class="facts">
              <div><dt>Salió el</dt><dd class="mono">{{ v.released }}</dd></div>
              <div><dt>Has sacado</dt><dd class="mono">{{ v.items }}</dd></div>
              <div><dt>Coste</dt><dd class="mono free">Gratis</dd></div>
            </dl>

            <div class="coll">
              <div class="coll-head">
                <span class="dim">Colección</span>
                <span class="mono">{{ v.owned }}<span class="faint">/{{ v.skins.length }}</span> · {{ v.pct }} %</span>
              </div>
              <div class="segs" role="img" [attr.aria-label]="'Tienes ' + v.owned + ' de ' + v.skins.length + ' skins'">
                @for (s of v.segs; track $index) {
                  <span [style.flex]="s.f" [style.background]="s.c"></span>
                }
              </div>
              <div class="coll-foot dim">
                <span>{{ v.missText }}</span><span>★ excepcionales: <span class="mono strong">{{ v.specialOwned }}</span></span>
              </div>
            </div>
          </div>

            <div class="actions">
              <a class="btn btn--primary open1" [routerLink]="['/cs2', v.exp.id, 'open']">Abrir caja</a>
              <a class="btn btn--ghost open10" [routerLink]="['/cs2', v.exp.id, 'open']" [queryParams]="{ sobres: 10 }">Abrir 10</a>
            </div>
            <p class="limit dim">
              Las cajas son gratis: cuentan como sobres para el límite de hoy@if (left() !== null) { (te quedan {{ left()!.toLocaleString('es-ES') }})}.
            </p>

            @if (boost.value(); as why) {
              <div class="event" role="note">
                <span class="x2 mono" aria-hidden="true">×2</span>
                <div>
                  <strong>Evento ×2 · Segunda oportunidad</strong>
                  <span>Si te sale Grado militar, la caja vuelve a tirar una vez. ({{ why }})</span>
                </div>
              </div>
            }

            <section class="odds" aria-labelledby="odds-h">
              <div class="sec-head">
                <h3 id="odds-h">Probabilidades</h3>
                @if (boost.value()) {
                  <span class="dim">Normal → con ×2</span>
                }
              </div>
              <ul>
                @for (o of v.odds; track o.rarity) {
                  <li [attr.data-cs]="o.key">
                    <span class="dot" aria-hidden="true"></span>
                    <div class="otext">
                      <strong>{{ o.rarity }}</strong>
                      <span class="dim" [class.full]="o.full">{{ o.sub }}</span>
                      <span class="obar"><span [style.width.%]="o.w"></span></span>
                    </div>
                    <span class="op mono">
                      @if (o.old) {
                        <s>{{ o.old }}</s>
                      }
                      {{ o.now }}
                    </span>
                  </li>
                }
              </ul>
            </section>
          </div>

          <div class="main">
            <section class="content" aria-labelledby="content-h">
              <div class="sec-head">
                <h3 id="content-h">Contenido de la caja</h3>
              </div>
              <p class="dim">{{ v.contSub }}</p>
              <div class="chips" aria-hidden="true">
                @for (r of v.rarityChips; track r.rarity) {
                  <span class="rchip" [attr.data-cs]="r.key"><span class="dot"></span>{{ r.rarity }} · {{ r.n }}</span>
                }
              </div>
              <div class="grid">
                @for (s of v.skins; track s.card.id) {
                  <app-skin-card [card]="s.card" [have]="s.have" [stattrak]="s.st" />
                }
                <app-skin-card [special]="true" [have]="v.specialOwned > 0" [sub]="v.specialSub" />
              </div>
            </section>

            <section class="stwear" aria-label="StatTrak y desgaste">
              <div class="st-note">
                <span class="st-tag mono">ST™</span>
                <p>
                  <strong>StatTrak™ · 10 %.</strong> Cualquier objeto puede salir con contador de bajas (menos los guantes). Es
                  el holo inverso de las cajas.
                  @if (v.stOwned) {
                    <span class="dim"> Tienes {{ v.stOwned }} de esta caja.</span>
                  }
                </p>
              </div>
              <div class="wear">
                <h3>Desgaste</h3>
                <div class="wbar" aria-hidden="true">
                  @for (w of wearBar; track $index) {
                    <span [style.flex]="w.f" [style.background]="w.c"></span>
                  }
                </div>
                <ul class="wlegend">
                  @for (w of wears; track w.code; let i = $index) {
                    <li>
                      <span class="sw" [style.background]="wearBar[i].c"></span>
                      <span class="mono">{{ w.code }}</span> {{ w.label }}
                      <span class="dim mono">{{ w.range }}</span>
                    </li>
                  }
                </ul>
              </div>
            </section>
          </div>
        </div>
      } @else if (data.error()) {
        <p class="empty-state">No se ha podido cargar la caja.</p>
      } @else {
        <div class="skeleton hero-sk"></div>
      }
    </section>
  `,
  styleUrl: './caja.page.scss',
})
export class CajaPage {
  private readonly catalog = inject(CatalogService);
  private readonly collection = inject(CollectionService);

  readonly expansionId = input.required<string>();

  /** La caja, grande: todo el ancho de la tarjeta (la foto de Steam trae mucho margen transparente). */
  protected readonly heroWidth =
    typeof window === 'undefined' ? 300 : window.innerWidth >= 960 ? 344 : Math.min(340, Math.max(240, window.innerWidth - 64));
  protected readonly wearBar = WEAR_BAR;
  protected readonly wears = WEARS.map((w) => ({
    ...w,
    range: `${w.min.toFixed(2).replace('.', ',')}-${w.max.toFixed(2).replace('.', ',')}`,
  }));

  private readonly strip = viewChild<ElementRef<HTMLElement>>('strip');

  protected readonly expansions = resource({
    loader: () => this.catalog.expansions('cs2'),
  });

  protected readonly exp = computed(() =>
    this.expansions.hasValue() ? this.expansions.value().find((e) => e.id === this.expansionId()) : undefined,
  );

  protected readonly data = resource({
    params: () => ({ id: this.expansionId() }),
    loader: async ({ params }) => {
      const [exp, cards] = await Promise.all([this.catalog.expansion('cs2', params.id), this.catalog.cards('cs2', params.id)]);
      if (!exp) throw new Error('Caja desconocida');
      return { exp, cards };
    },
  });

  protected readonly boost = resource({
    params: () => ({ id: this.expansionId() }),
    loader: async ({ params }) =>
      boostReason(this.catalog.games, 'cs2', params.id, await this.catalog.expansions('cs2').catch(() => [])),
  });

  /** Sobres (cajas) que quedan hoy; null mientras se lee. */
  protected readonly leftRes = resource({ loader: () => this.collection.packsLeftToday() });
  protected readonly left = computed(() => {
    const n = this.collection.packsToday();
    if (n !== null) return Math.max(0, DAILY_PACK_LIMIT - n);
    return this.leftRes.hasValue() ? this.leftRes.value() : null;
  });

  /** Progreso de cada caja en el selector: solo se cargan las cajas en las que tienes algo. */
  private readonly progress = resource({
    params: () => ({ owned: [...this.collection.uniqueByExpansion().entries()] }),
    loader: async ({ params }) => {
      const cs2 = new Set(this.expansions.hasValue() ? this.expansions.value().map((e) => e.id) : []);
      const entries = this.collection.entries();
      const out = new Map<string, { have: number; total: number }>();
      await Promise.all(
        params.owned
          .filter(([id, n]) => n > 0 && (cs2.size === 0 || cs2.has(id)))
          .map(async ([id]) => {
            const cards = await this.catalog.cards('cs2', id).catch(() => []);
            const skins = cards.filter((c) => c.rarity !== SPECIAL);
            if (!skins.length) return;
            out.set(id, { have: skins.filter((c) => entries.has(c.id)).length, total: skins.length });
          }),
      );
      return out;
    },
  });

  protected readonly cases = computed(() => {
    if (!this.expansions.hasValue()) return [];
    const prog = this.progress.hasValue() ? this.progress.value() : new Map<string, { have: number; total: number }>();
    return this.expansions.value().map((e) => {
      const p = prog.get(e.id);
      const done = !!p && p.have === p.total;
      return {
        id: e.id,
        name: e.name,
        short: e.name.replace(/\s*Weapon Case$|\s*Case$/i, ''),
        image: e.coverUrl,
        pct: p ? Math.round((p.have / p.total) * 100) : 0,
        done,
        state: !p ? 'Sin abrir' : done ? '✓ completa' : `${p.have}/${p.total}`,
      };
    });
  });

  protected readonly casesDone = computed(() => this.cases().filter((c) => c.done).length);

  protected readonly view = computed(() => {
    if (!this.data.hasValue()) return null;
    const { exp, cards } = this.data.value();
    const entries = this.collection.entries();
    const skins = cards
      .filter((c) => c.rarity !== SPECIAL)
      .map((card) => {
        const e = entries.get(card.id);
        return { card, have: !!e, st: (e?.reverseCount ?? 0) > 0 };
      });
    const specials = cards.filter((c) => c.rarity === SPECIAL);
    const specialOwned = specials.filter((c) => entries.has(c.id)).length;
    const owned = skins.filter((s) => s.have).length;
    let items = 0;
    let stOwned = 0;
    for (const c of cards) {
      const e = entries.get(c.id);
      if (!e) continue;
      items += e.count;
      if ((e.reverseCount ?? 0) > 0) stOwned++;
    }

    const byRarity = (r: string) => skins.filter((s) => s.card.rarity === r);
    const order = CS2_RARITY_ORDER.filter((r) => r !== SPECIAL);
    const segs: { f: number; c: string }[] = order
      .map((r) => ({ f: byRarity(r).filter((s) => s.have).length, c: `var(--tier-cs-${cs2RarityKey(r)})` }))
      .filter((s) => s.f > 0);
    if (owned < skins.length) segs.push({ f: skins.length - owned, c: '#232838' });

    // Probabilidades: las de la apertura (mismos pesos), con el ×2 si toca.
    const adapter = this.catalog.adapter('cs2');
    const config = resolvePackConfig(adapter.packConfigs, exp);
    const base = packOdds(config, cards, (r) => adapter.rarityTier(r));
    const boosted = this.boost.value() ? boostOdds(base, boostRule('cs2')) : null;
    const pOf = (odds: typeof base, r: string) => odds.byRarity.find((o) => o.rarity === r)?.p ?? 0;
    const odds = CS2_RARITY_ORDER.filter((r) => r === SPECIAL ? specials.length : byRarity(r).length).map((r) => {
      const now = pOf(boosted ?? base, r);
      const old = boosted ? pct(pOf(base, r)) : null;
      if (r === SPECIAL) {
        return {
          rarity: r,
          key: 'rare-special',
          sub: specialOwned ? `Tienes ${specialOwned} · cuchillos y guantes` : 'Cuchillos y guantes · sin conseguir',
          w: specialOwned ? Math.max(4, Math.round((specialOwned / specials.length) * 100)) : 0,
          full: false,
          now: pct(now),
          old,
        };
      }
      const list = byRarity(r);
      const o = list.filter((s) => s.have).length;
      return {
        rarity: r,
        key: cs2RarityKey(r),
        sub: o === list.length ? `Completa · ${list.length} de ${list.length}` : `Te faltan ${list.length - o} de ${list.length}`,
        w: Math.round((o / list.length) * 100),
        full: o === list.length,
        now: pct(now),
        old,
      };
    });

    const done = owned === skins.length;
    const pSpecial = pOf(boosted ?? base, SPECIAL);
    return {
      exp,
      skins,
      owned,
      done,
      items,
      stOwned,
      specialOwned,
      specialSub: specialOwned
        ? `${specialOwned} de ${specials.length} · cuchillo o guante`
        : `Cuchillo o guante · ${pct(pSpecial)}`,
      pct: Math.round((owned / Math.max(1, skins.length)) * 100),
      released: dateEs(exp.releaseDate),
      segs,
      odds,
      missText: done ? 'Las tienes todas' : owned === 0 ? 'Aún no tienes ninguna' : `Te faltan ${skins.length - owned}`,
      contSub: done
        ? 'Las tienes todas. Lo que salga ahora irá a repetidas.'
        : owned === 0
          ? 'De mejor a peor. Aún no tienes ninguna: las que saques se marcarán aquí.'
          : 'De mejor a peor. Las que te faltan salen en gris.',
      rarityChips: order
        .map((r) => ({ rarity: r, key: cs2RarityKey(r), n: byRarity(r).length }))
        .filter((r) => r.n > 0),
    };
  });

  constructor() {
    // La caja elegida, centrada en el selector.
    afterRenderEffect(() => {
      const id = this.expansionId();
      const el = this.strip()?.nativeElement;
      if (!el || !this.cases().length) return;
      const active = el.querySelector<HTMLElement>('.pick.active');
      if (!active || active.dataset['centered'] === id) return;
      active.dataset['centered'] = id;
      el.scrollTo({ left: active.offsetLeft - el.clientWidth / 2 + active.clientWidth / 2, behavior: 'instant' as ScrollBehavior });
    });
  }

  protected scrollPicker(dir: 1 | -1): void {
    const el = this.strip()?.nativeElement;
    el?.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  }
}
