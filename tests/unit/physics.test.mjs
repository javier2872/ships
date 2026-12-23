// Física del barco (ship/physics.js) sin navegador: vela, remos, cansancio, timón y atraque.
// El viento es de mentira: sopla siempre igual (s = fuerza 0..1, dir = hacia dónde sopla).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../../src/ship/physics.js';
import { BALANCE as B } from '../../src/game/balance.js';

const wind = (s, dir) => ({ sample: () => ({ s, dir, vx: Math.cos(dir) * s * 20, vy: -Math.sin(dir) * s * 20 }) });
// avanza `sec` segundos a 60 fotogramas por segundo (y llama a each en cada uno)
const run = (ship, w, sec, each = null) => {
  for (let i = 0; i < sec * 60; i++) {
    ship.update(1 / 60, w);
    if (each) each(i / 60);
  }
};
const sailing = (h = 0) => {
  const s = new Ship(0, 0);
  s.h = s.desired = h;
  return s;
};

test('vela: viento máximo a favor ×2, de través ×1 y de proa se para', () => {
  const a = sailing(),
    b = sailing(),
    c = sailing();
  run(a, wind(1, 0), 40);
  run(b, wind(1, Math.PI / 2), 40, () => b.steer(0));
  run(c, wind(1, Math.PI), 40, () => c.steer(0));
  assert.ok(Math.abs(a.v - 2 * Ship.BASE) < 1, `a favor: ${a.v}`);
  assert.ok(Math.abs(b.v - Ship.BASE) < 1, `de través: ${b.v}`);
  assert.equal(c.v, 0, 'de proa, parado del todo');
});

test('vela arriada y sin remar: el barco se queda quieto (sin deriva con viento flojo)', () => {
  const s = sailing();
  s.sailUp = false;
  run(s, wind(0.5, 0), 30);
  assert.equal(s.v, 0);
  assert.equal(s.dvx, 0);
  assert.equal(s.dvy, 0);
  assert.equal(s.groundSpeed, 0);
});

test('sin nadie al timón, con la vela izada, el barco gira hasta tener el viento por la popa', () => {
  const s = sailing(0);
  run(s, wind(0.6, Math.PI / 2), 40);
  assert.ok(Math.abs(s.h - Math.PI / 2) < 0.15, `rumbo ${s.h}`);
  const f = sailing(0);
  f.sailUp = false;
  run(f, wind(0.6, Math.PI / 2), 40);
  assert.ok(Math.abs(f.h) < 1e-6, 'con la vela arriada no gira solo');
});

test('remar: solo con la vela arriada; más rápido a ritmo rápido; se cansan y se recuperan', () => {
  const up = sailing();
  assert.equal(up.stroke(), false, 'con la vela izada no se rema');
  const row = (gap, sec) => {
    const s = sailing();
    s.sailUp = false;
    s.oars = 8;
    let next = 0;
    run(s, wind(0, 0), sec, t => {
      if (t >= next) {
        s.stroke();
        next = t + gap;
      }
    });
    return s;
  };
  const slow = row(1.2, 8),
    fast = row(0.5, 8);
  assert.ok(slow.v > 0, 'remando avanza');
  assert.ok(Math.abs(slow.pace - 1) < 0.05 && Math.abs(fast.pace - B.ROW_PACE_MAX) < 0.05, `ritmo ${slow.pace} / ${fast.pace}`);
  assert.ok(fast.v > slow.v, 'a ritmo rápido, más deprisa');
  assert.ok(fast.energy < slow.energy, 'remar deprisa cansa más');
  const tired = row(0.5, 40);
  assert.ok(tired.exhausted || tired.energy < 0.3, `remando 40 s deprisa se agotan (${tired.energy})`);
  run(tired, wind(0, 0), 15);
  assert.equal(tired.exhausted, false, 'descansando se recuperan');
  assert.ok(tired.energy > 0.9);
});

test('ritmo y verga: números exactos', () => {
  assert.equal(Ship.paceFor(B.STROKE_S), 1);
  assert.equal(Ship.paceFor(0.1), B.ROW_PACE_MAX);
  assert.equal(Ship.paceFor(10), B.ROW_PACE_MIN);
  assert.equal(Ship.yardFor(0), 0, 'viento de popa: verga sin girar');
  assert.ok(Math.abs(Ship.yardFor(Math.PI / 2) - Math.PI / 4) < 1e-9, 'de través, la mitad');
  assert.equal(Ship.yardFor(Math.PI - 0.01, -0.5), -Math.min(B.YARD_MAX, (Math.PI - 0.01) / 2), 'casi de proa, se queda en su banda');
  assert.deepEqual([Ship.listFor(80), Ship.listFor(40), Ship.listFor(10)], [0, 0.07, 0.13]);
});

test('atracar y zarpar: recorre el camino, queda amarrado con sus amarras y vuelve a navegar', () => {
  const berth = { x: 400, y: 0, h: 0, ax: 200, ay: 0, ux: 1, uy: 0, nx: 0, ny: 1, rings: [[400, 20]] },
    city = { berths: [berth] },
    s = sailing(0);
  assert.equal(s.moorLines(), null, 'navegando no hay amarras');
  assert.equal(s.undock(), false, 'navegando no se zarpa');
  assert.equal(s.dock(city), true);
  assert.equal(s.dock(city), false, 'ya está atracando');
  run(s, wind(0.5, 0), 30);
  assert.equal(s.mode, 'docked');
  assert.ok(Math.hypot(s.x - berth.x, s.y - berth.y) < 2, 'en su amarradero');
  assert.ok(s.moorLines().pts.length === 1, 'con sus amarras');
  assert.ok(s.renderState().rowK < 0.05, 'atracado no rema');
  assert.equal(s.undock(), true);
  run(s, wind(0.5, 0), 30);
  assert.equal(s.mode, 'sail');
  assert.ok(Math.hypot(s.x - berth.ax, s.y - berth.ay) < 2, 'sale ciando hasta la entrada del muelle');
});

test('sin amarradero ni camino, la maniobra se deja y vuelve a navegar', () => {
  const s = sailing();
  assert.equal(s.dock({ berths: [] }), false);
  s.mode = 'docking';
  s.berth = null;
  run(s, wind(0.5, 0), 0.1);
  assert.equal(s.mode, 'sail');
});
