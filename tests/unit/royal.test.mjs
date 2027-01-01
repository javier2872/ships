// Pruebas unitarias de las cartas del rey y la prisión (game/state_royal.js) y de los barcos que van
// a por la carta (world/pirates.js `hunt`): cuándo te recibe el rey, qué carta te ofrece según tu
// favor, aceptarla, entregarla, perderla (plazo, abordaje, rendirse), la prisión y el soborno, y el
// guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Pirates } from '../../src/world/pirates.js';
import { serialize } from '../../src/game/save.js';
import { fresh, withRand, openSea } from './helpers.mjs';

const R = B.ROYAL;
const MIN = 60000;
// una partida con influencia 100 en Tiro
const royalGame = () => {
  const s = fresh();
  s.influence.tiro = 100;
  return s;
};

test('el rey solo te recibe con influencia 100; la carta depende de tu favor', () => {
  const s = fresh();
  s.influence.tiro = 99;
  assert.equal(s.letterOffer('tiro'), null);
  assert.match(s.letterBlock('tiro'), /influencia 100/);
  s.influence.tiro = 100;
  const o = s.letterOffer('tiro');
  assert.equal(o.level, 0);
  assert.equal(o.to, 'sarepta', 'de mensajero, a la ciudad más cercana');
  assert.deepEqual(o.hunters, [['lembos', 'armados']]);
  assert.equal(o.reward, 300);
  s.royalOf('tiro').favor = 2;
  const far = s.letterOffer('tiro');
  assert.equal(far.to, 'biblos', 'de amigo del rey, a la más lejana');
  assert.deepEqual(far.hunters, [['trirreme', 'armados']]);
  assert.equal(s.favorTitle('tiro'), 'Hombre de confianza');
  assert.equal(s.kingName('tiro'), 'Azemilco');
  s.royalOf('tiro').favor = 5;
  assert.equal(s.letterOffer('tiro').level, 4, 'de embajador, la carta más difícil');
  assert.equal(s.royalBonus('tiro'), R.AMBASSADOR_DISCOUNT);
  assert.equal(s.royalBonus('sidon'), 0);
});

test('aceptar y entregar: la carta no ocupa, sube tu favor y te pagan', () => {
  const s = royalGame(),
    m0 = s.money;
  assert.equal(s.acceptLetter('tiro'), true);
  const m = s.letter();
  assert.deepEqual([m.royal, m.good, m.qty, m.to, m.ship], [true, 'carta', 1, 'sarepta', s.ship.id]);
  assert.equal(s.have('carta'), 1);
  assert.equal(s.cargoUsed, 0, 'una carta no ocupa sitio');
  assert.equal(s.acceptLetter('tiro'), false, 'solo una a la vez');
  assert.match(s.letterBlock('tiro'), /Ya llevas una carta/);
  assert.equal(s.voyagePlan(m.id, 'tiro').ok, false);
  assert.equal(s.free('carta'), 0, 'no se vende ni se descarga');
  assert.equal(s.deliver(m.id, 'tiro'), false, 'solo en su destino');
  assert.equal(s.deliver(m.id, 'sarepta'), true);
  assert.equal(s.money, m0 + 300);
  assert.equal(s.have('carta'), 0);
  assert.deepEqual(s.royalOf('tiro'), { favor: 1, done: 1, failed: 0 });
  assert.equal(s.favorTitle('tiro'), 'Mensajero');
  assert.match(s.log[0].text, /te nombra mensajero/);
});

test('fuera de plazo: el rey se enfada, baja tu favor, pierdes influencia y vas a prisión', () => {
  const s = royalGame();
  s.royalOf('tiro').favor = 2;
  s.acceptLetter('tiro');
  const m = s.letter();
  s.advance(m.mins * 60 + 60);
  assert.equal(s.letter(), null);
  assert.equal(s.have('carta'), 0);
  assert.equal(s.royalOf('tiro').favor, 1);
  assert.equal(s.royalOf('tiro').failed, 1);
  assert.equal(s.influenceAt('tiro'), 100 - R.ANGER_INFLUENCE);
  assert.equal(s.jailed, true);
  assert.equal(s.jailLeft(), R.LETTERS[2].prison);
  assert.equal(s.canSail, false);
  assert.match(s.sailBlock, /prisión/);
  assert.equal(s.maxBuy('tiro', 'telas'), 0, 'en prisión no comercias');
  s.cargo = { lana: 5 };
  assert.equal(s.maxSell('tiro', 'lana'), 0);
  s.captainTrading = true;
  assert.ok(s.maxSell('tiro', 'lana') > 0, 'tus capitanes en ruta sí');
  s.captainTrading = false;
  s.advance(R.LETTERS[2].prison * 60 + 5);
  assert.equal(s.jailed, false);
  assert.equal(s.prison, null);
  assert.equal(s.canSail, true);
});

test('si te abordan y pierdes, o te rindes, se llevan la carta', () => {
  const s = royalGame();
  s.acceptLetter('tiro');
  withRand(0.99, () => s.board('gran', 60, 'defend', 'dientes')); // pierdes seguro
  assert.equal(s.letter(), null);
  assert.equal(s.jailed, true);
  const t = royalGame();
  t.acceptLetter('tiro');
  t.surrender();
  assert.equal(t.letter(), null);
  assert.equal(t.have('carta'), 0);
});

test('sobornar al carcelero: sale bien, sale mal (condena más larga) y hay que esperar', () => {
  const s = royalGame();
  s.jail(10);
  assert.deepEqual(s.bribePlan(), { ok: true, why: '', cost: 10 * R.BRIBE_PER_MIN, chance: R.BRIBE_CHANCE });
  const m0 = s.money;
  assert.equal(
    withRand(0.99, () => s.bribe()),
    'caught',
  );
  assert.equal(s.money, m0 - 150);
  assert.equal(s.jailLeft(), 15);
  assert.match(s.bribePlan().why, /vuelve en 5 min/);
  s.advance(5 * 60);
  assert.equal(
    withRand(0, () => s.bribe()),
    'free',
  );
  assert.equal(s.jailed, false);
  assert.equal(s.bribePlan().ok, false);
});

test('guardado: favor, prisión y la carta; una carta rara se descarta', () => {
  const s = royalGame();
  s.acceptLetter('tiro');
  s.royalOf('aco').favor = 3;
  s.jail(10);
  s.prison.city = 'tiro';
  const saved = JSON.parse(JSON.stringify(serialize(s)));
  const again = fresh(saved);
  assert.equal(again.letter().to, 'sarepta');
  assert.equal(again.royalOf('aco').favor, 3);
  assert.deepEqual(again.prison, s.prison);
  saved.active[0].level = 9;
  saved.royal = { tiro: { favor: 77, done: -1 } };
  saved.prison = { city: 'roma', until: 5 };
  const odd = fresh(saved);
  assert.equal(odd.letter(), null);
  assert.deepEqual(odd.royalOf('tiro'), { favor: R.FAVOR.length - 1, done: 0, failed: 0 });
  assert.equal(odd.prison, null);
});

test('los que van a por la carta: salen al zarpar, no te pierden y solo paran en el destino', () => {
  const s = royalGame();
  s.acceptLetter('tiro'); // a Sarepta
  const land = openSea([{ id: 'sarepta', port: [0, 0] }]);
  const pr = new Pirates(land, () => 0.3);
  pr.next = 1e9;
  const ship = { x: 9000, y: 0, h: 0, v: 0, mode: 'sail' };
  const ev = pr.update(0.1, ship, s);
  assert.equal(pr.list.length, 1);
  const p = pr.list[0];
  assert.deepEqual([p.type, p.arms, p.hunter, p.mode], ['lembos', 'armados', s.letter().id, 'chase']);
  assert.ok(ev.some(e => e.type === 'hunt'));
  pr.update(0.1, ship, s);
  assert.equal(pr.list.length, 1, 'salen una vez por salida');
  ship.x = 9000 + 50000; // muy lejos: un pirata normal te perdería
  pr.update(0.1, ship, s);
  assert.equal(p.mode, 'chase');
  ship.x = 300; // junto al puerto de destino
  pr.update(0.1, ship, s);
  assert.equal(p.mode, 'flee');
  // sin carta, se van
  const q = pr.add('trirreme', 100, 100, 0, 'dientes');
  q.hunter = 12345;
  q.mode = 'chase';
  ship.x = 9000;
  pr.update(0.1, ship, s);
  assert.equal(q.hunter, null);
  assert.equal(q.mode, 'flee');
});

test('la trirreme griega: más rápida, más larga y con espolón; no sale sola', () => {
  // con el viento de proa (a remo; desde el 2027-01-01 navegan con el viento, Pirates.seaSpeed) es la más rápida
  const pr0 = new Pirates(openSea(), () => 0.5);
  pr0.wind = { sample: () => ({ dir: Math.PI, s: 1 }) }; // de proa para un barco con rumbo 0
  const speed = type => pr0.seaSpeed(pr0.add(type, 0, 0, 0), B.PIRATES.TYPES[type]);
  assert.ok(speed('trirreme') > Math.max(...['lembos', 'hemiolia', 'gran'].map(speed)));
  assert.equal(B.PIRATES.RAM.trirreme, 30);
  const pr = new Pirates(openSea(), () => 0.999);
  for (let lv = 1; lv <= 4; lv++) assert.notEqual(pr.pickType(lv), 'trirreme');
  assert.equal(MIN, 60000);
});
