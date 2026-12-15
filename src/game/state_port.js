// Amarres de tus barcos en cada puerto (métodos de GameState, se añaden en state.js con mixin).
// Cada ciudad tiene al principio 2 amarres (los dos del muelle). En la pestaña Ciudad, con almacén
// en esa ciudad, se amplía: muelle alargado (4) y dársena propia (5). Con el puerto lleno no se
// puede atracar ni comprar allí un barco, y el capitán no acepta un viaje que acabe allí.
// Números en balance.js (PORT). El dibujo del muelle y los amarraderos está en world/land/cities.js.
import { BALANCE as B } from './balance.js';

const P = B.PORT;

export const PortMethods = {
  // nivel del puerto en la ciudad (0 muelle, 1 muelle alargado, 2 dársena propia)
  portLevel(cityId) {
    return this.ports[cityId] || 0;
  },
  portInfo(cityId) {
    return P.LEVELS[this.portLevel(cityId)];
  },
  portBerths(cityId) {
    return this.portInfo(cityId).berths;
  },
  // barcos de tu flota que ocupan (o van a ocupar) un amarre en cityId: atracados allí y de viaje
  // con el capitán hacia allí
  portUsed(cityId) {
    return this.fleet.filter(r => (r.voyage ? r.voyage.to === cityId : r.at === cityId && !r.wreck)).length;
  },
  portFree(cityId) {
    return Math.max(0, this.portBerths(cityId) - this.portUsed(cityId));
  },
  // ampliar el puerto: el nivel siguiente y lo que cuesta → { next, level, mats, cost, ok, why } o
  // null si ya está al máximo
  portPlan(cityId) {
    const level = this.portLevel(cityId) + 1,
      next = P.LEVELS[level];
    if (!next) return null;
    const p = this.purchasePlanFor(cityId, next.goods, next.coins, 1, true);
    let why = p.why;
    if (!this.hasWarehouse(cityId)) why = `Hace falta tener almacén en ${this.cityName(cityId)}.`;
    else if (this.money < 0) why = 'Con deudas no se puede ampliar el puerto.';
    return { ...p, next, level, ok: !why, why };
  },
  upgradePort(cityId) {
    const p = this.portPlan(cityId);
    if (!p || !p.ok) return false;
    this.payPlan(cityId, p, p.next.coins);
    this.ports[cityId] = p.level;
    this.note(`Has ampliado tu puerto en ${this.cityName(cityId)}: ${p.next.name.toLowerCase()}, ${p.next.berths} amarres.`);
    this.changed();
    return true;
  },
  // mantenimiento de las ampliaciones del puerto, en monedas por hora
  portUpkeep() {
    let u = 0;
    for (const l of Object.values(this.ports)) u += P.LEVELS[l] ? P.LEVELS[l].upkeep : 0;
    return u;
  },
};
