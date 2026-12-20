// Bajos fondos de cada ciudad (métodos de GameState, se añaden en game/state.js): el prestamista
// (un préstamo a la vez, con intereses y matones si no pagas a tiempo), el perista (compra cualquier
// mercancía barata), los piratas de la taberna (contrabando: buen premio, pero te pueden pillar al
// entregarlo) y las rondas para la tripulación (vino y dados, que suben la moral).
// Los números, en game/balance.js (UNDERWORLD).
import { BALANCE as B } from './balance.js';
import { Goods } from '../data/goods.js';
import { Missions } from './missions.js';
import { Noise } from '../core/noise.js';

const U = B.UNDERWORLD;
const MIN = 60000;
// tipo de encargo de contrabando según su peso (x = azar 0..1)
function pickKind(x) {
  const kinds = Object.entries(U.SMUGGLE.KINDS),
    total = kinds.reduce((t, [, K]) => t + K.weight, 0);
  let acc = 0;
  for (const [id, K] of kinds) if (x < (acc += K.weight / total)) return id;
  return kinds[kinds.length - 1][0];
}

export const UnderworldMethods = {
  // ---------------------------------------------------------------- prestamista
  takeLoan(kind, cityId) {
    if (this.loan || !Object.hasOwn(U.LOANS, kind)) return false;
    const L = U.LOANS[kind];
    this.money += L.amount;
    this.loan = { kind, city: cityId, owe: L.repay, due: this.t + U.DUE_MIN * MIN, late: 0 };
    this.note(`Te han prestado ${L.amount} monedas: devuelves ${L.repay} en ${U.DUE_MIN} min.`);
    this.changed();
    return true;
  },
  // devolver el préstamo: solo en la ciudad donde lo pediste (el prestamista de allí) y con monedas
  repayLoan(cityId) {
    if (!this.loan || this.loan.city !== cityId || this.money < this.loan.owe) return false;
    this.money -= this.loan.owe;
    this.note(`Has devuelto el préstamo (${this.loan.owe} monedas).`);
    this.loan = null;
    this.changed();
    return true;
  },
  // pasado el plazo: cada LATE_MIN la deuda sube y los matones quitan influencia (desde housekeeping)
  loanStep() {
    const L = this.loan;
    if (!L) return;
    while (this.t >= L.due + (L.late + 1) * U.LATE_MIN * MIN) {
      L.late++;
      L.owe = Math.round(L.owe * (1 + U.LATE_K));
      this.addInfluence(L.city, -U.LATE_INFLUENCE);
      this.note(`No has pagado al prestamista: ahora le debes ${L.owe} y sus matones te quitan influencia en ${this.cityName(L.city)}.`);
      this.changed();
    }
  },

  // ---------------------------------------------------------------- perista
  fencePrice(id) {
    return Math.floor(Goods.price(id) * U.FENCE_K);
  },
  // vende n de id (solo la carga libre: la de las misiones no) a precio de perista
  fence(id, n) {
    n = Math.min(Math.floor(n) || 0, this.voyage || this.jailed ? 0 : this.free(id));
    if (n <= 0) return 0;
    this.addCargo(id, -n);
    this.money += n * this.fencePrice(id);
    this.changed();
    return n;
  },

  // ---------------------------------------------------------------- contrabando
  // el encargo de los piratas de esta ciudad en este turno de 15 min (o null si ya lo aceptaste)
  smuggleOffer(cityId) {
    const slot = Missions.slot(this.t);
    if ((this.smuggleTaken || {})[cityId] === slot) return null;
    const c = this.cityById(cityId),
      others = this.cities.filter(o => o !== c && o.port);
    if (!c || !others.length) return null;
    let h = slot * 977 + 5;
    for (const ch of cityId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const r = Noise.rng(h),
      pick = arr => arr[Math.floor(r() * arr.length)];
    const kind = c.produce.length ? pickKind(r()) : 'paquetes', // un pueblo que no produce nada: fardos sin marcar
      K = U.SMUGGLE.KINDS[kind];
    const good = kind === 'goods' ? pick(c.produce) : kind,
      to = pick(others),
      qty = Math.min(pick(K.qty), Math.floor(this.capacity / Goods.size(good)));
    const km = Missions.km(c, to),
      base = B.TRANSPORT_REWARD[0] + B.TRANSPORT_REWARD[1] * qty + (B.TRANSPORT_REWARD[2] * km) / 10;
    return {
      type: 'transport',
      smuggle: true,
      kind,
      from: cityId,
      to: to.id,
      good,
      qty,
      mins: Missions.transportMin(km),
      reward: Math.round(base * U.SMUGGLE.REWARD_K * K.reward),
      infl: 0,
    };
  },
  acceptSmuggle(cityId) {
    const o = this.smuggleOffer(cityId);
    if (!o || this.voyage || this.jailed || this.active.length >= B.MAX_ACTIVE || this.fitsInShip(o.good) < o.qty) return false;
    const m = { ...o, id: this.nextMissionId++, offered: this.t, due: this.t + o.mins * MIN, ship: this.ship.id }; // va en el barco que manejas
    this.addCargo(m.good, m.qty);
    this.active.push(m);
    this.smuggleTaken = { ...(this.smuggleTaken || {}), [cityId]: Missions.slot(this.t) };
    this.changed();
    return true;
  },
  // probabilidad de que te pillen con este contrabando
  catchChance(m) {
    return U.SMUGGLE.KINDS[m.kind || 'goods'].catch;
  },
  // al entregar contrabando: ¿te pillan? (lo llama deliver)
  caughtSmuggling(m) {
    if (!m.smuggle || this.rand() >= this.catchChance(m)) return false;
    const fine = Math.round(m.reward * U.SMUGGLE.FINE_K);
    this.addCargo(m.good, -m.qty);
    this.money -= fine;
    this.addInfluence(m.to, -U.SMUGGLE.CATCH_INFLUENCE);
    this.active.splice(this.active.indexOf(m), 1);
    this.note(`¡Te han pillado con contrabando en ${this.cityName(m.to)}! Requisan la carga y pagas ${fine} monedas de multa.`);
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- rondas para la tripulación
  get roundCost() {
    return U.ROUND_PER_SAILOR * this.crew;
  },
  // minutos que faltan para poder volver a invitar (0 = ya se puede)
  roundWait() {
    return Math.max(0, Math.ceil((this.roundT + U.ROUND_MIN * MIN - this.t) / MIN));
  },
  diceWait() {
    return Math.max(0, Math.ceil((this.diceT + U.DICE_MIN * MIN - this.t) / MIN));
  },
  buyRound() {
    if (this.roundWait() || this.money < this.roundCost) return false;
    this.money -= this.roundCost;
    this.roundT = this.t;
    this.cheer(U.ROUND_MORALE);
    this.changed();
    return true;
  },
  // devuelve la moral que han ganado (0 si no se pudo)
  playDice() {
    if (this.diceWait() || this.money < U.DICE_COST) return 0;
    const n = Math.round(U.DICE_MORALE[0] + this.rand() * (U.DICE_MORALE[1] - U.DICE_MORALE[0]));
    this.money -= U.DICE_COST;
    this.diceT = this.t;
    this.cheer(n);
    this.changed();
    return n;
  },
};
