// Influencia y misiones del jugador (métodos de GameState, se añaden en game/state.js): aceptar,
// entregar y que venzan, y el registro de avisos. Los encargos se generan en game/missions.js;
// los números, en game/balance.js.
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';
import { Goods } from '../data/goods.js';

export const MissionMethods = {
  // ---------------------------------------------------------------- influencia (0-100 por ciudad)
  influenceAt(cityId) {
    return this.influence[cityId] || 0;
  },
  addInfluence(cityId, d) {
    this.influence[cityId] = Math.max(0, Math.min(100, this.influenceAt(cityId) + d));
  },
  cityName(id) {
    const c = this.cityById(id);
    return c ? c.name : id;
  },
  // registro de avisos (los 8 últimos), con la hora
  note(text) {
    this.log.unshift({ t: this.t, text });
    this.log.length = Math.min(this.log.length, 8);
  },

  // ---------------------------------------------------------------- misiones
  canAccept(m) {
    return (
      !this.jailed && this.active.length < B.MAX_ACTIVE && (m.type !== 'transport' || (!this.voyage && this.fitsInShip(m.good) >= m.qty))
    );
  },
  // premio de un encargo con tu influencia en la ciudad que lo da (el contrabando, sin cambios);
  // al aceptarlo se queda fijo
  rewardOf(m) {
    return m.smuggle ? m.reward : Math.round(m.reward * (1 + this.influenceAt(m.from) * B.INFLUENCE_REWARD));
  },
  accept(cityId, missionId) {
    const list = this.offers[cityId] || [],
      m = list.find(o => o.id === missionId);
    if (!m || !this.canAccept(m)) return false;
    list.splice(list.indexOf(m), 1);
    m.reward = this.rewardOf(m);
    m.due = this.t + m.mins * 60000; // el plazo empieza al aceptarla
    if (m.type === 'transport') {
      this.addCargo(m.good, m.qty); // te dan el cargamento, en el barco que manejas
      m.ship = this.ship.id;
    }
    this.active.push(m);
    this.changed();
    return true;
  },
  // el encargo del tutorial (ui/tutorial.js): llevar qty de good a la ciudad, el primero de su
  // lista; si ya está (ofrecido o aceptado), su id; si la ciudad no lo necesita, null
  tutorialOffer(cityId, good, qty = 5) {
    const same = m => m.type === 'deliver' && m.to === cityId && m.good === good && m.qty === qty; // uno igual (no otro de 10 frutas)
    const taken = this.active.find(same);
    if (taken) return taken.id;
    const had = (this.offers[cityId] || []).find(same);
    if (had) return this.offerFirst(cityId, had);
    const c = this.cityById(cityId);
    if (!c || !(c.needs || []).includes(good)) return null;
    const others = this.cities.filter(o => o !== c && o.port);
    const m = Missions.deliverOf(c, others, { now: this.t, id: this.nextMissionId++, good, qty });
    return this.offerFirst(cityId, m);
  },
  // pone un encargo el primero de la lista de la ciudad (nuevo o que ya estaba) y devuelve su id
  offerFirst(cityId, m) {
    this.offers[cityId] = [m, ...(this.offers[cityId] || []).filter(o => o !== m)];
    this.changed();
    return m.id;
  },
  // ¿se puede entregar ya? (en la ciudad de destino y con la mercancía en la bodega)
  // un transporte se entrega con su propia carga; un encargo de llevar, solo con mercancía libre
  canDeliver(m, cityId) {
    return m.to === cityId && this.carries(m) && this.missing(m) === 0 && (!this.voyage || this.voyage.to === cityId);
  },
  // un transporte se entrega con el barco que lleva su carga (los demás encargos, con cualquiera)
  carries(m) {
    return m.type !== 'transport' || m.ship === undefined || m.ship === this.ship.id;
  },
  missing(m) {
    if (!this.carries(m)) return m.qty;
    return Math.max(0, m.qty - (m.type === 'transport' ? this.have(m.good) : this.free(m.good)));
  },
  deliver(missionId, cityId) {
    const m = this.active.find(a => a.id === missionId);
    if (!m || !this.canDeliver(m, cityId)) return false;
    if (this.caughtSmuggling(m)) return 'caught'; // contrabando: te han pillado
    this.addCargo(m.good, -m.qty);
    this.money += m.reward;
    this.addInfluence(m.from, m.infl);
    if (m.type === 'transport') this.addInfluence(m.to, 2);
    if (this.cityById(m.to).needs.includes(m.good)) this.growCity(m.to, m.qty); // lo que necesitaba: crece (también con un transporte, desde el 2026-12-26)
    this.active.splice(this.active.indexOf(m), 1);
    this.note(`Misión cumplida: ${Missions.text(m, id => this.cityName(id))}. +${m.reward} monedas.`);
    if (m.royal) this.royalDone(m); // carta del rey: sube tu favor (state_royal.js)
    this.changed();
    return true;
  },
  // las misiones con el plazo vencido fallan: pierdes influencia y, en los transportes, la carga
  // se desbloquea (ya es tuya) y te queda una deuda por su valor a precio base: las monedas
  // pueden quedar en negativo (TRANSPORT_DEBT_K × precio base) hasta que la pagues vendiendo o cumpliendo misiones
  // una misión que falla (plazo vencido o naufragio): pierdes influencia y, si es un transporte,
  // te queda la deuda por la carga
  failMission(m, why = '') {
    this.active.splice(this.active.indexOf(m), 1);
    // armas, fardos y pasajeros del contrabando no son tuyos: se los llevan (o se bajan) y queda la deuda
    if (Goods.special(m.good)) this.withShipId(m.ship, () => this.addCargo(m.good, -Math.min(m.qty, this.have(m.good))));
    if (m.royal) {
      this.royalFailed(m, why); // la carta del rey: se enfada y vas a prisión (state_royal.js)
      return;
    }
    this.addInfluence(m.from, -B.FAIL_INFLUENCE);
    const debt = Missions.debt(m);
    this.money -= debt;
    this.note(
      `Misión fallida${why}: ${Missions.text(m, id => this.cityName(id))}. Pierdes influencia en ${this.cityName(m.from)}` +
        (debt ? ` y debes ${debt} monedas por la carga${why ? '' : ' (ya es tuya)'}.` : '.'),
    );
  },
  // pierdes toda la carga del barco (naufragio, piratas): los transportes fallan con su deuda y
  // también se pierden las flechas de fuego → lo que llevabas (con las flechas en `fuego`)
  loseCargo(why) {
    for (const m of this.active.filter(a => a.type === 'transport' && this.carries(a))) this.failMission(m, why);
    const lost = { ...this.cargo };
    if (this.fireArrows) lost.fuego = this.fireArrows;
    if (this.arrows) lost.flechas = this.arrows;
    this.cargo = {};
    this.fireArrows = 0;
    this.arrows = 0;
    return lost;
  },
  expireMissions() {
    const late = this.active.filter(m => this.t > m.due);
    if (!late.length) return;
    for (const m of late) this.failMission(m);
    this.changed();
  },
};
