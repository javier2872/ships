// Perspectiva de la cámara (alta y oblicua, tipo Patrician): se mira el mar desde 48° de altura,
// así que las distancias norte-sur se ven acortadas por SE = sin(48°). La usan el dibujo del barco
// (ship/model3d.js), el mundo y los controles (para pasar de la pantalla al mar).
export const ELEV = (48 * Math.PI) / 180;
export const SE = Math.sin(ELEV);
export const CE = Math.cos(ELEV);
// del mar a la pantalla con la cámara (siempre fija en el barco): [x, y] en px. La usan el dibujo
// del mar, la tierra, los nombres, los obstáculos, los barcos, los piratas y las tormentas
/** @type {(cam: { x: number, y: number, z: number }, VW: number, VH: number) => (x: number, y: number) => [number, number]} */
export const screenOf = (cam, VW, VH) => (x, y) => [(x - cam.x) * cam.z + VW / 2, (y - cam.y) * SE * cam.z + VH / 2];
