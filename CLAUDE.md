# Bitácora del proyecto Ships

## Contexto
- Juego 2D **para móvil** (Android/iOS) sobre el comercio en el Mediterráneo antiguo: fenicios, griegos, egipcios y otras facciones.
- Roles del jugador: mercante, pirata o soldado.
- Estilo visual: cámara alta oblicua tipo *Patrician* (no cenital), barcos con muchas direcciones de giro.
- Todo debe pensarse para móvil: controles táctiles, botones grandes, orientación horizontal y buen rendimiento.

## Normas de trabajo
- Antes de aplicar cambios en los ficheros del proyecto, explicar los cambios y esperar la aprobación de Javier.
- Cada commit lleva una descripción de lo que se ha hecho; actualizar esta bitácora cuando los cambios lo requieran.

## Decisiones técnicas
- Los barcos se generan con `tools/ship3d.py`: un modelo 3D sencillo (casco por cuadernas, cubierta, mástil, cofa, vela mallada, remos, timones, roda con cabeza de caballo) proyectado con cámara ortográfica a 48° y ordenado con el algoritmo del pintor. Así todas las direcciones son coherentes y la vela gira con el barco.
- La parte sumergida del casco y los remos se pintan en una capa inferior tintada de agua, con espuma en la línea de flotación, para que el barco parezca dentro del mar.
- Todos los sprites comparten el viewBox `-100 -125 200 200`: el punto (0,0) es el centro del barco en la línea de agua (50 % en x y 62,5 % en y del sprite).
- **Viento** (`src/wind.js`): dirección general que rola al azar con ruido 1D (máx. ~6°/s) y fuerza general 0..1 en ciclos de 20-40 s. Encima, un mapa de rachas con fbm (zonas de ~1300 u) que da fuerza local `base × (0,3 + 1,4 × racha)` y desvía la dirección ±30°; el mapa viaja con el viento. La dirección del viento se guarda como HACIA dónde sopla; la brújula muestra el nombre de DÓNDE viene.
- **Velocidad**: `v_objetivo = BASE × max(MIN_FACTOR, 1 + fuerza × cos(ángulo viento-proa))`. Fuerza 1 a favor = ×2; fuerza 1 en contra = ×0 (se para, `MIN_FACTOR = 0`; subirlo a ~0,25 simularía remar). La velocidad se acerca al objetivo con inercia (τ = 4 s acelerando, 2,5 s frenando). Hay deriva lateral por el viento de través; con la vela arriada el viento arrastra el barco.
- **Vela**: la verga busca quedar perpendicular al viento, limitada a ±60°. Hinchado = fuerza × |cos(viento − verga)|; con viento de proa la vela flamea en lugar de hincharse. Todo cambia de forma suave.
- **Barco en tiempo real**: `src/ship3d.js` porta el modelo de `ship3d.py` a JS y lo dibuja en canvas cada fotograma (≈500 primitivas ordenadas por profundidad) con rumbo continuo, escora (viento de través), cabeceo (viento de proa) y subida/bajada por el oleaje. Los SVG de `assets/` siguen generándose con Python.
- **Mar**: olas como partículas con crestas perpendiculares al viento local; tamaño, velocidad y borreguitos crecen con la fuerza. El agua se oscurece donde hay racha y se aclara en calma. Mundo de prueba de 9000×6000 u con islas generadas con semilla.
- **Cámara**: el mundo se dibuja con escala vertical `sin(48°)` para encajar con la perspectiva del barco. La cámara sigue al barco mirando por delante; arrastrar la libera durante 4 s.
- Motor pendiente de decidir: web (Phaser + Capacitor) o Godot. Para producción, convertir los SVG en spritesheets PNG (x1/x2/x3).

## Historial
- **2026-12-08** – Barco fenicio en 16 direcciones con cámara estilo Patrician, efecto de casco dentro del agua, demo con joystick táctil y generador `ship3d.py`.
- **2026-12-08** – Viento aleatorio por zonas, brújula, velocidad ×0..×2 con inercia, deriva, vela que se orienta/hincha/flamea y se puede arriar, olas y balanceo según el viento, barco dibujado en tiempo real, mar grande con islas, cámara libre, zoom y minimapa. Código separado en módulos `src/`.

## Próximos pasos
- Decidir si con viento en contra se puede avanzar a remo (`Ship.MIN_FACTOR`).
- Barcos de otras facciones (trirreme griega, barco egipcio, pirata).
- Mapa del Mediterráneo con las ciudades comerciales.
- Elegir motor y exportar spritesheets PNG.
