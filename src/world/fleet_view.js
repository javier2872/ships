// Los demás barcos de tu flota en el mar (los que no manejas): dónde están y cómo se dibujan.
// El barco que manejas lo mueve main.js con su física (ship/physics.js); los demás se quedan
// quietos donde los dejaste: atracados en un amarradero de tu puerto (si llegan con todos ocupados,
// fondeados junto a él) o fondeados en el mar con la vela arriada. Los que van de viaje con su capitán
// no se dibujan en el mar, pero sí en los mapas, por su ruta.
// Lo usa main.js (dibujar, sincronizar la posición del que manejas y los mapas).
import { Ship } from '../ship/physics.js';
import { ShipModel } from '../ship/model3d.js';
import { screenOf } from '../core/view.js';

// dónde fondean junto al puerto los barcos que llegan con todos tus amarres ocupados (un viaje del
// capitán o una partida de antes): a lo largo del carril de entrada, hacia el mar, y a cada lado
const ANCHORAGE = [
  [120, 160],
  [120, -160],
  [300, 160],
  [300, -160],
  [420, 0],
];

// reparte los barcos recs en los amarraderos libres (free, de entre berths): primero cada uno en el
// amarradero donde atracó (berthAt), si sigue libre; luego los demás → [{ rec, berth }]
function assignBerths(recs, berths, free) {
  const out = [],
    used = new Set();
  const put = (rec, b) => {
    used.add(b);
    out.push({ rec, berth: b });
  };
  for (const rec of recs) {
    const b = berths[rec.berthAt];
    if (b && free.includes(b) && !used.has(b)) put(rec, b);
  }
  for (const rec of recs.filter(r => !out.some(d => d.rec === r))) {
    const b = free.find(x => !used.has(x));
    if (b) put(rec, b);
  }
  return out;
}

export class FleetView {
  static BOX = [340, 330]; // ancho y alto (en u del barco con zoom 1) del lienzo de cada barco quieto
  static ORIGIN_Y = 0.62; // dónde va la línea de agua del barco en ese lienzo (de arriba abajo)
  static SPRITE_MS = 200; // cada cuánto se repinta su dibujo (balanceo suave en puerto)
  static SPRITE_MAX = 1400; // px: con más, se dibuja directamente (zoom muy grande)
  constructor({ state, land }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.inst = new Map(); // id del barco → Ship (solo para dibujarlo)
    this.sprites = new Map(); // id del barco → { cv, t, key }: su dibujo guardado (drawCached)
    this.repainted = false;
    this.convoy = null; // los barcos que te siguen (world/convoy.js): los mueve y dibuja él
  }

  // amarraderos libres para que atraque el barco que manejas en c (los ocupados por los demás no)
  freeBerths(c) {
    const taken = new Set(this.docked(c.id).map(d => d.berth));
    return c.berths.filter(b => !taken.has(b));
  }
  // los demás barcos atracados en la ciudad cityId, cada uno en su amarradero (los que no usa el
  // barco que manejas) → [{ rec, berth }]. Los que no caben los fondea settle()
  docked(cityId, ship = this.ship) {
    const c = this.land.city(cityId);
    if (!c) return [];
    const mine = ship && ship.mode !== 'sail' && ship.port === c ? ship.berth : null;
    const free = c.berths.filter(b => !mine || Math.hypot(b.x - mine.x, b.y - mine.y) > 1);
    return assignBerths(
      this.others().filter(r => r.at === cityId),
      c.berths,
      free,
    );
  }
  // los barcos que están en un puerto sin amarradero libre (llegaron de viaje con el puerto lleno, o
  // de una partida de antes) quedan fondeados junto a él. Cada fotograma; casi nunca hace nada
  settle() {
    for (const c of this.land.ports) {
      const recs = this.others().filter(r => r.at === c.id);
      if (!recs.length) continue;
      const room = this.docked(c.id).length;
      recs.slice(room).forEach((r, i) => Object.assign(r, { at: null, pos: this.anchorage(c, i) }));
    }
  }
  // sitio i para fondear junto al puerto c (en el mar) → { x, y, h }
  anchorage(c, i) {
    const B = c.harbor ? c.harbor.levels[0][0] : c.berths[0],
      [px, py] = c.port;
    if (!B) return { x: px, y: py, h: 0 };
    const dx = -B.ux,
      dy = -B.uy; // hacia el mar
    for (let k = 0; k < ANCHORAGE.length * 3; k++) {
      const [along, side] = ANCHORAGE[(i + k) % ANCHORAGE.length],
        far = 1 + Math.floor(k / ANCHORAGE.length) * 0.5;
      const x = B.ax + dx * along * far - dy * side,
        y = B.ay + dy * along * far + dx * side;
      if (!this.land.inside(x, y) && this.land.seaDist(x, y) > 60) return { x: Math.round(x), y: Math.round(y), h: B.h };
    }
    return { x: Math.round(B.ax), y: Math.round(B.ay), h: B.h };
  }
  // los barcos que no manejas y están en el mar o en un puerto (no de viaje ni hundiéndose)
  others() {
    const s = this.state;
    return s.fleet.filter((r, i) => i !== s.sel && !r.voyage && !r.wreck && !(this.convoy && this.convoy.has(r.id)));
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
      if (i === s.sel || r.wreck || (this.convoy && this.convoy.has(r.id))) continue;
      const p = this.awayPlace(r);
      if (p) out.push(p);
    }
    for (const c of this.land.cities)
      for (const d of this.docked(c.id)) out.push({ rec: d.rec, x: d.berth.x, y: d.berth.y, h: d.berth.h, berth: d.berth });
    if (this.convoy) out.push(...this.convoy.places()); // los que te siguen, con su barco en movimiento
    return out;
  }
  // un barco que no está atracado: de viaje con el capitán, en su ruta comercial o fondeado (o null)
  awayPlace(r) {
    if (r.voyage) return { rec: r, voyage: true, ...this.voyagePos(r) };
    if (r.route) return { rec: r, voyage: true, route: true, ...this.state.routePos(r, id => this.land.city(id).port) };
    return r.pos ? { rec: r, ...r.pos } : null;
  }
  // de viaje con el capitán: entre el puerto de salida y el de llegada, según lo que lleva
  voyagePos(r) {
    const v = r.voyage,
      a = this.land.city(v.from).port,
      b = this.land.city(v.to).port;
    const k = Math.min(1, Math.max(0, (this.state.t - v.start) / (v.end - v.start)));
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  }

  // el Ship con el que se dibuja el barco rec, colocado en su sitio
  shipFor(p) {
    const r = p.rec,
      look = {
        oars: 2 * Math.floor(r.sailors.length / 2),
        len: this.state.withShipId(r.id, () => this.state.shipLen),
        gear: r.defenses,
        hullPct: r.hull,
        burning: r.burnT > 0,
      };
    if (p.ship) return Object.assign(p.ship, look); // te sigue: su barco se mueve solo (convoy.js)
    let sh = this.inst.get(p.rec.id);
    if (!sh) this.inst.set(p.rec.id, (sh = new Ship(p.x, p.y)));
    const berth = p.berth || null;
    Object.assign(sh, look, {
      x: p.x,
      y: p.y,
      h: p.h,
      mode: berth ? 'docked' : 'sail',
      berth,
      sailUp: false,
      reef: 0,
      stow: 1,
      yard: berth ? 1.4 : 0,
    });
    return sh;
  }
  // dibuja los barcos que no manejas que se ven en pantalla
  draw(ctx, { cam, VW, VH }) {
    const z = cam.z,
      pad = 140 * z,
      now = performance.now(),
      toS = screenOf(cam, VW, VH);
    this.repainted = false; // como mucho un barco repintado por fotograma (sin tirones)
    for (const p of this.places()) {
      if (p.voyage) continue;
      const [sx, sy] = toS(p.x, p.y);
      if (sx < -pad || sx > VW + pad || sy < -pad || sy > VH + pad) continue;
      this.drawCached(ctx, { sx, sy, z, now }, p);
    }
  }
  // los barcos quietos (atracados o fondeados) apenas se mueven: su dibujo (~1 ms cada uno) se
  // guarda en un lienzo y se repinta solo cada SPRITE_MS o si cambia el zoom. Con el zoom muy
  // grande (lienzo de más de SPRITE_MAX px) se dibujan directamente
  drawCached(ctx, { sx, sy, z, now }, p) {
    const st = this.shipFor(p).renderState(),
      k = ctx.getTransform().a, // px reales por px de la pantalla (devicePixelRatio)
      W = Math.ceil(FleetView.BOX[0] * z),
      H = Math.ceil(FleetView.BOX[1] * z);
    if (W * k > FleetView.SPRITE_MAX || H * k > FleetView.SPRITE_MAX || st.fire) {
      ShipModel.render(ctx, sx, sy, z, st);
      return;
    }
    const key = `${W}x${H}@${k}|${st.dmg1}${st.dmg2}${st.dmg3}|${st.shields}${st.hides}${st.lead}|${st.len}`;
    let c = this.sprites.get(p.rec.id);
    if (!c) this.sprites.set(p.rec.id, (c = { cv: document.createElement('canvas'), t: -1e9, key: '' }));
    if (c.key !== key || (now - c.t > FleetView.SPRITE_MS && !this.repainted)) {
      if (c.key === key) this.repainted = true;
      c.cv.width = W * k;
      c.cv.height = H * k;
      const g = c.cv.getContext('2d');
      g.setTransform(k, 0, 0, k, 0, 0);
      ShipModel.render(g, W / 2, H * FleetView.ORIGIN_Y, z, st);
      c.key = key;
      c.t = now;
    }
    ctx.drawImage(c.cv, sx - W / 2, sy - H * FleetView.ORIGIN_Y, W, H);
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
