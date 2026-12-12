// El casco del barco (su vida, 0-100): daños, naufragio y reparación en el astillero.
// Métodos de GameState (se añaden en game/state.js). Los daños los calcula ship/hull.js en cada
// fotograma; los números están en game/balance.js.
import { BALANCE as B } from './balance.js';

export const HullMethods = {
  // resta vida al casco; devuelve true si el barco se hunde. Solo guarda cuando cambia el número
  // entero (los roces quitan décimas en cada fotograma)
  damageHull(n) {
    if (!(n > 0) || this.hull <= 0) return false;
    n *= B.CAPTAINS[this.captainLevel].hull; // un capitán con experiencia navega con más cuidado
    if (this.defenses.plomo) n *= B.SHIP.DEFENSES.plomo.hull; // forro de plomo
    const before = Math.ceil(this.hull);
    this.hull = Math.max(0, this.hull - n);
    if (Math.ceil(this.hull) !== before) this.changed();
    return this.hull <= 0;
  },

  // naufragio: se pierde toda la carga (los transportes fallan con su deuda) y te rescatan en el
  // puerto cityId con el casco a SHIPWRECK_HULL
  shipwreck(cityId) {
    for (const m of this.active.filter(a => a.type === 'transport')) this.failMission(m, ' por el naufragio');
    this.cargo = {};
    this.fireArrows = 0;
    this.hull = B.SHIPWRECK_HULL;
    this.seaS = 0; // en tierra, rescatados
    this.note(`¡Naufragio! Has perdido la carga. Te rescatan en ${this.cityName(cityId)} con el casco a ${B.SHIPWRECK_HULL}.`);
    this.changed();
  },

  // ---------------------------------------------------------------- reparar en el astillero
  get hullMissing() {
    return Math.max(0, Math.ceil(B.HULL_MAX - this.hull));
  },
  // de dónde sale la madera en esta ciudad: tu bodega (la libre), tu almacén y el mercado (solo si
  // la ciudad produce madera)
  woodSources(cityId) {
    const m = this.market(cityId),
      sells = !!(m && m.goods.madera && m.goods.madera.kind === 'produce');
    return {
      cargo: this.free('madera'),
      warehouse: (this.warehouses[cityId] || {}).madera || 0,
      market: sells ? m.stock('madera') : 0,
      sells,
    };
  },
  // cómo quedaría reparar `points` (como mucho lo que falta y lo que permita la madera):
  // { points, wood: { cargo, warehouse, buy }, buyCost, labor, cost, ok, why }
  repairPlan(cityId, points = this.hullMissing) {
    const src = this.woodSources(cityId);
    points = Math.min(Math.max(0, Math.floor(points)), this.hullMissing);
    const haveWood = src.cargo + src.warehouse + src.market;
    points = Math.min(points, haveWood * B.REPAIR_PER_WOOD);
    const need = Math.ceil(points / B.REPAIR_PER_WOOD);
    const fromCargo = Math.min(need, src.cargo),
      fromWarehouse = Math.min(need - fromCargo, src.warehouse),
      buy = need - fromCargo - fromWarehouse;
    const buyCost = buy ? this.costToBuy(cityId, 'madera', buy) : 0,
      labor = Math.ceil(points * B.REPAIR_COINS),
      cost = buyCost + labor;
    let why = '';
    if (this.voyage) why = 'Tu barco está de viaje con el capitán.';
    else if (!this.hullMissing) why = 'El casco está perfecto.';
    else if (!points)
      why = src.sells
        ? 'El mercado no tiene madera ahora.'
        : 'Te falta madera: lleva madera en la bodega o repara en una ciudad que la produzca.';
    else if (cost > this.money) why = 'No tienes monedas suficientes.';
    return { points, wood: { cargo: fromCargo, warehouse: fromWarehouse, buy }, buyCost, labor, cost, ok: points > 0 && !why, why };
  },
  // repara; devuelve los puntos reparados (0 si no se pudo)
  repair(cityId, points) {
    const p = this.repairPlan(cityId, points);
    if (!p.ok) return 0;
    this.addCargo('madera', -p.wood.cargo);
    if (p.wood.warehouse) {
      const W = this.warehouses[cityId];
      W.madera -= p.wood.warehouse;
      if (!W.madera) delete W.madera;
    }
    if (p.wood.buy) this.markets[cityId].goods.madera.stock -= p.wood.buy;
    this.money -= p.cost;
    this.hull = Math.min(B.HULL_MAX, this.hull + p.points);
    this.changed();
    return p.points;
  },
};
