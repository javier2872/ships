// Influencia y misiones del jugador (métodos de GameState, se añaden en game/state.js): aceptar,
// entregar y que venzan, y el registro de avisos. Los encargos se generan en game/missions.js;
// los números, en game/balance.js.
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';
import { Goods } from '../data/goods.js';

export const MissionMethods = {
  // ---------------------------------------------------------------- influencia (0-100 por ciudad)
  influenceAt(cityId) { return this.influence[cityId] || 0; },
  addInfluence(cityId, d) { this.influence[cityId] = Math.max(0, Math.min(100, this.influenceAt(cityId) + d)); },
  cityName(id) { const c = this.cities.find(c => c.id === id); return c ? c.name : id; },
  // registro de avisos (los 8 últimos), con la hora
  note(text) { this.log.unshift({ t: this.t, text }); this.log.length = Math.min(this.log.length, 8); },

  // ---------------------------------------------------------------- misiones
  canAccept(m) { return this.active.length < B.MAX_ACTIVE && (m.type !== 'transport' || this.cargoFree >= m.qty); },
  accept(cityId, missionId) {
    const list = this.offers[cityId] || [], m = list.find(o => o.id === missionId);
    if (!m || !this.canAccept(m)) return false;
    list.splice(list.indexOf(m), 1);
    m.due = this.t + m.mins * 60000;                     // el plazo empieza al aceptarla
    if (m.type === 'transport') this.addCargo(m.good, m.qty);   // te dan el cargamento
    this.active.push(m);
    this.changed(); return true;
  },
  // ¿se puede entregar ya? (en la ciudad de destino y con la mercancía en la bodega)
  canDeliver(m, cityId) { return m.to === cityId && this.have(m.good) >= m.qty; },
  deliver(missionId, cityId) {
    const m = this.active.find(a => a.id === missionId);
    if (!m || !this.canDeliver(m, cityId)) return false;
    this.addCargo(m.good, -m.qty);
    this.money += m.reward;
    this.addInfluence(m.from, m.infl);
    if (m.type === 'transport') this.addInfluence(m.to, 2);
    this.active.splice(this.active.indexOf(m), 1);
    this.note(`Misión cumplida: ${Missions.text(m, id => this.cityName(id))}. +${m.reward} monedas.`);
    this.changed(); return true;
  },
  // las misiones con el plazo vencido fallan: pierdes influencia y, en los transportes, la ciudad
  // recupera su cargamento y te cobra lo que falte a precio base
  expireMissions() {
    const late = this.active.filter(m => this.t > m.due);
    if (!late.length) return;
    for (const m of late) {
      this.active.splice(this.active.indexOf(m), 1);
      this.addInfluence(m.from, -B.FAIL_INFLUENCE);
      if (m.type === 'transport') {
        const k = Math.min(m.qty, this.have(m.good));
        this.addCargo(m.good, -k);
        this.money = Math.max(0, this.money - (m.qty - k) * Goods.price(m.good));
      }
      this.note(`Misión fallida: ${Missions.text(m, id => this.cityName(id))}. Pierdes influencia en ${this.cityName(m.from)}.`);
    }
    this.changed();
  },
};
