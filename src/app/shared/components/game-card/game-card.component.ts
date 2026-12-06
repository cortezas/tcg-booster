import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Card } from '../../../core/models';

/** Estilo de caja (consola): solo forma y colores, sin marcas. */
export type BoxPlatform = 'ps2' | 'ps3' | 'ps4' | 'ps5' | 'x360' | 'xone' | 'xseries' | 'wii' | 'wiiu' | 'switch' | 'pc';
/** Consolas de cada época (año del juego < límite). */
const ERAS: [number, BoxPlatform[]][] = [
  [2006, ['ps2', 'pc']],
  [2013, ['ps3', 'x360', 'wii', 'pc']],
  [2017, ['ps4', 'xone', 'wiiu', 'pc']],
  [2020, ['ps4', 'xone', 'switch']],
  [Infinity, ['ps5', 'xseries', 'switch']],
];
/** La caja de un juego: una consola de su época, la misma para todas sus ediciones (sale del id de Steam). */
export function boxPlatform(year: string | undefined, key: string): BoxPlatform {
  const y = Number(year) || 2020;
  const list = ERAS.find(([max]) => y < max)![1];
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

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
 * imita la de una consola de la época del juego (`platform`: forma, color y franja; DVD, Blu-ray, cartucho estrecho,
 * caja blanca, transparente de PC), sin logos ni nombres de marcas; Steelbook es de metal y coleccionista una caja gruesa dorada.
 */
@Component({
  selector: 'app-game-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  host: { '[attr.data-finish]': 'finish()', '[attr.data-platform]': 'boxed() ? platform() : null', '[class.boxed]': 'boxed()', role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    @if (boxed()) {
      <div class="box">
        <div class="case" [class.still]="still()">
          <div class="side side--front">
            <div class="band"><span>{{ band() }}</span><i>{{ card().subtypes?.[0] }}</i></div>
            <div class="sleeve"><ng-container [ngTemplateOutlet]="front" /></div>
          </div>
          <div class="side side--spine">
            <div class="band band--spine"></div>
            <b class="spine__title">{{ card().name }}</b>
            <span class="spine__studio">{{ card().typeLine }}</span>
          </div>
          <div class="side side--edge"></div>
          <div class="side side--top"></div>
          <div class="side side--bottom"></div>
          <div class="side side--back">
            <div class="back__art" [style.background-image]="artUrl()"></div>
            <div class="back__body">
              <b>{{ card().name }}</b>
              <p>{{ blurb() }}</p>
              <div class="back__foot">
                @if (g().score; as s) { <i class="mc" [attr.data-mc]="mcBand()">{{ s }}</i> }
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
          @if (g().score; as s) { <i class="mc" [attr.data-mc]="mcBand()">{{ s }}</i> }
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
            @if (g().score; as s) { <i class="mc mc--corner" [attr.data-mc]="mcBand()">{{ s }}</i> }
            @if (finish() === 'preorder') { <span class="ribbon">Reserva</span> }
          </div>
          @if (finish() === 'deluxe' || finish() === 'collector') {
            <div class="plate">
              @if (g().logo) { <img class="logo" [src]="g().logo" alt="" draggable="false" /> } @else { <b class="title">{{ card().name }}</b> }
              <span class="plate__ed">{{ finish() === 'collector' ? 'Edición coleccionista' : 'Edición Deluxe' }}</span>
            </div>
          } @else {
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
    }
    .box {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      perspective: 260cqw;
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
    @media (prefers-reduced-motion: reduce) {
      .case { animation: none; }
    }
    .side {
      position: absolute;
      backface-visibility: hidden;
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
    .band i {
      font: 700 normal max(7px, 3cqw) / 1 var(--font-mono, monospace);
      letter-spacing: 0;
      opacity: 0.75;
    }
    .band--spine {
      width: 100%;
      margin: 0;
      border-radius: 0;
      height: 7cqw;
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
    }
    .back__foot {
      margin-top: auto;
      margin-bottom: 1.4cqw;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
    }
    .barcode {
      width: 22cqw;
      height: 9cqw;
      border: 0.8cqw solid #fff;
      background: repeating-linear-gradient(90deg, #111 0 0.5cqw, #fff 0.5cqw 0.9cqw, #111 0.9cqw 1.2cqw, #fff 1.2cqw 2cqw);
    }

    /* ---------- Una caja por consola (forma y colores; sin logos ni nombres de marcas) ---------- */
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
    /* Cartucho: estrecha y delgada. */
    :host([data-platform='switch']) {
      --w: 64cqw;
      --h: 104cqw;
      --depth: 7cqw;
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
    }
    :host([data-platform='x360']) {
      --case: #2f8f2f;
      --case-edge: #59b84a;
      --band: linear-gradient(180deg, #8bd14a, #3f9a2a);
      --band-ink: #fff;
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
    }
    :host([data-platform='wii']) .back__body b,
    :host([data-platform='wii']) .spine__title {
      color: #1d2026;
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
    /* PC: caja de DVD transparente con franja blanca. */
    :host([data-platform='pc']) {
      --case: rgb(210 220 235 / 0.22);
      --case-edge: rgb(255 255 255 / 0.4);
      --band: #e9edf2;
      --band-ink: #1b1e24;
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
    :host(.boxed[data-finish='collector']) .back__body b,
    :host(.boxed[data-finish='collector']) .spine__title {
      color: #f3d27a;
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

  protected readonly g = computed(() => this.card().videogame ?? { finish: 'standard' as const });
  protected readonly finish = computed(() => this.g().finish);
  protected readonly coverUrl = computed(() => `url("${(this.large() && this.card().imageLarge) || this.card().imageSmall}")`);
  protected readonly artUrl = computed(() => `url("${this.g().art ?? (this.card().imageLarge || this.card().imageSmall)}")`);
  protected readonly meta = computed(() => [this.card().subtypes?.[0], this.card().typeLine].filter(Boolean).join(' · '));
  protected readonly mcBand = computed(() => {
    const s = this.g().score ?? 0;
    return s >= 75 ? 'high' : s >= 50 ? 'mid' : 'low';
  });
  protected readonly platform = computed(() => {
    const c = this.card();
    return boxPlatform(c.subtypes?.[0], /^vg-(\d+)/.exec(c.id ?? '')?.[1] ?? c.name);
  });
  /** Texto de la franja de arriba de la caja: el formato del disco o la edición. */
  protected readonly band = computed(() => {
    const p = this.platform();
    const format = p === 'switch' ? 'Cartucho' : p === 'pc' ? 'PC · DVD' : ['ps2', 'x360', 'wii'].includes(p) ? 'DVD' : 'Blu-ray';
    return ({ standard: format, preorder: 'Reserva', deluxe: 'Deluxe', fullart: 'Arte completo', steelbook: 'Steelbook', collector: 'Coleccionista' })[this.finish()];
  });
  /** Contraportada: «De qué va» recortado. */
  protected readonly blurb = computed(() => {
    const t = this.card().facts?.find((f) => f.label === 'De qué va')?.value ?? '';
    return t.length > 230 ? t.slice(0, 227).trimEnd() + '…' : t;
  });
  protected readonly label = computed(() => [this.card().name, this.card().typeLine, this.card().subtypes?.[0]].filter(Boolean).join(', '));
}
