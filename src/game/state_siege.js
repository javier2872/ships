// Asedios (métodos de GameState). Cada cierto tiempo piratas o griegos atacan una ciudad: se
// anuncia (SIEGE.WARN_MIN antes de que lleguen), llegan y la sitian SIEGE.LAST_MIN. Mientras tanto
// puedes ir a hundir a los atacantes (sus barcos los pone world/pirates.js `besiege` frente al
// puerto). Al acabar, la ciudad resiste o cae según lo que tenga: soldados, arsenal, granero y obras
// (pestaña Defensa, state_defense.js) contra los barcos que queden. Si resiste te da influencia
// según tu parte del arsenal y del granero y los barcos que hundiste; si cae, pierde sus
// existencias, tu almacén allí, lo tuyo del arsenal y del granero, y baja un tamaño.
// Solo cuenta el tiempo jugado: con el juego cerrado o en segundo plano su reloj se para
// (siegePause, desde state_time.js simulateAway). Solo un asedio a la vez.
// state.siege: { city, faction, ships: [{ id, type, arms }], start, arrive, end, sunk, seq } | null
// state.siegeResult: { city, won, attack, defense, text, seq } (aviso en app/notices.js).
// Números en balance.js (SIEGE).
import { BALANCE as B } from './balance.js';
import { pirateStrength } from './state_combat.js';

const S = B.SIEGE,
  P = B.PIRATES;
const minutes = m => m * 60000;

export const SiegeMethods = {
  // tras cada paso de tiempo: se anuncia uno nuevo cuando toca y se resuelve el que acaba
  siegeStep() {
    if (!(/** @type {any} */ (this.constructor).siegesOn)) return;
    const s = this.siege;
    if (s && (this.t >= s.end || (this.t >= s.arrive && !s.ships.length))) this.resolveSiege();
    if (!this.siege && this.t >= this.siegeNext) {
      const at = Math.max(this.siegeNext, this.t - minutes(S.WARN_MIN + S.LAST_MIN)); // con el juego cerrado, no más atrás de lo que dura
      this.startSiege(this.pickSiegeCity(), null, at);
      this.siegeNext = at + minutes(S.EVERY_MIN[0] + this.rand() * (S.EVERY_MIN[1] - S.EVERY_MIN[0]));
      if (this.t >= this.siege.end) this.resolveSiege(); // ya pasó entero con el juego cerrado
    }
  },
  // el juego ha estado cerrado o en segundo plano ms milisegundos: el asedio (y el próximo) esperan
  siegePause(ms) {
    if (!(ms > 0)) return;
    if (Number.isFinite(this.siegeNext)) this.siegeNext += ms;
    const g = this.siege;
    if (g) for (const k of ['start', 'arrive', 'end']) g[k] += ms;
  },
  // cualquier ciudad, al azar
  pickSiegeCity() {
    return this.cities[Math.floor(this.rand() * this.cities.length) % this.cities.length].id;
  },
  // empieza un asedio en cityId (faction: 'piratas' | 'griegos'; null = al azar según su tamaño)
  startSiege(cityId, faction = null, at = this.t) {
    const lv = this.cityLevel(cityId) - 1;
    if (!faction) faction = S.FLEETS.griegos[lv] && this.rand() < S.GREEK_CHANCE ? 'griegos' : 'piratas';
    const fleet = S.FLEETS[faction][lv] || S.FLEETS.piratas[lv];
    this.siegeSeq = (this.siegeSeq || 0) + 1;
    this.siege = {
      city: cityId,
      faction,
      ships: fleet.map((type, id) => ({ id, type, arms: S.ARMS })),
      start: at,
      arrive: at + minutes(S.WARN_MIN),
      end: at + minutes(S.WARN_MIN + S.LAST_MIN),
      sunk: 0,
      seq: this.siegeSeq,
    };
    this.note(`${faction === 'griegos' ? 'Trirremes griegas' : 'Piratas'} navegan hacia ${this.cityName(cityId)}.`);
    this.changed();
    return this.siege;
  },
  // ¿han llegado ya los barcos del asedio?
  get siegeArrived() {
    return !!this.siege && this.t >= this.siege.arrive;
  },
  // has hundido el barco id del asedio (world/pirates.js lo marca en el pirata: p.siegeShip)
  siegeSunk(shipId) {
    const s = this.siege;
    if (!s || !s.ships.some(x => x.id === shipId)) return false;
    s.ships = s.ships.filter(x => x.id !== shipId);
    s.sunk++;
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- fuerzas
  // fuerza de los barcos que quedan
  siegeAttack(s = this.siege) {
    return s ? s.ships.reduce((n, x) => n + P.TYPES[x.type].crew * pirateStrength(x.arms), 0) : 0;
  },
  // fuerza de la defensa de la ciudad: soldados, arsenal y obras, por lo lleno del granero
  siegeDefense(cityId) {
    const i = this.defenseInfo(cityId),
      fed = Math.min(1, i.food / i.foodGoal);
    return (S.BASE[this.cityLevel(cityId) - 1] + i.arms + i.power) * (S.HUNGRY_K + (1 - S.HUNGRY_K) * fed);
  },
  // se acaba el asedio: resiste o cae (con suerte para los dos lados)
  resolveSiege() {
    const s = this.siege,
      luck = () => 1 + S.LUCK * (2 * this.rand() - 1);
    const attack = this.siegeAttack(s) * luck(),
      defense = this.siegeDefense(s.city) * luck();
    const won = !s.ships.length || defense >= attack;
    const text = won ? this.siegeWon(s) : this.siegeLost(s);
    this.siege = null;
    this.siegeResult = { city: s.city, won, attack, defense, sunk: s.sunk, text, seq: s.seq };
    this.note(text);
    this.changed();
    return this.siegeResult;
  },
  // resiste: gasta algo de lo tuyo y te da influencia según tu parte y lo que hundiste
  siegeWon(s) {
    const i = this.defenseInfo(s.city),
      d = this.defenseOf(s.city),
      name = this.cityName(s.city);
    const share = (i.armsMine + i.foodMine) / 2,
      infl = Math.round(S.INFLUENCE * share + S.SUNK_INFLUENCE * s.sunk);
    d.arms *= 1 - S.SPEND;
    d.food *= 1 - S.SPEND;
    if (infl > 0) this.addInfluence(s.city, infl);
    const how = s.ships.length ? 'Las murallas y los soldados han resistido' : 'Has hundido a todos los atacantes';
    return `¡${name} ha resistido el asedio! ${how}.${infl > 0 ? ` +${infl} de influencia en ${name}.` : ''}`;
  },
  // cae: sin existencias en el mercado, tu almacén vacío, sin lo tuyo del arsenal ni del granero y un tamaño menos
  siegeLost(s) {
    const name = this.cityName(s.city),
      had = this.warehouses[s.city] && Object.keys(this.warehouses[s.city]).length;
    for (const g of Object.values(this.markets[s.city].all)) g.stock = 0;
    if (this.warehouses[s.city]) this.warehouses[s.city] = {};
    Object.assign(this.defenseOf(s.city), { mats: {}, arms: 0, food: 0, forge: 0 });
    const shrunk = this.shrinkCity(s.city);
    const who = s.faction === 'griegos' ? 'Los griegos' : 'Los piratas';
    return (
      `¡${name} ha caído! ${who} han saqueado su mercado${had ? ' y tu almacén' : ''}.` +
      (shrunk ? ` Ahora es ${this.cityLevel(s.city) === 1 ? 'un' : 'una'} ${this.cityInfo(s.city).name.toLowerCase()}.` : '')
    );
  },
};
