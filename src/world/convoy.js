// Navegar en grupo: los barcos de tu flota con capitán que te siguen («Seguirme» en Barcos del mapa
// de la región). Van en cuña detrás del barco que manejas; si su sitio cae en tierra o junto a la
// costa, van por tu estela (por donde tú has pasado, que es mar). Al zarpar tú, salen de sus amarres
// uno detrás de otro; al atracar tú, atracan en tus amarres libres de ese puerto (o fondean junto
// a él si no hay sitio). Al atracar o fondear, vuelven a quedarse quietos (world/fleet_view.js).
// Mientras navegan, los piratas también pueden ir a por ellos (world/pirates.js): se defienden
// solos y apagan su fuego; si se hunden, se pierden con su carga.
// Números en game/balance.js (CONVOY). Lo usa main.js.
import { Ship } from '../ship/physics.js';
import { MathX } from '../core/math.js';
import { BALANCE } from '../game/balance.js';
import { Whirlpools } from './whirlpools.js';
import { Currents } from './currents.js';

const C = BALANCE.CONVOY,
  STORM = BALANCE.STORM;
const TRAIL_STEP = 15, // un punto de la estela cada 15 u
  TRAIL_MAX = 240; // hasta 240 puntos (~3.600 u)

export class Convoy {
  constructor({ state, land, fleetView }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.fleetView = fleetView;
    /** @type {Map<number, any>} id → { sh: Ship, k (sitio en la cuña), wait, berth, anchor, trailT } */
    this.ships = new Map();
    /** @type {number[][]} estela del barco que manejas: [x, y], la más reciente primero */
    this.trail = [];
    this.held = new Set(); // ids de los barcos que te siguen enganchados por los piratas (main.js)
    this.lost = []; // barcos hundidos para el aviso de main.js: [{ name, fire }]
    /** @type {any} las tormentas (world/storms.js; las pone main.js) */
    this.storms = null;
    fleetView.convoy = this;
  }
  has(id) {
    return this.ships.has(id);
  }
  // los que te siguen, para dibujarlos y para los mapas
  places() {
    const out = [];
    for (const [id, f] of this.ships) {
      const rec = this.state.shipById(id);
      if (rec) out.push({ rec, x: f.sh.x, y: f.sh.y, h: f.sh.h, ship: f.sh });
    }
    return out;
  }
  // los que navegan (para los piratas): [{ id, ship }]
  targets() {
    const out = [];
    for (const [id, f] of this.ships) if (f.sh.mode === 'sail') out.push({ id, ship: f.sh });
    return out;
  }

  // ---------------------------------------------------------------- unirse y dejar el grupo
  // dónde está el barco rec que no manejas: { x, y } (atracado: su puerto)
  posOf(rec) {
    const f = this.ships.get(rec.id);
    if (f) return f.sh;
    if (rec.pos) return rec.pos;
    const c = rec.at && this.land.city(rec.at);
    return c ? { x: c.port[0], y: c.port[1] } : null;
  }
  // ¿por qué no puede unirse el barco id a tu grupo? ('' si puede)
  joinBlock(id, leader) {
    const s = this.state,
      why = s.followBlock(id);
    if (why) return why;
    const rec = s.shipById(id),
      p = this.posOf(rec);
    const samePort = rec.at && leader.port && leader.mode !== 'sail' && leader.port.id === rec.at;
    if (!samePort && (!p || Math.hypot(p.x - leader.x, p.y - leader.y) > C.JOIN_R))
      return 'Está demasiado lejos: acércate a menos de ~5 km.';
    return '';
  }
  // al cambiar de barco: el que dejas se une al grupo si había grupo y tiene capitán; los que quedan
  // lejos del nuevo dejan el grupo
  regroup(prev, wasGroup, leader) {
    const s = this.state;
    if (wasGroup && prev && prev !== s.ship && prev.captain && !prev.voyage && !prev.wreck) prev.follow = true;
    for (const r of s.followers) {
      const p = this.posOf(r);
      if (!p || Math.hypot(p.x - leader.x, p.y - leader.y) > C.KEEP_R) r.follow = false;
    }
    s.changed();
  }
  // deja de mover al barco id: queda atracado donde esté o fondeado en el mar
  release(id) {
    const f = this.ships.get(id),
      rec = this.state.shipById(id);
    this.ships.delete(id);
    if (!f || !rec) return;
    const sh = f.sh;
    if (sh.mode === 'docked' && sh.port && sh.berth) this.moor(rec, sh.port, sh.berth);
    else Object.assign(rec, { at: null, pos: { x: Math.round(sh.x), y: Math.round(sh.y), h: sh.h } });
  }
  releaseAll() {
    for (const id of [...this.ships.keys()]) this.release(id);
    this.trail = [];
  }
  moor(rec, c, berth) {
    Object.assign(rec, { at: c.id, pos: null, berthAt: c.berths.indexOf(berth) });
  }

  // ---------------------------------------------------------------- cada fotograma
  update(dt, leader, wind) {
    const s = this.state;
    this.recordTrail(leader);
    for (const id of [...this.ships.keys()]) if (!this.stillFollows(s.shipById(id))) this.release(id);
    this.gather(leader);
    for (const [id, f] of [...this.ships]) this.stepOne(id, f, { dt, leader, wind });
  }
  // tú navegas o zarpas: los que te siguen y estaban quietos se ponen en marcha; cada uno con su
  // sitio en la cuña (k = 1, 2, …, por el orden de la flota)
  gather(leader) {
    const s = this.state,
      leaving = leader.mode === 'sail' || leader.mode === 'undocking';
    if (leaving && !s.voyage) for (const r of s.followers) if (!this.ships.has(r.id)) this.take(r, leader);
    let k = 0;
    for (const r of s.followers) {
      const f = this.ships.get(r.id);
      if (f) f.k = ++k;
    }
  }
  stillFollows(r) {
    return !!r && r.follow && !r.voyage && !r.wreck && r !== this.state.ship;
  }
  // empieza a mover al barco rec: atracado, sale de su amarre (uno detrás de otro); fondeado, navega
  take(r, leader) {
    const wait = this.ships.size * C.UNDOCK_GAP_S;
    if (r.at) {
      const c = this.land.city(r.at),
        d = c && this.fleetView.docked(c.id, leader).find(x => x.rec === r);
      if (!d) return;
      const sh = new Ship(d.berth.x, d.berth.y);
      Object.assign(sh, { h: d.berth.h, desired: d.berth.h, mode: 'docked', port: c, berth: d.berth, stow: 1, yard: 1.4, reef: 0 });
      this.ships.set(r.id, { sh, k: 0, wait, berth: null, anchor: null, trailT: 0 });
      Object.assign(r, { at: null, pos: { x: Math.round(sh.x), y: Math.round(sh.y), h: sh.h } });
      return;
    }
    if (!r.pos) return;
    const sh = new Ship(r.pos.x, r.pos.y);
    Object.assign(sh, { h: r.pos.h, desired: r.pos.h, mode: 'sail', reef: 0 });
    this.ships.set(r.id, { sh, k: 0, wait: 0, berth: null, anchor: null, trailT: 0 });
  }
  stepOne(id, f, { dt, leader, wind }) {
    const sh = f.sh,
      rec = this.state.shipById(id);
    if (!rec || !this.afloat(id, rec, dt)) return;
    const leaderIn = leader.mode === 'docking' || leader.mode === 'docked';
    if (sh.mode === 'docked' && !f.berth && this.waitToLeave(id, f, leaderIn, dt)) return;
    this.move({ id, f, rec, leader, leaderIn }, { dt, wind });
    this.weather(id, f, dt);
    if (this.ships.has(id) && sh.mode !== 'docked')
      Object.assign(rec, { at: null, pos: { x: Math.round(sh.x), y: Math.round(sh.y), h: sh.h } });
  }
  // lo que hace este fotograma: maniobrar (atracar / zarpar), fondear, entrar en el puerto contigo o seguirte
  move({ id, f, rec, leader, leaderIn }, { dt, wind }) {
    if (f.sh.mode !== 'sail') this.maneuver(id, f, rec, { dt, wind });
    else if (f.anchor) this.anchoring(id, f, rec, dt);
    else if (leaderIn) this.enterPort(f, leader);
    else this.follow(f, leader, dt);
  }
  // tormentas y remolinos (2026-12-25): su capitán arría la vela en la tormenta y rema para salir
  // del remolino (los esquiva al buscar camino: open); le dañan el casco, pero no lo hunden
  weather(id, f, dt) {
    if (!this.ships.has(id) || f.sh.mode !== 'sail') return;
    const s = this.state,
      sh = f.sh,
      H = this.land.hazards,
      storm = this.storms ? this.storms.at(sh.x, sh.y) : 0;
    f.furl = MathX.approach(f.furl || 0, storm > STORM.FURL ? 1 : 0, dt, 1.5);
    const dmg = (H ? Whirlpools.npc(dt, sh, H.whirls) : 0) + storm * STORM.FURLED_DPS * dt;
    if (H) Currents.npc(dt, sh, H.currents, o => this.land.hullHits(o));
    if (dmg > 0) s.withShipId(id, () => s.weatherHull(dmg));
  }
  // ¿sigue a flote? (apaga su fuego; si se hunde, se pierde)
  afloat(id, rec, dt) {
    this.fight(id, rec, dt);
    return this.ships.has(id);
  }
  // atracado en su amarre: espera su turno para zarpar; si vuelves a atracar, se queda → true si se queda
  waitToLeave(id, f, leaderIn, dt) {
    if (leaderIn) {
      this.release(id);
      return true;
    }
    if (f.wait > 0) {
      f.wait -= dt;
      return true;
    }
    f.sh.undock(); // sale de su amarre
    return false;
  }
  // atracando o zarpando: la misma maniobra que tu barco; al atracar se queda quieto
  maneuver(id, f, rec, { dt, wind }) {
    const sh = f.sh;
    sh.update(dt, wind);
    if (sh.mode !== 'docked' || !f.berth) return;
    this.moor(rec, sh.port, f.berth);
    this.ships.delete(id);
  }
  // tú atracas: busca un amarre libre en ese puerto (atraca) o fondea junto a él
  enterPort(f, leader) {
    const c = leader.port;
    if (!c) return;
    const B = this.freeBerth(c, leader);
    if (B) {
      f.berth = B;
      f.sh.dock(c, (x, y, h, b) => this.land.dockRoute(x, y, h, b), [B]);
    } else f.anchor = this.fleetView.anchorage(c, f.k - 1);
  }
  // amarradero libre para un barco que te sigue: no el tuyo, ni el de otro barco tuyo, ni el que
  // ya ha pedido otro de los que te siguen
  freeBerth(c, leader) {
    const near = (a, b) => a && b && Math.hypot(a.x - b.x, a.y - b.y) < 1;
    const taken = this.fleetView.docked(c.id, leader).map(d => d.berth);
    for (const f of this.ships.values()) if (f.berth) taken.push(f.berth);
    if (leader.berth) taken.push(leader.berth);
    return c.berths.find(b => !taken.some(t => near(t, b))) || null;
  }
  // va a fondear junto al puerto y, al llegar, se queda quieto
  anchoring(id, f, rec, dt) {
    const a = f.anchor;
    if (this.steerTo(f, a, 0, dt) < 15) {
      Object.assign(rec, { at: null, pos: { x: Math.round(a.x), y: Math.round(a.y), h: f.sh.h } });
      this.ships.delete(id);
    }
  }

  // ---------------------------------------------------------------- en cuña o por la estela
  follow(f, leader, dt) {
    const T = this.slot(f, leader),
      lv = Math.max(0, leader.groundSpeed || leader.v || 0);
    if (T) this.steerTo(f, this.aim(f, T, dt), lv, dt, leader.h);
    else this.wait(f.sh, dt); // aún no hay estela por donde ir: espera
    this.copyLook(f.sh, leader);
    if (f.furl > 0) {
      f.sh.reef += (0.12 - f.sh.reef) * f.furl; // en la tormenta, con la vela arriada (weather)
      if (f.furl > 0.5) f.sh.sailUp = false;
    }
  }
  // hacia dónde va: a T en línea recta si no hay nada en medio; si hay un muelle o la costa, por un
  // camino por el mar (A*, como el de atraque; se rehace cada 1,5 s)
  aim(f, T, dt) {
    const sh = f.sh;
    if (this.lineOpen(sh, T)) {
      f.path = null;
      return T;
    }
    f.pathT = (f.pathT || 0) - dt;
    if (!f.path || f.pathT <= 0) {
      f.path = this.seaPath(sh, T);
      f.pathT = 1.5;
    }
    while (f.path && f.path.length > 1 && Math.hypot(f.path[0].x - sh.x, f.path[0].y - sh.y) < 60) f.path.shift();
    return f.path && f.path.length ? f.path[0] : T;
  }
  // camino por el mar de sh a T (sin rodeos; null si no hay)
  seaPath(sh, T) {
    const way = this.land.searchSea([sh.x, sh.y], [T.x, T.y]);
    return way
      ? this.land
          .shortcut(way, [sh.x, sh.y])
          .slice(1)
          .map(([x, y]) => ({ x, y }))
      : null;
  }
  wait(sh, dt) {
    sh.v = MathX.approach(sh.v, 0, dt, C.ACC_TAU);
    sh.groundSpeed = Math.abs(sh.v);
    sh.t += dt;
  }
  // su sitio: en la cuña (fila n detrás de ti, a un lado) si es mar abierto y llega en línea recta;
  // si no, por tu estela
  slot(f, leader) {
    f.trailT = Math.max(0, f.trailT - 1 / 60);
    const row = Math.ceil(f.k / 2),
      side = f.k % 2 ? 1 : -1,
      [fx, fy] = leader.fwd;
    const P = {
      x: leader.x - fx * C.BACK * row - fy * C.SIDE * row * side,
      y: leader.y - fy * C.BACK * row + fx * C.SIDE * row * side,
    };
    if (f.trailT <= 0 && this.open(P.x, P.y) && this.lineOpen(f.sh, P)) return P;
    return this.trailAt(C.TRAIL_GAP * f.k, leader);
  }
  open(x, y) {
    const L = this.land;
    return !L.inside(x, y) && L.seaDist(x, y) > C.LAND_MARGIN && !L.nearPier(x, y, 40) && !(L.hazards && L.hazards.inTheWay(x, y, 30));
  }
  lineOpen(a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 50));
    for (let i = 1; i <= n; i++) if (!this.open(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
    return true;
  }
  // el punto de tu estela a `dist` de tu barco (null si la estela es más corta)
  trailAt(dist, leader) {
    let px = leader.x,
      py = leader.y,
      left = dist;
    for (const [x, y] of this.trail) {
      const d = Math.hypot(x - px, y - py);
      if (d >= left) return { x: px + ((x - px) * left) / d, y: py + ((y - py) * left) / d };
      left -= d;
      px = x;
      py = y;
    }
    return null;
  }
  recordTrail(leader) {
    if (leader.mode !== 'sail') return; // la estela, solo navegando (no al atracar ni al zarpar)
    const t = this.trail,
      last = t[0];
    if (!last || Math.hypot(last[0] - leader.x, last[1] - leader.y) >= TRAIL_STEP) t.unshift([leader.x, leader.y]);
    if (t.length > TRAIL_MAX) t.length = TRAIL_MAX;
  }
  // va hacia T: gira (como mucho TURN rad/s) y acelera según lo lejos que esté; cerca de su sitio
  // lleva tu rumbo y tu velocidad. No entra en tierra: si va a tocarla, frena y pasa a tu estela.
  // → la distancia a T
  steerTo(f, T, lv, dt, heading = null) {
    const { clamp, wrap, approach } = MathX,
      sh = f.sh;
    const dx = T.x - sh.x,
      dy = T.y - sh.y,
      d = Math.hypot(dx, dy);
    const want = d > 40 || heading === null ? Math.atan2(-dy, dx) : heading;
    sh.h = wrap(sh.h + clamp(wrap(want - sh.h), -C.TURN * dt, C.TURN * dt));
    const off = Math.abs(wrap(want - sh.h)),
      held = this.held.has(this.idOf(f));
    let vT = d > 40 ? Math.min(C.MAX_V, lv + C.CATCH_K * (d - 40)) : lv;
    vT *= Math.max(0.25, Math.cos(Math.min(off, Math.PI / 2))); // de espaldas a su sitio: gira despacio
    if (held) vT = Math.min(vT, C.GRAPPLED_V);
    sh.v = approach(sh.v, vT, dt, C.ACC_TAU);
    const nx = sh.x + Math.cos(sh.h) * sh.v * dt,
      ny = sh.y - Math.sin(sh.h) * sh.v * dt;
    if (this.blocked(nx, ny) && !(this.blocked(sh.x, sh.y) && !this.land.inside(nx, ny))) {
      // va a tocar tierra, un muelle o una roca (si ya estaba pegado, le deja salir)
      sh.v *= 0.5;
      f.trailT = 2; // un rato por la estela
    } else {
      sh.x = nx;
      sh.y = ny;
    }
    sh.groundSpeed = Math.abs(sh.v);
    sh.t += dt;
    return d;
  }
  // ¿no puede pasar por (x, y)? Tierra, muelle, roca o islote
  blocked(x, y) {
    const L = this.land;
    return L.inside(x, y) || L.seaDist(x, y) < 20 || L.nearPier(x, y, 22) || !!(L.hazards && L.hazards.blocks(x, y, 10));
  }
  idOf(f) {
    for (const [id, g] of this.ships) if (g === f) return id;
    return -1;
  }
  // la vela, los remos y el balanceo, como tu barco
  copyLook(sh, L) {
    for (const k of [
      'sailUp',
      'reef',
      'yard',
      'fill',
      'luff',
      'flap',
      'bsign',
      'heel',
      'rollOsc',
      'pitchOsc',
      'bobZ',
      'stow',
      'rowK',
      'rowDir',
      'rowPhase',
      'rowMode',
      'strokeT',
      'strokeLen',
    ])
      sh[k] = L[k];
  }

  // ---------------------------------------------------------------- fuego y hundimiento
  // su capitán manda echar agua al fuego; si el fuego o los piratas lo hunden, se pierde
  fight(id, rec, dt) {
    const s = this.state;
    const sunk = s.withShipId(id, () => {
      if (s.burnT > 0 && s.waterCool <= 0) s.douse();
      return s.burnStep(dt) || s.hull <= 0;
    });
    if (sunk) this.lose(id);
  }
  // el barco id se ha hundido: se pierde con su carga (los transportes que llevaba fallan)
  lose(id) {
    const s = this.state,
      rec = s.shipById(id);
    this.ships.delete(id);
    if (!rec || rec === s.ship) return;
    const fire = rec.burnT > 0;
    s.withShipId(id, () => s.loseCargo(' (barco hundido)'));
    s.removeShip(id);
    this.lost.push({ name: rec.shipName, fire });
    s.changed();
  }
}
