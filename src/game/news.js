// Noticias que mueven los precios: sucesos en una ciudad (sequía, fiesta, la flota del Gran Rey,
// talleres sin materia, buena cosecha, almacenes que rebosan) que durante un rato hacen que una
// mercancía se pague más cara o se venda más barata. Época: c. 350-333 a.C., Fenicia bajo los
// persas (el «Gran Rey» es el rey de Persia). Aquí, qué noticia sale y su texto; el paso del tiempo
// y el guardado están en state_news.js.
import { Goods } from '../data/goods.js';
import { BALANCE as B } from './balance.js';

const N = B.NEWS;

// el dios de cada ciudad para sus fiestas (Melqart de Tiro, Eshmún de Sidón…)
export const CITY_GOD = {
  tiro: 'Melqart',
  sidon: 'Eshmún',
  sarepta: 'Astarté',
  aczib: 'Baal',
  aco: 'Astarté',
  berito: 'Baal',
  biblos: 'Baalat Gebal',
  dor: 'Astarté',
};

// nombre corto de cada tipo (en el Mercado y el perfil)
export const NEWS_LABEL = {
  sequia: 'Escasez',
  fiesta: 'Fiesta',
  flota: 'Flota del Gran Rey',
  talleres: 'Gran encargo',
  cosecha: 'Buena cosecha',
  rebosan: 'Almacenes llenos',
};

// por qué pasa (v = cuál de las frases, para que una noticia guardada diga siempre lo mismo)
const REASONS = {
  sequia: ['Sequía en {c}', 'La langosta ha arrasado los campos de {c}', 'Mala cosecha en {c}'],
  fiesta: ['Fiesta de {dios} en {c}', 'Bodas del rey de {c}: banquetes en todo el puerto'],
  flota: ['La flota del Gran Rey se aprovisiona en {c}', 'El sátrapa prepara una campaña desde {c}'],
  talleres: ['Los talleres de {c} se han quedado sin materia', 'Un rico mercader de {c} ha hecho un gran encargo'],
  cosecha: ['Cosecha abundante en {c}', 'Año de lluvias en {c}: los campos rebosan'],
  rebosan: ['Los almacenes de {c} rebosan', 'Ha llegado una gran caravana a {c}'],
};

// texto de una noticia: «Sequía en Sidón · se paga bien: trigo»
export function newsText(n, cityName) {
  const list = REASONS[n.kind] || REASONS.rebosan;
  const why = list[n.v % list.length].replace('{c}', cityName).replace('{dios}', CITY_GOD[n.city] || 'Baal');
  const good = Goods.name(n.good).toLowerCase();
  return n.k > 1 ? `${why} · se paga bien: ${good}` : `${why} · barato: ${good}`;
}

// mercancías de la ciudad que puede tocar una noticia de tipo kind (sin repetir una que ya tenga
// noticia en esa ciudad)
function candidates(kind, city, current) {
  const K = N.KINDS[kind],
    own = K.side === 'need' ? city.needs || [] : city.produce || [];
  return own.filter(g => (!K.goods || K.goods.includes(g)) && !current.some(n => n.city === city.id && n.good === g));
}

// una noticia nueva al azar (rand: 0..1) para la hora t → { kind, city, good, k, v, start, end } o null
export function makeNews(cities, current, t, rand) {
  const options = [];
  for (const [kind, K] of Object.entries(N.KINDS))
    for (const c of cities) for (const good of candidates(kind, c, current)) options.push({ kind, city: c.id, good, w: K.weight });
  const total = options.reduce((a, o) => a + o.w, 0);
  if (!total) return null;
  let r = rand() * total;
  const pick = options.find(o => (r -= o.w) < 0) || options[options.length - 1];
  const [a, b] = N.LAST_MIN,
    mins = Math.round(a + (b - a) * rand());
  return {
    kind: pick.kind,
    city: pick.city,
    good: pick.good,
    k: N.KINDS[pick.kind].k,
    v: Math.floor(rand() * 6),
    start: t,
    end: t + mins * 60000,
  };
}

// minutos hasta la próxima noticia (al azar entre EVERY_MIN)
export function newsGap(rand) {
  const [a, b] = N.EVERY_MIN;
  return a + (b - a) * rand();
}

// ¿es válida una noticia guardada?
const isNum = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
export function validNews(n, cityIds) {
  if (n === null || typeof n !== 'object') return false;
  const known = Object.hasOwn(N.KINDS, n.kind) && cityIds.has(n.city) && Goods.has(n.good);
  return (
    known && isNum(n.k, 0.2, 3) && Number.isInteger(n.v) && isNum(n.v, 0, 99) && isNum(n.start, 0, 1e15) && isNum(n.end, n.start, 1e15)
  );
}
