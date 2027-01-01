// Pruebas unitarias de qué piden los encargos (mejora 4 de Javier, 2027-01-01): un encargo de llevar
// solo pide lo que ya vende alguna otra ciudad con su tamaño de ahora, porque crecer lleva su tiempo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Missions } from '../../src/game/missions.js';
import { CITIES, newGame, town } from './helpers.mjs';

// un generador de números al azar con semilla (el de los encargos usa el suyo)
const rng = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

function offersIn(cities) {
  const out = [];
  for (let seed = 1; seed <= 300; seed++)
    for (const c of cities) {
      const m = Missions.make(c, cities, 0, seed, rng(seed * 31 + c.id.length));
      if (m) out.push(m);
    }
  return out;
}

for (const [name, start] of [
  ['partida nueva de verdad', newGame],
  ['todas pueblos', town],
])
  test(`encargos (${name}): solo se pide llevar lo que otra ciudad ya vende`, () => {
    start(); // ata las ciudades a los tamaños de esta partida
    const cities = CITIES.filter(c => c.port),
      offers = offersIn(cities),
      delivers = offers.filter(m => m.type === 'deliver');
    assert.ok(delivers.length > 100, `hay encargos de llevar (${delivers.length})`);
    const bad = delivers.filter(m => !cities.some(o => o.id !== m.to && o.produce.includes(m.good)));
    assert.deepEqual([...new Set(bad.map(m => `${m.to}:${m.good}`))], []);
  });
