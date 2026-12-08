# Ships – juego de móvil del Mediterráneo antiguo

Juego 2D **para móvil** ambientado en el Mediterráneo de la época de expansión fenicia, griega, egipcia y de otras civilizaciones.
El jugador elige entre tres caminos:

- **Mercante**: comercia con los recursos de las distintas ciudades.
- **Pirata**: asalta mercantes y ataca ciudades.
- **Soldado**: defiende mercantes y ciudades, y destruye piratas.

## Estado actual

- Barco fenicio en vectorial (SVG) con cámara alta oblicua estilo *Patrician*, 16 direcciones (cada 22,5°).
- Demo jugable en el navegador con controles de teclado y joystick táctil.

![Las 16 direcciones del barco fenicio](docs/preview_16_direcciones.png)

## Estructura

```
assets/ships/fenicio/   16 sprites SVG del barco fenicio (NN_AAAA = índice y ángulo x10; 0° = derecha, 90° = arriba)
tools/ship3d.py         generador: modelo 3D sencillo proyectado a SVG
tools/demo2_template.html  plantilla de la demo
demo/demo_barco_fenicio.html  demo autocontenida (abrir en el navegador o en el móvil)
docs/                   imágenes de vista previa
```

## Regenerar los sprites

```bash
python3 tools/ship3d.py
```

Parámetros principales en `tools/ship3d.py`: `ELEV` (inclinación de cámara), `LIGHT`, colores, número de remos y número de direcciones.
