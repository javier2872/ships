// Pruebas unitarias de los asedios (game/state_siege.js) y de sus barcos frente al puerto
// (world/pirates.js `besiege`): cuándo llegan, qué barcos, fuerzas con números exactos, resistir
// (influencia y gasto), caer (mercado, almacén, defensa y tamaño), reloj parado con el juego cerrado y guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { GameState } from '../../src/game/state.js';
import { Pirates } from '../../src/world/pirates.js';
import { serialize } from '../../src/game/save.js';
import { fresh, town, withRand, tick } from './helpers.mjs';

const S = B.SIEGE,
  MIN = 60000;
// con asedios (las demás pruebas los apagan)
const sieges = fn => {
  GameState.siegesOn = true;
  try {
    return fn();
  } finally {
    GameState.siegesOn = false;
  }
};

test('el primero se anuncia a los 30 min; llegan a los 10 y asaltan a los 8 más', () =>
  sieges(() => {
    const s = town();
    s.advance(S.FIRST_MIN * 60 - 30);
    assert.equal(s.siege, null);
    withRand(0.1, () => s.advance(60)); // ciudad 0 del mapa, piratas
    const g = s.siege;
    assert.ok(g);
    assert.equal(g.faction, 'piratas');
    assert.deepEqual(
      g.ships.map(x => x.type),
      ['lembos'],
      'a un pueblo, un lembos',
    );
    assert.equal(g.arrive - g.start, S.WARN_MIN * MIN);
    assert.equal(g.end - g.arrive, S.LAST_MIN * MIN);
    assert.equal(s.siegeArrived, false);
    assert.ok(s.siegeNext - g.start >= S.EVERY_MIN[0] * MIN && s.siegeNext - g.start <= S.EVERY_MIN[1] * MIN);
  }));

test('barcos según el tamaño y el bando; fuerzas con números exactos', () => {
  const s = fresh(); // metrópolis
  assert.deepEqual(
    s.startSiege('sidon', 'piratas').ships.map(x => x.type),
    ['gran', 'hemiolia', 'hemiolia'],
  );
  assert.equal(s.siegeAttack(), (24 + 16 + 16) * 1.5);
  s.siege = null;
  assert.deepEqual(
    s.startSiege('sidon', 'griegos').ships.map(x => x.type),
    ['trirreme', 'trirreme', 'trirreme'],
  );
  assert.equal(s.siegeAttack(), 3 * 30 * 1.5);
  const t = town();
  assert.equal(t.startSiege('aco', 'griegos').faction, 'griegos');
  assert.deepEqual(
    t.siege.ships.map(x => x.type),
    ['lembos'],
    'a un pueblo no van los griegos: van piratas',
  );
  // pueblo: (20 soldados + 5 armas) × (0,5 + 0,5 × 7,5/30) = 15,625
  assert.equal(t.siegeDefense('aco'), 25 * 0.625);
  t.defenseOf('aco').food = 22.5; // granero lleno
  t.defenseOf('aco').arms = 15;
  t.defenseOf('aco').works.muralla = true;
  assert.equal(t.siegeDefense('aco'), 20 + 20 + 30);
});

test('si hundes a todos, resiste: influencia por lo que hundiste y por tu parte; gasta lo tuyo', () =>
  sieges(() => {
    const s = town();
    s.startSiege('aco', 'piratas');
    const d = s.defenseOf('aco');
    d.arms = 15; // las 3/4 del arsenal son tuyas
    d.food = 22.5; // y del granero
    s.influence.aco = 0;
    assert.equal(s.siegeSunk(0), true);
    assert.equal(s.siegeSunk(0), false, 'ese ya no está');
    s.advance(S.WARN_MIN * 60 + 5);
    assert.equal(s.siege, null, 'sin barcos que asalten, se acaba al llegar');
    const r = s.siegeResult;
    assert.equal(r.won, true);
    assert.equal(r.sunk, 1);
    assert.equal(s.influenceAt('aco'), Math.round(S.INFLUENCE * 0.75 + S.SUNK_INFLUENCE));
    assert.ok(Math.abs(d.arms - 15 * 0.7) < 0.05);
    assert.match(r.text, /Aco ha resistido/);
  }));

test('si cae: sin existencias, tu almacén vacío, sin lo tuyo y un tamaño menos', () =>
  sieges(() => {
    const s = town();
    s.setGrowth({ aco: B.CITY_LEVELS[1].at + 40 }); // villa
    s.money = 5000;
    s.buyWarehouse('aco');
    s.warehouses.aco = { madera: 10 };
    s.defenseOf('aco').arms = 4;
    s.startSiege('aco', 'griegos');
    assert.equal(s.cityLevel('aco'), 2);
    withRand(0.5, () => s.advance((S.WARN_MIN + S.LAST_MIN) * 60 + 5)); // trirreme 45 contra (40 + 16,5) × 0,62
    const r = s.siegeResult;
    assert.equal(r.won, false);
    assert.deepEqual(s.warehouses.aco, {}, 'tu almacén sigue, pero vacío');
    assert.equal(s.defenseOf('aco').arms, 0);
    assert.equal(s.cityLevel('aco'), 1, 'vuelve a ser un pueblo');
    assert.equal(s.growth.aco, 0);
    assert.ok(
      Object.values(s.markets.aco.all).every(g => g.stock <= 1),
      'han saqueado el mercado',
    );
    assert.match(r.text, /Aco ha caído! Los griegos .* y tu almacén\. Ahora es un pueblo\./);
    // un pueblo que cae no baja más
    s.startSiege('aco', 'piratas');
    s.siege.ships[0].arms = 'dientes'; // 10 × 2,25 = 22,5 contra 15,6
    withRand(0.99, () => s.advance((S.WARN_MIN + S.LAST_MIN) * 60 + 5));
    assert.equal(s.siegeResult.won, false);
    assert.equal(s.cityLevel('aco'), 1);
    assert.doesNotMatch(s.siegeResult.text, /Ahora es/);
  }));

test('con el juego cerrado el reloj del asedio se para: ni se anuncia ni avanza', () =>
  sieges(() => {
    const s = town();
    s.startSiege('aco', 'piratas');
    const saved = JSON.parse(JSON.stringify(serialize(s)));
    const left = saved.siege.arrive - saved.last,
      next = saved.siegeNext - saved.last;
    tick(2 * 3600 * 1000); // dos horas sin jugar
    const again = withRand(0.3, () => town(saved));
    assert.equal(again.siegeSeq, saved.siegeSeq, 'no hay asedios nuevos');
    assert.equal(again.siege.city, 'aco');
    assert.ok(Math.abs(again.siege.arrive - again.t - left) < 2000, 'le queda lo mismo para llegar');
    assert.ok(Math.abs(again.siegeNext - again.t - next) < 2000, 'y lo mismo para el próximo');
    assert.equal(again.cityLevel('aco'), 1);
  }));

test('guardado: el asedio sigue; uno raro se descarta', () => {
  const s = fresh();
  s.startSiege('berito', 'griegos');
  s.siegeSunk(1);
  const saved = JSON.parse(JSON.stringify(serialize(s)));
  const again = fresh(saved);
  assert.deepEqual(again.siege, s.siege);
  saved.siege.ships[0].type = 'galeon';
  assert.equal(fresh(saved).siege, null);
  saved.siege = { ...s.siege, city: 'roma' };
  assert.equal(fresh(saved).siege, null);
  saved.siege = { ...s.siege, arrive: s.siege.end + 1 };
  assert.equal(fresh(saved).siege, null);
});

test('barcos frente al puerto: aparecen al llegar si navegas cerca, se quitan si te alejas y se van al acabar', () => {
  const s = fresh();
  const land = { ports: [{ id: 'aco', port: [0, 0] }], inside: () => false, seaDist: () => 1000 };
  const pr = new Pirates(land, () => 0.3);
  pr.next = 1e9;
  s.startSiege('aco', 'piratas'); // gran hemiolia y dos hemiolias
  const ship = { x: 1200, y: 0, h: 0, v: 0, mode: 'sail' };
  pr.update(0.1, ship, s);
  assert.equal(pr.list.length, 0, 'aún no han llegado');
  s.advance(S.WARN_MIN * 60 + 1);
  pr.update(0.1, ship, s);
  assert.deepEqual(
    pr.list.map(p => [p.type, p.siege, p.siegeShip]),
    [
      ['gran', s.siege.seq, 0],
      ['hemiolia', s.siege.seq, 1],
      ['hemiolia', s.siege.seq, 2],
    ],
  );
  assert.ok(pr.list.every(p => Math.hypot(p.x, p.y) <= S.RING[1] + 1));
  // junto al puerto no se retiran (los piratas normales sí)
  ship.x = 300;
  for (let i = 0; i < 10; i++) pr.update(0.1, ship, s);
  assert.ok(pr.list.every(p => p.mode !== 'flee'));
  ship.x = S.DROP_R + 500;
  pr.update(0.1, ship, s);
  assert.equal(pr.list.length, 0, 'lejos, se quitan del mar');
  ship.x = 1200;
  pr.update(0.1, ship, s);
  assert.equal(pr.list.length, 3, 'al volver, ahí siguen');
  s.siegeSunk(1);
  pr.update(0.1, ship, s);
  assert.equal(pr.list.find(p => p.type === 'hemiolia' && p.siegeShip === null)?.mode, 'flee', 'el que ya no cuenta se va');
  s.siege = null;
  pr.update(0.1, ship, s);
  assert.ok(pr.list.every(p => p.siege === null && p.mode === 'flee'));
});
