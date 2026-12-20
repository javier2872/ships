// Bodega del barco y comercio en el mercado de la ciudad (métodos de GameState, se añaden en
// game/state.js). Los precios los calcula game/market.js; aquí se aplica la rebaja por tu
// influencia y se mueven monedas, mercancía y existencias. Comprar y vender devuelven cuántas
// unidades se movieron de verdad (puede ser menos de las pedidas, nunca negativo).
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';
import { Goods } from '../data/goods.js';

export const TradeMethods = {
  // ---------------------------------------------------------------- bodega
  // espacio ocupado y libre (cada mercancía ocupa según su tamaño, Goods.size)
  get cargoUsed() {
    return Goods.space(this.cargo) + this.arrowSpace; // mercancías y cajas de flechas de fuego
  },
  get cargoFree() {
    return this.capacity - this.cargoUsed; // la bodega depende del nivel del barco (state_ship.js)
  },
  // cuántas unidades de id caben aún en la bodega
  fitsInShip(id) {
    return Math.max(0, Math.floor((this.cargoFree + 1e-9) / Goods.size(id)));
  },
  have(id) {
    return this.cargo[id] || 0;
  },
  // carga de misiones de transporte en curso: está bloqueada (no se vende, no se descarga ni
  // sirve para otras misiones) hasta entregarla o hasta que la misión falla
  locked(id) {
    return this.active.reduce((n, m) => n + (m.type === 'transport' && m.good === id && this.carries(m) ? m.qty : 0), 0);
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
    return Missions.bonus(this.influenceAt(cityId)) + this.royalBonus(cityId); // de embajador, el rey te ayuda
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
  // solo se compra lo que la ciudad produce: tantas como quepan, haya y puedas pagar.
  // dest: 'ship' (a la bodega) o 'warehouse' (a tu almacén en esa ciudad, si lo tienes)
  maxBuy(cityId, id, dest = 'ship') {
    const m = this.market(cityId);
    if (!m || !m.goods[id] || m.goods[id].kind !== 'produce' || this.handsTied) return 0;
    const room = this.roomFor(cityId, id, dest);
    const b = this.bonus(cityId);
    let n = 0,
      cost = 0,
      s = m.stock(id);
    while (n < room && s > 0) {
      const p = m.buyPrice(id, s, b);
      if (cost + p > this.money) break;
      cost += p;
      s--;
      n++;
    }
    return n;
  },
  // unidades de id que caben en el destino de la compra
  roomFor(cityId, id, dest) {
    if (dest === 'warehouse') return this.hasWarehouse(cityId) ? Math.floor((this.storedFree(cityId) + 1e-9) / Goods.size(id)) : 0;
    return this.voyage ? 0 : this.fitsInShip(id); // con el barco de viaje con el capitán, a la bodega no
  },
  buy(cityId, id, n, dest = 'ship') {
    n = Math.min(Math.floor(n) || 0, this.maxBuy(cityId, id, dest));
    if (n <= 0) return 0;
    this.money -= this.costToBuy(cityId, id, n);
    this.markets[cityId].goods[id].stock -= n;
    if (dest === 'warehouse') {
      const W = this.warehouses[cityId];
      W[id] = (W[id] || 0) + n;
    } else this.addCargo(id, n);
    this.changed();
    return n;
  },
  // solo se vende lo que la ciudad necesita; cada unidad la ayuda a crecer
  maxSell(cityId, id) {
    const m = this.market(cityId);
    if (this.voyage || this.handsTied) return 0;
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
    this.growCity(cityId, n); // llevarle lo que necesita la hace crecer (state_city.js)
    this.changed();
    return n;
  },
};
