// Pruebas unitarias de los piratas (world/pirates.js) y del combate en la partida
// (game/state_combat.js): tipo según tu barco, aparecer lejos de los puertos, verte, perseguirte,
// retirarse en puerto, tus andanadas (flechas, fuego, lanzas), sus flechas (casco, bajas, fuego),
// botín y barco destruido. Con un mar de prueba sin tierra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Pirates } from '../../src/world/pirates.js';
import { fresh, withRand } from './helpers.mjs';

const P = B.PIRATES;
const sea = (port = [0, 0]) => ({ ports: [{ id: 'tiro', port }], inside: () => false, seaDist: () => 1000 });
const atSea = (x = 5000, y = 0) => ({ x, y, mode: 'sail' });
const seq = values => {
  let i = 0;
  return () => values[i++ % values.length];
};

test('tipo de pirata según el tamaño de tu barco', () => {
  const pr = new Pirates(sea(), seq([0]));
  assert.equal(pr.pickType(1), 'lembos');
  assert.equal(pr.pickType(4), 'hemiolia', 'con r = 0, el primero con probabilidad');
  pr.rand = seq([0.99]);
  assert.equal(pr.pickType(1), 'lembos', 'el gaulo pequeño solo encuentra lembos');
  assert.equal(pr.pickType(2), 'hemiolia');
  assert.equal(pr.pickType(4), 'gran');
  assert.deepEqual(
    P.BY_LEVEL.map(w => Math.round(w.reduce((a, b) => a + b) * 100)),
    [100, 100, 100, 100],
  );
});

test('aparecen a SPAWN_DIST de ti y nunca cerca de un puerto', () => {
  const pr = new Pirates(sea([5000, 0]), Math.random);
  assert.equal(pr.spawn(atSea(5000, 0), 1), null, 'junto al puerto no hay sitio');
  const pr2 = new Pirates(sea([0, 0]), Math.random),
    p = pr2.spawn(atSea(5000, 0), 2);
  assert.ok(p);
  assert.ok(Math.abs(Math.hypot(p.x - 5000, p.y) - P.SPAWN_DIST) < 1e-6);
  assert.equal(p.hull, P.TYPES[p.type].hull);
});

test('te ve, te persigue, te dispara y se retira si te refugias en el puerto', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = atSea(5000, 0);
  s.shipLevel = 2;
  s.crew = 12;
  const p = pr.add('hemiolia', 5000 + P.TYPES.hemiolia.sight - 10, 0, Math.PI);
  const ev = pr.update(0.1, ship, s);
  assert.equal(p.mode, 'chase');
  assert.deepEqual(
    ev.map(e => e.type),
    ['seen'],
  );
  p.x = 5000 + P.ARROW_RANGE - 10;
  p.reload = 0;
  const h0 = s.hull;
  const ev2 = withRand(0.99, () => pr.update(0.1, ship, s));
  assert.ok(ev2.some(e => e.type === 'hit'));
  assert.ok(Math.abs(h0 - s.hull - pr.archers(p) * P.HIT_HULL) < 0.01, 'sin escudos, todo el daño');
  ship.mode = 'docked';
  const ev3 = pr.update(0.1, ship, s);
  assert.equal(p.mode, 'flee');
  assert.ok(ev3.some(e => e.type === 'flee'));
});

test('sus flechas: escudos a la mitad, bajas y fuego (las pieles lo evitan)', () => {
  const s = fresh();
  s.shipLevel = 4;
  s.crew = 20;
  withRand(0, () => s.takeVolley(10, false));
  assert.equal(s.hull, 100 - 10 * P.HIT_HULL);
  assert.equal(s.crew, 20 - 1, '10 × 0,03 = 0,3 → con azar 0, una baja');
  s.defenses.escudos = true;
  s.hull = 100;
  withRand(0.99, () => s.takeVolley(10, true));
  assert.equal(s.hull, 100 - 10 * P.HIT_HULL * P.SHIELDS_K);
  assert.equal(s.burnT, 0, 'con azar alto no prende');
  withRand(0, () => s.takeVolley(10, true));
  assert.equal(s.burnT, P.BURN_S);
  s.burnStep(1);
  assert.ok(Math.abs(s.hull - (100 - 2 * 10 * P.HIT_HULL * P.SHIELDS_K - P.BURN_DPS)) < 1e-9);
  s.burnT = 0;
  s.defenses.pieles = true;
  withRand(0, () => s.takeVolley(10, true));
  assert.equal(s.burnT, 0, 'las pieles mojadas evitan el fuego');
  withRand(0, () => s.killSailors(99));
  assert.equal(s.crew, 1, 'siempre queda uno al timón');
});

test('tus andanadas: flechas, fuego (gasta flechas) y lanzas (cada una una vez), con alcance y recarga', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = atSea(5000, 0);
  s.shipLevel = 2;
  s.crew = 12;
  s.weapons.arcos = 10;
  s.weapons.lanzas = 6;
  s.fireArrows = 25;
  const p = pr.add('hemiolia', 5000 + P.ARROW_RANGE - 10, 0, Math.PI);
  assert.equal(pr.canAttack('lanzas', ship, s).why, 'muy lejos');
  const r = withRand(0.99, () => pr.attack('flechas', ship, s));
  assert.equal(r.n, 10);
  assert.equal(p.hull, P.TYPES.hemiolia.hull - 10 * P.DAMAGE.flechas);
  assert.equal(pr.canAttack('flechas', ship, s).why, 'recargando');
  withRand(0, () => pr.attack('fuego', ship, s));
  assert.equal(s.fireArrows, 15);
  assert.equal(p.burnT, P.BURN_S, 'con azar 0 prende');
  p.x = 5000 + P.SPEAR_RANGE - 5;
  const h = p.hull;
  withRand(0.99, () => pr.attack('lanzas', ship, s));
  assert.equal(s.weapons.lanzas, 0, 'las lanzas se pierden al lanzarlas');
  assert.equal(p.hull, h - 6 * P.DAMAGE.lanzas);
  pr.cool.lanzas = 0;
  assert.equal(pr.canAttack('lanzas', ship, s).why, 'sin lanzas');
});

test('hundir un pirata da botín, influencia y moral; si te hunden vuelves con el gaulo pequeño', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = atSea(5000, 0);
  const p = pr.add('gran', 5900, 0);
  p.hull = 0;
  const ev = pr.update(0.1, ship, s);
  assert.equal(ev[0].type, 'sunk');
  const m0 = s.money;
  for (const x of s.sailors) x.morale = 50;
  s.pirateSunk('gran', 'tiro');
  assert.equal(s.money, m0 + P.TYPES.gran.loot);
  assert.equal(s.influence.tiro, P.WIN_INFLUENCE);
  assert.ok(s.sailors.every(x => x.morale === 50 + P.WIN_MORALE));
  pr.update(4, ship, s);
  assert.equal(pr.list.length, 0, 'se hunde y desaparece');
  s.shipLevel = 3;
  s.crew = 15;
  s.money = 777;
  s.defenses = { escudos: true, pieles: true, plomo: true };
  s.cargo = { trigo: 5 };
  s.fireArrows = 20;
  s.weapons.lanzas = 9;
  s.shipDestroyed();
  assert.equal(s.shipLevel, 1);
  assert.equal(s.crew, 8);
  assert.equal(s.money, 777, 'las monedas se conservan');
  assert.deepEqual(s.cargo, {});
  assert.equal(s.fireArrows, 0);
  assert.equal(s.weapons.lanzas, 0);
  assert.deepEqual(s.defenses, { escudos: false, pieles: false, plomo: false });
  assert.equal(s.hull, B.HULL_MAX);
});

test('segunda entrega: se lanzan a por ti, embisten (las hemiolias) y te abordan si se quedan pegados', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = atSea(5000, 0);
  s.shipLevel = 2;
  s.crew = 12;
  const p = pr.add('hemiolia', 5000 + P.KEEP, 0, Math.PI);
  p.mode = 'chase';
  p.chaseT = P.CLOSE_AFTER.hemiolia - 0.05;
  pr.update(0.1, ship, s);
  assert.equal(p.mode, 'close', 'tras CLOSE_AFTER s se lanza a por ti');
  p.x = 5000 + P.RAM_DIST - 5;
  p.h = Math.PI; // mirando hacia ti
  const ev = pr.update(0.01, ship, s);
  assert.ok(ev.some(e => e.type === 'ram' && e.dmg === P.RAM.hemiolia));
  assert.equal(s.hull, 100 - P.RAM.hemiolia);
  assert.equal(pr.update(0.01, ship, s).filter(e => e.type === 'ram').length, 0, 'una embestida por carga');
  for (let t = 0; t < P.BOARD_HOLD + 0.2; t += 0.1) pr.update(0.1, ship, s);
  assert.equal(p.mode, 'board');
  assert.ok(pr.grappled);
  const lembos = new Pirates(sea([0, 0]), () => 0.5).add('lembos', 0, 0);
  assert.equal(P.RAM[lembos.type], undefined, 'el lembos no tiene espolón');
});

test('abordaje: fuerza con lanzas, escudos y capitán; si pierdes se llevan toda la carga, si ganas huyen con botín', () => {
  const s = fresh();
  s.shipLevel = 2;
  s.crew = 12;
  s.weapons.lanzas = 4;
  s.weapons.escudos = 6;
  assert.equal(s.boardStrength, 12 + 4 * 0.5 + 6 * 0.5);
  s.cargo = { purpura: 10 };
  s.fireArrows = 20;
  const lose = withRand(0.5, () => s.board('gran', 24)); // 17 contra 30
  assert.equal(lose.win, false);
  assert.deepEqual(lose.stolen, { purpura: 10, fuego: 20 });
  assert.deepEqual(s.cargo, {});
  assert.equal(s.fireArrows, 0);
  assert.equal(lose.lost.length, Math.round(12 * P.LOSS.lose));
  s.crew = 12;
  s.cargo = { vino: 3 };
  const m0 = s.money;
  const win = withRand(0.5, () => s.board('lembos', 8));
  assert.equal(win.win, true);
  assert.equal(s.money, m0 + Math.round(P.TYPES.lembos.loot * P.REPEL_LOOT_K));
  assert.deepEqual(s.cargo, { vino: 3 }, 'si ganas no te roban nada');
  assert.equal(win.theirLoss, Math.round(8 * P.LOSS.lose));
});
