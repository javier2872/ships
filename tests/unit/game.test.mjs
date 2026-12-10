// Pruebas unitarias de la lógica del juego (sin navegador): `npm run test:unit` (node:test).
// Usan una partida nueva con un almacenamiento en memoria y un reloj falso que se adelanta a mano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../../src/game/state.js';
import { SAVE_KEY, sanitize } from '../../src/game/save.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { Buildings } from '../../src/data/buildings.js';
import { Missions } from '../../src/game/missions.js';
import { Market } from '../../src/game/market.js';
import { MAP } from '../../src/data/maps/fenicia.js';
import { Goods } from '../../src/data/goods.js';

const CITIES = MAP.cities;
const city = id => CITIES.find(c => c.id === id);
const memory = (data = {}) => ({ data, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; } });
let clock = 1.8e12;
GameState.now = () => clock;
const fresh = (saved) => new GameState(CITIES, memory(saved ? { [SAVE_KEY]: JSON.stringify(saved) } : {}));

test('partida nueva: valores de balance.js', () => {
  const s = fresh();
  assert.equal(s.money, B.START_MONEY);
  assert.equal(s.crew, B.CREW_START);
  assert.equal(s.cargoFree, B.CAPACITY);
  for (const c of CITIES) assert.equal(s.offers[c.id].length, B.OFFERS_PER_CITY);
});

test('comprar: nunca más de lo que cabe, hay o puedes pagar; el dinero no baja de 0', () => {
  const s = fresh(), id = city('tiro').produce[0];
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
  const s = fresh(), need = city('tiro').needs[0];
  s.cargo[need] = 3;
  const m = s.money;
  assert.equal(s.sell('tiro', need, 10), 3);
  assert.ok(s.money > m);
  assert.equal(s.have(need), 0);
  assert.equal(s.sell('tiro', city('tiro').produce[0], 1), 0, 'no compra lo que produce');
});

test('los precios suben al comprar y bajan al vender', () => {
  const mk = new Market(city('tiro')), id = city('tiro').produce[0];
  assert.ok(mk.buyPrice(id, 1) > mk.buyPrice(id, 100));
  assert.ok(mk.costToBuy(id, 5) >= 5 * mk.buyPrice(id));
});

test('edificios: se pagan en ~PAYBACK_H horas a precio base', () => {
  for (const id of Object.keys(MAP.cities.reduce((a, c) => (c.produce.forEach(p => (a[p] = 1)), a), {}))) {
    const b = Buildings.forGood(id), hours = b.cost / (b.perHour * Goods.price(id));
    assert.ok(Math.abs(hours - B.PAYBACK_H) < 0.1, `${id}: se paga en ${hours.toFixed(2)} h`);
    assert.ok(b.perHour > 0 && b.upkeep >= 1 && b.cost > 0, id);
    assert.equal(Buildings.forGood(id), b, 'se calcula una sola vez');
  }
});

test('producción: hasta llenar el almacén, y se para', () => {
  const s = fresh(); s.money = 1e5;
  assert.ok(s.buyWarehouse('tiro'));
  assert.ok(s.build(city('tiro'), 'purpura'));
  s.advance(48 * 3600);
  assert.equal(s.storedUsed('tiro'), B.WAREHOUSE.capacity);
  assert.equal(s.lastReport.tiro.purpura.full, true);
});

test('talleres: sin materias no producen', () => {
  const s = fresh(); s.money = 1e5; s.buyWarehouse('tiro');
  const workshop = city('tiro').produce.find(id => Buildings.forGood(id).inputs.length);
  assert.ok(workshop, 'Tiro tiene un taller');
  s.build(city('tiro'), workshop);
  s.advance(3600);
  assert.equal(s.stored('tiro', workshop), 0);
  assert.ok(s.lastReport.tiro[workshop].short.length > 0);
});

test('sueldos solo jugando; mantenimiento siempre', () => {
  const s = fresh(); s.money = 1e5; s.buyWarehouse('tiro');
  // (las fracciones de moneda se acumulan: puede quedar 1 pendiente para el paso siguiente)
  const m0 = s.money; s.simulate(3600, false);
  assert.ok(Math.abs(m0 - s.money - B.WAREHOUSE.upkeep) <= 1, 'sin jugar: solo mantenimiento');
  const m1 = s.money; s.simulate(3600, true);
  assert.ok(Math.abs(m1 - s.money - (B.WAREHOUSE.upkeep + s.crew * B.WAGE * 3600 / B.WAGE_S)) <= 1);
});

test('misiones: aceptar, plazo en tiempo real y fallo', () => {
  const s = fresh(), m = s.offers.tiro[0];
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
  const s = sanitize({ money: 'x', crew: 1e9, cargo: { trigo: -1, oro: 3, lana: 2.5 }, active: [{ id: 1 }], influence: { tiro: 1e3 } }, CITIES, clock);
  assert.equal(s.money, B.START_MONEY);
  assert.equal(s.crew, B.CREW_MAX);
  assert.deepEqual(s.cargo, { lana: 2 });
  assert.equal(s.active.length, 0);
  assert.equal(s.influence.tiro, 100);
  assert.equal(sanitize(null, CITIES, clock).isNew, true);
});

test('juego cerrado: se simula al abrir (como mucho MAX_AWAY_H)', () => {
  const s = fresh(); s.money = 1e5; s.buyWarehouse('tiro'); s.build(city('tiro'), 'purpura'); s.save();
  const saved = JSON.parse(s.storage.data[SAVE_KEY]);
  clock += 2 * 3600e3;
  const t = new GameState(CITIES, memory({ [SAVE_KEY]: JSON.stringify(saved) }));
  assert.ok(t.away && t.away.made.tiro.purpura > 0);
  clock += 10 * 24 * 3600e3;
  t.save();
  const u = new GameState(CITIES, memory({ [SAVE_KEY]: t.storage.data[SAVE_KEY] }));
  assert.ok(u.away.sec <= B.MAX_AWAY_H * 3600);
});

test('el reloj hacia atrás no hace retroceder la partida', () => {
  const s = fresh(), t0 = s.t;
  clock -= 3600e3; s.update();
  assert.ok(s.t >= t0);
  clock += 3600e3;
});

test('remar: velocidad según los remos (raíz cúbica) y el viento, solo con la vela arriada', async () => {
  const { Ship } = await import('../../src/ship/physics.js');
  const s = new Ship(0, 0);
  const kn = n => { s.oars = n; return s.rowSpeed(0, 0) / 11; };
  assert.ok(Math.abs(kn(20) - B.ROW_MAX_KN) < 1e-9);
  assert.ok(Math.abs(kn(8) - 2.58) < 0.01 && Math.abs(kn(12) - 2.95) < 0.01);
  s.oars = 12;
  assert.ok(s.rowSpeed(1, Math.PI) < s.rowSpeed(0, 0) && s.rowSpeed(1, 0) > s.rowSpeed(0, 0), 'proa frena, popa ayuda');
  s.sailUp = true; assert.equal(s.stroke(), false, 'con la vela izada no se rema');
  s.sailUp = false; assert.equal(s.stroke(), true); assert.equal(s.stroke(), false, 'en mitad de la palada no cuenta');
});
