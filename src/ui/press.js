// Botones táctiles: press() y el bloqueo del «toque fantasma». Lo usan ui/hud.js y, a través de
// main.js, la flota, la ruta, el rescate, el combate y el agua (ui/fleet_bar.js, route_window.js,
// wreck_dialog.js, combat_bar.js, board_bar.js).
import { TRACE } from '../core/trace.js';

// botón que responde al apretar (pointerdown), no al soltar: así funciona aunque otro dedo esté en
// el joystick (con dos dedos en la pantalla, Android no genera «click»). Un click sin pointerdown
// (teclado, pruebas) también vale; el click que sigue a un pointerdown se ignora.
// Un botón que responde al apoyar el dedo (press) puede abrir una ventana (la ciudad, el mapa…)
// debajo del dedo; al levantarlo, el móvil manda un «click» a lo que haya ahora ahí, y se pulsaba
// el botón de la ventana que caía en el mismo sitio (fallo visto por Javier el 2026-12-24). Ese
// «click» de después se tira (GHOST_MS) si no es del mismo botón. Solo con los botones que abren o
// cierran una ventana ({ swap: true }): con los demás (vela, combate…) no cambia lo que hay bajo el
// dedo, y bloquear los «click» hacía que otro botón tocado enseguida no respondiera (revisión del 2026-12-24).
const GHOST_MS = 700;
let ghost = { until: 0, el: null };
if (typeof window !== 'undefined')
  window.addEventListener(
    'click',
    e => {
      if (performance.now() > ghost.until || (ghost.el && ghost.el.contains(/** @type {Node} */ (e.target)))) return;
      e.stopPropagation();
      e.preventDefault();
      ghost = { until: 0, el: null };
    },
    true,
  );

export function press(el, raw, { swap = false } = {}) {
  let downT = -1e9;
  const fn = () => {
    if (el.id !== 'row') TRACE.add('toque', `botón ${el.id || el.className} «${(el.textContent || '').trim().slice(0, 30)}»`); // remar no: serían cientos
    raw();
  };
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    downT = performance.now();
    if (swap) ghost = { until: downT + GHOST_MS, el };
    fn();
  });
  el.addEventListener('click', () => {
    if (performance.now() - downT > 700) fn();
  });
}
