// Rutas comerciales de los capitanes (game/state_route.js): qué ruta vale, quién puede hacerla,
// las órdenes de cada parada (con la reserva mínima y el gasto máximo), los piratas, pararla, el
// casco muy dañado y el guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { SAVE_KEY } from '../../src/game/save.js';
import { cleanRoute } from '../../src/game/state_route.js';
import { CITIES, fresh, memory, withRand, buyNew } from './helpers.mjs';
import { GameState } from '../../src/game/state.js';

const R = B.ROUTE;
const IDS = new Set(CITIES.map(c => c.id));
const CAPTAIN = { name: 'Hiram', level: 2, years: 9, look: 3 };
// partida con un segundo barco atracado en Tiro y con capitán
function withShip(money = 5000) {
  const s = fresh();
  s.money = 1e5;
  const r = buyNew(s, 'tiro');
  r.captain = { ...CAPTAIN };
  s.money = money;
  return { s, r };
}
const PURPLE = {
  stops: [
    { city: 'tiro', orders: [{ kind: 'buy', good: 'purpura', n: 20 }] },
    { city: 'aco', orders: [{ kind: 'sell', good: 'purpura', n: 0 }] },
  ],
};
// adelanta el reloj de la partida en pasos de 1 min (como jugando)
const wait = (s, min) => {
  for (let i = 0; i < min; i++) s.advance(60);
};

test('ruta: de 2 a 4 ciudades, sin repetir la misma seguida, con órdenes válidas', () => {
  assert.equal(cleanRoute({ stops: [{ city: 'tiro' }] }, IDS), null);
  assert.equal(cleanRoute({ stops: [{ city: 'tiro' }, { city: 'tiro' }] }, IDS), null);
  assert.equal(cleanRoute({ stops: [{ city: 'tiro' }, { city: 'roma' }] }, IDS), null);
  const r = cleanRoute(
    {
      stops: [
        {
          city: 'tiro',
          orders: [
            { kind: 'buy', good: 'purpura', n: 5.7 },
            { kind: 'robar', good: 'purpura' },
            { kind: 'sell', good: 'toString' },
          ],
        },
        { city: 'aco' },
        { city: 'sidon' },
        { city: 'berito' },
        { city: 'aczib' },
      ],
      reserve: -3,
    },
    IDS,
  );
  assert.deepEqual(
    r.stops.map(x => x.city),
    ['tiro', 'aco', 'sidon', 'berito'],
  );
  assert.deepEqual(r.stops[0].orders, [{ kind: 'buy', good: 'purpura', n: 5 }]);
  assert.deepEqual([r.reserve, r.cap], [0, R.CAP]);
  assert.equal(
    cleanRoute({ stops: [{ city: 'tiro' }, { city: 'aco' }, { city: 'tiro' }] }, IDS).stops.length,
    2,
    'el bucle ya vuelve a la primera',
  );
});

test('ruta: solo un barco con capitán, atracado, que no manejas y sin carga de un transporte', () => {
  const { s, r } = withShip();
  assert.match(s.routeBlock(s.ship.id, PURPLE), /manejas/);
  r.captain = null;
  assert.match(s.routeBlock(r.id, PURPLE), /capitán/);
  r.captain = { ...CAPTAIN };
  assert.match(s.routeBlock(r.id, { stops: [{ city: 'tiro' }] }), /2 a 4/);
  s.active.push({ id: 99, type: 'transport', good: 'telas', qty: 5, to: 'aco', ship: r.id, due: s.t + 1e6 });
  assert.match(s.routeBlock(r.id, PURPLE), /transporte/);
  s.active.pop();
  assert.equal(s.routeBlock(r.id, PURPLE), '');
  r.follow = true;
  assert.ok(s.startRoute(r.id, PURPLE));
  assert.deepEqual([r.at, r.follow], [null, false], 'sale del puerto y del grupo');
  assert.match(s.selectBlock(r.id), /ruta/);
  assert.match(s.followBlock(r.id), /ruta/);
});

test('ruta: compra en Tiro, vende en Aco y vuelve a empezar; lo ganado se apunta', () => {
  const { s, r } = withShip();
  s.startRoute(r.id, PURPLE);
  // el trayecto se decide (bien o mal) al zarpar: con el azar fijo sale bien (si no, el 8 % de las
  // veces los piratas se llevaban la mitad de la carga y la prueba fallaba de vez en cuando)
  withRand(0, () => wait(s, 1));
  assert.equal(r.cargo.purpura, 20, 'ha comprado 20 púrpura en Tiro');
  assert.equal(r.route.phase, 'sail');
  assert.equal(r.route.i, 1);
  const leg = s.withShipId(r.id, () => s.voyageMinutes('tiro', 'aco'));
  withRand(0, () => wait(s, leg + R.PORT_MIN + 1));
  assert.equal(r.cargo.purpura || 0, 0, 'ha vendido toda la púrpura en Aco');
  assert.match(r.route.log[0].text, /vendidas 20 púrpura por \d+/);
  assert.equal(r.route.log[0].city, 'aco');
  assert.ok(r.route.earned > 0, 'con beneficio');
  assert.equal(r.route.i, 0, 'vuelve a Tiro');
});

test('ruta: no baja tus monedas de la reserva mínima ni gasta más del límite por parada', () => {
  const { s, r } = withShip(700);
  s.startRoute(r.id, { ...PURPLE, reserve: 600 });
  wait(s, 1);
  assert.ok(s.money >= 600 - 5, 'no baja de la reserva (salvo los sueldos)');
  assert.ok((r.cargo.purpura || 0) < 20);
  const t = withShip(5000);
  t.s.startRoute(t.r.id, { ...PURPLE, reserve: 0, cap: 100 });
  const m0 = t.s.money;
  wait(t.s, 1);
  assert.ok(m0 - t.s.money <= 100 + 5, 'como mucho 100 en esa parada');
  assert.ok(t.r.cargo.purpura > 0);
});

test('ruta: si el trayecto sale mal, daños y los piratas se llevan la mitad de la carga', () => {
  const { s, r } = withShip();
  s.startRoute(r.id, PURPLE);
  withRand(0.999, () => wait(s, 1)); // zarpa de Tiro: sale mal
  assert.equal(r.route.ok, false);
  const leg = s.withShipId(r.id, () => s.voyageMinutes('tiro', 'aco'));
  wait(s, leg);
  assert.ok(r.hull < 100, 'daños');
  assert.ok(r.route.phase === 'port' || r.route.log[0].city === 'aco');
  assert.ok(s.routeNews.some(n => /Piratas/.test(n.text)));
});

test('ruta: detenerla en puerto lo deja allí; navegando, al llegar; con el casco muy dañado se para sola', () => {
  const { s, r } = withShip();
  s.startRoute(r.id, PURPLE);
  assert.equal(r.route.phase, 'port');
  s.stopRoute(r.id);
  assert.deepEqual([r.route, r.at], [null, 'tiro']);
  s.startRoute(r.id, PURPLE);
  wait(s, 1);
  s.stopRoute(r.id);
  assert.equal(r.route.stopAfter, true);
  const leg = s.withShipId(r.id, () => s.voyageMinutes('tiro', 'aco'));
  wait(s, leg + 1);
  assert.deepEqual([r.route, r.at], [null, 'aco']);
  s.startRoute(r.id, { stops: [{ city: 'aco' }, { city: 'tiro' }] });
  r.hull = R.MIN_HULL - 5;
  wait(s, 1);
  assert.deepEqual([r.route, r.at], [null, 'aco']);
  assert.match(s.routeNews.at(-1).text, /casco/);
});

test('ruta: se guarda y se comprueba al leer', () => {
  const { s, r } = withShip();
  s.startRoute(r.id, PURPLE);
  wait(s, 1);
  s.save();
  const t = new GameState(CITIES, memory({ [SAVE_KEY]: s.storage.data[SAVE_KEY] }));
  const q = t.shipById(r.id);
  assert.deepEqual(
    q.route.stops.map(x => x.city),
    ['tiro', 'aco'],
  );
  assert.equal(q.route.log[0].city, 'tiro');
  assert.equal(q.route.phase, 'sail');
});

test('ruta: si la ciudad ya no compra o vende lo de una orden, el capitán lo dice una vez', () => {
  const { s, r } = withShip();
  // el mapa cambió: una ruta guardada que vende en Aco algo que Aco ya no necesita (trigo lo produce)
  s.startRoute(r.id, {
    stops: [
      { city: 'tiro', orders: [{ kind: 'buy', good: 'trigo', n: 5 }] },
      { city: 'aco', orders: [{ kind: 'sell', good: 'trigo', n: 0 }] },
    ],
  });
  withRand(0, () => wait(s, 200));
  const at = city => r.route.log.find(e => e.city === city).text;
  assert.equal(at('aco'), 'Aco no compra trigo');
  assert.equal(at('tiro'), 'Tiro no vende trigo');
  const news = s.routeNews.filter(n => /cámbiala/.test(n.text));
  assert.deepEqual(
    news.map(n => n.text.includes('Tiro no vende trigo') || n.text.includes('Aco no compra trigo')),
    [true, true],
  );
  // con una ruta que vale, nada de avisos
  const ok = withShip();
  ok.s.startRoute(ok.r.id, PURPLE);
  withRand(0, () => wait(ok.s, 60));
  assert.ok(!(ok.s.routeNews || []).some(n => /cámbiala/.test(n.text)));
});
