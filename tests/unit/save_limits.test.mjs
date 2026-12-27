// Pruebas unitarias de los límites de una partida leída (game/save.js): una importada o dañada con
// horas o números imposibles no congela el juego ni deja nada para siempre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../../src/game/state.js';
import { SAVE_KEY, sanitize } from '../../src/game/save.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { CITIES, fresh, memory, now } from './helpers.mjs';

const MIN = 60000;
// la partida guardada de una nueva, con lo que cambie edit
const saved = edit => {
  const s = fresh();
  s.save();
  const o = JSON.parse(s.storage.data[SAVE_KEY]);
  edit(o);
  return o;
};
const read = edit => sanitize(saved(edit), CITIES, now());
const open = edit => new GameState(CITIES, memory({ [SAVE_KEY]: JSON.stringify(saved(edit)) }));
const mission = extra => ({
  ...{
    id: 900,
    type: 'transport',
    from: 'tiro',
    to: 'aco',
    good: 'sal',
    qty: 2,
    mins: 20,
    reward: 50,
    infl: 5,
    offered: now(),
    due: now() + 20 * MIN,
  },
  ...extra,
});

test('leer: la próxima noticia y el plazo del préstamo no quedan en un pasado lejano (congelaban el juego)', () => {
  assert.equal(read(o => (o.newsNext = 0)).newsNext, now());
  const loan = read(o => (o.loan = { kind: 'pequeno', city: 'tiro', owe: 240, due: 0, late: 2 })).loan;
  assert.equal(loan.due, now() - 3 * B.UNDERWORLD.LATE_MIN * MIN);
  const s = open(o => (o.loan = { kind: 'pequeno', city: 'tiro', owe: 240, due: 0, late: 0 }));
  assert.deepEqual([s.loan.late, s.loan.owe], [1, 264], 'como mucho, un recargo al abrir');
});

test('leer: nada queda para siempre (préstamo, noticias, asedio y prisión en un futuro lejano)', () => {
  const s = read(o => {
    o.loan = { kind: 'grande', city: 'tiro', owe: 750, due: 1e300, late: 0 };
    o.prison = { city: 'tiro', until: 1e300 };
    o.newsNext = o.siegeNext = 1e300;
  });
  assert.equal(s.loan.due, now() + B.UNDERWORLD.DUE_MIN * MIN);
  assert.equal(s.newsNext, now() + B.NEWS.EVERY_MIN[1] * MIN);
  assert.equal(s.siegeNext, now() + B.SIEGE.EVERY_MIN[1] * MIN);
  assert.ok(s.prison.until <= now() + 24 * 60 * MIN);
});

test('leer: una hora imposible de la partida se descarta', () => {
  for (const last of [1e300, -1e300, -5]) {
    assert.equal(read(o => (o.last = last)).last, null);
    assert.equal(open(o => (o.last = last)).t, now());
  }
});

test('leer: monedas, misiones y mercante con números imposibles', () => {
  assert.equal(read(o => (o.money = 1e300)).money, 1e12);
  for (const bad of [{ qty: 1e300 }, { reward: 1e300 }, { reward: -5 }, { infl: 1e300 }, { due: 1e300 }])
    assert.deepEqual(read(o => (o.active = [mission(bad)])).active, [], JSON.stringify(bad));
  assert.equal(read(o => (o.active = [mission()])).active.length, 1);
  const escort = extra => ({
    ...{ seq: 1, from: 'tiro', to: 'aco', km: 40, name: 'Hanno', reward: 400, debt: 300, hull: 60, accepted: now(), depart: now() },
    ...{ dur: 5 * MIN, hold: null, ambushAt: 0.5, ambush: [], phase: 'sail', spawned: false, ...extra },
  });
  for (const bad of [{ hull: 0 }, { hull: 1e300 }, { dur: 0 }, { reward: 1e300 }])
    assert.equal(read(o => (o.escort = escort(bad))).escort, null);
  assert.ok(read(o => (o.escort = escort())).escort);
});

test('leer: las cargas del contrabando sin su encargo no se quedan en la bodega', () => {
  const cargo = o => o.fleet[0];
  assert.deepEqual(read(o => (cargo(o).cargo = { armas: 4, sal: 2 })).fleet[0].cargo, { sal: 2 });
  const s = read(o => {
    cargo(o).cargo = { armas: 4, sal: 2 };
    o.active = [mission({ good: 'armas', qty: 4, smuggle: true, kind: 'armas', ship: cargo(o).id })];
  });
  assert.deepEqual(s.fleet[0].cargo, { armas: 4, sal: 2 });
});
