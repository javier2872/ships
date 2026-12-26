# Ships – juego de móvil del Mediterráneo antiguo

Juego 2D **para móvil** ambientado en el Mediterráneo de la época de expansión fenicia, griega, egipcia y de otras civilizaciones.
El jugador elige entre tres caminos:

- **Mercante**: comercia con los recursos de las distintas ciudades.
- **Pirata**: asalta mercantes y ataca ciudades.
- **Soldado**: defiende mercantes y ciudades, y destruye piratas.

Todas las características del juego están descritas en la **[bitácora del juego](docs/bitacora_juego.md)**. El mapa del código (dónde está cada cosa) está en **[docs/arquitectura.md](docs/arquitectura.md)**.

![Mapa de la costa de Fenicia](docs/mapa_fenicia.svg)

## Estado actual

- **Mapa real de la costa de Fenicia** (c. 350-333 a.C.): Tiro como isla y las ciudades de Sarepta, Aczib, Sidón, Aco y Berito, con puertos, aviso al llegar y costa con colisión. Delante de cada nombre, la letra fenicia **alef**. La partida empieza atracada en Tiro.
- **Relieve y profundidad**: montañas del Líbano en perspectiva (con nieve) y monte Carmelo; agua clara junto a la costa y bahías poco profundas en los puertos.
- **Mercancías y cadenas de producción**: 11 materias primas (entre ellas la **púrpura** de Tiro) y 5 productos elaborados (p. ej. telas ← lana + púrpura, herramientas ← hierro + madera). Tocando el nombre de una ciudad se abre su ficha: lo que produce y necesita, su tamaño, tu influencia, tus edificios y tu almacén.
- **Ciudad, mercado, edificios y misiones**: atracado, «Entrar en …» abre la ventana de la ciudad (puerto, mercado, construir, misiones y almacén).
- **Atracar y zarpar**: junto a un puerto aparece el botón «Atracar» y el barco atraca solo a remo junto al muelle; después, «Zarpar».

- Barco fenicio en vectorial (SVG) con cámara alta oblicua estilo *Patrician*, 16 direcciones (cada 22,5°).
- **Viento**: cambia muy despacio con el tiempo y depende de la zona del mar, así que al alejarte cambia poco a poco; con rachas pequeñas encima. Junto a la costa sopla más flojo (abrigo de la tierra).
- **Navegación**: la velocidad va de ×0 (viento máximo en contra) a ×2 (viento máximo a favor), con aceleración gradual y deriva lateral. Con la vela arriada el barco se queda quieto (solo deriva hasta 0,1 nudos con temporal) y vira a remo, con los remos animados.
- **Vela dinámica**: la verga se orienta al viento, la vela se hincha, cuelga en calma o flamea en contra; se puede arriar.
- **Mar vivo**: olas y borreguitos que siguen al viento local, escora, cabeceo y estela según el viento y la velocidad.
- **Brújula** arriba a la izquierda (tu barco, flecha del viento y nudos), minimapa arriba a la derecha con la costa, las ciudades y el viento, cámara siempre fija en el barco y zoom con dos dedos.
- **Tiempo real, sin fin**: no hay fecha; los mercados se recuperan en ~15 min, tus edificios producen por hora (también con el juego cerrado, hasta llenar el almacén) y las misiones tienen plazos de 10-40 min. Bajo el zoom, un panel desplegable con tus misiones y el tiempo que queda.
- **Tu barco**: del gaulo pequeño (8 marineros, bodega 40) al gran gaulo (20 marineros, bodega 100), ampliándolo en el Astillero con monedas y madera; con nombre propio, defensas de la época (escudos en la borda, pieles mojadas, forro de plomo) y flechas de fuego.
- **Piratas**: lembos, hemiolias y grandes hemiolias (según el tamaño de tu barco) te persiguen y disparan; defiéndete con flechas, flechas de fuego y lanzas, prende fuego a sus barcos y llévate el botín, o huye a un puerto. Las hemiolias embisten con el espolón y todos intentan abordarte: si pierdes la lucha en cubierta, se llevan toda la carga.
- **Bajos fondos** en cada ciudad: prestamista, perista, contrabando con los piratas y rondas de vino y dados para la tripulación. Cada mercancía ocupa según su tamaño (bodega 60, almacén 150) y, con la tripulación al mínimo y furiosa, hay **motín**.
- **Mapa de la región** (tocando el minimapa): a la izquierda, **Tu casa comercial** (monedas, producción y gastos por hora, tu barco, tus almacenes y edificios y tus misiones); a pantalla completa, toda la costa con las ciudades y lo que produce y necesita cada una.

![Puerto de Tiro](docs/img/demo_tiro.png)

![Las 16 direcciones del barco fenicio](docs/img/preview_16_direcciones.png)

## Probar en el móvil (APK)

Cada vez que se sube algo a `main`, GitHub compila automáticamente el APK de Android (tarda unos 5 minutos) y lo publica aquí:

**👉 https://github.com/javier2872/ships/releases/latest**

1. Abre ese enlace desde el móvil y descarga `ships.apk`.
2. Ábrelo para instalarlo. La primera vez Android pedirá permitir instalar apps de **orígenes desconocidos** para el navegador: acéptalo.
3. Para actualizar, repite los pasos: la nueva versión se instala encima de la anterior.

También se puede compilar a mano: pestaña **Actions** → **Compilar APK** → **Run workflow**. Si la compilación falla, aparece en rojo en **Actions** con el detalle del error.

Es la versión *release* (sin depuración). Se firma con la clave pública de pruebas `mobile/debug.keystore`, salvo que el repositorio tenga una **clave propia** en sus secretos (Settings → Secrets and variables → Actions):

| Secreto | Qué es |
|---|---|
| `APK_KEYSTORE_BASE64` | el fichero `.keystore` en base64 (`base64 -w0 mi.keystore`) |
| `APK_KEYSTORE_PASSWORD` | contraseña del keystore |
| `APK_KEY_ALIAS` | alias de la clave |
| `APK_KEY_PASSWORD` | contraseña de la clave |

Con la clave propia nadie más puede firmar un APK que se instale encima del tuyo. Al cambiar de clave hay que desinstalar una vez la app (la partida guardada se pierde).

## Estructura

```
src/                        código del juego (módulos ES: import / export)
  index.html, styles.css    página y estilos
  main.js                   arranque y bucle principal
  core/                     noise.js (ruido con semilla), math.js (MathX), camera.js (cámara fija en el barco, zoom),
                            input.js (joystick, teclado, pellizco, toques), view.js (perspectiva 48°), mixin.js
  data/                     goods.js (mercancías, recetas e iconos), buildings.js (edificios y almacén), maps/fenicia.js (generado por tools/map/build_map.py)
  world/                    wind.js (viento), sea.js (mar, olas, estela)
    land/                   land.js (costa, geometría, dibujo, minimapa) + terrain.js (relieve, texturas, montañas,
                            bajíos), cities.js (edificios, muelles, amarraderos), labels.js (etiquetas), collision.js
  ship/                     physics.js (timón, velocidad, vela, remos, atraque), model3d.js (barco 3D en tiempo real)
  game/                     balance.js (TODOS los números del juego), state.js (la partida) repartida en
                            state_time.js, state_trade.js, state_production.js, state_crew.js, state_missions.js,
                            state_hull.js, state_voyage.js; crew.js (moral de los marineros y capitanes), sayings.js (lo que dicen), save.js (leer, comprobar
                            y guardar), market.js (precios), missions.js (encargos)
  ui/                       hud.js (botones, aviso de puerto, Atracar/Zarpar), city_card.js (ficha de ciudad),
                            minimap.js, compass.js (brújula), region_map.js (mapa de la región), profile_panel.js
                            (Tu casa comercial), ship_card.js (ficha del barco), format.js (textos comunes), icons.js, faces.js (caras),
                            city_window/ (ventana de la ciudad: Muelle, Astillero, Tripulación, Mercado, Ciudad, Misiones, Bajos fondos)
tools/
  build/build.mjs           monta el juego con esbuild en un solo HTML (demo/ y www/)
  map/build_map.py          generador del mapa (datos del juego + docs/mapa_fenicia.svg)
  ship/ship3d.py            generador de los sprites SVG del barco
  docs/deps.mjs             tabla «quién usa a quién» de docs/arquitectura.md
tests/                      pruebas en el navegador (Playwright): run_all.py, helpers.py y test_<sección>.py
  unit/                     pruebas unitarias de la lógica del juego (node:test, sin navegador)
data/costa_fenicia_ne10m.json  costa real (Natural Earth 10m, dominio público)
assets/ships/fenicio/       16 sprites SVG del barco fenicio (NN_AAAA = índice y ángulo x10; 0° = derecha, 90° = arriba)
demo/demo_barco_fenicio.html   demo autocontenida (generada; abrir en el navegador o en el móvil)
docs/                       bitácora del juego, mapa_fenicia.svg e img/ (capturas)
package.json, capacitor.config.json   dependencias (esbuild, Capacitor) y empaquetado Android
eslint.config.mjs, .prettierrc.json, jsconfig.json, stryker.config.json   revisión, formato, tipos y mutación
.github/workflows/android.yml        pruebas y compilación automática del APK en GitHub
mobile/debug.keystore       clave de firma de pruebas fija (permite actualizar el APK encima del anterior)
```

## Controles de la demo

- Joystick o flechas/WASD: fijar el rumbo. Si sueltas el timón unos segundos, el barco se deja llevar por el viento.
- Tocar el minimapa: mapa de la región (se sale con la ✕).
- Pellizcar, rueda o botones −/+: zoom.
- «Arriar/Izar vela» (abajo a la derecha) o Espacio.
- «Atracar» / «Zarpar» (abajo en el centro, junto a un puerto).
- «Remar» (junto a la vela, con la vela arriada): una palada por toque, o tecla R; cuanto más deprisa, más rápido y mejor gira.
- Ficha de una ciudad (lo que produce y necesita, tu influencia, edificios y almacén): tocándola en el mapa de la región o el panel de recursos bajo el aviso del puerto.
- Atracado: «Entrar en …» abre la ventana de la ciudad: Muelle (bodega; cargar y descargar con tu almacén), Astillero (casco, reparación y armamento), Tripulación (marineros, capitán y paga), Ciudad (almacén y edificios propios), Mercado (comprar y vender), Misiones (encargos e influencia) y Bajos fondos (préstamos, perista, contrabando y rondas). Cada pestaña dice en su primera línea para qué sirve.

## Pruebas automáticas
Requisitos: **Node.js 26** (LTS, la misma versión que usa GitHub) y Python 3 con Playwright (`pip install -r tests/requirements.txt` y `python -m playwright install chromium`).

```bash
npm install                            # esbuild, ESLint (y Capacitor)
npm run lint                           # revisión automática del código (ESLint)
npm run format:check                   # formato (Prettier); npm run format lo arregla
npm run typecheck                      # tipos de todo el código (TypeScript sobre el JavaScript)
npm run test:unit                      # lógica del juego, sin navegador (< 1 s)
npm run test:fuzz                      # pruebas exploratorias de misiones y batallas (miles de partidas al azar)
npm run test:fuzz:quick                # lo mismo, corto (~2 s; lo pasa GitHub)
npm run test:mutation                  # pruebas de mutación (Stryker): ¿detectan las pruebas un fallo? (minutos)
pip install -r tests/requirements.txt && python -m playwright install --with-deps chromium
npm run build                          # src/ -> demo/demo_barco_fenicio.html
python3 tests/run_all.py               # o solo una parte: datos | fisica | puertos | camara | ui | ciudad | edificios | misiones | robustez | casco | barco | piratas | rendimiento
```

Comprueban los datos de las mercancías, la física del barco y el viento, el atraque en todos los puertos, la cámara y la interfaz en 5 tamaños de pantalla, la ciudad, los edificios, las misiones, el casco (obstáculos, daños, naufragio y dársena) y la robustez (partida con datos raros, segundo plano…). En GitHub se ejecutan antes de compilar: si alguna falla, no se publica el APK.

## Regenerar

```bash
npm run ships   # sprites SVG (tools/ship/ship3d.py)
npm run map     # mapa (tools/map/build_map.py)
npm run build   # demo a partir de src/ (tools/build/build.mjs)
```

Parámetros principales en `tools/ship/ship3d.py`: `ELEV` (inclinación de cámara), `LIGHT`, colores, número de remos y número de direcciones.
