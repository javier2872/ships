// Cartas del rey y prisión (métodos de GameState; pestaña Palacio). Con influencia 100 en una ciudad
// su rey te recibe y te da una carta sellada para el rey de otra ciudad. La carta es un transporte
// (`royal: true`, carga especial `carta`, sin espacio ni valor): no se delega al capitán y, al
// zarpar con ella, salen a por ti barcos que la quieren (world/pirates.js `hunt`). Si te abordan y
// pierdes (o te rindes), se llevan la carta. Entregada, sube tu favor con ese rey (la siguiente es
// más difícil y mejor pagada); si fallas, el rey se enfada: baja tu favor, pierdes influencia y vas a
// prisión (no puedes zarpar ni comerciar) en el puerto donde estés o en el más cercano.
// state.royal: ciudad -> { favor 0..5, done, failed }; state.prison: { city, until } | null.
// Números en balance.js (ROYAL).
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';

const R = B.ROYAL;

export const RoyalMethods = {
  royalOf(cityId) {
    return (this.royal[cityId] ||= { favor: 0, done: 0, failed: 0 });
  },
  kingName(cityId) {
    return R.KINGS[cityId] || 'el rey';
  },
  // título que te da el rey de esa ciudad según tu favor
  favorTitle(cityId) {
    return R.FAVOR[Math.min(R.FAVOR.length - 1, this.royalOf(cityId).favor)];
  },
  // ¿te recibe el rey? (influencia 100)
  royalAccess(cityId) {
    return this.influenceAt(cityId) >= R.INFLUENCE;
  },
  // la carta del rey que llevas (solo una a la vez), o null
  letter() {
    return this.active.find(m => m.royal) || null;
  },
  // la carta que te ofrece el rey de cityId según tu favor con él: a otra ciudad (cercana o lejana
  // según el nivel), con su plazo y su premio. Siempre la misma mientras no cambie tu favor
  letterOffer(cityId) {
    if (!this.royalAccess(cityId)) return null;
    const level = Math.min(R.LETTERS.length - 1, this.royalOf(cityId).favor),
      L = R.LETTERS[level],
      from = this.cities.find(c => c.id === cityId);
    const others = this.cities
      .filter(c => c.id !== cityId && c.port)
      .map(c => ({ c, km: Missions.km(from, c) }))
      .sort((a, b) => a.km - b.km);
    const fit = others.filter(o => o.km <= L.maxKm),
      dest = (fit.length ? fit : others)[L.far ? (fit.length ? fit : others).length - 1 : 0];
    return {
      level,
      from: cityId,
      to: dest.c.id,
      km: dest.km,
      mins: Math.max(6, Math.round(Missions.transportMin(dest.km) * L.time)),
      reward: L.reward,
      hunters: L.hunters,
    };
  },
  // por qué no puedes aceptar la carta ('' si puedes)
  letterBlock(cityId) {
    if (!this.royalAccess(cityId)) return `${this.kingName(cityId)} solo recibe a quien tiene influencia ${R.INFLUENCE} en su ciudad.`;
    if (this.jailed) return 'Estás en prisión.';
    if (this.letter()) return 'Ya llevas una carta del rey: entrégala antes de aceptar otra.';
    if (this.voyage) return 'Tu barco está de viaje.';
    if (this.active.length >= B.MAX_ACTIVE) return `Ya tienes ${B.MAX_ACTIVE} misiones: termina alguna antes.`;
    return '';
  },
  acceptLetter(cityId) {
    const o = this.letterOffer(cityId);
    if (!o || this.letterBlock(cityId)) return false;
    const m = {
      id: this.nextMissionId++,
      type: 'transport',
      royal: true,
      level: o.level,
      from: cityId,
      to: o.to,
      good: 'carta',
      qty: 1,
      offered: this.t,
      mins: o.mins,
      due: this.t + o.mins * 60000,
      reward: o.reward,
      infl: 0,
      ship: this.ship.id,
    };
    this.addCargo('carta', 1);
    this.active.push(m);
    this.note(`${this.kingName(cityId)} te confía una carta para ${this.kingName(o.to)} de ${this.cityName(o.to)}.`);
    this.changed();
    return true;
  },
  // la carta entregada (desde deliver): sube tu favor con el rey que la mandó
  royalDone(m) {
    const r = this.royalOf(m.from);
    r.favor = Math.min(R.FAVOR.length - 1, r.favor + 1);
    r.done++;
    this.note(`${this.kingName(m.to)} recibe la carta. ${this.kingName(m.from)} te nombra ${this.favorTitle(m.from).toLowerCase()}.`);
  },
  // la carta perdida (robada, hundida o fuera de plazo): el rey se enfada y vas a prisión
  royalFailed(m, why = '') {
    const r = this.royalOf(m.from),
      L = R.LETTERS[m.level] || R.LETTERS[0];
    r.favor = Math.max(0, r.favor - 1);
    r.failed++;
    this.addInfluence(m.from, -R.ANGER_INFLUENCE);
    this.jail(L.prison);
    this.note(`${this.kingName(m.from)} está furioso${why}: no le ha llegado su carta. Pierdes su favor y vas a prisión ${L.prison} min.`);
  },
  // los que te abordan (o a quienes te rindes) se llevan la carta del barco que manejas
  takeLetter(why) {
    const m = this.letter();
    if (m && this.carries(m) && this.have('carta')) this.failMission(m, why);
  },

  // rebaja en el mercado de un embajador del rey de esa ciudad
  royalBonus(cityId) {
    return this.royalOf(cityId).favor >= R.FAVOR.length - 1 ? R.AMBASSADOR_DISCOUNT : 0;
  },

  // ---------------------------------------------------------------- prisión
  // vas a prisión mins minutos; el puerto lo pone app/notices.js (donde estás o el más cercano)
  jail(mins) {
    const until = Math.max(this.prison ? this.prison.until : 0, this.t) + mins * 60000;
    this.prison = { city: this.prison ? this.prison.city : null, until };
    this.jailSeq = (this.jailSeq || 0) + 1;
  },
  get jailed() {
    return !!this.prison && this.t < this.prison.until;
  },
  // en prisión no comercias tú (tus capitanes en sus rutas, sí)
  get handsTied() {
    return this.jailed && !this.captainTrading;
  },
  // minutos que te quedan (redondeando hacia arriba)
  jailLeft() {
    return this.jailed ? Math.ceil((this.prison.until - this.t) / 60000) : 0;
  },
  // con el tiempo: sales de prisión
  prisonStep() {
    if (this.prison && this.t >= this.prison.until) {
      this.prison = null;
      this.note('Sales de prisión.');
      this.changed();
    }
  },
  // sobornar al carcelero (Bajos fondos): cuánto cuesta y si se puede intentar
  bribePlan() {
    const cost = this.jailLeft() * R.BRIBE_PER_MIN,
      wait = Math.max(0, Math.ceil(((this.bribeT || -Infinity) + R.BRIBE_EVERY_MIN * 60000 - this.t) / 60000));
    let why = '';
    if (!this.jailed) why = 'No estás en prisión.';
    else if (wait) why = `El carcelero no quiere ni verte: vuelve en ${wait} min.`;
    else if (this.money < cost) why = 'No tienes monedas suficientes.';
    return { ok: !why, why, cost, chance: R.BRIBE_CHANCE };
  },
  // → 'free' (sales), 'caught' (te quitan las monedas y la condena crece) o false
  bribe() {
    const p = this.bribePlan();
    if (!p.ok) return false;
    this.money -= p.cost;
    this.bribeT = this.t;
    if (this.rand() < p.chance) {
      this.prison = null;
      this.note(`Sobornas al carcelero con ${p.cost} monedas y sales de prisión.`);
      this.changed();
      return 'free';
    }
    this.prison.until += (this.prison.until - this.t) * R.BRIBE_FAIL_K;
    this.note(`El carcelero se queda las ${p.cost} monedas y avisa al guardia: tu condena es más larga.`);
    this.changed();
    return 'caught';
  },
};
