# Prompt para Claude Design · «Bloques» (sets de construcción en 3D)

Pégalo en Claude Design. Contexto técnico ya probado en `/bloques` (08-12-2026): el set se pinta en 3D con three.js a
partir de modelos de LDraw (piezas abiertas, CC BY 2.0) y se monta paso a paso, como su manual; las piezas de cada paso
caen desde arriba. Y lo más importante, **«Montarlo yo»**: en cada paso salen abajo, en una bandeja, las piezas de ese
paso (miniaturas 3D con ×N si hay varias iguales); su silueta se ve en el modelo y, al arrastrar una pieza, su silueta
se ilumina en amarillo; si la sueltas cerca, encaja con un rebote y vibración; si no, la pieza tiembla y vuelve. Al
completar un paso se pasa solo al siguiente. Cronómetro y «¡Montado! 61 piezas en 4:32» al final. Funciona en el móvil.

---

Diseña la colección **Bloques** para TCG Booster, una PWA (móvil primero, también ordenador) para abrir sobres
virtuales y coleccionar. Sigue el sistema visual de la app, «Bóveda nocturna»: interfaz neutra en tinta y perla, tema
oscuro, y el color reservado a las rarezas (común gris, poco común verde, rara azul, holo violeta, ultra naranja,
ilustración rosa, especial blanca, híper dorada). Tipos: Unbounded para títulos, Inter para texto y JetBrains Mono para
números. No uses la marca ni el logo de LEGO: la colección se llama «Bloques».

Cómo funciona:
- Cada **expansión** es un tema (Espacio, Ciudad, Castillo, Piratas…) con 6-10 sets reales modelados en 3D.
- Al abrir un **sobre** salen **bolsas de piezas** numeradas de un set («Bolsa 2 de 4 · Camión radar») y, a veces,
  **minifiguras** (la carta rara del sobre). La rareza va por set (los grandes son más raros) y por minifigura.
- Con todas las bolsas de un set, se desbloquea **Montar**: el set aparece en 3D y se monta paso a paso (barra de pasos,
  anterior/siguiente, reproducir, «Paso 9 de 28 · 61 de 140 piezas»). Al terminar, sello «Montado» y va a la estantería.
- **Estantería**: tus sets montados en una balda 3D (se pueden girar al tocarlos), con los que te faltan como hueco
  con silueta y las bolsas que llevas («2/4»).

Pantallas que necesito (móvil 390 px y ordenador ≥1280 px; con estados vacío, cargando y error):
1. **Revelado del sobre**: bolsa de piezas cerrada (plástico translúcido con número y el set impreso) que se rasga y
   enseña las piezas; minifigura como carta especial.
2. **Ficha del set**: imagen o 3D quieto, bolsas que tienes y te faltan, número de piezas, año, botón Montar (bloqueado
   con «Te faltan 2 bolsas»), y su rareza.
3. **Montarlo yo** (el más importante): escenario 3D con las siluetas del paso, bandeja de piezas para arrastrar con el
   pulgar (siempre a la vista, sin tapar el modelo), pieza «en la mano» mientras arrastras, acierto y fallo, paso y
   cronómetro, progreso de piezas, ayuda («¿dónde va?»), pausa, y la celebración al terminar (tiempo, récord, sello
   «Montado», compartir en el muro). También el modo **Ver montaje** (se monta solo: anterior/siguiente, reproducir).
4. **Estantería**: baldas por tema, sets montados, huecos, progreso del tema.
5. **Inventario de bolsas y minifiguras** (rejilla, filtros por tema y rareza).

Ten en cuenta: el 3D vive en un `<canvas>`; los controles van encima o debajo, sin tapar el modelo; el gesto de girar
no debe chocar con el scroll de la página (el escenario lleva `touch-action: none`). Texto ≥4,5:1 de contraste, botones
de al menos 44 px, foco visible.
