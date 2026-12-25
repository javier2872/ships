// core/view.js: la perspectiva y el paso del mar a la pantalla (screenOf)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SE, screenOf } from '../../src/core/view.js';

test('screenOf: el barco (la cámara) en el centro; el norte-sur acortado por SE y todo por el zoom', () => {
  const toS = screenOf({ x: 1000, y: 2000, z: 0.5 }, 800, 400);
  assert.deepEqual(toS(1000, 2000), [400, 200]);
  assert.deepEqual(toS(1200, 2000), [500, 200]);
  assert.deepEqual(toS(1000, 2200), [400, 200 + 200 * SE * 0.5]);
});
