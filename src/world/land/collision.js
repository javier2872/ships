// Colisión del barco con la costa, los muelles, las rocas y los islotes.
// Métodos de Land (se añaden a la clase en land.js).
import { MathX } from '../../core/math.js';
export const CollisionMethods = {
  // el barco no puede entrar en tierra ni atravesar un muelle: comprueba proa, centro y popa (y el
  // casco contra los muelles). Si choca vuelve a la posición anterior y pierde velocidad. Pero si ya
  // estaba tocando antes (al empezar, tras girar junto a un muelle…), se le deja moverse siempre que
  // se aleje del obstáculo, para que pueda salir en vez de quedarse atrapado (y sin atravesarlo).
  collide(ship, px, py) {
    const hit = this.bump(ship, px, py);
    ship.x = MathX.clamp(ship.x, 60, this.map.w - 60);
    ship.y = MathX.clamp(ship.y, 60, this.map.h - 60);
    return hit;
  },
  // el choque, sin el límite del mapa: también lo usan los piratas (world/pirates.js advance)
  bump(ship, px, py) {
    const hits = () => this.hullHits(ship);
    let hit = hits();
    if (hit) {
      const nx = ship.x,
        ny = ship.y;
      ship.x = px;
      ship.y = py;
      const before = hits();
      if (before && this.clearance(nx, ny) > this.clearance(px, py) + 0.01) {
        ship.x = nx;
        ship.y = ny;
        hit = false;
      } // ya tocaba: que salga
      else {
        ship.v *= 0.25;
        ship.dvx = ship.dvy = 0;
      } // choca: se queda donde estaba y frena
    }
    return hit;
  },
  // ¿el casco (proa, centro, popa y costados) toca tierra, un muelle, una roca o un islote?
  hullHits(ship) {
    const [fx, fy] = ship.fwd;
    const h = 55 * (ship.len || 1); // medio largo del barco (según su nivel)
    return [0, h, -h].some(k => this.inside(ship.x + fx * k, ship.y + fy * k)) || this.hitsPier(ship) || this.hitsHazard(ship);
  },

  // distancia del punto al obstáculo más cercano (costa o eje de un muelle): para saber si el barco
  // se aleja de lo que está tocando
  clearance(x, y) {
    let d = Math.min(this.seaDist(x, y), this.hazards.clearance(x, y));
    for (const c of this.ports)
      for (const p of c.piers) {
        const dx = p.x1 - p.x0,
          dy = p.y1 - p.y0,
          t = MathX.clamp(((x - p.x0) * dx + (y - p.y0) * dy) / (dx * dx + dy * dy), 0, 1);
        d = Math.min(d, Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t));
      }
    return d;
  },

  // ¿el casco toca una roca o un islote? Se comprueban 5 puntos de la quilla y los costados (±15 u)
  hitsHazard(ship) {
    const [fx, fy] = ship.fwd,
      hz = this.hazards;
    if (hz.clearance(ship.x, ship.y) > 80) return false; // nada cerca
    for (const k of [-1, -0.5, 0, 0.5, 1].map(f => f * 55 * (ship.len || 1)))
      for (const sd of [0, 15, -15]) if (hz.solidAt(ship.x + fx * k - fy * sd, ship.y + fy * k + fx * sd)) return true;
    return false;
  },

  // ¿el casco toca algún muelle? El muelle es un segmento de 16 u de ancho; el casco se comprueba
  // en 5 puntos a lo largo de la quilla y en ambos costados (±15 u)
  hitsPier(ship) {
    const [fx, fy] = ship.fwd,
      PIER_HALF = 8;
    const pts = [];
    for (const k of [-1, -0.5, 0, 0.5, 1].map(f => f * 55 * (ship.len || 1)))
      for (const sd of [0, 15, -15]) pts.push([ship.x + fx * k - fy * sd, ship.y + fy * k + fx * sd]);
    for (const c of this.ports) for (const p of c.piers) if (pierHit(p, ship, pts, PIER_HALF)) return true;
    return false;
  },
};

// ¿algún punto del casco toca el muelle p (segmento de PIER_HALF × 2 de ancho)?
function pierHit(p, ship, pts, half) {
  if (Math.hypot(ship.x - p.x0, ship.y - p.y0) > 400 + Math.hypot(p.x1 - p.x0, p.y1 - p.y0)) return false; // muelle lejano
  const dx = p.x1 - p.x0,
    dy = p.y1 - p.y0,
    L2 = dx * dx + dy * dy;
  for (const [x, y] of pts) {
    const t = MathX.clamp(((x - p.x0) * dx + (y - p.y0) * dy) / L2, 0, 1);
    if (Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t) < half) return true;
  }
  return false;
}
