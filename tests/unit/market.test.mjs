// Pruebas unitarias del mercado (game/market.js) y de la generación de misiones (game/missions.js)
// con los números exactos de balance.js: precios según existencias, compra y venta unidad a
// unidad, rebaja por influencia, recuperación con el tiempo, guardado; distancias, plazos, premios,
// deudas, niveles, textos y encargos válidos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Goods } from '../../src/data/goods.js';
import { Market } from '../../src/game/market.js';
import { Missions } from '../../src/game/missions.js';
import { Noise } from '../../src/core/noise.js';
import { CITIES, city } from './helpers.mjs';

const MIN = 60000;

test('mercado: qué produce y qué necesita, y existencias iniciales en su rango', () => {
  for (const c of CITIES) {
    const m = new Market(c);
    assert.deepEqual(m.produce, c.produce);
    assert.deepEqual(m.needs, c.needs);
    const need = Math.round(B.NEED_TARGET * Market.sizeK(c));
    for (const id of c.produce) {
      assert.equal(m.goods[id].target, B.PRODUCE_TARGET);
      assert.ok(m.stock(id) >= B.PRODUCE_TARGET * 0.8 - 0.5 && m.stock(id) <= B.PRODUCE_TARGET * 1.2 + 0.5, `${c.id} ${id} ${m.stock(id)}`);
    }
    for (const id of c.needs) {
      assert.equal(m.goods[id].target, need);
      assert.ok(m.stock(id) >= need * 0.1 - 0.5 && m.stock(id) <= need * 0.5 + 0.5, `${c.id} ${id} ${m.stock(id)}`);
    }
  }
  assert.equal(new Market(city('tiro')).stock('oro'), 0, 'lo que no hay: 0');
  assert.equal(Market.sizeK({ size: 9 }), 1, 'tamaño raro: ×1');
});

test('mercado: existencias guardadas, y las raras se ignoran', () => {
  const saved = { telas: 12, purpura: -3, pescado: 'x', lana: 7.8, oro: 50 };
  const m = new Market(city('tiro'), saved);
  assert.equal(m.stock('telas'), 12);
  assert.equal(m.stock('lana'), 7);
  assert.notEqual(m.stock('purpura'), -3);
  assert.equal(typeof m.stock('pescado'), 'number');
  assert.equal(m.goods.oro, undefined);
  assert.deepEqual(new Market(city('tiro'), m.save()).save(), m.save());
});

test('mercado: precio según existencias, con el margen de compra y venta y la rebaja por influencia', () => {
  const m = new Market(city('sidon'));
  const T = m.goods.telas.target,
    base = Goods.price('telas') * B.PRODUCE_K;
  assert.equal(m.priceAt('telas', T), base); // existencias normales: ×1
  assert.equal(m.priceAt('telas', 0), base * 1.5); // sin existencias: ×1,5
  assert.equal(m.priceAt('telas', 2 * T), base * 0.5); // el doble: ×0,5
  assert.equal(m.priceAt('telas', 10 * T), base * 0.5, 'nunca baja de ×0,5');
  assert.equal(m.priceAt('oro', 5), 0);
  const lana = Goods.price('lana') * B.NEED_K;
  assert.equal(m.priceAt('lana', m.goods.lana.target), lana);
  assert.equal(m.buyPrice('telas', T), Math.ceil(base * (1 + B.SPREAD)));
  assert.equal(m.sellPrice('lana', m.goods.lana.target), Math.floor(lana * (1 - B.SPREAD)));
  assert.equal(m.buyPrice('telas', T, 0.1), Math.ceil(base * (1 + B.SPREAD) * 0.9));
  assert.equal(m.sellPrice('lana', m.goods.lana.target, 0.1), Math.floor(lana * (1 - B.SPREAD) * 1.1));
  assert.equal(m.sellPrice('sal', 10 ** 6), Math.max(1, Math.floor(Goods.price('sal') * B.NEED_K * 0.5 * (1 - B.SPREAD))));
  assert.ok(m.buyPrice('oro') >= 1 && m.sellPrice('oro') >= 1, 'nunca menos de 1');
});

test('mercado: cada unidad cambia el precio de la siguiente', () => {
  const m = new Market(city('sidon'));
  m.goods.telas.stock = 10;
  const expected = [10, 9, 8].reduce((t, s) => t + m.buyPrice('telas', s), 0);
  assert.equal(m.costToBuy('telas', 3), expected);
  m.goods.lana.stock = 4;
  assert.equal(
    m.valueToSell('lana', 3),
    [4, 5, 6].reduce((t, s) => t + m.sellPrice('lana', s), 0),
  );
  assert.equal(m.costToBuy('telas', 0), 0);
});

test('mercado: con el tiempo produce hasta su tope y consume lo que necesita, sin bajar de 0', () => {
  const m = new Market(city('sidon'));
  m.goods.telas.target = 0; // sin telas, para ver solo la lana que consume la ciudad
  const T = m.goods.purpura.target,
    N = m.goods.lana.target;
  m.goods.purpura.stock = T;
  m.goods.lana.stock = N;
  m.tick(B.RECOVER_S / 2); // medio turno: la mitad de lo normal
  assert.equal(m.goods.purpura.stock, T + Math.floor(T / 2));
  assert.equal(m.goods.lana.stock, N - Math.floor(N / 2));
  m.tick(B.RECOVER_S * 10);
  assert.equal(m.goods.purpura.stock, Math.round(T * B.PRODUCE_CAP), 'tope de lo que produce');
  assert.equal(m.goods.lana.stock, 0, 'no baja de 0');
  // la fracción se acumula: dos medios pasos de una unidad dan una unidad
  const m2 = new Market(city('sidon'));
  m2.goods.telas.target = 0; // el taller de telas no gasta lana
  m2.goods.lana.stock = 20;
  const half = B.RECOVER_S / m2.goods.lana.target / 2;
  m2.tick(half);
  assert.equal(m2.goods.lana.stock, 20);
  m2.tick(half);
  assert.equal(m2.goods.lana.stock, 19);
});

test('mercado: un taller de la ciudad gasta sus materias y sin ellas se para', () => {
  const m = new Market(city('sidon')); // Sidón: telas ← lana + púrpura
  const g = m.goods.telas;
  g.stock = 0;
  m.goods.lana.stock = 5;
  m.goods.purpura.stock = 100;
  m.goods.purpura.target = 0; // que la púrpura no crezca sola
  m.goods.lana.target = 0; // ni la ciudad gaste lana
  m.tick(B.RECOVER_S); // querría hacer `target` telas, pero solo hay 5 de lana
  assert.equal(g.stock, 5);
  assert.equal(m.goods.lana.stock, 0);
  assert.equal(m.goods.purpura.stock, 95);
  assert.deepEqual(m.stalled('telas'), ['lana']);
  assert.deepEqual(m.stalled('purpura'), [], 'una materia prima no se para');
  m.tick(B.RECOVER_S);
  assert.equal(g.stock, 5, 'sin lana, parado');
  m.goods.lana.stock = 3;
  assert.deepEqual(m.stalled('telas'), []);
});

test('misiones: distancias, plazos, deuda, niveles e influencia', () => {
  const a = { port: [0, 0] },
    b = { port: [300, 400] };
  assert.equal(Missions.km(a, b), 5);
  const [ta, tk, tmax] = B.TRANSPORT_MIN,
    [da, dk, dmax] = B.DELIVER_MIN;
  assert.equal(Missions.transportMin(10), Math.round(ta + 10 / tk));
  assert.equal(Missions.transportMin(10 ** 4), tmax);
  assert.equal(Missions.deliverMin(10), Math.round(da + 10 / dk));
  assert.equal(Missions.deliverMin(10 ** 4), dmax);
  assert.equal(Missions.debt({ type: 'transport', good: 'telas', qty: 5 }), Math.round(5 * Goods.price('telas') * B.TRANSPORT_DEBT_K));
  assert.equal(Missions.debt({ type: 'deliver', good: 'telas', qty: 5 }), 0);
  assert.equal(Missions.bonus(50.9), 50 * B.INFLUENCE_BONUS);
  const names = B.LEVELS.map(([, n]) => n);
  for (const [min, name] of B.LEVELS) {
    assert.equal(Missions.level(min), name);
    if (min > 0) assert.equal(Missions.level(min - 0.1), names[names.indexOf(name) + 1], `justo por debajo de ${min}`);
  }
  assert.equal(Missions.slot(B.SLOT_MIN * MIN * 3 + 1), 3);
});

test('misiones: tiempo que queda y textos', () => {
  assert.equal(Missions.timeText(0), 'se acabó el plazo');
  assert.equal(Missions.timeText(30000), 'menos de 1 min');
  assert.equal(Missions.timeText(12 * MIN), '12 min');
  assert.equal(Missions.timeText(60 * MIN), '1 h');
  assert.equal(Missions.timeText(65 * MIN), '1 h 5 min');
  const name = id => ({ tiro: 'Tiro', sidon: 'Sidón' })[id];
  assert.equal(Missions.text({ type: 'deliver', qty: 5, good: 'lana', to: 'tiro' }, name), 'Llevar 5 de lana a Tiro');
  assert.equal(
    Missions.text({ type: 'transport', qty: 10, good: 'telas', from: 'tiro', to: 'sidon' }, name),
    'Transportar 10 de telas de Tiro a Sidón',
  );
});

test('misiones: encargos generados con sus números exactos', () => {
  for (const c of CITIES) {
    const r = Noise.rng(c.id.length * 31 + 7);
    for (let i = 0; i < 60; i++) {
      const m = Missions.make(c, CITIES, 1000, i, r);
      assert.equal(m.from, c.id);
      assert.equal(m.offered, 1000);
      assert.equal(m.due, 0);
      if (m.type === 'deliver') {
        assert.equal(m.to, c.id);
        assert.ok(c.needs.includes(m.good));
        assert.ok(m.qty >= 5 && m.qty % 5 === 0 && m.qty <= 20 * Market.sizeK(c) + 5, `${c.id} ${m.qty}`);
        assert.equal(m.reward, Math.round(m.qty * Goods.price(m.good) * B.DELIVER_REWARD[0] + B.DELIVER_REWARD[1]));
        assert.equal(m.infl, 6 + Math.round(m.qty / 5));
        const src = CITIES.filter(o => o !== c && o.produce.includes(m.good));
        assert.equal(m.mins, Missions.deliverMin(Math.max(...src.map(o => Missions.km(c, o)))));
      } else {
        const to = CITIES.find(o => o.id === m.to);
        assert.notEqual(m.to, c.id);
        assert.ok(c.produce.includes(m.good));
        assert.ok([5, 10, 15].includes(m.qty));
        assert.ok(to.needs.includes(m.good), `${c.id}: ${m.good} a ${m.to}, que no lo necesita`); // pedido por Javier el 2026-12-26 (antes, al revés)
        const km = Missions.km(c, to);
        assert.equal(m.mins, Missions.transportMin(km));
        assert.equal(m.reward, Math.round(B.TRANSPORT_REWARD[0] + B.TRANSPORT_REWARD[1] * m.qty + (B.TRANSPORT_REWARD[2] * km) / 10));
        assert.equal(m.infl, 5 + Math.round(m.qty / 5));
      }
    }
  }
});

test('misiones: reponer encargos (quita los caducados y completa cada ciudad)', () => {
  const now = 50 * B.SLOT_MIN * MIN,
    st = { offers: {}, nextMissionId: 1 };
  st.offers.tiro = [
    { id: 99, offered: now - B.OFFER_MIN * MIN },
    { id: 98, offered: now - 1 },
  ];
  Missions.refresh(st, CITIES, now);
  for (const c of CITIES) assert.equal(st.offers[c.id].length, B.OFFERS_PER_CITY);
  const ids = st.offers.tiro.map(m => m.id);
  assert.ok(!ids.includes(99), 'el caducado se va');
  assert.ok(ids.includes(98), 'el vigente se queda');
  assert.equal(st.offerSlot, Missions.slot(now));
  // la misma hora da los mismos encargos (con semilla)
  const again = { offers: {}, nextMissionId: 1 };
  Missions.refresh(again, CITIES, now);
  const a = { offers: {}, nextMissionId: 1 };
  Missions.refresh(a, CITIES, now);
  assert.deepEqual(again.offers, a.offers);
});
