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
const P_ZONE = B.RUMORS; // la zona del rumor de piratas (game/rumors.js)
const S = B.SIEGE; // asedios (game/state_siege.js)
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
    /** @type {string | null} */
    this.order = null; // tu orden en el abordaje en curso ('defend' | 'attack')
    this.cool = { flechas: 0, fuego: 0, lanzas: 0 }; // recarga de tus andanadas (s)
    /** @type {number | null} */
    this.hunted = null; // id de la carta del rey por la que ya han salido perseguidores en esta salida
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
  // cómo van armados los piratas de un barco nuevo de tipo `type` (al azar, ARMS_BY_TYPE)
  pickArms(type) {
    const w = P.ARMS_BY_TYPE[type],
      ids = Object.keys(P.ARMS);
    let r = this.rand();
    for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return ids[i];
    return ids[w.length - 1];
  }
  // la zona del rumor de piratas (state.pirateZone) si estás dentro, o null
  zoneAt(ship, state) {
    const z = state.pirateZone ? state.pirateZone() : null;
    return z && Math.hypot(ship.x - z.x, ship.y - z.y) < z.r ? z : null;
  }
  // en la zona del rumor: un barco de un nivel más y armados al menos como dice el rumor
  spawnInZone(ship, level, zone) {
    const type = this.pickType(Math.min(P.BY_LEVEL.length, level + 1)),
      ids = Object.keys(P.ARMS),
      arms = ids[Math.max(ids.indexOf(this.pickArms(type)), ids.indexOf(zone.arms))];
    return this.spawn(ship, level, type, arms);
  }
  // un pirata nuevo a SPAWN_DIST de ti, en mar abierto y lejos de los puertos (null si no hay sitio)
  spawn(ship, level, type = this.pickType(level), arms = null) {
    for (let k = 0; k < 16; k++) {
      const a = this.rand() * Math.PI * 2,
        x = ship.x + Math.cos(a) * P.SPAWN_DIST,
        y = ship.y + Math.sin(a) * P.SPAWN_DIST;
      if (this.land.inside(x, y) || this.land.seaDist(x, y) < P.SPAWN_SEA_DIST || this.portDist(x, y) < P.PORT_SAFE) continue;
      return this.add(type, x, y, headingTo(x, y, ship.x, ship.y), arms || this.pickArms(type));
    }
    return null;
  }
  add(type, x, y, h = 0, arms = 'armados') {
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
      arrows: T.arrows, // flechas que le quedan (una por arquero y andanada)
      arms, // cómo van armados (PIRATES.ARMS: mal, armados, dientes)
      burnT: 0, // segundos que le quedan ardiendo
      sinkT: 0, // segundos hundiéndose
      chaseT: 0, // segundos persiguiéndote (al rato se lanzan a por ti)
      hold: 0, // segundos pegado a ti (para engancharte)
      boardT: 0, // segundos de lucha en cubierta
      side: 0, // abordando: a qué costado tuyo (1 o −1; 0 = sin elegir)
      rammed: false, // ya te ha embestido en esta carga
      charging: false, // cargando contra ti con el espolón (aviso «¡Van a embestir!»)
      warned: false, // ya te ha avisado de que va a embestir (el aviso sale una vez)
      oarsT: 0, // segundos que le quedan sin remos (se los has partido)
      cutCool: 0, // segundos hasta que vuelve a intentar engancharte (le cortaste los cabos)
      robbed: false, // huye tras robarte
      ramFx: 0, // salpicadura de la embestida (dibujo)
      rowT: 0, // reloj de los remos (dibujo)
      gone: false, // ya no está (se quita de la lista)
      preyId: /** @type {number | string | null} */ (null), // a quién va: null = tu barco; el id de un barco que te sigue; 'escort' = el mercante
      hunter: /** @type {number | null} */ (null), // va a por la carta del rey (id de la misión): no se retira hasta su destino
      siege: /** @type {number | null} */ (null), // sitia una ciudad (seq del asedio, state_siege.js): no se retira junto a ese puerto
      siegeShip: /** @type {number | null} */ (null), // cuál de los barcos del asedio es (state.siege.ships[].id)
      home: /** @type {{ x: number, y: number } | null} */ (null), // el puerto que sitia: patrulla a su alrededor
      escort: false, // va a por el mercante que escoltas (world/escort.js): no lo deja hasta hundirlo o abordarlo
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
  // killed), 'ramWarn' (carga contra ti con el espolón), 'ram' (embestida: dmg, glance), 'oars' (le
  // has partido los remos), 'board' (te enganchan), 'cut' (has cortado los cabos), 'boarded'
  // (resultado del abordaje: lo de state.board), 'surrendered' (te has rendido: given), 'sunk' (lo
  // has hundido: city) o 'destroyed' (tu barco hundido, sin p si fue el fuego)
  // targets: los barcos que te siguen y navegan (world/convoy.js), [{ id, ship }]: los piratas
  // también pueden ir a por ellos (p.preyId; null = tu barco)
  update(dt, ship, state, targets = []) {
    const events = [];
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    this.shots = this.shots.filter(s => (s.t += dt) < s.dur);
    const atSea = ship.mode === 'sail' && !state.voyage,
      safe = !atSea || this.portDist(ship.x, ship.y) < P.PORT_SAFE,
      huntSafe = this.hunt(ship, state, atSea, events);
    this.besiege(ship, state, atSea);
    if (atSea && !safe) this.maybeSpawn(dt, ship, state);
    const ctx = { ship, state, safe, huntSafe, seaSafe: !atSea, events, dt };
    this.dropEscort(targets);
    for (const p of this.list) this.step(p, dt, this.preyCtx(p, ctx, targets));
    this.defend(dt, targets, state); // los que te siguen disparan a los piratas que tienen cerca
    this.list = this.list.filter(p => !p.gone);
    if (state.burnStep(dt)) events.push({ type: 'destroyed' });
    return events;
  }
  // de vez en cuando aparece uno (más a menudo y más fuertes en la zona de un rumor cierto)
  maybeSpawn(dt, ship, state) {
    const zone = this.zoneAt(ship, state);
    if (this.list.length || (this.next -= dt * (zone ? P_ZONE.SPAWN_K : 1)) > 0) return;
    if (zone) this.spawnInZone(ship, state.shipLevel, zone);
    else this.spawn(ship, state.shipLevel);
    this.next = this.delay();
  }
  // ---------------------------------------------------------------- asedios
  // los barcos que sitian una ciudad (state.siege, state_siege.js): cuando ya han llegado y navegas
  // cerca de ese puerto aparecen frente a él (los que quedan) y dan vueltas; si te alejas se quitan
  // del mar (siguen en el asedio); si el asedio acaba o lo hundes, se retiran
  besiege(ship, state, atSea) {
    const on = Pirates.siegeOn(state);
    this.dropSiege(on);
    const c = on && this.land.ports.find(x => x.id === on.city);
    if (!c) return;
    const d = Math.hypot(ship.x - c.port[0], ship.y - c.port[1]),
      live = this.list.filter(p => p.siege === on.seq && p.mode !== 'sinking');
    if (d > S.DROP_R) {
      for (const p of live) if (p.mode !== 'board') p.gone = true;
    } else if (!live.length && atSea && d < S.VIEW_R) this.spawnSiege(on, c);
  }
  // el asedio de ahora si sus barcos ya han llegado (o null)
  static siegeOn(state) {
    const s = state.siege;
    return s && state.t >= s.arrive ? s : null;
  }
  // los que sitiaban una ciudad que ya no está sitiada (o un barco que ya no cuenta) se retiran
  dropSiege(on) {
    for (const p of this.list) {
      if (p.siege === null || p.mode === 'sinking') continue;
      if (on && p.siege === on.seq && on.ships.some(x => x.id === p.siegeShip)) continue;
      p.siege = p.siegeShip = null;
      p.home = null;
      if (p.mode !== 'board') p.mode = 'flee';
    }
  }
  // pone frente al puerto c los barcos que quedan del asedio s
  spawnSiege(s, c) {
    const [px, py] = c.port;
    for (const x of s.ships) {
      const spot = this.seaSpotNear(px, py);
      if (!spot) continue;
      const p = this.add(x.type, spot.x, spot.y, this.rand() * Math.PI * 2, x.arms);
      Object.assign(p, { siege: s.seq, siegeShip: x.id, home: { x: px, y: py } });
      p.wp = this.siegeWaypoint(p);
    }
  }
  // un sitio en el mar frente al puerto (px, py), a la distancia de SIEGE.RING, o null
  seaSpotNear(px, py) {
    for (let k = 0; k < 30; k++) {
      const a = this.rand() * Math.PI * 2,
        r = S.RING[0] + this.rand() * (S.RING[1] - S.RING[0]);
      const x = px + Math.cos(a) * r,
        y = py + Math.sin(a) * r;
      if (!this.land.inside(x, y) && this.land.seaDist(x, y) >= P.SPAWN_SEA_DIST) return { x, y };
    }
    return null;
  }
  // el siguiente punto de su vuelta frente al puerto que sitia
  siegeWaypoint(p) {
    const spot = this.seaSpotNear(p.home.x, p.home.y);
    return spot || { x: p.x, y: p.y };
  }

  // ---------------------------------------------------------------- la carta del rey
  // los que van a por la carta del rey que llevas (state_royal.js): salen al zarpar con ella, a
  // HUNT_DIST, y te persiguen aunque pases junto a otros puertos; si ya no llevas la carta, se van.
  // → huntSafe: ¿estás a salvo de ellos? (atracado o junto al puerto de destino)
  hunt(ship, state, atSea, events) {
    const mine = Pirates.letterAboard(state);
    this.dropHunters(mine);
    if (!atSea) this.hunted = null; // al volver a zarpar saldrán otros
    const atDest = mine && this.nearPort(ship, mine.to);
    if (atSea && mine && !atDest && this.hunted !== mine.id && this.spawnHunters(ship, mine)) {
      this.hunted = mine.id;
      events.push({ type: 'hunt', p: this.list[this.list.length - 1] });
    }
    return !atSea || !!atDest;
  }
  // la carta del rey que lleva el barco que manejas, o null
  static letterAboard(state) {
    const m = state.letter ? state.letter() : null;
    return m && state.carries(m) && state.have('carta') ? m : null;
  }
  // los que iban a por una carta que ya no llevas se retiran
  dropHunters(mine) {
    for (const p of this.list) {
      if (p.hunter === null || (mine && p.hunter === mine.id) || p.mode === 'sinking') continue;
      p.hunter = null;
      if (p.mode !== 'board') p.mode = 'flee';
    }
  }
  // ¿está el barco junto al puerto de la ciudad cityId?
  nearPort(ship, cityId) {
    const c = this.land.ports.find(x => x.id === cityId);
    return !!c && Math.hypot(ship.x - c.port[0], ship.y - c.port[1]) < P.PORT_SAFE;
  }
  // los perseguidores de la carta m (ROYAL.LETTERS[m.level].hunters), todos a la vez o ninguno
  spawnHunters(ship, m) {
    const specs = B.ROYAL.LETTERS[m.level].hunters,
      spots = [];
    for (let k = 0; k < 24 && spots.length < specs.length; k++) {
      const a = this.rand() * Math.PI * 2,
        x = ship.x + Math.cos(a) * B.ROYAL.HUNT_DIST,
        y = ship.y + Math.sin(a) * B.ROYAL.HUNT_DIST;
      if (!this.land.inside(x, y) && this.land.seaDist(x, y) >= P.SPAWN_SEA_DIST) spots.push({ x, y });
    }
    if (spots.length < specs.length) return false;
    specs.forEach(([type, arms], i) => {
      const p = this.add(type, spots[i].x, spots[i].y, headingTo(spots[i].x, spots[i].y, ship.x, ship.y), arms);
      p.hunter = m.id;
      p.mode = 'chase';
    });
    return true;
  }
  // ---------------------------------------------------------------- escoltas
  // le salen al paso al mercante que escoltas (world/escort.js), a ESCORT.AMBUSH_DIST de él
  spawnEscort(sh, specs) {
    specs.forEach(([type, arms], i) => {
      const a = this.rand() * Math.PI * 2 + i;
      let x = sh.x + Math.cos(a) * B.ESCORT.AMBUSH_DIST,
        y = sh.y + Math.sin(a) * B.ESCORT.AMBUSH_DIST;
      if (this.land.inside(x, y)) [x, y] = [sh.x - Math.cos(a) * B.ESCORT.AMBUSH_DIST, sh.y - Math.sin(a) * B.ESCORT.AMBUSH_DIST];
      const p = this.add(type, x, y, headingTo(x, y, sh.x, sh.y), arms);
      Object.assign(p, { escort: true, preyId: 'escort', mode: 'chase' });
    });
  }
  // si ya no hay mercante (ha llegado, lo han hundido o abordado), los que iban a por él se van
  dropEscort(targets) {
    if (targets.some(t => t.id === 'escort')) return;
    for (const p of this.list) {
      if (!p.escort || p.mode === 'sinking') continue;
      Object.assign(p, { escort: false, preyId: null, mode: 'flee' });
    }
  }
  // a quién va el pirata p: al que ya perseguía (si sigue navegando) o, patrullando, al más
  // cercano de tu grupo → el contexto con ese barco (y la partida de ese barco)
  preyCtx(p, ctx, targets) {
    if (p.hunter !== null) p.preyId = null; // los de la carta van a por tu barco
    if (p.escort) p.preyId = 'escort'; // y los de la escolta, a por el mercante
    const all = [{ id: null, ship: ctx.ship }, ...targets];
    let t = all.find(a => a.id === p.preyId);
    if (!t && p.mode === 'board') {
      this.endBoarding(p, false); // el barco que abordaba ya no navega (atracado, hundido…): se va
      t = all[0];
    } else if (!t || p.mode === 'patrol') t = MathX.nearest(all, p.x, p.y, a => [a.ship.x, a.ship.y]).item || all[0];
    p.preyId = t.id;
    return t.id === null ? ctx : { ...ctx, ship: t.ship, state: this.stateFor(ctx.state, t.id) };
  }
  // la partida vista desde el barco id de tu flota: lo que le pasa (flechas, espolón, abordaje) le
  // pasa a ese barco (state.withShipId)
  stateFor(state, id) {
    if (id === 'escort') return state.escortTarget; // el mercante (game/state_escort.js)
    const cache = this._states || (this._states = new Map());
    if (!cache.has(id))
      cache.set(
        id,
        new Proxy(state, {
          get(s, k) {
            const v = s[k];
            if (typeof v === 'function') return (...a) => s.withShipId(id, () => v.apply(s, a));
            return s.withShipId(id, () => s[k]);
          },
        }),
      );
    return cache.get(id);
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
    if (p.hull <= 0) {
      this.sink(p, ctx.events);
      return;
    }
    const d = Math.hypot(ctx.ship.x - p.x, ctx.ship.y - p.y),
      T = P.TYPES[p.type];
    p.ramFx = Math.max(0, p.ramFx - dt);
    p.oarsT = Math.max(0, p.oarsT - dt);
    p.cutCool = Math.max(0, p.cutCool - dt);
    this.breakOars(p, d, ctx);
    this.think(p, d, T, this.safeFor(p, ctx)); // los de la carta solo paran en su destino; los del asedio no se van del puerto
    if (p.mode === 'close') this.closeIn(p, dt, d, ctx);
    if (p.mode === 'board') this.boarding(p, dt, ctx);
    this.move(p, dt, d, T, ctx.ship);
    if (p.mode === 'chase' || p.mode === 'close') this.fireAt(p, dt, d, T, ctx);
  }
  // cuándo te deja en paz: los de la carta, en su destino; los del asedio, solo si atracas
  safeFor(p, ctx) {
    if (p.hunter !== null) return { ...ctx, safe: ctx.huntSafe };
    if (p.siege !== null) return { ...ctx, safe: ctx.seaSafe };
    if (p.escort) return { ...ctx, safe: false }; // el mercante no se esconde en ningún puerto
    return ctx;
  }
  // qué hace: patrullar, perseguirte, lanzarse a por ti o retirarse
  think(p, d, T, { safe, events, dt }) {
    const mode = this.nextMode(p, d, T, { safe, dt });
    if (mode !== p.mode && (mode === 'flee' || mode === 'chase')) events.push({ type: mode === 'flee' ? 'flee' : 'seen', p });
    p.mode = mode;
    this.wander(p, d);
  }
  // el modo siguiente: se retira junto a un puerto, te ve, te pierde o se lanza a por ti
  nextMode(p, d, T, { safe, dt }) {
    if (p.mode === 'patrol') return !safe && d < T.sight ? 'chase' : 'patrol';
    if (p.mode !== 'chase' && p.mode !== 'close') return p.mode;
    if (safe) return 'flee';
    if (this.lostYou(p, d, T)) return 'patrol';
    if (p.mode === 'chase' && (p.chaseT += dt) > P.CLOSE_AFTER[p.type]) return 'close'; // ¡a por ti!
    return p.mode;
  }
  // te pierden de vista lejos (los de la carta del rey, nunca)
  lostYou(p, d, T) {
    return p.hunter === null && !p.escort && d > T.sight * P.LOSE_K;
  }
  // patrulla (puntos al azar) y se va si está muy lejos o ya ha huido
  wander(p, d) {
    if ((p.mode === 'flee' && d > P.GONE_FLEE) || (p.mode === 'patrol' && d > P.GONE_PATROL && p.siege === null)) p.gone = true;
    if (p.mode !== 'patrol' || Math.hypot(p.wp.x - p.x, p.wp.y - p.y) >= P.WAYPOINT_REACHED) return;
    if (p.home)
      p.wp = this.siegeWaypoint(p); // los del asedio, frente al puerto
    else {
      const a = this.rand() * Math.PI * 2;
      p.wp = { x: p.x + Math.cos(a) * P.WAYPOINT_DIST, y: p.y + Math.sin(a) * P.WAYPOINT_DIST };
    }
  }
  // rumbo y velocidad: hacia el punto de patrulla, hacia ti (y a tu alrededor a tiro de flecha) o lejos
  move(p, dt, d, T, ship) {
    if (p.mode === 'board') {
      this.stickTo(p, ship);
      return;
    }
    const { want, speed } = this.course(p, d, T, ship),
      oars = p.oarsT > 0 ? P.OAR_BREAK.SLOW : 1; // sin remos van mucho más despacio
    const turn = P.TURN * dt;
    p.h += MathX.clamp(angDiff(this.clear(p, want), p.h), -turn, turn);
    p.v += (speed * oars - p.v) * Math.min(1, dt / P.ACCEL_TAU);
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
  closeIn(p, dt, d, ctx) {
    if (this.charge(p, d, ctx)) return; // te ha hundido con el espolón
    this.grapple(p, dt, d, ctx.events);
  }
  // las hemiolias cargan con el espolón: aviso «¡Van a embestir!» (una vez) y, a RAM_DIST, la
  // embestida (de costado entera, de proa o popa un roce) → true si te hunde
  charge(p, d, { ship, state, events }) {
    const ram = P.RAM[p.type],
      facing = Math.abs(angDiff(headingTo(p.x, p.y, ship.x, ship.y), p.h)) < P.RAM_ANGLE;
    p.charging = !!ram && !p.rammed && p.oarsT <= 0 && facing && d < P.RAM_WARN;
    if (!p.charging) return false;
    if (!p.warned) events.push({ type: 'ramWarn', p }); // el aviso, una vez por pirata
    p.warned = true;
    if (d >= P.RAM_DIST) return false;
    Object.assign(p, { rammed: true, charging: false, ramFx: 1, v: p.v * P.RAM_SLOW });
    const dmg = Math.round(ram * Pirates.ramFactor(ship.h || 0, p.h)),
      sunk = state.rammed(dmg);
    events.push({ type: 'ram', p, dmg, glance: dmg < ram });
    if (sunk) events.push({ type: 'destroyed', p });
    return sunk;
  }
  // pegado a ti BOARD_HOLD s (y sin haberle cortado los cabos hace poco), te engancha; solo uno te
  // aborda a la vez: los demás esperan a tu alrededor
  grapple(p, dt, d, events) {
    p.hold = d < P.BOARD_DIST && p.cutCool <= 0 ? p.hold + dt : 0;
    if (p.hold < P.BOARD_HOLD || this.grappled) return;
    Object.assign(p, { mode: 'board', boardT: 0, charging: false });
    events.push({ type: 'board', p });
  }
  // parte del golpe del espolón según cómo te pille: de costado (rumbos perpendiculares) el golpe
  // entero; de proa o de popa (rumbos paralelos), solo un roce (RAM_GLANCE)
  static ramFactor(shipH, pirateH) {
    return P.RAM_GLANCE + (1 - P.RAM_GLANCE) * Math.abs(Math.sin(shipH - pirateH));
  }
  // pasas pegado a su costado, en paralelo y deprisa: le partes los remos
  breakOars(p, d, { ship, events }) {
    const O = P.OAR_BREAK;
    if (p.oarsT > 0 || p.mode === 'board' || d > O.DIST || Math.abs(ship.v || 0) < O.SPEED) return;
    if (Math.abs(Math.sin((ship.h || 0) - p.h)) > Math.sin(O.ANGLE)) return; // no vais en paralelo
    p.oarsT = O.S;
    p.charging = false;
    events.push({ type: 'oars', p });
  }
  // el abordaje: CUT_S s para cortar los cabos (cutLines) y después BOARD_S s de lucha, que se
  // decide con tu orden (state.board) o rindiéndote (order('surrender'))
  boarding(p, dt, { state, events }) {
    if ((p.boardT += dt) < P.CUT_S + P.BOARD_S) return;
    const mine = p.preyId == null,
      r = state.board(p.type, p.crew, mine ? this.order : 'defend', p.arms); // los que te siguen: su capitán defiende la carga
    p.crew = Math.max(0, p.crew - r.theirLoss);
    this.endBoarding(p, !r.win);
    events.push({ type: 'boarded', p, ...r });
  }
  endBoarding(p, robbed) {
    Object.assign(p, { mode: 'flee', side: 0, robbed });
    if (p.preyId == null) this.order = null;
  }
  // el abordaje en curso (para los botones) → { p, phase: 'cut' | 'fight', left (s), order } o null
  get boardState() {
    const p = this.list.find(q => q.mode === 'board' && q.preyId == null);
    if (!p) return null;
    const cut = p.boardT < P.CUT_S;
    return { p, phase: cut ? 'cut' : 'fight', left: cut ? P.CUT_S - p.boardT : P.CUT_S + P.BOARD_S - p.boardT, order: this.order };
  }
  // «¡Cortad los cabos!»: a tiempo, te sueltas y tardan CUT_COOLDOWN s en volver a intentarlo → evento o null
  cutLines() {
    const b = this.boardState;
    if (!b || b.phase !== 'cut') return null;
    Object.assign(b.p, { mode: 'close', hold: 0, side: 0, cutCool: P.CUT_COOLDOWN, charging: false });
    return { type: 'cut', p: b.p };
  }
  // tu orden en la lucha: 'defend' o 'attack' (se aplica al decidirse) o 'surrender' (ya) → evento o null
  giveOrder(kind, state) {
    const b = this.boardState;
    if (!b || b.phase !== 'fight' || !Object.hasOwn(P.ORDERS, kind)) return null;
    if (kind !== 'surrender') {
      this.order = kind;
      return null;
    }
    const given = state.surrender();
    this.endBoarding(b.p, true);
    return { type: 'surrendered', p: b.p, given };
  }
  // enganchados a un pirata: tu barco casi no se mueve (lo usa main.js)
  get grappled() {
    return this.list.some(p => p.mode === 'board' && p.preyId == null);
  }
  // ids de los barcos que te siguen enganchados por los piratas (world/convoy.js los frena)
  get grappledIds() {
    return new Set(this.list.filter(p => p.mode === 'board' && p.preyId != null).map(p => p.preyId));
  }
  // a tiro de flecha, dispara cada RELOAD.pirate segundos (la gran hemiolia, una de cada dos con fuego)
  fireAt(p, dt, d, T, { ship, state, events }) {
    if ((p.reload -= dt) > 0 || d > P.ARROW_RANGE) return;
    p.reload = P.RELOAD.pirate;
    const fire = T.fire && ++p.volleys % 2 === 0;
    const n = Math.min(this.archers(p), p.arrows);
    if (!n) {
      this.outOfArrows(p, events);
      return;
    }
    p.arrows -= n;
    this.shots.push({ x0: p.x, y0: p.y, x1: ship.x, y1: ship.y, t: 0, dur: 0.9, fire, n: Math.min(P.VOLLEY_SHOWN, n) });
    const r = state.takeVolley(n, fire);
    events.push({ type: 'hit', p, fire, killed: r.killed });
    if (r.destroyed) events.push({ type: 'destroyed', p });
  }
  // sin flechas: deja de disparar y se lanza al abordaje (una vez)
  outOfArrows(p, events) {
    if (p.mode !== 'chase') return;
    p.mode = 'close';
    events.push({ type: 'noArrows', p });
  }
  sink(p, events) {
    if (p.mode === 'board' && p.preyId == null) this.order = null; // hundido en pleno abordaje: tu orden ya no vale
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
    const noBows = kind !== 'lanzas' && !state.weapons.arcos; // sin arcos no se dispara ninguna flecha
    if (!n) why = noBows ? 'sin arcos' : { flechas: 'sin flechas', fuego: 'sin flechas de fuego', lanzas: 'sin lanzas' }[kind];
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
  // los barcos que te siguen disparan solos (su capitán): al pirata más cercano que va a por
  // alguien de tu grupo, cada RELOAD[kind] s, con lanzas si está muy cerca y si no con flechas
  defend(dt, targets, state) {
    const cool = this._defCool || (this._defCool = new Map());
    for (const { id, ship } of targets) {
      const left = Math.max(0, (cool.get(id) || 0) - dt);
      cool.set(id, left);
      if (left > 0) continue;
      const tg = this.target(ship);
      if (!tg || !['chase', 'close', 'board'].includes(tg.p.mode) || tg.d > P.ARROW_RANGE) continue;
      const kind = this.defendVolley(this.stateFor(state, id), ship, tg);
      if (kind) cool.set(id, P.RELOAD[kind]);
    }
  }
  // la andanada de un barco que te sigue al pirata tg: lanzas si está cerca, si no flechas de fuego
  // o flechas → el arma usada (o undefined si no tenía con qué)
  defendVolley(st, ship, tg) {
    const kind = ['lanzas', 'fuego', 'flechas'].find(k => st.volleySize(k) && tg.d <= this.range(k));
    const r = kind && st.shoot(kind);
    if (!r) return undefined;
    const p = tg.p;
    p.hull -= r.damage;
    p.crew = Math.max(0, p.crew - r.kills);
    if (r.ignite) p.burnT = P.BURN_S;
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
    return kind;
  }
  // tu barco destruido o atracado en otro sitio: el mar se despeja
  reset() {
    this.list = [];
    this.order = null;
    this.shots = [];
    this.next = this.delay();
  }
}
