// Pruebas unitarias de las noticias que mueven los precios (game/news.js, state_news.js): cuándo
// llegan, qué tocan, cuánto cambian el precio, cuándo se van y cómo se guardan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { makeNews, newsText, validNews } from '../../src/game/news.js';
import { rumorOf, rumorText } from '../../src/game/rumors.js';
import { serialize } from '../../src/game/save.js';
import { CITIES, city, fresh, withRand } from './helpers.mjs';

const N = B.NEWS;
const MIN = 60000;

test('noticias: la primera llega a los FIRST_MIN minutos y luego cada EVERY_MIN', () => {
  withRand(0.5, () => {
    const s = fresh();
    assert.equal(s.news.length, 0, 'una partida nueva empieza sin noticias');
    s.advance(N.FIRST_MIN * 60 - 30);
    assert.equal(s.news.length, 0);
    s.advance(60);
    assert.equal(s.news.length, 1, 'llega la primera');
    const gap = (N.EVERY_MIN[0] + N.EVERY_MIN[1]) / 2; // con rand 0,5, a mitad del intervalo
    s.advance(gap * 60);
    assert.equal(s.news.length, 2);
    assert.ok(
      s.news.every((n, i) => n.seq === i + 1),
      'cada una con su número',
    );
  });
});

test('noticias: suben lo que la ciudad necesita o abaratan lo que produce, y se van solas', () => {
  withRand(0.3, () => {
    const s = fresh();
    s.advance(N.FIRST_MIN * 60 + 1);
    const n = s.news[0],
      c = city(n.city),
      K = N.KINDS[n.kind];
    assert.ok((K.side === 'need' ? c.needs : c.produce).includes(n.good), 'toca a una mercancía de la ciudad');
    if (K.goods) assert.ok(K.goods.includes(n.good));
    assert.equal(n.k, K.k);
    // el precio cambia exactamente por k
    const m = s.markets[n.city];
    const withNews = m.priceAt(n.good, m.stock(n.good));
    m.goods[n.good].news = 1;
    assert.ok(Math.abs(withNews - m.priceAt(n.good, m.stock(n.good)) * n.k) < 1e-9);
    s.applyNews();
    assert.equal(s.newsFor(n.city, n.good), n);
    // se acaba a su hora y el precio vuelve a ser el de siempre
    s.advance((n.end - s.t) / 1000 + 1);
    assert.ok(!s.news.includes(n), 'la noticia se ha ido');
    const now = s.newsFor(n.city, n.good); // (con el azar fijo puede volver a salir otra igual)
    assert.equal(m.goods[n.good].news, now ? now.k : 1);
  });
});

test('noticias: como mucho MAX a la vez, nunca dos iguales y en pausa con el juego cerrado', () => {
  withRand(0.01, () => {
    const s = fresh();
    s.newsNext = s.t; // que lleguen todas seguidas
    for (let i = 0; i < 10; i++) {
      s.newsNext = Math.min(s.newsNext, s.t);
      s.newsStep();
    }
    assert.ok(s.news.length <= N.MAX);
    const keys = s.news.map(n => n.city + n.good);
    assert.equal(new Set(keys).size, keys.length, 'sin repetir ciudad y mercancía');
  });
  // con el juego cerrado la partida está en pausa: al volver no ha llegado ninguna noticia
  withRand(0.6, () => {
    const s = fresh();
    const saved = serialize(s);
    saved.last = s.t - 3 * 3600 * 1000;
    saved.newsNext = saved.last + MIN;
    const back = fresh(saved);
    assert.equal(back.t, saved.last);
    assert.equal(back.news.length, 0);
    assert.equal(back.newsNext, saved.last + MIN);
  });
});

test('noticias: texto, guardado y datos raros', () => {
  const n = { kind: 'fiesta', city: 'tiro', good: 'vino', k: 1.8, v: 0, start: 0, end: MIN };
  assert.equal(newsText(n, 'Tiro'), 'Fiesta de Melqart en Tiro · se paga bien: vino');
  assert.equal(newsText({ ...n, kind: 'cosecha', city: 'aco', good: 'trigo', k: 0.6 }, 'Aco'), 'Cosecha abundante en Aco · barato: trigo');
  const ids = new Set(CITIES.map(c => c.id));
  assert.ok(validNews(n, ids));
  for (const bad of [
    null,
    3,
    { ...n, kind: 'toString' },
    { ...n, city: 'roma' },
    { ...n, good: 'oro' },
    { ...n, k: NaN },
    { ...n, end: -1 },
  ])
    assert.equal(validNews(bad, ids), false, JSON.stringify(bad));
  // se guarda y se lee igual
  withRand(0.5, () => {
    const s = fresh();
    s.advance(N.FIRST_MIN * 60 + 1);
    const back = fresh(serialize(s));
    assert.deepEqual(
      back.news.map(x => [x.city, x.good, x.k]),
      s.news.map(x => [x.city, x.good, x.k]),
    );
    assert.equal(back.markets[s.news[0].city].goods[s.news[0].good].news, s.news[0].k, 'el precio sigue cambiado tras abrir');
  });
  // todas las noticias posibles tienen alguna ciudad donde salir
  for (const kind of Object.keys(N.KINDS)) {
    const only = { ...N.KINDS };
    for (const k of Object.keys(only)) if (k !== kind) only[k] = { ...only[k], weight: 0 };
    const saved = N.KINDS;
    N.KINDS = only;
    try {
      assert.ok(
        makeNews(CITIES, [], 0, () => 0.5),
        `${kind} no puede salir en ninguna ciudad`,
      );
    } finally {
      N.KINDS = saved;
    }
  }
});

test('rumores: uno por turno, se oye por un vino y la zona es la del rumor si es cierto', async () => {
  const { rumorOf } = await import('../../src/game/rumors.js');
  const { Missions } = await import('../../src/game/missions.js');
  assert.deepEqual(rumorOf(123, CITIES), rumorOf(123, CITIES), 'el mismo turno, el mismo rumor');
  // en muchos turnos salen todas las ciudades y ~TRUE de ellos son ciertos
  const many = Array.from({ length: 2000 }, (_, i) => rumorOf(i, CITIES));
  assert.equal(new Set(many.map(r => r.city)).size, CITIES.length);
  const real = many.filter(r => r.real).length / many.length;
  assert.ok(Math.abs(real - B.RUMORS.TRUE) < 0.05, `ciertos: ${real}`);
  assert.ok(many.every(r => B.RUMORS.ARMS.includes(r.arms)));
  // oírlo cuesta PRICE una vez por turno
  const s = fresh();
  assert.equal(s.heardRumor, null);
  const money = s.money;
  const r = s.hearRumor();
  assert.ok(r && r.text.includes(s.cityName(r.city)));
  assert.equal(s.money, money - B.RUMORS.PRICE);
  s.hearRumor();
  assert.equal(s.money, money - B.RUMORS.PRICE, 'la segunda vez en el mismo turno, gratis');
  assert.equal(fresh(serialize(s)).heardRumor?.city, r.city, 'se guarda');
  s.advance(B.SLOT_MIN * 60);
  assert.equal(s.heardRumor, null, 'en el turno siguiente hay otro rumor');
  // la zona: solo si el rumor es cierto, alrededor del puerto de esa ciudad
  const z = s.pirateZone(),
    now = rumorOf(Missions.slot(s.t), CITIES);
  if (now.real) assert.deepEqual([z.city, z.x, z.y, z.r, z.arms], [now.city, ...city(now.city).port, B.RUMORS.R, now.arms]);
  else assert.equal(z, null);
  // sin monedas no te lo cuenta
  const poor = fresh();
  poor.money = 2;
  assert.equal(poor.hearRumor(), null);
  assert.equal(poor.money, 2);
});

test('rumores: en la zona salen piratas más a menudo, de un barco más grande y bien armados', async () => {
  const { Pirates } = await import('../../src/world/pirates.js');
  const land = { ports: [{ id: 'tiro', port: [0, 0] }], inside: () => false, seaDist: () => 1000 };
  const zone = { x: 5000, y: 0, r: B.RUMORS.R, arms: 'dientes' };
  const at = { x: 5000, y: 0, mode: 'sail' };
  const big = new Pirates(land, () => 0.99).spawnInZone(at, 1, zone);
  assert.equal(big.type, 'hemiolia', 'con el gaulo pequeño (fuera, solo lembos) puede salir una hemiolia');
  const weak = new Pirates(land, () => 0).spawnInZone(at, 1, zone); // con rand 0 saldrían «mal armados»
  assert.equal(weak.arms, 'dientes', 'armados al menos como dice el rumor');
  // el tiempo hasta el próximo pirata corre SPAWN_K veces más deprisa dentro de la zona
  const st = { voyage: null, shipLevel: 1, pirateZone: () => zone, burnStep: () => false };
  const inside = new Pirates(land, () => 0.5),
    outside = new Pirates(land, () => 0.5);
  inside.next = outside.next = 100;
  inside.update(10, { x: 5000, y: 0, mode: 'sail' }, st);
  outside.update(10, { x: 9000, y: 0, mode: 'sail' }, st);
  assert.equal(100 - inside.next, (100 - outside.next) * B.RUMORS.SPAWN_K);
});

// ---- números exactos (pruebas de mutación): qué noticia sale con un azar fijo, sus límites y los rumores
test('noticias (exacto): con el azar fijo sale la misma noticia, con su plazo y solo de las mercancías de la ciudad', () => {
  const seq = vals => {
    let i = 0;
    return () => vals[i++ % vals.length];
  };
  const t = 1e9,
    n0 = makeNews(CITIES, [], t, seq([0, 0, 0])),
    n1 = makeNews(CITIES, [], t, seq([0.999999, 1, 0.999]));
  const [a, b] = B.NEWS.LAST_MIN;
  assert.equal(n0.end - n0.start, a * 60000, 'azar 0 → la duración mínima');
  assert.equal(n1.end - n1.start, b * 60000, 'azar 1 → la máxima');
  assert.equal(n0.v, 0);
  assert.equal(n1.v, 5);
  assert.equal(n0.start, t);
  for (const n of [n0, n1]) {
    const c = city(n.city),
      K = B.NEWS.KINDS[n.kind];
    assert.ok((K.side === 'need' ? c.needs : c.produce).includes(n.good), `${n.kind} ${n.city} ${n.good}`);
    assert.equal(n.k, K.k);
  }
  assert.notDeepEqual([n0.kind, n0.city, n0.good], [n1.kind, n1.city, n1.good], 'el azar elige otra');
  // sin candidatas (todas las mercancías ya tienen noticia) no sale ninguna
  const all = [];
  for (const c of CITIES) for (const g of [...c.needs, ...c.produce]) all.push({ city: c.id, good: g });
  assert.equal(
    makeNews(CITIES, all, t, () => 0.5),
    null,
  );
});

test('noticias (exacto): textos, la última que llega, las de una ciudad y la de una mercancía', () => {
  const up = { kind: 'fiesta', city: 'tiro', good: 'vino', k: 1.8, v: 0 },
    down = { kind: 'cosecha', city: 'aco', good: 'trigo', k: 0.6, v: 0 };
  assert.match(newsText(up, 'Tiro'), /Melqart/);
  assert.match(newsText(up, 'Tiro'), / · se paga bien: vino$/);
  assert.match(newsText(down, 'Aco'), / · barato: trigo$/);
  assert.match(newsText({ ...up, k: 1 }, 'Tiro'), / · barato: vino$/, 'k = 1 no sube');
  const s = fresh();
  s.news = [
    { ...up, start: s.t, end: s.t + 60000, seq: 3 },
    { ...down, start: s.t, end: s.t + 60000, seq: 7 },
    { kind: 'sequia', city: 'tiro', good: 'trigo', k: 1.7, v: 1, start: s.t, end: s.t + 60000, seq: 5 },
  ];
  assert.equal(s.latestNews.seq, 7);
  assert.equal(s.latestNews.city, 'aco');
  assert.match(s.latestNews.text, /trigo/);
  assert.deepEqual(
    s.newsList('tiro').map(n => n.seq),
    [3, 5],
  );
  assert.equal(s.newsList().length, 3);
  assert.ok(s.newsList('tiro').every(n => typeof n.text === 'string' && n.text.length > 10));
  assert.equal(s.newsFor('tiro', 'vino').seq, 3);
  assert.equal(s.newsFor('tiro', 'aceite'), null, 'misma ciudad, otra mercancía');
  assert.equal(s.newsFor('aco', 'vino'), null, 'misma mercancía, otra ciudad');
  s.news = [];
  assert.equal(s.latestNews, null);
});

test('noticias (exacto): una noticia se acaba justo a su hora y el precio vuelve', () => {
  const s = fresh();
  s.newsNext = 1e15;
  const g0 = s.markets.tiro.goods.vino;
  s.news = [{ kind: 'fiesta', city: 'tiro', good: 'vino', k: 1.8, v: 0, start: s.t, end: s.t + 1000, seq: 1 }];
  s.applyNews();
  assert.equal(g0.news, 1.8);
  s.t += 999;
  s.newsStep();
  assert.equal(s.news.length, 1, 'aún no ha acabado');
  assert.equal(g0.news, 1.8);
  s.t += 1;
  s.newsStep();
  assert.equal(s.news.length, 0, 'a su hora se acaba');
  assert.equal(g0.news, 1, 'y el precio vuelve');
  // la siguiente llega justo a su hora
  s.newsNext = s.t;
  const n = withRand(0.3, () => s.newsStep());
  assert.equal(n, 1);
  assert.equal(s.news.length, 1);
});

test('rumores (exacto): el mismo turno da el mismo rumor, su texto y el vino cuesta justo RUMORS.PRICE', () => {
  const a = rumorOf(42, CITIES),
    b = rumorOf(42, CITIES),
    c = rumorOf(43, CITIES);
  assert.deepEqual(a, b);
  assert.equal(a.slot, 42);
  assert.ok(B.RUMORS.ARMS.includes(a.arms));
  assert.ok(a.v >= 0 && a.v <= 2);
  assert.ok(CITIES.some(x => x.id === a.city));
  const many = Array.from({ length: 400 }, (_, i) => rumorOf(i, CITIES));
  const real = many.filter(r => r.real).length / many.length;
  assert.ok(Math.abs(real - B.RUMORS.TRUE) < 0.08, `ciertos ${real}`);
  assert.equal(new Set(many.map(r => r.city)).size, CITIES.length, 'salen todas las ciudades');
  assert.equal(new Set(many.map(r => r.v)).size, 3);
  assert.ok(many.some(r => r.arms !== many[0].arms));
  assert.equal(c.slot, 43);
  const txt = rumorText({ arms: 'dientes', v: 0 }, 'Aczib');
  assert.match(txt, /Aczib/);
  assert.doesNotMatch(txt, /\{c\}/);
  assert.equal(rumorText({ arms: 'nada', v: 0 }, 'Tiro'), rumorText({ arms: 'armados', v: 0 }, 'Tiro'), 'nivel raro → armados');
  assert.notEqual(rumorText({ arms: 'armados', v: 0 }, 'Tiro'), rumorText({ arms: 'armados', v: 1 }, 'Tiro'));
  // el vino: con justo el precio se puede; con una moneda menos, no
  const s = fresh();
  s.money = B.RUMORS.PRICE;
  assert.ok(s.hearRumor());
  assert.equal(s.money, 0);
  assert.ok(s.hearRumor(), 'ya oído: gratis');
  assert.equal(s.money, 0);
  const s2 = fresh();
  s2.money = B.RUMORS.PRICE - 1;
  assert.equal(s2.hearRumor(), null);
  assert.equal(s2.money, B.RUMORS.PRICE - 1);
});
