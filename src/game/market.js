// Mercado de una ciudad: existencias y precios de lo que produce (se compra) y de lo que
// necesita (se vende). Cada unidad que compras o vendes cambia las existencias y por tanto el
// precio; con el tiempo (real) la ciudad produce lo suyo y consume lo que necesita.
import { Goods } from '../data/goods.js';
import { Noise } from '../core/noise.js';
import { MathX } from '../core/math.js';

export class Market {
  static PRODUCE_TARGET = 60;   // existencias normales de lo que produce
  static NEED_TARGET = 30;      // existencias con las que la ciudad estaría bien servida
  static PRODUCE_K = 0.7;       // lo que produce sale barato: 0,7 × precio base con existencias normales
  static NEED_K = 1.4;          // lo que necesita se paga caro
  static RECOVER_S = 900;       // en 15 min reales la ciudad produce (o consume) sus existencias normales
  static SPREAD = 0.05;         // diferencia entre comprar y vender (+5 % / −5 %)

  constructor(city, saved = null) {
    this.city = city;
    this.goods = {};
    const r = Noise.rng([...city.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7));
    for (const id of city.produce || []) this.goods[id] = { kind: 'produce', target: Market.PRODUCE_TARGET, stock: Math.round(Market.PRODUCE_TARGET * (0.8 + 0.4 * r())) };
    for (const id of city.needs || []) this.goods[id] = { kind: 'need', target: Market.NEED_TARGET, stock: Math.round(Market.NEED_TARGET * (0.1 + 0.4 * r())) };
    if (saved) for (const [id, s] of Object.entries(saved)) if (this.goods[id]) this.goods[id].stock = s;
  }

  get produce() { return Object.keys(this.goods).filter(id => this.goods[id].kind === 'produce'); }
  get needs() { return Object.keys(this.goods).filter(id => this.goods[id].kind === 'need'); }
  stock(id) { return this.goods[id] ? this.goods[id].stock : 0; }

  // precio de referencia con unas existencias dadas: con pocas existencias sube (hasta ×1,5) y
  // con muchas baja (hasta ×0,5)
  priceAt(id, stock) {
    const g = this.goods[id]; if (!g) return 0;
    const k = g.kind === 'produce' ? Market.PRODUCE_K : Market.NEED_K;
    return Goods.price(id) * k * (1.5 - 0.5 * Math.min(stock / g.target, 2));
  }
  // lo que cuesta comprar la siguiente unidad / lo que te pagan por vender la siguiente.
  // bonus: rebaja por tu influencia en la ciudad (0..0,1): compras más barato y vendes más caro
  buyPrice(id, stock = this.stock(id), bonus = 0) { return Math.max(1, Math.ceil(this.priceAt(id, stock) * (1 + Market.SPREAD) * (1 - bonus))); }
  sellPrice(id, stock = this.stock(id), bonus = 0) { return Math.max(1, Math.floor(this.priceAt(id, stock) * (1 - Market.SPREAD) * (1 + bonus))); }

  // cuánto costaría comprar n unidades (cada una sube el precio de la siguiente)
  costToBuy(id, n, bonus = 0) { let c = 0, s = this.stock(id); for (let i = 0; i < n; i++) c += this.buyPrice(id, s--, bonus); return c; }
  valueToSell(id, n, bonus = 0) { let c = 0, s = this.stock(id); for (let i = 0; i < n; i++) c += this.sellPrice(id, s++, bonus); return c; }

  // pasa el tiempo (segundos reales): la ciudad produce lo suyo (hasta 1,5 × lo normal) y consume
  // lo que necesita, a un ritmo de «lo normal» cada RECOVER_S (15 min). Las existencias son enteras;
  // lo que falta para la siguiente unidad se acumula en g.f.
  tick(sec) {
    for (const g of Object.values(this.goods)) {
      g.f = (g.f || 0) + g.target * sec / Market.RECOVER_S;
      const n = Math.floor(g.f); if (!n) continue;
      g.f -= n;
      if (g.kind === 'produce') g.stock = Math.min(Math.round(g.target * 1.5), Math.max(g.stock, g.stock + n));
      else g.stock = MathX.clamp(g.stock - n, 0, g.target * 3);
    }
  }

  save() { return Object.fromEntries(Object.entries(this.goods).map(([id, g]) => [id, g.stock])); }
}
