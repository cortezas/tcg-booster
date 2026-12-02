import { DatePipe } from '@angular/common';
import { extrasErrorMessage, SocialExtrasService } from '../../../core/social/extras.service';
import { CRAFT_COST } from '../../../core/economy/dust';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, resource, signal } from '@angular/core';

import { AuthService } from '../../../core/auth/auth.service';
import { CardImagesService } from '../../../core/data/card-images.service';
import { CatalogService } from '../../../core/data/catalog.service';
import { GOLDEN_LEVEL_NAMES, nextStarCost } from '../../../core/collection/collection.repository';
import { CollectionService } from '../../../core/collection/collection.service';
import { CardInfoService, euros } from '../../../core/data/card-info.service';
import { CardLanguageService } from '../../../core/data/card-language';
import { Card, CollectionEntry, GameId, RarityTier, tierScore } from '../../../core/models';
import { HoloCardComponent } from '../../../shared/components/holo-card/holo-card.component';
import { backVariant, CardBackComponent } from '../../../shared/components/card-back/card-back.component';
import { reverseName } from '../../../core/data/reverse-name';
import { RarityLabelPipe } from '../../../shared/pipes/rarity-label.pipe';

/** Tipos de energía de Pokémon en español (para costes de ataque y debilidades). */
const TYPE_ES: Record<string, string> = {
  Grass: 'Planta',
  Fire: 'Fuego',
  Water: 'Agua',
  Lightning: 'Rayo',
  Psychic: 'Psíquico',
  Fighting: 'Lucha',
  Darkness: 'Oscuro',
  Metal: 'Metálico',
  Fairy: 'Hada',
  Dragon: 'Dragón',
  Colorless: 'Incoloro',
};

/** Al revés (la ficha en español ya trae los tipos traducidos): para colorear la energía. */
const TYPE_EN: Record<string, string> = {
  ...Object.fromEntries(Object.entries(TYPE_ES).map(([en, es]) => [es, en])),
  // TCGdex en español usa algunas formas en femenino.
  Incolora: 'Colorless',
  Metálica: 'Metal',
  Psíquica: 'Psychic',
  Oscura: 'Darkness',
};

/**
 * Vista ampliada de una carta: girarla, inclinarla, ampliarla, marcarla como favorita
 * y ver su ficha (ilustrador, ataques, precio de Cardmarket).
 */
@Component({
  selector: 'app-card-detail',
  imports: [HoloCardComponent, CardBackComponent, DatePipe, RarityLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'zoomed() ? zoomed.set(false) : closed.emit()' },
  template: `
    <div class="backdrop" (click)="closed.emit()"></div>
    <!-- Cerrar siempre a mano, sin bajar hasta el final. -->
    @if (!zoomed()) {
      <button type="button" class="close-x" aria-label="Cerrar" (click)="closed.emit()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    }
    <div class="sheet" role="dialog" aria-modal="true" [attr.aria-label]="card().name" (click)="onSheetClick($event)">
      <button
        type="button"
        class="card"
        [class.is-flipped]="flipped()"
        [attr.data-tier]="tier()"
        [attr.aria-label]="flipped() ? 'Ver la parte delantera' : card().imageBack ? 'Ver la otra cara' : 'Dar la vuelta a la carta'"
        (click)="flipped.set(!flipped())"
      >
        @for (f of [fuseFlash()]; track f) {
          @if (f) { <span class="fuse-flash" aria-hidden="true"></span> }
        }
        <span class="card__flipper">
          <app-holo-card class="card__face" [card]="shownCard()" [tier]="tier()" [reverse]="showReverse()" [golden]="stars()" highRes touchTilt />
          @if (card().imageBack; as back) {
            <!-- Carta de doble cara: por detrás, su otra cara. -->
            <img class="card__face card__face--back card__other-face" [src]="back" [alt]="card().name + ' (otra cara)'" draggable="false" />
          } @else {
            <app-card-back class="card__face card__face--back" [gameId]="gameId()" [variant]="backVariant(card())" />
          }
        </span>
      </button>

      <div class="tools">
        @if (owned()) {
          <button type="button" class="tool" [class.on]="isFav()" [attr.aria-pressed]="isFav()" (click)="toggle('fav')">
            <svg width="18" height="18" viewBox="0 0 24 24" [attr.fill]="isFav() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" /></svg>
            Favorita
          </button>
        }
        <button type="button" class="tool" (click)="zoomed.set(true)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5M11 8v6M8 11h6" /></svg>
          Ampliar
        </button>
        @if (owned()) {
          <button type="button" class="tool" [class.on]="inBinder()" [attr.aria-pressed]="inBinder()" [disabled]="!inBinder() && extras.binder().length >= 9" (click)="toggleBinder()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
            Top 9
          </button>
        }
        @if (extras.enabled && (entry()?.count ?? 0) > 1) {
          <button type="button" class="tool" [class.on]="selling()" (click)="selling.set(!selling()); sellMsg.set(null); sellPrice() || sellPrice.set(defaultPrice())">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l1.5-5h15L21 9M3 9h18v3a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 14v6h14v-6" /></svg>
            Vender
          </button>
        }
        @if (canUpload()) {
          <label class="tool" [class.busy]="uploading()">
            <input type="file" accept="image/*" class="visually-hidden" [disabled]="uploading()" (change)="upload($event)" />
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg>
            {{ uploading() ? 'Subiendo…' : 'Subir imagen' }}
          </label>
        }
      </div>
      @if (selling()) {
        <form class="sell" (submit)="$event.preventDefault(); sell()">
          <label>
            <span class="muted small">Precio en polvo (te quedas con 1 copia)</span>
            <input type="number" min="1" max="100000" [value]="sellPrice()" (input)="sellPrice.set(+$any($event.target).value)" />
          </label>
          <button type="submit" class="btn btn--primary" [disabled]="sellBusy() || sellPrice() < 1">{{ sellBusy() ? 'Poniendo…' : 'Poner en el mercadillo' }}</button>
        </form>
      }
      @if (sellMsg(); as m) { <p class="muted small" role="status">{{ m }}</p> }
      <p class="error" role="alert">{{ markError() }}</p>
      @if (uploadMsg()) {
        <p class="muted small upload-msg" role="status">{{ uploadMsg() }}</p>
      }

      <div class="info">
        <h2>{{ card().name }}</h2>
        <p class="rarity" [attr.data-tier]="tier()"><span class="dot"></span>{{ card().rarity | rarityLabel }} <span class="num muted">· {{ card().number }}</span></p>
        @if (entry(); as e) {
          <p class="muted">
            Tienes <strong class="num">{{ e.count }}</strong>
            @if (reverseCount() > 0) { · <strong class="num">{{ reverseCount() }}</strong> en {{ revName() }} }
            · desde {{ e.firstObtainedAt | date: 'd MMM y' }}
          </p>
          @if (stars() > 0) {
            <p class="golden-badge" [attr.aria-label]="'Versión fundida, ' + stars() + (stars() === 1 ? ' estrella' : ' estrellas') + ' (' + levelName(stars()).toLowerCase() + ')'">
              <span aria-hidden="true">{{ '★'.repeat(stars()) }}</span> {{ levelName(stars()) }}
            </p>
          }
          @if (canGolden() && nextCost(); as cost) {
            <!-- Fundir: cada nivel pide más copias (★ 10, ★★ 16, ★★★ 26) y se gastan todas menos una. -->
            <div class="golden">
              <div class="golden__row">
                <span class="golden__label">{{ '★'.repeat(stars() + 1) }} {{ levelName(stars() + 1) }}</span>
                <span class="num golden__count">{{ Math.min(e.count, cost) }}/{{ cost }} copias</span>
              </div>
              <span class="golden__bar" aria-hidden="true"><span [style.width.%]="(Math.min(e.count, cost) / cost) * 100"></span></span>
              @if (e.count >= cost) {
                @if (fuseConfirm()) {
                  <p class="muted small">Se funden {{ cost }} copias: gastas {{ cost - 1 }} y la que queda sube a {{ levelName(stars() + 1).toLowerCase() }} para siempre.</p>
                  <div class="golden__actions">
                    <button type="button" class="btn btn--primary golden__btn" [disabled]="fusing()" (click)="fuse()">{{ fusing() ? 'Fundiendo…' : stars() === 0 ? 'Fundir' : 'Subir de nivel' }}</button>
                    <button type="button" class="btn btn--ghost" [disabled]="fusing()" (click)="fuseConfirm.set(false)">Cancelar</button>
                  </div>
                } @else {
                  <button type="button" class="btn golden__btn" (click)="fuseConfirm.set(true)">
                    {{ stars() === 0 ? 'Fundir ' + cost + ' en una dorada' : 'Fundir ' + cost + ' para ' + '★'.repeat(stars() + 1) }}
                  </button>
                }
              } @else {
                <p class="muted small">
                  @if (stars() === 0) { Junta {{ cost }} copias para fundirlas en su versión dorada. }
                  @else { Junta {{ cost }} copias para subirla a {{ levelName(stars() + 1).toLowerCase() }}. }
                </p>
              }
              @if (fuseMsg(); as m) { <p class="small golden__msg" role="status">{{ m }}</p> }
            </div>
          }
          @if (reverseCount() > 0) {
            <div class="versions" role="radiogroup" aria-label="Versión">
              <button type="button" role="radio" [class.on]="!showReverse()" [attr.aria-checked]="!showReverse()" [disabled]="reverseCount() >= e.count" (click)="reverseView.set(false)">Normal</button>
              <button type="button" role="radio" [class.on]="showReverse()" [attr.aria-checked]="showReverse()" (click)="reverseView.set(true)">{{ revLabel() }}</button>
            </div>
          }
        }
      </div>

      <section class="facts" aria-label="Ficha de la carta">
        @if (gameId() === 'football' || gameId() === 'nba') {
          @if (card().typeLine) {
            <dl class="mtg-facts"><div><dt>{{ gameId() === 'nba' ? 'Equipo' : 'Club' }}</dt><dd>{{ card().typeLine }}</dd></div></dl>
          }
          <!-- Fotos con licencia libre: autor y licencia obligatorios. -->
          <p class="muted small">
            Foto: {{ card().artist }}, vía <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a>.
            Datos: <a href="https://www.wikidata.org" target="_blank" rel="noopener">Wikidata</a>. App de fans, no oficial.
          </p>
        } @else if (gameId() === 'lol') {
          @if (card().typeLine) {
            <dl class="mtg-facts"><div><dt>Skin</dt><dd>{{ card().typeLine }}</dd></div></dl>
          }
          <!-- Aviso que pide Riot para proyectos de fans ("Legal Jibber Jabber"). -->
          <p class="muted small">
            Imagen: Data Dragon de Riot Games. TCG Booster no está respaldado por Riot Games y no refleja las opiniones de
            Riot Games ni de nadie implicado oficialmente en la producción o gestión de sus propiedades. Riot Games y todas
            las propiedades asociadas son marcas comerciales o registradas de Riot Games, Inc.
          </p>
        } @else if (gameId() === 'magic') {
          @if (magicPrice(); as mp) {
            <div class="price">
              <span class="muted small">Precio en Cardmarket{{ showReverse() && mp.foil ? ' (foil)' : '' }}</span>
              <strong class="num">{{ eur(showReverse() && mp.foil ? mp.foil : mp.normal) }}</strong>
              @if (mp.foil && !showReverse()) { <span class="muted tiny">Foil {{ eur(mp.foil) }}</span> }
            </div>
          }
          @if (card().typeLine || card().artist) {
            <dl class="mtg-facts">
              @if (card().typeLine) { <div><dt>Tipo</dt><dd>{{ card().typeLine }}</dd></div> }
              @if (card().artist) { <div><dt>Ilustrador</dt><dd>{{ card().artist }}</dd></div> }
            </dl>
          }
          <!-- Condiciones de Scryfall: citar la fuente; Magic es de Wizards of the Coast (contenido de fans). -->
          <p class="muted small">
            Imagen y datos: <a href="https://scryfall.com" target="_blank" rel="noopener">Scryfall</a>.
            Magic: The Gathering © Wizards of the Coast. App de fans, gratuita y no oficial.
          </p>
        } @else if (gameId() !== 'pokemon') {
          @if (magicPrice(); as mp) {
            <div class="price">
              <span class="muted small">Precio de mercado (TCGplayer, aprox.){{ showReverse() && mp.foil ? ' · foil' : '' }}</span>
              <strong class="num">{{ eur(showReverse() && mp.foil ? mp.foil : mp.normal) }}</strong>
              @if (mp.foil && !showReverse()) { <span class="muted tiny">Foil {{ eur(mp.foil) }}</span> }
            </div>
          }
          @if (card().typeLine) {
            <dl class="mtg-facts"><div><dt>Tipo</dt><dd>{{ card().typeLine }}</dd></div></dl>
          }
        } @else if (details.isLoading()) {
          <span class="skeleton sk"></span>
          <span class="skeleton sk sk--short"></span>
        } @else if (details.error() || (details.hasValue() && !details.value())) {
          <p class="muted small">
            {{ offline() ? 'Sin conexión: la ficha y el precio se verán cuando vuelva la red.' : 'No hay ficha disponible para esta carta.' }}
          </p>
        } @else if (details.value(); as d) {
          @if (showReverse() && d.price?.reverseTrend; as revTrend) {
            <div class="price">
              <span class="muted small">Precio en Cardmarket (holo inverso)</span>
              <strong class="num">{{ eur(revTrend) }}</strong>
              @if (d.price?.trend) { <span class="muted tiny">Normal {{ eur(d.price!.trend!) }}</span> }
            </div>
          } @else if (d.price?.trend; as trend) {
            <div class="price">
              <span class="muted small">Precio en Cardmarket</span>
              <strong class="num">{{ eur(trend) }}</strong>
              <span class="muted tiny">
                @if (d.price?.avg30) { Media 30 días {{ eur(d.price!.avg30!) }} · }
                @if (d.price?.low) { desde {{ eur(d.price!.low!) }} }
              </span>
            </div>
          }
          <dl class="grid">
            @if (d.illustrator) { <dt>Ilustración</dt><dd>{{ d.illustrator }}</dd> }
            @if (d.hp) { <dt>PS</dt><dd class="num">{{ d.hp }}</dd> }
            @if (d.types.length) { <dt>Tipo</dt><dd>{{ typeNames(d.types) }}</dd> }
            @if (d.stage) { <dt>Fase</dt><dd>{{ stageName(d.stage) }}</dd> }
            @if (d.weaknesses.length) { <dt>Debilidad</dt><dd>{{ typeNames(weaknessTypes(d)) }} {{ d.weaknesses[0].value }}</dd> }
            @if (d.retreat !== null) { <dt>Retirada</dt><dd class="num">{{ d.retreat }}</dd> }
          </dl>
          @for (a of d.abilities; track a.name) {
            <div class="move">
              <p class="move__head"><span class="tag">Habilidad</span> <strong>{{ a.name }}</strong></p>
              <p class="move__text">{{ a.effect }}</p>
            </div>
          }
          @for (a of d.attacks; track a.name) {
            <div class="move">
              <p class="move__head">
                <span class="cost">
                  @for (c of a.cost; track $index) { <span class="energy" [attr.data-type]="energyKey(c)" [attr.title]="typeName(c)"></span> }
                </span>
                <strong>{{ a.name }}</strong>
                @if (a.damage) { <span class="num dmg">{{ a.damage }}</span> }
              </p>
              @if (a.effect) { <p class="move__text">{{ a.effect }}</p> }
            </div>
          }
          @if (d.effect) { <p class="move__text">{{ d.effect }}</p> }
        }
      </section>

      <button type="button" class="btn close" (click)="closed.emit()">Cerrar</button>
    </div>

    @if (zoomed()) {
      <div class="zoom" role="dialog" aria-modal="true" aria-label="Carta ampliada">
        <div class="zoom__scroller" [class.is-big]="zoomBig()" (dblclick)="zoomBig.set(!zoomBig())">
          <img [src]="card().imageLarge || card().imageSmall" [alt]="card().name" draggable="false" />
        </div>
        <div class="zoom__bar">
          <button type="button" class="btn btn--ghost" (click)="zoomBig.set(!zoomBig())">{{ zoomBig() ? 'Encajar' : 'Acercar' }}</button>
          <button type="button" class="btn" (click)="zoomed.set(false); zoomBig.set(false)">Cerrar</button>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 80;
    }
    .close-x {
      position: fixed;
      top: calc(10px + env(safe-area-inset-top));
      right: 10px;
      z-index: 3;
      width: 44px;
      height: 44px;
      border: 0;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: rgb(26 30 42 / 0.85);
      backdrop-filter: blur(8px);
      color: var(--text);
      box-shadow: 0 4px 14px rgb(0 0 0 / 0.4);
      cursor: pointer;
    }
    .backdrop {
      position: fixed;
      inset: 0;
      background: rgb(6 7 11 / 0.92);
      backdrop-filter: blur(6px);
      animation: fade 0.2s ease;
    }
    .sheet {
      position: relative;
      height: 100%;
      overflow-y: auto;
      overscroll-behavior: contain;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: calc(20px + env(safe-area-inset-top)) var(--page-pad) calc(24px + env(safe-area-inset-bottom));
      animation: zoom 0.3s cubic-bezier(0.3, 1.4, 0.5, 1);
    }
    .card {
      flex: none;
      display: block;
      width: min(72vw, 340px, calc((100dvh - 300px) * 63 / 88));
      aspect-ratio: 63 / 88;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      position: relative;
      perspective: 1200px;
      border-radius: 4.6% / 3.4%;
    }
    /* Sin filter aquí: aplanaría el 3D y rompería el giro. */
    .card__flipper {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      transform-style: preserve-3d;
      transition: transform 0.7s cubic-bezier(0.3, 1.3, 0.5, 1);
    }
    .card.is-flipped .card__flipper {
      transform: rotateY(180deg);
    }
    .card__face {
      position: absolute;
      inset: 0;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
    }
    .card__face--back {
      transform: rotateY(180deg);
    }
    .tools {
      display: flex;
      gap: 8px;
    }
    .tool {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 0 14px;
      border: 0;
      border-radius: 999px;
      background: var(--bg-elev-2);
      color: var(--text-dim);
      font: 600 0.82rem var(--font-body);
      cursor: pointer;
    }
    .tool.on {
      color: var(--complete);
      background: color-mix(in srgb, var(--complete) 14%, var(--bg-elev-2));
    }
    .error {
      margin: 0;
      font-size: 0.82rem;
      color: #ff9c9c;
    }
    .error:empty {
      display: none;
    }
    .info {
      text-align: center;
    }
    .info h2 {
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 1.3rem;
    }
    .info p {
      margin: 6px 0 0;
    }
    .rarity {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-weight: 600;
      color: var(--tier);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--tier-fill);
    }
    .golden-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 8px 0 0;
      padding: 4px 12px;
      border-radius: 999px;
      background: linear-gradient(135deg, #ffe9a8, #c9971c 60%, #ffd86b);
      color: #4a2c00;
      font-weight: 800;
      font-size: 0.85rem;
      box-shadow: 0 0 14px rgb(255 216 107 / 0.45);
    }
    .golden {
      display: grid;
      gap: 8px;
      margin-top: 12px;
      padding: 12px 14px;
      border-radius: 16px;
      background: linear-gradient(135deg, rgb(255 216 107 / 0.1), rgb(176 122 16 / 0.06));
      box-shadow: inset 0 0 0 1px rgb(255 216 107 / 0.3);
    }
    .golden__row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
    }
    .golden__label {
      color: #ffd86b;
      font-weight: 700;
    }
    .golden__count {
      color: var(--text-dim);
      font-size: 0.85rem;
    }
    .golden__bar {
      height: 6px;
      border-radius: 999px;
      background: var(--bg-elev-3);
      overflow: hidden;
    }
    .golden__bar span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #b07a10, #ffd86b, #fff3b0);
    }
    .golden p {
      margin: 0;
    }
    .golden__actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .golden__btn {
      background: linear-gradient(135deg, #ffe9a8, #c9971c 60%, #ffd86b);
      color: #3d2400;
      border: 0;
      font-weight: 800;
    }
    .golden__msg {
      color: #ffb3b3;
    }
    .fuse-flash {
      position: absolute;
      inset: -30%;
      z-index: 5;
      pointer-events: none;
      background:
        radial-gradient(circle, rgb(255 248 220 / 0.95) 0 12%, rgb(255 216 107 / 0.7) 30%, transparent 62%),
        repeating-conic-gradient(from 0deg, rgb(255 216 107 / 0.5) 0 6deg, transparent 6deg 18deg);
      animation: fuse-flash 1.3s ease-out forwards;
    }
    .fuse-flash::after {
      content: '';
      position: absolute;
      inset: 30%;
      border-radius: 50%;
      box-shadow:
        0 0 0 3px rgb(255 240 190 / 0.9),
        0 0 40px 12px rgb(242 193 78 / 0.6);
      animation: fuse-ring 1.1s 0.15s ease-out both;
    }
    @keyframes fuse-ring {
      from {
        opacity: 1;
        transform: scale(0.4);
      }
      to {
        opacity: 0;
        transform: scale(1.6);
      }
    }
    @keyframes fuse-flash {
      from {
        opacity: 1;
        transform: scale(0.3) rotate(0deg);
      }
      to {
        opacity: 0;
        transform: scale(1.4) rotate(40deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .fuse-flash {
        animation-duration: 0.01s;
      }
    }
    .versions {
      display: inline-flex;
      gap: 2px;
      padding: 3px;
      margin-top: 8px;
      border-radius: 999px;
      background: var(--bg-elev-2);
    }
    .versions button {
      min-height: 36px;
      padding: 0 14px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--text-dim);
      font: 600 0.8rem var(--font-body);
      cursor: pointer;
    }
    .versions button.on {
      color: #0a0c12;
      background: linear-gradient(115deg, hsl(190 100% 80%), hsl(300 100% 82%), hsl(50 100% 78%));
    }
    .versions button:not(:last-child).on {
      background: var(--accent);
      color: var(--accent-ink);
    }
    .versions button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .facts {
      width: min(100%, 420px);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .price {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px 14px;
      border-radius: var(--radius);
      background: var(--bg-elev);
    }
    .price strong {
      font-size: 1.4rem;
      color: var(--complete);
    }
    .grid {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 14px;
      margin: 0;
      padding: 12px 14px;
      border-radius: var(--radius);
      background: var(--bg-elev);
      font-size: 0.88rem;
    }
    .grid dt {
      color: var(--text-dim);
    }
    .grid dd {
      margin: 0;
    }
    .move {
      padding: 10px 14px;
      border-radius: var(--radius);
      background: var(--bg-elev);
    }
    .move p {
      margin: 0;
    }
    .move__head {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .move__head strong {
      flex: 1;
    }
    .move__text {
      margin-top: 4px !important;
      font-size: 0.84rem;
      color: var(--text-dim);
    }
    .dmg {
      font-weight: 700;
    }
    .tag {
      padding: 1px 6px;
      border-radius: 6px;
      font-size: 0.68rem;
      font-weight: 700;
      color: #0a0c12;
      background: var(--tier-illustration);
    }
    .cost {
      display: inline-flex;
      gap: 3px;
    }
    .energy {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #9aa3b5;
      box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.35);
    }
    .energy[data-type='Grass'] { background: #4cc38a; }
    .energy[data-type='Fire'] { background: #ff7a45; }
    .energy[data-type='Water'] { background: #5b9bff; }
    .energy[data-type='Lightning'] { background: #f2c14e; }
    .energy[data-type='Psychic'] { background: #a77bff; }
    .energy[data-type='Fighting'] { background: #c47a4a; }
    .energy[data-type='Darkness'] { background: #3a4157; }
    .energy[data-type='Metal'] { background: #b8c0cc; }
    .energy[data-type='Fairy'] { background: #f06fc8; }
    .energy[data-type='Dragon'] { background: #c9a227; }
    .energy[data-type='Colorless'] { background: #eef0f6; }
    .small {
      font-size: 0.84rem;
      margin: 0;
      text-align: center;
    }
    .tiny {
      font-size: 0.72rem;
      margin: 0;
    }
    .sk {
      display: block;
      height: 64px;
      border-radius: var(--radius);
    }
    .sk--short {
      height: 120px;
    }
    .close {
      margin-top: 4px;
    }
    /* Zoom a pantalla completa: doble toque o "Acercar" para ver detalles. */
    .zoom {
      position: fixed;
      inset: 0;
      z-index: 2;
      display: flex;
      flex-direction: column;
      background: #05060a;
    }
    .zoom__scroller {
      flex: 1;
      overflow: auto;
      display: grid;
      place-items: center;
      padding: calc(12px + env(safe-area-inset-top)) 12px 12px;
      touch-action: pan-x pan-y pinch-zoom;
    }
    .zoom__scroller img {
      max-width: 100%;
      max-height: 100%;
      border-radius: 4.6% / 3.4%;
    }
    .zoom__scroller.is-big {
      place-items: start;
    }
    .zoom__scroller.is-big img {
      max-width: none;
      max-height: none;
      width: 220%;
    }
    .zoom__bar {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      padding: 12px var(--page-pad) calc(12px + env(safe-area-inset-bottom));
    }
    .mtg-facts {
      display: grid;
      gap: 6px;
      margin: 0 0 10px;
    }
    .mtg-facts div {
      display: flex;
      gap: 10px;
      font-size: 0.85rem;
    }
    .mtg-facts dt {
      flex: none;
      width: 84px;
      color: var(--text-faint);
    }
    .mtg-facts dd {
      margin: 0;
      color: var(--text);
    }
    .card__other-face {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 4.6% / 3.4%;
    }
    .tool.busy {
      opacity: 0.6;
    }
    .tool:focus-within {
      outline: 2px solid var(--focus);
      outline-offset: 2px;
    }
    .upload-msg {
      margin: 0;
      text-align: center;
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    @keyframes zoom {
      from {
        transform: scale(0.9);
        opacity: 0;
      }
    }
  `,
})
export class CardDetailComponent {
  private readonly info = inject(CardInfoService);
  private readonly collection = inject(CollectionService);
  private readonly lang = inject(CardLanguageService);

  protected readonly extras = inject(SocialExtrasService);
  protected readonly selling = signal(false);
  protected readonly sellBusy = signal(false);
  protected readonly sellMsg = signal<string | null>(null);
  protected readonly sellPrice = signal(0);
  /** Precio sugerido: la mitad de lo que cuesta comprarla con polvo. */
  protected readonly defaultPrice = computed(() => Math.max(1, Math.round(CRAFT_COST[this.tier()] / 2)));

  protected readonly inBinder = computed(() => this.extras.binder().some((b) => b.cardId === this.card().id));

  protected async toggleBinder(): Promise<void> {
    const card = this.card();
    const list = this.extras.binder();
    const next = this.inBinder()
      ? list.filter((b) => b.cardId !== card.id)
      : [...list, { gameId: this.gameId() as GameId, expansionId: card.expansionId, cardId: card.id }];
    try {
      await this.extras.setBinder(next);
    } catch {
      this.sellMsg.set('No se pudo guardar tu top 9.');
    }
  }

  protected async sell(): Promise<void> {
    const card = this.card();
    this.sellBusy.set(true);
    this.sellMsg.set(null);
    try {
      await this.extras.listCard(card.id, this.sellPrice(), {
        name: card.name,
        rarity: card.rarity,
        tier: this.tier(),
        imageSmall: card.imageSmall,
        expansionName: this.expansionName() ?? '',
      });
      await this.collection.refresh();
      this.selling.set(false);
      this.sellMsg.set('¡En el mercadillo! Lo verás en Social → Mercadillo.');
    } catch (err) {
      this.sellMsg.set(extrasErrorMessage(err));
    } finally {
      this.sellBusy.set(false);
    }
  }

  readonly card = input.required<Card>();
  /** Nombre de la expansión (para el mercadillo). */
  readonly expansionName = input<string>();
  readonly tier = input.required<RarityTier>();
  readonly entry = input<CollectionEntry | undefined>();
  /** Juego de la carta: elige el dorso al darle la vuelta. */
  readonly gameId = input<string>();
  readonly closed = output<void>();

  // ── Imagen propia (WWE: el admin sube la foto de la carta) ──
  private readonly auth = inject(AuthService);
  private readonly cardImages = inject(CardImagesService);
  private readonly catalog = inject(CatalogService);
  protected readonly canUpload = computed(() => (this.gameId() === 'wwe' || this.gameId() === 'topps-nba') && this.auth.isAdmin());
  protected readonly uploading = signal(false);
  protected readonly uploadMsg = signal('');
  private readonly preview = signal<string | null>(null);
  protected readonly shownCard = computed(() => {
    const p = this.preview();
    return p ? { ...this.card(), imageSmall: p, imageLarge: p } : this.card();
  });

  protected async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploading()) return;
    this.uploading.set(true);
    this.uploadMsg.set('');
    try {
      const card = this.card();
      this.preview.set(await this.cardImages.upload(this.gameId() as 'wwe' | 'topps-nba', card.expansionId, card.id, file));
      this.catalog.forget(this.gameId() as 'wwe' | 'topps-nba', card.expansionId);
      this.uploadMsg.set('Imagen guardada. La verán todos los que tengan cuenta.');
    } catch {
      this.uploadMsg.set('No se pudo subir la imagen. Inténtalo otra vez.');
    } finally {
      this.uploading.set(false);
    }
  }

  protected readonly flipped = signal(false);
  protected readonly backVariant = backVariant;

  // ── Versión dorada ──
  protected readonly Math = Math;
  /** Estrellas de la versión fundida (0 = normal). */
  protected readonly stars = computed(() => (this.owned() ? (this.collection.golden().get(this.card().id) ?? 0) : 0));
  protected readonly nextCost = computed(() => nextStarCost(this.stars()));
  protected levelName(stars: number): string {
    return GOLDEN_LEVEL_NAMES[stars] ?? '';
  }
  /** Solo las buenas (ultra o mejor) tienen versión dorada. */
  protected readonly canGolden = computed(() => this.owned() && tierScore(this.tier()) >= tierScore('ultra'));
  protected readonly fuseConfirm = signal(false);
  protected readonly fusing = signal(false);
  protected readonly fuseMsg = signal<string | null>(null);
  /** Destello de oro al fundir. */
  protected readonly fuseFlash = signal(0);

  protected async fuse(): Promise<void> {
    if (this.fusing()) return;
    this.fusing.set(true);
    this.fuseMsg.set(null);
    try {
      await this.collection.fuseGolden(this.card().id);
      this.fuseConfirm.set(false);
      this.fuseFlash.set(Date.now());
      this.reverseView.set(false);
    } catch (err) {
      this.fuseMsg.set(err instanceof Error && /copias|dorada|nivel/.test(err.message) ? err.message : 'No se pudo fundir. Prueba otra vez.');
    } finally {
      this.fusing.set(false);
    }
  }

  // ── Versión normal / holo inverso ──
  protected readonly reverseCount = computed(() => Math.min(this.entry()?.reverseCount ?? 0, this.entry()?.count ?? 0));
  /** Elección del usuario; si no ha elegido, se ve en inverso solo si todas sus copias lo son. */
  protected readonly reverseView = signal<boolean | null>(null);
  protected readonly showReverse = computed(() => {
    const choice = this.reverseView();
    if (choice !== null) return choice && this.reverseCount() > 0;
    const e = this.entry();
    return !!e && this.reverseCount() > 0 && this.reverseCount() >= e.count;
  });
  protected readonly zoomed = signal(false);
  protected readonly zoomBig = signal(false);
  protected readonly markError = signal('');

  protected readonly details = resource({
    params: () => ({ gameId: (this.gameId() ?? 'pokemon') as GameId, id: this.card().id, lang: this.lang.language() }),
    loader: ({ params }) => this.info.details(params.gameId, params.id, params.lang),
  });

  /** Es tuya (no la de un amigo): se puede marcar como favorita. */
  protected readonly owned = computed(() => !!this.entry());
  protected readonly revName = computed(() => reverseName(this.gameId()));
  protected readonly revLabel = computed(() => this.revName()[0].toUpperCase() + this.revName().slice(1));

  /** Magic: precio de Cardmarket que trae Scryfall (normal y foil), del archivo de precios de la expansión. */
  /** Precios pre-descargados (Magic: Cardmarket; juegos de TCGCSV: TCGplayer en € aprox.). Pokémon va por la ficha. */
  private readonly magicPrices = resource({
    params: () =>
      this.gameId() && this.gameId() !== 'pokemon' ? { game: this.gameId() as GameId, exp: this.card().expansionId } : undefined,
    loader: ({ params }) => this.info.prices(params.game, params.exp),
  });
  protected readonly magicPrice = computed(() => {
    const p = this.magicPrices.value()?.prices[this.card().id];
    return p ? { normal: p.t, foil: p.r ?? null } : null;
  });
  protected readonly isFav = computed(() => this.collection.favorites().has(this.card().id));

  protected async toggle(kind: 'fav' | 'wish'): Promise<void> {
    this.markError.set('');
    const c = this.card();
    try {
      await this.collection.toggleMark({ cardId: c.id, gameId: (this.gameId() ?? 'pokemon') as GameId, expansionId: c.expansionId }, kind);
    } catch {
      this.markError.set('No se pudo guardar. Inténtalo otra vez.');
    }
  }

  /** Tocar el fondo (fuera de la carta y de la ficha) también cierra. */
  protected onSheetClick(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.closed.emit();
  }

  protected offline(): boolean {
    return typeof navigator !== 'undefined' && !navigator.onLine;
  }

  protected eur(n: number): string {
    return euros(n);
  }

  protected typeName(t: string): string {
    return TYPE_ES[t] ?? t;
  }

  protected energyKey(t: string): string {
    return TYPE_EN[t] ?? t;
  }

  protected typeNames(types: readonly string[]): string {
    return types.map((t) => this.typeName(t)).join(', ');
  }

  protected weaknessTypes(d: { weaknesses: { type: string }[] }): string[] {
    return d.weaknesses.map((w) => w.type);
  }

  protected stageName(stage: string): string {
    return { Basic: 'Básico', Stage1: 'Fase 1', Stage2: 'Fase 2', VMAX: 'VMAX', VSTAR: 'VSTAR', MEGA: 'Mega' }[stage] ?? stage;
  }
}
