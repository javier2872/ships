// Controles: joystick (rumbo), teclado (flechas / WASD = rumbo, Espacio = vela), pellizco y
// rueda (zoom) y toque corto en el mar (cierra la ficha abierta). No se puede arrastrar la vista.
import { SE } from './view.js';

export class Input {
  // canvas: el lienzo del mar; cam: la cámara (zoom); ship: rumbo; onTap(x, y) y onToggleSail()
  constructor({ canvas, stick, knob, cam, ship, onTap, onToggleSail, onStroke }) {
    this.cam = cam;
    this.ship = ship;
    this.keys = {};
    this.joy = false;
    this.initPointer(canvas, onTap);
    this.initJoystick(stick, knob);
    this.initKeyboard(onToggleSail, onStroke);
  }

  // pellizco = zoom; toque corto (< 10 px, < 450 ms) = onTap; rueda = zoom
  initPointer(cv, onTap) {
    const cam = this.cam,
      ptrs = new Map();
    let pinch0 = null,
      tap = null;
    cv.addEventListener('pointerdown', e => {
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
        /* puntero ya liberado */
      }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()],
          d = Math.hypot(a.x - b.x, a.y - b.y);
        pinch0 = d > 10 ? { d, z: cam.z } : null;
      } // dedos casi juntos: sin pellizco (evita dividir por 0)
    });
    cv.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (ptrs.size === 2 && pinch0) {
        const [a, b] = [...ptrs.values()];
        cam.setZoom((pinch0.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch0.d);
      }
    });
    const up = e => {
      if (tap && ptrs.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.t < 450)
        onTap(e.clientX, e.clientY);
      tap = null;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch0 = null;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        cam.zoomBy(Math.exp(-e.deltaY * 0.0015));
      },
      { passive: false },
    );
  }

  // joystick: fija el rumbo (el barco lo mantiene al soltar)
  initJoystick(stick, knob) {
    const move = e => {
      const r = stick.getBoundingClientRect(),
        R = r.width / 2;
      let dx = e.clientX - (r.left + R),
        dy = e.clientY - (r.top + R);
      const m = Math.hypot(dx, dy),
        lim = R * 0.75;
      if (m > lim) {
        dx *= lim / m;
        dy *= lim / m;
      }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      if (m > R * 0.25) this.ship.steer(Math.atan2(-dy / SE, dx)); // dirección en pantalla -> rumbo en el mar
    };
    stick.addEventListener('pointerdown', e => {
      e.stopPropagation();
      this.joy = true;
      try {
        stick.setPointerCapture(e.pointerId);
      } catch {
        /* puntero ya liberado */
      }
      move(e);
    });
    stick.addEventListener('pointermove', e => {
      if (this.joy) move(e);
    });
    const end = () => {
      this.joy = false;
      knob.style.transform = '';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
  }

  // flechas = rumbo; Espacio = izar / arriar vela; R = una palada (sin repetir al mantenerla)
  initKeyboard(onToggleSail, onStroke) {
    addEventListener('keydown', e => {
      const t = /** @type {HTMLElement} */ (e.target);
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; // escribiendo (nombre del barco)
      this.keys[e.code] = true;
      if (e.code === 'Space') onToggleSail();
      if (e.code === 'KeyR' && !e.repeat && onStroke) onStroke();
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => {
      this.keys[e.code] = false;
    });
    addEventListener('blur', () => {
      this.keys = {};
    }); // al perder el foco se sueltan todas las teclas
  }

  // un eje del teclado: +1 con alguna tecla de `plus`, −1 con alguna de `minus`
  axis(plus, minus) {
    const on = list => (list.some(c => this.keys[c]) ? 1 : 0);
    return on(plus) - on(minus);
  }
  // cada fotograma: rumbo con el teclado; mientras se usa el joystick el barco no va «sin timón»
  update() {
    const kx = this.axis(['ArrowRight', 'KeyD'], ['ArrowLeft', 'KeyA']),
      ky = this.axis(['ArrowUp', 'KeyW'], ['ArrowDown', 'KeyS']);
    if (kx || ky) this.ship.steer(Math.atan2(ky, kx));
    if (this.joy) this.ship.idle = 0;
  }
}
