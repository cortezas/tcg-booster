import { ChangeDetectionStrategy, Component, computed, inject, resource, signal } from '@angular/core';

import { CatalogService } from '../../core/data/catalog.service';
import { Card, RARITY_TIER_ORDER, RarityTier, tierScore } from '../../core/models';
import { CardSpreadComponent, SpreadCard } from '../../shared/components/card-spread/card-spread.component';
import { HoloCardComponent } from '../../shared/components/holo-card/holo-card.component';
import { TradeBalanceComponent } from '../../shared/components/trade-balance/trade-balance.component';
import { StageTiltDirective } from '../../shared/directives/stage-tilt.directive';
import { RarityLabelPipe } from '../../shared/pipes/rarity-label.pipe';
import { ToastIcon, ToastService } from '../../shared/services/toast.service';
import { Trade, lineFrom } from '../../core/social/trade.service';
import { TradesInboxComponent } from '../social/trades-inbox.component';
import { DuelsTabComponent } from '../social/duels-tab.component';
import { DuelRevealComponent } from '../pack-opening/components/duel-reveal.component';
import { DuelCard } from '../pack-opening/duel-pairs';
import { Duel } from '../../core/social/extras.service';
import { PulledCardRecord } from '../../core/models';
import { duelScore } from '../social/duels';
import { CRAFT_COST } from '../../core/economy/dust';
import { DustBoxComponent } from '../../shared/components/market/dust-box.component';
import { ListingCardComponent } from '../../shared/components/market/listing-card.component';
import { MarketShelfComponent, ShelfTab } from '../../shared/components/market/market-shelf.component';
import { ListingView, dealIds } from '../../shared/components/market/market';
import { GroupHeaderComponent } from '../../shared/components/trade-pick/group-header.component';
import { PickCardComponent } from '../../shared/components/trade-pick/pick-card.component';
import { TradeItem } from '../../shared/components/trade-pick/trade-item';
import { MesaSide, TradeMesaComponent } from '../../shared/components/trade-pick/trade-mesa.component';
import { TradeTrayComponent } from '../../shared/components/trade-pick/trade-tray.component';

/**
 * Página de pruebas (rediseño fase 12, sin entrada en el menú): todas las piezas compartidas de la ficha, el buscador,
 * los cambios y los duelos, con cartas reales de 151. No guarda nada.
 */
@Component({
  selector: 'app-pieces-preview-page',
  imports: [HoloCardComponent, CardSpreadComponent, TradeBalanceComponent, StageTiltDirective, RarityLabelPipe, TradesInboxComponent, DuelsTabComponent, DuelRevealComponent, DustBoxComponent, ListingCardComponent, MarketShelfComponent, GroupHeaderComponent, PickCardComponent, TradeMesaComponent, TradeTrayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page pieces">
      <header>
        <span class="eyebrow">Rediseño · fase 12</span>
        <h1 class="display">Piezas compartidas</h1>
        <p class="muted">Página de pruebas: cartas reales de 151, nada se guarda.</p>
      </header>

      @if (cards.isLoading()) {
        <div class="row">
          @for (i of [1, 2, 3, 4, 5, 6]; track i) { <span class="skeleton sk-card"></span> }
        </div>
      } @else if (cards.error()) {
        <div class="empty-state"><p>No se pudieron cargar las cartas.</p><button type="button" class="btn btn--ghost" (click)="cards.reload()">Reintentar</button></div>
      } @else if (cards.value(); as list) {
        <h2 class="eyebrow">Carta por rareza</h2>
        <div class="row">
          @for (c of list; track c.card.id) {
            <figure>
              <app-holo-card [card]="c.card" [tier]="c.tier" />
              <figcaption><span class="rarity-pill" [attr.data-tier]="c.tier">{{ c.card.rarity | rarityLabel }}</span></figcaption>
            </figure>
          }
        </div>

        <h2 class="eyebrow">Fundida ★ / ★★ / ★★★, te falta, la tengo y copias</h2>
        <div class="row">
          @for (s of [1, 2, 3]; track s) {
            <figure>
              <app-holo-card [card]="best().card" [tier]="best().tier" [golden]="s" />
              <figcaption class="muted small">{{ ['', 'Fundida', 'Forjada', 'Ascendida'][s] }}</figcaption>
            </figure>
          }
          <figure>
            <div class="mini">
              <app-holo-card [card]="best().card" [tier]="best().tier" missing [interactive]="false" />
              <span class="missing-tag">Te falta</span>
            </div>
            <figcaption class="muted small">Te falta</figcaption>
          </figure>
          <figure>
            <div class="mini">
              <app-holo-card [card]="list[2].card" [tier]="list[2].tier" [interactive]="false" />
              <span class="own-mark" aria-label="La tienes"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
              <span class="qty-tag">×4</span>
            </div>
            <figcaption class="muted small">La tengo · ×4</figcaption>
          </figure>
        </div>

        <h2 class="eyebrow">Escenario con inclinación (ratón; giroscopio si hay permiso)</h2>
        <div class="stage" [attr.data-tier]="best().tier">
          <div class="stage__persp">
            <div class="stage__card" appStageTilt>
              <app-holo-card [card]="best().card" [tier]="best().tier" [golden]="stageStars()" highRes [interactive]="false" />
              <span class="stage__glare" aria-hidden="true"></span>
            </div>
          </div>
          <div class="stage__shadow" aria-hidden="true"></div>
        </div>
        <div class="segment" role="radiogroup" aria-label="Nivel de la carta del escenario">
          @for (s of [0, 1, 2, 3]; track s) {
            <button type="button" role="radio" class="segment__b" [class.on]="stageStars() === s" [attr.aria-checked]="stageStars() === s" (click)="stageStars.set(s)">
              {{ s === 0 ? 'Normal' : '★'.repeat(s) }}
            </button>
          }
        </div>

        <h2 class="eyebrow">Abanicos de 1, 2, 3 y 5</h2>
        <div class="row fans">
          @for (n of [1, 2, 3, 5]; track n) {
            <app-card-spread [cards]="spread().slice(0, n)" [cardWidth]="n === 5 ? 74 : 92" />
          }
          <app-card-spread [cards]="faceDown()" [cardWidth]="74" />
        </div>
      }

      <h2 class="eyebrow">Balance del cambio</h2>
      <div class="grid2">
        <div class="panel"><app-trade-balance [give]="250" [get]="0" /></div>
        <div class="panel"><app-trade-balance [give]="4000" [get]="3600" asker="dani" /></div>
        <div class="panel"><app-trade-balance [give]="4000" [get]="7000" /></div>
        <div class="panel"><app-trade-balance [give]="250" [get]="8000" /></div>
      </div>

      <h2 class="eyebrow">Medallas, anillo, cifras y segmento</h2>
      <div class="row center">
        <span class="medal">★★</span>
        <span class="medal medal--silver">D</span>
        <span class="medal medal--off">★</span>
        <span class="progress-ring" style="--p: 68"><span>68%</span></span>
        <div class="stat-kpi"><b>23</b><span>Victorias</span></div>
        <div class="stat-kpi dim"><b>11</b><span>Derrotas</span></div>
      </div>
      <div class="segment" role="radiogroup" aria-label="Filtro de ejemplo">
        @for (f of filters; track f.id) {
          <button type="button" role="radio" class="segment__b" [class.on]="filter() === f.id" [attr.aria-checked]="filter() === f.id" (click)="filter.set(f.id)">
            {{ f.label }} <span class="n">{{ f.n }}</span>
          </button>
        }
      </div>

      <h2 class="eyebrow">Botones, insignias y barras</h2>
      <div class="row center">
        <button type="button" class="btn btn--gold">Fundir 26 para ★★★</button>
        <button type="button" class="btn btn--primary">Aceptar cambio</button>
        <button type="button" class="btn btn--ghost">Rechazar</button>
        <button type="button" class="btn btn--line-danger">Cancelar</button>
        <span class="badge badge--ok">Victoria</span>
        <span class="badge badge--ko">Derrota</span>
        <span class="badge badge--gold">★★ Forjada</span>
        <span class="cnt">3</span>
        <span class="pulse-dot"></span>
        <span class="res res--w">GANAS</span>
        <span class="res res--t">EMPATE</span>
        <span class="res res--l">PIERDES</span>
      </div>
      <div class="bars">
        <div class="meter meter--gold"><i style="width: 70%"></i></div>
        <div class="meter meter--dust meter--thin"><i style="width: 40%"></i></div>
        <div class="meter"><i style="width: 55%"></i></div>
      </div>

      <h2 class="eyebrow">Cambios (de prueba: no toca nada)</h2>
      <div class="row center">
        <button type="button" class="btn btn--ghost btn--sm" (click)="tradesEmpty.set(!tradesEmpty())">{{ tradesEmpty() ? 'Ver con cambios' : 'Ver vacío' }}</button>
        <button type="button" class="btn btn--ghost btn--sm" (click)="tradesKey.set(tradesKey() + 1)">Reiniciar</button>
      </div>
      @if (sampleTrades(); as list) {
        @for (k of [tradesKey()]; track k) {
          <app-trades-inbox [sample]="tradesEmpty() ? [] : list" me="me" (propose)="toast.show('Aquí se abre la hoja para elegir amigo', 'swap')" />
        }
      }

      <h2 class="eyebrow">Duelos (de prueba: no toca nada)</h2>
      <div class="row center">
        <button type="button" class="btn btn--ghost btn--sm" (click)="duelsEmpty.set(!duelsEmpty())">{{ duelsEmpty() ? 'Ver con duelos' : 'Ver vacío' }}</button>
        <button type="button" class="btn btn--ghost btn--sm" (click)="duelsKey.set(duelsKey() + 1)">Reiniciar</button>
      </div>
      @if (sampleDuels(); as d) {
        @for (k of [duelsKey()]; track k) {
          <app-duels-tab [sample]="duelsEmpty() ? [] : d.duels" [sampleCards]="d.cards" me="me" [friends]="duelFriends" />
        }
      }

      <h2 class="eyebrow">Cara a cara (de prueba)</h2>
      <div class="row center">
        <button type="button" class="btn btn--ghost btn--sm" (click)="faceKey.set(faceKey() + 1)">Repetir</button>
      </div>
      @if (faceOff(); as f) {
        @for (k of [faceKey()]; track k) {
          <div class="row center"><app-duel-reveal [mine]="f.mine" [theirs]="f.theirs" rival="nora" expansion="151" (finished)="toast.show('Aquí se ve el resumen de tu sobre', 'check')" /></div>
        }
      }

      <h2 class="eyebrow">Mercadillo · piezas de la fase 13 (de prueba: no toca nada)</h2>
      <div class="row center">
        <app-dust-box [amount]="sampleDust()" />
        <app-dust-box compact [amount]="sampleDust()" />
        <button type="button" class="btn btn--ghost btn--sm" (click)="sampleDust.set(sampleDust() > 5000 ? 600 : 194022)">Cambiar polvo</button>
        <button type="button" class="btn btn--ghost btn--sm" (click)="goneId.set(listings()[1]?.id ?? null)">Llegas tarde</button>
        <button type="button" class="btn btn--ghost btn--sm" (click)="resetMarket()">Reiniciar</button>
      </div>
      <app-market-shelf [tabs]="shelfTabs()" (open)="toast.show('Aquí se abre la compra de ' + $event.name, 'dust')" />
      <div class="lgrid">
        @for (l of listings(); track l.id) {
          <app-listing-card [listing]="l" [dust]="sampleDust()" [flying]="flyId() === l.id" [gone]="goneId() === l.id" (open)="toast.show('Ficha de ' + l.name, 'grid')" (buy)="sampleBuy(l)" />
        }
      </div>

      <h2 class="eyebrow">Modo cambio · piezas de la fase 13</h2>
      <div class="tgrid">
        <div class="tlist">
          <app-group-header title="Te puede dar · 151" [count]="pickGet().length" meta="Pokémon TCG · tú 80 %" [open]="grpGet()" (toggle)="grpGet.set(!grpGet())" />
          @if (grpGet()) {
            <div class="pgrid">
              @for (c of pickGet(); track c.id) { <app-pick-card [item]="c" [badge]="{ text: 'Te falta', kind: 'me' }" [selected]="selGet().has(c.id)" (toggle)="togglePick('get', c.id)" /> }
            </div>
          }
          <app-group-header title="Le puedes dar · 151" [count]="pickGive().length" meta="Pokémon TCG · nora 45 %" [open]="grpGive()" (toggle)="grpGive.set(!grpGive())" />
          @if (grpGive()) {
            <div class="pgrid">
              @for (c of pickGive(); track c.id) { <app-pick-card [item]="c" [badge]="{ text: 'Le falta', kind: 'them' }" [selected]="selGive().has(c.id)" (toggle)="togglePick('give', c.id)" /> }
            </div>
          }
        </div>
        <aside class="mesa-panel" aria-label="Tu propuesta a nora">
          <app-trade-mesa friend="nora" [get]="mesaGet()" [give]="mesaGive()" [sent]="mesaSent()" (remove)="togglePick($event.side, $event.id)" (pick)="pickFrom($event)" (clear)="clearMesa()" (send)="mesaSent.set(true)" (cancel)="mesaSent.set(false)" [dustEnabled]="true" [myDust]="20000" [giveDust]="pDust().offer" [getDust]="pDust().request" (dust)="pDust.set($event.side === 'give' ? { offer: $event.amount, request: 0 } : { offer: 0, request: $event.amount })" />
        </aside>
      </div>
      @if (mesaGet().length || mesaGive().length || mesaSent()) {
        <app-trade-tray friend="nora" [get]="mesaGet()" [give]="mesaGive()" [sent]="mesaSent()" (openMesa)="toast.show('Aquí se abre la mesa en una hoja', 'grid')" (cancel)="mesaSent.set(false)" />
      }

      <h2 class="eyebrow">Avisos</h2>
      <div class="row center">
        @for (t of toastSamples; track t.text) {
          <button type="button" class="btn btn--ghost" (click)="toast.show(t.text, t.icon)">{{ t.label }}</button>
        }
      </div>
    </section>
  `,
  styles: `
    .lgrid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px 14px;

      @media (min-width: 1024px) {
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 26px 18px;
      }
    }
    .tgrid {
      display: grid;
      gap: 18px;
      align-items: start;

      @media (min-width: 1024px) {
        grid-template-columns: minmax(0, 1fr) 360px;
      }
    }
    .tlist {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 0;
    }
    .pgrid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 18px 12px;

      @media (min-width: 1024px) {
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 18px 14px;
      }
    }
    .mesa-panel {
      padding: 18px;
      border-radius: 20px;
      border: 1px solid var(--border-soft);
      background: var(--bg-elev);

      @media (min-width: 1024px) {
        position: sticky;
        top: 16px;
      }
    }
    .pieces {
      display: grid;
      gap: 14px;
      padding-bottom: 120px;
    }
    h1 {
      margin: 4px 0;
    }
    h2.eyebrow {
      margin: 18px 0 0;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 18px;
      align-items: flex-end;
    }
    .row.center {
      align-items: center;
    }
    figure {
      margin: 0;
      width: 120px;
      display: grid;
      grid-template-columns: 100%;
      gap: 8px;
    }
    figcaption {
      text-align: center;
    }
    figcaption .rarity-pill {
      white-space: normal;
      font-size: 12px;
    }
    .mini {
      position: relative;
      width: 100%;
    }
    .sk-card {
      width: 120px;
      aspect-ratio: 63 / 88;
    }
    .small {
      font-size: 0.8rem;
    }
    .fans {
      gap: 44px;
      row-gap: 28px;
    }
    .segment {
      justify-self: start;
    }
    .grid2 {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    }
    .panel {
      padding: 18px;
      border-radius: 20px;
      background: var(--bg-elev);
      border: 1px solid var(--border-soft);
    }
    .bars {
      display: grid;
      gap: 10px;
      max-width: 360px;
    }
    .stage {
      position: relative;
      display: grid;
      place-items: center;
      height: 420px;
      border-radius: 20px;
      overflow: hidden;
      background:
        radial-gradient(55% 50% at 50% 46%, color-mix(in srgb, var(--tier) 20%, transparent), transparent 72%),
        radial-gradient(90% 70% at 50% 110%, color-mix(in srgb, var(--tier) 9%, transparent), transparent 70%),
        var(--bg-elev);
    }
    .stage[data-tier='special'] {
      background:
        radial-gradient(55% 50% at 50% 46%, rgb(167 123 255 / 0.16), transparent 72%),
        radial-gradient(40% 35% at 30% 30%, rgb(91 200 245 / 0.08), transparent 70%),
        radial-gradient(40% 35% at 70% 65%, rgb(240 111 200 / 0.08), transparent 70%),
        var(--bg-elev);
    }
    .stage__persp {
      perspective: 1100px;
      width: 230px;
    }
    .stage__card {
      position: relative;
    }
    .stage__glare {
      position: absolute;
      inset: 0;
      border-radius: 4.6% / 3.4%;
      pointer-events: none;
      mix-blend-mode: overlay;
      opacity: var(--glare, 0);
      background: radial-gradient(circle at var(--px, 50%) var(--py, 50%), rgb(255 255 255 / 0.38), transparent 55%);
      transition: opacity var(--dur-2);
    }
    .stage__shadow {
      position: absolute;
      left: 50%;
      bottom: 30px;
      width: 200px;
      height: 28px;
      margin-left: -100px;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(0 0 0 / 0.55), transparent);
    }
  `,
})
export class PiecesPreviewPage {
  private readonly catalog = inject(CatalogService);
  protected readonly toast = inject(ToastService);

  protected readonly stageStars = signal(0);
  protected readonly filter = signal<'all' | 'have' | 'miss'>('all');
  protected readonly filters = [
    { id: 'all' as const, label: 'Todas', n: 37 },
    { id: 'have' as const, label: 'Las tengo', n: 14 },
    { id: 'miss' as const, label: 'Me faltan', n: 23 },
  ];
  protected readonly toastSamples: { label: string; text: string; icon: ToastIcon }[] = [
    { label: 'Favorita', text: 'Guardada en favoritas', icon: 'heart' },
    { label: 'Deseo', text: 'Tus amigos verán que la buscas', icon: 'wish' },
    { label: 'Top 9', text: 'En tu vitrina · 2 de 9 huecos', icon: 'grid' },
    { label: 'Polvo', text: '3 repetidas convertidas · 120 de polvo', icon: 'dust' },
    { label: 'Fundida', text: '¡Ascendida! Ya brilla en tu perfil', icon: 'star' },
  ];

  /** Una carta de cada rareza de 151 (la primera que haya de cada nivel). */
  protected readonly cards = resource({
    loader: async () => {
      const adapter = this.catalog.adapter('pokemon');
      const all = await this.catalog.cards('pokemon', 'sv03.5');
      const byTier = new Map<RarityTier, Card>();
      for (const card of all) {
        const tier = adapter.rarityTier(card.rarity);
        if (!byTier.has(tier)) byTier.set(tier, card);
      }
      return RARITY_TIER_ORDER.filter((t) => byTier.has(t)).map((tier) => ({ card: byTier.get(tier)!, tier }));
    },
  });

  protected readonly tradesEmpty = signal(false);
  protected readonly tradesKey = signal(0);
  /** Cambios inventados con cartas de 151 (nombres de amigos inventados). */
  protected readonly sampleTrades = computed<Trade[] | null>(() => {
    const list = this.cards.value();
    if (!list?.length) return null;
    const by = (t: RarityTier) => list.find((c) => c.tier === t) ?? list[0];
    const line = (t: RarityTier, qty = 1) => lineFrom(by(t).card, by(t).tier, qty);
    const me = { id: 'me', username: 'tú' };
    const nora = { id: 'nora', username: 'nora' };
    const iker = { id: 'iker', username: 'iker' };
    const teo = { id: 'teo', username: 'teo' };
    const lucia = { id: 'lucia', username: 'lucia' };
    const now = Date.now();
    const h = 3_600_000;
    return [
      { id: 1, from: iker, to: me, status: 'pending', offer: [line('special'), line('holo')], request: [line('ultra'), line('rare', 2)], createdAt: now - 2 * h, resolvedAt: null },
      { id: 2, from: nora, to: me, status: 'pending', offer: [line('rare')], request: [line('holo')], offerDust: 1500, createdAt: now - 26 * h, resolvedAt: null },
      { id: 3, from: me, to: teo, status: 'pending', offer: [line('holo')], request: [line('ultra')], offerDust: 2500, createdAt: now - 5 * h, resolvedAt: null },
      { id: 4, from: lucia, to: me, status: 'accepted', offer: [line('illustration')], request: [line('ultra')], createdAt: now - 80 * h, resolvedAt: now - 72 * h },
      { id: 5, from: me, to: nora, status: 'rejected', offer: [line('uncommon')], request: [line('holo')], createdAt: now - 100 * h, resolvedAt: now - 96 * h },
      { id: 6, from: me, to: iker, status: 'cancelled', offer: [line('rare')], request: [line('rare')], createdAt: now - 150 * h, resolvedAt: now - 149 * h },
    ];
  });

  protected readonly duelsEmpty = signal(false);
  protected readonly duelsKey = signal(0);
  protected readonly faceKey = signal(0);
  protected readonly duelFriends = ['nora', 'iker', 'teo', 'lucia'].map((u) => ({ id: u, username: u }));
  /** Sobres inventados con cartas de 151 (de peor a mejor según los niveles pedidos). */
  private pack(tiers: RarityTier[]): PulledCardRecord[] {
    const list = this.cards.value() ?? [];
    return tiers.map((t, i) => {
      // Si 151 no tiene ese nivel (holo), la de un nivel más abajo: el nivel siempre es el de la carta.
      const x = list.filter((y) => tierScore(y.tier) <= tierScore(t)).pop() ?? list[0];
      const c = x.card;
      return { cardId: `${c.id}#${i}`, name: c.name, rarity: c.rarity, tier: x.tier, reverse: false, isNew: false, imageSmall: c.imageSmall };
    });
  }
  protected readonly sampleDuels = computed<{ duels: Duel[]; cards: Map<number, PulledCardRecord[]> } | null>(() => {
    if (!this.cards.value()?.length) return null;
    const packs = new Map<number, PulledCardRecord[]>([
      [101, this.pack(['common', 'uncommon', 'rare', 'ultra'])],
      [102, this.pack(['common', 'rare', 'holo', 'illustration'])],
      [103, this.pack(['common', 'uncommon', 'special'])],
      [104, this.pack(['common', 'rare', 'holo'])],
      [105, this.pack(['common', 'uncommon', 'rare'])],
      [106, this.pack(['common', 'rare', 'ultra'])],
      [107, this.pack(['common', 'uncommon', 'holo'])],
    ]);
    const sc = (id: number) => duelScore(packs.get(id)!);
    const me = { id: 'me', username: 'tú' };
    const u = (n: string) => ({ id: n, username: n });
    const h = 3_600_000;
    const now = Date.now();
    const base = { gameId: 'pokemon' as const, expansionId: 'sv03.5', expansionName: '151' };
    const d = (o: Partial<Duel> & Pick<Duel, 'id'>): Duel => ({
      ...base, challenger: me, opponent: u('nora'), status: 'pending', challengerScore: null, opponentScore: null,
      challengerOpening: null, opponentOpening: null, createdAt: now - o.id * h, ...o,
    });
    return {
      cards: packs,
      duels: [
        d({ id: 1, challenger: u('iker'), opponent: me, challengerOpening: 102, challengerScore: sc(102) }),
        d({ id: 2, challenger: u('lucia'), opponent: me }),
        d({ id: 3, opponent: u('teo'), challengerOpening: 101, challengerScore: sc(101) }),
        d({ id: 5, status: 'done', opponent: u('nora'), challengerOpening: 103, challengerScore: sc(103), opponentOpening: 104, opponentScore: sc(104) }),
        d({ id: 8, status: 'done', challenger: u('iker'), opponent: me, challengerOpening: 106, challengerScore: sc(106), opponentOpening: 105, opponentScore: sc(105) }),
        d({ id: 12, status: 'done', opponent: u('lucia'), challengerOpening: 107, challengerScore: sc(107), opponentOpening: 104, opponentScore: sc(104) }),
        d({ id: 20, status: 'declined', opponent: u('teo') }),
      ],
    };
  });
  protected readonly faceOff = computed<{ mine: DuelCard[]; theirs: DuelCard[] } | null>(() => {
    if (!this.cards.value()?.length) return null;
    const dc = (cards: PulledCardRecord[]): DuelCard[] => cards.map((c) => ({ ...c, price: null }));
    return {
      mine: dc(this.pack(['common', 'common', 'uncommon', 'rare', 'holo', 'special'])),
      theirs: dc(this.pack(['common', 'uncommon', 'uncommon', 'rare', 'rare', 'ultra'])),
    };
  });

  protected readonly best = computed(() => {
    const list = this.cards.value() ?? [];
    return list.find((c) => c.tier === 'special') ?? list[list.length - 1];
  });

  protected readonly spread = computed<SpreadCard[]>(() =>
    [...(this.cards.value() ?? [])].reverse().map((c) => ({ key: c.card.id, card: c.card, tier: c.tier })),
  );
  protected readonly faceDown = computed<SpreadCard[]>(() => this.spread().slice(0, 3).map((c) => ({ ...c, faceDown: true })));

  // ── Fase 13: Mercadillo y modo cambio (de prueba) ──
  protected readonly sampleDust = signal(194022);
  protected readonly flyId = signal<number | null>(null);
  protected readonly goneId = signal<number | null>(null);
  private readonly sold = signal<ReadonlySet<number>>(new Set());
  private readonly allListings = computed<ListingView[]>(() => {
    const list = this.cards.value() ?? [];
    const sellers = ['nora', 'iker', 'teo', 'lucia'];
    const prices = [1200, 30, 900, 15000, 40, 2600, 60, 7000];
    const base = list.slice(0, 8).map((x, i) => ({
      id: i + 1,
      name: x.card.name,
      imageSmall: x.card.imageSmall,
      tier: x.tier,
      rarity: x.card.rarity,
      reverse: i === 4,
      expansionName: '151',
      seller: sellers[i % 4],
      createdAt: Date.now() - (i + 1) * 47 * 60_000,
      price: prices[i % prices.length],
      mine: i === 2,
      owned: i % 3 === 0 ? 0 : i % 3,
      deal: false,
    }));
    const deals = dealIds(base);
    return base.map((l) => ({ ...l, deal: deals.has(l.id) }));
  });
  protected readonly listings = computed(() => this.allListings().filter((l) => !this.sold().has(l.id)));
  protected readonly shelfTabs = computed<ShelfTab[]>(() => {
    const ls = this.listings().filter((l) => !l.mine);
    return [
      { key: 'need', label: 'Te faltan y están a la venta', items: ls.filter((l) => l.owned === 0) },
      { key: 'deal', label: 'Chollos', items: ls.filter((l) => l.deal) },
      { key: 'new', label: 'Recién puestas', items: [...ls].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8) },
    ];
  });
  protected sampleBuy(l: ListingView): void {
    if (l.mine) {
      this.toast.show('Aquí se edita el precio', 'dust');
      return;
    }
    if (this.sampleDust() < l.price) {
      this.toast.show(`Te faltan ${(l.price - this.sampleDust()).toLocaleString('es-ES')} de polvo`, 'dust');
      return;
    }
    this.flyId.set(l.id);
    setTimeout(() => {
      this.flyId.set(null);
      this.sold.update((s) => new Set([...s, l.id]));
      this.sampleDust.update((d) => d - l.price);
      this.toast.show(`¡Comprada! ${l.name} ya está en tu inventario`, 'check');
    }, 1700);
  }
  protected resetMarket(): void {
    this.sold.set(new Set());
    this.goneId.set(null);
    this.flyId.set(null);
    this.sampleDust.set(194022);
  }

  protected readonly grpGet = signal(true);
  protected readonly grpGive = signal(true);
  protected readonly selGet = signal<ReadonlySet<string>>(new Set());
  protected readonly selGive = signal<ReadonlySet<string>>(new Set());
  protected readonly mesaSent = signal(false);
  protected readonly pDust = signal({ offer: 0, request: 0 });
  private toItems(prefix: string, from: number, n: number): TradeItem[] {
    return (this.cards.value() ?? []).slice(from, from + n).map((x, i) => ({
      id: `${prefix}${x.card.id}`,
      name: x.card.name,
      imageSmall: x.card.imageSmall,
      tier: x.tier,
      rarity: x.card.rarity,
      value: CRAFT_COST[x.tier],
      count: 2 + (i % 3),
    }));
  }
  protected readonly pickGet = computed(() => this.toItems('g', 0, 6));
  protected readonly pickGive = computed(() => this.toItems('d', 1, 4));
  protected readonly mesaGet = computed(() => this.pickGet().filter((c) => this.selGet().has(c.id)));
  protected readonly mesaGive = computed(() => this.pickGive().filter((c) => this.selGive().has(c.id)));
  protected togglePick(side: MesaSide, id: string): void {
    const sig = side === 'get' ? this.selGet : this.selGive;
    sig.update((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  protected pickFrom(side: MesaSide): void {
    (side === 'get' ? this.grpGet : this.grpGive).set(true);
    this.toast.show(side === 'get' ? 'Elige en «Te puede dar»' : 'Elige en «Le puedes dar»', 'grid');
  }
  protected clearMesa(): void {
    this.selGet.set(new Set());
    this.selGive.set(new Set());
  }
}
