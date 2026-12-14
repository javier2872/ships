// Daños del casco por el entorno en cada fotograma: choques (costa, muelles, rocas, islotes),
// rozar el fondo pegado a la orilla, arrecifes y bajos de arena. Devuelve el daño de este
// fotograma y cuánto frena el sitio por el que pasa el barco. Lo usa main.js; el casco (la vida)
// está en la partida (game/state_hull.js) y los números en game/balance.js.
import { BALANCE as B } from '../game/balance.js';
import { Ship } from './physics.js';

export const Hull = {
  // dt: s; hit: si chocó en este fotograma; v0: velocidad antes del choque (u/s)
  step(dt, ship, land, hit, v0) {
    const out = { damage: 0, slow: 1, zone: null, scraping: false };
    ship.hitCool = Math.max(0, (ship.hitCool || 0) - dt);
    if (ship.mode !== 'sail') return out; // atracar y zarpar no hacen daño
    if (hit && v0 > B.HIT_MIN_SPEED && ship.hitCool <= 0) {
      out.damage += B.HIT_DAMAGE[0] + B.HIT_DAMAGE[1] * Math.min(1.5, v0 / Ship.BASE);
      ship.hitCool = B.HIT_COOLDOWN;
    }
    const k = Math.min(1.5, Math.abs(ship.v) / Ship.BASE),
      [fx, fy] = ship.fwd;
    const half = 50 * (ship.len || 1); // medio largo según el nivel del barco
    const pts = [0, half, -half].map(d => [ship.x + fx * d, ship.y + fy * d]);
    const hz = land.hazards;
    const zone = pts.map(([x, y]) => hz.zoneAt(x, y)).find(Boolean) || null;
    out.zone = zone;
    // en arrecifes y bajos el daño va con la velocidad: parado (aunque lleve la vela izada) no se daña
    if (zone === 'reef') {
      out.damage += B.REEF_DPS * k * dt;
      out.slow = B.REEF_SLOW;
    } else if (zone === 'bank') {
      out.damage += B.BANK_DPS * k * dt;
      out.slow = B.BANK_SLOW;
    } else if (pts.some(([x, y]) => land.seaDist(x, y) < B.SCRAPE_DIST)) {
      out.scraping = true; // pegado a la orilla: roza el fondo
      out.damage += B.SCRAPE_DPS * k * dt;
    }
    return out;
  },
  // un casco dañado hace ir más lento (vía de agua)
  speedFactor(hull) {
    for (const [lim, f] of B.HULL_SLOW) if (hull < lim) return f;
    return 1;
  },
};
