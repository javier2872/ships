// Los demás barcos de tu flota en el mar (los que no manejas): dónde están y cómo se dibujan.
// El barco que manejas lo mueve main.js con su física (ship/physics.js); los demás se quedan
// quietos donde los dejaste: atracados en un amarradero (o, si ya están ocupados, fondeados en la
// rada del puerto) o fondeados en el mar con la vela arriada. Los que van de viaje con su capitán
// no se dibujan en el mar, pero sí en los mapas, por su ruta.
// Lo usa main.js (dibujar, sincronizar la posición del que manejas y los mapas).
import { Ship } from '../ship/physics.js';
import { ShipModel } from '../ship/model3d.js';

const SE = ShipModel.SE;
// la rada: sitios donde fondear junto al puerto cuando los amarraderos están ocupados (a lo largo
// del carril de entrada, hacia el mar, y a cada lado)
const RADA = [
  [60, 75],
  [60, -75],
  [150, 75],
  [150, -75],
  [240, 0],
];

export class FleetView {
  constructor({ state, land }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.inst = new Map(); // id del barco → Ship (solo para dibujarlo)
    this.spotCache = new Map(); // ciudad → sitios (amarraderos y rada)
  }

  // sitios del puerto c: sus amarraderos y luego la rada (los que caen en el mar)
  spots(c) {
    if (this.spotCache.has(c.id)) return this.spotCache.get(c.id);
    const out = c.berths.map(b => ({ x: b.x, y: b.y, h: b.h, berth: b }));
    const b = c.berths[0];
    if (b) {
      const dx = (b.ax - b.x) / 230,
        dy = (b.ay - b.y) / 230; // hacia el mar
      for (const [along, side] of RADA) {
        const x = b.ax + dx * along - dy * side,
          y = b.ay + dy * along + dx * side;
        if (!this.land.inside(x, y) && this.land.seaDist(x, y) > 45) out.push({ x, y, h: b.h, berth: null });
      }
    }
    this.spotCache.set(c.id, out);
    return out;
  }
  // amarradero libre para que atraque el barco que manejas en c (los ocupados por los demás no)
  freeBerths(c) {
    const taken = new Set(this.docked(c.id).map(d => d.spot.berth));
    return c.berths.filter(b => !taken.has(b));
  }
  // los demás barcos atracados en la ciudad cityId, cada uno en su sitio: primero los amarraderos
  // que no usa el barco que manejas, luego la rada → [{ rec, spot }]
  docked(cityId, ship = this.ship) {
    const c = this.land.cities.find(x => x.id === cityId);
    if (!c) return [];
    const mine = ship && ship.mode !== 'sail' && ship.port === c ? ship.berth : null;
    const free = this.spots(c).filter(s => !s.berth || s.berth !== mine);
    const recs = this.others().filter(r => r.at === cityId);
    return recs.map((rec, i) => ({ rec, spot: free[Math.min(i, free.length - 1)] }));
  }
  // los barcos que no manejas y están en el mar o en un puerto (no de viaje ni hundiéndose)
  others() {
    const s = this.state;
    return s.fleet.filter((r, i) => i !== s.sel && !r.voyage && !r.wreck);
  }

  // cada fotograma: apunta dónde está el barco que manejas (atracado en… o en el mar)
  sync(ship) {
    const s = this.state;
    this.ship = ship;
    if (s.voyage || s.wreck) return;
    const r = s.ship;
    if (ship.mode === 'docked') Object.assign(r, { at: ship.port.id, pos: null });
    else if (ship.mode === 'sail') Object.assign(r, { at: null, pos: { x: Math.round(ship.x), y: Math.round(ship.y), h: ship.h } });
  }

  // dónde está cada barco que no manejas (atracado, fondeado o de viaje) → [{ rec, x, y, h, voyage }]
  places() {
    const s = this.state,
      out = [];
    for (const [i, r] of s.fleet.entries()) {
      if (i === s.sel || r.wreck) continue;
      if (r.voyage) out.push({ rec: r, voyage: true, ...this.voyagePos(r) });
      else if (r.pos) out.push({ rec: r, ...r.pos });
    }
    for (const c of this.land.cities)
      for (const d of this.docked(c.id)) out.push({ rec: d.rec, x: d.spot.x, y: d.spot.y, h: d.spot.h, spot: d.spot });
    return out;
  }
  // de viaje con el capitán: entre el puerto de salida y el de llegada, según lo que lleva
  voyagePos(r) {
    const v = r.voyage,
      a = this.land.cities.find(c => c.id === v.from).port,
      b = this.land.cities.find(c => c.id === v.to).port;
    const k = Math.min(1, Math.max(0, (this.state.t - v.start) / (v.end - v.start)));
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  }

  // el Ship con el que se dibuja el barco rec, colocado en su sitio
  shipFor(p) {
    let sh = this.inst.get(p.rec.id);
    if (!sh) this.inst.set(p.rec.id, (sh = new Ship(p.x, p.y)));
    const r = p.rec,
      berth = p.spot ? p.spot.berth : null;
    Object.assign(sh, {
      x: p.x,
      y: p.y,
      h: p.h,
      mode: berth ? 'docked' : 'sail',
      berth,
      sailUp: false,
      reef: 0,
      stow: 1,
      yard: berth ? 1.4 : 0,
      oars: 2 * Math.floor(r.sailors.length / 2),
      len: this.state.withShipId(r.id, () => this.state.shipLen),
      gear: r.defenses,
      hullPct: r.hull,
    });
    return sh;
  }
  // dibuja los barcos que no manejas que se ven en pantalla
  draw(ctx, { cam, VW, VH }) {
    const z = cam.z,
      pad = 140 * z;
    for (const p of this.places()) {
      if (p.voyage) continue;
      const sx = (p.x - cam.x) * z + VW / 2,
        sy = (p.y - cam.y) * SE * z + VH / 2;
      if (sx < -pad || sx > VW + pad || sy < -pad || sy > VH + pad) continue;
      ShipModel.render(ctx, sx, sy, z, this.shipFor(p).renderState());
    }
  }
  // el barco que no manejas más cercano al punto (x, y) del mundo, a menos de r → rec o null
  nearest(x, y, r) {
    let best = null,
      bd = r;
    for (const p of this.places()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) [best, bd] = [p.rec, d];
    }
    return best;
  }
}
