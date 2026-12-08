# Bitácora del proyecto Ships

## Contexto
- Juego 2D **para móvil** (Android/iOS) sobre el comercio en el Mediterráneo antiguo: fenicios, griegos, egipcios y otras facciones.
- Roles del jugador: mercante, pirata o soldado.
- Estilo visual: cámara alta oblicua tipo *Patrician* (no cenital), barcos con muchas direcciones de giro.
- Todo debe pensarse para móvil: controles táctiles, botones grandes, orientación horizontal y buen rendimiento.

## Documentación
- `docs/bitacora_juego.md`: bitácora del juego con todas sus características (qué hay hecho y qué está planificado). Mantenerla al día con cada cambio.
- Este fichero (`CLAUDE.md`): decisiones técnicas e historial.

## Normas de trabajo
- Antes de aplicar cambios en los ficheros del proyecto, explicar los cambios y esperar la aprobación de Javier.
- Cada commit lleva una descripción de lo que se ha hecho; actualizar esta bitácora cuando los cambios lo requieran.

## Decisiones técnicas
- Los barcos se generan con `tools/ship3d.py`: un modelo 3D sencillo (casco por cuadernas, cubierta, mástil, cofa, vela mallada, remos, timones, roda con cabeza de caballo) proyectado con cámara ortográfica a 48° y ordenado con el algoritmo del pintor. Así todas las direcciones son coherentes y la vela gira con el barco.
- La parte sumergida del casco y los remos se pintan en una capa inferior tintada de agua, con espuma en la línea de flotación, para que el barco parezca dentro del mar.
- Todos los sprites comparten el viewBox `-100 -125 200 200`: el punto (0,0) es el centro del barco en la línea de agua (50 % en x y 62,5 % en y del sprite).
- **Viento** (`src/wind.js`): depende sobre todo de la ZONA del mar: un campo fbm fijo en el mundo (zonas de ~3200 u) marca la fuerza y desvía la dirección ±70°, así que al alejarse de la posición inicial el viento cambia poco a poco. Con el tiempo solo cambia muy despacio: la dirección general rola máx. ~1°/s y la fuerza general (0,35..1) en ciclos de varios minutos. Encima hay rachas pequeñas (~1300 u, ±10°) que viajan despacio con el viento. Fuerza local = `base × (0,12 + 1,05 × zona) × (0,8 + 0,5 × racha)`. La dirección del viento se guarda como HACIA dónde sopla; la brújula muestra el nombre de DÓNDE viene.
- **Velocidad**: `v_objetivo = BASE × max(MIN_FACTOR, 1 + fuerza × cos(ángulo viento-proa))`. Fuerza 1 a favor = ×2; fuerza 1 en contra = ×0 (se para, `MIN_FACTOR = 0`; subirlo a ~0,25 simularía remar). La velocidad se acerca al objetivo con inercia (τ = 4 s acelerando, 2,5 s frenando). Hay deriva lateral por el viento de través (solo con la vela izada). Con la vela arriada el barco se queda quieto; solo con fuerza > 0,7 deriva en la dirección del viento hasta `Ship.FURLED_MAX_DRIFT` = 1,1 u/s (≈ 0,1 nudos con fuerza 1). La deriva se suaviza (τ = 2,5 s). La brújula muestra `groundSpeed`, la velocidad real sobre el agua (avance + deriva); 1 nudo = 11 u/s.
- **Sin timón (opción A)**: si el jugador no toca el joystick/teclado durante `Ship.IDLE_TIME` (3 s) y la vela está izada, el barco se deja llevar: va girando hasta tener el viento por la popa (máx. ~14°/s) y la deriva aumenta. Con la vela arriada no gira solo. Al volver a usar el timón, manda el jugador.
- **Remos**: con la vela arriada (`reef < 0,55`) el barco solo vira a remo (máx. 0,32 rad/s ≈ 18°/s, sin avanzar). `rowK` (0..1) activa la animación al virar y la apaga al terminar; `rowPhase` hace una palada cada ~1,2 s: la pala empuja dentro del agua de proa a popa y vuelve por el aire. La banda exterior del giro rema y la interior cía (`sideDir = -lado × sentido del giro`). Las palas salpican al entrar en el agua.
- **Vela**: la verga busca quedar perpendicular al viento, limitada a ±60°. Hinchado = fuerza × |cos(viento − verga)|; con viento de proa la vela flamea en lugar de hincharse. Todo cambia de forma suave.
- **Barco en tiempo real**: `src/ship3d.js` porta el modelo de `ship3d.py` a JS y lo dibuja en canvas cada fotograma (≈500 primitivas ordenadas por profundidad) con rumbo continuo, escora (viento de través), cabeceo (viento de proa) y subida/bajada por el oleaje. Los SVG de `assets/` siguen generándose con Python.
- **Mar**: olas como partículas con crestas perpendiculares al viento local; tamaño, velocidad y borreguitos crecen con la fuerza. El agua se oscurece donde hay racha y se aclara en calma.
- **Mapa (costa de Fenicia, c. 800-600 a.C.)**: `tools/build_map.py` genera `src/map_fenicia.js` y `docs/mapa_fenicia.svg` a partir de la costa real de Natural Earth 10m (`data/costa_fenicia_ne10m.json`, dominio público). Límites 34,55-35,75° E y 32,80-34,00° N; escala 1 u = 10 m (mundo 11152×13314 u ≈ 112×133 km), norte arriba, proyección equirectangular con cos(33,4°). Tiro se dibuja como **isla** (antes del dique de Alejandro, 332 a.C.) y la costa de Ushu se rehace sin el istmo moderno. Ciudades: Tiro, Ushu, Sarepta, Aczib, Sidón, Aco y Berito, con su puerto. Como el barco mide 120 u (1,2 km a escala), **las ciudades y la isla de Tiro se exageran ~×4** (`cityScale`); la costa es real. El script valida que cada ciudad cae en tierra y cada puerto en el mar.
- **Tierra y ciudades** (`src/land.js`): polígonos de tierra + rejilla de 50 u para consultas rápidas (olas); colisión exacta en proa, centro y popa (si toca tierra vuelve a la posición anterior y pierde velocidad). Textura del terreno precalculada (1 px = 40 u) según la distancia a la costa: llanura, campos, olivares, colinas, roca y bosques de cedros del Líbano, con sombreado del relieve; se recorta con el polígono para que la costa sea nítida, con bajíos, rompiente y playa encima. Edificios generados con semilla por ciudad (cajas con azotea/fachada sur, templo con estandarte púrpura), murallas en Tiro y muelle en cada puerto. Nombres en etiquetas del color de la facción (fenicios = púrpura `#7b2d8e`) y ancla en cada puerto. Aviso "Puerto de X" a menos de 520 u del puerto. Crear el mapa tarda ~0,4 s.
- **Interfaz (móvil, horizontal)**: aviso de puerto arriba en el centro; brújula arriba a la izquierda con la silueta de tu barco apuntando a su rumbo, la flecha del viento (tamaño y color = fuerza) y la velocidad en nudos; minimapa arriba a la derecha con Centrar y zoom debajo; botón grande de Arriar/Izar vela abajo a la derecha; joystick abajo a la izquierda.
- **Cámara**: el mundo se dibuja con escala vertical `sin(48°)` para encajar con la perspectiva del barco. La cámara sigue al barco mirando por delante; arrastrar la libera durante 4 s.
- **APK Android**: la demo se empaqueta con Capacitor 9 (`package.json`, `capacitor.config.json`, appId `com.javier2872.ships`). No se versiona la carpeta `android/`: el workflow `.github/workflows/android.yml` la genera en cada push a `main` (Node 24, Java 21, SDK de Android de GitHub), fuerza orientación horizontal (`sensorLandscape`) y pantalla completa, compila `assembleDebug` y publica `ships.apk` en la release `ultima-version` (https://github.com/javier2872/ships/releases/latest). Se firma con `mobile/debug.keystore` (clave de pruebas fija, contraseña estándar `android`), configurada de forma explícita en `app/build.gradle` (signingConfig `fija`), para que cada APK se instale encima del anterior; copiarla a `~/.android/` no bastaba. `versionCode` = número de compilación de GitHub (`versionName` 0.1.N). No se puede compilar desde el entorno de Claude porque el SDK de Android y maven.google.com están bloqueados: siempre se compila en GitHub.
- Motor pendiente de decidir: web (Phaser + Capacitor) o Godot. Para producción, convertir los SVG en spritesheets PNG (x1/x2/x3).

## Historial
- **2026-12-08** – Barco fenicio en 16 direcciones con cámara estilo Patrician, efecto de casco dentro del agua, demo con joystick táctil y generador `ship3d.py`.
- **2026-12-08** – Viento aleatorio por zonas, brújula, velocidad ×0..×2 con inercia, deriva, vela que se orienta/hincha/flamea y se puede arriar, olas y balanceo según el viento, barco dibujado en tiempo real, mar grande con islas, cámara libre, zoom y minimapa. Código separado en módulos `src/`.
- **2026-12-08** – Viento más estable en el tiempo y ligado a zonas del mar (cambia al alejarse), el barco se deja llevar por el viento si no se usa el timón, brújula simplificada (flecha + nudos), minimapa arriba a la derecha y botón de vela abajo. Sin olas sobre las islas.
- **2026-12-08** – Con la vela arriada el barco se queda quieto (deriva máx. 0,1 nudos solo con viento fuerte/temporal) y la brújula muestra la velocidad real. Nueva bitácora del juego en `docs/bitacora_juego.md`.
- **2026-12-08** – Remos animados: con la vela arriada se vira a remo (una banda rema y la otra cía) y el barco no gira solo hacia el viento. La brújula vuelve a mostrar tu barco.
- **2026-12-08** – Empaquetado como app Android con Capacitor y compilación automática del APK en GitHub Actions, publicado en Releases → "Última versión".
- **2026-12-08** – Mapa real de la costa de Fenicia con Tiro (isla) y las 5 ciudades más cercanas (Sarepta, Aczib, Sidón, Aco, Berito) más Ushu: costa con colisión, relieve, ciudades con edificios, murallas de Tiro, muelles, nombres, aviso de puerto, minimapa del mapa y mapa general `docs/mapa_fenicia.svg`. Se sale desde el puerto de Tiro.

## Próximos pasos
- Decidir si con viento en contra se puede avanzar a remo (`Ship.MIN_FACTOR`).
- Barcos de otras facciones (trirreme griega, barco egipcio, pirata).
- Ampliar el mapa: Biblos y Dor, luego Chipre, Egipto y Grecia.
- Comercio en los puertos.
- Elegir motor y exportar spritesheets PNG.
