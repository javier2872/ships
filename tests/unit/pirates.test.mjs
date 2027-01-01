// Pruebas unitarias de los piratas (world/pirates.js) y del combate en la partida
// (game/state_combat.js): tipo según tu barco, aparecer lejos de los puertos, verte, perseguirte,
// retirarse en puerto, tus andanadas (flechas, fuego, lanzas), sus flechas (casco, bajas, fuego),
// botín y barco destruido. Con un mar de prueba sin tierra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Ship } from '../../src/ship/physics.js';
import { Pirates } from '../../src/world/pirates.js';
import { MathX } from '../../src/core/math.js';
import { fresh, withRand, openSea } from './helpers.mjs';
import { serialize } from '../../src/game/save.js';
import { pirateStrength } from '../../src/game/state_combat.js';

const P = B.PIRATES;
const sea = (port = [0, 0]) => openSea([{ id: 'tiro', port }]);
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
  assert.equal(s.burnT, P.FIRE.S);
  s.burnStep(1);
  assert.ok(Math.abs(s.hull - (100 - 2 * 10 * P.HIT_HULL * P.SHIELDS_K - P.FIRE.DPS)) < 1e-9);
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
  s.arrows = 100;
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
  s.startWreck('tiro', true);
  s.resolveWreck(false);
  assert.equal(s.shipLevel, 1);
  assert.equal(s.crew, 8);
  assert.equal(s.money, 777, 'sin rescate, las monedas se conservan');
  assert.deepEqual(s.cargo, {});
  assert.equal(s.fireArrows, 0);
  assert.equal(s.weapons.lanzas, 0);
  assert.deepEqual(s.defenses, { escudos: false, pieles: false, plomo: false });
  assert.equal(s.hull, B.HULL_MAX);
});

test('segunda entrega: se lanzan a por ti, embisten (las hemiolias) y te abordan si se quedan pegados', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = { ...atSea(5000, 0), h: Math.PI / 2 }; // de costado: el golpe entero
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

test('el más cercano (MathX.nearest), el pirata al que disparas y el puerto más cercano', () => {
  const pts = [
    { x: 10, y: 0 },
    { x: 3, y: 4 },
    { x: -20, y: 0 },
  ];
  assert.deepEqual(MathX.nearest(pts, 0, 0), { item: pts[1], d: 5 });
  assert.deepEqual(
    MathX.nearest(pts, 0, 0, o => [o.x, o.y], 4),
    { item: null, d: 4 },
  ); // nada a menos de 4
  assert.equal(MathX.nearest([], 0, 0).item, null);
  const pr = new Pirates(
    openSea([
      { id: 'a', port: [0, 0] },
      { id: 'b', port: [1000, 0] },
    ]),
  );
  assert.equal(pr.nearestPort(700, 0).id, 'b');
  assert.equal(pr.portDist(700, 0), 300);
  const near = pr.add('lembos', 100, 0),
    far = pr.add('lembos', 400, 0);
  assert.equal(pr.target({ x: 0, y: 0 }).p, near);
  near.mode = 'sinking'; // al que se hunde ya no se le dispara
  assert.deepEqual(pr.target({ x: 0, y: 0 }), { p: far, d: 400 });
});

test('perder la carga (loseCargo) y animar a la tripulación (cheer)', () => {
  const s = fresh();
  s.active.push({
    id: 901,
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
  });
  s.addCargo('purpura', 5);
  s.addCargo('vino', 3);
  s.fireArrows = 20;
  const money = s.money;
  assert.deepEqual(s.loseCargo(' (prueba)'), { purpura: 5, vino: 3, fuego: 20 });
  assert.deepEqual(s.cargo, {});
  assert.equal(s.fireArrows, 0);
  assert.equal(s.active.length, 0); // el transporte falla…
  assert.ok(s.money < money); // …con su deuda
  for (const [i, m] of [95, 40].entries()) s.sailors[i].morale = m;
  s.cheer(10);
  assert.equal(s.sailors[0].morale, 100); // nunca más de 100
  assert.equal(s.sailors[1].morale, 50);
});

test('combate con números exactos: andanadas, sus flechas, fuego, abordaje y barco destruido', () => {
  const s = fresh();
  s.crew = 10;
  Object.assign(s.weapons, { arcos: 6, lanzas: 4, escudos: 3 });
  s.arrows = 100;
  s.fireArrows = 5;
  assert.deepEqual(
    ['flechas', 'fuego', 'lanzas', 'otra'].map(k => s.volleySize(k)),
    [6, 5, 4, 0],
  );
  // tus andanadas: daño exacto, lo que se gasta y si prende (azar fijo)
  withRand(0.99, () =>
    assert.deepEqual(s.shoot('flechas'), { n: 6, damage: 6 * P.DAMAGE.flechas, kills: Math.floor(6 * P.KILL.flechas), ignite: false }),
  );
  assert.equal(s.fireArrows, 5); // las flechas normales no gastan las de fuego
  withRand(0, () => assert.equal(s.shoot('fuego').ignite, true));
  assert.equal(s.fireArrows, 0);
  withRand(0.99, () => assert.equal(s.shoot('lanzas').damage, 4 * P.DAMAGE.lanzas));
  assert.equal(s.weapons.lanzas, 0);
  withRand(0.99, () => assert.equal(s.roll(2.3), 2)); // 2,3 → 2 o 3 (3 con probabilidad 0,3)
  withRand(0.2, () => assert.equal(s.roll(2.3), 3));
  // sus flechas: casco exacto, con escudos la mitad; el fuego prende sin pieles
  s.hull = 100;
  withRand(0.99, () => assert.deepEqual(s.takeVolley(10, false), { killed: [], destroyed: false }));
  assert.equal(s.hull, 100 - 10 * P.HIT_HULL);
  s.defenses.escudos = true;
  s.hull = 100;
  withRand(0.99, () => s.takeVolley(10, false));
  assert.equal(s.hull, 100 - 10 * P.HIT_HULL * P.SHIELDS_K);
  withRand(P.IGNITE - 0.01, () => s.takeVolley(1, true));
  assert.equal(s.burnT, P.FIRE.S);
  s.hull = 100;
  assert.equal(s.burnStep(1), false);
  assert.equal(s.burnT, P.FIRE.S - 1);
  assert.equal(s.hull, 100 - P.FIRE.DPS);
  // el fuego crece: el segundo segundo quema DPS × (1 + GROW)
  s.burnStep(1);
  assert.ok(Math.abs(s.hull - (100 - P.FIRE.DPS - P.FIRE.DPS * (1 + P.FIRE.GROW))) < 1e-9);
  // bajas: las armas que sobran caen al mar
  s.weapons.arcos = 10;
  withRand(0, () => assert.equal(s.killSailors(3).length, 3));
  assert.equal(s.crew, 7);
  assert.equal(s.weapons.arcos, 7);
  // abordaje: fuerza exacta y, con la misma fuerza, ganas tú
  s.weapons.lanzas = 2;
  s.captain = null;
  assert.equal(s.boardStrength, 7 + P.STRENGTH.lanzas * 2 + P.STRENGTH.escudos * 3);
  const crew = s.boardStrength / pirateStrength('armados');
  const r = withRand(0.5, () => s.board('lembos', crew)); // suerte 0,5 → ×1 a los dos
  assert.equal(r.mine, r.theirs);
  assert.equal(r.win, true);
  assert.equal(r.loot, Math.round(P.TYPES.lembos.loot * P.REPEL_LOOT_K));
  // barco hundido con más marineros que los del gaulo pequeño: con rescate se quedan CREW_MIN
  s.crew = 15;
  s.money = 3000;
  s.startWreck('tiro');
  s.resolveWreck(true);
  assert.equal(s.crew, B.CREW_MIN);
  assert.equal(s.shipLevel, 1);
});

test('batallas 1: aviso de embestida, roce de proa, remos partidos y cortar los cabos', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = { ...atSea(5000, 0), h: 0, v: 0 }; // rumbo este; el pirata viene de frente desde el este
  s.shipLevel = 2;
  s.crew = 12;
  const p = pr.add('hemiolia', 5000 + P.RAM_WARN - 10, 0, Math.PI);
  p.mode = 'close';
  let ev = pr.update(0.01, ship, s);
  assert.ok(ev.some(e => e.type === 'ramWarn') && p.charging, 'cargando de frente: «¡Van a embestir!»');
  assert.equal(pr.update(0.01, ship, s).filter(e => e.type === 'ramWarn').length, 0, 'el aviso sale una vez');
  p.x = 5000 + P.RAM_DIST - 5;
  ev = pr.update(0.01, ship, s);
  const ram = ev.find(e => e.type === 'ram');
  assert.equal(ram.dmg, Math.round(P.RAM.hemiolia * P.RAM_GLANCE), 'de proa: solo un roce');
  assert.ok(ram.glance);
  assert.equal(Pirates.ramFactor(Math.PI / 2, 0), 1, 'de costado: el golpe entero');
  // remos partidos: pasando pegado y en paralelo, deprisa
  const q = pr.add('lembos', 5000, 60, 0);
  q.mode = 'chase';
  ship.v = P.OAR_BREAK.SPEED + 1;
  ev = pr.update(0.01, ship, s);
  assert.ok(ev.some(e => e.type === 'oars' && e.p === q));
  assert.equal(q.oarsT > 0, true);
  ship.v = 0;
  // cortar los cabos: solo durante CUT_S tras engancharte
  Object.assign(p, { mode: 'board', boardT: 0 });
  assert.equal(pr.boardState.phase, 'cut');
  assert.equal(pr.cutLines().type, 'cut');
  assert.equal(p.mode, 'close');
  assert.equal(p.cutCool, P.CUT_COOLDOWN);
  Object.assign(p, { mode: 'board', boardT: P.CUT_S + 0.1 });
  assert.equal(pr.cutLines(), null, 'tarde: ya están luchando');
  assert.equal(pr.boardState.phase, 'fight');
});

test('batallas 1: órdenes del abordaje, rendirse y apagar el fuego', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    O = P.ORDERS;
  s.shipLevel = 2;
  s.crew = 12;
  // defender la carga: si pierdes, solo se llevan la mitad
  s.cargo = { purpura: 10, vino: 3 };
  const r = withRand(0.5, () => s.board('gran', 24, 'defend'));
  assert.equal(r.win, false);
  assert.deepEqual(s.cargo, { purpura: 5, vino: 2 });
  // al ataque: más fuerza (y todo el botín si ganas)
  s.crew = 12;
  const plain = s.boardStrength;
  const a = withRand(0.5, () => s.board('lembos', 1, 'attack'));
  assert.ok(Math.abs(a.mine - plain * O.attack.strength) < 1e-9);
  assert.equal(a.loot, P.TYPES.lembos.loot);
  // rendirse: les das la mitad de la carga libre (no la de las misiones) y el pirata se va
  s.cargo = { telas: 9 };
  const p = pr.add('lembos', 0, 0);
  Object.assign(p, { mode: 'board', boardT: P.CUT_S + 0.5 });
  const ev = pr.giveOrder('surrender', s);
  assert.equal(ev.type, 'surrendered');
  assert.deepEqual(ev.given, { telas: 4 });
  assert.equal(s.cargo.telas, 5);
  assert.equal(p.mode, 'flee');
  // apagar el fuego: cada cubo quita FIRE.PUT s, hay que esperar FIRE.COOL y se rema menos un rato
  s.burnT = P.FIRE.S;
  assert.ok(s.douse());
  assert.equal(s.burnT, P.FIRE.S - P.FIRE.PUT);
  assert.equal(s.douse(), false, 'llenando los cubos');
  assert.equal(s.waterRowK, P.FIRE.ROW_K);
  s.burnStep(P.FIRE.COOL);
  assert.ok(s.douse());
  s.burnStep(P.FIRE.COOL);
  assert.ok(s.douse());
  assert.equal(s.burnT, 0, 'apagado');
  s.burnStep(P.FIRE.BUSY);
  assert.equal(s.waterRowK, 1);
});

test('fallos arreglados: un solo abordaje a la vez, la orden no sobrevive al hundimiento y el aviso sale una vez', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, 0]), () => 0.5),
    ship = { ...atSea(5000, 0), h: 0, v: 0 };
  s.shipLevel = 3;
  s.crew = 16;
  const a = pr.add('lembos', 5040, 0, Math.PI),
    b = pr.add('lembos', 4960, 0, 0);
  a.mode = b.mode = 'close';
  for (let t = 0; t < P.BOARD_HOLD + 0.5; t += 0.1) pr.update(0.1, ship, s);
  assert.equal(pr.list.filter(p => p.mode === 'board').length, 1, 'solo uno te aborda');
  const board = pr.list.find(p => p.mode === 'board');
  board.boardT = P.CUT_S + 0.1;
  pr.giveOrder('attack', s);
  assert.equal(pr.order, 'attack');
  board.hull = 0;
  pr.update(0.01, ship, s);
  assert.equal(pr.order, null, 'hundido en pleno abordaje: la orden se borra');
  // el aviso de embestida sale una vez aunque deje de mirarte y vuelva a hacerlo
  const h = pr.add('hemiolia', 5000 + P.RAM_WARN - 20, 0, Math.PI);
  h.mode = 'close';
  let warns = 0;
  for (const heading of [Math.PI, 0, Math.PI]) {
    h.h = heading;
    warns += pr.update(0.01, ship, s).filter(e => e.type === 'ramWarn').length;
  }
  assert.equal(warns, 1);
});

// ---------------------------------------------------------------- flechas que se gastan
test('flechas: se compran por haces, ocupan bodega, se gastan una por arco y sin ellas no se dispara', () => {
  const s = fresh(),
    A = B.SHIP.ARROWS;
  assert.equal(s.arrows, 0); // partida nueva: sin flechas (y sin arcos)
  s.money = 1000;
  s.crew = 8;
  s.weapons.arcos = 8;
  assert.equal(s.volleySize('flechas'), 0); // arcos sin flechas: no se dispara
  const free = s.cargoFree;
  assert.ok(s.buyBundles('tiro', 1));
  assert.equal(s.arrows, A.per);
  assert.equal(s.money, 1000 - A.price);
  assert.equal(s.cargoFree, free - A.space); // un haz empezado ocupa su sitio
  assert.equal(s.volleySize('flechas'), 8);
  assert.equal(s.shoot('flechas').n, 8);
  assert.equal(s.arrows, A.per - 8);
  s.arrows = 3; // quedan menos flechas que arcos: disparan solo 3
  assert.equal(s.volleySize('flechas'), 3);
  s.shoot('flechas');
  assert.equal(s.arrows, 0);
  assert.equal(s.shoot('flechas'), null);
  // sin sitio en la bodega no caben
  s.cargo = { madera: Math.floor(s.capacity / 3) };
  s.money = 1000;
  assert.equal(s.bundlePlan('tiro', 1).ok, s.cargoFree >= A.space);
});

test('flechas: se pierden en un naufragio, los piratas se llevan su parte y se guardan; las partidas de antes reciben las suyas', () => {
  const s = fresh(),
    A = B.SHIP.ARROWS;
  s.crew = 8;
  s.weapons.arcos = 6;
  s.arrows = 80;
  assert.deepEqual(
    s.takeFromHold(() => 0, 0.5),
    { flechas: 40 },
  );
  assert.equal(s.arrows, 40);
  const again = fresh(serialize(s)); // guardar y volver a abrir
  assert.equal(again.arrows, 40);
  assert.equal(s.loseCargo('').flechas, 40);
  assert.equal(s.arrows, 0);
  // una partida de antes (flechas infinitas, sin arrowsN) recibe ARROWS.legacy por cada arco
  const old = fresh({ last: Date.now(), money: 500, weapons: { arcos: 5 }, sailors: [] });
  assert.equal(old.arrows, Math.min(5, old.crew) * A.legacy);
});

test('piratas: cada uno lleva sus flechas, las gasta al disparar y sin ellas se lanza al abordaje', () => {
  const s = fresh();
  s.crew = 12;
  const pr = new Pirates(sea(), seq([0.5]));
  const p = pr.add('lembos', 5100, 0, Math.PI);
  assert.equal(p.arrows, P.TYPES.lembos.arrows);
  p.mode = 'chase';
  p.reload = 0;
  const ship = atSea();
  const events = [];
  pr.fireAt(p, 0.1, 100, P.TYPES.lembos, { ship, state: s, events });
  assert.equal(p.arrows, P.TYPES.lembos.arrows - P.TYPES.lembos.archers); // una por arquero
  p.arrows = 0;
  p.reload = 0;
  const hull = s.hull;
  pr.fireAt(p, 0.1, 100, P.TYPES.lembos, { ship, state: s, events });
  assert.equal(s.hull, hull); // sin flechas no te daña
  assert.equal(p.mode, 'close'); // y viene a abordarte
  assert.ok(events.some(e => e.type === 'noArrows'));
});

test('piratas armados: cómo salen, cuánto pelean y cuánto botín dejan', () => {
  // la fuerza de cada pirata: 1 + espadas × 1 + lanzas × 0,5 + escudos × 0,5 (como tus marineros)
  assert.equal(pirateStrength('mal'), 1.2);
  assert.equal(pirateStrength('armados'), 1.5);
  assert.ok(Math.abs(pirateStrength('dientes') - 2.25) < 1e-9);
  assert.equal(pirateStrength('raro'), 1.5, 'un nivel desconocido cuenta como «armados»');
  // al azar según el tipo (ARMS_BY_TYPE: [mal, armados, dientes])
  const pr = new Pirates(sea(), seq([0]));
  assert.equal(pr.pickArms('lembos'), 'mal');
  pr.rand = seq([0.7]);
  assert.equal(pr.pickArms('lembos'), 'armados');
  assert.equal(pr.pickArms('gran'), 'dientes', 'la gran hemiolia: 15 % mal, 50 % armados, 35 % hasta los dientes');
  pr.rand = seq([0.96]);
  assert.equal(pr.pickArms('lembos'), 'dientes');
  pr.rand = seq([0.999999]);
  assert.equal(pr.pickArms('hemiolia'), 'dientes');
  // un pirata que aparece lleva su nivel
  const p = new Pirates(sea([0, 0]), () => 0.5).spawn(atSea(5000, 0), 2);
  assert.ok(p && p.arms in P.ARMS);
  // el abordaje: con la suerte en el centro (rand 0,5 → ×1), mi fuerza contra crew × fuerza
  const s = fresh();
  const mine = s.boardStrength;
  const crew = Math.floor(mine / 1.5) + 1; // pierdo contra «armados»…
  withRand(0.5, () => assert.equal(s.board('lembos', crew, null, 'armados').win, false));
  const s2 = fresh();
  const crew2 = Math.floor(s2.boardStrength / 1.5); // …pero no contra los mismos «mal armados»
  withRand(0.5, () => assert.equal(s2.board('lembos', crew2, null, 'mal').win, true));
  // botín al rechazarlos: × REPEL_LOOT_K y × loot del armamento
  const s3 = fresh();
  const r = withRand(0.5, () => s3.board('hemiolia', 1, null, 'dientes')); // contra 1 pirata, gano seguro
  assert.equal(r.win, true);
  assert.equal(r.loot, Math.round(P.TYPES.hemiolia.loot * P.REPEL_LOOT_K * 1.4), 'los bien armados dejan más');
  const r2 = withRand(0.5, () => fresh().board('hemiolia', 1, null, 'mal'));
  assert.equal(r2.loot, Math.round(P.TYPES.hemiolia.loot * P.REPEL_LOOT_K * 0.8));
});

test('combate (exacto): andanadas según arcos, flechas y marineros; rendirse da la mitad justa', () => {
  const s = fresh();
  s.crew = 10;
  s.weapons.arcos = 6;
  s.weapons.lanzas = 4;
  s.arrows = 9;
  s.fireArrows = 3;
  assert.equal(s.volleySize('flechas'), 6, 'una flecha por arco');
  assert.equal(s.volleySize('fuego'), 3, 'tantas como flechas de fuego');
  assert.equal(s.volleySize('lanzas'), 4);
  assert.equal(s.volleySize('otra'), 0);
  let r = withRand(0.99, () => s.shoot('flechas'));
  assert.equal(r.n, 6);
  assert.equal(r.damage, 6 * B.PIRATES.DAMAGE.flechas);
  assert.equal(r.ignite, false);
  assert.equal(s.arrows, 3);
  assert.equal(s.volleySize('flechas'), 3, 'quedan 3 flechas: solo 3 arcos disparan');
  r = withRand(0, () => s.shoot('fuego'));
  assert.equal(r.n, 3);
  assert.equal(r.damage, 3 * B.PIRATES.DAMAGE.fuego);
  assert.equal(r.ignite, true, 'con azar 0 prende');
  assert.equal(s.fireArrows, 0);
  assert.equal(s.shoot('fuego'), null, 'sin flechas de fuego no hay andanada');
  s.shoot('lanzas');
  assert.equal(s.weapons.lanzas, 0, 'las lanzas se gastan');
  s.sailors.length = 2; // tras las bajas (el setter de crew no baja de CREW_MIN)
  s.arrows = 50;
  assert.equal(s.volleySize('flechas'), 2, 'no más arqueros que marineros');
  // rendirse: la mitad (hacia abajo) de la carga libre y de las flechas
  s.cargo = { trigo: 5, bronce: 4 };
  s.arrows = 7;
  s.fireArrows = 5;
  const given = s.surrender();
  assert.deepEqual(given, { trigo: 2, bronce: 2, fuego: 2, flechas: 3 });
  assert.deepEqual(s.cargo, { trigo: 3, bronce: 2 });
  assert.equal(s.arrows, 4);
  assert.equal(s.fireArrows, 3);
});

test('combate (exacto): fuerza de los piratas según cómo van armados', () => {
  const S = B.PIRATES.STRENGTH,
    A = B.PIRATES.ARMS;
  for (const k of ['mal', 'armados', 'dientes'])
    assert.ok(Math.abs(pirateStrength(k) - (1 + S.espadas * A[k].espadas + S.lanzas * A[k].lanzas + S.escudos * A[k].escudos)) < 1e-9, k);
  assert.ok(pirateStrength('mal') < pirateStrength('armados') && pirateStrength('armados') < pirateStrength('dientes'));
  assert.equal(pirateStrength('raro'), pirateStrength('armados'));
});

// ---------------------------------------------------------------- choques del pirata (2026-12-26)
// fallo visto por Javier: un pirata «pasaba por encima de un puerto». Solo se comprobaba que su
// centro no estuviera en tierra: la proa, la popa y los costados entraban en la costa y el muelle
const coast = () =>
  openSea([{ id: 'tiro', port: [0, -6000], piers: [{ x0: 600, y0: 40000, x1: 600, y1: 40800 }] }], {
    inside: x => x > 1000, // tierra al este de x = 1000
    seaDist: x => Math.max(0, 1000 - x),
  });
// ¿algún trozo del casco del pirata p está en tierra o sobre el muelle?
const hullHits = (L, p) => {
  const hull = { x: p.x, y: p.y, fwd: [Math.cos(p.h), -Math.sin(p.h)], len: P.TYPES[p.type].len };
  const h = 55 * hull.len;
  return [0, h, -h].some(k => L.inside(p.x + hull.fwd[0] * k, p.y + hull.fwd[1] * k)) || L.hitsPier(hull);
};

test('el pirata no mete el casco en la costa ni pasa por encima de un muelle', () => {
  const s = fresh(),
    L = coast(),
    pr = new Pirates(L, () => 0.5);
  for (const [x, y, h, wp] of [
    [930, 0, 0, { x: 3000, y: 0 }], // proa a la costa, muy cerca
    [430, 40400, 0, { x: 900, y: 40400 }], // proa al muelle (x = 600)
  ]) {
    pr.reset();
    const ship = atSea(x - 1400, y); // fuera de su vista: patrulla (más lejos, ni se mueve)
    const p = pr.add('hemiolia', x, y, h, 'mal');
    Object.assign(p, { mode: 'patrol', wp, v: 60 });
    let bad = 0;
    for (let i = 0; i < 120; i++) {
      pr.update(0.1, ship, s);
      p.wp = wp; // que siga empeñado en ir allí
      if (hullHits(L, p)) bad++;
    }
    assert.equal(bad, 0, `en ${x},${y}: casco en tierra o en el muelle ${bad} de 120 veces`);
  }
});

// mejora 7 de Javier (2027-01-01): le embistió y el pirata acabó en tierra. Al apartarlo de tu barco
// (keepGap) o pegarlo a tu costado al abordar (stickTo) no se miraba la costa
test('empujado por tu barco contra la costa, el pirata no entra en tierra', () => {
  const L = coast(),
    pr = new Pirates(L, () => 0.5);
  // tu barco se le echa encima desde el mar; apartarlo 55 u lo metería en tierra (x > 1000)
  const p = pr.add('lembos', 990, 0, Math.PI / 2, 'mal'),
    ship = { ...atSea(950, 0), h: 0 };
  assert.ok(!hullHits(L, p), 'empieza en el agua');
  pr.keepGap(p, ship);
  assert.ok(!hullHits(L, p), `apartado a ${p.x.toFixed(0)},${p.y.toFixed(0)}: el casco en tierra`);
  const d = Math.hypot(p.x - ship.x, p.y - ship.y);
  assert.ok(d >= P.SHIP_GAP - 1e-6, `tu barco se le ha metido encima (${d.toFixed(1)} u): choca con él y se queda a su lado`);
});

test('abordándote del lado de la costa, el pirata no se pega a tu costado encima de la tierra', () => {
  const s = fresh(),
    L = coast(),
    pr = new Pirates(L, () => 0.5),
    ship = { ...atSea(960, 0), h: Math.PI / 2 }; // rumbo al norte, pegado a la costa (al este)
  const p = pr.add('lembos', 990, 30, Math.PI / 2, 'mal');
  Object.assign(p, { mode: 'board', boardT: 0, side: 0, v: 0, preyId: null });
  let bad = 0;
  for (let i = 0; i < 30; i++) {
    pr.update(0.1, ship, s);
    if (hullHits(L, p)) bad++;
  }
  assert.equal(bad, 0, `el casco del pirata en tierra ${bad} de 30 veces`);
});

// mejora 5 de Javier (2027-01-01): el pirata iba más rápido de lo que dejan el viento y las mareas
test('el pirata navega con el viento: de proa rema (más despacio) y de popa no va más rápido que tú a vela', () => {
  const s = fresh();
  const top = dir => {
    const pr = new Pirates(sea([0, -1e5]), () => 0.5);
    pr.wind = { sample: () => ({ dir, s: 1 }) }; // viento máximo; dir = hacia dónde sopla
    const p = pr.add('hemiolia', 0, 0, 0, 'mal'),
      ship = atSea(440, 0); // al este, a tiro: va derecho a por ti (rumbo 0)
    Object.assign(p, { mode: 'close', chaseT: 99 });
    let v = 0;
    for (let i = 0; i < 80; i++) {
      ship.x = p.x + 400; // que no lo alcance
      pr.update(0.1, ship, s);
      v = Math.max(v, p.v);
    }
    return { v, sailing: p.sailing };
  };
  const ahead = top(Math.PI), // sopla hacia el oeste: de proa
    astern = top(0); // sopla hacia el este: de popa
  const row = Ship.rowSpeedFor(P.TYPES.hemiolia.oars, 1, Math.PI) * P.ROW_K * P.CLOSE_SPEED_K;
  assert.ok(!ahead.sailing && ahead.v <= row + 1e-6, `de proa va a remo, como mucho ${row.toFixed(1)} u/s: ${ahead.v.toFixed(1)}`);
  assert.ok(ahead.v / Ship.KNOT < 5, `de proa, menos de 5 nudos: ${(ahead.v / Ship.KNOT).toFixed(1)}`);
  assert.ok(astern.sailing, 'de popa, a vela');
  assert.ok(astern.v <= Ship.BASE * 2 * P.CLOSE_SPEED_K + 1e-6, `de popa, como tu barco a vela: ${astern.v.toFixed(1)}`);
  assert.ok(astern.v > ahead.v * 1.5, 'con el viento a favor va mucho más deprisa');
});

test('un pirata que se te acerca no se mete encima de tu barco (salvo al abordarte)', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, -1e5]), () => 0.5),
    ship = atSea(5000, 0);
  const p = pr.add('lembos', 5000 + 200, 0, Math.PI, 'mal');
  Object.assign(p, { mode: 'flee', v: 60 });
  let min = 1e9;
  for (let i = 0; i < 60; i++) {
    p.h = Math.PI; // huyendo… pero justo hacia ti
    pr.update(0.1, ship, s);
    min = Math.min(min, Math.hypot(p.x - ship.x, p.y - ship.y));
  }
  assert.ok(min >= P.SHIP_GAP - 1e-6, `se ha acercado a ${min.toFixed(1)} u`);
});

// fallo visto por Javier (2026-12-26): con el pirata pegado a tu barco y tus marineros solo con
// espadas no había nada que hacer (los botones son de flechas, fuego y lanzas)
test('solo con espadas: puedes abordar al pirata que tienes al lado y se pelea', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, -1e5]), () => 0.5),
    ship = atSea(5000, 0);
  s.shipLevel = 2;
  s.crew = 12;
  Object.assign(s.weapons, { arcos: 0, lanzas: 0, escudos: 0, espadas: 12 });
  s.arrows = 0;
  s.fireArrows = 0;
  const p = pr.add('lembos', 5000 + 70, 0, Math.PI, 'mal');
  p.mode = 'flee'; // como en la captura: se retiraba junto a Tiro
  for (const k of ['flechas', 'fuego', 'lanzas']) assert.equal(pr.canAttack(k, ship, s).ok, false, k);
  assert.deepEqual(pr.canBoard(ship, s), { ok: true, n: 12, why: '' });
  const ev = pr.boardNow(ship, s);
  assert.deepEqual([ev.type, p.mode, pr.boardState.phase, pr.order], ['boardYou', 'board', 'fight', 'attack']);
  assert.equal(pr.canBoard(ship, s).why, 'abordando', 'no se aborda dos veces');
  let fought = null;
  withRand(0.5, () => {
    for (let i = 0; i < (P.BOARD_S + 1) / 0.1 && !fought; i++) fought = pr.update(0.1, ship, s).find(e => e.type === 'boarded');
  });
  assert.ok(fought, 'la lucha se decide');
  assert.equal(fought.win, true, '12 con espadas y al ataque contra 10 mal armados');
  assert.equal(p.mode, 'flee');
  assert.equal(pr.order, null);
});

test('abordar: hace falta tenerlo al lado y algún marinero', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, -1e5]), () => 0.5),
    ship = atSea(5000, 0);
  assert.equal(pr.canBoard(ship, s).why, 'no hay piratas');
  const p = pr.add('lembos', 5000 + P.BOARD_DIST + 5, 0, Math.PI, 'mal');
  assert.equal(pr.canBoard(ship, s).why, 'muy lejos');
  p.x = 5000 + P.BOARD_DIST - 5;
  assert.equal(pr.canBoard(ship, s).ok, true);
  assert.equal(pr.boardNow({ ...ship, mode: 'docked' }, s), null, 'atracado no');
  p.mode = 'sinking';
  assert.equal(pr.canBoard(ship, s).why, 'no hay piratas', 'al que se hunde, no');
});

// fallo encontrado en la revisión del 2026-12-26: al pirata vencido, que huye pegado a ti, se le podía
// abordar una y otra vez, y cada vez daba botín (30 veces en 2 minutos: 2.784 monedas de un lembos)
test('abordar: a un pirata ya vencido no se le puede volver a abordar (un solo botín)', () => {
  const s = fresh(),
    pr = new Pirates(sea([0, -1e5]), () => 0.5),
    ship = atSea(5000, 0);
  Object.assign(s, { shipLevel: 4, crew: 20 });
  s.weapons.espadas = 20;
  pr.next = 1e9;
  const p = pr.add('lembos', 5070, 0, 0, 'mal');
  p.mode = 'flee';
  let fights = 0,
    wins = 0;
  withRand(0.5, () => {
    for (let i = 0; i < 400; i++) {
      if (pr.boardNow(ship, s)) fights++;
      wins += pr.update(0.1, ship, s).filter(e => e.type === 'boarded' && e.win).length;
      Object.assign(p, { x: 5070, y: 0 }); // siempre al lado
    }
  });
  assert.deepEqual([fights, wins], [1, 1]);
  assert.deepEqual(pr.canBoard(ship, s), { ok: false, n: s.crew, why: 'ya vencido' });
});
