// Estado de la partida: tus monedas, el día, tu barco (bodega, marineros, armamento), los
// mercados de las ciudades y lo que tienes en cada ciudad (almacén y edificios).
// Se guarda en el móvil (localStorage) cada vez que cambia algo.
import { Market } from './market.js';
import { Buildings } from '../data/buildings.js';
import { Missions } from './missions.js';
import { Goods } from '../data/goods.js';
import { Calendar } from './calendar.js';

export const WEAPONS = {               // armamento del barco: uno por marinero como máximo
  lanzas:  { name: 'Lanzas',  one: 'una lanza',  price: 15 },
  arcos:   { name: 'Arcos',   one: 'un arco',    price: 22 },
  escudos: { name: 'Escudos', one: 'un escudo',  price: 12 },
};

export class GameState {
  static SAVE_KEY = 'ships.partida.v1';
  // un día de juego dura lo que tarda el barco en recorrer DAY_KM km a la velocidad base (55 u/s,
  // viento de través; 1 u = 10 m): 100 km → 10 000 u / 55 u/s ≈ 182 s, unos 3 minutos.
  static DAY_KM = 100;
  static DAY_SECONDS = GameState.DAY_KM * 100 / Missions.SPEED;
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
    this.cities = cities;
    this.influence = Object.assign({}, s.influence);     // ciudad -> 0..100
    this.offers = Object.assign({}, s.offers);           // ciudad -> encargos disponibles
    this.active = s.active || [];                        // misiones aceptadas
    this.nextMissionId = s.nextMissionId || 1;
    this.log = s.log || [];                              // avisos de misiones cumplidas o fallidas (los últimos)
    Missions.refresh(this, cities, GameState.DAY_SECONDS);
    this.listeners = [];
  }

  static storage() { try { return window.localStorage; } catch (e) { return null; } }

  onChange(fn) { this.listeners.push(fn); }
  changed() { this.save(); for (const fn of this.listeners) fn(); }
  save() {
    if (!this.storage) return;
    const data = { money: this.money, day: this.day, dayTime: this.dayTime, crew: this.crew, weapons: this.weapons, cargo: this.cargo,
                   warehouses: this.warehouses, buildings: this.buildings, lastReport: this.lastReport,
                   influence: this.influence, offers: this.offers, active: this.active, nextMissionId: this.nextMissionId, log: this.log,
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
    this.expireMissions();
    Missions.refresh(this, this.cities, GameState.DAY_SECONDS);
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
  // precios con la rebaja por tu influencia en la ciudad
  bonus(cityId) { return Missions.bonus(this.influenceAt(cityId)); }
  buyPrice(cityId, id) { return this.markets[cityId].buyPrice(id, undefined, this.bonus(cityId)); }
  sellPrice(cityId, id) { return this.markets[cityId].sellPrice(id, undefined, this.bonus(cityId)); }
  costToBuy(cityId, id, n) { return this.markets[cityId].costToBuy(id, n, this.bonus(cityId)); }
  valueToSell(cityId, id, n) { return this.markets[cityId].valueToSell(id, n, this.bonus(cityId)); }
  maxBuy(cityId, id) {
    const m = this.markets[cityId]; if (!m || !m.goods[id] || m.goods[id].kind !== 'produce') return 0;
    const b = this.bonus(cityId);
    let n = 0, cost = 0, s = m.stock(id);
    while (n < this.cargoFree && s > 0 && cost + m.buyPrice(id, s, b) <= this.money) { cost += m.buyPrice(id, s, b); s--; n++; }
    return n;
  }
  buy(cityId, id, n) {
    n = Math.min(n, this.maxBuy(cityId, id)); if (n <= 0) return 0;
    const m = this.markets[cityId];
    this.money -= this.costToBuy(cityId, id, n);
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
    this.money += this.valueToSell(cityId, id, n);
    this.addInfluence(cityId, n / 10);                  // venderle lo que necesita: +1 de influencia por cada 10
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

  // ---------------------------------------------------------------- influencia y misiones
  influenceAt(cityId) { return this.influence[cityId] || 0; }
  addInfluence(cityId, d) { this.influence[cityId] = Math.max(0, Math.min(100, this.influenceAt(cityId) + d)); }
  cityName(id) { const c = this.cities.find(c => c.id === id); return c ? c.name : id; }
  get dateText() { return Calendar.text(this.day); }
  note(text) { this.log.unshift({ day: this.day, text }); this.log.length = Math.min(this.log.length, 8); }

  canAccept(m) {
    return this.active.length < Missions.MAX_ACTIVE && (m.type !== 'transport' || this.cargoFree >= m.qty);
  }
  accept(cityId, missionId) {
    const list = this.offers[cityId] || [], m = list.find(o => o.id === missionId);
    if (!m || !this.canAccept(m)) return false;
    list.splice(list.indexOf(m), 1);
    if (m.type === 'transport') this.cargo[m.good] = this.have(m.good) + m.qty;    // te dan el cargamento
    this.active.push(m);
    this.changed(); return true;
  }
  // ¿se puede entregar ya? (atracado en la ciudad de destino y con la mercancía en la bodega)
  canDeliver(m, cityId) { return m.to === cityId && this.have(m.good) >= m.qty; }
  deliver(missionId, cityId) {
    const m = this.active.find(a => a.id === missionId);
    if (!m || !this.canDeliver(m, cityId)) return false;
    this.cargo[m.good] -= m.qty; if (!this.cargo[m.good]) delete this.cargo[m.good];
    this.money += m.reward;
    this.addInfluence(m.from, m.infl);
    if (m.type === 'transport') this.addInfluence(m.to, 2);
    this.active.splice(this.active.indexOf(m), 1);
    this.note(`Misión cumplida: ${Missions.text(m, id => this.cityName(id))}. +${m.reward} monedas.`);
    this.changed(); return true;
  }
  // al empezar el día: las misiones con el plazo vencido fallan
  expireMissions() {
    for (const m of [...this.active]) {
      if (this.day <= m.due) continue;
      this.active.splice(this.active.indexOf(m), 1);
      this.addInfluence(m.from, -Missions.FAIL_INFLUENCE);
      if (m.type === 'transport') {                       // la ciudad recupera su cargamento y cobra lo que falte
        const k = Math.min(m.qty, this.have(m.good));
        if (k) { this.cargo[m.good] -= k; if (!this.cargo[m.good]) delete this.cargo[m.good]; }
        this.money = Math.max(0, this.money - (m.qty - k) * Goods.price(m.good));
      }
      this.note(`Misión fallida: ${Missions.text(m, id => this.cityName(id))}. Pierdes influencia en ${this.cityName(m.from)}.`);
    }
  }
}
