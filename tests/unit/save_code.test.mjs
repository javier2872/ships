// La partida como texto (game/save_code.js): exportar, leer lo pegado y ponerla en lugar de otra
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../../src/game/state.js';
import { exportCode, readCode, summary } from '../../src/game/save_code.js';
import { serialize, SAVE_KEY, BACKUP_KEY } from '../../src/game/save.js';
import { CITIES, fresh, memory, buyNew } from './helpers.mjs';

const rich = () => {
  const s = fresh();
  s.money = 1e4;
  s.renameShip('Ñandú «Baalat» 𐤀');
  buyNew(s, 'tiro');
  s.money = 4350;
  s.cargo = { trigo: 7 };
  s.warehouses.sidon = { lana: 12 };
  return s;
};

test('exportar y leer: la misma partida, con acentos, comillas y letras fenicias', () => {
  const s = rich(),
    code = exportCode(s, 1.8e12);
  assert.match(code, /^SHIPS1\.[\w-]+\.[0-9a-z]+$/);
  const r = readCode(code);
  assert.deepEqual(r, { when: 1.8e12, save: JSON.parse(JSON.stringify(serialize(s))) });
  assert.deepEqual(summary(r.save, CITIES, s.t), { money: 4350, ships: 2 });
});

test('leer: con saltos de línea y espacios también vale', () => {
  const code = exportCode(rich());
  assert.ok(readCode(`  ${code.replace(/(.{60})/g, '$1\n')}\n`).save);
});

test('leer: vacío, otra cosa, cortada, cambiada o demasiado larga', () => {
  const code = exportCode(rich());
  assert.equal(readCode('  \n').error, 'empty');
  assert.equal(readCode('hola').error, 'format');
  assert.equal(readCode(code.slice(3)).error, 'format');
  assert.equal(readCode(code.slice(0, -400)).error, 'cut');
  assert.equal(readCode(code.replace(/^(.{50})./, (_, a) => `${a}${code[50] === 'A' ? 'B' : 'A'}`)).error, 'cut');
  assert.equal(readCode(`SHIPS1.${'A'.repeat(2e6)}.1`).error, 'format');
});

test('leer: bien copiada, pero dentro no hay una partida', () => {
  // el mismo formato con otros datos: se exporta una partida de mentira
  const fake = extra => exportCode({ ...rich(), fleet: [], markets: {}, ...extra });
  assert.equal(readCode(fake()).error, 'format', 'sin barcos');
});

test('summary no cambia la partida que se va a cargar', () => {
  const { save } = readCode(exportCode(rich()));
  delete save.mapV; // de antes del mapa 2: al abrirla, los barcos fondeados se mueven una vez
  save.fleet[0].pos = { x: 100, y: 200, h: 0 };
  summary(save, CITIES, save.last);
  assert.equal(save.fleet[0].pos.y, 200);
});

test('replaceSave: al abrir de nuevo es la importada; la de antes ya no la pisa y queda de copia', () => {
  const { save } = readCode(exportCode(rich())),
    storage = memory(),
    old = new GameState(CITIES, storage);
  old.money = 77;
  old.save();
  assert.equal(old.replaceSave(save), true);
  old.money = 5;
  old.changed(); // el juego sigue un momento hasta que se abre de nuevo
  assert.equal(JSON.parse(storage.getItem(BACKUP_KEY)).money, 77);
  assert.equal(JSON.parse(storage.getItem(SAVE_KEY)).money, 4350);
  const now = new GameState(CITIES, storage);
  assert.deepEqual([now.money, now.fleet.length, now.shipName, now.isNew], [4350, 2, rich().shipName, false]);
});

test('replaceSave: si no se puede guardar, la partida de ahora sigue igual', () => {
  const { save } = readCode(exportCode(rich()));
  const full = Object.assign(memory(), {
    setItem() {
      throw new Error('lleno');
    },
  });
  const s = new GameState(CITIES, full);
  assert.equal(s.replaceSave(save), false);
  assert.equal(s.storage, full);
  assert.equal(new GameState(CITIES, null).replaceSave(save), false);
});
