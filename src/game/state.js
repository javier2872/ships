// Estado de la partida: tus monedas, tu barco (bodega, marineros, armamento), los
// mercados de las ciudades y lo que tienes en cada ciudad (almacén y edificios).
// Se guarda en el móvil (localStorage) cada vez que cambia algo.
// El tiempo es REAL y no hay fecha (la partida no tiene principio ni fin): this.t es la hora en ms.
// Mientras juegas avanza con cada fotograma; al abrir el juego se calcula lo que pasó con él
// cerrado (los edificios producen hasta llenar el almacén, se cobra el mantenimiento, los mercados
// se recuperan y las misiones vencen). Los sueldos solo corren mientras juegas.
import { Market } from './market.js';
import { Buildings } from '../data/buildings.js';
import { Missions } from './missions.js';
import { Goods } from '../data/goods.js';

export const WEAPONS = {               // armamento del barco: uno por marinero como máximo
  lanzas:  { name: 'Lanzas',  one: 'una lanza',  price: 15 },
  arcos:   { name: 'Arcos',   one: 'un arco',    price: 22 },
  escudos: { name: 'Escudos', one: 'un escudo',  price: 12 },
};

export class GameState {
  static SAVE_KEY = 'ships.partida.v1';
  static START_MONEY = 1000;
  static CAPACITY = 40;         // huecos de la bodega del barco mercante fenicio
  static CREW_START = 12;
  static CREW_MIN = 8;          // mínimo para gobernar el barco
  static CREW_MAX = 20;
  static HIRE_COST = 25;        // lo que cuesta contratar a un marinero
  static WAGE = 1;              // sueldo de cada marinero: 1 moneda…
  static WAGE_S = 300;          // …cada 5 minutos jugando
  static MAX_AWAY_H = 72;       // con el juego cerrado se cuentan como mucho 3 días
  static now = () => Date.now();

  constructor(cities, storage = GameState.storage()) {
    this.storage = storage;
    let saved = null;
    try { saved = JSON.parse(storage && storage.getItem(GameState.SAVE_KEY)); } catch (e) { saved = null; }
    const s = saved || {};
    this.money = s.money ?? GameState.START_MONEY;
    this.t = GameState.now();                           // hora de la partida (ms)
    this.wageAcc = s.wageAcc || 0;                       // sueldos pendientes (fracción de moneda)
    this.upkeepAcc = s.upkeepAcc || 0;                   // mantenimiento pendiente
    this.prog = Object.assign({}, s.prog);               // ciudad -> { mercancía: unidades a medio producir }
    this.crew = s.crew ?? GameState.CREW_START;
    this.weapons = Object.assign({ lanzas: 0, arcos: 0, escudos: 0 }, s.weapons);
    this.cargo = Object.assign({}, s.cargo);
    this.warehouses = Object.assign({}, s.warehouses);   // ciudad -> { mercancía: unidades } (solo si tienes almacén)
    this.buildings = Object.assign({}, s.buildings);     // ciudad -> { mercancía: nº de edificios }
    this.lastReport = s.lastReport || {};                // ciudad -> estado de cada edificio (le faltan materias, almacén lleno)
    this.markets = {};
    for (const c of cities) this.markets[c.id] = new Market(c, s.markets && s.markets[c.id]);
    this.cities = cities;
    this.influence = Object.assign({}, s.influence);     // ciudad -> 0..100
    this.offers = Object.assign({}, s.offers);           // ciudad -> encargos disponibles
    this.active = s.active || [];                        // misiones aceptadas
    this.nextMissionId = s.nextMissionId || 1;
    this.log = (s.log || []).filter(l => l.t);           // avisos de misiones cumplidas o fallidas (los últimos), con su hora
    this.offerSlot = s.offerSlot ?? -1;
    if (s.money != null && !s.last) this.migrate(s);    // partida de la versión con días
    this.listeners = [];
    // lo que pasó con el juego cerrado
    this.away = null;
    const gone = s.last ? Math.min(GameState.MAX_AWAY_H * 3600, Math.max(0, (this.t - s.last) / 1000)) : 0;
    if (gone > 1) {
      const before = JSON.stringify(this.warehouses);
      this.away = { sec: gone, made: this.simulate(gone, false) };
      if (JSON.stringify(this.warehouses) === before) this.away.made = {};
    }
    this.expireMissions();
    if (Missions.slot(this.t) !== this.offerSlot) Missions.refresh(this, cities, this.t);
  }

  static storage() { try { return window.localStorage; } catch (e) { return null; } }

  onChange(fn) { this.listeners.push(fn); }
  changed() { this.save(); for (const fn of this.listeners) fn(); }
  save() {
    if (!this.storage) return;
    const data = { last: this.t, wageAcc: this.wageAcc, upkeepAcc: this.upkeepAcc, prog: this.prog, offerSlot: this.offerSlot, money: this.money, crew: this.crew, weapons: this.weapons, cargo: this.cargo,
                   warehouses: this.warehouses, buildings: this.buildings, lastReport: this.lastReport,
                   influence: this.influence, offers: this.offers, active: this.active, nextMissionId: this.nextMissionId, log: this.log,
                   markets: Object.fromEntries(Object.entries(this.markets).map(([id, m]) => [id, m.save()])) };
    try { this.storage.setItem(GameState.SAVE_KEY, JSON.stringify(data)); } catch (e) { /* sin espacio o sin permiso: se sigue sin guardar */ }
  }

  // ---------------------------------------------------------------- tiempo (real)
  // cada fotograma, con el juego abierto
  update(dt) {
    if (!(dt > 0)) return;
    this.simulate(dt, true);
    this.expireMissions();
    if (Missions.slot(this.t) !== this.offerSlot) { Missions.refresh(this, this.cities, this.t); this.changed(); }
    if ((this.saveT = (this.saveT || 0) + dt) > 5) { this.saveT = 0; this.save(); }   // guarda cada 5 s (la hora)
  }
  // pasan sec segundos: edificios, mantenimiento, mercados y (solo jugando) sueldos. Devuelve lo
  // producido por ciudad. Los saltos grandes se hacen en pasos de 1 min.
  simulate(sec, playing) {
    const made = {};
    for (let left = sec; left > 0;) {
      const d = Math.min(left, 60); left -= d; this.t += d * 1000;
      if (playing) {
        this.wageAcc += this.crew * GameState.WAGE * d / GameState.WAGE_S;
        const w = Math.floor(this.wageAcc); if (w) { this.wageAcc -= w; this.money = Math.max(0, this.money - w); }
      }
      this.upkeepAcc += this.upkeep() * d / 3600;
      const u = Math.floor(this.upkeepAcc); if (u) { this.upkeepAcc -= u; this.money = Math.max(0, this.money - u); }
      this.produce(d, made);
      for (const m of Object.values(this.markets)) m.tick(d);
    }
    return made;
  }
  // para las pruebas: adelanta el reloj sec segundos como si estuvieras jugando
  advance(sec) { this.update(sec); }
  // partida guardada con la versión de días: se quedan monedas, carga, edificios, etc.; las
  // misiones aceptadas tienen 20 min y los encargos se renuevan
  migrate(s) {
    for (const m of this.active) { m.mins = 20; m.due = this.t + 20 * 60000; m.offered = this.t; }
    this.offers = {};
    this.log = [];
  }
  // hora real «19:32»
  static clock(t) { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; }

  // ---------------------------------------------------------------- almacenes y edificios
  hasWarehouse(cityId) { return !!this.warehouses[cityId]; }
  stored(cityId, id) { return (this.warehouses[cityId] || {})[id] || 0; }
  storedUsed(cityId) { return Object.values(this.warehouses[cityId] || {}).reduce((a, b) => a + b, 0); }
  storedFree(cityId) { return Buildings.WAREHOUSE.capacity - this.storedUsed(cityId); }
  count(cityId, id) { return (this.buildings[cityId] || {})[id] || 0; }
  upkeep() {                           // monedas por hora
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

  // producción de sec segundos: primero las materias primas y después los talleres, que gastan de tu
  // almacén las materias de su receta. Cuando el almacén se llena, se para. Sin monedas para el
  // mantenimiento, también. made: ciudad -> { mercancía: unidades } (se va sumando)
  produce(sec, made = {}) {
    for (const [cityId, bs] of Object.entries(this.buildings)) {
      const W = this.warehouses[cityId]; if (!W) continue;
      const P = this.prog[cityId] || (this.prog[cityId] = {}), rep = {};
      const order = Object.keys(bs).sort((a, b) => Buildings.forGood(b).raw - Buildings.forGood(a).raw);
      for (const id of order) {
        const B = Buildings.forGood(id), free = Buildings.WAREHOUSE.capacity - Object.values(W).reduce((a, b) => a + b, 0);
        const short = B.inputs.filter(inp => (W[inp] || 0) <= 0);
        rep[id] = { short, full: free <= 0, broke: this.money <= 0 };
        if (short.length || free <= 0 || this.money <= 0) continue;
        P[id] = (P[id] || 0) + bs[id] * B.perHour * sec / 3600;
        let n = Math.floor(P[id]); if (!n) continue;
        for (const inp of B.inputs) n = Math.min(n, W[inp] || 0);             // materias que hay
        n = Math.min(n, free);
        P[id] -= Math.floor(P[id]);
        if (n <= 0) continue;
        for (const inp of B.inputs) { W[inp] -= n; if (!W[inp]) delete W[inp]; }
        W[id] = (W[id] || 0) + n;
        const M = made[cityId] || (made[cityId] = {}); M[id] = (M[id] || 0) + n;
      }
      this.lastReport[cityId] = rep;
    }
    return made;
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
  note(text) { this.log.unshift({ t: this.t, text }); this.log.length = Math.min(this.log.length, 8); }

  canAccept(m) {
    return this.active.length < Missions.MAX_ACTIVE && (m.type !== 'transport' || this.cargoFree >= m.qty);
  }
  accept(cityId, missionId) {
    const list = this.offers[cityId] || [], m = list.find(o => o.id === missionId);
    if (!m || !this.canAccept(m)) return false;
    list.splice(list.indexOf(m), 1);
    m.due = this.t + m.mins * 60000;                     // el plazo empieza al aceptarla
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
  // las misiones con el plazo vencido fallan
  left(m) { return m.due - this.t; }                     // ms que quedan
  expireMissions() {
    for (const m of [...this.active]) {
      if (this.t <= m.due) continue;
      this.active.splice(this.active.indexOf(m), 1);
      this.addInfluence(m.from, -Missions.FAIL_INFLUENCE);
      if (m.type === 'transport') {                       // la ciudad recupera su cargamento y cobra lo que falte
        const k = Math.min(m.qty, this.have(m.good));
        if (k) { this.cargo[m.good] -= k; if (!this.cargo[m.good]) delete this.cargo[m.good]; }
        this.money = Math.max(0, this.money - (m.qty - k) * Goods.price(m.good));
      }
      this.note(`Misión fallida: ${Missions.text(m, id => this.cityName(id))}. Pierdes influencia en ${this.cityName(m.from)}.`);
      this.changed();
    }
  }
}
