// Pruebas unitarias de la lógica del juego (sin navegador): `npm run test:unit` (node:test).
// Usan una partida nueva con un almacenamiento en memoria y un reloj falso que se adelanta a mano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../../src/game/state.js';
import { SAVE_KEY, BACKUP_KEY, sanitize, serialize } from '../../src/game/save.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { Buildings } from '../../src/data/buildings.js';
import { Missions } from '../../src/game/missions.js';
import { Market } from '../../src/game/market.js';
import { Goods } from '../../src/data/goods.js';

import { CITIES, city, memory, now, tick, elapse, withRand, fresh } from './helpers.mjs';

test('partida nueva: valores de balance.js', () => {
  const s = fresh();
  assert.equal(s.money, B.START_MONEY);
  assert.equal(s.crew, B.CREW_START);
  assert.equal(s.shipLevel, 1); // gaulo pequeño
  assert.equal(s.crewMax, B.CREW_START);
  assert.equal(s.cargoFree, B.SHIP.LEVELS[0].capacity);
  for (const c of CITIES) assert.equal(s.offers[c.id].length, B.OFFERS_PER_CITY);
});

test('comprar: nunca más de lo que cabe, hay o puedes pagar; el dinero no baja de 0', () => {
  const s = fresh(),
    id = city('tiro').produce[0];
  s.money = 50;
  const n = s.buy('tiro', id, 999);
  assert.ok(n >= 0 && s.money >= 0);
  assert.equal(s.buy('tiro', id, 999), 0, 'sin dinero ya no compra');
  assert.equal(s.buy('tiro', 'no-existe', 5), 0);
  assert.equal(s.buy('atlantida', id, 5), 0, 'ciudad que no existe');
  assert.equal(s.buy('tiro', id, -3), 0, 'cantidad negativa');
  assert.equal(s.buy('tiro', id, NaN), 0, 'cantidad no numérica');
});

test('vender solo lo que la ciudad necesita y lo que llevas', () => {
  const s = fresh(),
    need = city('tiro').needs[0];
  s.cargo[need] = 3;
  const m = s.money;
  assert.equal(s.sell('tiro', need, 10), 3);
  assert.ok(s.money > m);
  assert.equal(s.have(need), 0);
  assert.equal(s.sell('tiro', city('tiro').produce[0], 1), 0, 'no compra lo que produce');
});

test('los precios suben al comprar y bajan al vender', () => {
  const mk = new Market(city('tiro')),
    id = city('tiro').produce[0];
  assert.ok(mk.buyPrice(id, 1) > mk.buyPrice(id, 100));
  assert.ok(mk.costToBuy(id, 5) >= 5 * mk.buyPrice(id));
});

test('edificios: se pagan en ~PAYBACK_H horas a precio base', () => {
  for (const id of Object.keys(CITIES.reduce((a, c) => (c.produce.forEach(p => (a[p] = 1)), a), {}))) {
    const b = Buildings.forGood(id),
      hours = b.cost / (b.perHour * Goods.price(id));
    assert.ok(Math.abs(hours - B.PAYBACK_H) < 0.1, `${id}: se paga en ${hours.toFixed(2)} h`);
    assert.ok(b.perHour > 0 && b.upkeep >= 1 && b.cost > 0, id);
    assert.equal(Buildings.forGood(id), b, 'se calcula una sola vez');
  }
});

test('producción: hasta llenar el almacén, y se para', () => {
  const s = fresh();
  s.money = 1e5;
  assert.ok(s.buyWarehouse('tiro'));
  assert.ok(s.build(city('tiro'), 'purpura'));
  s.advance(48 * 3600);
  assert.equal(s.storedUsed('tiro'), B.WAREHOUSE.capacity);
  assert.equal(s.lastReport.tiro.purpura.full, true);
});

test('talleres: sin materias no producen', () => {
  const s = fresh();
  s.money = 1e5;
  s.buyWarehouse('tiro');
  const workshop = city('tiro').produce.find(id => Buildings.forGood(id).inputs.length);
  assert.ok(workshop, 'Tiro tiene un taller');
  s.build(city('tiro'), workshop);
  s.advance(3600);
  assert.equal(s.stored('tiro', workshop), 0);
  assert.ok(s.lastReport.tiro[workshop].short.length > 0);
});

test('sueldos solo jugando; mantenimiento siempre', () => {
  const s = fresh();
  s.money = 1e5;
  s.buyWarehouse('tiro');
  // (las fracciones de moneda se acumulan: puede quedar 1 pendiente para el paso siguiente)
  const m0 = s.money;
  s.simulate(3600, false);
  assert.ok(Math.abs(m0 - s.money - B.WAREHOUSE.upkeep) <= 1, 'sin jugar: solo mantenimiento');
  const m1 = s.money;
  s.simulate(3600, true);
  assert.ok(Math.abs(m1 - s.money - (B.WAREHOUSE.upkeep + (s.crew * B.WAGE * 3600) / B.WAGE_S)) <= 1);
});

test('misiones: aceptar, plazo en tiempo real y fallo', () => {
  const s = fresh(),
    m = s.offers.tiro[0];
  assert.ok(s.accept('tiro', m.id));
  assert.equal(s.left(m), m.mins * 60000);
  s.advance(m.mins * 60 + 1);
  assert.equal(s.active.length, 0);
  assert.match(s.log[0].text, /fallida/);
});

test('misiones: los plazos y premios siguen balance.js', () => {
  assert.equal(Missions.transportMin(0), B.TRANSPORT_MIN[0]);
  assert.equal(Missions.transportMin(1000), B.TRANSPORT_MIN[2]);
  assert.equal(Missions.deliverMin(1000), B.DELIVER_MIN[2]);
  assert.equal(Missions.timeText(12 * 60000), '12 min');
  assert.equal(Missions.timeText(-1), 'se acabó el plazo');
});

test('partida guardada con datos raros: valores por defecto, nada de NaN', () => {
  const s = sanitize(
    { money: 'x', crew: 1e9, cargo: { trigo: -1, oro: 3, lana: 2.5 }, active: [{ id: 1 }], influence: { tiro: 1e3 } },
    CITIES,
    now(),
  );
  assert.equal(s.money, B.START_MONEY);
  assert.equal(s.fleet[0].sailors.length, B.CREW_MAX);
  assert.deepEqual(s.fleet[0].cargo, { lana: 2 });
  assert.equal(s.active.length, 0);
  assert.equal(s.influence.tiro, 100);
  assert.equal(sanitize(null, CITIES, now()).isNew, true);
});

test('juego cerrado o en segundo plano: la partida queda en pausa y no se pierden misiones', () => {
  const s = fresh();
  s.money = 1e5;
  s.buyWarehouse('tiro');
  s.build(city('tiro'), 'purpura');
  const m = s.offers.tiro[0];
  assert.ok(s.accept('tiro', m.id));
  const left = s.left(m),
    money = s.money;
  s.save();
  const saved = JSON.parse(s.storage.data[SAVE_KEY]);
  tick(2 * 3600e3); // dos horas cerrado
  const t = new GameState(CITIES, memory({ [SAVE_KEY]: JSON.stringify(saved) }));
  assert.equal(t.t, saved.last); // sigue a la hora en que se guardó
  assert.equal(t.active.length, 1);
  assert.equal(t.left(t.active[0]), left); // el plazo no ha corrido
  assert.equal(t.stored('tiro', 'purpura'), 0); // ni los edificios han producido
  assert.equal(t.money, money); // ni se ha cobrado el mantenimiento
  // en segundo plano (un salto de más de 3 s con el juego abierto): tampoco cuenta
  tick(30 * 60e3);
  t.update();
  assert.equal(t.t, saved.last);
  assert.equal(t.left(t.active[0]), left);
  // y luego, jugando, el tiempo vuelve a correr
  tick(1000);
  t.update();
  assert.equal(t.t, saved.last + 1000);
});

test('el reloj hacia atrás no hace retroceder la partida', () => {
  const s = fresh(),
    t0 = s.t;
  tick(-3600e3);
  s.update();
  assert.ok(s.t >= t0);
  tick(3600e3);
});

test('tras atrasar el reloj del móvil, la partida sigue corriendo enseguida (no se congela)', () => {
  const s = fresh();
  s.update();
  const t0 = s.t;
  tick(-3600e3); // el reloj del móvil va 1 h hacia atrás
  s.update();
  for (let i = 0; i < 4; i++) {
    tick(500);
    s.update();
  }
  assert.equal(s.t - t0, 2000, 'pasan los 2 s jugados');
  tick(3600e3);
  s.update(); // el reloj vuelve a su hora: ese salto es como volver de segundo plano
  assert.equal(s.t - t0, 2000);
});

test('vela con el viento de proa: con viento fuerte remando se va más rápido (2026-12-21)', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  const s = new Ship(0, 0);
  s.oars = 8; // el gaulo pequeño
  const sail = (w, c) => (Ship.BASE * Ship.sailFactor(w, c)) / Ship.KNOT,
    row = (w, c) => s.rowSpeed(w, Math.acos(c)) / Ship.KNOT;
  assert.equal(Ship.sailFactor(1, 0), 1, 'de través no cambia');
  assert.equal(Ship.sailFactor(1, 1), 2, 'a favor no cambia');
  assert.equal(Ship.sailFactor(1, -0.5), 0.5, 'a 60° de la proa no cambia');
  assert.ok(Math.abs(Ship.sailFactor(0.6, -1) - 0.04) < 1e-9, 'viento máximo de proa junto a la costa: casi parado');
  assert.ok(row(0.6, -1) > 1.8 && sail(0.6, -1) < 0.25, 'junto a la costa: remando ~1,9 nudos, a vela ~0,2');
  assert.ok(row(1, -1) > sail(1, -1) && row(0.4, -1) > sail(0.4, -1), 'con viento de proa moderado o fuerte, remar gana');
});

test('remar: velocidad según los remos (raíz cuadrada) y el viento, solo con la vela arriada', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  const s = new Ship(0, 0);
  const kn = n => {
    s.oars = n;
    return s.rowSpeed(0, 0) / Ship.KNOT; // nudos de verdad (los barcos van SEA_K veces más rápido)
  };
  assert.ok(Math.abs(kn(20) - B.ROW_MAX_KN) < 1e-9);
  assert.ok(Math.abs(kn(8) - 2.21) < 0.01 && Math.abs(kn(12) - 2.71) < 0.01);
  s.oars = 12;
  assert.ok(s.rowSpeed(1, Math.PI) < s.rowSpeed(0, 0) && s.rowSpeed(1, 0) > s.rowSpeed(0, 0), 'proa frena, popa ayuda');
  s.sailUp = true;
  assert.equal(s.stroke(), false, 'con la vela izada no se rema');
  s.sailUp = false;
  assert.equal(s.stroke(), true);
  assert.equal(s.stroke(), false, 'dos toques casi a la vez cuentan como uno');
});

test('remar: cuanto más deprisa se toca, más rápido; remando gira mejor', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  assert.ok(Math.abs(Ship.paceFor(B.STROKE_S) - 1) < 1e-9);
  assert.ok(Math.abs(Ship.paceFor(0.3) - B.ROW_PACE_MAX) < 1e-9);
  assert.ok(Math.abs(Ship.paceFor(5) - B.ROW_PACE_MIN) < 1e-9);
  assert.ok(Ship.paceFor(0.8) > 1 && Ship.paceFor(1.6) < 1);
  const tapEvery = gap => {
    const s = new Ship(0, 0);
    s.sailUp = false;
    for (let i = 0; i < 5; i++) {
      s.t += gap;
      s.strokeT += gap;
      assert.ok(s.stroke(), 'un toque a mitad de la palada también cuenta');
    }
    return s;
  };
  const fast = tapEvery(0.5),
    slow = tapEvery(2);
  assert.ok(Math.abs(fast.pace - B.ROW_PACE_MAX) < 1e-9 && Math.abs(fast.strokeLen - B.STROKE_FAST_S) < 1e-9);
  assert.ok(Math.abs(slow.pace - B.ROW_PACE_MIN) < 1e-9);
  // remando gira a ROW_TURN; sin remar, con la vela arriada, más despacio
  const turn = rowing => {
    const s = new Ship(0, 0);
    Object.assign(s, { sailUp: false, reef: 0.12, rowK: 1, desired: 1.5, h: 0, strokeT: rowing ? 0 : Infinity });
    s.helm(0.1);
    return s.h / 0.1;
  };
  assert.ok(Math.abs(turn(true) - B.ROW_TURN) < 1e-6 && turn(false) < B.ROW_TURN);
});

// ---------------------------------------------------------------- transportes: carga bloqueada y deuda
const transport = (s, qty = 5, good = 'purpura') => {
  const m = { id: 9001, type: 'transport', from: 'tiro', to: 'sidon', good, qty, mins: 15, offered: s.t, due: 0, reward: 100, infl: 6 };
  s.offers.tiro = [m];
  assert.ok(s.accept('tiro', m.id));
  return m;
};

test('transporte: la carga va bloqueada (no se vende, no se descarga, no sirve para otras misiones)', () => {
  const s = fresh(),
    m = transport(s);
  s.addCargo('purpura', 2);
  assert.equal(s.locked('purpura'), 5);
  assert.equal(s.free('purpura'), 2);
  assert.equal(s.maxSell('aczib', 'purpura'), 2); // Aczib necesita púrpura
  s.warehouses.aczib = {};
  assert.equal(s.maxToWarehouse('aczib', 'purpura'), 2);
  const d = {
    id: 9002,
    type: 'deliver',
    from: 'aczib',
    to: 'aczib',
    good: 'purpura',
    qty: 5,
    mins: 30,
    offered: s.t,
    due: s.t + 1e6,
    reward: 270,
    infl: 7,
  };
  s.active.push(d);
  assert.equal(s.canDeliver(d, 'aczib'), false); // la carga del transporte no cuenta
  assert.equal(s.missing(d), 3);
  assert.ok(s.canDeliver(m, 'sidon')); // el transporte sí se entrega con ella
  assert.ok(s.deliver(m.id, 'sidon'));
  assert.equal(s.have('purpura'), 2);
  assert.equal(s.locked('purpura'), 0);
});

test('transporte fallido: deuda de 2 × precio base, la carga queda libre y baja la influencia', () => {
  const s = fresh();
  s.influence.tiro = 20;
  const m = transport(s),
    money = s.money;
  s.advance(m.mins * 60 + 1);
  const debt = m.qty * Goods.price('purpura') * B.TRANSPORT_DEBT_K;
  assert.equal(Missions.debt(m), debt);
  assert.equal(s.influenceAt('tiro'), 20 - B.FAIL_INFLUENCE);
  assert.equal(s.free('purpura'), 5); // ya es tuya
  const wages = (s.crew * B.WAGE * (m.mins * 60 + 1)) / B.WAGE_S; // los sueldos de ese rato
  assert.ok(money - s.money >= debt && money - s.money <= debt + wages + 1, `${money - s.money}`);
  assert.match(s.log[0].text, new RegExp(`debes ${debt} monedas`));
  // robar no compensa: vender la carga da menos que la deuda
  assert.ok(s.valueToSell('aczib', 'purpura', 5) < debt);
});

test('deuda: las monedas quedan en negativo, los sueldos no la perdonan y se guarda', () => {
  const st = fresh();
  st.money = 0;
  transport(st);
  st.advance(20 * 60);
  assert.ok(st.money < 0);
  const before = st.money;
  st.simulate(3600, true); // sueldos: no se perdona ni se suma
  assert.equal(st.money, before);
  assert.equal(st.buy('tiro', 'purpura', 1), 0); // con deuda no se compra
  const saved = JSON.parse(st.storage.getItem(SAVE_KEY));
  assert.equal(saved.money, before);
  assert.equal(sanitize(saved, CITIES, now()).money, before);
});

// ---------------------------------------------------------------- marineros y armas
test('marineros: contratar y despedir con límites; las armas que sobran se revenden a mitad', () => {
  const s = fresh();
  s.money = 10000;
  assert.equal(s.hire(), false, 'el gaulo pequeño no tiene más bancos');
  s.shipLevel = 4; // gran gaulo
  while (s.hire());
  assert.equal(s.crew, B.CREW_MAX);
  assert.equal(s.money, 10000 - (B.CREW_MAX - B.CREW_START) * B.HIRE_COST);
  while (s.buyWeapon('lanzas'));
  assert.equal(s.weapons.lanzas, B.CREW_MAX);
  const m = s.money;
  assert.ok(s.fire());
  assert.equal(s.weapons.lanzas, B.CREW_MAX - 1);
  assert.equal(s.money, m + Math.floor(B.WEAPONS.lanzas.price / 2));
  while (s.fire());
  assert.equal(s.crew, B.CREW_MIN);
  assert.equal(s.sellWeapon('nada'), false);
  s.money = 0;
  assert.equal(s.hire(), false);
});

// ---------------------------------------------------------------- partida guardada: copia de seguridad
test('guardado: si la partida está dañada se recupera la anterior; si no se puede guardar, se avisa', () => {
  const s = fresh();
  s.money = 777;
  s.changed();
  s.money = 778;
  s.changed();
  const store = s.storage;
  assert.equal(JSON.parse(store.getItem(BACKUP_KEY)).money, 777);
  store.setItem(SAVE_KEY, '{roto'); // escritura a medias
  const r = new GameState(CITIES, store);
  assert.equal(r.money, 777); // la copia: el guardado bueno anterior
  const full = {
    getItem: () => null,
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  const f = new GameState(CITIES, full);
  f.changed();
  assert.ok(f.saveError > 0);
});

test('producción: lo que no se puede hacer por falta de sitio no se pierde (máx. 1 a medio hacer)', () => {
  const s = fresh(),
    c = CITIES.find(c => c.produce.some(id => Goods.isRaw(id))),
    id = c.produce.find(g => Goods.isRaw(g));
  const units = Math.floor(Buildings.WAREHOUSE.capacity / Goods.size(id)); // las que caben en todo el almacén
  s.warehouses[c.id] = { [id]: units - 1 };
  s.buildings[c.id] = { [id]: 3 };
  s.produce(3600);
  assert.equal(s.stored(c.id, id), units);
  assert.ok(s.prog[c.id][id] <= 1);
});

test('remar cansa: despacio al ritmo rápido, descanso activo, y agotados no reman hasta recuperarse', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  // un toque cada `gap` s durante `secs` s (con la recuperación de cada instante)
  const row = (s, gap, secs) => {
    let ok = 0;
    for (let t = 0; t < secs; t += gap) {
      for (let k = 0; k < 10; k++) {
        s.t += gap / 10;
        s.strokeT += gap / 10;
        s.rest(gap / 10);
      }
      if (s.stroke()) ok++;
    }
    return ok;
  };
  const fresh = () => Object.assign(new Ship(0, 0), { sailUp: false });
  const a = fresh();
  row(a, 0.5, 5); // 10 paladas rápidas
  assert.ok(a.energy > 0.7 && a.energy < 0.92, `10 paladas rápidas bajan la barra un poco: ${a.energy}`);
  const b = fresh();
  b.energy = 0.5;
  row(b, 1.2, 12);
  assert.ok(b.energy > 0.6, `a ritmo normal se recuperan remando (descanso activo): ${b.energy}`);
  const c = fresh();
  row(c, 0.5, 40);
  assert.ok(c.exhausted, 'remando muy deprisa acaban agotados');
  const before = c.strokeT;
  assert.equal(c.stroke(), false, 'agotados, los toques no reman');
  assert.equal(c.strokeT, before);
  c.strokeT += 2;
  c.rest(2);
  c.rest(2);
  assert.ok(!c.exhausted && c.energy >= B.ROW_EXHAUSTED_RESUME, 'tras unos segundos parados vuelven a remar');
  assert.ok(Math.abs(fresh().strength - 1) < 1e-9 && Math.abs(Object.assign(fresh(), { energy: 0 }).strength - B.ROW_TIRED_MIN) < 1e-9);
});

test('timón: con la vela izada gira menos que remando', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  const s = new Ship(0, 0);
  Object.assign(s, { sailUp: true, reef: 1, v: Ship.BASE * 2, desired: 1.5, h: 0, strokeT: Infinity });
  s.helm(0.1);
  assert.ok(Math.abs(s.h / 0.1 - B.SAIL_TURN_MAX) < 1e-6 && B.SAIL_TURN_MAX < B.ROW_TURN);
});

// ---------------------------------------------------------------- casco: daños, naufragio y dársena
test('casco: los daños bajan la vida, se guarda y un casco dañado frena', async () => {
  const { Hull } = await import('../../src/ship/hull.js');
  const s = fresh();
  assert.equal(s.hull, B.HULL_MAX);
  assert.equal(s.damageHull(30.4), false);
  assert.ok(Math.abs(s.hull - 69.6) < 1e-9);
  const saved = JSON.parse(s.storage.getItem(SAVE_KEY));
  assert.ok(Math.abs(saved.fleet[0].hull - 69.6) < 1e-9);
  const withHull = hull => sanitize({ ...saved, fleet: [{ ...saved.fleet[0], hull }] }, CITIES, now()).fleet[0].hull;
  assert.equal(withHull('x'), B.HULL_MAX);
  assert.equal(withHull(-5), 1);
  // cuanto más dañado, más lento, poco a poco (pedido por Javier el 2026-12-26; antes, dos escalones)
  assert.deepEqual([100, 80, 40, 10, 0, 120, -5].map(Hull.speedFactor), [1, 0.9, 0.7, 0.55, 0.5, 1, 0.5]);
  assert.equal(s.damageHull(100), true, 'a 0 se hunde');
});

test('hundimiento: el rescate cuesta el 6,7 % de tus monedas (mín. 50) y salva a la tripulación; sin él, 8 nuevos', () => {
  const s = fresh();
  s.money = 3000;
  assert.equal(s.rescueCost, 200, '200 si tienes 3.000');
  s.money = 450;
  assert.equal(s.rescueCost, 50, 'como mínimo 50');
  assert.equal(s.canRescue, true);
  s.money = 49;
  assert.equal(s.canRescue, false, 'sin 50 monedas no hay rescate');
  // con rescate: pierdes barco y carga (los transportes fallan con su deuda), conservas capitán y los más leales
  const r = fresh();
  r.money = 3000;
  r.shipLevel = 3;
  r.crew = 15;
  r.sailors.forEach((x, i) => (x.morale = i * 5)); // los últimos, los más contentos
  const best = r.sailors.slice(-8).map(x => x.name);
  r.captain = { name: 'Hiram', level: 2, years: 9, look: 1 };
  r.addCargo('trigo', 7);
  const m = transport(r),
    debt = Missions.debt(m);
  Object.assign(r, { arrows: 50, fireArrows: 20, defenses: { escudos: true, pieles: true, plomo: true } });
  r.weapons.lanzas = 9;
  r.startWreck('sidon', true);
  assert.deepEqual(r.wreck, { city: 'sidon', fire: true });
  assert.equal(r.hull, 0);
  const res = r.resolveWreck(true);
  assert.deepEqual(res, { rescued: true, cost: 200, city: 'sidon', lost: 7, removed: false });
  assert.equal(r.money, 3000 - 200 - debt);
  assert.equal(r.wreck, null);
  assert.equal(r.shipLevel, 1);
  assert.equal(r.hull, B.HULL_MAX);
  assert.equal(r.crew, 8);
  assert.deepEqual(r.sailors.map(x => x.name).sort(), best.sort(), 'se quedan los más leales');
  assert.equal(r.captain.name, 'Hiram');
  assert.equal(r.cargoUsed, 0);
  assert.equal(r.active.length, 0);
  assert.deepEqual([r.arrows, r.fireArrows, r.weapons.lanzas], [0, 0, 0]);
  assert.deepEqual(r.defenses, { escudos: false, pieles: false, plomo: false });
  // sin rescate: 8 marineros nuevos y sin capitán; las monedas no se tocan
  const n = fresh();
  n.money = 3000;
  n.captain = { name: 'Hiram', level: 2, years: 9, look: 1 };
  for (const x of n.sailors) x.morale = 10; // los de antes, descontentos
  n.startWreck('aco');
  const res2 = n.resolveWreck(false);
  assert.deepEqual(res2, { rescued: false, cost: 0, city: 'aco', lost: 8, removed: false });
  assert.equal(n.money, 3000);
  assert.equal(n.captain, null);
  assert.equal(n.crew, 8);
  assert.ok(
    n.sailors.every(x => x.morale === B.MORALE.START),
    'marineros nuevos',
  );
  // sin monedas para el rescate, pedirlo no sirve: como sin rescate
  const p = fresh();
  p.money = 10;
  p.startWreck('tiro');
  assert.equal(p.resolveWreck(true).rescued, false);
  assert.equal(p.money, 10);
  assert.equal(p.resolveWreck(true), null, 'ya resuelto');
});

test('hundimiento: si cierras el juego sin decidir el rescate, la pregunta sigue al volver', () => {
  const s = fresh();
  s.startWreck('berito', false);
  const saved = sanitize(JSON.parse(JSON.stringify(serialize(s))), CITIES, s.t);
  assert.deepEqual(saved.fleet[0].wreck, { city: 'berito', fire: false });
  assert.equal(sanitize({ last: s.t, wreck: { city: 'atlantida' } }, CITIES, s.t).fleet[0].wreck, null, 'ciudad rara: nada');
});

test('dársena: la madera sale de la bodega, luego del almacén y luego del mercado (si la ciudad la produce)', () => {
  const s = fresh();
  s.hull = 40; // faltan 60 puntos = 6 maderas
  const tiro = s.repairPlan('tiro');
  assert.equal(tiro.ok, false, 'Tiro no vende madera y no llevas');
  assert.match(tiro.why, /madera/);
  s.addCargo('madera', 2);
  s.warehouses.tiro = { madera: 1 };
  const p = s.repairPlan('tiro');
  assert.deepEqual([p.points, p.wood.cargo, p.wood.warehouse, p.wood.buy], [30, 2, 1, 0]);
  assert.equal(p.cost, Math.ceil(30 * B.REPAIR_COINS));
  const money = s.money;
  assert.equal(s.repair('tiro', 100), 30);
  assert.equal(s.hull, 70);
  assert.equal(s.have('madera'), 0);
  assert.equal(s.money, money - p.cost);
  // Berito produce madera: se compra lo que falta
  const stock = s.markets.berito.stock('madera');
  const q = s.repairPlan('berito');
  assert.deepEqual([q.points, q.wood.buy], [30, 3]);
  assert.equal(q.cost, q.buyCost + Math.ceil(30 * B.REPAIR_COINS));
  assert.equal(s.repair('berito'), 30);
  assert.equal(s.hull, 100);
  assert.equal(s.markets.berito.stock('madera'), stock - 3);
  assert.equal(s.repairPlan('berito').ok, false, 'casco perfecto');
  s.hull = 50;
  s.money = 5;
  assert.match(s.repairPlan('berito').why, /monedas/);
});

// ---------------------------------------------------------------- tripulación: moral, capitán y paga
test('marineros: cada uno con su nombre y su cara; se despide al más descontento', () => {
  const s = fresh();
  assert.equal(s.sailors.length, B.CREW_START);
  assert.equal(new Set(s.sailors.map(m => m.name)).size, B.CREW_START); // sin nombres repetidos
  s.shipLevel = 2;
  s.crew = 12;
  assert.ok(new Set(s.sailors.map(m => m.look)).size > 1);
  for (const m of s.sailors)
    for (const k of ['cap', 'sea', 'pay']) assert.ok(m.sens[k] >= B.MORALE.SENS[0] && m.sens[k] <= B.MORALE.SENS[1]);
  s.sailors[3].morale = 5;
  const name = s.sailors[3].name;
  assert.ok(s.fire());
  assert.ok(!s.sailors.some(m => m.name === name));
  s.money = 1000;
  assert.ok(s.hire());
  assert.equal(s.sailors.at(-1).morale, B.MORALE.START);
});

test('moral: baja tras mucho rato en el mar, se recupera en puerto y el capitán frena la bajada', () => {
  const s = fresh(),
    lose = (lvl, min) => {
      const t = fresh();
      t.captain = lvl ? { name: 'X', level: lvl, years: 5, look: 1 } : null;
      for (const m of t.sailors) Object.assign(m, { morale: 70, sens: { cap: 1, sea: 1, pay: 1 } });
      t.setAtSea(true);
      t.advance(min * 60);
      return 70 - t.sailors[0].morale;
    };
  assert.ok(lose(0, B.MORALE.SEA_FREE_MIN) < 0.01); // los primeros minutos no cuentan
  const none = lose(0, B.MORALE.SEA_FREE_MIN + 20);
  assert.ok(Math.abs(none - 20 * B.MORALE.SEA_DROP_PER_MIN) < 0.2, none);
  assert.ok(Math.abs(lose(3, B.MORALE.SEA_FREE_MIN + 20) - none * (1 - B.CAPTAINS[3].calm)) < 0.2);
  // en puerto se recupera hasta el tope (sin capitán, 80)
  for (const m of s.sailors) m.morale = 30;
  s.setAtSea(false);
  s.advance(3600);
  assert.ok(s.sailors.every(m => Math.abs(m.morale - B.CAPTAINS[0].max) < 0.01));
  // y al atracar se acaba el tiempo seguido en el mar
  s.seaS = 999;
  s.arrive();
  assert.equal(s.seaS, 0);
});

test('paga: cambia los sueldos y la moral; una paga sin cobrar la baja de golpe', () => {
  const s = fresh();
  const base = s.wagePerHour;
  s.setPay('generosa');
  assert.equal(s.wagePerHour, Math.round(base * B.PAY_LEVELS.generosa.k));
  for (const m of s.sailors) Object.assign(m, { morale: 50, sens: { cap: 1, sea: 1, pay: 1 } });
  s.setAtSea(true);
  s.advance(600); // 10 min: menos de los libres en el mar
  assert.ok(s.sailors[0].morale > 50);
  s.setPay('baja');
  s.money = 0;
  const before = s.sailors[0].morale;
  s.advance(B.WAGE_S);
  assert.equal(s.unpaidCount, 1);
  assert.ok(before - s.sailors[0].morale >= B.MORALE.UNPAID - 0.5);
});

test('capitán: 3 candidatos por ciudad (uno de cada nivel); contratar cobra y sube los sueldos', () => {
  const s = fresh(),
    offers = s.captainOffers('tiro');
  assert.deepEqual(
    offers.map(c => c.level),
    [1, 2, 3],
  );
  const w0 = s.wagePerPeriod,
    m0 = s.money;
  assert.ok(s.hireCaptain('tiro', 2));
  assert.equal(s.money, m0 - B.CAPTAINS[2].hire);
  assert.equal(s.wagePerPeriod, w0 + B.CAPTAINS[2].wage);
  assert.equal(s.hireCaptain('tiro', 3), false); // ya tienes uno
  assert.ok(s.fireCaptain());
  assert.equal(s.captain, null);
});

test('deserción: al atracar, los muy descontentos se van (nunca por debajo del mínimo); el maestro lo evita', () => {
  withRand(0, () => {
    const s = fresh();
    s.weapons.lanzas = s.crew;
    for (const m of s.sailors) m.morale = 10;
    const gone = s.arrive();
    assert.equal(gone.length, B.CREW_START - B.CREW_MIN);
    assert.equal(s.crew, B.CREW_MIN);
    assert.equal(s.weapons.lanzas, B.CREW_MIN); // se llevan sus armas
    const t = fresh();
    t.captain = { name: 'X', level: 3, years: 25, look: 1 };
    for (const m of t.sailors) m.morale = 10;
    assert.equal(t.arrive().length, 0);
  });
});

test('guardado: los marineros, el capitán y la paga se guardan; una partida vieja recibe marineros nuevos', () => {
  const s = fresh();
  s.sailors[0].morale = 33;
  s.captain = { name: 'Hannón', level: 2, years: 10, look: 5 };
  s.setPay('baja');
  const again = new GameState(CITIES, s.storage);
  assert.equal(again.sailors[0].morale, 33);
  assert.equal(again.sailors[0].name, s.sailors[0].name);
  assert.equal(again.captain.name, 'Hannón');
  assert.equal(again.payLevel, 'baja');
  const old = fresh({ last: now(), crew: 15, money: 10 });
  assert.equal(old.crew, 15);
  assert.ok(old.sailors.every(m => m.morale === B.MORALE.START));
  const bad = fresh({ last: now(), sailors: [{ name: 3 }, null], captain: { level: 9 }, payLevel: 'toString' });
  assert.equal(bad.crew, B.CREW_START);
  assert.equal(bad.captain, null);
  assert.equal(bad.payLevel, 'normal');
});

test('capitán: con más experiencia el casco se daña menos', () => {
  const dmg = lvl => {
    const s = fresh();
    s.captain = lvl ? { name: 'X', level: lvl, years: 5, look: 1 } : null;
    s.damageHull(20);
    return B.HULL_MAX - s.hull;
  };
  assert.equal(dmg(0), 20);
  for (const l of [1, 2, 3]) assert.ok(Math.abs(dmg(l) - 20 * B.CAPTAINS[l].hull) < 1e-9, l);
  assert.ok(dmg(1) > dmg(2) && dmg(2) > dmg(3));
});

// ---------------------------------------------------------------- viajes con el capitán
const mission = (s, o) => {
  const m = {
    id: 900,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 5,
    reward: 100,
    infl: 6,
    mins: 40,
    offered: s.t,
    due: s.t + 40 * 60000,
    ...o,
  };
  s.active.push(m);
  if (m.type === 'transport') s.addCargo(m.good, m.qty);
  return m;
};
const withCaptain = (s, level) => (s.captain = { name: 'Mattan', level, years: 10, look: 1 });

test('capitán: qué misiones acepta según su experiencia', () => {
  const s = fresh();
  assert.equal(s.voyagePlan(mission(s).id, 'tiro').ok, false); // sin capitán
  withCaptain(s, 1);
  assert.ok(s.voyagePlan(900, 'tiro').ok); // aprendiz: transportes
  s.active = [];
  s.cargo = {};
  mission(s, { type: 'deliver', good: 'trigo', to: 'sidon' });
  assert.match(s.voyagePlan(900, 'tiro').why, /aprendiz/);
  withCaptain(s, 2);
  assert.match(s.voyagePlan(900, 'tiro').why, /faltan 5 de trigo en el barco o en tu almacén/); // sin la carga no acepta
  s.addCargo('trigo', 5);
  assert.ok(s.voyagePlan(900, 'tiro').ok); // veterano: con la carga en la bodega
  s.cargo = {};
  withCaptain(s, 3);
  assert.equal(s.voyagePlan(900, 'tiro').ok, false); // el maestro tampoco la compra
  s.buyWarehouse('tiro');
  s.warehouses.tiro.trigo = 3;
  s.addCargo('trigo', 2);
  const p = s.voyagePlan(900, 'tiro'); // 2 en el barco + 3 en el almacén
  assert.ok(p.ok && p.load === 3, JSON.stringify(p));
  s.cargo = { trigo: 5 };
  s.warehouses.tiro = {};
  assert.equal(s.voyagePlan(900, 'sidon').ok, false); // ya en el destino
  s.active[0].due = s.t + 60000;
  assert.match(s.voyagePlan(900, 'tiro').why, /a tiempo/);
});

test('viaje con el capitán: tarda según la distancia y la experiencia; al llegar cumple la misión', () => {
  withRand(0, () => {
    const s = fresh();
    withCaptain(s, 2);
    const m = mission(s),
      km = Missions.km(city('tiro'), city('sidon'));
    const mins = Math.ceil((B.VOYAGE.BASE_MIN + km / B.VOYAGE.KM_PER_MIN) * B.VOYAGE.SPEED[2]);
    const money = s.money;
    assert.ok(s.startVoyage(m.id, 'tiro'));
    assert.equal(s.voyage.end - s.voyage.start, mins * 60000);
    // con el barco fuera no se comercia ni se carga
    assert.equal(s.maxBuy('tiro', 'purpura'), 0);
    assert.equal(s.fireCaptain(), false);
    assert.equal(s.startVoyage(m.id, 'tiro'), false);
    s.advance(mins * 60 - 30);
    assert.ok(s.voyage);
    const before = s.money;
    s.advance(60);
    assert.equal(s.voyage, null);
    assert.ok(s.money - before > m.reward - 20, [before, s.money]); // premio (menos el sueldo de ese minuto)
    assert.ok(s.money > money);
    assert.equal(s.have('purpura'), 0);
    assert.equal(s.active.length, 0);
    assert.equal(s.voyageResult.to, 'sidon');
    assert.ok(s.voyageResult.ok);
  });
});

test('viaje con el capitán: si sale mal, la misión falla y el casco vuelve dañado (con su rebaja)', () => {
  withRand(0.999, () => {
    const s = fresh();
    withCaptain(s, 1);
    const m = mission(s);
    assert.ok(s.startVoyage(m.id, 'tiro'));
    s.advance((s.voyage.end - s.t) / 1000 + 1);
    assert.equal(s.active.length, 0);
    assert.ok(s.money < B.START_MONEY); // deuda del transporte
    assert.ok(Math.abs(B.HULL_MAX - s.hull - B.VOYAGE.FAIL_DAMAGE * B.CAPTAINS[1].hull) < 1e-9);
    assert.equal(s.voyageResult.ok, false);
  });
});

test('viaje con el capitán: sube la carga del almacén; se guarda y acaba con el juego cerrado', () => {
  withRand(0, () => {
    const s = fresh();
    withCaptain(s, 3);
    const m = mission(s, { type: 'deliver', good: 'trigo', to: 'sidon' });
    s.buyWarehouse('tiro');
    s.warehouses.tiro.trigo = 7;
    const money = s.money;
    assert.ok(s.startVoyage(m.id, 'tiro'));
    assert.equal(s.money, money); // no compra nada
    assert.equal(s.have('trigo'), 5);
    assert.equal(s.stored('tiro', 'trigo'), 2);
    s.save();
    const again = new GameState(CITIES, s.storage);
    assert.deepEqual(again.voyage, s.voyage);
    tick(s.voyage.end - s.t + 120000); // con el juego cerrado el viaje no avanza
    const later = new GameState(CITIES, s.storage);
    assert.deepEqual(later.voyage, s.voyage);
    elapse(later, later.voyage.end - later.t + 120000); // el tiempo de juego, sí
    assert.equal(later.voyage, null);
    assert.equal(later.voyageResult.to, 'sidon');
    assert.equal(later.active.length, 0);
    assert.ok(later.log.some(l => l.text.startsWith('Misión cumplida')));
    const bad = fresh({ last: now(), voyage: { id: 5, from: 'tiro', to: 'atlantida', start: 0, end: 1, ok: true, dmg: 1 } });
    assert.equal(bad.voyage, null);
  });
});

test('vela: la verga gira la mitad del ángulo del viento, hasta 60°, sin saltos de banda', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  const deg = r => Math.round((r * 180) / Math.PI);
  const at = d => deg(Ship.yardFor((d * Math.PI) / 180)); // en grados redondeados (−22,5 → −22)
  assert.deepEqual([0, 45, 90, 120, 150, -45, -90].map(at), [0, 23, 45, 60, 60, -22, -45]);
  // la verga va cambiando poco a poco: de 0° a 179° nunca salta más de medio grado por grado
  for (let d = 0; d < 179; d++) assert.ok(Math.abs(at(d + 1) - at(d)) <= 1, `salto en ${d}°`);
  // con el viento de proa se queda del lado en que estaba (no cambia de banda con cada racha)
  const ahead = (178 * Math.PI) / 180;
  assert.ok(Ship.yardFor(-ahead, 1) > 0, 'verga a babor sigue a babor');
  assert.ok(Ship.yardFor(ahead, -1) < 0, 'verga a estribor sigue a estribor');
  // en el barco: con viento de través (90°) la verga llega a ~45° y no al tope
  const s = new Ship(0, 0);
  Object.assign(s, { sailUp: true });
  for (let i = 0; i < 200; i++) s.trimSail(0.05, { s: 1, dir: 0 }, Math.PI / 2, 0);
  assert.equal(deg(s.yard), 45);
});

test('casco: en un arrecife o un bajo, parado no se daña (aunque lleve la vela izada); en marcha, según la velocidad', async () => {
  const { Hull } = await import('../../src/ship/hull.js');
  const { Ship } = await import('../../src/ship/physics.js');
  for (const zone of ['reef', 'bank']) {
    const land = { hazards: { zoneAt: () => zone }, seaDist: () => 999 };
    const ship = v => ({ mode: 'sail', v, x: 0, y: 0, fwd: [1, 0], len: 1, sailUp: true });
    const still = Hull.step(1, ship(0), land, false, 0);
    assert.equal(still.zone, zone);
    assert.equal(still.damage, 0, `${zone}: parado, sin daño`);
    const dps = zone === 'reef' ? B.REEF_DPS : B.BANK_DPS;
    const half = Hull.step(1, ship(Ship.BASE / 2), land, false, 0);
    assert.ok(Math.abs(half.damage - dps * 0.5) < 1e-9, `${zone}: a media velocidad, la mitad (${half.damage})`);
    const full = Hull.step(2, ship(Ship.BASE), land, false, 0);
    assert.ok(Math.abs(full.damage - dps * 2) < 1e-9, `${zone}: a velocidad normal, ${dps}/s`);
  }
});
