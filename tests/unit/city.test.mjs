// Pruebas unitarias de las ciudades que crecen (game/state_city.js, game/city_level.js) y del bronce
// que sustituye a la plata: tamaños, qué produce y necesita cada una, crecer vendiendo y con encargos,
// el mercado que se abre, guardado y partidas de antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Goods } from '../../src/data/goods.js';
import { levelFor } from '../../src/game/city_level.js';
import { serialize } from '../../src/game/save.js';
import { town, fresh, CITIES } from './helpers.mjs';

test('tamaños: pueblo, villa, ciudad y metrópolis con 0, 100, 350 y 850 puntos', () => {
  assert.deepEqual(
    B.CITY_LEVELS.map(L => [L.name, L.at]),
    [
      ['Pueblo', 0],
      ['Villa', 100],
      ['Ciudad', 350],
      ['Metrópolis', 850],
    ],
  );
  assert.deepEqual([0, 99, 100, 349, 350, 849, 850, 1e6].map(levelFor), [1, 1, 2, 2, 3, 3, 4, 4]);
});

test('mercancías: cada una con su nivel y nunca hecha de algo de un nivel más alto', () => {
  assert.equal(Goods.has('plata'), false);
  assert.deepEqual(Goods.inputs('bronce'), ['cobre']);
  for (const id of Goods.ids) {
    assert.ok(Object.hasOwn(Goods.TIER, id), `${id} sin nivel`);
    for (const inp of Goods.inputs(id)) assert.ok(Goods.tier(inp) <= Goods.tier(id), `${id} ← ${inp}`);
  }
  assert.deepEqual(
    Goods.ids.filter(id => Goods.tier(id) === 1),
    ['trigo', 'madera', 'lana', 'sal', 'frutas'],
  );
  assert.deepEqual(
    Goods.ids.filter(id => Goods.tier(id) === 4),
    ['telas', 'purpura'],
  );
});

test('partida nueva: todas son pueblos; Tiro y Sidón no producen nada y todas necesitan algo', () => {
  const s = town(),
    c = id => CITIES.find(x => x.id === id);
  for (const x of CITIES) {
    assert.equal(s.cityLevel(x.id), 1);
    assert.ok(x.needs.length, `${x.id} no necesita nada: no podría crecer`);
    assert.ok([...x.produce, ...x.needs].every(id => Goods.tier(id) === 1));
  }
  assert.deepEqual(c('tiro').produce, []);
  assert.deepEqual(c('sidon').produce, []);
  assert.deepEqual(c('tiro').needs, ['lana', 'sal', 'trigo', 'frutas']);
  assert.deepEqual(c('berito').produce, ['madera', 'sal', 'frutas']);
  assert.deepEqual(s.markets.tiro.produce, []);
  assert.equal(s.maxBuy('tiro', 'telas'), 0, 'un pueblo no vende telas');
  assert.equal(s.cityInfo('tiro').next.name, 'Villa');
});

test('crecer: vendiéndole lo que necesita y con encargos de llevar; abre su mercado y avisa', () => {
  const s = town();
  s.cargo = { lana: 30 };
  assert.equal(s.sell('tiro', 'lana', 30), 30);
  assert.equal(s.growth.tiro, 30);
  assert.equal(s.cityGrew, null);
  s.growCity('tiro', 70);
  assert.equal(s.cityLevel('tiro'), 2);
  assert.deepEqual(s.cityGrew, { city: 'tiro', level: 2, seq: 1 });
  assert.match(s.log[0].text, /Tiro ya es una villa/);
  assert.deepEqual(s.markets.tiro.produce, ['pescado']);
  assert.ok(s.maxBuy('tiro', 'pescado') > 0);
  // un encargo de llevar también cuenta
  const m = {
    id: 99,
    type: 'deliver',
    from: 'tiro',
    to: 'tiro',
    good: 'sal',
    qty: 10,
    offered: s.t,
    mins: 20,
    due: s.t + 1e6,
    reward: 50,
    infl: 5,
  };
  s.active.push(m);
  s.cargo = { sal: 10 };
  assert.equal(s.deliver(99, 'tiro'), true);
  assert.equal(s.growth.tiro, 110);
  s.growCity('tiro', 740);
  assert.equal(s.cityInfo('tiro').name, 'Metrópolis');
  assert.equal(s.cityInfo('tiro').next, null);
  assert.deepEqual(s.markets.tiro.produce, ['telas', 'purpura', 'pescado']);
});

test('encargos y contrabando de un pueblo que no produce nada', () => {
  const s = town();
  for (const m of s.offers.tiro) assert.equal(m.type, 'deliver');
  assert.ok(s.offers.tiro.length > 0);
  for (const m of s.offers.tiro) assert.ok(CITIES.find(c => c.id === 'tiro').needs.includes(m.good));
  const smug = s.smuggleOffer('tiro');
  assert.equal(smug.kind, 'paquetes');
});

test('edificios: solo de lo que la ciudad produce ahora; los de antes siguen produciendo', () => {
  const s = town();
  s.money = 10000;
  s.buyWarehouse('sidon');
  const sidon = CITIES.find(c => c.id === 'sidon');
  assert.equal(s.build(sidon, 'bronce'), false, 'un pueblo no tiene fundición');
  s.buildings.sidon = { purpura: 1 }; // de una partida de antes
  s.advance(3600);
  assert.ok(s.stored('sidon', 'purpura') > 0);
});

test('guardado: el crecimiento se guarda; las partidas de antes empiezan con pueblos y la plata pasa a ser bronce', () => {
  const s = town();
  s.growCity('aco', 120);
  const again = town(JSON.parse(JSON.stringify(serialize(s))));
  assert.equal(again.growth.aco, 120);
  assert.equal(again.cityLevel('aco'), 2);
  const old = serialize(fresh());
  delete old.growth;
  old.fleet[0].cargo = { plata: 5, trigo: 2 };
  old.warehouses = { sidon: { plata: 7 } };
  old.buildings = { sidon: { plata: 2 } };
  const s2 = town(old);
  assert.equal(s2.cityLevel('sidon'), 1);
  assert.deepEqual(s2.cargo, { bronce: 5, trigo: 2 });
  assert.deepEqual(s2.warehouses.sidon, { bronce: 7 });
  assert.deepEqual(s2.buildings.sidon, { bronce: 2 });
});

test('cityInfo con números exactos; crecer con 0, con negativos o en una ciudad que no existe no hace nada', () => {
  const s = town();
  s.growCity('tiro', 220);
  assert.deepEqual(s.cityInfo('tiro'), {
    level: 2,
    name: 'Villa',
    points: 220,
    next: { name: 'Ciudad', at: 350 },
    left: 130,
    part: 120 / 250,
  });
  s.growCity('tiro', 0);
  s.growCity('tiro', -50);
  s.growCity('roma', 500);
  assert.equal(s.growth.tiro, 220);
  assert.equal(s.growth.roma, undefined);
  assert.equal(s.cityGrew.level, 2);
  s.growCity('tiro', 130);
  assert.deepEqual(s.cityInfo('tiro'), {
    level: 3,
    name: 'Ciudad',
    points: 350,
    next: { name: 'Metrópolis', at: 850 },
    left: 500,
    part: 0,
  });
  assert.deepEqual(s.cityGrew, { city: 'tiro', level: 3, seq: 2 });
});

test('setGrowth: pone los tamaños de golpe, abre los mercados y rehace los encargos sin avisar', () => {
  const s = town();
  s.setGrowth({ tiro: 850, sidon: 120 });
  assert.equal(s.cityGrew, null);
  assert.deepEqual(s.markets.tiro.produce, ['telas', 'purpura', 'pescado']);
  assert.deepEqual(s.markets.sidon.produce, ['pescado']);
  assert.ok(
    s.offers.tiro.some(m => m.type === 'transport'),
    'una metrópolis ya ofrece transportes',
  );
  assert.ok(s.log.length === 0 || !/ya es una/.test(s.log[0].text));
});

test('bindCity: sin datos del mapa es un pueblo sin nada; sus campos se copian con { ...c } (Land)', async () => {
  const { bindCity } = await import('../../src/game/city_level.js');
  const c = bindCity({ id: 'x' });
  assert.deepEqual([c.level, c.size, c.produce, c.needs], [1, 1, [], []]);
  const t = bindCity({ id: 'y', trade: { produce: ['madera', 'telas'], needs: ['vino'] } }, () => 3);
  const copy = { ...t };
  assert.deepEqual([copy.level, copy.produce, copy.needs, copy.trade], [3, ['madera'], ['vino'], t.trade]);
});
