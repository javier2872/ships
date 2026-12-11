// Bodega del barco y comercio en el mercado de la ciudad (métodos de GameState, se añaden en
// game/state.js). Los precios los calcula game/market.js; aquí se aplica la rebaja por tu
// influencia y se mueven monedas, mercancía y existencias. Comprar y vender devuelven cuántas
// unidades se movieron de verdad (puede ser menos de las pedidas, nunca negativo).
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';

export const TradeMethods = {
  // ---------------------------------------------------------------- bodega
  get cargoUsed() {
    return Object.values(this.cargo).reduce((a, b) => a + b, 0);
  },
  get cargoFree() {
    return B.CAPACITY - this.cargoUsed;
  },
  have(id) {
    return this.cargo[id] || 0;
  },
  // carga de misiones de transporte en curso: está bloqueada (no se vende, no se descarga ni
  // sirve para otras misiones) hasta entregarla o hasta que la misión falla
  locked(id) {
    return this.active.reduce((n, m) => n + (m.type === 'transport' && m.good === id ? m.qty : 0), 0);
  },
  free(id) {
    return Math.max(0, this.have(id) - this.locked(id));
  },
  addCargo(id, n) {
    this.cargo[id] = this.have(id) + n;
    if (this.cargo[id] <= 0) delete this.cargo[id];
  },

  // ---------------------------------------------------------------- precios con tu influencia
  bonus(cityId) {
    return Missions.bonus(this.influenceAt(cityId));
  },
  market(cityId) {
    return this.markets[cityId] || null;
  },
  buyPrice(cityId, id) {
    const m = this.market(cityId);
    return m ? m.buyPrice(id, undefined, this.bonus(cityId)) : 0;
  },
  sellPrice(cityId, id) {
    const m = this.market(cityId);
    return m ? m.sellPrice(id, undefined, this.bonus(cityId)) : 0;
  },
  costToBuy(cityId, id, n) {
    const m = this.market(cityId);
    return m ? m.costToBuy(id, n, this.bonus(cityId)) : 0;
  },
  valueToSell(cityId, id, n) {
    const m = this.market(cityId);
    return m ? m.valueToSell(id, n, this.bonus(cityId)) : 0;
  },

  // ---------------------------------------------------------------- comprar / vender
  // solo se compra lo que la ciudad produce: tantas como quepan, haya y puedas pagar
  maxBuy(cityId, id) {
    const m = this.market(cityId);
    if (this.voyage) return 0; // tu barco está de viaje con el capitán
    if (!m || !m.goods[id] || m.goods[id].kind !== 'produce') return 0;
    const b = this.bonus(cityId);
    let n = 0,
      cost = 0,
      s = m.stock(id);
    while (n < this.cargoFree && s > 0) {
      const p = m.buyPrice(id, s, b);
      if (cost + p > this.money) break;
      cost += p;
      s--;
      n++;
    }
    return n;
  },
  buy(cityId, id, n) {
    n = Math.min(Math.floor(n) || 0, this.maxBuy(cityId, id));
    if (n <= 0) return 0;
    this.money -= this.costToBuy(cityId, id, n);
    this.markets[cityId].goods[id].stock -= n;
    this.addCargo(id, n);
    this.changed();
    return n;
  },
  // solo se vende lo que la ciudad necesita
  maxSell(cityId, id) {
    const m = this.market(cityId);
    if (this.voyage) return 0;
    if (!m || !m.goods[id] || m.goods[id].kind !== 'need') return 0;
    return this.free(id);
  },
  sell(cityId, id, n) {
    n = Math.min(Math.floor(n) || 0, this.maxSell(cityId, id));
    if (n <= 0) return 0;
    this.money += this.valueToSell(cityId, id, n);
    this.addInfluence(cityId, n * B.SELL_INFLUENCE); // venderle lo que necesita sube la influencia
    this.markets[cityId].goods[id].stock += n;
    this.addCargo(id, -n);
    this.changed();
    return n;
  },
};
