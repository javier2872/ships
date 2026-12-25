// Escoltas (métodos de GameState; se ofrecen en la pestaña Misiones). Un mercante de la ciudad va
// solo a otra ciudad y tú lo proteges: espera en el puerto a que zarpes (o ESCORT.WAIT_MIN), navega
// por su cuenta (su barco y su camino por el mar, world/escort.js) y, entre el 30 % y el 70 % del
// camino, le salen piratas. Si estás cerca (escortNear, que pone world/escort.js cada fotograma)
// el mercante se para y tienes que hundirlos o ahuyentarlos; si no estás (o el juego está cerrado),
// lo capturan. Llega a su destino: premio e influencia. Si lo hunden, lo abordan o lo capturan:
// pierdes influencia y debes la mitad de su carga. Solo una escolta a la vez.
// state.escort: { seq, from, to, km, name, reward, debt, hull, accepted, depart, dur, hold,
//                 ambushAt, ambush: [[tipo, armas]], phase: wait | sail | attack, spawned }
// state.escortResult: { ok, text, seq } (aviso en app/notices.js). Números en balance.js (ESCORT).
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';
import { Noise } from '../core/noise.js';

const E = B.ESCORT,
  P = B.PIRATES,
  MIN = 60000;

export const EscortMethods = {
  // la escolta que ofrece cityId en este turno de 15 min (con semilla), o null
  escortOffer(cityId) {
    const slot = Missions.slot(this.t),
      c = this.cityById(cityId);
    if (!c || !c.port) return null;
    let h = slot * 7177 + 3;
    for (const ch of cityId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const r = Noise.rng(h);
    const far = this.cities.filter(o => o !== c && o.port && Missions.km(c, o) >= E.MIN_KM);
    if (!far.length) return null;
    const to = far[Math.floor(r() * far.length)],
      km = Missions.km(c, to);
    const tier = km <= 25 ? 0 : km <= 45 ? 1 : 2;
    return {
      from: cityId,
      to: to.id,
      km,
      name: E.NAMES[Math.floor(r() * E.NAMES.length)],
      reward: Math.round(E.REWARD[0] + E.REWARD[1] * km),
      debt: Math.round((E.CARGO[0] + E.CARGO[1] * km) * E.DEBT_K),
      mins: Math.max(2, Math.round((km * 100 * E.ROUTE_K) / E.SPEED / 60)),
      ambushAt: E.AMBUSH[0] + r() * (E.AMBUSH[1] - E.AMBUSH[0]),
      ambush: E.PIRATES[tier],
      slot,
    };
  },
  // por qué no puedes aceptarla ('' si puedes)
  escortBlock(cityId) {
    if (this.escort) return 'Ya escoltas a un mercante.';
    if (this.jailed) return 'Estás en prisión.';
    if (this.voyage) return 'Tu barco está de viaje.';
    if ((this.escortTaken || {})[cityId] === Missions.slot(this.t)) return 'Ya has escoltado al de este turno: vuelve en unos minutos.';
    return '';
  },
  acceptEscort(cityId) {
    const o = this.escortOffer(cityId);
    if (!o || this.escortBlock(cityId)) return false;
    this.escortSeq = (this.escortSeq || 0) + 1;
    this.escort = {
      seq: this.escortSeq,
      from: o.from,
      to: o.to,
      km: o.km,
      name: o.name,
      reward: o.reward,
      debt: o.debt,
      hull: E.HULL,
      accepted: this.t,
      depart: null,
      dur: o.mins * MIN,
      hold: null,
      ambushAt: o.ambushAt,
      ambush: o.ambush,
      phase: 'wait',
      spawned: false,
    };
    this.escortTaken = { ...(this.escortTaken || {}), [cityId]: o.slot };
    this.note(`El mercante «${o.name}» te espera en ${this.cityName(cityId)} para ir a ${this.cityName(o.to)}.`);
    this.changed();
    return true;
  },
  // el mercante zarpa (cuando zarpas tú del puerto, o al acabar la espera)
  escortGo() {
    const e = this.escort;
    if (!e || e.phase !== 'wait') return;
    Object.assign(e, { phase: 'sail', depart: this.t });
    this.changed();
  },
  // lo que lleva de camino, 0..1 (parado mientras lo atacan)
  escortProgress(e = this.escort) {
    if (!e || e.depart === null) return 0;
    const now = e.hold === null ? this.t : e.hold;
    return Math.min(1, Math.max(0, (now - e.depart) / e.dur));
  },

  // ---------------------------------------------------------------- con el tiempo
  escortStep() {
    const e = this.escort;
    if (!e) return;
    if (e.phase === 'wait' && this.t - e.accepted >= E.WAIT_MIN * MIN) this.escortGo();
    if (e.phase !== 'sail') return;
    const done = this.escortProgress(e);
    if (!e.spawned && done >= e.ambushAt) {
      if (this.escortNear) this.escortAttack();
      else this.escortLost('alone');
    } else if (done >= 1) this.escortDone();
  },
  // le salen los piratas y estás cerca: se para hasta que acabe el ataque (world/escort.js pone los barcos)
  escortAttack() {
    Object.assign(this.escort, { phase: 'attack', hold: this.t, spawned: true });
    this.escortAttackSeq = this.escort.seq;
    this.changed();
  },
  // ya no quedan piratas a por él: sigue su camino
  escortClear() {
    const e = this.escort;
    if (!e || e.phase !== 'attack') return;
    e.depart += this.t - e.hold;
    Object.assign(e, { phase: 'sail', hold: null });
    this.changed();
  },
  escortDone() {
    const e = this.escort;
    this.money += e.reward;
    this.addInfluence(e.from, E.INFLUENCE[0]);
    this.addInfluence(e.to, E.INFLUENCE[1]);
    this.endEscort(true, `El mercante «${e.name}» ha llegado a ${this.cityName(e.to)}: +${e.reward} monedas.`);
  },
  // lo has perdido: 'alone' (no estabas cerca), 'sunk' (hundido) o 'boarded' (abordado)
  escortLost(why) {
    const e = this.escort;
    if (!e) return;
    this.money -= e.debt;
    this.addInfluence(e.from, -E.FAIL_INFLUENCE);
    const how = {
      alone: 'Los piratas lo han capturado: no estabas cerca para defenderlo',
      sunk: 'Los piratas lo han hundido',
      boarded: 'Los piratas lo han abordado y se han llevado la carga',
    }[why];
    this.endEscort(
      false,
      `Has perdido al mercante «${e.name}». ${how}. Debes ${e.debt} monedas de su carga y pierdes ${E.FAIL_INFLUENCE} de influencia en ${this.cityName(e.from)}.`,
    );
  },
  endEscort(ok, text) {
    this.escortResult = { ok, text, seq: this.escort.seq };
    this.escort = null;
    this.note(text);
    this.changed();
  },

  // ---------------------------------------------------------------- lo que le hacen los piratas
  // el mercante visto por los piratas (world/pirates.js stateFor): no dispara; las flechas y el
  // espolón dañan su casco; si lo abordan, lo pierdes
  // tormenta sobre el mercante (world/escort.js): le daña el casco, pero no lo hunde (no baja de 1)
  escortWeather(n) {
    const e = this.escort;
    if (e && n > 0) e.hull = Math.max(Math.min(1, e.hull), e.hull - n);
  },
  get escortTarget() {
    const s = this;
    const hit = dmg => {
      const e = s.escort;
      if (!e) return false;
      e.hull = Math.max(0, e.hull - dmg);
      if (e.hull <= 0) s.escortLost('sunk');
      return !s.escort;
    };
    return {
      t: s.t,
      shipLevel: 1,
      weapons: {},
      volleySize: () => 0,
      shoot: () => null,
      burnStep: () => false,
      surrender: () => ({}),
      takeVolley: archers => ({ killed: [], destroyed: hit(archers * P.HIT_HULL) }),
      rammed: dmg => hit(dmg),
      board: () => {
        s.escortLost('boarded');
        return { win: false, mine: 0, theirs: 0, lost: [], stolen: {}, loot: 0, theirLoss: 0, order: 'defend' };
      },
    };
  },
};
