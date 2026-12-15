// Tu barco (métodos de GameState, se añaden en game/state.js): su nivel (gaulo pequeño … gran gaulo:
// marineros como máximo, bodega y largo), ampliarlo con monedas y madera, su nombre, las defensas
// (escudos en la borda, pieles mojadas y forro de plomo) y las flechas de fuego. Los números están
// en game/balance.js (SHIP).
import { BALANCE as B } from './balance.js';

const S = B.SHIP;

export const ShipMethods = {
  get shipInfo() {
    return S.LEVELS[this.shipLevel - 1];
  },
  get capacity() {
    return this.shipInfo.capacity;
  },
  get crewMax() {
    return this.shipInfo.crew;
  },
  get shipLen() {
    return this.shipInfo.len;
  },
  // freno por el peso del forro de plomo (lo usa main.js)
  get shipSpeedK() {
    return this.defenses.plomo ? S.DEFENSES.plomo.speed : 1;
  },
  // espacio que ocupan las flechas en la bodega: cada caja empezada de flechas de fuego
  // (FIRE_ARROWS.space) y cada haz empezado de flechas normales (ARROWS.space)
  get arrowSpace() {
    return this.arrowBoxes * S.FIRE_ARROWS.space + this.arrowBundles * S.ARROWS.space;
  },
  get arrowBoxes() {
    return Math.ceil(this.fireArrows / S.FIRE_ARROWS.per);
  },
  get arrowBundles() {
    return Math.ceil(this.arrows / S.ARROWS.per);
  },

  // ---------------------------------------------------------------- materiales (madera, cuero, aceite)
  // de dónde sale una mercancía en esta ciudad: tu bodega (la libre), tu almacén y el mercado (solo
  // si la ciudad la produce)
  goodSources(cityId, id) {
    const m = this.market(cityId),
      sells = !!(m && m.goods[id] && m.goods[id].kind === 'produce');
    return { cargo: this.free(id), warehouse: (this.warehouses[cityId] || {})[id] || 0, market: sells ? m.stock(id) : 0, sells };
  },
  // cómo sacar `need` de id: { cargo, warehouse, buy, buyCost, ok } (noCargo: sin tocar la bodega,
  // cuando el barco no está: de viaje con el capitán)
  materialPlan(cityId, id, need, noCargo = false) {
    const src = this.goodSources(cityId, id);
    if (noCargo) src.cargo = 0;
    const cargo = Math.min(need, src.cargo),
      warehouse = Math.min(need - cargo, src.warehouse),
      buy = need - cargo - warehouse;
    const ok = buy <= src.market;
    return { id, need, cargo, warehouse, buy, buyCost: buy && ok ? this.costToBuy(cityId, id, buy) : 0, ok, sells: src.sells };
  },
  takeMaterial(cityId, p) {
    if (p.cargo) this.addCargo(p.id, -p.cargo);
    if (p.warehouse) {
      const W = this.warehouses[cityId];
      W[p.id] -= p.warehouse;
      if (!W[p.id]) delete W[p.id];
    }
    if (p.buy) this.markets[cityId].goods[p.id].stock -= p.buy;
    this.money -= p.buyCost;
  },
  // todas las mercancías de goods ({ madera: 10 }) × n, más `coins` monedas
  // → { mats, cost (total en monedas), ok, why }. anyShip: no hace falta el barco (comprar otro
  // barco): si está de viaje, los materiales salen del almacén y del mercado
  purchasePlanFor(cityId, goods, coins, n = 1, anyShip = false) {
    const away = !!this.voyage,
      mats = Object.entries(goods || {}).map(([id, k]) => this.materialPlan(cityId, id, k * n, away));
    const cost = coins + mats.reduce((a, p) => a + p.buyCost, 0);
    const lack = mats.find(p => !p.ok);
    let why = '';
    if (away && !anyShip) why = 'Tu barco está de viaje con el capitán.';
    else if (lack)
      why = `Te falta ${lack.id}: llévalo en la bodega o en tu almacén${lack.sells ? ' (el mercado no tiene bastante)' : ' o ve a una ciudad que lo produzca'}.`;
    else if (cost > this.money) why = 'No tienes monedas suficientes.';
    return { mats, cost, ok: !why, why };
  },
  payPlan(cityId, plan, coins) {
    for (const p of plan.mats) this.takeMaterial(cityId, p);
    this.money -= coins;
  },

  // ---------------------------------------------------------------- ampliar el barco
  // el siguiente nivel y lo que cuesta, o null si ya es el más grande
  upgradePlan(cityId) {
    const next = S.LEVELS[this.shipLevel];
    if (!next) return null;
    return { next, level: this.shipLevel + 1, ...this.purchasePlanFor(cityId, { madera: next.wood }, next.cost) };
  },
  upgradeShip(cityId) {
    const p = this.upgradePlan(cityId);
    if (!p || !p.ok) return false;
    this.payPlan(cityId, p, p.next.cost);
    this.shipLevel = p.level;
    this.note(`Has ampliado tu barco: ahora es un ${p.next.name.toLowerCase()} (${p.next.crew} marineros, bodega ${p.next.capacity}).`);
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- nombre
  // devuelve el nombre puesto, o '' si no vale (vacío o demasiado largo se recorta)
  renameShip(name) {
    const n = String(name ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, S.NAME_MAX);
    if (!n) return '';
    this.shipName = n;
    this.changed();
    return n;
  },

  // ---------------------------------------------------------------- defensas
  defensePlan(cityId, id) {
    const D = S.DEFENSES[id];
    if (!Object.hasOwn(S.DEFENSES, id)) return null;
    if (this.defenses[id]) return { ok: false, why: 'Ya la tienes.', cost: 0, mats: [] };
    return this.purchasePlanFor(cityId, D.goods, D.price);
  },
  buyDefense(cityId, id) {
    const p = this.defensePlan(cityId, id);
    if (!p || !p.ok) return false;
    this.payPlan(cityId, p, S.DEFENSES[id].price);
    this.defenses = { ...this.defenses, [id]: true };
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- flechas de fuego (por cajas)
  // cuántas cajas más caben en la bodega (state.fireArrows cuenta flechas sueltas)
  // (cada caja nueva ocupa FIRE_ARROWS.space, aunque haya otra empezada)
  get arrowRoom() {
    return Math.max(0, Math.floor((this.cargoFree + 1e-9) / S.FIRE_ARROWS.space));
  },
  arrowPlan(cityId, n = 1) {
    const p = this.purchasePlanFor(cityId, S.FIRE_ARROWS.goods, S.FIRE_ARROWS.price * n, n);
    if (p.ok && n > this.arrowRoom) return { ...p, ok: false, why: 'No caben en la bodega.' };
    return p;
  },
  buyArrows(cityId, n = 1) {
    const p = this.arrowPlan(cityId, n);
    if (!p.ok) return false;
    this.payPlan(cityId, p, S.FIRE_ARROWS.price * n);
    this.fireArrows += n * S.FIRE_ARROWS.per;
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- flechas normales (por haces)
  // cada haz nuevo ocupa ARROWS.space en la bodega (state.arrows cuenta flechas sueltas)
  bundlePlan(cityId, n = 1) {
    const p = this.purchasePlanFor(cityId, {}, S.ARROWS.price * n, n);
    if (p.ok && n * S.ARROWS.space > this.cargoFree + 1e-9) return { ...p, ok: false, why: 'No caben en la bodega.' };
    return p;
  },
  buyBundles(cityId, n = 1) {
    const p = this.bundlePlan(cityId, n);
    if (!p.ok) return false;
    this.payPlan(cityId, p, S.ARROWS.price * n);
    this.arrows += n * S.ARROWS.per;
    this.changed();
    return true;
  },
};

// nivel del barco para una partida: el guardado o, en partidas de antes de los niveles, el más
// pequeño en el que caben sus marineros y su carga (para no perder nada)
export function levelFor(saved, crew, space) {
  if (Number.isInteger(saved) && saved >= 1 && saved <= S.LEVELS.length) return saved;
  const i = S.LEVELS.findIndex(L => L.crew >= crew && L.capacity >= space);
  return i < 0 ? S.LEVELS.length : i + 1;
}
