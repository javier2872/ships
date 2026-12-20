// Tus almacenes y edificios en las ciudades (métodos de GameState, se añaden en game/state.js).
// Cada edificio produce por hora (data/buildings.js) y deja lo producido en tu almacén de esa
// ciudad; los talleres gastan de él las materias de su receta. Con el almacén lleno, sin materias
// o sin monedas, se para (lastReport dice por qué). Lo que está a medio producir va en prog.
import { Buildings } from '../data/buildings.js';
import { Goods } from '../data/goods.js';
import { BALANCE as B } from './balance.js';

export const ProductionMethods = {
  hasWarehouse(cityId) {
    return !!this.warehouses[cityId];
  },
  stored(cityId, id) {
    return (this.warehouses[cityId] || {})[id] || 0;
  },
  // saca n de id de tu almacén en la ciudad (quien llama ya ha comprobado que los hay)
  takeStored(cityId, id, n) {
    if (n <= 0) return;
    const W = this.warehouses[cityId];
    W[id] -= n;
    if (!W[id]) delete W[id];
  },
  // espacio ocupado en tu almacén de una ciudad (cada mercancía según su tamaño)
  storedUsed(cityId) {
    return Goods.space(this.warehouses[cityId]);
  },
  storedFree(cityId) {
    return Buildings.WAREHOUSE.capacity - this.storedUsed(cityId);
  },
  count(cityId, id) {
    return (this.buildings[cityId] || {})[id] || 0;
  },
  // mantenimiento de todo lo tuyo, en monedas por hora
  upkeep() {
    let u = Object.keys(this.warehouses).length * Buildings.WAREHOUSE.upkeep;
    for (const bs of Object.values(this.buildings)) for (const [id, n] of Object.entries(bs)) u += n * Buildings.forGood(id).upkeep;
    return u + this.portUpkeep() + this.defenseUpkeep(); // puertos ampliados y guarniciones
  },

  // ---------------------------------------------------------------- comprar y construir
  buyWarehouse(cityId) {
    if (this.hasWarehouse(cityId) || this.money < Buildings.WAREHOUSE.cost || !this.markets[cityId]) return false;
    this.money -= Buildings.WAREHOUSE.cost;
    this.warehouses[cityId] = {};
    this.changed();
    return true;
  },
  // se puede si tienes almacén en la ciudad, la ciudad produce esa mercancía, no llegas al máximo y tienes monedas
  canBuild(city, id) {
    return (
      !!city &&
      this.hasWarehouse(city.id) &&
      (city.produce || []).includes(id) &&
      this.count(city.id, id) < Buildings.MAX_PER_TYPE &&
      this.money >= Buildings.forGood(id).cost
    );
  },
  build(city, id) {
    if (!this.canBuild(city, id)) return false;
    this.money -= Buildings.forGood(id).cost;
    const bs = this.buildings[city.id] || (this.buildings[city.id] = {});
    bs[id] = (bs[id] || 0) + 1;
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- producción
  // sec segundos de producción: primero las materias primas y después los talleres.
  // made: ciudad -> { mercancía: unidades } (se va sumando y se devuelve)
  produce(sec, made = {}) {
    for (const [cityId, bs] of Object.entries(this.buildings)) {
      if (!this.warehouses[cityId]) continue;
      const rep = {};
      let free = this.storedFree(cityId);
      const order = Object.keys(bs).sort((a, b) => Buildings.forGood(b).raw - Buildings.forGood(a).raw); // primero las materias primas
      for (const id of order) {
        const n = this.produceOne(cityId, id, { count: bs[id], sec, free, rep });
        if (n <= 0) continue;
        free += Buildings.forGood(id).inputs.reduce((a, inp) => a + Goods.size(inp), 0) * n - Goods.size(id) * n;
        const M = made[cityId] || (made[cityId] = {});
        M[id] = (M[id] || 0) + n;
      }
      this.lastReport[cityId] = rep;
    }
    return made;
  },
  // lo que produce cada hora un edificio de id en esa ciudad: más con tu influencia allí
  perHourAt(cityId, id) {
    return Math.round(Buildings.forGood(id).perHour * (1 + this.influenceAt(cityId) * B.INFLUENCE_PROD) * 10) / 10;
  },
  // count edificios de una mercancía durante sec segundos, con free huecos en el almacén.
  // Apunta en rep si está parado y por qué; devuelve las unidades hechas
  produceOne(cityId, id, { count, sec, free, rep }) {
    const W = this.warehouses[cityId],
      bld = Buildings.forGood(id);
    const P = this.prog[cityId] || (this.prog[cityId] = {});
    const short = bld.inputs.filter(inp => (W[inp] || 0) <= 0);
    const room = Math.floor((free + 1e-9) / Goods.size(id)); // unidades que caben
    rep[id] = { short, full: room <= 0, broke: this.money <= 0 };
    if (short.length || room <= 0 || this.money <= 0) return 0;
    P[id] = (P[id] || 0) + (count * this.perHourAt(cityId, id) * sec) / 3600;
    if (!Math.floor(P[id])) return 0;
    const n = Math.min(Math.floor(P[id]), room, ...bld.inputs.map(inp => W[inp] || 0)); // lo que cabe y las materias que hay
    P[id] = Math.min(P[id] - Math.max(n, 0), 1); // lo que no se pudo hacer queda a medio hacer (máx. 1)
    if (n <= 0) return 0;
    this.useInputs(W, bld.inputs, n);
    W[id] = (W[id] || 0) + n;
    return n;
  },
  // un taller gasta n de cada materia de su receta del almacén W
  useInputs(W, inputs, n) {
    for (const inp of inputs) {
      W[inp] -= n;
      if (!W[inp]) delete W[inp];
    }
  },

  // ---------------------------------------------------------------- barco <-> almacén
  maxToShip(cityId, id) {
    return this.voyage ? 0 : Math.min(this.stored(cityId, id), this.fitsInShip(id)); // con el barco de viaje, nada
  },
  maxToWarehouse(cityId, id) {
    return this.hasWarehouse(cityId) && !this.voyage
      ? Math.min(this.free(id), Math.floor((this.storedFree(cityId) + 1e-9) / Goods.size(id)))
      : 0;
  },
  toShip(cityId, id, n) {
    n = Math.min(Math.floor(n) || 0, this.maxToShip(cityId, id));
    if (n <= 0) return 0;
    this.takeStored(cityId, id, n);
    this.addCargo(id, n);
    this.changed();
    return n;
  },
  toWarehouse(cityId, id, n) {
    n = Math.min(Math.floor(n) || 0, this.maxToWarehouse(cityId, id));
    if (n <= 0) return 0;
    const W = this.warehouses[cityId];
    W[id] = (W[id] || 0) + n;
    this.addCargo(id, -n);
    this.changed();
    return n;
  },
};
