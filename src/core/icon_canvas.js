// Iconos dibujados con canvas a 24×24 (a 3× para que se vean nítidos) y guardados en caché: los
// usan las mercancías (data/goods.js) y los demás iconos de la interfaz (ui/icons.js).
export const ICON_SCALE = 3;

// devuelve icon(id) → canvas; `paint(id, g)` dibuja el icono id en coordenadas de 24×24
export function iconMaker(paint, { lineCap = null } = {}) {
  const cache = {};
  return id => {
    if (cache[id]) return cache[id];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 24 * ICON_SCALE;
    const g = cv.getContext('2d');
    g.scale(ICON_SCALE, ICON_SCALE);
    g.lineJoin = 'round';
    if (lineCap) g.lineCap = lineCap;
    paint(id, g);
    return (cache[id] = cv);
  };
}
