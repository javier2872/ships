// Resolución adaptable (core/resolution.js): baja si el juego va lento, sube si va sobrado un buen
// rato y, si al subir vuelve a ir lento, espera cada vez más antes de reintentarlo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Resolution } from '../../src/core/resolution.js';

// n ventanas de medida (2 s) seguidas, todas lentas (25 fps) o todas sobradas (62,5 fps):
// fotogramas de 40 o 16 ms, que encajan exactos en cada ventana
const SLOW = 40,
  FAST = 16,
  MID = 20; // 50 fps: ni sube ni baja
const windows = (r, frameMs, n) => {
  let changed = 0;
  for (let i = 0; i < (n * Resolution.WINDOW_MS) / frameMs; i++) if (r.frame(frameMs)) changed++;
  return changed;
};

test('resolución: escalones según la pantalla del móvil', () => {
  assert.deepEqual(new Resolution(2).levels, [2, 1.5, 1.25, 1]);
  assert.deepEqual(new Resolution(3).levels, [2, 1.5, 1.25, 1]); // como mucho 2
  assert.deepEqual(new Resolution(1.75).levels, [1.75, 1.5, 1.25, 1]);
  assert.deepEqual(new Resolution(1).levels, [1]);
  assert.deepEqual(new Resolution(0).levels, [1]);
  assert.equal(new Resolution(2).dpr, 2); // se empieza con la mejor
});

test('resolución: lenta, baja un escalón por ventana hasta 1×; a 50 fps se queda', () => {
  const r = new Resolution(2);
  for (let i = 0; i < 49; i++) r.frame(SLOW); // aún no hay una ventana entera
  assert.equal(r.dpr, 2);
  r.frame(SLOW);
  assert.equal(r.dpr, 1.5);
  assert.equal(windows(r, SLOW, 2), 2);
  assert.equal(r.dpr, 1);
  assert.equal(windows(r, SLOW, 5), 0); // ya no baja más
  const q = new Resolution(2);
  assert.equal(windows(q, MID, 30), 0); // entre 40 y 56 fps: ni sube ni baja
  assert.equal(q.dpr, 2);
});

test('resolución: sobrada 10 s, sube; si vuelve a ir lenta, baja y espera 30 s, luego 60 s', () => {
  const r = new Resolution(2);
  windows(r, SLOW, 1);
  assert.equal(r.dpr, 1.5);
  windows(r, FAST, 4);
  assert.equal(r.dpr, 1.5); // 8 s: aún no
  windows(r, FAST, 1);
  assert.equal(r.dpr, 2); // 10 s: sube
  windows(r, SLOW, 1);
  assert.equal(r.dpr, 1.5); // no aguanta: baja…
  windows(r, FAST, 14);
  assert.equal(r.dpr, 1.5); // …y no reintenta antes de 30 s
  windows(r, FAST, 1);
  assert.equal(r.dpr, 2); // a los 30 s, sí
  windows(r, SLOW, 1);
  assert.equal(r.dpr, 1.5); // vuelve a fallar: ahora espera 60 s
  windows(r, FAST, 29);
  assert.equal(r.dpr, 1.5);
  windows(r, FAST, 1);
  assert.equal(r.dpr, 2);
  windows(r, FAST, 5); // aguanta 10 s arriba: se olvida el castigo
  assert.equal(r.backoff, Resolution.RETRY_MS);
});

test('resolución: los saltos de más de 0,25 s (segundo plano) no cuentan', () => {
  const r = new Resolution(2);
  for (let i = 0; i < 20; i++) assert.equal(r.frame(1000), false); // app en segundo plano
  assert.equal(r.frame(NaN), false);
  assert.equal(r.frame(-5), false);
  assert.equal(r.frames, 0);
  assert.equal(r.dpr, 2);
});
