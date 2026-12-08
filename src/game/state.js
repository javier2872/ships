// Estado de la partida: tus monedas, el día, tu barco (bodega, marineros, armamento) y los
// mercados de las ciudades. Se guarda en el móvil (localStorage) cada vez que cambia algo.
import { Market } from './market.js';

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
    this.money = Math.max(0, this.money - this.crew * GameState.WAGE);     // sueldos
    for (const m of Object.values(this.markets)) m.tickDay();
    this.changed();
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
