// Defensa de las ciudades (métodos de GameState, se añaden en state.js con mixin; pestaña Defensa).
//  - Armero: le dejas metal (hierro o cobre) y madera o cuero; con el tiempo hace armas para la
//    ciudad (una por cada metal + madera o cuero, ARMORY_PER_H por hora según su tamaño).
//  - Granero: le dejas comida (trigo, carne, vino, frutas, pescado salado); cada unidad, una ración.
//  - Murallas, torre y guarnición: se construyen una vez y suman defensa (la guarnición cobra cada hora).
// Cada ciudad tiene su parte (START_K del arsenal y del granero que quiere tener según su tamaño,
// que no se gasta) y la tuya: lo que le has llevado, que se gasta poco a poco (ARMS_DECAY_H,
// FOOD_DECAY_H). Así se sabe qué parte es tuya para darte influencia cuando gane un asedio.
// state.cityDefense: ciudad -> { mats: { mercancía: unidades }, arms, food (lo tuyo), forge (arma a
// medio hacer, 0..1), works: { muralla: true… } }. Números en balance.js (DEFENSE).
import { BALANCE as B } from './balance.js';

const D = B.DEFENSE;
const isMetal = id => D.METALS.includes(id);
const isHaft = id => D.HAFTS.includes(id);
const isFood = id => D.FOOD_GOODS.includes(id);
// de una lista de mercancías del armero, la que más tiene
const most = (mats, ids) => ids.reduce((a, b) => ((mats[b] || 0) > (mats[a] || 0) ? b : a));
const sum = (mats, ids) => ids.reduce((n, id) => n + (mats[id] || 0), 0);

export const DefenseMethods = {
  // lo de una ciudad (se crea vacío la primera vez)
  defenseOf(cityId) {
    return (this.cityDefense[cityId] ||= { mats: {}, arms: 0, food: 0, forge: 0, works: {} });
  },
  // ¿esta mercancía la acepta el armero o el granero?
  isDefenseGood(id) {
    return isMetal(id) || isHaft(id) || isFood(id);
  },
  // lo que quiere tener la ciudad según su tamaño y lo que tiene (su parte fija más lo tuyo)
  defenseInfo(cityId) {
    const lv = this.cityLevel(cityId) - 1,
      d = this.defenseOf(cityId);
    const armsGoal = D.ARMS[lv],
      foodGoal = D.FOOD[lv];
    const armsBase = armsGoal * D.START_K,
      foodBase = foodGoal * D.START_K;
    return {
      armsGoal,
      foodGoal,
      arms: armsBase + d.arms,
      food: foodBase + d.food,
      armsMine: d.arms / (armsBase + d.arms || 1), // la parte del arsenal que es tuya, 0..1
      foodMine: d.food / (foodBase + d.food || 1),
      perHour: D.ARMORY_PER_H[lv],
      pending: Math.min(sum(d.mats, D.METALS), sum(d.mats, D.HAFTS)), // armas que puede hacer con lo que tiene
      power: this.defensePower(cityId),
    };
  },
  // cuántas unidades de id le hacen falta aún (para no llenar el armero o el granero de más)
  defenseWant(cityId, id) {
    const info = this.defenseInfo(cityId),
      mats = this.defenseOf(cityId).mats;
    if (isFood(id)) return Math.max(0, Math.ceil(info.foodGoal - info.food));
    const need = Math.ceil(info.armsGoal - info.arms);
    if (isMetal(id)) return Math.max(0, need - sum(mats, D.METALS));
    if (isHaft(id)) return Math.max(0, need - sum(mats, D.HAFTS));
    return 0;
  },
  // lo que puedes darle de id: lo libre de tu bodega (no la carga de un transporte) y lo de tu almacén allí
  defenseHave(cityId, id) {
    return (this.voyage ? 0 : this.free(id)) + this.stored(cityId, id);
  },
  maxDefenseGive(cityId, id) {
    return Math.min(this.defenseWant(cityId, id), this.defenseHave(cityId, id));
  },
  // le das n de id (primero de la bodega y luego del almacén); devuelve cuántas
  giveDefense(cityId, id, n) {
    n = Math.min(Math.floor(n) || 0, this.maxDefenseGive(cityId, id));
    if (n <= 0) return 0;
    const fromShip = Math.min(n, this.voyage ? 0 : this.free(id));
    this.addCargo(id, -fromShip);
    this.takeStored(cityId, id, n - fromShip);
    const d = this.defenseOf(cityId);
    if (isFood(id)) d.food += n;
    else d.mats[id] = (d.mats[id] || 0) + n;
    this.changed();
    return n;
  },
  // quita n de id de tu almacén en la ciudad
  takeStored(cityId, id, n) {
    if (n <= 0) return;
    const W = this.warehouses[cityId];
    W[id] -= n;
    if (!W[id]) delete W[id];
  },

  // ---------------------------------------------------------------- con el tiempo
  // pasan sec segundos: el armero hace armas y lo tuyo se va gastando poco a poco
  defenseStep(sec) {
    for (const [cityId, d] of Object.entries(this.cityDefense)) {
      this.forgeArms(cityId, d, sec);
      d.arms *= 1 - (D.ARMS_DECAY_H * sec) / 3600;
      d.food *= 1 - (D.FOOD_DECAY_H * sec) / 3600;
      if (d.arms < 1e-3) d.arms = 0;
      if (d.food < 1e-3) d.food = 0;
    }
  },
  // el armero: cada arma gasta el metal y la madera o el cuero de los que más tiene
  forgeArms(cityId, d, sec) {
    if (!sum(d.mats, D.METALS) || !sum(d.mats, D.HAFTS)) {
      d.forge = 0;
      return;
    }
    d.forge += (D.ARMORY_PER_H[this.cityLevel(cityId) - 1] * sec) / 3600;
    while (d.forge >= 1 && sum(d.mats, D.METALS) && sum(d.mats, D.HAFTS)) {
      for (const id of [most(d.mats, D.METALS), most(d.mats, D.HAFTS)]) {
        d.mats[id] -= 1;
        if (!d.mats[id]) delete d.mats[id];
      }
      d.forge -= 1;
      d.arms += 1;
    }
  },

  // ---------------------------------------------------------------- murallas, torre y guarnición
  worksPlan(cityId, kind) {
    const W = D.WORKS[kind];
    if (!Object.hasOwn(D.WORKS, kind)) return null;
    if (this.defenseOf(cityId).works[kind]) return { ok: false, why: 'Ya está construida.', cost: 0, mats: [] };
    const p = this.purchasePlanFor(cityId, W.goods, W.coins);
    return this.money < 0 ? { ...p, ok: false, why: 'Con deudas no se puede construir.' } : p;
  },
  buildWork(cityId, kind) {
    const p = this.worksPlan(cityId, kind);
    if (!p || !p.ok) return false;
    this.payPlan(cityId, p, D.WORKS[kind].coins);
    this.defenseOf(cityId).works[kind] = true;
    this.note(`${this.cityName(cityId)} ya tiene ${D.WORKS[kind].name.toLowerCase()}.`);
    this.changed();
    return true;
  },
  // defensa de las obras construidas
  defensePower(cityId) {
    const w = (this.cityDefense[cityId] || {}).works || {};
    return Object.keys(w).reduce((n, k) => n + (D.WORKS[k] ? D.WORKS[k].power : 0), 0);
  },
  // sueldo de las guarniciones, en monedas por hora (va en upkeep())
  defenseUpkeep() {
    let u = 0;
    for (const d of Object.values(this.cityDefense)) for (const k of Object.keys(d.works)) u += D.WORKS[k] ? D.WORKS[k].upkeep : 0;
    return u;
  },
};
