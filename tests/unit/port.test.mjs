// Amarres por puerto (game/state_port.js): 2 al principio, ampliar a 4 (muelle alargado) y a 5
// (dársena propia) con almacén en la ciudad, el puerto lleno bloquea comprar un barco y los viajes
// del capitán hacia allí, el mantenimiento y el guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { SAVE_KEY, sanitize } from '../../src/game/save.js';
import { CITIES, fresh, memory } from './helpers.mjs';
import { GameState } from '../../src/game/state.js';

const P = B.PORT;

test('puerto: 2 amarres al principio; el barco atracado y los que van de viaje hacia allí los ocupan', () => {
  const s = fresh();
  s.ship.at = 'tiro';
  assert.deepEqual([s.portLevel('tiro'), s.portBerths('tiro'), s.portUsed('tiro'), s.portFree('tiro')], [0, 2, 1, 1]);
  s.money = 1e5;
  assert.ok(s.buyShip('tiro', 1));
  assert.equal(s.portFree('tiro'), 0);
  const p = s.buyShipPlan('tiro', 1);
  assert.equal(p.ok, false);
  assert.match(p.why, /amarre libre en Tiro/);
  // un barco de viaje hacia Sidón ya cuenta allí
  const r = s.buyShip('sidon', 1);
  r.voyage = { id: 1, from: 'aco', to: 'sidon', via: null, start: s.t, end: s.t + 60000, ok: true, dmg: 0 };
  r.at = null;
  assert.equal(s.portUsed('sidon'), 1);
  assert.ok(s.buyShip('sidon', 1));
  assert.equal(s.portFree('sidon'), 0);
});

test('puerto: ampliar hace falta almacén; cuesta monedas y madera (y herramientas la dársena)', () => {
  const s = fresh();
  s.money = 1e5;
  let p = s.portPlan('tiro');
  assert.equal(p.ok, false);
  assert.match(p.why, /almacén en Tiro/);
  assert.ok(s.buyWarehouse('tiro'));
  s.warehouses.tiro.madera = 80;
  s.warehouses.tiro.herramientas = 15;
  p = s.portPlan('tiro');
  assert.deepEqual([p.ok, p.level, p.cost], [true, 1, 2000]);
  const m0 = s.money;
  assert.ok(s.upgradePort('tiro'));
  assert.deepEqual([s.portLevel('tiro'), s.portBerths('tiro'), m0 - s.money, s.warehouses.tiro.madera], [1, 4, 2000, 50]);
  assert.ok(s.upgradePort('tiro'));
  assert.deepEqual(
    [s.portLevel('tiro'), s.portBerths('tiro'), s.warehouses.tiro.madera, s.warehouses.tiro.herramientas],
    [2, 5, undefined, undefined],
  );
  assert.equal(s.portPlan('tiro'), null, 'ya está al máximo');
  assert.equal(s.upgradePort('tiro'), false);
  // con deudas, no
  const t = fresh();
  t.buyWarehouse('tiro');
  t.money = -1;
  assert.match(t.portPlan('tiro').why, /deudas/);
});

test('puerto: el mantenimiento de las ampliaciones se suma al de los almacenes y edificios', () => {
  const s = fresh();
  const u0 = s.upkeep();
  s.ports.tiro = 1;
  s.ports.sidon = 2;
  assert.equal(s.portUpkeep(), P.LEVELS[1].upkeep + P.LEVELS[2].upkeep);
  assert.equal(s.upkeep(), u0 + 8 + 15);
});

test('puerto: el capitán no acepta un viaje que acabe en un puerto tuyo lleno', () => {
  const s = fresh();
  s.money = 1e5;
  s.buyShip('sidon', 1);
  s.buyShip('sidon', 1);
  assert.equal(s.portFree('sidon'), 0);
  assert.match(s.voyageBlock({ to: 'sidon' }, 'tiro') + s.voyageBlock({ to: 'aco' }, 'tiro'), /capitán/);
  s.captain = { name: 'Hiram', level: 2, years: 10, look: 1 };
  assert.equal(s.voyageBlock({ to: 'sidon' }, 'tiro'), 'tu puerto de Sidón está lleno');
  assert.equal(s.voyageBlock({ to: 'aco' }, 'tiro'), '');
});

test('puerto: se guarda y se comprueba al leer (niveles raros fuera)', () => {
  const s = fresh();
  s.ports.tiro = 2;
  s.save();
  const t = new GameState(CITIES, memory({ [SAVE_KEY]: s.storage.data[SAVE_KEY] }));
  assert.equal(t.portLevel('tiro'), 2);
  const o = sanitize({ ports: { tiro: 9, sidon: -1, aco: 'x', roma: 1, toString: 1, berito: 1 } }, CITIES);
  assert.deepEqual(o.ports, { tiro: 2, berito: 1 });
});
