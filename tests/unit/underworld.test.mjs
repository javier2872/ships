// Pruebas unitarias del espacio de las mercancías (cada una ocupa según su tamaño) y de los bajos
// fondos (prestamista, perista, contrabando, ronda y dados), con los números exactos de balance.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Goods } from '../../src/data/goods.js';
import { fresh, tick, withRand } from './helpers.mjs';

const U = B.UNDERWORLD;
const MIN = 60000;

test('espacio: cada mercancía ocupa según su tamaño', () => {
  assert.equal(Goods.size('purpura'), 0.5);
  assert.equal(Goods.size('hierro'), 1);
  assert.equal(Goods.size('vino'), 1.5);
  assert.equal(Goods.size('trigo'), 2);
  assert.equal(Goods.size('madera'), 3);
  assert.equal(Goods.space({ purpura: 4, madera: 2, vino: 2 }), 2 + 6 + 3);
  assert.ok(
    Goods.ids.every(id => Goods.size(id) > 0 && Object.hasOwn(Goods.SIZE, id)),
    'todas tienen tamaño',
  );
  const s = fresh();
  s.shipLevel = 2; // gaulo: bodega de 60
  assert.equal(s.capacity, 60);
  assert.equal(B.WAREHOUSE.capacity, 150);
  assert.equal(s.fitsInShip('madera'), 20);
  assert.equal(s.fitsInShip('purpura'), 120);
  s.cargo = { madera: 19 }; // ocupa 57: quedan 3
  assert.equal(s.cargoUsed, 57);
  assert.equal(s.fitsInShip('madera'), 1);
  assert.equal(s.fitsInShip('trigo'), 1);
  assert.equal(s.fitsInShip('purpura'), 6);
});

test('prestamista: un préstamo a la vez, se devuelve con intereses', () => {
  const s = fresh();
  const m0 = s.money;
  assert.ok(s.takeLoan('pequeno', 'tiro'));
  assert.equal(s.money, m0 + 200);
  assert.equal(s.loan.owe, 240);
  assert.equal(s.loan.due, s.t + U.DUE_MIN * MIN);
  assert.equal(s.takeLoan('grande', 'tiro'), false, 'solo uno a la vez');
  assert.equal(s.takeLoan('toString', 'tiro'), false);
  assert.equal(s.repayLoan('sidon'), false, 'solo se devuelve en la ciudad donde lo pediste');
  assert.equal(s.repayLoan(), false);
  assert.ok(s.repayLoan('tiro'));
  assert.equal(s.money, m0 - 40);
  assert.equal(s.loan, null);
  assert.ok(s.takeLoan('grande', 'sidon'));
  assert.equal(s.loan.owe, 750);
  s.money = 10;
  assert.equal(s.repayLoan('sidon'), false, 'sin monedas no se devuelve');
});

test('prestamista: pasado el plazo la deuda sube un 10 % cada 15 min y los matones quitan influencia', () => {
  const s = fresh();
  s.influence.tiro = 30;
  s.takeLoan('pequeno', 'tiro');
  s.t += U.DUE_MIN * MIN;
  s.loanStep();
  assert.equal(s.loan.owe, 240, 'justo al vencer aún no sube');
  s.t += U.LATE_MIN * MIN;
  s.loanStep();
  assert.equal(s.loan.owe, 264);
  assert.equal(s.loan.late, 1);
  assert.equal(s.influence.tiro, 25);
  s.t += 2 * U.LATE_MIN * MIN;
  s.loanStep();
  assert.equal(s.loan.owe, Math.round(Math.round(264 * 1.1) * 1.1));
  assert.equal(s.influence.tiro, 15);
});

test('perista: compra la carga libre al 60 % del precio base', () => {
  const s = fresh();
  assert.equal(s.fencePrice('purpura'), Math.floor(Goods.price('purpura') * 0.6));
  s.cargo = { purpura: 5 };
  const m0 = s.money;
  assert.equal(s.fence('purpura', 3), 3);
  assert.equal(s.cargo.purpura, 2);
  assert.equal(s.money, m0 + 3 * s.fencePrice('purpura'));
  assert.equal(s.fence('purpura', 99), 2);
  assert.equal(s.fence('purpura', 1), 0);
});

test('contrabando: encargo de los piratas, premio alto y riesgo al entregarlo', () => {
  const s = fresh();
  const o = s.smuggleOffer('tiro');
  assert.ok(o && o.smuggle && o.from === 'tiro' && o.to !== 'tiro');
  assert.ok(s.cityById('tiro').produce.includes(o.good));
  assert.deepEqual(s.smuggleOffer('tiro'), o, 'el mismo encargo en el mismo turno');
  assert.ok(s.acceptSmuggle('tiro'));
  assert.equal(s.smuggleOffer('tiro'), null, 'uno por turno');
  const m = s.active.at(-1);
  assert.ok(m.smuggle);
  assert.equal(s.cargo[o.good], o.qty);
  // te pillan: requisan la carga, multa e influencia
  s.influence[m.to] = 40;
  const m0 = s.money;
  assert.equal(
    withRand(0.1, () => s.deliver(m.id, m.to)),
    'caught',
  );
  assert.equal(s.cargo[o.good] || 0, 0);
  assert.equal(s.money, m0 - Math.round(m.reward * U.SMUGGLE.FINE_K));
  assert.equal(s.influence[m.to], 30);
  assert.ok(!s.active.includes(m));
  // al turno siguiente, nuevo encargo; esta vez no te pillan
  tick(B.SLOT_MIN * MIN);
  s.t += B.SLOT_MIN * MIN;
  assert.ok(s.acceptSmuggle('tiro'));
  const m2 = s.active.at(-1),
    m1 = s.money;
  assert.equal(
    withRand(0.9, () => s.deliver(m2.id, m2.to)),
    true,
  );
  assert.equal(s.money, m1 + m2.reward);
});

test('ronda de vino y dados: suben la moral, cuestan monedas y esperan su turno', () => {
  const s = fresh();
  for (const x of s.sailors) x.morale = 40;
  const m0 = s.money;
  assert.equal(s.roundCost, U.ROUND_PER_SAILOR * s.crew);
  assert.ok(s.buyRound());
  assert.equal(s.money, m0 - s.roundCost);
  assert.ok(s.sailors.every(x => x.morale === 55));
  assert.equal(s.buyRound(), false, 'una ronda por hora');
  assert.equal(s.roundWait(), U.ROUND_MIN);
  assert.equal(
    withRand(1, () => s.playDice()),
    U.DICE_MORALE[1],
  );
  assert.ok(s.sailors.every(x => x.morale === 75));
  assert.equal(s.playDice(), 0, 'otra partida en 10 min');
  s.t += U.DICE_MIN * MIN;
  assert.equal(
    withRand(0, () => s.playDice()),
    U.DICE_MORALE[0],
  );
  s.t += U.ROUND_MIN * MIN;
  s.buyRound();
  assert.ok(s.sailors.every(x => x.morale === 95));
  s.t += U.ROUND_MIN * MIN;
  s.buyRound();
  assert.ok(
    s.sailors.every(x => x.morale === 100),
    'nunca más de 100',
  );
});

test('bajos fondos: el préstamo, el contrabando y las rondas se guardan y se comprueban', () => {
  const s = fresh();
  s.takeLoan('grande', 'tiro');
  s.acceptSmuggle('sidon');
  s.buyRound();
  s.save();
  const raw = JSON.parse(s.storage.getItem(Object.keys(s.storage.data).find(k => !k.endsWith('copia'))));
  const r = fresh(raw);
  assert.deepEqual(r.loan, s.loan);
  assert.ok(r.active.some(m => m.smuggle));
  assert.equal(r.roundT, s.roundT);
  assert.deepEqual(r.smuggleTaken, s.smuggleTaken);
  const bad = fresh({
    ...raw,
    loan: { kind: 'toString', city: 'tiro', owe: 5, due: 1, late: 0 },
    smuggleTaken: { atlantida: 3 },
    roundT: 'x',
  });
  assert.equal(bad.loan, null);
  assert.deepEqual(bad.smuggleTaken, {});
  assert.equal(bad.roundT, 0);
});
