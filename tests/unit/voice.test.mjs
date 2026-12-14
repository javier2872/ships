// Pruebas unitarias de la voz de los personajes (audio/voice.js): qué frases lee (las de «»), que
// no repita la misma enseguida y que se calle con el sonido apagado o el juego en segundo plano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Voice, quotesOf } from '../../src/audio/voice.js';

test('voz: lee las frases entre «» y calla con el sonido apagado o en segundo plano', () => {
  assert.deepEqual(quotesOf('Asdrúbal grita: «¡Por Baal! ¡Vienen armados hasta los dientes!»'), [
    '¡Por Baal! ¡Vienen armados hasta los dientes!',
  ]);
  assert.deepEqual(quotesOf('«Ni una palabra a nadie.» Encargo de contrabando aceptado.'), ['Ni una palabra a nadie.']);
  assert.deepEqual(quotesOf('Has comprado 3 de Trigo por 40 monedas.'), [], 'lo que no dice un personaje no se lee');
  const music = { enabled: true, hidden: false },
    v = new Voice(music);
  v.sayQuotes('El viejo: «Escucha bien, patrón…»', 'viejo');
  assert.deepEqual(v.spoken.at(-1), { text: 'Escucha bien, patrón…', who: 'viejo' });
  v.sayQuotes('«Escucha bien, patrón…»', 'viejo');
  assert.equal(v.spoken.length, 1, 'la misma frase no se repite enseguida');
  music.enabled = false;
  v.say('¡A la salud del patrón!');
  music.enabled = true;
  music.hidden = true;
  v.say('¡A la salud del patrón!');
  assert.equal(v.spoken.length, 1, 'con el sonido apagado o en segundo plano no habla');
  music.hidden = false;
  v.say('<b>¡A la salud</b> del patrón!', 'Hanón');
  assert.equal(v.spoken.at(-1).text, '¡A la salud del patrón!', 'sin etiquetas');
});

test('en el APK habla con la voz nativa del móvil, con el tono de cada personaje', () => {
  const said = [];
  const v = new Voice({ enabled: true, hidden: false });
  v.native = { speak: o => said.push(o), stop: () => said.push('stop') };
  assert.equal(v.say('«¡Piratas a babor!»', 'Abibaal'), true);
  v.stop();
  assert.equal(said.length, 2);
  assert.equal(said[0].text, '¡Piratas a babor!');
  assert.ok(said[0].pitch >= 0.5 && said[0].pitch <= 0.82 && said[0].rate >= 0.86 && said[0].rate <= 0.98);
  assert.equal(said[1], 'stop');
});
