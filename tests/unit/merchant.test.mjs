// Pruebas unitarias del mercader (game/state_merchant.js): el nombre y la facción que se eligen en
// la primera partida (ui/intro.js), cómo se guardan y cómo se leen las partidas de antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../../src/game/balance.js';
import { SAVE_KEY } from '../../src/game/save.js';
import { randomMerchantName } from '../../src/game/state_merchant.js';
import { fresh } from './helpers.mjs';

const saved = s => JSON.parse(s.storage.getItem(SAVE_KEY));

test('mercader: partida nueva sin elegir; al elegir se guarda y se lee igual', () => {
  const s = fresh();
  assert.equal(s.merchant, null);
  assert.equal(s.merchantName(), 'Mercader');
  assert.equal(s.setMerchant('  Abdmelqart   de   Tiro ', 'fenicios'), 'Abdmelqart de Tiro');
  assert.deepEqual(s.merchant, { name: 'Abdmelqart de Tiro', faction: 'fenicios' });
  assert.deepEqual(fresh(saved(s)).merchant, { name: 'Abdmelqart de Tiro', faction: 'fenicios' });
});

test('mercader: cerrado sin elegir, al volver hay que elegir otra vez', () => {
  const s = fresh();
  s.save();
  const back = fresh(saved(s));
  assert.equal(back.isNew, false);
  assert.equal(back.merchant, null);
});

test('mercader: nombre vacío, demasiado largo o facción cerrada', () => {
  const s = fresh();
  assert.equal(s.setMerchant('   ', 'fenicios'), '');
  assert.equal(s.setMerchant('Hiram', 'griegos'), '', 'los griegos aún no se pueden elegir');
  assert.equal(s.setMerchant('Hiram', 'toString'), '');
  assert.equal(s.merchant, null);
  const long = 'x'.repeat(40);
  assert.equal(s.setMerchant(long, 'fenicios').length, BALANCE.MERCHANT.NAME_MAX);
  assert.equal(fresh().setMerchant('Tabnit'), 'Tabnit', 'sin facción: la fenicia');
});

test('mercader: una vez elegido, el nombre ya no se cambia', () => {
  const s = fresh();
  assert.equal(s.setMerchant('Hiram', 'fenicios'), 'Hiram');
  assert.equal(s.setMerchant('Tabnit', 'fenicios'), '');
  assert.deepEqual(s.merchant, { name: 'Hiram', faction: 'fenicios' });
  assert.equal(fresh(saved(s)).setMerchant('Tabnit'), '', 'tampoco al volver a abrir');
});

test('mercader: partida de antes (sin el campo) y datos raros', () => {
  const s = fresh();
  s.setMerchant('Hiram', 'fenicios');
  const old = saved(s);
  delete old.merchant;
  const back = fresh(old);
  assert.equal(back.merchant, null, 'una partida de antes elige su nombre una vez');
  assert.equal(back.merchantName(), 'Mercader');
  assert.equal(back.setMerchant('Hiram'), 'Hiram');
  assert.deepEqual(fresh({ ...old, merchant: { name: '<b>', faction: 'egipcios' } }).merchant, { name: '<b>', faction: 'fenicios' });
  for (const bad of [{ name: 7, faction: 'fenicios' }, 'Hiram', { name: '   ' }])
    assert.equal(fresh({ ...old, merchant: bad }).merchant, null, JSON.stringify(bad));
});

test('mercader: los dados dan un nombre de la lista distinto del de ahora', () => {
  for (const r of [0, 0.5, 0.999]) {
    const n = randomMerchantName('Hiram', () => r);
    assert.ok(BALANCE.MERCHANT.NAMES.includes(n));
    assert.notEqual(n, 'Hiram');
  }
});
