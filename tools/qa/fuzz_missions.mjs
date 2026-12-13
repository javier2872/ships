// Pruebas exploratorias de las misiones (fuzzing): miles de partidas con acciones al azar —viajar,
// comprar, vender, aceptar encargos y contrabando, entregar, cargar y descargar del almacén, dejar
// pasar el tiempo, naufragios, piratas, viajes con el capitán, guardar y volver a abrir— y, después
// de cada acción, se comprueba que la partida cuadra (invariantes). Si algo falla, se imprime la
// semilla y los últimos pasos para reproducirlo.
//   node tools/qa/fuzz_missions.mjs [partidas=300] [pasos=250] [semilla=1]
import { GameState } from '../../src/game/state.js';
import { Goods } from '../../src/data/goods.js';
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
function check(s) {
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
  for (const m of s.active) if (m.type === 'transport') need[m.good] = (need[m.good] || 0) + m.qty;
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
    ['naufragio', () => r() < 0.3 && s.shipwreck(here)],
    ['piratas', () => r() < 0.3 && s.loseCargo(' (prueba)')],
    ['abordaje', () => r() < 0.2 && s.board(pick(['lembos', 'hemiolia', 'gran']), Math.floor(r() * 30), pick([null, 'defend', 'attack']))],
    ['rendirse', () => r() < 0.1 && s.surrender()],
    ['destruido', () => r() < 0.05 && s.shipDestroyed()],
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
