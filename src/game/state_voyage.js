// Viajes con el capitán (métodos de GameState, se añaden en game/state.js): le pides una misión
// aceptada y se lleva tu barco hasta el destino; tú esperas en el puerto de salida. Al llegar (con el
// reloj real, también con el juego cerrado) la misión se cumple o falla según su experiencia y el
// barco queda atracado en el destino (main.js lo coloca allí). Qué acepta cada capitán:
//   aprendiz: transportes (la carga ya va a bordo);
//   veterano: también encargos de llevar si la mercancía ya está en la bodega;
//   maestro: también encargos de llevar sin la mercancía: la compra él en la ciudad que la produce
//            más cerca (se cobra al pedírselo) y pasa por allí.
// Los números, en game/balance.js (VOYAGE).
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';

const V = B.VOYAGE;

export const VoyageMethods = {
  cityById(id) {
    return this.cities.find(c => c.id === id);
  },
  // ciudad que produce la mercancía, la más cerca de from (para que el maestro la compre)
  producerFor(good, from) {
    const f = this.cityById(from);
    return this.cities.filter(c => (c.produce || []).includes(good)).sort((a, b) => Missions.km(f, a) - Missions.km(f, b))[0];
  },

  // ¿puede el capitán hacer esta misión saliendo de cityId? → { ok, why, mins, chance, via, buy, cost }
  voyagePlan(missionId, cityId) {
    const m = this.active.find(a => a.id === missionId),
      lvl = this.captainLevel;
    const why = this.voyageBlock(m, cityId);
    if (why) return { ok: false, why };
    const p = this.purchasePlan(m, cityId);
    if (p.why) return { ok: false, why: p.why };
    const mins = this.voyageMinutes(cityId, p.via, m.to);
    if (this.t + mins * 60000 >= m.due) return { ok: false, why: `no llega a tiempo (tardaría ${mins} min)` };
    return { ok: true, why: '', mins, chance: V.CHANCE[lvl], via: p.via ? p.via.id : null, buy: p.buy, cost: p.cost };
  },
  // por qué no puede salir (texto) o '' si puede
  voyageBlock(m, cityId) {
    if (!m) return 'esa misión ya no está';
    if (!this.captainLevel) return 'necesitas un capitán';
    if (this.voyage) return 'tu barco ya está de viaje';
    if (m.to === cityId) return 'ya estás en el destino: entrégala tú';
    return '';
  },
  // en un encargo de llevar: la mercancía que falta y, si el capitán es maestro, dónde la compra
  // → { buy, via, cost, why }
  purchasePlan(m, cityId) {
    const buy = m.type === 'deliver' ? this.missing(m) : 0,
      lvl = this.captainLevel,
      out = { buy, via: null, cost: 0, why: '' };
    if (!buy) return out;
    if (lvl < 2) return { ...out, why: 'el aprendiz solo hace transportes' };
    if (lvl < 3) return { ...out, why: 'el veterano necesita la carga a bordo' };
    const via = this.producerFor(m.good, cityId);
    if (!via) return { ...out, why: 'nadie produce esa mercancía' };
    if (this.market(via.id).stock(m.good) < buy) return { ...out, why: `no hay bastante en ${via.name}` };
    if (this.cargoFree < buy) return { ...out, why: 'no cabe en la bodega' };
    const cost = this.costToBuy(via.id, m.good, buy);
    if (this.money < cost) return { ...out, why: `necesitas ${cost} monedas para comprarla` };
    return { buy, via, cost, why: '' };
  },
  // minutos de viaje de from a to (pasando por via si hay que comprar), según el capitán
  voyageMinutes(fromId, via, toId) {
    const from = this.cityById(fromId),
      to = this.cityById(toId);
    const km = via ? Missions.km(from, via) + Missions.km(via, to) : Missions.km(from, to);
    return Math.ceil((V.BASE_MIN + km / V.KM_PER_MIN) * V.SPEED[this.captainLevel]);
  },

  // el capitán sale con tu barco. Devuelve false si no puede
  startVoyage(missionId, cityId) {
    const p = this.voyagePlan(missionId, cityId);
    if (!p.ok) return false;
    const m = this.active.find(a => a.id === missionId);
    if (p.buy) {
      this.money -= p.cost;
      this.markets[p.via].goods[m.good].stock -= p.buy;
      this.addCargo(m.good, p.buy);
    }
    const ok = this.rand() < p.chance;
    const dmg = ok ? V.OK_DAMAGE[0] + this.rand() * (V.OK_DAMAGE[1] - V.OK_DAMAGE[0]) : V.FAIL_DAMAGE;
    this.voyage = { id: m.id, from: cityId, to: m.to, via: p.via, start: this.t, end: this.t + p.mins * 60000, ok, dmg: Math.round(dmg) };
    this.seaS = 0;
    this.changed();
    return true;
  },
  // 0..1 del viaje hecho
  get voyageProgress() {
    const v = this.voyage;
    return v ? Math.min(1, Math.max(0, (this.t - v.start) / (v.end - v.start))) : 0;
  },
  // ¿ha llegado? (desde housekeeping, antes de que venzan las misiones)
  voyageStep() {
    const v = this.voyage;
    if (!v || this.t < v.end) return;
    this.voyage = null;
    this.seaS = 0;
    const m = this.active.find(a => a.id === v.id),
      cap = this.captain ? this.captain.name : 'El capitán';
    let text;
    if (m && v.ok && this.canDeliver(m, v.to)) {
      this.deliver(m.id, v.to);
      text = `${cap} ha cumplido la misión: ${Missions.text(m, id => this.cityName(id))}. +${m.reward} monedas.`;
    } else {
      if (m) this.failMission(m, ' (el capitán no llegó a tiempo)');
      text = `Una tormenta retrasó a ${cap} y la misión ha fallado. Tu barco está en ${this.cityName(v.to)}.`;
    }
    this.damageHull(Math.min(v.dmg, Math.max(0, this.hull - 1) / B.CAPTAINS[this.captainLevel].hull));
    this.voyageResult = { to: v.to, ok: v.ok, text, seq: (this.voyageResult ? this.voyageResult.seq : 0) + 1 };
    this.changed();
  },
};
