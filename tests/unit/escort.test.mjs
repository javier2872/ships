// Pruebas unitarias de las escoltas (game/state_escort.js) y de los piratas que le salen al
// mercante (world/pirates.js spawnEscort): oferta, aceptar, zarpar, emboscada (cerca o lejos),
// llegar, perderlo (hundido, abordado) y guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Pirates } from '../../src/world/pirates.js';
import { serialize } from '../../src/game/save.js';
import { fresh } from './helpers.mjs';

const E = B.ESCORT,
  MIN = 60000;

test('oferta: a otra ciudad lejos, premio y deuda según los km; la misma en todo el turno', () => {
  const s = fresh();
  const o = s.escortOffer('tiro');
  assert.ok(o.km >= E.MIN_KM);
  assert.notEqual(o.to, 'tiro');
  assert.equal(o.reward, Math.round(E.REWARD[0] + E.REWARD[1] * o.km));
  assert.equal(o.debt, Math.round((E.CARGO[0] + E.CARGO[1] * o.km) * E.DEBT_K));
  assert.ok(o.ambushAt >= E.AMBUSH[0] && o.ambushAt <= E.AMBUSH[1]);
  assert.deepEqual(s.escortOffer('tiro'), o);
  assert.equal(s.escortBlock('tiro'), '');
});

test('aceptar, zarpar, emboscada cerca, ahuyentarlos y llegar: premio e influencia', () => {
  const s = fresh();
  s.influence.tiro = s.influence.sidon = 0;
  assert.equal(s.acceptEscort('tiro'), true);
  const e = s.escort,
    m0 = s.money;
  assert.equal(e.phase, 'wait');
  assert.match(s.escortBlock('tiro'), /Ya escoltas/);
  s.escortGo();
  assert.equal(e.phase, 'sail');
  s.escortNear = true;
  s.advance((e.dur * e.ambushAt) / 1000 + 1);
  assert.equal(e.phase, 'attack', 'le salen los piratas y estás cerca');
  const p = s.escortProgress();
  s.advance(120);
  assert.equal(s.escortProgress(), p, 'parado mientras lo atacan');
  s.escortClear();
  assert.equal(e.phase, 'sail');
  s.advance(e.dur / 1000 + 5);
  assert.equal(s.escort, null);
  assert.equal(s.escortResult.ok, true);
  assert.equal(s.money - m0 >= e.reward - 30, true, 'premio (menos algún sueldo)');
  assert.equal(s.influenceAt('tiro'), E.INFLUENCE[0]);
  assert.equal(s.influenceAt(e.to), E.INFLUENCE[1]);
});

test('si no estás cerca cuando le salen, lo capturan: deuda e influencia', () => {
  const s = fresh();
  s.influence.tiro = 50;
  s.acceptEscort('tiro');
  const e = s.escort;
  s.advance(E.WAIT_MIN * 60 + 1); // zarpa solo al acabar la espera
  assert.equal(e.phase, 'sail');
  s.escortNear = false;
  const m0 = s.money;
  s.advance((e.dur * e.ambushAt) / 1000 + 1);
  assert.equal(s.escort, null);
  assert.equal(s.escortResult.ok, false);
  assert.match(s.escortResult.text, /no estabas cerca/);
  assert.ok(m0 - s.money >= e.debt);
  assert.equal(s.influenceAt('tiro'), 50 - E.FAIL_INFLUENCE);
});

test('los piratas: sus flechas y su espolón dañan el casco; hundido o abordado, lo pierdes', () => {
  const s = fresh();
  s.acceptEscort('tiro');
  const T = s.escortTarget;
  assert.equal(T.volleySize('flechas'), 0, 'el mercante no dispara');
  assert.deepEqual(T.takeVolley(10), { killed: [], destroyed: false });
  assert.equal(s.escort.hull, E.HULL - 10 * B.PIRATES.HIT_HULL);
  assert.equal(T.rammed(100), true);
  assert.match(s.escortResult.text, /hundido/);
  s.acceptEscort('sidon');
  s.escortTarget.board('lembos', 10, 'defend', 'armados');
  assert.match(s.escortResult.text, /abordado/);
});

test('guardado: la escolta sigue; si lo atacaban al cerrar, al volver sigue su camino', () => {
  const s = fresh();
  s.acceptEscort('tiro');
  s.escortGo();
  s.escortNear = true;
  s.advance((s.escort.dur * s.escort.ambushAt) / 1000 + 1);
  assert.equal(s.escort.phase, 'attack');
  const saved = JSON.parse(JSON.stringify(serialize(s)));
  const again = fresh(saved);
  assert.equal(again.escort.phase, 'sail');
  assert.equal(again.escort.spawned, true, 'no le vuelven a salir');
  assert.equal(again.escort.name, s.escort.name);
  saved.escort.to = 'roma';
  assert.equal(fresh(saved).escort, null);
});

test('los piratas de la escolta van a por el mercante y, si ya no está, se van', () => {
  const land = { ports: [], inside: () => false, seaDist: () => 1000 };
  const pr = new Pirates(land, () => 0.3);
  pr.next = 1e9;
  const s = fresh();
  s.acceptEscort('tiro');
  s.escortGo();
  const merchant = { x: 0, y: 0, h: 0, v: 0, mode: 'sail' };
  pr.spawnEscort(merchant, [
    ['hemiolia', 'armados'],
    ['lembos', 'armados'],
  ]);
  assert.deepEqual(
    pr.list.map(p => [p.type, p.preyId, p.mode]),
    [
      ['hemiolia', 'escort', 'chase'],
      ['lembos', 'escort', 'chase'],
    ],
  );
  assert.ok(pr.list.every(p => Math.abs(Math.hypot(p.x, p.y) - E.AMBUSH_DIST) < 1));
  const ship = { x: 5000, y: 0, h: 0, v: 0, mode: 'sail' };
  pr.update(0.1, ship, s, [{ id: 'escort', ship: merchant }]);
  assert.ok(pr.list.every(p => p.preyId === 'escort' && p.mode !== 'flee'));
  pr.update(0.1, ship, s, []);
  assert.ok(pr.list.every(p => !p.escort && p.mode === 'flee'));
  assert.equal(MIN, 60000);
});

test('bloqueos de la escolta, ciudades raras y el mercante visto por los piratas (números exactos)', () => {
  const s = fresh();
  assert.equal(s.escortOffer('nada'), null, 'una ciudad que no existe no ofrece');
  assert.equal(s.acceptEscort('nada'), false);
  s.prison = { city: 'tiro', until: s.t + 10 * MIN };
  assert.match(s.escortBlock('tiro'), /prisión/);
  s.prison = null;
  s.voyage = { id: 'x' };
  assert.match(s.escortBlock('tiro'), /de viaje/);
  s.voyage = null;
  assert.equal(s.acceptEscort('tiro'), true);
  const e = s.escort,
    T = s.escortTarget;
  assert.deepEqual([T.volleySize(), T.shoot(), T.burnStep(), T.shipLevel], [0, null, false, 1], 'el mercante no dispara ni arde');
  assert.equal(T.takeVolley(10).destroyed, false);
  assert.ok(Math.abs(e.hull - (E.HULL - 10 * B.PIRATES.HIT_HULL)) < 1e-9, 'las flechas dañan su casco');
  const m0 = s.money;
  assert.equal(T.rammed(1000), true, 'un espolón fuerte lo hunde');
  assert.equal(s.escort, null);
  assert.equal(s.money, m0 - e.debt, 'y debes su carga');
  assert.match(s.escortResult.text, /hundido/);
  assert.match(s.escortBlock('tiro'), /este turno/, 'el de este turno ya lo escoltaste');
  assert.equal(T.rammed(5), false, 'sin escolta, el golpe no hace nada');
});
