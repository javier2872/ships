// Los barcos piratas en el mar: aparecen lejos de los puertos (su nivel según el tamaño de tu
// barco), patrullan, te persiguen si te ven, se quedan a tiro de flecha y disparan; se retiran si
// te refugias en un puerto. También tus andanadas (flechas, fuego y lanzas) contra el pirata más
// cercano, los incendios y las flechas que vuelan (solo para el dibujo). Lo que toca a tu partida
// (casco, marineros, munición, botín) lo hace GameState (game/state_combat.js). Se dibujan en
// pirates_draw.js. Los piratas no se guardan: al volver a abrir el juego, el mar está despejado.
import { BALANCE as B } from '../game/balance.js';

const P = B.PIRATES;
const TYPE_IDS = Object.keys(P.TYPES);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class Pirates {
  constructor(land, rand = Math.random) {
    Object.assign(this, { land, rand, list: [], shots: [], seq: 0 });
    this.cool = { flechas: 0, fuego: 0, lanzas: 0 }; // recarga de tus andanadas (s)
    this.next = this.delay();
  }
  delay() {
    const [a, b] = P.SPAWN_EVERY;
    return a + (b - a) * this.rand();
  }
  // distancia al puerto más cercano
  portDist(x, y) {
    return Math.min(...this.land.ports.map(c => Math.hypot(x - c.port[0], y - c.port[1])));
  }
  nearestPort(x, y) {
    let best = null,
      d0 = Infinity;
    for (const c of this.land.ports) {
      const d = Math.hypot(x - c.port[0], y - c.port[1]);
      if (d < d0) [best, d0] = [c, d];
    }
    return best;
  }
  // tipo de pirata según el nivel de tu barco
  pickType(level) {
    const w = P.BY_LEVEL[Math.min(P.BY_LEVEL.length, Math.max(1, level)) - 1];
    let r = this.rand();
    for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0 && w[i] > 0) return TYPE_IDS[i];
    return TYPE_IDS[w.findLastIndex(x => x > 0)];
  }
  // un pirata nuevo a SPAWN_DIST de ti, en mar abierto y lejos de los puertos (null si no hay sitio)
  spawn(ship, level, type = this.pickType(level)) {
    for (let k = 0; k < 16; k++) {
      const a = this.rand() * Math.PI * 2,
        x = ship.x + Math.cos(a) * P.SPAWN_DIST,
        y = ship.y + Math.sin(a) * P.SPAWN_DIST;
      if (this.land.inside(x, y) || this.land.seaDist(x, y) < 150 || this.portDist(x, y) < P.PORT_SAFE) continue;
      return this.add(type, x, y, Math.atan2(-(ship.y - y), ship.x - x));
    }
    return null;
  }
  add(type, x, y, h = 0) {
    const T = P.TYPES[type];
    const p = {
      id: ++this.seq,
      type,
      x,
      y,
      h,
      v: 0,
      mode: 'patrol',
      hull: T.hull,
      crew: T.crew,
      reload: P.RELOAD.pirate,
      burnT: 0,
      sinkT: 0,
    };
    p.wp = { x, y };
    this.list.push(p);
    return p;
  }
  get T() {
    return P.TYPES;
  }
  archers(p) {
    const T = P.TYPES[p.type];
    return Math.round((T.archers * p.crew) / T.crew);
  }

  // ---------------------------------------------------------------- cada fotograma
  // → eventos: { type: 'seen' | 'flee' | 'sunk' | 'hit' | 'destroyed', p, … }
  update(dt, ship, state) {
    const events = [];
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    this.shots = this.shots.filter(s => (s.t += dt) < s.dur);
    const atSea = ship.mode === 'sail' && !state.voyage,
      safe = !atSea || this.portDist(ship.x, ship.y) < P.PORT_SAFE;
    if (atSea && !safe && !this.list.length && (this.next -= dt) <= 0) {
      this.spawn(ship, state.shipLevel);
      this.next = this.delay();
    }
    for (const p of this.list) this.step(p, dt, { ship, state, safe, events });
    this.list = this.list.filter(p => !p.gone);
    if (state.burnStep(dt)) events.push({ type: 'destroyed' });
    return events;
  }
  step(p, dt, ctx) {
    if (p.mode === 'sinking') {
      if ((p.sinkT += dt) > 3) p.gone = true;
      return;
    }
    if (p.burnT > 0) {
      p.burnT = Math.max(0, p.burnT - dt);
      p.hull -= P.BURN_DPS * dt;
    }
    if (p.hull <= 0) return this.sink(p, ctx.events);
    const d = Math.hypot(ctx.ship.x - p.x, ctx.ship.y - p.y),
      T = P.TYPES[p.type];
    this.think(p, d, T, ctx);
    this.move(p, dt, d, T, ctx.ship);
    if (p.mode === 'chase') this.fireAt(p, dt, d, T, ctx);
  }
  // qué hace: patrullar, perseguirte o retirarse
  think(p, d, T, { ship, safe, events }) {
    if (safe && p.mode === 'chase') {
      p.mode = 'flee';
      events.push({ type: 'flee', p });
    } else if (p.mode === 'patrol' && !safe && d < T.sight) {
      p.mode = 'chase';
      events.push({ type: 'seen', p });
    } else if (p.mode === 'chase' && d > T.sight * P.LOSE_K) p.mode = 'patrol';
    if (p.mode === 'flee' && d > 1600) p.gone = true;
    if (p.mode === 'patrol' && Math.hypot(p.wp.x - p.x, p.wp.y - p.y) < 60) {
      const a = this.rand() * Math.PI * 2;
      p.wp = { x: p.x + Math.cos(a) * 500, y: p.y + Math.sin(a) * 500 };
    }
    if (p.mode === 'patrol' && d > 2500) p.gone = true; // muy lejos: se va
    p.target = ship;
  }
  // rumbo y velocidad: hacia el punto de patrulla, hacia ti (y a tu alrededor a tiro de flecha) o lejos
  move(p, dt, d, T, ship) {
    let want, speed;
    const toYou = Math.atan2(-(ship.y - p.y), ship.x - p.x);
    if (p.mode === 'chase') {
      want = d > P.KEEP ? toYou : toYou + (d < P.KEEP * 0.7 ? Math.PI * 0.75 : Math.PI / 2); // a tiro, da vueltas a tu alrededor
      speed = T.speed;
    } else if (p.mode === 'flee') {
      want = toYou + Math.PI;
      speed = T.speed;
    } else {
      want = Math.atan2(-(p.wp.y - p.y), p.wp.x - p.x);
      speed = P.PATROL_SPEED;
    }
    want = this.clear(p, want);
    p.h += Math.max(-1.2 * dt, Math.min(1.2 * dt, angDiff(want, p.h)));
    p.v += (speed - p.v) * Math.min(1, dt / 2);
    const nx = p.x + Math.cos(p.h) * p.v * dt,
      ny = p.y - Math.sin(p.h) * p.v * dt;
    if (!this.land.inside(nx, ny)) [p.x, p.y] = [nx, ny];
    else p.v *= 0.3;
    p.rowT = (p.rowT || 0) + dt;
  }
  // el rumbo más parecido a `want` que no lleva a tierra en los próximos 150 u
  clear(p, want) {
    for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, Math.PI]) {
      const a = want + da,
        x = p.x + Math.cos(a) * 150,
        y = p.y - Math.sin(a) * 150;
      if (!this.land.inside(x, y) && this.land.seaDist(x, y) > 60) return a;
    }
    return want;
  }
  // a tiro de flecha, dispara cada RELOAD.pirate segundos (la gran hemiolia, una de cada dos con fuego)
  fireAt(p, dt, d, T, { ship, state, events }) {
    if ((p.reload -= dt) > 0 || d > P.ARROW_RANGE) return;
    p.reload = P.RELOAD.pirate;
    const fire = T.fire && (p.volleys = (p.volleys || 0) + 1) % 2 === 0;
    const n = this.archers(p);
    if (!n) return;
    this.shots.push({ x0: p.x, y0: p.y, x1: ship.x, y1: ship.y, t: 0, dur: 0.9, fire, n: Math.min(6, n) });
    const r = state.takeVolley(n, fire);
    events.push({ type: 'hit', p, fire, killed: r.killed });
    if (r.destroyed) events.push({ type: 'destroyed', p });
  }
  sink(p, events) {
    p.mode = 'sinking';
    p.burnT = 0;
    events.push({ type: 'sunk', p, city: this.nearestPort(p.x, p.y) });
  }

  // ---------------------------------------------------------------- tus andanadas
  // el pirata al que disparas: el más cercano que no se está hundiendo
  target(ship) {
    let best = null,
      d0 = Infinity;
    for (const p of this.list) {
      if (p.mode === 'sinking') continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < d0) [best, d0] = [p, d];
    }
    return best ? { p: best, d: d0 } : null;
  }
  // ¿hay un pirata persiguiéndote? (para enseñar los botones de combate)
  engaged() {
    return this.list.some(p => p.mode === 'chase' || (p.mode === 'sinking' && p.sinkT < 1.5));
  }
  range(kind) {
    return kind === 'lanzas' ? P.SPEAR_RANGE : P.ARROW_RANGE;
  }
  // ¿puedes disparar `kind` ahora? → { ok, n, why, cool (0..1 de recarga que falta) }
  canAttack(kind, ship, state) {
    const n = state.volleySize(kind),
      tg = this.target(ship),
      cool = this.cool[kind] / P.RELOAD[kind];
    let why = '';
    if (!n) why = { flechas: 'sin arcos', fuego: 'sin flechas de fuego', lanzas: 'sin lanzas' }[kind];
    else if (!tg) why = 'no hay piratas';
    else if (tg.d > this.range(kind)) why = 'muy lejos';
    else if (cool > 0) why = 'recargando';
    return { ok: !why, n, why, cool };
  }
  // dispara al pirata más cercano → { n, damage, kills, ignite, p } o null
  attack(kind, ship, state) {
    if (!this.canAttack(kind, ship, state).ok) return null;
    const { p } = this.target(ship),
      r = state.shoot(kind);
    if (!r) return null;
    this.cool[kind] = P.RELOAD[kind];
    p.hull -= r.damage;
    p.crew = Math.max(0, p.crew - r.kills);
    if (r.ignite) p.burnT = P.BURN_S;
    if (p.mode === 'patrol') p.mode = 'chase'; // le has atacado: viene a por ti
    this.shots.push({
      x0: ship.x,
      y0: ship.y,
      x1: p.x,
      y1: p.y,
      t: 0,
      dur: kind === 'lanzas' ? 0.6 : 0.9,
      fire: kind === 'fuego',
      spear: kind === 'lanzas',
      n: Math.min(6, r.n),
    });
    return { ...r, p };
  }
  // tu barco destruido o atracado en otro sitio: el mar se despeja
  reset() {
    this.list = [];
    this.shots = [];
    this.next = this.delay();
  }
}
