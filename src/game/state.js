// La partida: tus monedas, tu flota (cada barco con su bodega, marineros y armamento), los mercados
// de las ciudades, tus almacenes y edificios, tu influencia y tus misiones. Se guarda en el móvil en
// cada cambio. Los campos de un barco (cargo, hull, sailors…) son los del barco que manejas: ver
// state_fleet.js.
// El tiempo es REAL y la partida no tiene principio ni fin.
//
// GameState está repartida por temas (los métodos se añaden a la clase al final):
//   state_time.js       paso del tiempo real mientras se juega; pausa con el juego cerrado o en segundo plano
//   state_trade.js      bodega, comprar y vender
//   state_production.js almacenes, edificios y producción
//   state_crew.js       marineros (moral), capitán, paga y armas
//   state_missions.js   influencia, aceptar / entregar / vencer misiones, registro
//   state_hull.js       casco: daños, naufragio y reparación
//   state_combat.js     combate con piratas: tus andanadas, sus flechas, incendio, botín y barco destruido
//   state_news.js       noticias que mueven los precios (qué noticia sale: news.js)
//   state_ship.js       el barco: nivel (marineros, bodega, largo), nombre, defensas y flechas de fuego
//   state_fleet.js      la flota: varios barcos, cuál manejas, comprar barcos
//   state_royal.js      cartas del rey y prisión (pestaña Palacio)
//   state_siege.js      asedios de piratas y griegos a las ciudades
//   state_escort.js     escoltar a un mercante de una ciudad a otra
//   state_defense.js    defensa de las ciudades: armero, granero, murallas (pestaña Defensa)
//   state_merchant.js   el mercader: tu nombre y tu facción
//   state_city.js       las ciudades crecen: pueblo, villa, ciudad, metrópolis (city_level.js)
//   save.js             leer, comprobar y escribir la partida guardada
//   balance.js          todos los números del juego
// La usan main.js (la crea y llama a update() cada fotograma) y la interfaz (ui/).
import { mixin } from '../core/mixin.js';
import { BALANCE as B } from './balance.js';
import { Market } from './market.js';
import { Missions } from './missions.js';
import { SAVE_KEY, readSave, sanitize, serialize, writeSave } from './save.js';
import { TimeMethods } from './state_time.js';
import { TradeMethods } from './state_trade.js';
import { ProductionMethods } from './state_production.js';
import { CrewMethods } from './state_crew.js';
import { MissionMethods } from './state_missions.js';
import { HullMethods } from './state_hull.js';
import { VoyageMethods } from './state_voyage.js';
import { UnderworldMethods } from './state_underworld.js';
import { ShipMethods } from './state_ship.js';
import { CombatMethods } from './state_combat.js';
import { MerchantMethods } from './state_merchant.js';
import { NewsMethods } from './state_news.js';
import { FleetMethods, defineShipKeys } from './state_fleet.js';
import { traceMethods, brief } from '../core/trace.js';
import { PortMethods } from './state_port.js';
import { RouteMethods } from './state_route.js';
import { GrowthMethods } from './state_city.js';
import { DefenseMethods } from './state_defense.js';
import { RoyalMethods } from './state_royal.js';
import { SiegeMethods } from './state_siege.js';
import { EscortMethods } from './state_escort.js';
import { bindCities } from './city_level.js';

export const WEAPONS = B.WEAPONS;

export class GameState {
  // alias de balance.js que usa la interfaz
  static SAVE_KEY = SAVE_KEY;
  static CREW_MIN = B.CREW_MIN;
  static CREW_MAX = B.CREW_MAX;
  static HIRE_COST = B.HIRE_COST;
  static WAGE = B.WAGE;
  static WAGE_S = B.WAGE_S;
  static now = () => Date.now(); // reloj (las pruebas pueden cambiarlo)
  static rand = () => Math.random(); // azar de las deserciones (las pruebas pueden cambiarlo)
  // cómo empiezan las ciudades en una partida nueva: cada una con su tamaño de B.CITY_START
  // (las pruebas pueden empezar con todas metrópolis o todas pueblos)
  static startGrowth = (cities = []) =>
    Object.fromEntries(cities.filter(c => B.CITY_START[c.id]).map(c => [c.id, B.CITY_LEVELS[B.CITY_START[c.id] - 1].at]));
  // ¿hay asedios? (las pruebas unitarias los apagan salvo las suyas)
  static siegesOn = true;

  constructor(cities, storage = GameState.storage()) {
    // los métodos de los mixins (state_time.js…) se añaden a la clase al final de este fichero:
    // el comprobador de tipos no los ve, por eso se llaman a través de «self»
    const self = /** @type {any} */ (this);
    this.storage = storage;
    this.cities = cities;
    this.listeners = [];
    this.skew = 0;
    this.saveT = 0;
    this.t = self.now(); // hora de la partida (ms)
    const s = sanitize(readSave(storage), cities, this.t);
    // la flota: cada barco con su casco, nivel, nombre, defensas, flechas, viaje, hundimiento,
    // marineros, capitán, armas y bodega (state_fleet.js SHIP_KEYS); sel = el que manejas
    this.fleet = s.fleet;
    this.sel = s.sel;
    this.nextShipId = s.nextShipId;
    Object.assign(this, {
      money: s.money,
      voyageResult: null, // cómo acabó el último viaje { ship, to, ok, text, seq } (lo lee main.js)
      sailorSeq: s.sailorSeq, // semilla del próximo marinero (de toda la flota)
      payLevel: s.payLevel, // 'baja' | 'normal' | 'generosa' (para toda la flota)
      atSea: false, // el barco que manejas: lo pone main.js cada fotograma; la partida empieza atracada
      rowing: false, // remando ahora (main.js) y a qué ritmo
      rowPace: 1,
      crewGone: null, // los últimos que se han ido { names, seq } (aviso en main.js)
      loan: s.loan, // préstamo { kind, city, owe, due, late } o null (state_underworld.js)
      smuggleTaken: s.smuggleTaken, // ciudad -> turno en que aceptaste su contrabando
      roundT: s.roundT, // última ronda de vino y última partida de dados (ms)
      diceT: s.diceT,
      winT: s.winT, // última victoria contra los piratas (ms; moral por encima de 100)
      mutinyResult: null, // el último motín { lost, text, seq } (aviso en main.js)
      wageAcc: s.wageAcc,
      upkeepAcc: s.upkeepAcc,
      warehouses: s.warehouses, // ciudad -> { mercancía: unidades } (solo si tienes almacén)
      buildings: s.buildings, // ciudad -> { mercancía: nº de edificios }
      ports: s.ports, // ciudad -> nivel del puerto (0 muelle, 1 alargado, 2 dársena; state_port.js)
      cityDefense: s.cityDefense, // ciudad -> armero, granero y murallas (state_defense.js)
      royal: s.royal, // ciudad -> tu favor con su rey (state_royal.js)
      prison: s.prison, // { city, until } mientras estás en prisión
      bribeT: s.bribeT, // hora del último soborno al carcelero
      prog: s.prog, // ciudad -> { mercancía: unidades a medio producir }
      lastReport: {}, // ciudad -> { mercancía: por qué está parado } (se recalcula)
      influence: s.influence, // ciudad -> 0..100
      offers: s.offers, // ciudad -> encargos disponibles
      active: s.active, // misiones aceptadas
      nextMissionId: s.nextMissionId,
      offerSlot: s.offerSlot,
      log: s.log,
      news: s.news, // noticias que mueven los precios [{ kind, city, good, k, v, start, end, seq }] (state_news.js)
      newsNext: s.newsNext ?? this.t + B.NEWS.FIRST_MIN * 60000, // hora de la próxima noticia (ms)
      newsSeq: s.newsSeq,
      rumorHeard: s.rumorHeard, // turno del último rumor de piratas que oíste en la taberna (state_news.js)
    });
    this.merchant = s.merchant; // { name, faction } | null (partida nueva sin elegir: ui/intro.js)
    this.isNew = s.isNew; // no había partida guardada: la primera vez que se juega (tutorial)
    this.setupCities(s, cities);
    // con el juego cerrado la partida estuvo en pausa: sigue a la hora en que se guardó
    if (s.last !== null && s.last !== undefined) {
      this.t = s.last;
      self.pause();
    }
    self.housekeeping();
    if (Missions.slot(this.t) !== self.offerSlot) Missions.refresh(this, cities, this.t);
  }

  // tamaño de cada ciudad (state_city.js: c.produce y c.needs pasan a ser los de su tamaño), su
  // mercado y los asedios (state_siege.js)
  setupCities(s, cities) {
    const self = /** @type {any} */ (this);
    this.siege = s.siege; // el asedio de ahora o null
    this.siegeNext = s.siegeNext ?? this.t + B.SIEGE.FIRST_MIN * 60000; // hora del próximo asedio (ms)
    this.siegeSeq = s.siegeSeq;
    this.siegeResult = null; // cómo acabó el último asedio (aviso en app/notices.js)
    this.escort = s.escort; // el mercante que escoltas o null (state_escort.js)
    this.escortSeq = s.escortSeq;
    this.escortTaken = s.escortTaken; // ciudad -> turno de la última escolta aceptada allí
    this.escortNear = false; // ¿estás cerca del mercante? (lo pone world/escort.js cada fotograma)
    this.escortResult = null; // cómo acabó la última escolta (aviso en app/notices.js)
    this.growth = s.growth || (s.isNew ? GameState.startGrowth(cities) : {}); // ciudad -> puntos de crecimiento (las partidas de antes, sin ellos: pueblos)
    this.cityGrew = null; // la última ciudad que ha crecido { city, level, seq } (aviso en app/notices.js)
    bindCities(cities, id => self.cityLevel(id));
    this.markets = {};
    for (const c of cities) this.markets[c.id] = new Market(c, s.markets[c.id]);
    self.applyNews();
  }

  // azar (deserciones, viajes del capitán): GameState.rand, que las pruebas pueden fijar
  rand() {
    return GameState.rand();
  }

  static storage() {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------- avisos y guardado
  onChange(fn) {
    this.listeners.push(fn);
  }
  changed() {
    this.save();
    for (const fn of this.listeners) fn();
  }
  // si no se puede guardar, saveError cuenta los fallos (la interfaz avisa una vez)
  save() {
    if (!writeSave(this.storage, serialize(this))) this.saveError = (this.saveError || 0) + 1;
  }
  // pone otra partida (importada, save_code.js) en lugar de esta → ¿se ha guardado? Hay que abrir el
  // juego de nuevo, y hasta entonces esta ya no se guarda: la pisaría
  replaceSave(save) {
    if (!this.storage || !writeSave(this.storage, save)) return false;
    this.storage = null;
    return true;
  }
}

mixin(
  GameState,
  TimeMethods,
  TradeMethods,
  ProductionMethods,
  CrewMethods,
  MissionMethods,
  HullMethods,
  VoyageMethods,
  UnderworldMethods,
  ShipMethods,
  CombatMethods,
  NewsMethods,
  FleetMethods,
  PortMethods,
  RouteMethods,
  GrowthMethods,
  DefenseMethods,
  RoyalMethods,
  SiegeMethods,
  EscortMethods,
  MerchantMethods,
);
defineShipKeys(GameState); // state.cargo, state.hull… = los del barco que manejas

// registro (core/trace.js, «Copiar registro» en Ajustes): las acciones de la partida, con lo que se
// pidió, lo que salió y cómo queda (barco que manejas, dónde está, monedas y misiones aceptadas)
const TRACED = [
  ...['accept', 'deliver', 'failMission', 'acceptSmuggle', 'acceptEscort', 'acceptLetter', 'escortDone', 'escortLost', 'escortAttack'],
  ...['buy', 'sell', 'toShip', 'toWarehouse', 'buyWarehouse', 'build', 'fence', 'giveDefense', 'buildWork', 'upgradePort'],
  ...[
    'repair',
    'upgradeShip',
    'buyShip',
    'selectShip',
    'renameShip',
    'setMerchant',
    'buyDefense',
    'buyArrows',
    'buyBundles',
    'buyWeapon',
    'sellWeapon',
  ],
  ...[
    'hire',
    'fire',
    'hireCaptain',
    'fireCaptain',
    'startVoyage',
    'startRoute',
    'stopRoute',
    'setFollow',
    'removeShip',
    'arrive',
    'mutiny',
  ],
  ...['takeLoan', 'repayLoan', 'bribe', 'buyRound', 'playDice', 'hearRumor', 'jail', 'royalDone', 'royalFailed', 'takeLetter'],
  ...['startWreck', 'resolveWreck', 'board', 'surrender', 'pirateSunk', 'rammed', 'startSiege', 'siegeWon', 'siegeLost'],
];
traceMethods(GameState.prototype, TRACED, s => {
  const sh = s.ship || {},
    act = (s.active || []).map(m => `${m.id}:${m.type}:${m.good}:${m.from}>${m.to}`).join(' ');
  return `barco ${sh.id} en ${sh.at || 'el mar'} · bodega ${brief(sh.cargo)} · ${Math.round(s.money)} monedas · misiones [${act}]`;
});
