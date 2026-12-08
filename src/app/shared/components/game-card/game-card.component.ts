import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';

import { Card, VideoGameInfo } from '../../../core/models';
import { CardBackComponent } from '../card-back/card-back.component';
import { boxPlatform, isBoxPlatform, PLATFORMS } from '../../../core/data/platforms';

export { boxPlatform } from '../../../core/data/platforms';

/** Proporciones ya medidas (la misma carátula sale en la rejilla, la ficha, Inspeccionar…). */
const RATIOS = new Map<string, number>();

/**
 * Carta de videojuego (juego «Videojuegos»): arte oficial de Steam con un acabado por edición (la rareza).
 * - Estándar: la carátula a sangre, nota de Metacritic y una franja con año y estudio.
 * - Reserva: la carátula con un marco tornasolado y la cinta «Reserva».
 * - Deluxe: marco negro con filo dorado, la carátula dentro y una placa con el logo.
 * - Arte completo: una captura del juego a toda la carta con el logo grande.
 * - Steelbook: caja metálica cepillada con el arte grabado y el logo en relieve.
 * - Coleccionista: marco de oro, la carátula, sello y número de serie.
 * Ocupa todo el hueco de la carta (5:7); el brillo y el reflejo los pone `app-holo-card` por encima.
 * `boxed` (ficha, revelado, Inspeccionar): la carátula dentro de una caja de juego física en 3D (frente con franja,
 * lomo con el título, cantos y trasera con captura, texto, nota y código de barras). La caja cambia con la edición
 * imita la de su consola (`videogame.platform`; sin ella, una de la época del juego): forma (DVD, Blu-ray, caja de cartón
 * de cartucho, CD, estuche de DS, UMD…), colores y el logo oficial (`public/platforms`) en la franja y el lomo. Si la carátula
 * ya es la caja de verdad (`boxArt`, las de Wikipedia) no lleva franja encima. Steelbook es de metal y coleccionista una
 * caja gruesa dorada.
 */
@Component({
  selector: 'app-game-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, CardBackComponent],
  host: { '[attr.data-finish]': 'finish()', '[attr.data-platform]': 'boxed() ? platform() : null', '[class.boxed]': 'boxed()', '[class.sealed]': 'sealed()', '[style.--w]': 'realW()', '[style.--h]': 'realH()', '[class.is-wide]': 'wide()', role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    @if (boxed()) {
      <div class="box">
        <div class="case" [class.still]="still()" [class.is-back]="back()">
          <div class="side side--front">
            @if (movie()) {
              <div class="band band--movie"><i class="bd-disc" aria-hidden="true"></i><b class="bd-mark">{{ uhd() ? '4K' : 'Blu-ray' }}</b><span class="bd-sub">{{ uhd() ? 'Ultra HD' : 'Disc' }}</span></div>
            } @else if (sealed() || !g().boxArt) {
              <div class="band">@if (logoOk()) { <img class="band__logo" [src]="logoSrc()" [alt]="platformName()" draggable="false" (error)="noLogo.set(platform())" /> }<span>{{ band() }}</span></div>
            }
            <div class="sleeve">
              @if (sealed()) {
                <!-- Precintada (boca abajo en el revelado): el dorso del juego de carátula, sin pistas de la edición. -->
                <app-card-back class="sealed__art" [gameId]="movie() ? 'cine' : 'videojuegos'" />
              } @else {
                <ng-container [ngTemplateOutlet]="front" />
              }
            </div>
          </div>
          <div class="side side--spine">
            @if (movie()) {
              <div class="band band--spine band--movie"><b class="bd-mark">{{ uhd() ? '4K' : 'BD' }}</b></div>
            } @else {
              <div class="band band--spine">@if (logoOk()) { <img class="band__logo" [src]="logoSrc()" alt="" draggable="false" (error)="noLogo.set(platform())" /> }</div>
            }
            <b class="spine__title">{{ sealed() ? (movie() ? 'Cine' : 'Videojuegos') : card().name }}</b>
            @if (!sealed()) { <span class="spine__studio">{{ card().typeLine }}</span> }
          </div>
          <div class="side side--edge"></div>
          <div class="side side--top"></div>
          <div class="side side--bottom"></div>
          <div class="side side--back">
            <div class="back__art" [style.background-image]="sealed() ? null : artUrl()"></div>
            <div class="back__body">
              <b>{{ sealed() ? 'Precintado' : card().name }}</b>
              <p>{{ sealed() ? '' : blurb() }}</p>
              @if (movie() && !sealed()) {
                <div class="bd-specs">
                  <span>{{ uhd() ? '2160p' : '1080p' }}</span><span>{{ uhd() ? 'HDR10+' : 'Full HD' }}</span><span>Dolby Atmos</span>
                  @if (g().minutes; as m) { <span>{{ m }} min</span> }
                </div>
              }
              <div class="back__foot">
                @if (!sealed() && g().score; as s) { <i class="mc" [attr.data-mc]="mcBand()">{{ s }}{{ movie() ? '%' : '' }}</i> }
                @if (movie() && !sealed() && g().oscars; as o) { <span class="oscar"><b>{{ o }}</b> Óscar</span> }
                @if (movie()) {
                  <span class="back__logo back__logo--movie"><b class="bd-mark">{{ uhd() ? '4K' : 'Blu-ray' }}</b></span>
                } @else if (logoOk()) { <span class="back__logo"><img [src]="logoSrc()" [alt]="platformName()" draggable="false" (error)="noLogo.set(platform())" /></span> }
                <span class="barcode" aria-hidden="true"></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    } @else {
      <ng-container [ngTemplateOutlet]="front" />
    }
    <ng-template #front>
    @switch (finish()) {
      @case ('fullart') {
        <div class="art" [style.background-image]="artUrl()"></div>
        <div class="vignette"></div>
        <div class="center">
          @if (g().logo) { <img class="logo logo--big" [src]="g().logo" alt="" draggable="false" /> } @else { <b class="title title--big">{{ card().name }}</b> }
        </div>
        <div class="foot foot--clear">
          <span>{{ meta() }}</span>
          @if (g().score; as s) { <i class="mc" [attr.data-mc]="mcBand()">{{ s }}{{ movie() ? '%' : '' }}</i> }
        </div>
      }
      @case ('steelbook') {
        <div class="metal"></div>
        <div class="etch" [style.background-image]="coverUrl()"></div>
        <div class="gloss"></div>
        <div class="center center--steel">
          @if (g().logo) { <img class="logo logo--steel" [src]="g().logo" alt="" draggable="false" /> } @else { <b class="title title--steel">{{ card().name }}</b> }
        </div>
        <span class="stamp">Steelbook</span>
      }
      @default {
        <div class="frame">
          <div class="cover" [style.background-image]="coverUrl()">
            @if (!movie() && g().score; as s) { <i class="mc mc--corner" [attr.data-mc]="mcBand()">{{ s }}</i> }
            @if (finish() === 'preorder') { <span class="ribbon">{{ movie() ? 'Especial' : 'Reserva' }}</span> }
            @if (movie() && g().oscars; as o) { <span class="laurel"><b>{{ o }}</b>Óscar</span> }
          </div>
          @if (finish() === 'deluxe' || finish() === 'collector') {
            <div class="plate">
              @if (g().logo) { <img class="logo" [src]="g().logo" alt="" draggable="false" /> } @else { <b class="title">{{ card().name }}</b> }
              <span class="plate__ed">{{ finish() === 'collector' ? 'Edición coleccionista' : movie() ? '4K Ultra HD' : 'Edición Deluxe' }}</span>
            </div>
          } @else if (!g().boxArt && !movie()) {
            <div class="foot"><span>{{ meta() }}</span></div>
          }
        </div>
        @if (finish() === 'collector') {
          <span class="seal" aria-hidden="true">★</span>
          <span class="serial">Nº 0001</span>
        }
      }
    }
    </ng-template>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      display: block;
      overflow: hidden;
      container-type: inline-size;
      background: #0d0e13;
      color: #fff;
      font-family: var(--font-body, system-ui);
    }

    /* ---------- Marco y carátula (estándar, reserva, Deluxe, coleccionista) ---------- */
    .frame {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
    }
    .cover {
      position: relative;
      flex: 1;
      background: #15161c center top / cover no-repeat;
    }
    .foot {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 2cqw;
      padding: 14cqw 5cqw 4cqw;
      background: linear-gradient(180deg, transparent, rgb(6 7 10 / 0.88) 62%);
      font-size: max(8px, 4.6cqw);
      font-weight: 600;
      letter-spacing: 0.01em;
      color: rgb(255 255 255 / 0.86);
    }
    .foot span {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .foot--clear {
      background: linear-gradient(180deg, transparent, rgb(0 0 0 / 0.75) 70%);
    }

    /* Nota de Metacritic: verde ≥75, amarilla ≥50, roja por debajo. */
    .mc {
      flex: none;
      display: grid;
      place-items: center;
      min-width: 9.5cqw;
      height: 9.5cqw;
      padding: 0 1.2cqw;
      border-radius: 1.6cqw;
      font: 700 normal max(8px, 5cqw) / 1 var(--font-mono, monospace);
      color: #fff;
      background: #2fa84f;
      box-shadow: 0 1cqw 3cqw rgb(0 0 0 / 0.45);
    }
    .mc[data-mc='mid'] {
      background: #f2b822;
      color: #241a00;
    }
    .mc[data-mc='low'] {
      background: #e0463d;
    }
    .mc--corner {
      position: absolute;
      top: 4cqw;
      right: 4cqw;
    }

    /* Reserva: marco tornasolado y cinta. */
    :host([data-finish='preorder']) .frame {
      padding: 2.6cqw;
      background: conic-gradient(from 210deg, #ff6ad5, #c774e8, #ad8cff, #8795e8, #94d0ff, #5ff5d0, #fff59d, #ff6ad5);
    }
    :host([data-finish='preorder']) .cover {
      border-radius: 2cqw;
    }
    :host([data-finish='preorder']) .foot {
      left: 2.6cqw;
      right: 2.6cqw;
      bottom: 2.6cqw;
      border-radius: 0 0 2cqw 2cqw;
    }
    .ribbon {
      position: absolute;
      top: 10.5cqw;
      left: -5cqw;
      width: 44cqw;
      padding: 1.4cqw 0;
      text-align: center;
      transform: rotate(-38deg);
      font: 700 max(7px, 4cqw) / 1 var(--font-display, inherit);
      letter-spacing: 0.06em;
      color: #1a1030;
      background: linear-gradient(90deg, #fff59d, #ffd1f2, #b8f4ff);
      box-shadow: 0 1cqw 3cqw rgb(0 0 0 / 0.4);
    }

    /* Deluxe y coleccionista: marco con placa del logo. */
    :host([data-finish='deluxe']) .frame,
    :host([data-finish='collector']) .frame {
      padding: 3.6cqw 3.6cqw 0;
      background: linear-gradient(160deg, #1b1c22, #07080b);
      box-shadow: inset 0 0 0 0.9cqw #d8b25a, inset 0 0 0 1.4cqw rgb(0 0 0 / 0.6);
    }
    :host([data-finish='deluxe']) .cover,
    :host([data-finish='collector']) .cover {
      border-radius: 1.6cqw 1.6cqw 0 0;
      box-shadow: 0 0 0 0.5cqw rgb(216 178 90 / 0.55);
    }
    .plate {
      flex: none;
      display: grid;
      justify-items: center;
      gap: 1.6cqw;
      padding: 3cqw 6cqw 4.4cqw;
    }
    .plate .logo {
      max-width: 72cqw;
      height: 13cqw;
      object-fit: contain;
      filter: drop-shadow(0 0.6cqw 1.2cqw rgb(0 0 0 / 0.8));
    }
    .plate__ed {
      font: 700 max(7px, 3.6cqw) / 1 var(--font-display, inherit);
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #e8c877;
    }
    .title {
      font: 800 max(10px, 6.5cqw) / 1.05 var(--font-display, inherit);
      text-align: center;
    }
    :host([data-finish='collector']) .frame {
      background: linear-gradient(150deg, #fff1bf, #d9a63e 30%, #8f6115 55%, #f3d27a 78%, #a8761f);
      box-shadow: inset 0 0 0 0.9cqw rgb(255 255 255 / 0.35), inset 0 0 6cqw rgb(80 50 0 / 0.45);
    }
    :host([data-finish='collector']) .plate {
      background: linear-gradient(180deg, #121318, #050608);
      margin: 0 -3.6cqw;
      padding-inline: 9cqw;
      border-top: 0.8cqw solid #e8c877;
    }
    .seal {
      position: absolute;
      top: 6cqw;
      left: 6cqw;
      display: grid;
      place-items: center;
      width: 13cqw;
      height: 13cqw;
      border-radius: 50%;
      font-size: max(9px, 7cqw);
      color: #5a3b05;
      background: radial-gradient(circle at 35% 30%, #fff6cf, #e5b84a 55%, #a87a1f);
      box-shadow: 0 1cqw 3cqw rgb(0 0 0 / 0.5), inset 0 0 0 0.7cqw rgb(255 255 255 / 0.35);
    }
    .serial {
      position: absolute;
      right: 5cqw;
      bottom: 31cqw;
      padding: 1cqw 2.2cqw;
      border-radius: 1cqw;
      font: 700 max(7px, 3.8cqw) / 1 var(--font-mono, monospace);
      color: #f3d27a;
      background: rgb(0 0 0 / 0.72);
    }

    /* ---------- Arte completo: captura a toda la carta ---------- */
    .art {
      position: absolute;
      inset: 0;
      background: #111 center / cover no-repeat;
      transform: scale(1.04);
    }
    .vignette {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(120% 80% at 50% 40%, transparent 40%, rgb(0 0 0 / 0.55)),
        linear-gradient(180deg, rgb(0 0 0 / 0.35), transparent 25% 55%, rgb(0 0 0 / 0.7));
    }
    .center {
      position: absolute;
      left: 6cqw;
      right: 6cqw;
      top: 50%;
      display: grid;
      justify-items: center;
    }
    .logo--big {
      width: 100%;
      max-height: 38cqw;
      object-fit: contain;
      filter: drop-shadow(0 1cqw 3cqw rgb(0 0 0 / 0.9));
    }
    .title--big {
      font-size: max(14px, 10cqw);
      text-shadow: 0 1cqw 3cqw rgb(0 0 0 / 0.9);
    }

    /* ---------- Steelbook: metal cepillado, arte grabado y logo en relieve ---------- */
    .metal {
      position: absolute;
      inset: 0;
      background:
        repeating-linear-gradient(90deg, rgb(255 255 255 / 0.05) 0 0.3cqw, rgb(0 0 0 / 0.05) 0.3cqw 0.7cqw),
        linear-gradient(160deg, #6b717a, #2b2f35 26%, #8d949e 47%, #33373e 68%, #5c626b);
      box-shadow:
        inset 0 0 0 2.2cqw rgb(255 255 255 / 0.22),
        inset 0 0 0 2.8cqw rgb(0 0 0 / 0.22),
        inset 0 0 0 4.4cqw rgb(255 255 255 / 0.08);
    }
    .etch {
      position: absolute;
      inset: 0;
      background: center top / cover no-repeat;
      filter: grayscale(1) contrast(1.35);
      mix-blend-mode: overlay;
      opacity: 0.55;
    }
    .gloss {
      position: absolute;
      inset: 0;
      background: linear-gradient(115deg, transparent 30%, rgb(255 255 255 / 0.45) 42%, transparent 52%);
      mix-blend-mode: overlay;
    }
    .center--steel {
      top: 50%;
      transform: translateY(-50%);
    }
    .logo--steel {
      width: 100%;
      max-height: 42cqw;
      object-fit: contain;
      filter: grayscale(1) brightness(1.6) contrast(1.05) drop-shadow(0 -0.35cqw 0 rgb(255 255 255 / 0.55)) drop-shadow(0 0.5cqw 0 rgb(0 0 0 / 0.7)) drop-shadow(0 1.5cqw 3cqw rgb(0 0 0 / 0.6));
    }
    .title--steel {
      color: #e9ecf0;
      text-shadow: 0 0.35cqw 0 rgb(0 0 0 / 0.5);
    }
    .stamp {
      position: absolute;
      left: 50%;
      bottom: 5cqw;
      transform: translateX(-50%);
      font: 700 max(7px, 3.6cqw) / 1 var(--font-display, inherit);
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: rgb(225 230 236 / 0.75);
      text-shadow: 0 -0.3cqw 0 rgb(0 0 0 / 0.6);
    }

    .logo {
      display: block;
      user-select: none;
    }

    /* ================= Caja física en 3D ================= */
    :host(.boxed) {
      overflow: visible;
      transform-style: preserve-3d;
      background: none;
      --case: #121317;
      --case-edge: #2a2c33;
      --band: #0b0c0f;
      --band-ink: #f1f2f5;
      --depth: 10cqw;
      --w: 76cqw;
      --h: 107cqw;
      --ink-soft: rgb(255 255 255 / 0.68);
      --logo-filter: brightness(0) invert(1);
    }
    .box {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      /* Dentro de un escenario 3D que ya pone perspectiva (ficha): \`--box-persp: none\` (dos perspectivas anidadas
         aplanaban la caja: se veía la portada en espejo al girarla). */
      perspective: var(--box-persp, 260cqw);
      transform-style: preserve-3d;
    }
    .case {
      position: relative;
      width: var(--w);
      height: var(--h);
      margin-left: 6cqw;
      transform-style: preserve-3d;
      transform: rotateX(-3deg) rotateY(22deg);
      animation: case-sway 7s ease-in-out infinite alternate;
    }
    .case.still {
      animation: none;
      transform: none;
    }
    @keyframes case-sway {
      from { transform: rotateX(-4deg) rotateY(22deg); }
      to { transform: rotateX(-1deg) rotateY(40deg); }
    }
    /* Trasera (al girar la ficha): la misma caja vista por detrás, con el lomo al otro lado. */
    .case.is-back {
      margin-left: 0;
      margin-right: 6cqw;
      transform: rotateX(-3deg) rotateY(202deg);
      animation-name: case-sway-back;
    }
    .case.is-back.still {
      transform: rotateY(180deg);
    }
    @keyframes case-sway-back {
      from { transform: rotateX(-4deg) rotateY(202deg); }
      to { transform: rotateX(-1deg) rotateY(220deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .case { animation: none; }
    }
    .side {
      position: absolute;
      backface-visibility: hidden;
      filter: var(--case-filter, none);
      background: var(--case);
    }
    .side--front,
    .side--back {
      inset: 0;
      border-radius: 1.4cqw;
      padding: 2cqw;
      display: flex;
      flex-direction: column;
      box-shadow: inset 0 0 0 0.5cqw var(--case-edge), inset 0 0 3cqw rgb(255 255 255 / 0.05);
    }
    .side--front {
      transform: translateZ(calc(var(--depth) / 2));
    }
    .side--back {
      transform: rotateY(180deg) translateZ(calc(var(--depth) / 2));
    }
    .side--spine,
    .side--edge {
      top: 0;
      bottom: 0;
      left: calc(50% - var(--depth) / 2);
      width: var(--depth);
    }
    .side--spine {
      transform: rotateY(-90deg) translateZ(calc(var(--w) / 2));
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3cqw;
      overflow: hidden;
      background: linear-gradient(90deg, rgb(0 0 0 / 0.35), transparent 30% 70%, rgb(0 0 0 / 0.35)), var(--case);
    }
    .side--edge {
      transform: rotateY(90deg) translateZ(calc(var(--w) / 2));
      background: repeating-linear-gradient(90deg, var(--case) 0 1.2cqw, var(--case-edge) 1.2cqw 1.6cqw);
    }
    .side--top,
    .side--bottom {
      left: 0;
      right: 0;
      top: calc(50% - var(--depth) / 2);
      height: var(--depth);
      background: linear-gradient(180deg, var(--case-edge), var(--case));
    }
    .side--top {
      transform: rotateX(90deg) translateZ(calc(var(--h) / 2));
    }
    .side--bottom {
      transform: rotateX(-90deg) translateZ(calc(var(--h) / 2));
    }
    /* Franja de arriba (como la de las cajas de consola), sin logos de marcas. */
    .band {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 7cqw;
      padding: 0 2.4cqw;
      margin-bottom: 1.6cqw;
      border-radius: 0.8cqw;
      background: var(--band);
      color: var(--band-ink);
      font: 800 max(7px, 3.4cqw) / 1 var(--font-display, inherit);
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .band__logo {
      height: 4.4cqw;
      max-width: 48cqw;
      object-fit: contain;
      object-position: left center;
      filter: var(--logo-filter);
    }
    .band span {
      margin-left: auto;
    }
    .band--spine {
      width: 100%;
      margin: 0;
      padding: 1cqw;
      border-radius: 0;
      height: 12cqw;
      justify-content: center;
    }
    .band--spine .band__logo {
      width: 100%;
      height: 100%;
      max-width: none;
      object-position: center;
    }
    .sleeve {
      position: relative;
      flex: 1;
      overflow: hidden;
      border-radius: 0.8cqw;
      container-type: inline-size;
      box-shadow: 0 0 0 0.4cqw rgb(255 255 255 / 0.06);
    }
    /* Funda de plástico: reflejo por encima de la carátula. */
    .sleeve::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(115deg, rgb(255 255 255 / 0.16), transparent 32% 62%, rgb(255 255 255 / 0.07));
      pointer-events: none;
    }
    .spine__title {
      writing-mode: vertical-rl;
      font: 800 max(8px, 4.6cqw) / 1 var(--font-display, inherit);
      color: var(--band-ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-height: 70cqw;
    }
    .spine__studio {
      margin-top: auto;
      margin-bottom: 3cqw;
      writing-mode: vertical-rl;
      font: 600 max(7px, 2.8cqw) / 1 var(--font-body, inherit);
      color: var(--ink-soft);
      white-space: nowrap;
      overflow: hidden;
      max-height: 26cqw;
    }
    .back__art {
      height: 42%;
      border-radius: 0.8cqw;
      background: #111 center / cover no-repeat;
    }
    .back__body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2cqw;
      padding: 3cqw 1.6cqw 0;
      min-height: 0;
    }
    .back__body b {
      font: 800 max(9px, 4.6cqw) / 1.1 var(--font-display, inherit);
      color: var(--band-ink);
    }
    .back__body p {
      margin: 0;
      font-size: max(7px, 3.2cqw);
      line-height: 1.35;
      color: var(--ink-soft);
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 6;
      -webkit-box-orient: vertical;
      /* En las cajas bajas (Game Boy, DS…) se recorta antes de meterse bajo el pie. */
      min-height: 0;
    }
    :host([data-platform='gb']) .back__body p,
    :host([data-platform='gbc']) .back__body p,
    :host([data-platform='gba']) .back__body p,
    :host([data-platform='ds']) .back__body p,
    :host([data-platform='3ds']) .back__body p {
      -webkit-line-clamp: 4;
    }
    /* Cajas apaisadas (N64, y las SNES/N64 con foto de la caja real): menos texto detrás y la imagen más baja. */
    :host([data-platform='n64']) .back__body p,
    :host(.is-wide) .back__body p {
      -webkit-line-clamp: 2;
    }
    :host([data-platform='n64']) .back__art,
    :host(.is-wide) .back__art {
      height: 36%;
    }
    .back__foot {
      flex-shrink: 0;
      margin-top: auto;
      margin-bottom: 1.4cqw;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
    }
    /* Logo de la consola en la trasera, sobre una placa con el color de la franja (así siempre contrasta). */
    .back__logo {
      display: flex;
      align-items: center;
      padding: 1.6cqw 2.4cqw;
      background: var(--band);
      border-radius: 1cqw;
    }
    .back__logo img {
      display: block;
      height: 5.4cqw;
      width: auto;
      max-width: 26cqw;
      object-fit: contain;
      filter: var(--logo-filter);
    }
    .barcode {
      width: 22cqw;
      height: 9cqw;
      border: 0.8cqw solid #fff;
      background: repeating-linear-gradient(90deg, #111 0 0.5cqw, #fff 0.5cqw 0.9cqw, #111 0.9cqw 1.2cqw, #fff 1.2cqw 2cqw);
    }

    /* ---------- Una caja por consola: forma, colores y tono del logo ---------- */
    /* Blu-ray: más baja y algo más fina. */
    :host([data-platform='ps3']),
    :host([data-platform='ps4']),
    :host([data-platform='ps5']),
    :host([data-platform='xone']),
    :host([data-platform='xseries']),
    :host([data-platform='wiiu']) {
      --w: 78cqw;
      --h: 98cqw;
      --depth: 9cqw;
    }
    /* Estrechas y delgadas: cartucho de Switch y UMD de PSP. */
    :host([data-platform='switch']),
    :host([data-platform='psp']) {
      --w: 64cqw;
      --h: 104cqw;
      --depth: 7cqw;
    }
    :host([data-platform='vita']) {
      --w: 66cqw;
      --h: 84cqw;
      --depth: 7cqw;
    }
    /* Estuche de DS / 3DS: casi cuadrado. */
    :host([data-platform='ds']),
    :host([data-platform='3ds']) {
      --w: 76cqw;
      --h: 84cqw;
      --depth: 9cqw;
    }
    /* Caja de CD (jewel case): apaisada y fina. */
    :host([data-platform='ps1']),
    :host([data-platform='dreamcast']) {
      --w: 84cqw;
      --h: 76cqw;
      --depth: 7cqw;
    }
    /* Cajas de cartón de cartucho: gruesas. */
    :host([data-platform='nes']),
    :host([data-platform='snes']) {
      --w: 76cqw;
      --h: 104cqw;
      --depth: 16cqw;
    }
    :host([data-platform='n64']) {
      --w: 88cqw;
      --h: 66cqw;
      --depth: 18cqw;
    }
    :host([data-platform='gb']),
    :host([data-platform='gbc']),
    :host([data-platform='gba']) {
      --w: 74cqw;
      --h: 76cqw;
      --depth: 15cqw;
    }
    /* Estuche de bisagra de SEGA: algo más grueso. */
    :host([data-platform='megadrive']),
    :host([data-platform='sms']) {
      --depth: 12cqw;
    }
    /* Cartón: sin brillo de plástico. */
    :host([data-platform='nes']) .sleeve::after,
    :host([data-platform='snes']) .sleeve::after,
    :host([data-platform='n64']) .sleeve::after,
    :host([data-platform='gb']) .sleeve::after,
    :host([data-platform='gbc']) .sleeve::after,
    :host([data-platform='gba']) .sleeve::after {
      background: linear-gradient(115deg, rgb(255 255 255 / 0.06), transparent 40%);
    }

    :host([data-platform='nes']) {
      --case: #1b1b1e;
      --band: #0c0c0e;
    }
    :host([data-platform='snes']) {
      --case: #d6d6da;
      --case-edge: #a9a9b0;
      --band: #2b2b31;
      --logo-filter: none;
      --ink-soft: #33363c;
    }
    :host([data-platform='n64']) {
      --case: #111113;
      --band: #0a0a0c;
      --logo-filter: none;
    }
    :host([data-platform='gamecube']) {
      --case: #121214;
      --band: #1a1530;
    }
    :host([data-platform='gb']) {
      --case: #e6e2d6;
      --case-edge: #bdb8aa;
      --band: #26262c;
      --ink-soft: #3a3d44;
    }
    :host([data-platform='gbc']) {
      --case: #f1f1f3;
      --case-edge: #c9c9cf;
      --band: #ffffff;
      --band-ink: #1b1e24;
      --logo-filter: none;
      --ink-soft: #3a3d44;
    }
    :host([data-platform='gba']) {
      --case: #2a2366;
      --case-edge: #4b42a3;
      --band: #1c174a;
    }
    :host([data-platform='ds']) {
      --case: #e9eaee;
      --case-edge: #c3c6cd;
      --band: #f6f6f8;
      --band-ink: #1b1e24;
      --logo-filter: brightness(0);
      --ink-soft: #3a3e45;
    }
    :host([data-platform='3ds']) {
      --case: #f3f3f5;
      --case-edge: #cfd2d8;
      --band: #ffffff;
      --band-ink: #c8102e;
      --logo-filter: none;
      --ink-soft: #3a3e45;
    }
    :host([data-platform='ps1']) {
      --case: rgb(20 20 24 / 0.85);
      --case-edge: rgb(255 255 255 / 0.25);
      --band: #050506;
    }
    :host([data-platform='ps2']) {
      --case: #101012;
      --band: linear-gradient(180deg, #1a1a1d, #050506);
      --band-ink: #c9ccd2;
    }
    :host([data-platform='ps3']) {
      --case: #0e0e10;
      --band: linear-gradient(180deg, #eef0f3, #a9aeb6 55%, #d7dade);
      --band-ink: #18191c;
      --logo-filter: brightness(0);
    }
    :host([data-platform='ps4']) {
      --case: #1d5bc4;
      --case-edge: #3d7fe6;
      --band: linear-gradient(180deg, #2a6ad6, #134aa8);
    }
    :host([data-platform='ps5']) {
      --case: #1f56b8;
      --case-edge: #4a86e8;
      --band: #f7f8fa;
      --band-ink: #101114;
      --logo-filter: brightness(0);
    }
    :host([data-platform='psp']) {
      --case: rgb(16 16 20 / 0.9);
      --case-edge: rgb(255 255 255 / 0.22);
      --band: #050506;
    }
    :host([data-platform='vita']) {
      --case: #15171d;
      --band: #0a0b0e;
    }
    :host([data-platform='xbox']) {
      --case: #121212;
      --case-edge: #2c2c2c;
      --band: linear-gradient(180deg, #1a1a1a 80%, #5fb800 80%);
      --logo-filter: none;
    }
    :host([data-platform='x360']) {
      --case: #2f8f2f;
      --case-edge: #59b84a;
      --band: linear-gradient(180deg, #8bd14a, #3f9a2a);
    }
    :host([data-platform='xone']) {
      --case: #107c10;
      --case-edge: #2fa52f;
      --band: #107c10;
    }
    :host([data-platform='xseries']) {
      --case: #0f7a0f;
      --case-edge: #2fa52f;
      --band: linear-gradient(180deg, #121314 82%, #2fbf2f 82%);
    }
    :host([data-platform='wii']) {
      --case: #f3f4f6;
      --case-edge: #cfd3d9;
      --band: linear-gradient(180deg, #ffffff 80%, #9aa1ab 80%);
      --band-ink: #6b717a;
      --ink-soft: #3a3e45;
      --logo-filter: none;
    }
    :host([data-platform='wiiu']) {
      --case: #179ad6;
      --case-edge: #5cc2ee;
      --band: linear-gradient(180deg, #2bb0ea, #0b86c2);
    }
    :host([data-platform='switch']) {
      --case: #e60012;
      --case-edge: #ff4d58;
      --band: #e60012;
    }
    /* SEGA: Master System blanca con cuadrícula, Mega Drive negra con cuadrícula. */
    :host([data-platform='sms']) {
      --case: #f2f2f2;
      --case-edge: #c9c9c9;
      --band: repeating-linear-gradient(90deg, #fff 0 2.4cqw, #d8d8d8 2.4cqw 2.6cqw), #fff;
      --band-ink: #c8102e;
      --logo-filter: none;
      --ink-soft: #3a3e45;
    }
    :host([data-platform='megadrive']) {
      --case: #0f0f11;
      --band: repeating-linear-gradient(90deg, #0a0a0b 0 2.4cqw, #2a2a2e 2.4cqw 2.6cqw), #0a0a0b;
    }
    :host([data-platform='saturn']) {
      --case: #101014;
      --band: #0a0a0d;
    }
    :host([data-platform='dreamcast']) {
      --case: rgb(235 238 244 / 0.85);
      --case-edge: #c9ced8;
      --band: #f6f7f9;
      --band-ink: #1d47a8;
      --logo-filter: none;
      --ink-soft: #3a3e45;
    }
    /* PC: caja de DVD transparente con franja blanca. */
    :host([data-platform='pc']) {
      --case: rgb(210 220 235 / 0.22);
      --case-edge: rgb(255 255 255 / 0.4);
      --band: #e9edf2;
      --band-ink: #1b1e24;
      --logo-filter: brightness(0);
    }
    /* Cajas claras: textos de la trasera y el lomo en oscuro. */
    :host([data-platform='wii']) .back__body b,
    :host([data-platform='wii']) .spine__title,
    :host([data-platform='snes']) .back__body b,
    :host([data-platform='snes']) .spine__title,
    :host([data-platform='gb']) .back__body b,
    :host([data-platform='gb']) .spine__title,
    :host([data-platform='gbc']) .back__body b,
    :host([data-platform='gbc']) .spine__title,
    :host([data-platform='ds']) .back__body b,
    :host([data-platform='ds']) .spine__title,
    :host([data-platform='3ds']) .back__body b,
    :host([data-platform='3ds']) .spine__title,
    :host([data-platform='sms']) .back__body b,
    :host([data-platform='sms']) .spine__title,
    :host([data-platform='dreamcast']) .back__body b,
    :host([data-platform='dreamcast']) .spine__title {
      color: #1d2026;
    }
    /* Steelbook: de metal, sin franja. */
    :host(.boxed[data-finish='steelbook']) {
      --case-edge: #9aa1ab;
      --band: #2b2f35;
      --band-ink: #f1f2f5;
      --ink-soft: rgb(255 255 255 / 0.75);
    }
    :host(.boxed[data-finish='steelbook']) .side {
      background: linear-gradient(160deg, #6b717a, #2b2f35 40%, #8d949e 60%, #3a3f46);
    }
    :host(.boxed[data-finish='steelbook']) .band--spine,
    :host(.boxed[data-finish='steelbook']) .side--front > .band {
      display: none;
    }
    /* Coleccionista: caja gruesa negra con cantos y franja dorados. */
    :host(.boxed[data-finish='collector']) {
      --case: #15120a;
      --case-edge: #e8c877;
      --band: linear-gradient(90deg, #b8862a, #f3d27a, #b8862a);
      --band-ink: #2a1c02;
      --ink-soft: rgb(255 255 255 / 0.72);
      --depth: 18cqw;
    }
    /* Precintada: el dorso del juego ocupa la carátula y un film de plástico con brillo por encima. */
    .sealed__art {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      aspect-ratio: auto;
    }
    :host(.sealed) .sleeve::after {
      background:
        linear-gradient(115deg, rgb(255 255 255 / 0.28), transparent 26% 58%, rgb(255 255 255 / 0.14) 70%, transparent 80%),
        repeating-linear-gradient(35deg, transparent 0 9cqw, rgb(255 255 255 / 0.05) 9cqw 9.6cqw);
    }
    :host(.boxed[data-finish='collector']) .back__body b,
    :host(.boxed[data-finish='collector']) .spine__title {
      color: #f3d27a;
    }

    /* ================= Cine: cajas de Blu-ray y 4K ================= */
    /* Blu-ray: estuche azul translúcido, más bajo que un DVD, con la franja de arriba y el disco. */
    :host([data-platform='bluray']),
    :host([data-platform='uhd']) {
      --w: 78cqw;
      --h: 100cqw;
      --depth: 8cqw;
      --band-ink: #fff;
      --ink-soft: rgb(255 255 255 / 0.74);
    }
    :host([data-platform='bluray']) {
      --case: linear-gradient(160deg, rgb(52 128 240 / 0.92), rgb(16 76 190 / 0.9) 45%, rgb(30 104 226 / 0.92));
      --case-edge: rgb(150 200 255 / 0.65);
      --band: linear-gradient(180deg, #4b95ff, #1462de 55%, #0b4dbd);
    }
    /* 4K Ultra HD: estuche negro con la franja negra y letras plateadas. */
    :host([data-platform='uhd']) {
      --case: linear-gradient(160deg, #18191d, #060607 50%, #121316);
      --case-edge: #3a3c43;
      --band: linear-gradient(180deg, #2a2b30, #050506 70%);
    }
    :host([data-platform='bluray']) .side,
    :host([data-platform='uhd']) .side {
      background: var(--case);
    }
    /* Plástico: brillo de arriba abajo, canto biselado y el relieve del logo de la caja. */
    :host([data-platform='bluray']) .side--front::after,
    :host([data-platform='uhd']) .side--front::after,
    :host([data-platform='bluray']) .side--back::after,
    :host([data-platform='uhd']) .side--back::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      background:
        linear-gradient(105deg, rgb(255 255 255 / 0.2), transparent 22% 60%, rgb(255 255 255 / 0.1) 72%, transparent 82%),
        linear-gradient(180deg, rgb(255 255 255 / 0.12), transparent 8%);
      box-shadow: inset 0 0 0 0.35cqw rgb(255 255 255 / 0.28), inset 0 0.6cqw 0.6cqw rgb(255 255 255 / 0.12);
    }
    :host([data-platform='bluray']) .side--spine {
      background:
        linear-gradient(90deg, rgb(0 0 0 / 0.3), transparent 25% 75%, rgb(0 0 0 / 0.3)),
        linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 30%),
        #1a5fd0;
    }
    :host([data-platform='uhd']) .side--spine {
      background: linear-gradient(90deg, rgb(255 255 255 / 0.06), transparent 25% 75%, rgb(255 255 255 / 0.06)), #0a0a0c;
    }
    /* Canto de apertura: las pestañas del estuche. */
    :host([data-platform='bluray']) .side--edge {
      background: repeating-linear-gradient(180deg, #1c63d6 0 6cqw, #0f4bb0 6cqw 6.6cqw);
    }
    :host([data-platform='uhd']) .side--edge {
      background: repeating-linear-gradient(180deg, #0d0d10 0 6cqw, #26272c 6cqw 6.6cqw);
    }
    /* Coleccionista y Steelbook mandan sobre el azul/negro del estuche también en el lomo y el canto. */
    :host(.boxed[data-finish='collector'][data-platform]) .side--spine {
      background: linear-gradient(90deg, rgb(0 0 0 / 0.4), transparent 25% 75%, rgb(0 0 0 / 0.4)), #15120a;
      box-shadow: inset 0.5cqw 0 0 #e8c877, inset -0.5cqw 0 0 #e8c877;
    }
    :host(.boxed[data-finish='collector'][data-platform]) .side--edge {
      background: repeating-linear-gradient(180deg, #15120a 0 6cqw, #b8862a 6cqw 6.6cqw);
    }
    :host(.boxed[data-finish='steelbook'][data-platform]) .side--edge {
      background: linear-gradient(160deg, #6b717a, #2b2f35 40%, #8d949e 60%, #3a3f46);
    }
    .band--movie {
      justify-content: center;
      gap: 1.4cqw;
      height: 8cqw;
      text-transform: none;
      letter-spacing: 0;
      box-shadow: inset 0 -0.4cqw 0 rgb(0 0 0 / 0.25), inset 0 0.4cqw 0 rgb(255 255 255 / 0.25);
    }
    .bd-disc {
      flex: none;
      width: 5cqw;
      height: 5cqw;
      border-radius: 50%;
      background:
        radial-gradient(circle, #0d0e13 0 0.8cqw, transparent 0.9cqw),
        radial-gradient(circle, transparent 0 1.6cqw, rgb(255 255 255 / 0.5) 1.7cqw 1.9cqw, transparent 2cqw),
        conic-gradient(from 30deg, #f4f7ff, #a9c8ff, #ffd6f5, #c6fff0, #f4f7ff, #9fc0ff, #f4f7ff);
      box-shadow: 0 0 1.2cqw rgb(255 255 255 / 0.55);
    }
    .bd-mark {
      font: italic 800 max(8px, 4.2cqw) / 1 var(--font-display, inherit);
      letter-spacing: -0.02em;
      color: #fff;
      text-shadow: 0 0.3cqw 0.6cqw rgb(0 0 0 / 0.35);
    }
    .bd-sub {
      margin-left: 0 !important;
      font: 700 max(6px, 2.5cqw) / 1 var(--font-body, inherit);
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: rgb(255 255 255 / 0.85);
    }
    :host([data-platform='uhd']) .bd-mark {
      font-size: max(9px, 5cqw);
      font-style: normal;
      background: linear-gradient(180deg, #ffffff, #c8ccd4 45%, #7d828c 55%, #eef0f4);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      text-shadow: none;
    }
    :host([data-platform='uhd']) .bd-disc {
      background:
        radial-gradient(circle, #0d0e13 0 0.8cqw, transparent 0.9cqw),
        conic-gradient(from 30deg, #ffffff, #8d939e, #ffffff, #b9bec7, #ffffff);
    }
    .band--spine.band--movie {
      height: 10cqw;
      padding: 0;
    }
    .band--spine .bd-mark {
      font-size: max(7px, 3.4cqw);
    }
    .bd-specs {
      display: flex;
      flex-wrap: wrap;
      gap: 1cqw;
    }
    .bd-specs span {
      padding: 0.7cqw 1.2cqw;
      border-radius: 0.6cqw;
      border: 0.3cqw solid rgb(255 255 255 / 0.4);
      font: 700 max(6px, 2.4cqw) / 1 var(--font-mono, monospace);
      color: var(--band-ink);
      background: rgb(0 0 0 / 0.18);
    }
    :host([data-platform='bluray']) .back__body p,
    :host([data-platform='uhd']) .back__body p {
      -webkit-line-clamp: 5;
    }
    .back__logo--movie {
      padding: 1.2cqw 1.8cqw;
    }
    .back__logo--movie .bd-mark {
      font-size: max(7px, 3cqw);
      white-space: nowrap;
    }
    :host([data-platform='bluray']) .back__foot,
    :host([data-platform='uhd']) .back__foot {
      gap: 1.2cqw;
      align-items: center;
    }
    :host([data-platform='bluray']) .back__foot .mc,
    :host([data-platform='uhd']) .back__foot .mc {
      min-width: 8cqw;
      height: 7.5cqw;
      font-size: max(7px, 3.6cqw);
    }
    :host([data-platform='bluray']) .back__foot .barcode,
    :host([data-platform='uhd']) .back__foot .barcode {
      width: 16cqw;
      height: 7.5cqw;
      margin-left: auto;
    }
    .oscar,
    .laurel {
      display: inline-flex;
      align-items: baseline;
      gap: 0.8cqw;
      font: 800 max(7px, 3cqw) / 1 var(--font-display, inherit);
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #2a1c02;
      background: linear-gradient(135deg, #fff1bf, #e2b552 45%, #a8761f 70%, #f3d27a);
      border-radius: 1cqw;
      box-shadow: 0 0.8cqw 2cqw rgb(0 0 0 / 0.45), inset 0 0 0 0.3cqw rgb(255 255 255 / 0.35);
    }
    .oscar {
      padding: 1.2cqw 1.6cqw;
      font-size: max(6px, 2.5cqw);
      white-space: nowrap;
    }
    .oscar b,
    .laurel b {
      font-size: 1.35em;
    }
    /* Óscar en la portada: medalla dorada arriba a la derecha. */
    .laurel {
      position: absolute;
      top: 3.5cqw;
      right: 3.5cqw;
      padding: 1.2cqw 1.8cqw;
      font-size: max(6px, 2.6cqw);
    }
  `,
})
export class GameCardComponent {
  readonly card = input.required<Pick<Card, 'name' | 'imageSmall'> & Partial<Pick<Card, 'id' | 'imageLarge' | 'typeLine' | 'subtypes' | 'videogame' | 'facts'>>>();
  /** Imágenes grandes (ficha, revelado). */
  readonly large = input(false);
  /** Caja física en 3D (ficha, revelado, Inspeccionar). */
  readonly boxed = input(false);
  /** Sin balanceo (Inspeccionar, donde la gira el dedo). */
  readonly still = input(false);
  /** La caja vista por detrás (cara de atrás de la ficha al girarla). */
  readonly back = input(false);
  /** Caja precintada (boca abajo en el revelado): misma consola, pero sin carátula, título ni edición. */
  readonly sealed = input(false);

  protected readonly g = computed((): VideoGameInfo => this.card().videogame ?? { finish: 'standard' as const });
  /** Película (juego «Cine»): caja de Blu-ray (o 4K) en vez de la de una consola. */
  protected readonly movie = computed(() => this.g().kind === 'movie');
  protected readonly uhd = computed(() => this.platform() === 'uhd');
  protected readonly finish = computed(() => (this.sealed() ? 'standard' : this.g().finish));
  protected readonly coverUrl = computed(() => `url("${(this.large() && this.card().imageLarge) || this.card().imageSmall}")`);
  protected readonly artUrl = computed(() => `url("${this.g().art ?? (this.card().imageLarge || this.card().imageSmall)}")`);
  protected readonly meta = computed(() => [this.card().subtypes?.[0], this.card().typeLine].filter(Boolean).join(' · '));
  protected readonly mcBand = computed(() => {
    const s = this.g().score ?? 0;
    if (this.movie()) return s >= 75 ? 'high' : s >= 60 ? 'mid' : 'low';
    return s >= 75 ? 'high' : s >= 50 ? 'mid' : 'low';
  });
  protected readonly platform = computed(() => {
    const c = this.card();
    const own = this.g().platform;
    return isBoxPlatform(own) ? own : boxPlatform(c.subtypes?.[0], /^vg-(\w+?)-/.exec(c.id ?? '')?.[1] ?? c.name);
  });
  protected readonly platformName = computed(() => PLATFORMS[this.platform()].name);
  protected readonly logoSrc = computed(() => `platforms/${this.platform()}.svg`);
  /** Consola cuyo logo no cargó (se oculta en vez de enseñar una imagen rota). */
  protected readonly noLogo = signal<string | null>(null);
  protected readonly logoOk = computed(() => this.noLogo() !== this.platform());
  /** Texto de la franja de arriba de la caja: la edición (en la estándar, el soporte). */
  protected readonly band = computed(() => {
    const format = PLATFORMS[this.platform()].format;
    return ({ standard: format, preorder: 'Reserva', deluxe: 'Deluxe', fullart: 'Arte completo', steelbook: 'Steelbook', collector: 'Coleccionista' })[this.finish()];
  });
  /** Contraportada: «De qué va» recortado. */
  protected readonly blurb = computed(() => {
    const t = this.card().facts?.find((f) => f.label === 'De qué va')?.value ?? '';
    return t.length > 230 ? t.slice(0, 227).trimEnd() + '…' : t;
  });
  /** Proporción (ancho/alto) de la carátula cuando es la caja de verdad (`boxArt`): las de SNES y N64 eran apaisadas. */
  private readonly ratio = signal<number | null>(null);
  /** Con `boxArt`, la caja toma la forma de su foto (cabe en 88×104 cqw) y no recorta la portada; si no, la de la consola. */
  protected readonly realW = computed(() => this.realSize()?.[0] ?? null);
  protected readonly realH = computed(() => this.realSize()?.[1] ?? null);
  protected readonly wide = computed(() => !!this.realSize() && (this.ratio() ?? 0) > 1.1);
  private readonly realSize = computed(() => {
    const r = this.ratio();
    if (!r || !this.boxed() || this.sealed() || !this.g().boxArt) return null;
    const h = Math.min(104, 88 / r);
    return [`${(h * r).toFixed(2)}cqw`, `${h.toFixed(2)}cqw`] as const;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.boxed() || this.sealed() || !this.g().boxArt) return;
      const url = (this.large() && this.card().imageLarge) || this.card().imageSmall;
      const known = RATIOS.get(url);
      if (known) return this.ratio.set(known);
      this.ratio.set(null);
      const img = new Image();
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) return;
        const r = img.naturalWidth / img.naturalHeight;
        RATIOS.set(url, r);
        this.ratio.set(r);
      };
      img.src = url;
      onCleanup(() => (img.onload = null));
    });
  }

  protected readonly label = computed(() => this.sealed() ? 'Caja precintada' : [this.card().name, this.card().typeLine, this.card().subtypes?.[0]].filter(Boolean).join(', '));
}
