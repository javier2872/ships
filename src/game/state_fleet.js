// Tu flota (métodos de GameState, se añaden en game/state.js): una empresa mercantil con hasta
// SHIP.FLEET_MAX barcos. Cada barco lleva lo suyo (casco, nivel, nombre, carga, marineros, capitán,
// armas, flechas, defensas, viaje con el capitán, dónde está…) en un registro de `fleet`; las
// monedas, los almacenes, los edificios, la influencia y las misiones son de la empresa.
//
// Para no reescribir el resto de la partida, los campos de un barco (SHIP_KEYS) son propiedades de
// GameState que leen y escriben el barco SELECCIONADO (`sel`): state.cargo es la bodega del barco
// que manejas. Para hacer algo con otro barco (sueldos y moral de todos, viajes que acaban, la
// carga de una misión que falla) se usa withShip(i, fn), que lo selecciona un momento.
// Los números, en game/balance.js (SHIP.FLEET_MAX, SHIP.NEW).
import { BALANCE as B } from './balance.js';
import { Crew } from './crew.js';

const S = B.SHIP;

// lo que es de cada barco (y no de la empresa)
export const SHIP_KEYS = [
  'hull', // vida del casco (0-100)
  'shipLevel', // 1-4 (state_ship.js)
  'shipName',
  'defenses', // { escudos, pieles, plomo }
  'fireArrows', // flechas de fuego
  'arrows', // flechas normales
  'burnT', // segundos que le quedan ardiendo
  'burnAge', // segundos que lleva ardiendo
  'waterCool', // segundos para el siguiente cubo de agua
  'waterT', // segundos que los marineros siguen con los cubos
  'wreck', // hundido esperando el rescate { city, fire } o null
  'voyage', // viaje con el capitán o null
  'sailors', // sus marineros
  'captain', // su capitán o null
  'seaS', // segundos seguidos en el mar
  'rowS', // segundos seguidos remando
  'payS', // segundos hasta su próximo día de paga
  'unpaidCount', // pagas seguidas sin cobrar
  'weapons', // { lanzas, arcos, escudos, espadas }
  'cargo', // su bodega
];

// un barco nuevo: atracado en cityId, casco entero, sin armas, flechas ni defensas
export function shipRecord({ id, level = 1, name = '', at = null, pos = null, sailors = [] }) {
  return {
    id,
    at, // ciudad donde está atracado, o null
    pos, // { x, y, h } si está fondeado en el mar, o null
    route: null, // ruta comercial del capitán (state_route.js): { stops, reserve, cap, i, phase, from, start, end, ok, dmg, stopAfter, earned, log }
    follow: false, // navega en tu grupo, siguiendo al barco que manejas (world/convoy.js); hace falta capitán
    hull: B.HULL_MAX,
    shipLevel: level,
    shipName: name,
    defenses: { escudos: false, pieles: false, plomo: false },
    fireArrows: 0,
    arrows: 0,
    burnT: 0,
    burnAge: 0,
    waterCool: 0,
    waterT: 0,
    wreck: null,
    voyage: null,
    sailors,
    captain: null,
    seaS: 0,
    rowS: 0,
    payS: 0,
    unpaidCount: 0,
    weapons: Object.fromEntries(Object.keys(B.WEAPONS).map(w => [w, 0])),
    cargo: {},
  };
}

// propiedades de GameState que leen y escriben el barco seleccionado
export function defineShipKeys(cls) {
  for (const k of SHIP_KEYS)
    Object.defineProperty(cls.prototype, k, {
      get() {
        return this.fleet[this.sel][k];
      },
      set(v) {
        this.fleet[this.sel][k] = v;
      },
      configurable: true,
    });
}

export const FleetMethods = {
  // el barco seleccionado (el que manejas)
  get ship() {
    return this.fleet[this.sel];
  },
  shipIndex(id) {
    return this.fleet.findIndex(r => r.id === id);
  },
  shipById(id) {
    return this.fleet.find(r => r.id === id) || null;
  },
  // hace fn con el barco i seleccionado un momento (y vuelve al que estaba)
  withShip(i, fn) {
    const old = this.sel;
    this.sel = i;
    try {
      return fn(this.fleet[i]);
    } finally {
      this.sel = Math.min(old, this.fleet.length - 1);
    }
  },
  // lo mismo con el id del barco. Sin id (null: datos de antes de la flota) se usa el que manejas;
  // con el id de un barco que ya no está (hundido, perdido en un motín) no se hace nada y devuelve
  // undefined: antes se aplicaba al que manejas (p. ej. la carga especial de un contrabando que
  // fallaba se quitaba de tu barco)
  withShipId(id, fn) {
    if (id === null || id === undefined) return this.withShip(this.sel, fn);
    const i = this.shipIndex(id);
    return i < 0 ? undefined : this.withShip(i, fn);
  },
  // ¿navega? (para la moral): el seleccionado lo dice main.js; los demás, si van de viaje o
  // están fondeados en el mar
  shipAtSea(i) {
    const r = this.fleet[i];
    if (r.route) return r.route.phase === 'sail'; // en ruta: en el mar navegando, en puerto comerciando
    return i === this.sel ? this.atSea : !!(r.voyage || r.pos);
  },
  // sueldos de toda la flota cada WAGE_S (wagePerPeriod es el del barco seleccionado)
  get fleetWagePerPeriod() {
    return this.fleet.reduce((a, r, i) => a + this.withShip(i, () => this.wagePerPeriod), 0);
  },
  get fleetWagePerHour() {
    return Math.round((this.fleetWagePerPeriod * 3600) / B.WAGE_S);
  },
  // todos los nombres de marineros de la flota (para no repetirlos)
  get crewNames() {
    return this.fleet.flatMap(r => r.sailors.map(x => x.name));
  },

  // ---------------------------------------------------------------- cambiar de barco
  // ¿se puede manejar el barco id? → '' o por qué no
  selectBlock(id) {
    const r = this.shipById(id);
    if (!r) return 'ese barco ya no está';
    if (this.wreck) return 'tu barco se está hundiendo';
    if (r.route) return 'está en una ruta comercial: detén la ruta (en Barcos del mapa) para manejarlo';
    return '';
  },
  selectShip(id) {
    if (this.selectBlock(id)) return false;
    this.sel = this.shipIndex(id);
    this.ship.follow = false; // el que manejas va delante: no sigue a nadie
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- comprar barcos
  // precio de un barco nuevo (siempre un gaulo pequeño) → { coins, goods, hire } (hire: sus CREW_MIN marineros)
  newShipPrice() {
    return { coins: S.NEW.coins, goods: S.NEW.goods, hire: B.CREW_MIN * B.HIRE_COST };
  },
  // ¿puedes construir un barco en cityId? → plan de compra con { info, price, cost, ok, why }
  buyShipPlan(cityId) {
    const info = S.LEVELS[0],
      price = this.newShipPrice();
    const p = this.purchasePlanFor(cityId, price.goods, price.coins + price.hire, 1, true);
    let why = p.why;
    if (this.fleet.length >= S.FLEET_MAX) why = `Tu flota ya tiene ${S.FLEET_MAX} barcos.`;
    else if (this.money < 0) why = 'Con deudas no te construyen un barco.';
    else if (!this.portFree(cityId)) why = `No tienes amarre libre en ${this.cityName(cityId)}: amplía el puerto en la pestaña Ciudad.`;
    return { ...p, level: 1, info, price, ok: !why, why };
  },
  // compra el barco: queda atracado en cityId con CREW_MIN marineros nuevos (sin capitán).
  // Devuelve el barco o null
  buyShip(cityId) {
    const p = this.buyShipPlan(cityId);
    if (!p.ok) return null;
    this.payPlan(cityId, p, p.price.coins + p.price.hire);
    const names = this.crewNames,
      sailors = [];
    while (sailors.length < B.CREW_MIN) sailors.push(Crew.sailor(this.sailorSeq++, [...names, ...sailors.map(x => x.name)]));
    const r = shipRecord({ id: this.nextShipId++, level: 1, name: this.freeShipName(), at: cityId, sailors });
    this.fleet.push(r);
    this.note(`Te han construido el «${r.shipName}», un ${p.info.name.toLowerCase()}, en ${this.cityName(cityId)}.`);
    this.changed();
    return r;
  },
  // ---------------------------------------------------------------- navegar en grupo
  // ¿por qué no puede seguirte el barco id? ('' si puede; la distancia la mira world/convoy.js)
  followBlock(id) {
    const r = this.shipById(id);
    if (!r) return 'Ese barco ya no está.';
    if (r === this.ship) return 'Es el barco que manejas.';
    if (!r.captain) return 'Necesita un capitán para seguirte.';
    if (r.voyage) return 'Está de viaje con su capitán.';
    if (r.route) return 'Está en una ruta comercial.';
    if (r.wreck) return 'Se ha hundido.';
    return '';
  },
  setFollow(id, on) {
    const r = this.shipById(id);
    if (!r || (on && this.followBlock(id))) return false;
    r.follow = !!on;
    this.changed();
    return true;
  },
  // los barcos de tu grupo (los que te siguen)
  get followers() {
    return this.fleet.filter((r, i) => i !== this.sel && r.follow && !r.voyage && !r.route && !r.wreck);
  },
  // un nombre de SHIP.NAMES que no tenga otro barco de la flota (si no queda ninguno, con número)
  freeShipName() {
    const used = new Set(this.fleet.map(r => r.shipName));
    const free = S.NAMES.find(n => !used.has(n));
    if (free) return free;
    for (let k = 2; ; k++) {
      const n = `${S.NAMES[k % S.NAMES.length]} ${k}`;
      if (!used.has(n)) return n;
    }
  },
  // quita un barco de la flota (hundido y sin rescate) y selecciona otro
  removeShip(id) {
    const i = this.shipIndex(id);
    if (i < 0 || this.fleet.length < 2) return false;
    this.fleet.splice(i, 1);
    this.sel = Math.min(this.sel > i ? this.sel - 1 : this.sel, this.fleet.length - 1);
    if (this.ship.route) {
      // el que pasas a manejar estaba en ruta: mejor otro libre; si no hay, deja la ruta
      const k = this.fleet.findIndex(r => !r.route && !r.voyage);
      if (k >= 0) this.sel = k;
      else this.endRoute(this.ship, this.ship.route.stops[this.ship.route.i].city, 'Ruta detenida: ahora manejas este barco.');
    }
    return true;
  },
};
