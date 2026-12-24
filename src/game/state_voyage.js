// Viajes con el capitán (métodos de GameState, se añaden en game/state.js): le pides una misión
// aceptada y se lleva tu barco hasta el destino; tú esperas en el puerto de salida. Al llegar (con el
// reloj de la partida, que se para con el juego cerrado) la misión se cumple o falla según su experiencia y el
// barco queda atracado en el destino (main.js lo coloca allí). La carga tiene que estar toda en el
// barco o en tu almacén de la ciudad de salida (el capitán la sube al barco); si falta, no acepta.
// Qué acepta cada capitán: el aprendiz, solo transportes; el veterano y el maestro, también
// encargos de llevar. Los números, en game/balance.js (VOYAGE).
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';
import { Goods } from '../data/goods.js';

const V = B.VOYAGE;

export const VoyageMethods = {
  cityById(id) {
    return this.cities.find(c => c.id === id);
  },
  // ¿puede el capitán hacer esta misión saliendo de cityId? → { ok, why, mins, chance, load }
  // (load = unidades que sube del almacén al barco)
  voyagePlan(missionId, cityId) {
    const m = this.active.find(a => a.id === missionId),
      lvl = this.captainLevel;
    const why = this.voyageBlock(m, cityId);
    if (why) return { ok: false, why };
    const p = this.cargoPlan(m, cityId);
    if (p.why) return { ok: false, why: p.why };
    const mins = this.voyageMinutes(cityId, m.to);
    if (this.t + mins * 60000 >= m.due) return { ok: false, why: `no llega a tiempo (tardaría ${mins} min)` };
    return { ok: true, why: '', mins, chance: V.CHANCE[lvl], load: p.load };
  },
  // por qué no puede salir (texto) o '' si puede
  voyageBlock(m, cityId) {
    if (!m) return 'esa misión ya no está';
    if (!this.captainLevel) return 'necesitas un capitán';
    if (this.voyage) return 'tu barco ya está de viaje';
    if (m.royal) return 'el rey quiere que la lleves tú';
    if (this.jailed) return 'estás en prisión';
    if (!this.canSail) return `faltan marineros: hacen falta ${B.CREW_MIN} para zarpar`;
    if (m.to === cityId) return 'ya estás en el destino: entrégala tú';
    if (!this.portFree(m.to)) return `tu puerto de ${this.cityName(m.to)} está lleno`;
    return '';
  },
  // la carga: un transporte, toda a bordo; un encargo de llevar, en el barco o en tu almacén de esta
  // ciudad (load = lo que hay que subir del almacén) → { load, why }
  cargoPlan(m, cityId) {
    const need = this.missing(m),
      name = Goods.name(m.good).toLowerCase();
    if (m.type === 'transport') return { load: 0, why: need ? 'falta la carga del transporte en el barco' : '' };
    if (this.captainLevel < 2) return { load: 0, why: 'el aprendiz solo hace transportes' };
    const load = Math.min(need, this.stored(cityId, m.good));
    if (need > load) return { load: 0, why: `faltan ${need - load} de ${name} en el barco o en tu almacén de aquí` };
    if (load > this.fitsInShip(m.good)) return { load: 0, why: 'no cabe en la bodega' };
    return { load, why: '' };
  },
  // minutos de viaje de from a to, según el capitán
  voyageMinutes(fromId, toId) {
    const km = Missions.km(this.cityById(fromId), this.cityById(toId));
    return Math.ceil((V.BASE_MIN + km / V.KM_PER_MIN) * V.SPEED[this.captainLevel]);
  },

  // el capitán sale con tu barco. Devuelve false si no puede
  startVoyage(missionId, cityId) {
    const p = this.voyagePlan(missionId, cityId);
    if (!p.ok) return false;
    const m = this.active.find(a => a.id === missionId);
    if (p.load) {
      // sube la carga que falta desde tu almacén
      this.takeStored(cityId, m.good, p.load);
      this.addCargo(m.good, p.load);
    }
    const ok = this.rand() < p.chance;
    const dmg = ok ? V.OK_DAMAGE[0] + this.rand() * (V.OK_DAMAGE[1] - V.OK_DAMAGE[0]) : V.FAIL_DAMAGE;
    this.voyage = { id: m.id, from: cityId, to: m.to, via: null, start: this.t, end: this.t + p.mins * 60000, ok, dmg: Math.round(dmg) };
    this.seaS = 0;
    this.ship.follow = false; // se va de viaje: sale de tu grupo
    this.changed();
    return true;
  },
  // 0..1 del viaje hecho
  get voyageProgress() {
    const v = this.voyage;
    return v ? Math.min(1, Math.max(0, (this.t - v.start) / (v.end - v.start))) : 0;
  },
  // ¿ha llegado algún barco? (desde housekeeping, antes de que venzan las misiones)
  voyageStep() {
    for (let i = 0; i < this.fleet.length; i++) if (this.fleet[i].voyage) this.withShip(i, () => this.shipVoyageStep());
  },
  // el viaje del barco seleccionado: si ha llegado, entrega o falla y queda atracado en el destino
  shipVoyageStep() {
    const v = this.voyage;
    if (!v || this.t < v.end) return;
    this.voyage = null;
    this.seaS = 0;
    Object.assign(this.ship, { at: v.to, pos: null }); // atracado en el destino
    const m = this.active.find(a => a.id === v.id),
      cap = this.captain ? this.captain.name : 'El capitán';
    let text;
    if (m && v.ok && this.canDeliver(m, v.to)) {
      this.deliver(m.id, v.to);
      text = `${cap} ha llegado con el «${this.shipName}» a ${this.cityName(v.to)} y ha cumplido la misión: ${Missions.text(m, id => this.cityName(id))}. +${m.reward} monedas.`;
    } else {
      if (m) this.failMission(m, ' (el capitán no llegó a tiempo)');
      text = `Una tormenta retrasó a ${cap} y la misión ha fallado. El «${this.shipName}» está en ${this.cityName(v.to)}.`;
    }
    this.damageHull(Math.min(v.dmg, Math.max(0, this.hull - 1) / B.CAPTAINS[this.captainLevel].hull));
    this.voyageResult = { ship: this.ship.id, to: v.to, ok: v.ok, text, seq: (this.voyageResult ? this.voyageResult.seq : 0) + 1 };
    this.changed();
  },
};
