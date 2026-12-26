// Pruebas unitarias de lo que el tutorial (ui/tutorial.js) pide a la partida: saber si es nueva y
// poner su primer encargo (state.tutorialOffer, Missions.deliverOf).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Missions } from '../../src/game/missions.js';
import { fresh, town, city } from './helpers.mjs';

test('tutorial: la partida sabe si es nueva', () => {
  const s = fresh();
  assert.equal(s.isNew, true);
  s.save();
  assert.equal(fresh({ ...JSON.parse(s.storage.getItem('ships.partida.v1')) }).isNew, false);
});

test('tutorial: el primer encargo va el primero, no se repite y solo si la ciudad lo necesita', () => {
  const s = town(); // todas las ciudades, pueblos (la partida de verdad)
  s.offers.tiro = s.offers.tiro.filter(m => m.good !== 'frutas'); // que no haya salido ya por azar
  const n0 = s.offers.tiro.length;
  const id = s.tutorialOffer('tiro', 'frutas', 5);
  const m = s.offers.tiro[0];
  assert.equal(m.id, id);
  assert.deepEqual([m.type, m.from, m.to, m.good, m.qty], ['deliver', 'tiro', 'tiro', 'frutas', 5]);
  assert.equal(s.offers.tiro.length, n0 + 1);
  assert.equal(s.tutorialOffer('tiro', 'frutas', 5), id, 'si ya está, el mismo');
  assert.ok(s.accept('tiro', id));
  assert.equal(s.tutorialOffer('tiro', 'frutas', 5), id, 'aceptado, también el mismo');
  assert.equal(s.tutorialOffer('tiro', 'madera', 5), null, 'Tiro (pueblo) no necesita madera');
});

test('tutorial: un encargo de frutas a Tiro que ya había, pero de otra cantidad, no vale', () => {
  const s = town();
  const other = Missions.deliverOf(city('tiro'), [city('sarepta')], { now: s.t, id: s.nextMissionId++, good: 'frutas', qty: 10 });
  s.offers.tiro.unshift(other); // salió por azar en la lista (fallo visto en GitHub: el tutorial pedía 5 y el encargo era de 10)
  const id = s.tutorialOffer('tiro', 'frutas', 5);
  assert.notEqual(id, other.id);
  assert.equal(s.offers.tiro[0].qty, 5);
});

test('tutorial: si el mismo encargo ya había salido por azar, pasa a ser el primero', () => {
  const s = town();
  const extra = { now: s.t, good: 'frutas', qty: 5 };
  const same = Missions.deliverOf(city('tiro'), [city('sarepta')], { ...extra, id: s.nextMissionId++ });
  const other = Missions.deliverOf(city('tiro'), [city('sarepta')], { ...extra, id: s.nextMissionId++, qty: 10 });
  s.offers.tiro = [other, same];
  assert.equal(s.tutorialOffer('tiro', 'frutas', 5), same.id);
  assert.deepEqual(
    s.offers.tiro.map(m => m.id),
    [same.id, other.id],
  );
});

test('tutorial: deliverOf calcula plazo y premio como un encargo normal', () => {
  const c = city('tiro'),
    others = [city('sarepta'), city('aco')];
  const m = Missions.deliverOf(c, others, { now: 1000, id: 7, good: 'frutas', qty: 5 });
  const r = Missions.deliverOffer(c, others, 1000, 7, () => 0); // la misma ciudad, otro azar
  assert.equal(m.id, 7);
  assert.equal(m.offered, 1000);
  assert.ok(m.mins >= 20 && m.reward > 0 && m.infl === 7);
  assert.deepEqual(Object.keys(m).sort(), Object.keys(r).sort());
});
