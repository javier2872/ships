// La flota (game/state_fleet.js): comprar barcos, cambiar de barco, sueldos de todos, viajes de
// un barco que no manejas, la carga de un transporte en su barco, guardar y volver a abrir, y
// perder un barco (hundido sin rescate o con un motín).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { SAVE_KEY, sanitize } from '../../src/game/save.js';
import { Crew } from '../../src/game/crew.js';
import { CITIES, fresh, now, memory, withRand, buyNew, shipKit } from './helpers.mjs';
import { GameState } from '../../src/game/state.js';

const S = B.SHIP;
const reopen = s => {
  s.save();
  return new GameState(CITIES, memory({ [SAVE_KEY]: s.storage.data[SAVE_KEY] }));
};

test('flota: un barco nuevo es siempre un gaulo pequeño: monedas, madera, herramientas y telas (+ sus 8 marineros)', () => {
  const s = fresh();
  const hire = B.CREW_MIN * B.HIRE_COST;
  assert.deepEqual(s.newShipPrice(), { coins: 1500, goods: { madera: 20, herramientas: 10, telas: 10 }, hire });
});

test('flota: construir un barco lo deja atracado con 8 marineros nuevos, sin capitán; hasta FLEET_MAX', () => {
  const s = fresh();
  s.money = 1e5;
  shipKit(s);
  const names0 = s.sailors.map(x => x.name);
  const r = s.buyShip('tiro');
  assert.ok(r);
  assert.equal(s.money, 1e5 - 1500 - B.CREW_MIN * B.HIRE_COST);
  for (const id of ['madera', 'herramientas', 'telas']) assert.equal(s.free(id), 0, `${id} sale de la bodega`);
  assert.equal(s.fleet.length, 2);
  assert.equal(s.sel, 0, 'sigues manejando el tuyo');
  assert.deepEqual([r.at, r.pos, r.shipLevel, r.hull, r.captain, r.sailors.length], ['tiro', null, 1, 100, null, 8]);
  assert.notEqual(r.shipName, s.shipName, 'otro nombre');
  assert.ok(
    r.sailors.every(x => !names0.includes(x.name)),
    'marineros con otros nombres',
  );
  for (const c of ['sidon', 'aco', 'berito']) assert.ok(buyNew(s, c)); // en Tiro solo hay 2 amarres
  assert.equal(s.fleet.length, S.FLEET_MAX);
  shipKit(s);
  const p = s.buyShipPlan('sarepta');
  assert.equal(p.ok, false);
  assert.match(p.why, /5 barcos/);
  assert.equal(s.buyShip('sarepta'), null);
  assert.equal(new Set(s.fleet.map(x => x.id)).size, S.FLEET_MAX, 'ids distintos');
  assert.equal(new Set(s.fleet.map(x => x.shipName)).size, S.FLEET_MAX, 'nombres distintos');
  // sin materiales, sin monedas o con deudas, no
  const t = fresh();
  t.money = 1e5;
  assert.match(t.buyShipPlan('tiro').why, /falta madera/);
  shipKit(t);
  t.money = 1000;
  assert.match(t.buyShipPlan('tiro').why, /monedas/);
  t.money = -10;
  assert.match(t.buyShipPlan('tiro').why, /deudas/);
});

test('flota: state.cargo, hull, sailors… son los del barco que manejas; cambiar de barco los cambia', () => {
  const s = fresh();
  s.money = 1e5;
  const r = buyNew(s, 'sidon');
  s.addCargo('trigo', 4);
  s.hull = 60;
  assert.equal(s.selectShip(r.id), true);
  assert.equal(s.ship, r);
  assert.deepEqual(s.cargo, {});
  assert.equal(s.hull, 100);
  assert.equal(s.crew, 8);
  s.addCargo('lana', 2);
  s.selectShip(s.fleet[0].id);
  assert.deepEqual(s.cargo, { trigo: 4 });
  assert.equal(s.hull, 60);
  assert.deepEqual(r.cargo, { lana: 2 });
  assert.equal(
    s.withShip(1, () => s.capacity),
    S.LEVELS[0].capacity,
  );
  assert.equal(s.sel, 0, 'withShip deja el que estaba');
  assert.equal(s.selectShip(999), false);
});

test('flota: los sueldos se pagan por todos los barcos (y cada uno con su capitán)', () => {
  const s = fresh();
  s.money = 1e5;
  const one = s.wagePerPeriod;
  const r = buyNew(s, 'tiro');
  r.captain = { name: 'Hiram', level: 2, years: 9, look: 1 };
  const two = s.withShip(1, () => s.wagePerPeriod);
  assert.equal(two, B.CREW_MIN * B.WAGE * B.PAY_LEVELS[s.payLevel].k + B.CAPTAINS[2].wage);
  assert.equal(s.fleetWagePerPeriod, one + two);
  assert.equal(s.fleetWagePerHour, Math.round(((one + two) * 3600) / B.WAGE_S));
  const m0 = s.money;
  s.advance(B.WAGE_S); // un día de paga
  assert.ok(Math.abs(m0 - s.money - (one + two)) <= 1, `cobra ${m0 - s.money}, sueldos ${one + two}`);
});

test('flota: la moral de un barco fondeado en el mar baja con el tiempo; la de uno atracado, no', () => {
  const s = fresh();
  s.money = 1e5;
  const a = buyNew(s, 'tiro'),
    b = buyNew(s, 'tiro');
  b.at = null;
  b.pos = { x: 1000, y: 1000, h: 0 };
  for (const r of [a, b]) for (const x of r.sailors) x.morale = 80;
  s.advance((B.MORALE.SEA_FREE_MIN + 20) * 60);
  assert.ok(b.sailors[0].morale < 80, `fondeado: ${b.sailors[0].morale}`);
  assert.ok(a.sailors[0].morale >= 80, `atracado: ${a.sailors[0].morale}`);
});

test('flota: un transporte va en su barco: solo ese lo entrega y solo en él la carga está bloqueada', () => {
  const s = fresh();
  s.money = 1e5;
  const m = {
    id: 9001,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 5,
    mins: 30,
    offered: s.t,
    due: 0,
    reward: 100,
    infl: 6,
  };
  s.offers.tiro = [m];
  assert.ok(s.accept('tiro', m.id));
  assert.equal(m.ship, s.ship.id);
  const r = buyNew(s, 'tiro');
  s.selectShip(r.id);
  s.addCargo('purpura', 5);
  assert.equal(s.locked('purpura'), 0, 'en el otro barco no hay nada bloqueado');
  assert.equal(s.canDeliver(m, 'sidon'), false, 'no lo lleva este barco');
  assert.equal(s.missing(m), 5);
  s.selectShip(s.fleet[0].id);
  assert.equal(s.locked('purpura'), 5);
  assert.equal(s.canDeliver(m, 'sidon'), true);
  // si falla, se pierde la carga del barco que la lleva (con un naufragio del otro no)
  s.selectShip(r.id);
  s.loseCargo(' x');
  assert.equal(s.active.length, 1, 'el naufragio del otro barco no hace fallar este transporte');
});

test('flota: el viaje con el capitán de un barco que no manejas acaba y lo deja atracado en el destino', () => {
  const s = fresh();
  s.money = 1e5;
  s.captain = { name: 'Hiram', level: 2, years: 9, look: 1 };
  const m = {
    id: 9100,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 3,
    mins: 40,
    offered: s.t,
    due: 0,
    reward: 90,
    infl: 6,
  };
  s.offers.tiro = [m];
  assert.ok(s.accept('tiro', m.id));
  withRand(0, () => assert.ok(s.startVoyage(m.id, 'tiro')));
  const voyager = s.ship;
  s.buyWarehouse('tiro'); // el barco está de viaje: los materiales salen del almacén
  Object.assign(s.warehouses.tiro, B.SHIP.NEW.goods);
  const r = s.buyShip('tiro');
  s.selectShip(r.id); // manejas el otro mientras tanto
  s.advance(40 * 60);
  assert.equal(voyager.voyage, null);
  assert.equal(voyager.at, 'sidon');
  assert.ok(
    s.log.some(l => l.text.startsWith('Misión cumplida')),
    'cumplió la misión',
  );
  assert.equal(s.active.length, 0);
  assert.equal(s.voyageResult.ship, voyager.id);
  assert.equal(s.ship, r, 'sigues manejando el otro');
});

test('flota: se guarda y se vuelve a abrir (barcos, el que manejas, dónde están); las partidas de antes pasan a ser el primero', () => {
  const s = fresh();
  s.money = 1e5;
  s.addCargo('trigo', 3);
  const r = buyNew(s, 'aco');
  r.at = null;
  r.pos = { x: 4000, y: 5000, h: 1 };
  r.cargo = { lana: 2 };
  s.ship.at = 'tiro';
  s.selectShip(r.id);
  const t = reopen(s);
  assert.equal(t.fleet.length, 2);
  assert.equal(t.ship.id, r.id);
  assert.deepEqual(t.ship.pos, { x: 4000, y: 5000, h: 1 });
  assert.deepEqual(t.cargo, { lana: 2 });
  assert.equal(t.fleet[0].at, 'tiro');
  assert.deepEqual(t.fleet[0].cargo, { trigo: 3 });
  assert.equal(t.nextShipId, r.id + 1);
  // partida de antes de la flota: un barco, el de siempre
  const old = sanitize({ last: now(), money: 500, hull: 70, shipName: 'Elisa', cargo: { sal: 4 }, crew: 9 }, CITIES, now());
  assert.equal(old.fleet.length, 1);
  assert.deepEqual(
    [old.fleet[0].hull, old.fleet[0].shipName, old.fleet[0].cargo.sal, old.fleet[0].sailors.length, old.sel],
    [70, 'Elisa', 4, 9, 0],
  );
  // datos raros: flota vacía o con barcos repetidos
  const raro = sanitize({ last: now(), fleet: [{ id: 3 }, { id: 3, at: 'atlantida', pos: { x: 'a' } }], sel: 7 }, CITIES, now());
  assert.equal(raro.fleet.length, 2);
  assert.notEqual(raro.fleet[0].id, raro.fleet[1].id);
  assert.deepEqual([raro.fleet[1].at, raro.fleet[1].pos, raro.sel], [null, null, 1]);
});

test('flota: hundido sin rescate con más barcos, se pierde del todo y pasas a otro; con rescate, gaulo pequeño', () => {
  const s = fresh();
  s.money = 1e5;
  const r = buyNew(s, 'tiro');
  const first = s.ship.id;
  s.startWreck('sidon');
  const res = s.resolveWreck(false);
  assert.equal(res.removed, true);
  assert.equal(s.fleet.length, 1);
  assert.equal(s.ship, r);
  assert.ok(!s.shipById(first));
  // con rescate no se pierde: gaulo pequeño atracado en el puerto más cercano
  buyNew(s, 'tiro');
  s.startWreck('aco');
  const res2 = s.resolveWreck(true);
  assert.equal(res2.removed, false);
  assert.equal(s.fleet.length, 2);
  assert.equal(s.ship.at, 'aco');
});

test('flota: lo que se pide para un barco que ya no está no le pasa al que manejas (withShipId)', () => {
  const s = fresh();
  s.money = 1e5;
  const gone = buyNew(s, 'tiro');
  s.removeShip(gone.id);
  s.addCargo('armas', 4); // carga especial en el barco que manejas
  assert.equal(
    s.withShipId(gone.id, () => s.addCargo('armas', -4)),
    undefined,
  );
  assert.equal(s.have('armas'), 4, 'tu barco no pierde nada');
  // una misión de contrabando cuyo barco se hundió: al fallar no quita la carga de tu barco
  s.active.push({
    id: 999,
    type: 'transport',
    good: 'armas',
    qty: 4,
    from: 'tiro',
    to: 'sidon',
    due: s.t + 60e3,
    reward: 10,
    ship: gone.id,
    smuggle: true,
  });
  s.failMission(s.active[s.active.length - 1]);
  assert.equal(s.have('armas'), 4);
  // sin id (datos de antes de la flota) sigue siendo el que manejas
  assert.equal(
    s.withShipId(null, () => s.ship.id),
    s.ship.id,
  );
});

test('flota: un motín sin nada que llevarse, con más barcos, se queda con ese barco', () => {
  const s = fresh();
  s.money = 1e5;
  const r = buyNew(s, 'tiro');
  s.selectShip(r.id);
  for (const x of s.sailors) x.morale = 1;
  s.cargo = {};
  s.warehouses = {};
  s.buildings = {};
  s.mutiny();
  assert.equal(s.mutinyResult.shipLost, true);
  assert.equal(s.fleet.length, 1);
  assert.notEqual(s.ship, r);
  assert.ok(Crew);
});

test('grupo: solo te sigue un barco con capitán; despedirlo, mandarlo de viaje o manejarlo lo saca del grupo', () => {
  const s = fresh();
  s.money = 1e5;
  const r = buyNew(s, 'sidon');
  assert.match(s.followBlock(r.id), /capitán/);
  assert.equal(s.setFollow(r.id, true), false);
  assert.match(s.followBlock(s.ship.id), /manejas/);
  r.captain = { name: 'Hiram', level: 2, years: 9, look: 3 };
  assert.equal(s.followBlock(r.id), '');
  assert.ok(s.setFollow(r.id, true));
  assert.deepEqual(s.followers, [r]);
  s.withShipId(r.id, () => s.fireCaptain());
  assert.equal(r.follow, false, 'sin capitán deja el grupo');
  r.captain = { name: 'Hiram', level: 2, years: 9, look: 3 };
  s.setFollow(r.id, true);
  s.selectShip(r.id);
  assert.equal(r.follow, false, 'el que manejas no sigue a nadie');
  assert.deepEqual(s.followers, []);
});

test('grupo: se guarda (y sin capitán no se lee como del grupo)', () => {
  const s = fresh();
  s.money = 1e5;
  const r = buyNew(s, 'sidon'),
    q = buyNew(s, 'aco');
  r.captain = { name: 'Hiram', level: 2, years: 9, look: 3 };
  s.setFollow(r.id, true);
  q.follow = true; // sin capitán: dato raro
  const t = reopen(s);
  assert.deepEqual(
    t.fleet.map(x => x.follow),
    [false, true, false],
  );
});
