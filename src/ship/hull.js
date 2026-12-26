// Daños del casco por el entorno en cada fotograma: choques (costa, muelles, rocas, islotes),
// rozar el fondo pegado a la orilla, arrecifes y bajos de arena. Devuelve el daño de este
// fotograma y cuánto frena el sitio por el que pasa el barco. Lo usa main.js; el casco (la vida)
// está en la partida (game/state_hull.js) y los números en game/balance.js.
import { BALANCE as B } from '../game/balance.js';
import { Ship } from './physics.js';
import { MathX } from '../core/math.js';

// cada zona de peligro: daño por segundo y freno (números en balance.js)
const HAZARD_ZONES = { reef: { dps: 'REEF_DPS', slow: 'REEF_SLOW' }, bank: { dps: 'BANK_DPS', slow: 'BANK_SLOW' } };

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
    Hull.ground(out, dt, ship, land);
    return out;
  },
  // arrecifes, bajos de arena y rozar la orilla (proa, centro o popa). El daño va con la
  // velocidad: parado (aunque lleve la vela izada) no se daña
  ground(out, dt, ship, land) {
    const k = Math.min(1.5, Math.abs(ship.v) / Ship.BASE),
      [fx, fy] = ship.fwd;
    const half = 50 * (ship.len || 1); // medio largo según el nivel del barco
    const pts = [0, half, -half].map(d => [ship.x + fx * d, ship.y + fy * d]);
    const zone = pts.map(([x, y]) => land.hazards.zoneAt(x, y)).find(Boolean) || null;
    out.zone = zone;
    const Z = HAZARD_ZONES[zone];
    if (Z) {
      out.damage += B[Z.dps] * k * dt;
      out.slow = B[Z.slow];
    } else if (pts.some(([x, y]) => land.seaDist(x, y) < B.SCRAPE_DIST)) {
      out.scraping = true; // pegado a la orilla: roza el fondo
      out.damage += B.SCRAPE_DPS * k * dt;
    }
  },
  // un casco dañado hace ir más lento (vía de agua): 1 con el casco entero, HULL_SLOW_MIN con 0
  speedFactor(hull) {
    const k = MathX.clamp(hull / B.HULL_MAX, 0, 1);
    return B.HULL_SLOW_MIN + (1 - B.HULL_SLOW_MIN) * k;
  },
};
