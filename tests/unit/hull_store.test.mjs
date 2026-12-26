// Casco en cada fotograma (ship/hull.js) con una costa de mentira, y mover mercancía entre el
// barco y tu almacén (state_production.js), con sus límites, en números exactos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Hull } from '../../src/ship/hull.js';
import { Ship } from '../../src/ship/physics.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { Goods } from '../../src/data/goods.js';
import { fresh } from './helpers.mjs';

// costa de mentira: zone = lo que hay bajo el barco (null, 'reef', 'bank'); sea = distancia al mar
const land = (zone = null, sea = 1000) => ({ hazards: { zoneAt: () => zone }, seaDist: () => sea });
const ship = (v = Ship.BASE) => Object.assign(new Ship(0, 0), { v });

test('casco: choque con su pausa, arrecife, bajo de arena, roce con la orilla y parado sin daño', () => {
  const s = ship();
  const hit = Hull.step(0.1, s, land(), true, Ship.BASE);
  assert.ok(Math.abs(hit.damage - (B.HIT_DAMAGE[0] + B.HIT_DAMAGE[1])) < 1e-9, 'choque a velocidad normal');
  assert.equal(Hull.step(0.1, s, land(), true, Ship.BASE).damage, 0, 'durante la pausa tras un choque no vuelve a dañar');
  assert.equal(Hull.step(0.1, ship(), land(), true, B.HIT_MIN_SPEED / 2).damage, 0, 'casi parado, el choque no daña');
  const reef = Hull.step(1, ship(), land('reef'), false, 0),
    bank = Hull.step(1, ship(), land('bank'), false, 0);
  assert.deepEqual([reef.zone, reef.slow], ['reef', B.REEF_SLOW]);
  assert.ok(Math.abs(reef.damage - B.REEF_DPS) < 1e-9);
  assert.deepEqual([bank.zone, bank.slow], ['bank', B.BANK_SLOW]);
  assert.ok(Math.abs(bank.damage - B.BANK_DPS) < 1e-9);
  const scrape = Hull.step(1, ship(), land(null, B.SCRAPE_DIST - 1), false, 0);
  assert.equal(scrape.scraping, true);
  assert.ok(Math.abs(scrape.damage - B.SCRAPE_DPS) < 1e-9);
  assert.equal(Hull.step(1, ship(0), land('reef'), false, 0).damage, 0, 'parado sobre el arrecife no se daña');
  const docking = Object.assign(ship(), { mode: 'docking' });
  assert.equal(Hull.step(1, docking, land('reef'), true, Ship.BASE).damage, 0, 'atracando no se daña');
  const f = [100, 99, 75, 50, 25, 1].map(Hull.speedFactor); // un poco más lento con cada punto que pierde
  for (let i = 1; i < f.length; i++) assert.ok(f[i] < f[i - 1], `${f[i]} < ${f[i - 1]}`);
});

test('almacén: cargar y descargar el barco con sus límites (espacio, carga bloqueada y viaje)', () => {
  const s = fresh();
  s.money = 5000;
  assert.equal(s.maxToWarehouse('tiro', 'sal'), 0, 'sin almacén no se descarga');
  assert.equal(s.buyWarehouse('tiro'), true);
  assert.equal(s.buyWarehouse('tiro'), false, 'solo uno por ciudad');
  s.cargo = { sal: 10, madera: 4 };
  assert.equal(s.toWarehouse('tiro', 'sal', 99), 10, 'descarga lo que lleva, no más');
  assert.deepEqual([s.cargo.sal || 0, s.stored('tiro', 'sal')], [0, 10]);
  assert.equal(s.toWarehouse('tiro', 'sal', 1), 0, 'ya no queda sal a bordo');
  assert.equal(s.toShip('tiro', 'sal', 'x'), 0, 'una cantidad rara no mueve nada');
  assert.equal(s.toShip('tiro', 'sal', 4.9), 4, 'se redondea hacia abajo');
  assert.equal(s.stored('tiro', 'sal'), 6);
  // almacén casi lleno: la madera ocupa 3, solo cabe lo que entra entero
  s.warehouses.tiro = { lana: 73 }; // 73 × 2 = 146 de 150
  assert.equal(Goods.size('lana') * 73, 146);
  assert.equal(s.maxToWarehouse('tiro', 'madera'), 1, `queda ${s.storedFree('tiro')} de espacio`);
  s.voyage = { id: 'x' };
  assert.deepEqual([s.maxToShip('tiro', 'lana'), s.maxToWarehouse('tiro', 'madera')], [0, 0], 'con el barco de viaje, nada');
});
