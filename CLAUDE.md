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
- Motor pendiente de decidir: web (Phaser + Capacitor) o Godot. Para producción, convertir los SVG en spritesheets PNG (x1/x2/x3).

## Historial
- **2026-12-08** – Barco fenicio en 16 direcciones con cámara estilo Patrician, efecto de casco dentro del agua, demo con joystick táctil y generador `ship3d.py`.

## Próximos pasos
- Barcos de otras facciones (trirreme griega, barco egipcio, pirata).
- Mapa del Mediterráneo con las ciudades comerciales.
- Elegir motor y exportar spritesheets PNG.
