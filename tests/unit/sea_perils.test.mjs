// Pruebas unitarias de los peligros del mar abierto (2026-12-24): tormentas (world/storms.js) y
// remolinos (world/whirlpools.js) y, desde el 2026-12-26, corrientes traicioneras (world/currents.js). Fijan cómo funcionan hoy, con números exactos, sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Storms } from '../../src/world/storms.js';
import { Whirlpools } from '../../src/world/whirlpools.js';
import { Currents } from '../../src/world/currents.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { Pirates } from '../../src/world/pirates.js';
import { Ship } from '../../src/ship/physics.js';
import { fresh, openSea } from './helpers.mjs';

const S = B.STORM,
  W = B.WHIRL;
const sea = { inside: () => false }; // una costa de mentira: todo es mar
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const boat = (o = {}) => ({ x: 0, y: 0, h: 0, desired: 0, mode: 'sail', sailUp: true, rowing: false, fwd: [1, 0], ...o });

test('tormenta: crece 20 s, dura y se deshace los últimos 20 s', () => {
  const st = { age: 0, life: 120 };
  assert.equal(Storms.grow(st), 0);
  assert.equal(Storms.grow({ ...st, age: 10 }), 0.5);
  assert.equal(Storms.grow({ ...st, age: 60 }), 1);
  assert.equal(Storms.grow({ ...st, age: 110 }), 0.5);
  assert.equal(Storms.grow({ ...st, age: 130 }), 0);
});

test('tormenta: fuerza 1 en la mitad de dentro, baja hasta 0 en el borde', () => {
  const s = new Storms(sea);
  s.list = [{ x: 0, y: 0, r: 1000, age: 60, life: 120, seq: 1 }];
  assert.equal(s.at(0, 0), 1);
  assert.equal(s.at(500, 0), 1);
  assert.ok(near(s.at(750, 0), 0.5));
  assert.equal(s.at(1000, 0), 0);
  assert.equal(s.at(3000, 0), 0);
});

test('tormenta: daño con la vela izada y arriada; sin daño fuera', () => {
  const s = new Storms(sea);
  s.here = 1;
  assert.ok(near(s.damage(2, boat({ sailUp: true })), 2 * S.SAIL_DPS));
  assert.ok(near(s.damage(2, boat({ sailUp: false })), 2 * S.FURLED_DPS));
  s.here = 0;
  assert.equal(s.damage(2, boat()), 0);
});

test('tormenta: la primera sale navegando, por delante y a barlovento, y viaja con el viento', () => {
  const s = new Storms(sea),
    wind = { dir: Math.PI }; // sopla hacia el oeste: viene del este
  s.update(S.FIRST_S - 1, boat({ mode: 'docked' }), wind);
  assert.equal(s.list.length, 0, 'atracado no cuenta el tiempo');
  assert.equal(s.next, S.FIRST_S);
  s.next = 1e-6;
  s.update(1e-6, boat(), wind);
  assert.equal(s.list.length, 1);
  const st = s.list[0];
  assert.ok(near(Math.hypot(st.x, st.y), S.AHEAD, 1e-3), 'a AHEAD del barco');
  assert.ok(st.x > 0, 'por delante (proa al este) y del lado del viento (este)');
  assert.ok(st.r >= S.R[0] && st.r <= S.R[1] && st.life >= S.LIFE_S[0] && st.life <= S.LIFE_S[1]);
  const x0 = st.x;
  s.update(10, boat(), wind);
  assert.ok(near(st.x, x0 - S.DRIFT * 10, 1e-6), 'se mueve con el viento');
  assert.ok(s.next >= S.EVERY_S[0] - 10 && s.next <= S.EVERY_S[1]);
});

test('tormenta: aviso una vez al acercarse y rayos dentro', () => {
  const s = new Storms(sea);
  let warned = 0,
    thunder = 0;
  s.onNear = () => warned++;
  s.onThunder = () => thunder++;
  s.next = 1e9;
  s.list = [{ x: 0, y: 0, r: 1000, age: 60, life: 1e9, seq: 1 }];
  s.update(0.1, boat({ x: 5000 }), { dir: 0 });
  assert.equal(warned, 0, 'lejos, nada');
  s.update(0.1, boat({ x: 1400 }), { dir: 0 });
  s.update(0.1, boat({ x: 1300 }), { dir: 0 });
  assert.equal(warned, 1, 'a menos de WARN radios, una sola vez');
  s.update(0.1, boat({ x: 0 }), { dir: 0 });
  assert.equal(s.here, 1);
  assert.equal(thunder, 1, 'dentro, el primer rayo enseguida');
  assert.equal(s.flash, 1);
});

test('remolino: fuera no hace nada; dentro arrastra hacia el centro y alrededor', () => {
  const whirls = [{ x: 0, y: 0, r: 200, s: 0 }];
  const far = boat({ x: 500 });
  assert.equal(Whirlpools.step(1, far, whirls), 0);
  assert.deepEqual([far.x, far.y, far.whirl], [500, 0, 0]);
  const b = boat({ x: 100 }); // a mitad del radio: f = 0,5
  const dmg = Whirlpools.step(0.1, b, whirls);
  assert.equal(dmg, 0, 'fuera del ojo no daña');
  assert.equal(b.whirl, 0.5);
  assert.ok(near(b.x, 100 - W.PULL * 0.5 * 0.1), 'hacia el centro');
  assert.ok(near(b.y, -W.SWIRL * 0.5 * 0.1), 'y alrededor');
});

test('remolino: en el ojo gira y daña; remando arrastra menos; atracado nada', () => {
  const whirls = [{ x: 0, y: 0, r: 200, s: 0 }];
  const b = boat({ x: 20 }); // f = 0,9: en el ojo
  assert.ok(near(Whirlpools.step(0.5, b, whirls), W.CORE_DPS * 0.5));
  assert.ok(near(b.h, W.SPIN * 0.5));
  assert.equal(b.desired, b.h);
  const r = boat({ x: 100, rowing: true });
  Whirlpools.step(0.1, r, whirls);
  assert.ok(near(r.x, 100 - W.PULL * 0.5 * W.ROW_K * 0.1), 'remando, ×ROW_K');
  const d = boat({ x: 20, mode: 'docked' });
  assert.equal(Whirlpools.step(1, d, whirls), 0);
  assert.equal(d.x, 20);
});

test('remolino: el rumbo sigue entre −π y π aunque dé muchas vueltas', () => {
  const whirls = [{ x: 0, y: 0, r: 200, s: 0 }];
  const b = boat({ x: 1, h: 3 });
  for (let i = 0; i < 100; i++) {
    Whirlpools.step(0.5, b, whirls);
    b.x = 1; // se queda en el ojo
    b.y = 0;
  }
  assert.ok(b.h >= -Math.PI && b.h <= Math.PI, String(b.h));
});

test('tormenta: reset quita las tormentas del mar (al cambiar de barco o de sitio)', () => {
  const s = new Storms(sea);
  s.list = [{ x: 0, y: 0, r: 1000, age: 60, life: 200, seq: 1 }];
  s.here = 1;
  s.flash = 1;
  s.reset();
  assert.deepEqual([s.list.length, s.here, s.flash], [0, 0, 0]);
});

// ---------------------------------------------------------------- los demás barcos (2026-12-25)
const whirlSea = whirls =>
  openSea([{ id: 'tiro', port: [-1e5, 0] }], {
    hazards: {
      whirls,
      whirlNear: (x, y, m = W.AVOID) => Whirlpools.near(whirls, x, y, m),
      currents: [],
      currentNear: () => false,
      clearance: () => 1e9,
      solidAt: () => false,
    },
  });

test('piratas: esquivan un remolino que tienen delante; sin él, siguen recto', () => {
  const pr = new Pirates(whirlSea([{ x: 300, y: 0, r: 200, s: 0 }]), () => 0.5);
  const p = { x: 0, y: 0, h: 0 };
  assert.notEqual(pr.clear(p, 0), 0, 'proa al remolino: otro rumbo');
  assert.equal(new Pirates(whirlSea([]), () => 0.5).clear(p, 0), 0);
});

test('piratas: no se meten más en una tormenta, pero sí salen de ella', () => {
  const pr = new Pirates(whirlSea([]), () => 0.5);
  pr.storms = new Storms({ inside: () => false });
  pr.storms.list = [{ x: 600, y: 0, r: 1000, age: 60, life: 200, seq: 1 }];
  const outside = { x: -420, y: 0, h: 0 }; // fuera (a 1020 del centro): hacia el este se metería
  assert.notEqual(pr.clear(outside, 0), 0);
  const inside = { x: 100, y: 0, h: 0 }; // dentro: hacia el oeste sale
  assert.equal(pr.clear(inside, Math.PI), Math.PI);
});

test('piratas: la tormenta y el ojo del remolino los dañan, pero no los hunden', () => {
  const pr = new Pirates(whirlSea([{ x: 0, y: 0, r: 200, s: 0 }]), () => 0.5);
  pr.storms = new Storms({ inside: () => false });
  pr.storms.list = [{ x: 0, y: 0, r: 1000, age: 60, life: 200, seq: 1 }];
  const p = { x: 10, y: 0, h: 0, hull: 50, mode: 'patrol' };
  pr.weather(p, 1);
  assert.ok(Math.abs(p.hull - (50 - W.CORE_DPS - S.FURLED_DPS)) < 1e-9, String(p.hull));
  p.hull = 2;
  for (let i = 0; i < 20; i++) pr.weather(p, 1);
  assert.equal(p.hull, 1);
  const board = { x: 10, y: 0, h: 0, hull: 50, mode: 'board' };
  pr.weather(board, 1);
  assert.equal(board.hull, 50, 'abordando no (va pegado a tu barco)');
});

test('flota y mercante: el daño del mar no los hunde (weatherHull, escortWeather)', () => {
  const s = fresh();
  s.hull = 10;
  s.weatherHull(4);
  assert.equal(s.hull, 6);
  s.weatherHull(100);
  assert.equal(s.hull, 1);
  s.escort = { hull: 5 };
  s.escortWeather(2);
  assert.equal(s.escort.hull, 3);
  s.escortWeather(50);
  assert.equal(s.escort.hull, 1);
});

test('remolino: los demás barcos reman (arrastre × ROW_K)', () => {
  const o = { x: 100, y: 0, h: 0 };
  Whirlpools.npc(0.1, o, [{ x: 0, y: 0, r: 200, s: 0 }]);
  assert.ok(near(o.x, 100 - W.PULL * 0.5 * W.ROW_K * 0.1));
  assert.equal(Whirlpools.near([{ x: 0, y: 0, r: 200 }], 340, 0, 150), true);
  assert.equal(Whirlpools.near([{ x: 0, y: 0, r: 200 }], 360, 0, 150), false);
});

// ---------------------------------------------------------------- corrientes traicioneras (2026-12-26)
const C = B.CURRENT;
const islet = { x: 0, y: 0, r: 500, ri: 100, s: 0 }; // corriente de 400 u alrededor de un islote de 100

test('corriente: 1 en la orilla del islote, 0 en su borde, nada fuera', () => {
  assert.equal(Currents.at([islet], 100, 0).f, 1);
  assert.equal(Currents.at([islet], 300, 0).f, 0.5);
  assert.equal(Currents.at([islet], 600, 0), null);
  assert.equal(Currents.near([islet], 600, 0, 150), true);
  assert.equal(Currents.near([islet], 700, 0, 150), false);
});

test('corriente: tira hacia el islote, frena y tuerce la proa hacia él', () => {
  const b = boat({ x: 300, y: 0, h: Math.PI / 2 }); // a medio camino, con la proa al norte
  const flow = Currents.step(1, b, [islet]);
  assert.ok(near(flow, 1 - C.SLOW * 0.5), 'velocidad × 1 − SLOW × lo dentro');
  assert.ok(near(b.x, 300 - C.PULL * 0.5) && near(b.y, 0), 'arrastra hacia el islote');
  assert.ok(near(b.h, Math.PI / 2 + C.TURN * 0.5), 'la proa gira hacia el islote (al oeste)');
  assert.ok(near(b.desired, C.TURN * 0.5), 'y el rumbo que lleva el timón, lo mismo');
  assert.equal(b.current, 0.5);
});

test('corriente: fuera, atracado o maniobrando no hace nada', () => {
  for (const b of [boat({ x: 800 }), boat({ x: 300, mode: 'docked' }), boat({ x: 300, mode: 'docking' })]) {
    const x0 = b.x;
    assert.equal(Currents.step(1, b, [islet]), 1);
    assert.deepEqual([b.x, b.h, b.current], [x0, 0, 0]);
  }
});

test('corriente: con la proa ya hacia el islote no la tuerce más; el rumbo sigue entre −π y π', () => {
  const b = boat({ x: 300, h: Math.PI });
  Currents.step(1, b, [islet]);
  assert.ok(near(b.h, Math.PI) || near(b.h, -Math.PI));
  const c = boat({ x: 300, h: -Math.PI + 0.01 });
  for (let i = 0; i < 50; i++) Currents.step(0.1, c, [islet]);
  assert.ok(c.h >= -Math.PI && c.h <= Math.PI);
});

test('corriente: a los demás barcos los arrastra menos (× NPC_K)', () => {
  const o = { x: 300, y: 0, h: Math.PI / 2 };
  Currents.npc(1, o, [islet]);
  assert.ok(near(o.x, 300 - C.PULL * 0.5 * C.NPC_K));
});

test('corriente: navegando en dirección contraria se sale', () => {
  const b = boat({ x: 250, h: 0 }); // proa hacia fuera, al este
  for (let i = 0; i < 600 && Currents.at([islet], b.x, b.y); i++) {
    b.x += Math.cos(b.h) * 55 * B.SEA_K * Currents.step(0.05, b, [islet]) * 0.05;
  }
  assert.equal(Currents.at([islet], b.x, b.y), null, 'a la velocidad normal de la vela sale de la corriente');
});

test('piratas: no se meten en una corriente que tienen delante', () => {
  const zone = [{ x: 400, y: 0, r: 300, ri: 80, s: 0 }];
  const H = { whirls: [], whirlNear: () => false, currents: zone, currentNear: (x, y) => Currents.near(zone, x, y, C.AVOID) };
  const pr = new Pirates(
    openSea([{ id: 'tiro', port: [-1e5, 0] }], { hazards: { ...H, clearance: () => 1e9, solidAt: () => false } }),
    () => 0.5,
  );
  assert.notEqual(pr.clear({ x: 0, y: 0, h: 0 }, 0), 0);
});

// fallo encontrado en la revisión del 2026-12-26: la corriente mueve el barco después de mirar los
// choques, así que lo metía hasta el centro del islote (sin aviso ni daño)
const rocky = () =>
  openSea([{ id: 'tiro', port: [-1e5, 0] }], {
    hazards: {
      clearance: (x, y) => Math.hypot(x, y) - islet.ri,
      solidAt: (x, y) => Math.hypot(x, y) < islet.ri,
      whirlNear: () => false,
      currentNear: () => false,
      whirls: [],
      currents: [islet],
    },
  });

test('corriente: no mete el casco en el islote; pegado a él, se puede salir', () => {
  const L = rocky(),
    hits = s => L.hullHits(s);
  for (const h of [0, Math.PI / 2, 2.4, Math.PI]) {
    const b = Object.assign(new Ship(260, 0), { mode: 'sail', h, desired: h });
    for (let i = 0; i < 1200; i++) {
      Currents.step(0.05, b, [islet], hits);
      assert.equal(hits(b), false, `rumbo ${h}: el casco toca el islote a ${Math.hypot(b.x, b.y).toFixed(0)} u de su centro`);
    }
    const x0 = Math.hypot(b.x, b.y);
    b.x += (b.x / x0) * 20; // navega hacia fuera
    b.y += (b.y / x0) * 20;
    Currents.step(0.05, b, [islet], hits);
    assert.ok(Math.hypot(b.x, b.y) > x0 + 15, 'no lo devuelve de golpe al islote');
  }
});

test('corriente: a un pirata tampoco lo mete en el islote', () => {
  const L = rocky(),
    pr = new Pirates(L, () => 0.5),
    p = pr.add('hemiolia', 230, 0, Math.PI / 2, 'mal');
  for (let i = 0; i < 1200; i++) pr.weather(p, 0.05);
  assert.equal(L.hullHits(pr.hullOf(p)), false);
  assert.ok(Math.hypot(p.x, p.y) < 230, 'pero sí lo arrastra');
});
