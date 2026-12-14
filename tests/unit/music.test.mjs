// Pruebas unitarias del compositor de la música (audio/composer.js): notas dentro de la escala,
// acordes alegres, melodías que se repiten (A A B A), compases que caben, el pandero según la pieza,
// varias piezas por ambiente (también la ciudad y la taberna) y la misma música con la misma semilla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, PIECES, bar, barSeconds, chord, degree, hz } from '../../src/audio/composer.js';

const inScale = (scale, root, midi) => scale.includes((((midi - root) % 12) + 12) % 12);

// todas las notas de una pieza: en su escala, dentro del compás, y el pandero según su patrón
function checkPiece(mood, M, piece) {
  for (let n = 0; n < 64; n++) {
    const notes = bar(mood, n, 7, piece);
    for (const x of notes) {
      assert.ok(x.step >= 0 && x.step < 8 && x.step + x.len <= 8 + 3, `${M.name}: fuera del compás`);
      assert.ok(x.vel > 0 && x.vel <= 1);
      if (x.inst === 'lyre' || x.inst === 'bass') assert.ok(inScale(M.chords, M.root, x.midi), `${M.name}: ${x.midi} fuera de la escala`);
      if (x.inst === 'aulos') assert.ok(inScale(M.melody, M.root, x.midi), `${M.name}: ${x.midi} fuera de la melodía`);
    }
    const dums = notes.filter(x => x.inst === 'dum').map(x => x.step);
    assert.deepEqual(
      dums,
      [...M.drum].flatMap((c, i) => (c === 'D' ? [i] : [])),
      `${M.name}: el pandero sigue su patrón`,
    );
  }
}

test('música: notas de la escala de cada pieza, dentro del compás y con su volumen', () => {
  assert.equal(Math.round(hz(69)), 440);
  assert.equal(degree('sea', 0), 62, 're, la tónica');
  assert.equal(degree('sea', 5), 74, 'pentatónica: cinco notas y una octava más');
  for (const [mood, list] of Object.entries(PIECES)) list.forEach((M, piece) => checkPiece(mood, M, piece));
  assert.deepEqual(bar('port', 5, 3), bar('port', 5, 3), 'la misma semilla, la misma música');
  assert.ok(barSeconds('battle') < barSeconds('port') && barSeconds('port') < barSeconds('sea'), 'la batalla va más deprisa');
});

test('música alegre: acordes mayores de tónica, cuarta y quinta, y melodías A A B A que acaban en la tónica', () => {
  for (const mood of ['sea', 'port']) {
    const [a, b, c] = chord(mood, 0);
    assert.deepEqual([b - a, c - a], [4, 7], `${mood}: tónica mayor`);
    assert.deepEqual(chord(mood, 1)[0] - a, 5, 'luego la cuarta');
    assert.deepEqual(chord(mood, 2)[0] - a, 7, 'y la quinta');
  }
  const tune = (mood, n) =>
    bar(mood, n, 11)
      .filter(x => x.inst === 'aulos')
      .map(x => [x.step, x.midi]);
  let phrases = 0;
  for (let f = 0; f < 20; f++) {
    const A = tune('port', f * 4);
    if (!A.length) continue; // esa frase descansa
    phrases++;
    assert.deepEqual(tune('port', f * 4 + 1), A, 'A A');
    assert.notDeepEqual(tune('port', f * 4 + 2), A, 'B');
    const end = tune('port', f * 4 + 3).at(-1);
    assert.equal((((end[1] - MOODS.port.root) % 12) + 12) % 12, 0, 'la frase acaba en la tónica');
  }
  assert.ok(phrases > 10, 'en el puerto el aulós toca casi siempre');
});

test('música: varias piezas por ambiente, distintas entre sí, y música propia en la ciudad y la taberna', () => {
  assert.deepEqual(Object.keys(PIECES).sort(), ['battle', 'city', 'port', 'sea', 'tavern']);
  for (const [mood, list] of Object.entries(PIECES)) {
    assert.ok(list.length >= 2, `${mood}: al menos dos piezas`);
    assert.equal(new Set(list.map(p => p.name)).size, list.length, 'cada una con su nombre');
    const tunes = list.map((_, piece) => JSON.stringify(bar(mood, 0, 5, piece).filter(x => x.inst === 'aulos' || x.inst === 'lyre')));
    assert.equal(new Set(tunes).size, list.length, `${mood}: cada pieza suena distinta`);
  }
  assert.equal(MOODS.sea, PIECES.sea[0]);
  assert.ok(barSeconds('tavern') < barSeconds('city'), 'la taberna, más animada que el mercado');
});
