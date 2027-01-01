// Pruebas unitarias de las mejoras del 2026-12-13: espadas, contrabando de armas / fardos /
// pasajeros, moral por encima de 100, efectos de la influencia, necesidades según el tamaño de la
// ciudad, comprar al almacén y no zarpar con menos de 8 marineros. Números exactos de balance.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Goods } from '../../src/data/goods.js';
import { serialize, sanitize } from '../../src/game/save.js';
import { fresh, town, newGame, tick, elapse, withRand, CITIES } from './helpers.mjs';

const E = B.MORALE.ELATED,
  K = B.UNDERWORLD.SMUGGLE.KINDS,
  MIN = 60000;

test('espadas: se compran (una por marinero) y suman +1 en el abordaje', () => {
  const s = fresh();
  s.money = 1000;
  assert.ok(s.buyWeapon('espadas'));
  assert.equal(s.weapons.espadas, 1);
  assert.equal(s.money, 1000 - B.WEAPONS.espadas.price);
  s.weapons.espadas = s.crew;
  assert.equal(s.buyWeapon('espadas'), false); // una por marinero
  s.weapons = { espadas: 8, lanzas: 0, escudos: 0, arcos: 0 };
  assert.equal(s.boardStrength, 8 + 8 * B.PIRATES.STRENGTH.espadas);
  assert.equal(B.WEAPONS.arcos.name, 'Arcos'); // el arma es el arco; las flechas son su munición (normales y de fuego)
});

test('contrabando: cada tipo con su carga, premio y riesgo; si falla, se llevan la carga especial', () => {
  const s = fresh();
  let o;
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    o = s.smuggleOffer('tiro');
    seen.add(o.kind);
    if (o.kind === 'gente' && seen.size === 4) break;
    elapse(s, 15 * MIN);
  }
  assert.deepEqual([...seen].sort(), ['armas', 'gente', 'goods', 'paquetes']); // salen los cuatro
  assert.equal(o.good, 'gente');
  assert.equal(s.catchChance(o), K.gente.catch);
  assert.ok(s.acceptSmuggle('tiro'));
  assert.equal(s.cargo.gente, o.qty);
  assert.equal(s.cargoUsed, o.qty * Goods.size('gente'));
  assert.equal(s.free('gente'), 0); // no se vende ni se descarga
  // guardar y volver a abrir: la misión y su carga siguen
  const back = sanitize(JSON.parse(JSON.stringify(serialize(s))), CITIES, s.t);
  assert.equal(back.active.length, 1);
  assert.equal(back.fleet[0].cargo.gente, o.qty);
  // vence el plazo: los pasajeros se bajan y queda la deuda
  const m = s.active[0],
    money = s.money;
  elapse(s, (m.mins + 1) * MIN);
  assert.equal(s.active.length, 0);
  assert.equal(s.cargo.gente || 0, 0);
  assert.equal(s.money, money - Math.round(m.qty * Goods.price('gente') * B.TRANSPORT_DEBT_K));
});

test('contrabando: si te pillan con armas, la probabilidad es la de su tipo', () => {
  const s = fresh();
  const m = {
    id: 1,
    type: 'transport',
    smuggle: true,
    kind: 'armas',
    from: 'tiro',
    to: 'sidon',
    good: 'armas',
    qty: 4,
    reward: 300,
    infl: 0,
    mins: 20,
    offered: s.t,
    due: s.t + 20 * MIN,
  };
  s.active.push(m);
  s.addCargo('armas', 4);
  assert.equal(
    withRand(K.armas.catch - 0.01, () => s.deliver(1, 'sidon')),
    'caught',
  );
  assert.equal(s.cargo.armas || 0, 0);
});

test('moral por encima de 100: tope con victoria (que se pierde en una hora), armas y defensas', () => {
  const s = fresh();
  assert.equal(s.moraleTop, 100);
  s.weapons.espadas = s.weapons.escudos = s.crew;
  assert.equal(s.moraleTop, 100 + E.ARMED);
  s.defenses.escudos = s.defenses.pieles = true;
  assert.equal(s.moraleTop, 100 + E.ARMED + E.DEFENDED);
  s.winT = s.t;
  assert.equal(s.moraleTop, 100 + E.ARMED + E.DEFENDED + E.WIN);
  elapse(s, (E.WIN_MIN / 2) * MIN);
  assert.equal(Math.round(s.moraleBonus.win), E.WIN / 2); // a la mitad de la hora, la mitad
  // la moral no pasa sola de su tope y cheer no la baja si ya está por encima
  for (const x of s.sailors) x.morale = 100;
  s.cheer(50);
  assert.ok(s.sailors.every(x => Math.abs(x.morale - s.moraleTop) < 1e-9));
  assert.ok(s.elated);
  assert.equal(s.rowMorale, E.ROW);
  s.weapons.espadas = 0;
  const top = s.moraleTop;
  s.cheer(5);
  assert.ok(s.sailors.every(x => x.morale > top)); // por encima del tope nuevo: no baja de golpe
});

test('influencia: misiones con más premio, edificios que producen más y precios mejores', () => {
  const s = fresh();
  const offer = s.offers.tiro.find(m => !m.smuggle);
  const base = offer.reward;
  s.influence.tiro = 100;
  assert.equal(s.rewardOf(offer), Math.round(base * (1 + 100 * B.INFLUENCE_REWARD)));
  assert.ok(s.accept('tiro', offer.id));
  assert.equal(s.active[0].reward, Math.round(base * 1.5)); // queda fijo al aceptarla
  const ph = s.perHourAt('tiro', 'purpura');
  s.influence.tiro = 0;
  assert.ok(ph > s.perHourAt('tiro', 'purpura'));
  assert.ok(Math.abs(ph / s.perHourAt('tiro', 'purpura') - 1.2) < 0.03);
  assert.equal(B.INFLUENCE_BONUS * 100, 0.15); // hasta un 15 % en el mercado
});

test('las ciudades grandes necesitan más', () => {
  const s = town();
  const need = id => Object.values(s.markets[id].goods).find(g => g.kind === 'need').target;
  assert.equal(need('tiro'), Math.round(B.NEED_TARGET * B.NEEDS_BY_SIZE[1]));
  s.growCity('tiro', 100);
  assert.equal(need('tiro'), Math.round(B.NEED_TARGET * B.NEEDS_BY_SIZE[2]));
  s.growCity('tiro', 750);
  assert.equal(need('tiro'), Math.round(B.NEED_TARGET * B.NEEDS_BY_SIZE[4]));
});

test('comprar al almacén: va al almacén, no ocupa bodega y respeta su espacio', () => {
  const s = fresh();
  s.money = 5000;
  assert.equal(s.maxBuy('tiro', 'herramientas', 'warehouse'), 0); // sin almacén
  s.buyWarehouse('tiro');
  assert.equal(s.buy('tiro', 'herramientas', 5, 'warehouse'), 5);
  assert.equal(s.stored('tiro', 'herramientas'), 5);
  assert.equal(s.cargo.herramientas || 0, 0);
  s.voyage = { id: 1, from: 'tiro', to: 'sidon', start: s.t, end: s.t + MIN, ok: true, dmg: 0, via: null };
  assert.equal(s.maxBuy('tiro', 'herramientas'), 0); // con el barco de viaje, a la bodega no…
  assert.ok(s.maxBuy('tiro', 'herramientas', 'warehouse') > 0); // …al almacén sí
});

test('con menos de 8 marineros no se puede zarpar', () => {
  const s = fresh();
  assert.ok(s.canSail);
  assert.equal(s.sailBlock, '');
  s.killSailors(2);
  assert.equal(s.canSail, false);
  assert.match(s.sailBlock, /Necesitas 8 marineros para zarpar y tienes 6/);
  tick(MIN);
  s.hire();
  s.hire();
  assert.ok(s.canSail);
});

test('mapa: todo lo que se produce lo necesita otra ciudad, y todo lo que se necesita lo produce otra', () => {
  const ids = new Set(CITIES.flatMap(c => [...c.produce, ...c.needs]));
  const bad = [];
  for (const g of ids) {
    const makers = CITIES.filter(c => c.produce.includes(g)),
      buyers = CITIES.filter(c => c.needs.includes(g));
    if (!makers.length || !buyers.length) bad.push(`${g}: ${makers.length} la producen y ${buyers.length} la necesitan`);
    if (makers.some(c => buyers.includes(c))) bad.push(`${g}: una ciudad la produce y la necesita`);
  }
  for (const g of Goods.ids) if (!ids.has(g)) bad.push(`${g}: ninguna ciudad la produce ni la necesita`);
  assert.deepEqual(bad, []);
});

// 2026-12-26 (pedido por Javier: «que todas las ciudades puedan crecer y tengan los recursos a 55 km
// o menos»): todo lo que necesita una ciudad lo produce otra a 55 km o menos (con el mapa de antes,
// 13 cosas pasaban de 60 km: Dor tenía la madera a 154 km y Biblos el trigo a 144)
test('mapa: todo lo que necesita cada ciudad se produce a 55 km o menos', () => {
  const km = (a, b) => Math.hypot(a.port[0] - b.port[0], a.port[1] - b.port[1]) / 100,
    far = [];
  for (const c of CITIES)
    for (const g of c.trade.needs) {
      const d = Math.min(...CITIES.filter(o => o.trade.produce.includes(g)).map(o => km(c, o)));
      if (Math.round(d) > 55) far.push(`${c.id}: ${g} a ${Math.round(d)} km`); // en km redondeados, como los enseña el juego
    }
  assert.deepEqual(far, []);
});
// 2027-01-01 (pedido por Javier: «parece que Sidón produce todo»): también al empezar, con el tamaño
// de partida de cada ciudad (BALANCE.CITY_START), lo que necesita lo vende otra a 55 km o menos, y
// ninguna vende más de 4 cosas ni menos de 2
test('partida nueva: lo que necesita cada ciudad se vende a 55 km o menos y cada una vende de 2 a 4 cosas', () => {
  const s = newGame(),
    km = (a, b) => Math.hypot(a.port[0] - b.port[0], a.port[1] - b.port[1]) / 100,
    far = [],
    sells = [];
  for (const c of s.cities) {
    if (c.produce.length < 2 || c.produce.length > 4) sells.push(`${c.id}: ${c.produce.join(', ')}`);
    for (const g of c.needs) {
      const d = Math.min(...s.cities.filter(o => o !== c && o.produce.includes(g)).map(o => km(c, o)));
      if (Math.round(d) > 55) far.push(`${c.id}: ${g} a ${d === Infinity ? 'ninguna' : Math.round(d) + ' km'}`);
    }
  }
  assert.deepEqual(far, []);
  assert.deepEqual(sells, []);
});
