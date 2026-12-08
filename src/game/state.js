// Estado de la partida: tus monedas, el día, tu barco (bodega, marineros, armamento), los
// mercados de las ciudades y lo que tienes en cada ciudad (almacén y edificios).
// Se guarda en el móvil (localStorage) cada vez que cambia algo.
import { Market } from './market.js';
import { Buildings } from '../data/buildings.js';

export const WEAPONS = {               // armamento del barco: uno por marinero como máximo
  lanzas:  { name: 'Lanzas',  one: 'una lanza',  price: 15 },
  arcos:   { name: 'Arcos',   one: 'un arco',    price: 22 },
  escudos: { name: 'Escudos', one: 'un escudo',  price: 12 },
};

export class GameState {
  static SAVE_KEY = 'ships.partida.v1';
  static DAY_SECONDS = 60;      // un día de juego dura un minuto
  static START_MONEY = 1000;
  static CAPACITY = 40;         // huecos de la bodega del barco mercante fenicio
  static CREW_START = 12;
  static CREW_MIN = 8;          // mínimo para gobernar el barco
  static CREW_MAX = 20;
  static HIRE_COST = 25;        // lo que cuesta contratar a un marinero
  static WAGE = 1;              // sueldo de cada marinero, en monedas por día

  constructor(cities, storage = GameState.storage()) {
    this.storage = storage;
    let saved = null;
    try { saved = JSON.parse(storage && storage.getItem(GameState.SAVE_KEY)); } catch (e) { saved = null; }
    const s = saved || {};
    this.money = s.money ?? GameState.START_MONEY;
    this.day = s.day ?? 1;
    this.dayTime = s.dayTime ?? 0;
    this.crew = s.crew ?? GameState.CREW_START;
    this.weapons = Object.assign({ lanzas: 0, arcos: 0, escudos: 0 }, s.weapons);
    this.cargo = Object.assign({}, s.cargo);
    this.warehouses = Object.assign({}, s.warehouses);   // ciudad -> { mercancía: unidades } (solo si tienes almacén)
    this.buildings = Object.assign({}, s.buildings);     // ciudad -> { mercancía: nº de edificios }
    this.lastReport = s.lastReport || {};                // ciudad -> lo producido (o lo que faltó) el último día
    this.markets = {};
    for (const c of cities) this.markets[c.id] = new Market(c, s.markets && s.markets[c.id]);
    this.listeners = [];
  }

  static storage() { try { return window.localStorage; } catch (e) { return null; } }

  onChange(fn) { this.listeners.push(fn); }
  changed() { this.save(); for (const fn of this.listeners) fn(); }
  save() {
    if (!this.storage) return;
    const data = { money: this.money, day: this.day, dayTime: this.dayTime, crew: this.crew, weapons: this.weapons, cargo: this.cargo,
                   warehouses: this.warehouses, buildings: this.buildings, lastReport: this.lastReport,
                   markets: Object.fromEntries(Object.entries(this.markets).map(([id, m]) => [id, m.save()])) };
    try { this.storage.setItem(GameState.SAVE_KEY, JSON.stringify(data)); } catch (e) { /* sin espacio o sin permiso: se sigue sin guardar */ }
  }

  // ---------------------------------------------------------------- tiempo
  update(dt) {
    this.dayTime += dt;
    if (this.dayTime >= GameState.DAY_SECONDS) { this.dayTime -= GameState.DAY_SECONDS; this.newDay(); }
  }
  newDay() {
    this.day++;
    this.money = Math.max(0, this.money - this.crew * GameState.WAGE - this.upkeep());   // sueldos y mantenimiento
    this.produce();
    for (const m of Object.values(this.markets)) m.tickDay();
    this.changed();
  }

  // ---------------------------------------------------------------- almacenes y edificios
  hasWarehouse(cityId) { return !!this.warehouses[cityId]; }
  stored(cityId, id) { return (this.warehouses[cityId] || {})[id] || 0; }
  storedUsed(cityId) { return Object.values(this.warehouses[cityId] || {}).reduce((a, b) => a + b, 0); }
  storedFree(cityId) { return Buildings.WAREHOUSE.capacity - this.storedUsed(cityId); }
  count(cityId, id) { return (this.buildings[cityId] || {})[id] || 0; }
  upkeep() {
    let u = Object.keys(this.warehouses).length * Buildings.WAREHOUSE.upkeep;
    for (const bs of Object.values(this.buildings)) for (const [id, n] of Object.entries(bs)) u += n * Buildings.forGood(id).upkeep;
    return u;
  }

  buyWarehouse(cityId) {
    if (this.hasWarehouse(cityId) || this.money < Buildings.WAREHOUSE.cost) return false;
    this.money -= Buildings.WAREHOUSE.cost; this.warehouses[cityId] = {}; this.changed(); return true;
  }
  // se puede construir si tienes almacén en la ciudad, la ciudad produce esa mercancía, no llegas al
  // máximo y tienes monedas
  canBuild(city, id) {
    return this.hasWarehouse(city.id) && (city.produce || []).includes(id) && this.count(city.id, id) < Buildings.MAX_PER_TYPE
      && this.money >= Buildings.forGood(id).cost;
  }
  build(city, id) {
    if (!this.canBuild(city, id)) return false;
    this.money -= Buildings.forGood(id).cost;
    const bs = this.buildings[city.id] || (this.buildings[city.id] = {});
    bs[id] = (bs[id] || 0) + 1;
    this.changed(); return true;
  }

  // producción del día: primero las materias primas y después los talleres, que gastan de tu
  // almacén las materias de su receta. Lo que no cabe en el almacén se pierde.
  produce() {
    for (const [cityId, bs] of Object.entries(this.buildings)) {
      const W = this.warehouses[cityId]; if (!W) continue;
      const rep = {};
      const order = Object.keys(bs).sort((a, b) => Buildings.forGood(b).raw - Buildings.forGood(a).raw);
      for (const id of order) {
        const B = Buildings.forGood(id);
        let n = bs[id] * B.perDay;
        for (const inp of B.inputs) n = Math.min(n, W[inp] || 0);                  // materias que hay
        const free = Buildings.WAREHOUSE.capacity - Object.values(W).reduce((a, b) => a + b, 0);
        const made = Math.max(0, Math.min(n, free));
        for (const inp of B.inputs) { W[inp] -= made; if (!W[inp]) delete W[inp]; }
        if (made) W[id] = (W[id] || 0) + made;
        rep[id] = { made, want: bs[id] * B.perDay, short: B.inputs.filter(inp => (W[inp] || 0) <= 0 && made < bs[id] * B.perDay), full: made < n };
      }
      this.lastReport[cityId] = rep;
    }
  }

  // mover mercancías entre la bodega del barco y el almacén de la ciudad
  maxToShip(cityId, id) { return Math.min(this.stored(cityId, id), this.cargoFree); }
  maxToWarehouse(cityId, id) { return this.hasWarehouse(cityId) ? Math.min(this.have(id), this.storedFree(cityId)) : 0; }
  toShip(cityId, id, n) {
    n = Math.min(n, this.maxToShip(cityId, id)); if (n <= 0) return 0;
    const W = this.warehouses[cityId]; W[id] -= n; if (!W[id]) delete W[id];
    this.cargo[id] = this.have(id) + n;
    this.changed(); return n;
  }
  toWarehouse(cityId, id, n) {
    n = Math.min(n, this.maxToWarehouse(cityId, id)); if (n <= 0) return 0;
    const W = this.warehouses[cityId]; W[id] = (W[id] || 0) + n;
    this.cargo[id] -= n; if (!this.cargo[id]) delete this.cargo[id];
    this.changed(); return n;
  }

  // ---------------------------------------------------------------- bodega
  get cargoUsed() { return Object.values(this.cargo).reduce((a, b) => a + b, 0); }
  get cargoFree() { return GameState.CAPACITY - this.cargoUsed; }
  have(id) { return this.cargo[id] || 0; }

  // ---------------------------------------------------------------- mercado
  // devuelven cuántas unidades se han comprado / vendido de verdad (puede ser menos de las pedidas)
  maxBuy(cityId, id) {
    const m = this.markets[cityId]; if (!m || !m.goods[id] || m.goods[id].kind !== 'produce') return 0;
    let n = 0, cost = 0, s = m.stock(id);
    while (n < this.cargoFree && s > 0 && cost + m.buyPrice(id, s) <= this.money) { cost += m.buyPrice(id, s); s--; n++; }
    return n;
  }
  buy(cityId, id, n) {
    n = Math.min(n, this.maxBuy(cityId, id)); if (n <= 0) return 0;
    const m = this.markets[cityId];
    this.money -= m.costToBuy(id, n);
    m.goods[id].stock -= n;
    this.cargo[id] = this.have(id) + n;
    this.changed();
    return n;
  }
  maxSell(cityId, id) {
    const m = this.markets[cityId]; if (!m || !m.goods[id] || m.goods[id].kind !== 'need') return 0;
    return this.have(id);
  }
  sell(cityId, id, n) {
    n = Math.min(n, this.maxSell(cityId, id)); if (n <= 0) return 0;
    const m = this.markets[cityId];
    this.money += m.valueToSell(id, n);
    m.goods[id].stock += n;
    this.cargo[id] -= n; if (!this.cargo[id]) delete this.cargo[id];
    this.changed();
    return n;
  }

  // ---------------------------------------------------------------- tripulación y armamento
  hire() {
    if (this.crew >= GameState.CREW_MAX || this.money < GameState.HIRE_COST) return false;
    this.crew++; this.money -= GameState.HIRE_COST; this.changed(); return true;
  }
  fire() {
    if (this.crew <= GameState.CREW_MIN) return false;
    this.crew--;
    for (const w of Object.keys(this.weapons)) this.weapons[w] = Math.min(this.weapons[w], this.crew);   // sobran armas: se quedan en el puerto
    this.changed(); return true;
  }
  buyWeapon(w) {
    const W = WEAPONS[w];
    if (!W || this.weapons[w] >= this.crew || this.money < W.price) return false;
    this.weapons[w]++; this.money -= W.price; this.changed(); return true;
  }
  sellWeapon(w) {
    const W = WEAPONS[w];
    if (!W || this.weapons[w] <= 0) return false;
    this.weapons[w]--; this.money += Math.floor(W.price / 2); this.changed(); return true;    // se revende a mitad de precio
  }
}
