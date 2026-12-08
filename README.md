# Ships – juego de móvil del Mediterráneo antiguo

Juego 2D **para móvil** ambientado en el Mediterráneo de la época de expansión fenicia, griega, egipcia y de otras civilizaciones.
El jugador elige entre tres caminos:

- **Mercante**: comercia con los recursos de las distintas ciudades.
- **Pirata**: asalta mercantes y ataca ciudades.
- **Soldado**: defiende mercantes y ciudades, y destruye piratas.

Todas las características del juego están descritas en la **[bitácora del juego](docs/bitacora_juego.md)**.

![Mapa de la costa de Fenicia](docs/mapa_fenicia.svg)

## Estado actual

- **Mapa real de la costa de Fenicia** (c. 800-600 a.C.): Tiro como isla y las ciudades de Sarepta, Aczib, Sidón, Aco y Berito, con puertos, aviso al llegar y costa con colisión.
- **Relieve y profundidad**: montañas del Líbano en perspectiva (con nieve) y monte Carmelo; agua clara junto a la costa y bahías poco profundas en los puertos.
- **Mercancías y cadenas de producción**: 8 materias primas y 7 productos elaborados (p. ej. herramientas ← hierro + madera); bajo el nombre de cada ciudad, iconos de lo que produce (▲) y necesita (▼); tocando el nombre se ve de qué se hace cada producto.
- **Atracar y zarpar**: junto a un puerto aparece el botón «⚓ Atracar» y el barco atraca solo a remo junto al muelle; después, «⛵ Zarpar».

- Barco fenicio en vectorial (SVG) con cámara alta oblicua estilo *Patrician*, 16 direcciones (cada 22,5°).
- **Viento**: cambia muy despacio con el tiempo y depende de la zona del mar, así que al alejarte cambia poco a poco; con rachas pequeñas encima. Junto a la costa sopla más flojo (abrigo de la tierra).
- **Navegación**: la velocidad va de ×0 (viento máximo en contra) a ×2 (viento máximo a favor), con aceleración gradual y deriva lateral. Con la vela arriada el barco se queda quieto (solo deriva hasta 0,1 nudos con temporal) y vira a remo, con los remos animados.
- **Vela dinámica**: la verga se orienta al viento, la vela se hincha, cuelga en calma o flamea en contra; se puede arriar.
- **Mar vivo**: olas y borreguitos que siguen al viento local, escora, cabeceo y estela según el viento y la velocidad.
- **Brújula** arriba a la izquierda (tu barco, flecha del viento y nudos), minimapa arriba a la derecha con la costa, las ciudades y el viento, cámara siempre fija en el barco y zoom con dos dedos.
- **Mapa de la región** («🗺 Mapa» o tocando el minimapa): toda la costa con las ciudades y lo que produce y necesita cada una.

![Puerto de Tiro](docs/demo_tiro.png)

![Las 16 direcciones del barco fenicio](docs/preview_16_direcciones.png)

## Probar en el móvil (APK)

Cada vez que se sube algo a `main`, GitHub compila automáticamente el APK de Android (tarda unos 5 minutos) y lo publica aquí:

**👉 https://github.com/javier2872/ships/releases/latest**

1. Abre ese enlace desde el móvil y descarga `ships.apk`.
2. Ábrelo para instalarlo. La primera vez Android pedirá permitir instalar apps de **orígenes desconocidos** para el navegador: acéptalo.
3. Para actualizar, repite los pasos: la nueva versión se instala encima de la anterior.

También se puede compilar a mano: pestaña **Actions** → **Compilar APK** → **Run workflow**. Si la compilación falla, aparece en rojo en **Actions** con el detalle del error.

Es un APK de pruebas (*debug*). Para publicar en Google Play habrá que firmarlo con una clave de publicación.

## Estructura

```
src/noise.js            ruido suave con semilla (viento, relieve, ciudades)
src/map_fenicia.js      datos del mapa (generado por tools/build_map.py)
src/land.js             tierra, relieve, colisión con la costa, ciudades, puertos y nombres
src/wind.js             campo de viento: dirección/fuerza general + rachas por zonas
src/ship3d.js           barco 3D dibujado en tiempo real (rumbo continuo, escora, vela dinámica)
src/ship.js             física del barco: timón, velocidad según viento, inercia, deriva, balanceo
src/sea.js              mar: zonas de racha, olas, borreguitos, líneas de viento, estela
src/compass.js          brújula del viento
src/goods.js            catálogo de mercancías e iconos dibujados
src/regionmap.js        mapa de la región
src/ui.js               interfaz: botones, aviso de puerto, ficha de ciudad, minimapa
src/main.js             crea el mundo y la interfaz; cámara, controles y bucle
tests/test_juego.py     pruebas automáticas (Playwright)
assets/ships/fenicio/   16 sprites SVG del barco fenicio (NN_AAAA = índice y ángulo x10; 0° = derecha, 90° = arriba)
tools/ship3d.py         generador de los sprites SVG
tools/build_map.py      generador del mapa (datos del juego + docs/mapa_fenicia.svg)
data/costa_fenicia_ne10m.json  costa real (Natural Earth 10m, dominio público)
tools/demo_template.html, tools/build_demo.py   plantilla y montaje de la demo
demo/demo_barco_fenicio.html  demo autocontenida (abrir en el navegador o en el móvil)
docs/                   bitácora del juego e imágenes de vista previa
package.json, capacitor.config.json   empaquetado como app Android (Capacitor)
.github/workflows/android.yml        compilación automática del APK en GitHub
mobile/debug.keystore   clave de firma de pruebas fija (permite actualizar el APK encima del anterior)
```

## Controles de la demo

- Joystick o flechas/WASD: fijar el rumbo. Si sueltas el timón unos segundos, el barco se deja llevar por el viento.
- «🗺 Mapa» o tocar el minimapa: mapa de la región (se sale con la ✕).
- Pellizcar, rueda o botones −/+: zoom.
- «Arriar/Izar vela» (abajo a la derecha) o Espacio.
- «⚓ Atracar» / «⛵ Zarpar» (abajo en el centro, junto a un puerto).
- Tocar el nombre de una ciudad: ficha con lo que produce y necesita (se cierra con su ✕ o tocando fuera).

## Pruebas automáticas

```bash
pip install playwright && python -m playwright install --with-deps chromium
python3 tools/build_demo.py
python3 tests/test_juego.py            # o solo una parte: datos | fisica | puertos | camara | ui
```

Comprueban los datos de las mercancías, la física del barco y el viento, el atraque en todos los puertos, la cámara y la interfaz en 5 tamaños de pantalla. En GitHub se ejecutan antes de compilar: si alguna falla, no se publica el APK.

## Regenerar

```bash
python3 tools/ship3d.py     # sprites SVG
python3 tools/build_map.py  # mapa
python3 tools/build_demo.py # demo a partir de src/
```

Parámetros principales en `tools/ship3d.py`: `ELEV` (inclinación de cámara), `LIGHT`, colores, número de remos y número de direcciones.
