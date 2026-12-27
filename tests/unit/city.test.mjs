// Pruebas unitarias de las ciudades que crecen (game/state_city.js, game/city_level.js) y del bronce
// que sustituye a la plata: tamaños, qué produce y necesita cada una, crecer vendiendo y con encargos,
// el mercado que se abre, guardado y partidas de antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Goods } from '../../src/data/goods.js';
import { levelFor } from '../../src/game/city_level.js';
import { serialize } from '../../src/game/save.js';
import { Missions } from '../../src/game/missions.js';
import { Noise } from '../../src/core/noise.js';
import { town, fresh, newGame, CITIES } from './helpers.mjs';

// un 40 % más fácil que antes (100, 350 y 850), pedido por Javier el 2026-12-26
test('tamaños: pueblo, villa, ciudad y metrópolis con 0, 60, 210 y 510 puntos', () => {
  assert.deepEqual(
    B.CITY_LEVELS.map(L => [L.name, L.at]),
    [
      ['Pueblo', 0],
      ['Villa', 60],
      ['Ciudad', 210],
      ['Metrópolis', 510],
    ],
  );
  assert.deepEqual([0, 59, 60, 209, 210, 509, 510, 1e6].map(levelFor), [1, 1, 2, 2, 3, 3, 4, 4]);
});

// pedido por Javier el 2026-12-26: no todas empiezan igual (opción «más variado»)
test('partida nueva: Sidón metrópolis, Tiro ciudad, Biblos y Aco villas y el resto pueblos', () => {
  const s = newGame();
  assert.deepEqual(Object.fromEntries(CITIES.map(c => [c.id, s.cityLevel(c.id)])), {
    sidon: 4,
    tiro: 3,
    biblos: 2,
    aco: 2,
    berito: 1,
    sarepta: 1,
    aczib: 1,
    dor: 1,
  });
  for (const c of CITIES)
    assert.equal(Object.keys(s.markets[c.id].goods).length, new Set([...c.produce, ...c.needs]).size, `${c.id}: su mercado, de su tamaño`);
});

test('transportes: al entregarlo, la ciudad que lo recibe crece (lo necesitaba)', () => {
  const s = town(),
    berito = CITIES.find(c => c.id === 'berito');
  const m = Missions.transportOffer(
    berito,
    CITIES.filter(c => c !== berito && c.port),
    s.t,
    s.nextMissionId++,
    Noise.rng(5),
  );
  s.offers.berito.unshift(m);
  assert.ok(CITIES.find(c => c.id === m.to).needs.includes(m.good), `${m.good} a ${m.to}: de algo que el destino necesita`);
  assert.ok(s.accept('berito', m.id));
  const before = s.growth[m.to] || 0;
  assert.ok(s.deliver(m.id, m.to));
  assert.equal((s.growth[m.to] || 0) - before, m.qty);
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

test('si todas fueran pueblos: Tiro no produce nada, Sidón solo trigo y todas necesitan algo', () => {
  const s = town(),
    c = id => CITIES.find(x => x.id === id);
  for (const x of CITIES) {
    assert.equal(s.cityLevel(x.id), 1);
    assert.ok(x.needs.length, `${x.id} no necesita nada: no podría crecer`);
    assert.ok([...x.produce, ...x.needs].every(id => Goods.tier(id) === 1));
  }
  assert.deepEqual(c('tiro').produce, []);
  assert.deepEqual(c('sidon').produce, ['trigo']); // su llanura costera (mapa del 2026-12-26)
  assert.deepEqual(c('tiro').needs, ['lana', 'sal', 'trigo', 'frutas']);
  assert.deepEqual(c('berito').produce, ['madera', 'sal', 'frutas', 'lana']);
  assert.deepEqual([c('berito').needs, c('biblos').needs, c('dor').needs], [['trigo'], ['frutas', 'sal'], ['trigo', 'lana']]);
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
  s.growCity('tiro', 130);
  assert.deepEqual(s.cityInfo('tiro'), {
    level: 2,
    name: 'Villa',
    points: 130,
    next: { name: 'Ciudad', at: 210 },
    left: 80,
    part: 70 / 150,
  });
  s.growCity('tiro', 0);
  s.growCity('tiro', -50);
  s.growCity('roma', 500);
  assert.equal(s.growth.tiro, 130);
  assert.equal(s.growth.roma, undefined);
  assert.equal(s.cityGrew.level, 2);
  s.growCity('tiro', 80);
  assert.deepEqual(s.cityInfo('tiro'), {
    level: 3,
    name: 'Ciudad',
    points: 210,
    next: { name: 'Metrópolis', at: 510 },
    left: 300,
    part: 0,
  });
  assert.deepEqual(s.cityGrew, { city: 'tiro', level: 3, seq: 2 });
});

test('setGrowth: pone los tamaños de golpe, abre los mercados y rehace los encargos sin avisar', () => {
  const s = town();
  s.setGrowth({ tiro: 850, sidon: 120, aco: 850 }); // Aco también: necesita la púrpura y las telas de Tiro
  assert.equal(s.cityGrew, null);
  assert.deepEqual(s.markets.tiro.produce, ['telas', 'purpura', 'pescado']);
  assert.deepEqual(s.markets.sidon.produce, ['pescado', 'trigo']);
  assert.ok(
    s.offers.tiro.some(m => m.type === 'transport' && m.to === 'aco'),
    'una metrópolis ya ofrece transportes (a quien necesita lo que produce)',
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

// 2026-12-27 (pedido por Javier): al empezar, cada ciudad que aún puede crecer tiene al menos dos
// cosas que necesita y que otra ciudad ya vende (antes Biblos solo crecía con frutas, Aco con madera
// y Aczib y Dor con trigo). Berito, no: produce todo lo básico menos el trigo, que venden tres ciudades
test('partida nueva: cada ciudad puede crecer con al menos dos cosas que ya se venden', () => {
  const s = newGame(),
    sells = (g, me) => CITIES.some(o => o !== me && s.cityById(o.id).produce.includes(g));
  const few = CITIES.filter(c => s.cityInfo(c.id).name !== 'Metrópolis' && c.id !== 'berito')
    .map(c => [c.id, s.cityById(c.id).needs.filter(g => sells(g, c))])
    .filter(([, g]) => g.length < 2);
  assert.deepEqual(few, []);
  assert.deepEqual(s.cityById('berito').needs, ['trigo']);
  assert.equal(CITIES.filter(o => s.cityById(o.id).produce.includes('trigo')).length, 3);
});
