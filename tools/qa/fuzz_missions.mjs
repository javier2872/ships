// Pruebas exploratorias de las misiones (fuzzing): miles de partidas con acciones al azar —viajar,
// comprar, vender, aceptar encargos y contrabando, entregar, cargar y descargar del almacén, dejar
// pasar el tiempo, cartas del rey y prisión, asedios, escoltas, naufragios, piratas, viajes con el capitán, astillero (flechas, ampliar,
// defensas, reparar, armas), bajos fondos (préstamos, ronda, dados, rumor, contratar y despedir,
// paga), combate (disparos, andanadas, embestidas, fuego y agua), guardar y volver a abrir— y, después
// de cada acción, se comprueba que la partida cuadra (invariantes). Si algo falla, se imprime la
// semilla y los últimos pasos para reproducirlo.
//   node tools/qa/fuzz_missions.mjs [partidas=300] [pasos=250] [semilla=1]
import { GameState } from '../../src/game/state.js';
import { Goods } from '../../src/data/goods.js';
import { Buildings } from '../../src/data/buildings.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { MAP } from '../../src/data/maps/fenicia.js';
import { Noise } from '../../src/core/noise.js';

const [GAMES, STEPS, SEED] = [300, 250, 1].map((d, i) => +(process.argv[2 + i] || d));
const CITIES = MAP.cities;
let clock = 1.8e12;
GameState.now = () => clock;
const memory = () => ({
  data: {},
  getItem(k) {
    return this.data[k] ?? null;
  },
  setItem(k, v) {
    this.data[k] = v;
  },
});

// ---- invariantes: lo que siempre tiene que cumplirse
// las comprobaciones, en cada barco de la flota
function check(s) {
  const bad = [];
  for (let i = 0; i < s.fleet.length; i++) bad.push(...s.withShip(i, () => checkShip(s)));
  if (new Set(s.fleet.map(f => f.id)).size !== s.fleet.length) bad.push('barcos con el mismo id');
  if (s.fleet.length > B.SHIP.FLEET_MAX) bad.push(`${s.fleet.length} barcos`);
  for (const f of s.fleet)
    if (f.route && (f.at || f.voyage || f.follow || f === s.ship))
      bad.push(`barco ${f.id} en ruta y además atracado, de viaje, siguiéndote o manejado`);
  for (const [id, l] of Object.entries(s.ports)) if (!B.PORT.LEVELS[l] || !l) bad.push(`puerto ${id} = ${l}`);
  bad.push(...checkCities(s), ...checkDefense(s), ...checkRoyal(s), ...checkSiege(s), ...checkEscort(s));
  return bad;
}
// armero, granero y obras: números finitos y no negativos, solo materias del armero y obras que existen
function checkDefense(s) {
  const bad = [],
    D = B.DEFENSE;
  for (const [cid, d] of Object.entries(s.cityDefense)) {
    if (![d.arms, d.food, d.forge].every(x => Number.isFinite(x) && x >= 0)) bad.push(`${cid}: defensa rara ${JSON.stringify(d)}`);
    for (const [id, n] of Object.entries(d.mats))
      if (!(D.METALS.includes(id) || D.HAFTS.includes(id)) || !(n > 0)) bad.push(`${cid}: armero con ${n} ${id}`);
    for (const k of Object.keys(d.works)) if (!D.WORKS[k]) bad.push(`${cid}: obra ${k}`);
  }
  return bad;
}
// escolta: casco 0..HULL, progreso 0..1, fases conocidas
function checkEscort(s) {
  const e = s.escort;
  if (!e) return [];
  const bad = [];
  if (!(e.hull > 0 && e.hull <= B.ESCORT.HULL)) bad.push(`casco del mercante ${e.hull}`);
  const k = s.escortProgress();
  if (!(k >= 0 && k <= 1)) bad.push(`progreso del mercante ${k}`);
  if (!['wait', 'sail', 'attack'].includes(e.phase)) bad.push(`fase del mercante ${e.phase}`);
  return bad;
}
// asedio: en una ciudad que existe, con barcos de verdad y horas en orden
function checkSiege(s) {
  const g = s.siege,
    bad = [];
  if (!Number.isFinite(s.siegeNext)) bad.push(`siegeNext ${s.siegeNext}`);
  if (!g) return bad;
  if (!CITIES.some(c => c.id === g.city)) bad.push(`asedio en ${g.city}`);
  if (!(g.start <= g.arrive && g.arrive <= g.end)) bad.push(`horas del asedio ${g.start} ${g.arrive} ${g.end}`);
  for (const x of g.ships) if (!B.PIRATES.TYPES[x.type]) bad.push(`barco del asedio ${x.type}`);
  return bad;
}
// cartas del rey: como mucho una; la carta va en el barco de su encargo y en ningún otro; prisión con sentido
function checkRoyal(s) {
  const bad = [],
    letters = s.active.filter(m => m.royal);
  if (letters.length > 1) bad.push(`${letters.length} cartas del rey`);
  for (const f of s.fleet) {
    const n = f.cargo.carta || 0,
      mine = letters.some(m => m.ship === f.id);
    if (n !== (mine ? 1 : 0)) bad.push(`barco ${f.id} con ${n} cartas (encargo: ${mine})`);
  }
  for (const [cid, r] of Object.entries(s.royal))
    if (!(r.favor >= 0 && r.favor < B.ROYAL.FAVOR.length)) bad.push(`${cid}: favor ${r.favor}`);
  if (s.prison && !Number.isFinite(s.prison.until)) bad.push(`prisión rara ${JSON.stringify(s.prison)}`);
  return bad;
}
// cada ciudad: tamaño 1..4 y su mercado solo con lo de su tamaño (y todo lo de su tamaño)
function checkCities(s) {
  const bad = [];
  for (const c of CITIES) {
    const lv = s.cityLevel(c.id),
      m = s.markets[c.id];
    if (!(lv >= 1 && lv <= B.CITY_LEVELS.length)) bad.push(`${c.id}: tamaño ${lv}`);
    const want = [...c.trade.produce, ...c.trade.needs].filter(id => Goods.tier(id) <= lv).sort();
    if (Object.keys(m.goods).sort().join() !== want.join()) bad.push(`${c.id} (${lv}): el mercado tiene ${Object.keys(m.goods)}`);
    for (const o of s.offers[c.id] || []) if (!Goods.isCargo(o.good)) bad.push(`${c.id}: encargo sin mercancía ${o.good}`);
  }
  return bad;
}
function checkShip(s) {
  const bad = [];
  if (!Number.isFinite(s.money)) bad.push(`monedas no válidas: ${s.money}`);
  for (const [id, n] of Object.entries(s.cargo)) {
    if (!Goods.isCargo(id)) bad.push(`en la bodega hay algo que no es mercancía: ${id}`);
    if (!Number.isInteger(n) || n < 0) bad.push(`bodega ${id} = ${n}`);
    if (Goods.special(id) && !s.active.some(m => m.good === id))
      bad.push(`${Goods.name(id)} en la bodega sin ningún contrabando que la lleve (${n})`);
  }
  if (s.cargoUsed > s.capacity + 1e-9) bad.push(`bodega llena de más: ${s.cargoUsed}/${s.capacity}`);
  if (s.active.length > B.MAX_ACTIVE) bad.push(`${s.active.length} misiones aceptadas`);
  if (new Set(s.active.map(m => m.id)).size !== s.active.length) bad.push('dos misiones con el mismo id');
  // la carga de los transportes tiene que estar en el barco mientras dure la misión
  const need = {};
  for (const m of s.active) if (m.type === 'transport' && s.carries(m)) need[m.good] = (need[m.good] || 0) + m.qty;
  for (const [id, n] of Object.entries(need))
    if ((s.cargo[id] || 0) < n) bad.push(`falta carga de transporte: ${id} ${s.cargo[id] || 0} < ${n}`);
  for (const [cid, wh] of Object.entries(s.warehouses))
    for (const [id, n] of Object.entries(wh)) {
      if (!Goods.has(id)) bad.push(`en el almacén de ${cid} hay ${id}`);
      if (!Number.isFinite(n) || n < 0) bad.push(`almacén ${cid} ${id} = ${n}`);
    }
  for (const m of s.active) {
    if (!(m.due > 0)) bad.push(`misión sin plazo: ${JSON.stringify(m)}`);
    if (m.type === 'transport' && m.from === m.to) bad.push(`transporte a la misma ciudad: ${m.id}`); // (llevar: from = to)
  }
  for (const [cid, list] of Object.entries(s.offers))
    for (const m of list) if (m.from !== cid) bad.push(`encargo de ${m.from} en la lista de ${cid}`);
  for (const k of ['arrows', 'fireArrows', 'hull', 'shipLevel', 'crew']) if (!Number.isFinite(s[k]) || s[k] < 0) bad.push(`${k} = ${s[k]}`);
  if (s.hull > 100) bad.push(`casco ${s.hull}`);
  if (s.crew > s.crewMax) bad.push(`marineros ${s.crew} > ${s.crewMax}`);
  for (const [w, n] of Object.entries(s.weapons))
    if (!Number.isInteger(n) || n < 0 || n > s.crew) bad.push(`arma ${w} = ${n} (marineros ${s.crew})`);
  for (const x of s.sailors) if (!Number.isFinite(x.morale) || x.morale < 0 || x.morale > 120) bad.push(`moral ${x.morale}`);
  if (s.loan && !(Number.isFinite(s.loan.owe) && s.loan.owe > 0)) bad.push(`préstamo ${JSON.stringify(s.loan)}`);
  for (const m of Object.values(s.markets))
    for (const [id, g] of Object.entries(m.goods)) {
      const p = m.priceAt(id, g.stock);
      if (!Number.isFinite(p) || p <= 0) bad.push(`precio ${m.city?.id} ${id} = ${p}`);
      if (!(g.news > 0)) bad.push(`news ${id} ${g.news}`);
    }
  // (flechas, casco, armas por marinero, moral, préstamo, precios con las noticias)
  if (s.news.length > B.NEWS.MAX) bad.push(`${s.news.length} noticias`);
  return bad;
}

// diferencia entre dos bodegas (solo lo que cambia)
function diff(a, b) {
  const d = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const k = (b[id] || 0) - (a[id] || 0);
    if (k) d[id] = k;
  }
  return d;
}
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

// ---- una partida al azar
function game(seed) {
  const r = Noise.rng(seed),
    pick = arr => arr[Math.floor(r() * arr.length)];
  GameState.rand = r;
  const store = memory();
  let s = new GameState(CITIES, store);
  s.money = 3000;
  let here = 'tiro';
  const log = [];
  const city = () => CITIES.find(c => c.id === here);

  // cada acción: [nombre, función → { expect?: cambio esperado en la bodega }]
  const ACTIONS = [
    [
      'viajar',
      () => {
        here = pick(CITIES).id;
        clock += 60000 * (1 + r() * 4);
        s.setAtSea(false);
        s.update();
      },
    ],
    [
      'comprar',
      () => {
        if (s.voyage) return;
        const id = pick(city().produce),
          n = 1 + Math.floor(r() * 12);
        const k = s.buy(here, id, n);
        return { expect: k ? { [id]: k } : {}, what: `${id} ×${n} → ${k}` };
      },
    ],
    [
      'defensa',
      () => {
        const D = B.DEFENSE,
          ids = [...D.METALS, ...D.HAFTS, ...D.FOOD_GOODS];
        if (r() < 0.3) {
          const k = pick(Object.keys(D.WORKS));
          return { what: `construir ${k} en ${here}: ${s.buildWork(here, k)}` };
        }
        const id = pick(ids);
        return { what: `defensa de ${here}: ${s.giveDefense(here, id, Math.floor(r() * 30))} ${id}` };
      },
    ],
    [
      'escolta',
      () => {
        const k = Math.floor(r() * 5);
        if (k === 0) return { what: `escolta desde ${here}: ${s.acceptEscort(here)}` };
        if (k === 1) s.escortGo();
        if (k === 2) s.escortNear = r() < 0.5;
        if (k === 3 && s.escort) s.escortTarget[pick(['takeVolley', 'rammed', 'board'])](Math.floor(r() * 30));
        if (k === 4) s.escortClear();
        clock += 60000 * r() * 4;
        s.update();
        return { what: `escolta (${k}) → ${s.escort ? s.escort.phase : s.escortResult ? s.escortResult.text : 'sin escolta'}` };
      },
    ],
    [
      'asedio',
      () => {
        const k = Math.floor(r() * 3);
        if (k === 0 && !s.siege) return { what: `asedio en ${here}: ${s.startSiege(here).ships.length} barcos` };
        if (k === 1 && s.siege && s.siege.ships.length) return { what: `hundido un barco del asedio: ${s.siegeSunk(s.siege.ships[0].id)}` };
        clock += 60000 * (2 + r() * 10);
        s.update();
        return { what: `esperar al asedio → ${s.siegeResult ? s.siegeResult.text : 'nada'}` };
      },
    ],
    [
      'rey',
      () => {
        const k = Math.floor(r() * 4);
        if (k === 0) s.influence[here] = 100;
        if (k === 1) {
          const ok = s.acceptLetter(here);
          return { expect: ok ? { carta: 1 } : {}, what: `carta del rey de ${here} → ${ok}` };
        }
        if (k === 2) return { what: `soborno → ${s.bribe()}` };
        const m = s.letter();
        if (m && r() < 0.5) {
          here = m.to;
          const ok = s.deliver(m.id, here);
          return { expect: ok === true ? { carta: -1 } : undefined, what: `entregar la carta en ${here} → ${ok}` };
        }
      },
    ],
    [
      'crecer',
      () => {
        if (r() < 0.7) return; // de vez en cuando una ciudad crece de golpe
        const before = s.cityLevel(here);
        s.growCity(here, Math.floor(r() * 300));
        return { what: `${here}: tamaño ${before} → ${s.cityLevel(here)}` };
      },
    ],
    [
      'vender',
      () => {
        const id = pick(city().needs),
          n = 1 + Math.floor(r() * 20);
        const k = s.sell(here, id, n);
        return { expect: k ? { [id]: -k } : {}, what: `${id} ×${n} → ${k}` };
      },
    ],
    [
      'aceptar',
      () => {
        const list = s.offers[here] || [];
        if (!list.length) return;
        const m = pick(list),
          ok = s.accept(here, m.id);
        return { expect: ok && m.type === 'transport' ? { [m.good]: m.qty } : {}, what: `${m.type} ${m.good} ×${m.qty} → ${ok}` };
      },
    ],
    [
      'contrabando',
      () => {
        const o = s.smuggleOffer(here);
        if (!o) return;
        const ok = s.acceptSmuggle(here);
        return { expect: ok ? { [o.good]: o.qty } : {}, what: `${o.kind} ${o.good} ×${o.qty} → ${ok}` };
      },
    ],
    [
      'entregar',
      () => {
        for (const m of [...s.active]) {
          if (m.to !== here) continue;
          const r0 = s.deliver(m.id, here);
          if (r0) return { expect: { [m.good]: -m.qty }, what: `${m.type} ${m.good} ×${m.qty} → ${r0}` };
        }
      },
    ],
    [
      'almacén',
      () => {
        if (!s.hasWarehouse(here)) return void s.buyWarehouse(here);
        const toShip = r() < 0.5,
          pool = Object.keys(toShip ? s.warehouses[here] || {} : s.cargo);
        if (!pool.length) return;
        const id = pick(pool),
          n = 1 + Math.floor(r() * 10);
        const k = toShip ? s.toShip(here, id, n) : s.toWarehouse(here, id, n);
        return { expect: k ? { [id]: toShip ? k : -k } : {}, what: `${toShip ? 'cargar' : 'descargar'} ${id} ×${n} → ${k}` };
      },
    ],
    [
      'esperar',
      () => {
        clock += 60000 * Math.floor(1 + r() * 25);
        s.update();
      },
    ],
    ['naufragio', () => r() < 0.3 && (s.startWreck(here, r() < 0.5), s.resolveWreck(r() < 0.5))],
    ['piratas', () => r() < 0.3 && s.loseCargo(' (prueba)')],
    ['abordaje', () => r() < 0.2 && s.board(pick(['lembos', 'hemiolia', 'gran']), Math.floor(r() * 30), pick([null, 'defend', 'attack']))],
    ['rendirse', () => r() < 0.1 && s.surrender()],
    ['naufragio sin decidir', () => r() < 0.05 && s.startWreck(here)],
    [
      'motín',
      () => {
        if (r() > 0.1) return;
        s.crew = B.CREW_MIN;
        for (const x of s.sailors) x.morale = 0;
        s.arrive();
      },
    ],
    [
      'capitán',
      () => {
        if (!s.captain) return void s.hireCaptain(here, 1 + Math.floor(r() * 3));
        const m = s.active.find(a => s.voyagePlan(a.id, here).ok);
        if (m) return { what: `viaje ${m.good} → ${s.startVoyage(m.id, here)}` };
      },
    ],
    [
      'perista',
      () => {
        const ids = Object.keys(s.cargo);
        if (ids.length) {
          const id = pick(ids),
            k = s.fence(id, 1 + Math.floor(r() * 5));
          return { expect: k ? { [id]: -k } : {}, what: `${id} → ${k}` };
        }
      },
    ],
    [
      'astillero',
      () => {
        const k = Math.floor(r() * 6);
        if (k === 0) return { what: 'haces ' + s.buyBundles(here, 1 + Math.floor(r() * 3)) };
        if (k === 1) return { what: 'fuego ' + s.buyArrows(here, 1 + Math.floor(r() * 2)) };
        if (k === 2) return { what: 'ampliar ' + s.upgradeShip(here) };
        if (k === 3) return { what: 'defensa ' + s.buyDefense(here, pick(['escudos', 'pieles', 'plomo'])) };
        if (k === 4) {
          s.damageHull(r() * 60);
          return { what: 'reparar ' + s.repair(here, Math.floor(r() * 80)) };
        }
        return {
          what:
            'arma ' +
            s.buyWeapon(pick(['lanzas', 'arcos', 'escudos', 'espadas'])) +
            ' ' +
            s.sellWeapon(pick(['lanzas', 'arcos', 'escudos', 'espadas'])),
        };
      },
    ],
    [
      'bajos',
      () => {
        const k = Math.floor(r() * 6);
        if (k === 0) return { what: 'préstamo ' + s.takeLoan(pick(['pequeno', 'grande']), here) };
        if (k === 1) return { what: 'devolver ' + s.repayLoan(here) };
        if (k === 2) return { what: 'ronda ' + s.buyRound() };
        if (k === 3) return { what: 'dados ' + s.playDice() };
        if (k === 4) return { what: 'rumor ' + JSON.stringify(s.hearRumor()) };
        return {
          what:
            'contratar ' + s.hire() + ' despedir ' + (r() < 0.5 && s.fire()) + ' paga ' + s.setPay(pick(['baja', 'normal', 'generosa'])),
        };
      },
    ],
    [
      'combate',
      () => {
        const k = Math.floor(r() * 4);
        if (k === 0) return { what: 'disparo ' + JSON.stringify(s.shoot(pick(['flechas', 'fuego', 'lanzas']))) };
        if (k === 1) return { what: 'andanada ' + JSON.stringify(s.takeVolley(Math.floor(r() * 12), r() < 0.5)) };
        if (k === 2) return { what: 'embestida ' + s.rammed(r() * 30) };
        return { what: 'agua ' + s.douse() + ' ' + s.burnStep(r() * 5) };
      },
    ],
    [
      'flota',
      () => {
        if (r() < 0.4) {
          // a veces, con los materiales en tu almacén (si caben: no caben en la bodega del gaulo pequeño)
          const need = Goods.space(B.SHIP.NEW.goods);
          if (r() < 0.5 && s.hasWarehouse(here) && s.storedUsed(here) + need <= Buildings.WAREHOUSE.capacity)
            for (const [id, k] of Object.entries(B.SHIP.NEW.goods)) s.warehouses[here][id] = (s.warehouses[here][id] || 0) + k;
          return { what: 'construir barco ' + !!s.buyShip(here) };
        }
        if (r() < 0.3) {
          if (!s.hasWarehouse(here)) s.buyWarehouse(here);
          return { what: 'ampliar puerto ' + s.upgradePort(here) };
        }
        if (r() < 0.3) {
          const f = s.fleet.find(x => x !== s.ship);
          if (!f) return { what: 'ruta: no hay otro barco' };
          if (f.route) return { what: 'parar ruta ' + s.stopRoute(f.id) };
          f.captain = f.captain || { name: 'Hiram', level: 1 + Math.floor(r() * 3), years: 5, look: 1 };
          const cs = CITIES.map(c => c.id)
            .sort(() => r() - 0.5)
            .slice(0, 2 + Math.floor(r() * 3));
          const kinds = ['buy', 'sell', 'load', 'unload'];
          const stops = cs.map(c => ({
            city: c,
            orders: [{ kind: kinds[Math.floor(r() * 4)], good: Goods.ids[Math.floor(r() * Goods.ids.length)], n: Math.floor(r() * 30) }],
          }));
          return { what: 'ruta ' + s.startRoute(f.id, { stops, reserve: Math.floor(r() * 800), cap: Math.floor(r() * 2000) }) };
        }
        const f = s.fleet[Math.floor(r() * s.fleet.length)];
        return { what: 'manejar ' + f.id + ' ' + s.selectShip(f.id) };
      },
    ],
    [
      'reabrir',
      () => {
        s.save();
        clock += 60000 * Math.floor(r() * 120);
        s = new GameState(CITIES, store);
        if (s.voyage) here = s.voyage.from;
      },
    ],
  ];

  for (let step = 0; step < STEPS; step++) {
    const [name, fn] = pick(ACTIONS),
      before = { ...s.cargo };
    const res = fn() || {};
    const bad = check(s);
    if (res.expect && !same(diff(before, s.cargo), res.expect))
      bad.push(`la bodega cambió ${JSON.stringify(diff(before, s.cargo))} y se esperaba ${JSON.stringify(res.expect)}`);
    log.push(
      `${step} ${here} ${name} ${res.what || ''} | bodega ${JSON.stringify(s.cargo)} | misiones ${s.active.map(m => `${m.type[0]}:${m.good}×${m.qty}→${m.to}`).join(' ')}`,
    );
    if (bad.length) return { seed, step, bad, log: log.slice(-8) };
  }
  return null;
}

const fails = new Map();
for (let g = 0; g < GAMES; g++) {
  const f = game(SEED * 100000 + g);
  if (!f) continue;
  const key = f.bad[0].replace(/[0-9.]+/g, 'N');
  if (!fails.has(key)) fails.set(key, { ...f, n: 0 });
  fails.get(key).n++;
}
console.log(`${GAMES} partidas × ${STEPS} pasos: ${fails.size ? fails.size + ' tipos de fallo' : 'sin fallos'}`);
for (const f of fails.values()) {
  console.log(`\n✘ ${f.bad.join(' / ')}  (${f.n} partidas; semilla ${f.seed}, paso ${f.step})`);
  for (const l of f.log) console.log('   ' + l);
}
process.exit(fails.size ? 1 : 0);
