// Colisión del barco con la costa y con los muelles.
// Métodos de Land (se añaden a la clase en land.js).
import { MathX } from '../../core/math.js';
export const CollisionMethods = {

  // el barco no puede entrar en tierra: comprueba proa, centro y popa
  collide(ship, px, py) {
    const [fx, fy] = ship.fwd;
    const hit = [0, 55, -55].some(k => this.inside(ship.x + fx * k, ship.y + fy * k)) || this.hitsPier(ship);
    if (hit) { ship.x = px; ship.y = py; ship.v *= 0.25; ship.dvx = ship.dvy = 0; }
    ship.x = MathX.clamp(ship.x, 60, this.map.w - 60);
    ship.y = MathX.clamp(ship.y, 60, this.map.h - 60);
    return hit;
  },


  // ¿el casco toca algún muelle? El muelle es un segmento de 16 u de ancho; el casco se comprueba
  // en 5 puntos a lo largo de la quilla y en ambos costados (±15 u)
  hitsPier(ship) {
    const [fx, fy] = ship.fwd, PIER_HALF = 8;
    const pts = [];
    for (const k of [-55, -27, 0, 27, 55]) for (const sd of [0, 15, -15]) pts.push([ship.x + fx * k - fy * sd, ship.y + fy * k + fx * sd]);
    for (const c of this.ports) {
      const p = c.pier; if (!p) continue;
      if (Math.hypot(ship.x - p.x0, ship.y - p.y0) > 400) continue;          // muelle lejano
      const dx = p.x1 - p.x0, dy = p.y1 - p.y0, L2 = dx * dx + dy * dy;
      for (const [x, y] of pts) {
        const t = MathX.clamp(((x - p.x0) * dx + (y - p.y0) * dy) / L2, 0, 1);
        if (Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t) < PIER_HALF) return true;
      }
    }
    return false;
  },
};
