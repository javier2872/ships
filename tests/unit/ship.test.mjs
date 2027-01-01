// Pruebas unitarias del barco: niveles, ampliar con monedas y madera, nombre, defensas, flechas de
// fuego y partidas guardadas de antes de los niveles (números exactos de balance.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { sanitize } from '../../src/game/save.js';
import { levelFor } from '../../src/game/state_ship.js';
import { CITIES, fresh, now } from './helpers.mjs';

const S = B.SHIP;

test('niveles del barco: marineros, bodega y largo crecen; ampliar cuesta más cada vez', () => {
  assert.deepEqual(
    S.LEVELS.map(L => [L.crew, L.capacity, L.cost, L.wood]),
    [
      [8, 40, 0, 0],
      [12, 60, 600, 10],
      [16, 80, 1500, 20],
      [20, 100, 3000, 30],
    ],
  );
  assert.ok(S.LEVELS.every((L, i) => i === 0 || L.len > S.LEVELS[i - 1].len));
  assert.equal(S.LEVELS.at(-1).crew, B.CREW_MAX);
});

test('ampliar: monedas y madera (bodega, almacén y mercado); sin madera o sin monedas no', () => {
  const s = fresh();
  s.money = 5000;
  s.cargo = {};
  const p = s.upgradePlan('tiro'); // Tiro no produce madera
  assert.equal(p.ok, false);
  assert.match(p.why, /madera/);
  s.cargo = { madera: 4 };
  s.buyWarehouse('tiro');
  s.warehouses.tiro.madera = 6;
  const m0 = s.money;
  assert.ok(s.upgradeShip('tiro'));
  assert.equal(s.shipLevel, 2);
  assert.equal(s.money, m0 - 600);
  assert.equal(s.cargo.madera || 0, 0);
  assert.equal(s.warehouses.tiro.madera || 0, 0);
  assert.equal(s.capacity, 60);
  assert.equal(s.crewMax, 12);
  // en Biblos, que produce madera, se compra la que falta
  const q = s.upgradePlan('biblos');
  assert.equal(q.mats[0].buy, 20);
  assert.equal(q.cost, 1500 + s.costToBuy('biblos', 'madera', 20));
  s.money = q.cost - 1;
  assert.equal(s.upgradeShip('biblos'), false, 'sin monedas suficientes');
  s.money = q.cost;
  assert.ok(s.upgradeShip('biblos'));
  assert.equal(s.shipLevel, 3);
  s.shipLevel = 4;
  assert.equal(s.upgradePlan('tiro'), null, 'el gran gaulo es el más grande');
});

test('ampliar: no durante un viaje con el capitán', () => {
  const s = fresh();
  s.money = 5000;
  s.cargo = { madera: 10 };
  s.voyage = { id: 1, from: 'tiro', to: 'sidon', via: null, start: s.t, end: s.t + 6e5, ok: true, dmg: 0 };
  assert.equal(s.upgradeShip('tiro'), false);
});

test('marineros: solo hasta los bancos del barco', () => {
  const s = fresh();
  s.money = 5000;
  assert.equal(s.hire(), false);
  s.shipLevel = 2;
  while (s.hire());
  assert.equal(s.crew, 12);
});

test('nombre: se recorta y no puede quedar vacío', () => {
  const s = fresh();
  assert.ok(S.NAMES.includes(s.shipName));
  assert.equal(s.renameShip('  Hija   de   Tiro '), 'Hija de Tiro');
  assert.equal(s.renameShip('x'.repeat(40)).length, S.NAME_MAX);
  assert.equal(s.renameShip('   '), '');
  assert.equal(s.shipName.length, S.NAME_MAX, 'un nombre vacío no cambia el anterior');
});

test('defensas: una vez cada una; las pieles gastan cuero; el plomo protege el casco y frena', () => {
  const s = fresh();
  s.money = 2000;
  assert.ok(s.buyDefense('sidon', 'escudos'));
  assert.equal(s.money, 2000 - 150);
  assert.equal(s.buyDefense('sidon', 'escudos'), false, 'ya la tienes');
  assert.equal(s.buyDefense('sidon', 'pieles'), false, 'sin cuero');
  s.cargo = { cuero: 12 };
  assert.ok(s.buyDefense('sidon', 'pieles'));
  assert.equal(s.cargo.cuero, 2);
  assert.equal(s.buyDefense('sidon', 'toString'), false);
  assert.equal(s.shipSpeedK, 1);
  assert.equal(s.buyDefense('sidon', 'plomo'), false, 'sin herramientas (Sidón no las hace)');
  s.cargo.herramientas = 10;
  assert.ok(s.buyDefense('sidon', 'plomo'));
  assert.equal(s.cargo.herramientas || 0, 0, 'gasta 10 herramientas');
  assert.equal(s.shipSpeedK, 0.95);
  s.hull = 100;
  s.damageHull(20);
  assert.equal(s.hull, 100 - 20 * 0.7);
});

test('flechas de fuego: por cajas, con aceite, ocupan bodega y se pierden en un naufragio', () => {
  const s = fresh();
  s.money = 1000;
  assert.equal(s.buyArrows('sidon', 1), false, 'sin aceite (Sidón no lo hace)');
  s.cargo = { aceite: 3 };
  assert.ok(s.buyArrows('sidon', 2));
  assert.equal(s.fireArrows, 40); // 2 cajas de 20 flechas
  assert.equal(s.cargo.aceite, 1);
  assert.equal(s.money, 1000 - 120);
  assert.equal(s.cargoUsed, 1.5 + 2 * 0.5);
  s.cargo = { madera: 13 }; // 39 de 40: no cabe otra caja (ocupan 1 las dos)
  s.cargo.aceite = 1;
  assert.equal(s.arrowRoom, 0);
  assert.equal(s.buyArrows('sidon', 1), false);
  s.startWreck('tiro');
  s.resolveWreck(false);
  assert.equal(s.fireArrows, 0);
});

test('partidas de antes de los niveles: el barco que da cabida a sus marineros y su carga', () => {
  assert.equal(levelFor(undefined, 8, 0), 1);
  assert.equal(levelFor(undefined, 12, 30), 2);
  assert.equal(levelFor(undefined, 12, 70), 3);
  assert.equal(levelFor(undefined, 20, 0), 4);
  assert.equal(levelFor(3, 8, 0), 3, 'el nivel guardado manda');
  assert.equal(levelFor(9, 8, 0), 1, 'un nivel raro no vale');
  const s = sanitize({ last: now(), crew: 12, cargo: { trigo: 10 } }, CITIES, now()).fleet[0];
  assert.equal(s.shipLevel, 2);
  const t = sanitize({ last: now(), shipName: 42, defenses: { escudos: 'sí', plomo: true, toString: true }, fireArrows: -3 }, CITIES, now())
    .fleet[0];
  assert.ok(S.NAMES.includes(t.shipName));
  assert.deepEqual(t.defenses, { escudos: false, pieles: false, plomo: true });
  assert.equal(t.fireArrows, 0);
});
