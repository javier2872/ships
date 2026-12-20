// Mercado de una ciudad: existencias y precios de lo que produce (se compra) y de lo que
// necesita (se vende). Cada unidad que compras o vendes cambia las existencias y por tanto el
// precio; con el tiempo (real) la ciudad produce lo suyo y consume lo que necesita.
// Lleva las existencias de todo lo que la ciudad tendrá como metrópolis (all), pero solo comercia
// con lo de su tamaño actual (goods; city_level.js): al crecer, sync() abre lo nuevo.
import { Goods } from '../data/goods.js';
import { Noise } from '../core/noise.js';
import { MathX } from '../core/math.js';
import { BALANCE as B } from './balance.js';
import { openAt } from './city_level.js';

export class Market {
  constructor(city, saved = null) {
    this.city = city;
    this.all = {};
    this.goods = {};
    this.stockUp(city);
    if (saved && typeof saved === 'object') this.restore(saved);
    this.sync();
  }
  // lo que la ciudad tendrá como metrópolis (sin tamaño, lo que tenga ahora)
  static trade(city) {
    return city.trade || { produce: city.produce || [], needs: city.needs || [] };
  }
  // abre las mercancías del tamaño actual de la ciudad; lo que necesita se ajusta a su tamaño
  sync() {
    const level = this.city.level || 4,
      need = Math.round(B.NEED_TARGET * Market.sizeK(this.city));
    this.goods = {};
    for (const [id, g] of Object.entries(this.all)) {
      if (!openAt(level, id)) continue;
      if (g.kind === 'need') g.target = need;
      this.goods[id] = g;
    }
  }
  // existencias iniciales, con semilla por ciudad: lo que produce, cerca de su objetivo; lo que
  // necesita, escaso
  stockUp(city) {
    const r = Noise.rng([...city.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7)),
      T = Market.trade(city);
    for (const id of T.produce)
      this.all[id] = { kind: 'produce', target: B.PRODUCE_TARGET, stock: Math.round(B.PRODUCE_TARGET * (0.8 + 0.4 * r())) };
    const need = Math.round(B.NEED_TARGET * Market.sizeK(city));
    for (const id of T.needs) this.all[id] = { kind: 'need', target: need, stock: Math.round(need * (0.1 + 0.4 * r())) };
  }
  // las existencias guardadas (ignora datos raros)
  restore(saved) {
    for (const [id, s] of Object.entries(saved)) if (this.all[id] && Number.isFinite(s) && s >= 0) this.all[id].stock = Math.floor(s);
  }

  // cuánto más (o menos) necesita la ciudad según su tamaño
  static sizeK(city) {
    return B.NEEDS_BY_SIZE[city.size] || 1;
  }
  get produce() {
    return Object.keys(this.goods).filter(id => this.goods[id].kind === 'produce');
  }
  get needs() {
    return Object.keys(this.goods).filter(id => this.goods[id].kind === 'need');
  }
  stock(id) {
    return this.goods[id] ? this.goods[id].stock : 0;
  }

  // precio de referencia con unas existencias dadas: con pocas existencias sube (hasta ×1,5) y
  // con muchas baja (hasta ×0,5); una noticia lo multiplica por su k (g.news, state_news.js)
  priceAt(id, stock) {
    const g = this.goods[id];
    if (!g) return 0;
    const k = g.kind === 'produce' ? B.PRODUCE_K : B.NEED_K;
    return Goods.price(id) * k * (1.5 - 0.5 * Math.min(stock / g.target, 2)) * (g.news || 1);
  }
  // lo que cuesta comprar la siguiente unidad / lo que te pagan por vender la siguiente.
  // bonus: rebaja por tu influencia en la ciudad (0..0,1): compras más barato y vendes más caro
  buyPrice(id, stock = this.stock(id), bonus = 0) {
    return Math.max(1, Math.ceil(this.priceAt(id, stock) * (1 + B.SPREAD) * (1 - bonus)));
  }
  sellPrice(id, stock = this.stock(id), bonus = 0) {
    return Math.max(1, Math.floor(this.priceAt(id, stock) * (1 - B.SPREAD) * (1 + bonus)));
  }

  // cuánto costaría comprar n unidades (cada una sube el precio de la siguiente)
  costToBuy(id, n, bonus = 0) {
    let c = 0,
      s = this.stock(id);
    for (let i = 0; i < n; i++) c += this.buyPrice(id, s--, bonus);
    return c;
  }
  valueToSell(id, n, bonus = 0) {
    let c = 0,
      s = this.stock(id);
    for (let i = 0; i < n; i++) c += this.sellPrice(id, s++, bonus);
    return c;
  }

  // pasa el tiempo (segundos reales): la ciudad produce lo suyo (hasta PRODUCE_CAP × lo normal) y consume
  // lo que necesita, a un ritmo de «lo normal» cada RECOVER_S (15 min). Las existencias son enteras;
  // lo que falta para la siguiente unidad se acumula en g.f. Un producto con receta (aceite, telas…)
  // gasta 1 de cada materia de las existencias de la ciudad por unidad: sin ellas, se para (stalled).
  // Primero las materias primas, luego los talleres y al final lo que consume.
  tick(sec) {
    const order = Object.entries(this.goods).sort(([a, x], [b, y]) => this.tickRank(a, x) - this.tickRank(b, y));
    for (const [id, g] of order) {
      g.f = (g.f || 0) + (g.target * sec) / B.RECOVER_S;
      const n = Math.floor(g.f);
      if (!n) continue;
      g.f -= n;
      if (g.kind === 'produce') this.make(id, g, n);
      else g.stock = MathX.clamp(g.stock - n, 0, g.target * 3);
    }
  }
  tickRank(id, g) {
    if (g.kind !== 'produce') return 2;
    return Goods.inputs(id).length ? 1 : 0;
  }
  // la ciudad hace n de id (o menos, si le faltan materias o ya tiene de sobra)
  make(id, g, n) {
    const room = Math.max(0, Math.round(g.target * B.PRODUCE_CAP) - g.stock),
      mats = this.inputsHere(id);
    n = Math.min(n, room, ...mats.map(m => this.goods[m].stock));
    if (n <= 0) return;
    for (const m of mats) this.goods[m].stock -= n;
    g.stock += n;
  }
  // las materias de la receta de id que la ciudad tiene en su mercado (las que no comercia, las tiene de sobra)
  inputsHere(id) {
    return Goods.inputs(id).filter(m => this.goods[m]);
  }
  // las materias que le faltan para hacer id ([] si puede): «parado: falta cerámica»
  stalled(id) {
    const g = this.goods[id];
    if (!g || g.kind !== 'produce') return [];
    return this.inputsHere(id).filter(m => this.goods[m].stock <= 0);
  }

  save() {
    return Object.fromEntries(Object.entries(this.all).map(([id, g]) => [id, g.stock]));
  }
}
