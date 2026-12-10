// Perspectiva de la cámara (alta y oblicua, tipo Patrician): se mira el mar desde 48° de altura,
// así que las distancias norte-sur se ven acortadas por SE = sin(48°). La usan el dibujo del barco
// (ship/model3d.js), el mundo y los controles (para pasar de la pantalla al mar).
export const ELEV = (48 * Math.PI) / 180;
export const SE = Math.sin(ELEV);
export const CE = Math.cos(ELEV);
