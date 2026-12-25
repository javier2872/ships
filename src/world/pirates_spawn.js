// Dónde y cuándo aparecen los piratas (métodos de Pirates, world/pirates.js, que los añade con
// mixin): los normales (cada SPAWN_EVERY navegando, más a menudo y más fuertes en la zona de un
// rumor cierto), los que sitian una ciudad (state_siege.js), los que van a por la carta del rey
// (state_royal.js) y los de la emboscada al mercante que escoltas (world/escort.js).
// Números en game/balance.js (PIRATES, RUMORS, SIEGE, ESCORT).
import { BALANCE as B } from '../game/balance.js';

const P = B.PIRATES;
const P_ZONE = B.RUMORS; // la zona del rumor de piratas (game/rumors.js)
const S = B.SIEGE; // asedios (game/state_siege.js)
const TYPE_IDS = Object.keys(P.TYPES);
// rumbo de (x0, y0) a (x1, y1) (y crece hacia el sur; también lo usa pirates.js)
export const headingTo = (x0, y0, x1, y1) => Math.atan2(-(y1 - y0), x1 - x0);

export const SpawnMethods = {
  // tipo de pirata según el nivel de tu barco
  pickType(level) {
    const w = P.BY_LEVEL[Math.min(P.BY_LEVEL.length, Math.max(1, level)) - 1];
    let r = this.rand();
    for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0 && w[i] > 0) return TYPE_IDS[i];
    return TYPE_IDS[w.findLastIndex(x => x > 0)];
  },
  // cómo van armados los piratas de un barco nuevo de tipo `type` (al azar, ARMS_BY_TYPE)
  pickArms(type) {
    const w = P.ARMS_BY_TYPE[type],
      ids = Object.keys(P.ARMS);
    let r = this.rand();
    for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return ids[i];
    return ids[w.length - 1];
  },
  // la zona del rumor de piratas (state.pirateZone) si estás dentro, o null
  zoneAt(ship, state) {
    const z = state.pirateZone ? state.pirateZone() : null;
    return z && Math.hypot(ship.x - z.x, ship.y - z.y) < z.r ? z : null;
  },
  // en la zona del rumor: un barco de un nivel más y armados al menos como dice el rumor
  spawnInZone(ship, level, zone) {
    const type = this.pickType(Math.min(P.BY_LEVEL.length, level + 1)),
      ids = Object.keys(P.ARMS),
      arms = ids[Math.max(ids.indexOf(this.pickArms(type)), ids.indexOf(zone.arms))];
    return this.spawn(ship, level, type, arms);
  },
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
  },
  // de vez en cuando aparece uno (más a menudo y más fuertes en la zona de un rumor cierto)
  maybeSpawn(dt, ship, state) {
    const zone = this.zoneAt(ship, state);
    if (this.list.length || (this.next -= dt * (zone ? P_ZONE.SPAWN_K : 1)) > 0) return;
    if (zone) this.spawnInZone(ship, state.shipLevel, zone);
    else this.spawn(ship, state.shipLevel);
    this.next = this.delay();
  },
  // ---------------------------------------------------------------- asedios
  // los barcos que sitian una ciudad (state.siege, state_siege.js): cuando ya han llegado y navegas
  // cerca de ese puerto aparecen frente a él (los que quedan) y dan vueltas; si te alejas se quitan
  // del mar (siguen en el asedio); si el asedio acaba o lo hundes, se retiran
  besiege(ship, state, atSea) {
    const on = this.siegeOn(state);
    this.dropSiege(on);
    const c = on && this.land.ports.find(x => x.id === on.city);
    if (!c) return;
    const d = Math.hypot(ship.x - c.port[0], ship.y - c.port[1]),
      live = this.list.filter(p => p.siege === on.seq && p.mode !== 'sinking');
    if (d > S.DROP_R) {
      for (const p of live) if (p.mode !== 'board') p.gone = true;
    } else if (!live.length && atSea && d < S.VIEW_R) this.spawnSiege(on, c);
  },
  // el asedio de ahora si sus barcos ya han llegado (o null)
  siegeOn(state) {
    const s = state.siege;
    return s && state.t >= s.arrive ? s : null;
  },
  // los que sitiaban una ciudad que ya no está sitiada (o un barco que ya no cuenta) se retiran
  dropSiege(on) {
    for (const p of this.list) {
      if (p.siege === null || p.mode === 'sinking') continue;
      if (on && p.siege === on.seq && on.ships.some(x => x.id === p.siegeShip)) continue;
      p.siege = p.siegeShip = null;
      p.home = null;
      if (p.mode !== 'board') p.mode = 'flee';
    }
  },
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
  },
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
  },
  // el siguiente punto de su vuelta frente al puerto que sitia
  siegeWaypoint(p) {
    const spot = this.seaSpotNear(p.home.x, p.home.y);
    return spot || { x: p.x, y: p.y };
  },

  // ---------------------------------------------------------------- la carta del rey
  // los que van a por la carta del rey que llevas (state_royal.js): salen al zarpar con ella, a
  // HUNT_DIST, y te persiguen aunque pases junto a otros puertos; si ya no llevas la carta, se van.
  // → huntSafe: ¿estás a salvo de ellos? (atracado o junto al puerto de destino)
  hunt(ship, state, atSea, events) {
    const mine = this.letterAboard(state);
    this.dropHunters(mine);
    if (!atSea) this.hunted = null; // al volver a zarpar saldrán otros
    const atDest = mine && this.nearPort(ship, mine.to);
    if (atSea && mine && !atDest && this.hunted !== mine.id && this.spawnHunters(ship, mine)) {
      this.hunted = mine.id;
      events.push({ type: 'hunt', p: this.list[this.list.length - 1] });
    }
    return !atSea || !!atDest;
  },
  // la carta del rey que lleva el barco que manejas, o null
  letterAboard(state) {
    const m = state.letter ? state.letter() : null;
    return m && state.carries(m) && state.have('carta') ? m : null;
  },
  // los que iban a por una carta que ya no llevas se retiran
  dropHunters(mine) {
    for (const p of this.list) {
      if (p.hunter === null || (mine && p.hunter === mine.id) || p.mode === 'sinking') continue;
      p.hunter = null;
      if (p.mode !== 'board') p.mode = 'flee';
    }
  },
  // ¿está el barco junto al puerto de la ciudad cityId?
  nearPort(ship, cityId) {
    const c = this.land.ports.find(x => x.id === cityId);
    return !!c && Math.hypot(ship.x - c.port[0], ship.y - c.port[1]) < P.PORT_SAFE;
  },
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
  },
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
  },
  // si ya no hay mercante (ha llegado, lo han hundido o abordado), los que iban a por él se van
  dropEscort(targets) {
    if (targets.some(t => t.id === 'escort')) return;
    for (const p of this.list) {
      if (!p.escort || p.mode === 'sinking') continue;
      Object.assign(p, { escort: false, preyId: null, mode: 'flee' });
    }
  },
};
