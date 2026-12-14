// Pruebas unitarias del compositor de la música (audio/composer.js): notas dentro de la escala,
// acordes alegres, melodías que se repiten (A A B A), compases que caben, el pandero según el
// ambiente y la misma música con la misma semilla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, bar, barSeconds, chord, degree, hz } from '../../src/audio/composer.js';

const inScale = (scale, root, midi) => scale.includes((((midi - root) % 12) + 12) % 12);

test('música: notas de la escala de cada ambiente, dentro del compás y con su volumen', () => {
  assert.equal(Math.round(hz(69)), 440);
  assert.equal(degree('sea', 0), 62, 're, la tónica');
  assert.equal(degree('sea', 5), 74, 'pentatónica: cinco notas y una octava más');
  for (const mood of Object.keys(MOODS)) {
    const M = MOODS[mood];
    for (let n = 0; n < 64; n++) {
      const notes = bar(mood, n, 7);
      for (const x of notes) {
        assert.ok(x.step >= 0 && x.step < 8 && x.step + x.len <= 8 + 3, `${mood}: fuera del compás`);
        assert.ok(x.vel > 0 && x.vel <= 1);
        if (x.inst === 'lyre' || x.inst === 'bass') assert.ok(inScale(M.chords, M.root, x.midi), `${mood}: ${x.midi} fuera de la escala`);
        if (x.inst === 'aulos') assert.ok(inScale(M.melody, M.root, x.midi), `${mood}: ${x.midi} fuera de la melodía`);
      }
      const dums = notes.filter(x => x.inst === 'dum').map(x => x.step);
      assert.deepEqual(
        dums,
        [...M.drum].flatMap((c, i) => (c === 'D' ? [i] : [])),
        'el pandero sigue el patrón del ambiente',
      );
    }
  }
  assert.deepEqual(bar('port', 5, 3), bar('port', 5, 3), 'la misma semilla, la misma música');
  assert.ok(barSeconds('battle') < barSeconds('port') && barSeconds('port') < barSeconds('sea'), 'la batalla va más deprisa');
});

test('música alegre: acordes mayores de tónica, cuarta y quinta, y melodías A A B A que acaban en la tónica', () => {
  // en el mar y el puerto, el primer acorde es mayor (tercera mayor, 4 semitonos)
  for (const mood of ['sea', 'port']) {
    const [a, b, c] = chord(mood, 0);
    assert.deepEqual([b - a, c - a], [4, 7], `${mood}: tónica mayor`);
    assert.deepEqual(chord(mood, 1)[0] - a, 5, 'luego la cuarta');
    assert.deepEqual(chord(mood, 2)[0] - a, 7, 'y la quinta');
  }
  // la melodía: los compases 1 y 2 de cada frase son iguales (A A), el 3 cambia (B)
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
