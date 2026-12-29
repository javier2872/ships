// Partida guardada: leer, COMPROBAR y escribir en el almacenamiento del móvil (localStorage).
// Lo guardado se valida campo a campo: un dato raro (no es un número, falta, es negativo, se
// refiere a una ciudad o mercancía que no existe…) se cambia por su valor por defecto o se
// descarta, para que nunca se propague un NaN ni una misión imposible.
// Lo usa game/state.js (constructor y save()).
import { Goods } from '../data/goods.js';
import { BALANCE as B } from './balance.js';
import { Crew } from './crew.js';
import { levelFor } from './state_ship.js';
import { cleanName, openFaction } from './state_merchant.js';
import { validNews } from './news.js';
import { shipRecord } from './state_fleet.js';
import { cleanRoute } from './state_route.js';
import { MAP } from '../data/maps/fenicia.js';

export const SAVE_KEY = 'ships.partida.v1';
export const BACKUP_KEY = 'ships.partida.v1.copia'; // la partida anterior, por si la última se guarda mal

// ---------------------------------------------------------------- límites de una partida con sentido
// (una importada puede traer cualquier número: sin ellos, una hora de hace años congelaba el juego
// al abrirlo, cobrando recargos o trayendo noticias una a una, y una de dentro de años no llegaba)
const MIN = 60000; // ms de un minuto
const MAX_TIME = 1e14; // la hora de la partida (ms)
const MAX_MONEY = 1e12;
const MAX_PRIZE = 1e6; // premio de un encargo o deuda de una escolta
const MAX_PRISON_MIN = 24 * 60;

// ---------------------------------------------------------------- utilidades de validación
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// número finito dentro de [min, max]; si no, def
export const num = (v, def, min = -Infinity, max = Infinity) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const int = (v, def, min, max) => Math.floor(num(v, def, min, max));
// { id: cantidad entera > 0 } solo con ids válidos
const counts = (v, valid) => {
  const out = {};
  if (isObj(v)) for (const [id, n] of Object.entries(v)) if (valid(id) && Number.isFinite(n) && n >= 1) out[id] = Math.floor(n);
  return out;
};
// { ciudad: f(valor) } solo con ciudades que existen
const perCity = (v, cityIds, f) => {
  const out = {};
  if (isObj(v)) for (const [cid, x] of Object.entries(v)) if (cityIds.has(cid)) out[cid] = f(x, cid);
  return out;
};

// su mercancía: las armas, los fardos y los pasajeros solo en el contrabando (con su tipo)
const validGood = m =>
  (Goods.has(m.good) || ((m.smuggle === true || m.royal === true) && Goods.special(m.good))) &&
  (m.kind === undefined || Object.hasOwn(B.UNDERWORLD.SMUGGLE.KINDS, m.kind));

// campos que pueden faltar: contrabando de los bajos fondos y el barco que lleva la carga de un transporte
const optionalFields = m =>
  (m.smuggle === undefined || m.smuggle === true) && (m.ship === undefined || Number.isInteger(m.ship)) && validRoyal(m);
// la carta del rey (state_royal.js): una carta sellada y el nivel de la carta
const validRoyal = m =>
  m.royal === undefined ||
  (m.royal === true && m.good === 'carta' && Number.isInteger(m.level) && m.level >= 0 && m.level < B.ROYAL.LETTERS.length);
// una misión guardada es válida si tiene todos sus campos con sentido
function validMission(m, cityIds) {
  return (
    isObj(m) && (m.type === 'deliver' || m.type === 'transport') && optionalFields(m) && missionPlaces(m, cityIds) && missionNumbers(m)
  );
}
const missionPlaces = (m, cityIds) => cityIds.has(m.from) && cityIds.has(m.to) && validGood(m);
const missionNumbers = m =>
  Number.isInteger(m.qty) &&
  inRange(m.qty, 1, 999) &&
  m.mins > 0 &&
  inRange(m.reward, 0, MAX_PRIZE) &&
  inRange(m.infl, 0, 100) &&
  ['offered', 'due'].every(k => inRange(m[k], 0, MAX_TIME)) &&
  ['id', 'mins'].every(k => Number.isFinite(m[k]));

// marineros guardados (o los de una partida vieja, que solo guardaba cuántos había)
function validSailor(x) {
  return (
    isObj(x) &&
    typeof x.name === 'string' &&
    x.name.length < 40 &&
    Number.isFinite(x.look) &&
    Number.isFinite(x.morale) &&
    isObj(x.sens) &&
    ['cap', 'sea', 'pay'].every(k => Number.isFinite(x.sens[k]))
  );
}
// el barco: nivel (en partidas de antes, el que da cabida a sus marineros y su carga), nombre,
// defensas, flechas de fuego y flechas normales
function shipOf(s, crew, now) {
  const S = B.SHIP;
  // flechas de fuego: antes se guardaban cajas (fireArrows), ahora flechas sueltas (fireArrowsN)
  const arrows = Number.isFinite(s.fireArrowsN) ? int(s.fireArrowsN, 0, 0, 1e5) : int(s.fireArrows, 0, 0, 1e4) * S.FIRE_ARROWS.per;
  const plain = plainArrowsOf(s, crew);
  const space =
    Goods.space(counts(s.cargo, Goods.isCargo)) +
    Math.ceil(arrows / S.FIRE_ARROWS.per) * S.FIRE_ARROWS.space +
    Math.ceil(plain / S.ARROWS.per) * S.ARROWS.space;
  const name = typeof s.shipName === 'string' ? s.shipName.replace(/\s+/g, ' ').trim().slice(0, S.NAME_MAX) : '';
  const defenses = {};
  for (const id of Object.keys(S.DEFENSES)) defenses[id] = isObj(s.defenses) && s.defenses[id] === true;
  return {
    shipLevel: levelFor(s.shipLevel, crew, space),
    shipName: name || S.NAMES[Math.abs(Math.floor(now / 1000)) % S.NAMES.length],
    defenses,
    fireArrows: arrows,
    arrows: plain,
  };
}
// flechas normales (arrowsN). En las partidas de antes eran infinitas: se empieza con ARROWS.legacy
// por cada arco (como mucho uno por marinero)
function plainArrowsOf(s, crew) {
  if (Number.isFinite(s.arrowsN)) return int(s.arrowsN, 0, 0, 1e5);
  const bows = isObj(s.weapons) ? int(s.weapons.arcos, 0, 0, crew) : 0;
  return bows * B.SHIP.ARROWS.legacy;
}

function crewOf(s) {
  let sailorSeq = int(s.sailorSeq, 1, 1);
  const sailors = (Array.isArray(s.sailors) ? s.sailors.filter(validSailor) : []).slice(0, B.CREW_MAX).map(x => ({
    name: x.name,
    look: Math.floor(num(x.look, 0, 0, 1e6)),
    morale: num(x.morale, B.MORALE.START, 0, B.MORALE.ELATED.MAX),
    sens: Object.fromEntries(['cap', 'sea', 'pay', 'row'].map(k => [k, num(x.sens[k], 1, B.MORALE.SENS[0], B.MORALE.SENS[1])])), // row: 1 en partidas de antes
  }));
  // con los que haya (tras un combate pueden ser menos de CREW_MIN); sin lista, el número de antes
  const want = sailors.length ? sailors.length : int(s.crew, B.CREW_START, B.CREW_MIN, B.CREW_MAX);
  while (sailors.length < want)
    sailors.push(
      Crew.sailor(
        sailorSeq++,
        sailors.map(x => x.name),
      ),
    );
  return { sailors, sailorSeq };
}
// favor con cada rey, la prisión y el último soborno (state_royal.js)
function royalOf(s, cityIds, t) {
  const favor = x => {
    const o = isObj(x) ? x : {};
    return { favor: int(o.favor, 0, 0, B.ROYAL.FAVOR.length - 1), done: int(o.done, 0, 0, 1e6), failed: int(o.failed, 0, 0, 1e6) };
  };
  const p = s.prison;
  const prison =
    isObj(p) && Number.isFinite(p.until) && (p.city === null || cityIds.has(p.city))
      ? { city: p.city, until: Math.min(p.until, t + MAX_PRISON_MIN * MIN) }
      : null;
  return { royal: perCity(s.royal, cityIds, favor), prison, bribeT: num(s.bribeT, 0, 0, 1e15) };
}
// escolta: entre dos ciudades conocidas, con números y piratas con sentido
const ESCORT_PHASES = ['wait', 'sail', 'attack'];
const validAmbush = a =>
  Array.isArray(a) && a.every(x => Array.isArray(x) && Object.hasOwn(B.PIRATES.TYPES, x[0]) && Object.hasOwn(B.PIRATES.ARMS, x[1]));
const escortNumbers = e =>
  ['km', 'accepted', 'ambushAt'].every(k => Number.isFinite(e[k])) &&
  ['reward', 'debt'].every(k => inRange(e[k], 0, MAX_PRIZE)) &&
  inRange(e.hull, 0, B.ESCORT.HULL) &&
  e.hull > 0 &&
  Number.isFinite(e.dur) &&
  e.dur > 0 &&
  (e.depart === null || Number.isFinite(e.depart)) &&
  (e.hold === null || Number.isFinite(e.hold));
const validEscort = (e, cityIds) =>
  isObj(e) && cityIds.has(e.from) && cityIds.has(e.to) && ESCORT_PHASES.includes(e.phase) && escortNumbers(e) && validAmbush(e.ambush);
// un ataque a medio hacer al cerrar el juego: al volver, el mercante sigue (los piratas no se guardan)
function restoreEscort(e, last) {
  const escort = { ...e, name: String(e.name || 'Mercante').slice(0, 30), spawned: !!e.spawned };
  if (escort.phase === 'attack') Object.assign(escort, { phase: 'sail', depart: escort.depart + (last - escort.hold || 0), hold: null });
  return escort;
}
function escortOf(s, cityIds) {
  const taken = isObj(s.escortTaken) ? Object.entries(s.escortTaken).filter(([k, v]) => cityIds.has(k) && Number.isInteger(v)) : [];
  return {
    escort: validEscort(s.escort, cityIds) ? restoreEscort(s.escort, s.last) : null,
    escortSeq: int(s.escortSeq, 0, 0, 1e9),
    escortTaken: Object.fromEntries(taken),
  };
}
const validSiegeShip = x =>
  isObj(x) && Number.isInteger(x.id) && Object.hasOwn(B.PIRATES.TYPES, x.type) && Object.hasOwn(B.PIRATES.ARMS, x.arms);
const siegeTimes = g => ['start', 'arrive', 'end'].every(k => Number.isFinite(g[k])) && g.start <= g.arrive && g.arrive <= g.end;
// asedio: en una ciudad conocida, con sus barcos de los tipos que hay y horas con sentido
function siegeOf(s, cityIds, t) {
  const S = B.SIEGE,
    g = s.siege;
  const ships = isObj(g) && Array.isArray(g.ships) ? g.ships : null;
  const ok = ships && cityIds.has(g.city) && Object.hasOwn(S.FLEETS, g.faction) && ships.every(validSiegeShip) && siegeTimes(g);
  return {
    siege: ok ? { ...g, ships: ships.map(x => ({ ...x })), sunk: int(g.sunk, 0, 0, 99), seq: int(g.seq, 1, 0, 1e9) } : null,
    siegeNext: Number.isFinite(s.siegeNext) ? Math.min(s.siegeNext, t + S.EVERY_MIN[1] * MIN) : null,
    siegeSeq: int(s.siegeSeq, 0, 0, 1e9),
  };
}
// bajos fondos: préstamo, contrabando aceptado por ciudad y última ronda / partida de dados
function underworldOf(s, cityIds, t) {
  const taken = isObj(s.smuggleTaken) ? Object.entries(s.smuggleTaken).filter(([k, v]) => cityIds.has(k) && Number.isInteger(v)) : [];
  return {
    loan: validLoan(s.loan, cityIds) ? loanInTime(s.loan, t) : null,
    smuggleTaken: Object.fromEntries(taken),
    roundT: num(s.roundT, 0, 0, 1e15),
    diceT: num(s.diceT, 0, 0, 1e15),
    winT: num(s.winT, 0, 0, 1e15), // última victoria contra los piratas (sube la moral por encima de 100)
  };
}
// el plazo del préstamo, cerca de la hora de la partida: como mucho un recargo pendiente y nunca más
// tarde que uno recién pedido
function loanInTime(l, t) {
  const U = B.UNDERWORLD;
  return { ...l, due: num(l.due, t, t - (l.late + 1) * U.LATE_MIN * MIN, t + U.DUE_MIN * MIN) };
}
// noticias (las raras se descartan; como mucho NEWS.MAX), la hora de la próxima y el último rumor oído
function newsOf(s, cityIds, t) {
  const news = Array.isArray(s.news) ? s.news.filter(n => validNews(n, cityIds)).slice(0, B.NEWS.MAX) : [];
  news.forEach((n, i) => (n.seq = int(n.seq, i + 1, 0, 1e9)));
  return {
    news,
    newsNext: Number.isFinite(s.newsNext) ? num(s.newsNext, t, t, t + B.NEWS.EVERY_MIN[1] * MIN) : null,
    newsSeq: int(s.newsSeq, news.length, 0, 1e9),
    rumorHeard: int(s.rumorHeard, -1, -1, 1e12),
  };
}
// préstamo: de los que hay, en una ciudad conocida y con números con sentido
function validLoan(l, cityIds) {
  return (
    isObj(l) &&
    Object.hasOwn(B.UNDERWORLD.LOANS, l.kind) &&
    cityIds.has(l.city) &&
    Number.isFinite(l.owe) &&
    l.owe > 0 &&
    l.owe < 1e7 &&
    Number.isFinite(l.due) &&
    Number.isInteger(l.late) &&
    l.late >= 0
  );
}
// viaje con el capitán: ciudades conocidas, misión aceptada y horas con sentido
function validVoyage(v, cityIds, active) {
  return (
    isObj(v) &&
    [v.from, v.to].every(id => cityIds.has(id)) &&
    (v.via === null || cityIds.has(v.via)) &&
    validSpan(v.start, v.end, 6 * 3600000) &&
    typeof v.ok === 'boolean' &&
    inRange(v.dmg, 0, 100) &&
    active.some(m => m.id === v.id)
  );
}
// dos horas con sentido: la segunda después de la primera y no más de max ms
const validSpan = (a, b, max) => Number.isFinite(a) && Number.isFinite(b) && b > a && b - a < max;
const inRange = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
function validCaptain(c) {
  return (
    isObj(c) &&
    typeof c.name === 'string' &&
    c.name.length < 40 &&
    [1, 2, 3].includes(c.level) &&
    Number.isFinite(c.years) &&
    Number.isFinite(c.look)
  );
}

// ---------------------------------------------------------------- leer
// Si la partida está dañada (JSON roto), se usa la copia anterior; si tampoco sirve, partida nueva.
function parse(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return undefined;
  }
}
export function readSave(storage) {
  if (!storage) return null;
  const main = parse(storage, SAVE_KEY);
  if (main !== undefined && (main === null || typeof main === 'object')) return main;
  const copy = parse(storage, BACKUP_KEY); // la última estaba dañada: la copia
  return copy && typeof copy === 'object' ? copy : null;
}

// datos guardados (o null) → partida comprobada, con todos los campos y valores por defecto
export function sanitize(s, cities, now) {
  const cityIds = new Set(cities.map(c => c.id)),
    good = id => Goods.has(id);
  const isNew = !isObj(s);
  if (isNew) s = {};
  else s = movedMap(renamedGoods(s));
  const missions = list => (Array.isArray(list) ? list.filter(m => validMission(m, cityIds)) : []);
  const active = missions(s.active).slice(0, B.MAX_ACTIVE);
  const oldVersion = !isNew && !Number.isFinite(s.last); // partida de la versión con días
  if (oldVersion) for (const m of active) Object.assign(m, { mins: 20, offered: now, due: now + 20 * 60000 });
  const fleet = fleetOf(s, { cityIds, active, now });
  dropStrayCargo(fleet.fleet, active);
  const last = inRange(s.last, 0, MAX_TIME) ? s.last : null,
    t = last ?? now; // la hora a la que sigue la partida
  return {
    ...fleet, // tus barcos, cuál manejas y la semilla de los marineros
    ...economyOf(s, { cityIds, good, missions, oldVersion }), // almacenes, edificios, influencia, encargos, registro
    isNew,
    merchant: merchantOf(s),
    oldVersion,
    last,
    money: int(s.money, B.START_MONEY, -1e6, MAX_MONEY), // negativo = deuda
    ...underworldOf(s, cityIds, t), // préstamo, contrabando y rondas (bajos fondos)
    ...royalOf(s, cityIds, t), // favor de los reyes y prisión
    ...siegeOf(s, cityIds, t), // asedio de ahora y el próximo
    ...escortOf(s, cityIds), // el mercante que escoltas
    ...newsOf(s, cityIds, t), // noticias que mueven los precios y el último rumor oído
    payLevel: Object.hasOwn(B.PAY_LEVELS, s.payLevel) ? s.payLevel : 'normal',
    wageAcc: num(s.wageAcc, 0, 0, 1),
    upkeepAcc: num(s.upkeepAcc, 0, 0, 1),
    active,
    markets: isObj(s.markets) ? s.markets : {}, // cada Market comprueba las suyas
  };
}
// el mercader (se elige una vez, en la pantalla de inicio): sin él —partida nueva, cerrada sin
// elegir o de antes de que hubiera nombre— → null, y se pregunta; un nombre que no vale, igual
function merchantOf(s) {
  const m = isObj(s.merchant) ? s.merchant : {},
    name = typeof m.name === 'string' ? cleanName(m.name) : '';
  return name ? { name, faction: openFaction(m.faction) ? m.faction : B.MERCHANT.FACTIONS[0].id } : null;
}
// una carta del rey o una carga del contrabando sin su encargo (que no ha pasado la comprobación) no
// se queda en la bodega: no se puede vender ni descargar
function dropStrayCargo(ships, active) {
  for (const r of ships)
    for (const id of Object.keys(r.cargo)) if (Goods.special(id) && !active.some(m => m.good === id && m.ship === r.id)) delete r.cargo[id];
}
// el mapa ha crecido (versión 2: Biblos y Dor; 34,25° N arriba en vez de 34,00°): los barcos
// fondeados de una partida de antes se bajan MAP.shiftY para que sigan en el mismo sitio de la costa
function movedMap(s) {
  if (s.mapV === MAP.version || !Array.isArray(s.fleet)) return s;
  for (const r of s.fleet) if (isObj(r) && isObj(r.pos) && Number.isFinite(r.pos.y)) r.pos = { ...r.pos, y: r.pos.y + MAP.shiftY };
  return s;
}
// mercancías que han cambiado de nombre: la plata pasó a ser bronce (2026-12-20). Como «plata» es
// un nombre de mercancía que no se usa para nada más, se cambia en todo el fichero (bodegas,
// almacenes, edificios, mercados, encargos, noticias y rutas)
function renamedGoods(s) {
  const text = JSON.stringify(s);
  return text.includes('"plata"') ? JSON.parse(text.replaceAll('"plata"', '"bronce"')) : s;
}
// ---------------------------------------------------------------- la flota
// Tus barcos (`fleet`, hasta SHIP.FLEET_MAX), cuál manejas (`sel`) y la semilla de los marineros
// (común, para no repetir nombres). Las partidas de antes guardaban un solo barco en el primer
// nivel del fichero: pasa a ser el primero de la flota. Los transportes sin barco van en el que manejas.
function fleetOf(s, { cityIds, active, now }) {
  const raws = (Array.isArray(s.fleet) && s.fleet.some(isObj) ? s.fleet.filter(isObj) : [s]).slice(0, B.SHIP.FLEET_MAX);
  let seq = int(s.sailorSeq, 1, 1);
  const ids = new Set();
  const fleet = raws.map((r, i) => {
    const c = crewOf({ ...r, sailorSeq: seq });
    seq = c.sailorSeq;
    let id = int(r.id, i + 1, 1, 1e6);
    while (ids.has(id)) id++;
    ids.add(id);
    return shipRecordOf(r, { id, sailors: c.sailors, cityIds, active, now });
  });
  const sel = int(s.sel, 0, 0, fleet.length - 1);
  for (const m of active) if (m.type === 'transport' && !ids.has(m.ship)) m.ship = fleet[sel].id;
  return { fleet, sel, sailorSeq: seq, nextShipId: Math.max(int(s.nextShipId, 1, 1), Math.max(...ids) + 1) };
}
// un barco guardado, comprobado campo a campo (lo que falta, con los valores de un barco nuevo)
function shipRecordOf(r, { id, sailors, cityIds, active, now }) {
  const crew = sailors.length;
  const ship = shipRecord({ id, sailors });
  return Object.assign(ship, {
    ...placeOf(r, cityIds), // atracado, fondeado o hundido
    hull: num(r.hull, B.HULL_MAX, 1, B.HULL_MAX),
    ...shipOf(r, crew, now), // nivel, nombre, defensas y flechas
    ...captainOf(r, { cityIds, active, now }), // capitán, su viaje, su ruta y si te sigue
    seaS: num(r.seaS, 0, 0, 1e7),
    payS: num(r.payS, 0, 0, B.WAGE_S),
    unpaidCount: int(r.unpaidCount, 0, 0, 1000),
    weapons: Object.fromEntries(Object.keys(B.WEAPONS).map(w => [w, int((r.weapons || {})[w], 0, 0, crew)])),
    cargo: counts(r.cargo, Goods.isCargo), // mercancías y cargas del contrabando
  });
}
// dónde está: atracado en una ciudad, fondeado en el mar (pos) o hundido sin decidir el rescate
function placeOf(r, cityIds) {
  return {
    at: cityIds.has(r.at) ? r.at : null,
    pos: validPos(r.pos) ? { x: r.pos.x, y: r.pos.y, h: r.pos.h } : null,
    wreck: validWreck(r.wreck, cityIds) ? { city: r.wreck.city, fire: !!r.wreck.fire } : null,
  };
}
// el capitán y lo que hace: viaje (una misión), ruta comercial o seguirte en grupo (solo una cosa)
function captainOf(r, { cityIds, active, now }) {
  const cap = validCaptain(r.captain);
  return {
    captain: cap ? r.captain : null,
    voyage: validVoyage(r.voyage, cityIds, active) ? r.voyage : null,
    route: cap && !r.voyage ? routeOf(r.route, cityIds, now) : null,
    follow: r.follow === true && cap && !r.voyage && !r.route,
  };
}
// la ruta comercial de un barco, comprobada (o null): paradas y órdenes (cleanRoute), por dónde va y
// su registro
function routeOf(r, cityIds, now) {
  const clean = isObj(r) ? cleanRoute(r, cityIds) : null;
  if (!clean) return null;
  const n = clean.stops.length,
    i = int(r.i, 0, 0, n - 1);
  const from = cityIds.has(r.from) ? r.from : clean.stops[(i + n - 1) % n].city;
  const start = num(r.start, now, 0, 1e15),
    end = num(r.end, now, start, 1e15);
  const log = (Array.isArray(r.log) ? r.log : [])
    .filter(e => isObj(e) && cityIds.has(e.city) && typeof e.text === 'string')
    .slice(0, B.ROUTE.LOG)
    .map(e => ({ t: num(e.t, now, 0, 1e15), city: e.city, text: e.text.slice(0, 300) }));
  return {
    ...clean,
    i,
    phase: r.phase === 'sail' ? 'sail' : 'port',
    from,
    start,
    end,
    ok: r.ok !== false,
    dmg: num(r.dmg, 0, 0, B.HULL_MAX),
    stopAfter: r.stopAfter === true,
    earned: num(r.earned, 0, -1e9, 1e9),
    log,
  };
}
// nivel del puerto en cada ciudad (solo los ampliados: 1 o 2)
function portsOf(p, cityIds) {
  const out = {};
  if (isObj(p))
    for (const id of cityIds)
      if (Object.hasOwn(p, id)) {
        const l = int(p[id], 0, 0, B.PORT.LEVELS.length - 1);
        if (l) out[id] = l;
      }
  return out;
}
// armero, granero y murallas de una ciudad (state_defense.js)
function cityDefenseOf(d) {
  const D = B.DEFENSE,
    o = isObj(d) ? d : {};
  return {
    mats: counts(o.mats, id => D.METALS.includes(id) || D.HAFTS.includes(id)),
    arms: num(o.arms, 0, 0, 1e5),
    food: num(o.food, 0, 0, 1e5),
    forge: num(o.forge, 0, 0, 1),
    works: Object.fromEntries(
      Object.keys(D.WORKS)
        .filter(k => isObj(o.works) && o.works[k] === true)
        .map(k => [k, true]),
    ),
  };
}
const validPos = p => isObj(p) && [p.x, p.y, p.h].every(Number.isFinite) && Math.abs(p.x) < 1e6 && Math.abs(p.y) < 1e6;

// almacenes, edificios y lo que tienen a medio producir; influencia; encargos y registro
function economyOf(s, { cityIds, good, missions, oldVersion }) {
  return {
    warehouses: perCity(s.warehouses, cityIds, w => counts(w, good)),
    ports: portsOf(s.ports, cityIds),
    cityDefense: perCity(s.cityDefense, cityIds, cityDefenseOf),
    buildings: perCity(s.buildings, cityIds, b => {
      const out = counts(b, good);
      for (const id in out) out[id] = Math.min(out[id], B.MAX_PER_TYPE);
      return out;
    }),
    prog: perCity(s.prog, cityIds, p => {
      const out = {};
      if (isObj(p)) for (const [id, x] of Object.entries(p)) if (good(id)) out[id] = num(x, 0, 0, 1e6);
      return out;
    }),
    influence: perCity(s.influence, cityIds, x => num(x, 0, 0, 100)),
    growth: isObj(s.growth) ? perCity(s.growth, cityIds, x => num(x, 0, 0, 1e6)) : null, // puntos para crecer (state_city.js); null: GameState.startGrowth
    offers: oldVersion ? {} : perCity(s.offers, cityIds, missions),
    nextMissionId: int(s.nextMissionId, 1, 1),
    offerSlot: int(s.offerSlot, -1),
    log:
      oldVersion || !Array.isArray(s.log)
        ? []
        : s.log.filter(l => isObj(l) && Number.isFinite(l.t) && typeof l.text === 'string').slice(0, 8),
  };
}

// ---------------------------------------------------------------- escribir
// barco hundido sin decidir el rescate: { city: una ciudad del mapa, fire }
function validWreck(w, cityIds) {
  return !!w && typeof w === 'object' && cityIds.has(w.city);
}

// un barco de la flota, para guardar
const shipSave = r => ({
  id: r.id,
  at: r.at,
  pos: r.pos,
  follow: r.follow,
  route: r.route,
  hull: r.hull,
  voyage: r.voyage,
  wreck: r.wreck,
  shipLevel: r.shipLevel,
  shipName: r.shipName,
  defenses: r.defenses,
  fireArrowsN: r.fireArrows,
  arrowsN: r.arrows,
  crew: r.sailors.length,
  sailors: r.sailors,
  captain: r.captain,
  seaS: r.seaS,
  payS: r.payS,
  unpaidCount: r.unpaidCount,
  weapons: r.weapons,
  cargo: r.cargo,
});

export function serialize(st) {
  return {
    last: st.t,
    mapV: MAP.version, // versión del mapa (movedMap)
    merchant: st.merchant,
    money: st.money,
    fleet: st.fleet.map(shipSave),
    sel: st.sel,
    nextShipId: st.nextShipId,
    loan: st.loan,
    smuggleTaken: st.smuggleTaken,
    roundT: st.roundT,
    royal: st.royal,
    prison: st.prison,
    bribeT: st.bribeT,
    siege: st.siege,
    siegeNext: Number.isFinite(st.siegeNext) ? st.siegeNext : null,
    siegeSeq: st.siegeSeq,
    escort: st.escort,
    escortSeq: st.escortSeq,
    escortTaken: st.escortTaken,
    winT: st.winT,
    news: st.news,
    newsNext: st.newsNext,
    newsSeq: st.newsSeq,
    rumorHeard: st.rumorHeard,
    diceT: st.diceT,
    sailorSeq: st.sailorSeq,
    payLevel: st.payLevel,
    wageAcc: st.wageAcc,
    upkeepAcc: st.upkeepAcc,
    warehouses: st.warehouses,
    ports: st.ports,
    cityDefense: st.cityDefense,
    buildings: st.buildings,
    prog: st.prog,
    influence: st.influence,
    growth: st.growth,
    offers: st.offers,
    active: st.active,
    nextMissionId: st.nextMissionId,
    offerSlot: st.offerSlot,
    log: st.log,
    markets: Object.fromEntries(Object.entries(st.markets).map(([id, m]) => [id, m.save()])),
  };
}
// Antes de escribir, la partida que había (si se lee bien) pasa a ser la copia. Devuelve false si
// no se pudo guardar (sin espacio o sin permiso), para avisar al jugador.
export function writeSave(storage, data) {
  if (!storage) return true;
  try {
    const prev = storage.getItem(SAVE_KEY);
    if (prev && parse(storage, SAVE_KEY)) storage.setItem(BACKUP_KEY, prev);
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
