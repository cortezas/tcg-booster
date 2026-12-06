# Prompt para Claude Design: Contratos (06-12-2026)

Pegar en una conversación **nueva** de Claude Design. Si le conectas el repositorio, que mire lo que ya está hecho
(`src/app/features/contracts`) y le dé una vuelta, no que empiece de cero.

---

```
Contexto: TCG Booster, una PWA (Angular 20, móvil primero y también ordenador) para abrir sobres virtuales de cartas
coleccionables (Pokémon, One Piece, Magic, Yu-Gi-Oh!…) y cajas de armas de Counter-Strike 2, entre amigos. Textos en
español de España.

Sistema visual «Bóveda nocturna»: tema oscuro, UI neutra en tinta y perla, y el color reservado SOLO a las rarezas.
Tipografías: Unbounded (títulos), Inter (texto), JetBrains Mono (números). Referencia de pantallas y sistema:
https://claude.ai/artifact/Fo8Si6sg9gnXiaWb4ZXZfK
Colores de rareza de CS2: Grado militar #5b9bff, Restringido #a77bff, Clasificado #f06fc8, Encubierto #ff5d5d,
★ Excepcional (cuchillos y guantes) #f2c14e. Cartas: --tier-common…--tier-hyper en src/styles.scss.

Si tienes el repositorio conectado, lo que ya hay:
- Pantalla actual: src/app/features/contracts (contracts.page.html/.scss/.ts). Lógica pura en
  src/app/core/economy/contract.ts (no la cambies: escalera de rarezas, cuántas hacen falta, de qué caja sale).
- Inspección 2.5D del resultado: src/app/shared/components/cs2/inspeccion.component.ts.
- Tiles: src/app/shared/components/cs2/arma-tile.component.ts (armas) y shared/components/holo-card (cartas).
- Ruleta y revelado de las cajas (para que la animación de firmar esté a la altura): src/app/features/pack-opening.

QUÉ ES UN CONTRATO
Como los «contratos de intercambio» de CS2: metes repetidas de una rareza y te llevas UNA de la rareza siguiente.
- Armas: 10 de una rareza → 1 de la siguiente; 5 Encubierto → 1 ★ (cuchillo o guante). Puedes mezclar cajas: sale de
  una de las cajas que metes (más probable cuantas más armas de esa caja) con el desgaste medio de las que metes.
  Normales o StatTrak™, sin mezclar.
- Cartas: lo mismo dentro de una expansión (10 por 1, o más si la siguiente sale mucho menos).
- Siempre te quedas 1 copia de cada carta o arma.
- Se entra desde el menú lateral (Jugar → Contratos), el inventario y la página de cada caja de CS2.

QUÉ QUIERO
Rediseña la pantalla de Contratos en móvil (390 px) y ordenador (1440 px, que ocupe el ancho) para que sea de lo más
vistoso de la app, a la altura de la ruleta de las cajas:
1. Elegir juego (y expansión en cartas; normales/StatTrak™ en armas) y el contrato (p. ej. Grado militar → Restringido,
   con cuántas hacen falta y cuántas repetidas libres tienes).
2. Meter repetidas tocándolas (y sacarlas), con «Rellenar» automático. Que se vea bien cuántas llevas (7 de 10).
3. «Puede salir»: todas las posibles con su probabilidad; en armas, de qué caja; el desgaste que saldría.
4. Firmar: una animación memorable (ahora: se dibuja una firma, cae un sello del color de lo que sale y se abre la
   inspección). Propón algo mejor y con más tensión, como la ruleta: que la rareza que sale se note antes de verla.
5. Estados: sin repetidas, no te llegan para ningún contrato, firmando, error, y «con cuenta aún no disponible».
6. Accesible: contraste ≥4,5:1, foco visible, objetivos de 44 px, sin depender solo del color, respeta «reducir
   movimiento».

Entrega: pantallas de móvil y ordenador (estado vacío, eligiendo, contrato lleno, firmando, resultado) y las
especificaciones (medidas, colores, tiempos de la animación) para pasarlo a Angular.
```
