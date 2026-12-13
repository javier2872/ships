// Los barcos piratas en el mar: aparecen lejos de los puertos (su nivel según el tamaño de tu
// barco), patrullan, te persiguen si te ven, se quedan a tiro de flecha y disparan; al rato se
// lanzan a por ti, te embisten con el espolón (las hemiolias) y te abordan; se retiran si te
// refugias en un puerto.
// Modos de cada pirata: patrol → chase → close → board → flee (o sinking, al hundirse).
// También tus andanadas (flechas, fuego y lanzas) contra el pirata más cercano, los incendios y
// las flechas que vuelan (solo para el dibujo). Lo que toca a tu partida (casco, marineros,
// munición, botín) lo hace GameState (game/state_combat.js). Se dibujan en pirates_draw.js.
// Los piratas no se guardan: al volver a abrir el juego, el mar está despejado.
// Números en game/balance.js (PIRATES).
import { BALANCE as B } from '../game/balance.js';
import { MathX } from '../core/math.js';

const P = B.PIRATES;
const TYPE_IDS = Object.keys(P.TYPES);
const angDiff = (a, b) => MathX.wrap(a - b);
const portPos = c => c.port;
// rumbo de (x0, y0) a (x1, y1) (y crece hacia el sur)
const headingTo = (x0, y0, x1, y1) => Math.atan2(-(y1 - y0), x1 - x0);

export class Pirates {
  constructor(land, rand = Math.random) {
    this.land = land;
    this.rand = rand; // azar (las pruebas lo fijan)
    /** @type {any[]} */
    this.list = []; // los piratas en el mar
    /** @type {any[]} */
    this.shots = []; // flechas y lanzas en vuelo (dibujo)
    this.seq = 0; // para dar un id a cada pirata
    this.cool = { flechas: 0, fuego: 0, lanzas: 0 }; // recarga de tus andanadas (s)
    this.next = this.delay();
  }
  delay() {
    const [a, b] = P.SPAWN_EVERY;
    return a + (b - a) * this.rand();
  }
  // distancia al puerto más cercano
  portDist(x, y) {
    return MathX.nearest(this.land.ports, x, y, portPos).d;
  }
  nearestPort(x, y) {
    return MathX.nearest(this.land.ports, x, y, portPos).item;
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
      if (this.land.inside(x, y) || this.land.seaDist(x, y) < P.SPAWN_SEA_DIST || this.portDist(x, y) < P.PORT_SAFE) continue;
      return this.add(type, x, y, headingTo(x, y, ship.x, ship.y));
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
      h, // rumbo (rad)
      v: 0, // velocidad (u/s)
      mode: 'patrol', // patrol | chase | close | board | flee | sinking
      wp: { x, y }, // punto de patrulla
      hull: T.hull,
      crew: T.crew,
      reload: P.RELOAD.pirate, // segundos para su próxima andanada
      volleys: 0, // andanadas disparadas (la gran hemiolia, una de cada dos con fuego)
      burnT: 0, // segundos que le quedan ardiendo
      sinkT: 0, // segundos hundiéndose
      chaseT: 0, // segundos persiguiéndote (al rato se lanzan a por ti)
      hold: 0, // segundos pegado a ti (para engancharte)
      boardT: 0, // segundos de lucha en cubierta
      side: 0, // abordando: a qué costado tuyo (1 o −1; 0 = sin elegir)
      rammed: false, // ya te ha embestido en esta carga
      robbed: false, // huye tras robarte
      ramFx: 0, // salpicadura de la embestida (dibujo)
      rowT: 0, // reloj de los remos (dibujo)
      gone: false, // ya no está (se quita de la lista)
    };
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
  // → eventos { type, p, … }: 'seen' (te ha visto), 'flee' (se retira), 'hit' (su andanada: fire,
  // killed), 'ram' (embestida: dmg), 'board' (te enganchan), 'boarded' (resultado del abordaje:
  // lo de state.board), 'sunk' (lo has hundido: city) o 'destroyed' (tu barco hundido, sin p si fue el fuego)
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
    for (const p of this.list) this.step(p, dt, { ship, state, safe, events, dt });
    this.list = this.list.filter(p => !p.gone);
    if (state.burnStep(dt)) events.push({ type: 'destroyed' });
    return events;
  }
  step(p, dt, ctx) {
    if (p.mode === 'sinking') {
      if ((p.sinkT += dt) > P.SINK_S) p.gone = true;
      return;
    }
    if (p.burnT > 0) {
      p.burnT = Math.max(0, p.burnT - dt);
      p.hull -= P.BURN_DPS * dt;
    }
    if (p.hull <= 0) return this.sink(p, ctx.events);
    const d = Math.hypot(ctx.ship.x - p.x, ctx.ship.y - p.y),
      T = P.TYPES[p.type];
    p.ramFx = Math.max(0, p.ramFx - dt);
    this.think(p, d, T, ctx);
    if (p.mode === 'close') this.closeIn(p, dt, d, ctx);
    if (p.mode === 'board') this.boarding(p, dt, ctx);
    this.move(p, dt, d, T, ctx.ship);
    if (p.mode === 'chase' || p.mode === 'close') this.fireAt(p, dt, d, T, ctx);
  }
  // qué hace: patrullar, perseguirte, lanzarse a por ti o retirarse
  think(p, d, T, { safe, events, dt }) {
    const hunting = p.mode === 'chase' || p.mode === 'close';
    if (safe && hunting) {
      p.mode = 'flee';
      events.push({ type: 'flee', p });
    } else if (p.mode === 'patrol' && !safe && d < T.sight) {
      p.mode = 'chase';
      events.push({ type: 'seen', p });
    } else if (hunting && d > T.sight * P.LOSE_K) p.mode = 'patrol';
    else if (p.mode === 'chase' && (p.chaseT += dt) > P.CLOSE_AFTER[p.type]) p.mode = 'close'; // ¡a por ti!
    this.wander(p, d);
  }
  // patrulla (puntos al azar) y se va si está muy lejos o ya ha huido
  wander(p, d) {
    if ((p.mode === 'flee' && d > P.GONE_FLEE) || (p.mode === 'patrol' && d > P.GONE_PATROL)) p.gone = true;
    if (p.mode === 'patrol' && Math.hypot(p.wp.x - p.x, p.wp.y - p.y) < P.WAYPOINT_REACHED) {
      const a = this.rand() * Math.PI * 2;
      p.wp = { x: p.x + Math.cos(a) * P.WAYPOINT_DIST, y: p.y + Math.sin(a) * P.WAYPOINT_DIST };
    }
  }
  // rumbo y velocidad: hacia el punto de patrulla, hacia ti (y a tu alrededor a tiro de flecha) o lejos
  move(p, dt, d, T, ship) {
    if (p.mode === 'board') return this.stickTo(p, ship);
    const { want, speed } = this.course(p, d, T, ship);
    const turn = P.TURN * dt;
    p.h += MathX.clamp(angDiff(this.clear(p, want), p.h), -turn, turn);
    p.v += (speed - p.v) * Math.min(1, dt / P.ACCEL_TAU);
    const nx = p.x + Math.cos(p.h) * p.v * dt,
      ny = p.y - Math.sin(p.h) * p.v * dt;
    if (!this.land.inside(nx, ny)) [p.x, p.y] = [nx, ny];
    else p.v *= P.LAND_SLOW;
    p.rowT += dt;
  }
  // rumbo y velocidad que quiere según su modo → { want, speed }
  course(p, d, T, ship) {
    const toYou = headingTo(p.x, p.y, ship.x, ship.y);
    if (p.mode === 'close') {
      const near = d < P.BOARD_DIST * P.SIDE_K; // ya encima: se pone a tu costado
      if (near) return { want: toYou + Math.PI / 2, speed: Math.max(ship.v || 0, P.SIDE_SPEED_MIN) };
      return { want: toYou, speed: T.speed * P.CLOSE_SPEED_K }; // directo a ti, más deprisa
    }
    if (p.mode === 'chase') {
      const around = d < P.KEEP * 0.7 ? Math.PI * 0.75 : Math.PI / 2; // a tiro, da vueltas a tu alrededor
      return { want: d > P.KEEP ? toYou : toYou + around, speed: T.speed };
    }
    if (p.mode === 'flee') return { want: toYou + Math.PI, speed: T.speed };
    return { want: headingTo(p.x, p.y, p.wp.x, p.wp.y), speed: P.PATROL_SPEED };
  }
  // el rumbo más parecido a `want` que no lleva a tierra en los próximos AVOID_LOOK u
  clear(p, want) {
    for (const da of P.AVOID_TURNS) {
      const a = want + da,
        x = p.x + Math.cos(a) * P.AVOID_LOOK,
        y = p.y - Math.sin(a) * P.AVOID_LOOK;
      if (!this.land.inside(x, y) && this.land.seaDist(x, y) > P.AVOID_SEA_DIST) return a;
    }
    return want;
  }
  // abordando: pegado a tu costado
  stickTo(p, ship) {
    if (!p.side) p.side = Math.sign(Math.sin(headingTo(ship.x, ship.y, p.x, p.y) - ship.h)) || 1;
    const a = ship.h + (p.side * Math.PI) / 2,
      k = P.STICK_K;
    p.x += (ship.x + Math.cos(a) * P.ALONGSIDE - p.x) * k;
    p.y += (ship.y - Math.sin(a) * P.ALONGSIDE - p.y) * k;
    p.h += angDiff(ship.h, p.h) * k;
    p.v = ship.v || 0;
  }
  // lanzándose a por ti: las hemiolias te embisten con el espolón y, si se quedan pegadas
  // BOARD_HOLD s, te enganchan con garfios
  closeIn(p, dt, d, { ship, state, events }) {
    const ram = P.RAM[p.type],
      facing = Math.abs(angDiff(headingTo(p.x, p.y, ship.x, ship.y), p.h)) < P.RAM_ANGLE;
    if (ram && !p.rammed && d < P.RAM_DIST && facing) {
      p.rammed = true;
      p.ramFx = 1;
      p.v *= P.RAM_SLOW;
      const sunk = state.rammed(ram);
      events.push({ type: 'ram', p, dmg: ram });
      if (sunk) return events.push({ type: 'destroyed', p });
    }
    p.hold = d < P.BOARD_DIST ? p.hold + dt : 0;
    if (p.hold >= P.BOARD_HOLD) {
      p.mode = 'board';
      p.boardT = 0;
      events.push({ type: 'board', p });
    }
  }
  // la lucha en cubierta: BOARD_S s y se decide (state.board)
  boarding(p, dt, { state, events }) {
    if ((p.boardT += dt) < P.BOARD_S) return;
    const r = state.board(p.type, p.crew);
    p.crew = Math.max(0, p.crew - r.theirLoss);
    Object.assign(p, { mode: 'flee', side: 0, robbed: !r.win });
    events.push({ type: 'boarded', p, ...r });
  }
  // enganchados a un pirata: tu barco casi no se mueve (lo usa main.js)
  get grappled() {
    return this.list.some(p => p.mode === 'board');
  }
  // a tiro de flecha, dispara cada RELOAD.pirate segundos (la gran hemiolia, una de cada dos con fuego)
  fireAt(p, dt, d, T, { ship, state, events }) {
    if ((p.reload -= dt) > 0 || d > P.ARROW_RANGE) return;
    p.reload = P.RELOAD.pirate;
    const fire = T.fire && ++p.volleys % 2 === 0;
    const n = this.archers(p);
    if (!n) return;
    this.shots.push({ x0: p.x, y0: p.y, x1: ship.x, y1: ship.y, t: 0, dur: 0.9, fire, n: Math.min(P.VOLLEY_SHOWN, n) });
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
    const { item, d } = MathX.nearest(
      this.list.filter(p => p.mode !== 'sinking'),
      ship.x,
      ship.y,
    );
    return item ? { p: item, d } : null;
  }
  // ¿hay un pirata persiguiéndote? (para enseñar los botones de combate)
  engaged() {
    const fighting = ['chase', 'close', 'board'];
    return this.list.some(p => fighting.includes(p.mode) || (p.mode === 'sinking' && p.sinkT < P.SINK_SHOWN_S));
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
    if (!n) why = { flechas: 'sin flechas', fuego: 'sin flechas de fuego', lanzas: 'sin lanzas' }[kind];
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
    if (p.mode === 'patrol') p.mode = 'chase'; // le has atacado: viene a por ti (si huye tras robarte, sigue huyendo)
    this.shots.push({
      x0: ship.x,
      y0: ship.y,
      x1: p.x,
      y1: p.y,
      t: 0,
      dur: kind === 'lanzas' ? 0.6 : 0.9,
      fire: kind === 'fuego',
      spear: kind === 'lanzas',
      n: Math.min(P.VOLLEY_SHOWN, r.n),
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
