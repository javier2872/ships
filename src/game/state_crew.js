// Tripulación y armamento del barco (métodos de GameState, se añaden en game/state.js).
// Marineros entre CREW_MIN y CREW_MAX, cada uno con su nombre, su cara y su moral (game/crew.js);
// el capitán (opcional, se elige en la pestaña Tripulación según su experiencia) y la paga (baja, normal o
// generosa). Como mucho un arma de cada tipo por marinero; las armas se revenden a la mitad.
// Los números, en game/balance.js.
import { BALANCE as B } from './balance.js';
import { Crew } from './crew.js';
import { Missions } from './missions.js';

const M = B.MORALE;

export const CrewMethods = {
  // ---------------------------------------------------------------- marineros
  get crew() {
    return this.sailors.length;
  },
  // cambia el número de marineros sin cobrar (pruebas y partidas viejas)
  set crew(n) {
    n = Math.max(B.CREW_MIN, Math.min(B.CREW_MAX, Math.floor(n)));
    while (this.sailors.length < n) this.addSailor();
    this.sailors.length = n;
    this.trimWeapons(false);
  },
  // sube la moral de toda la tripulación n puntos (ronda de vino, dados, victorias)
  // (hasta el tope de ahora, moraleTop; quien ya está por encima no baja)
  cheer(n) {
    const top = this.moraleTop;
    for (const s of this.sailors) s.morale = Math.max(s.morale, Math.min(top, s.morale + n));
  },
  // tope de la moral: el del capitán (100 sin capitán) más lo que la sube por encima de 100
  get moraleTop() {
    return Math.min(M.ELATED.MAX, B.CAPTAINS[this.captainLevel].max + this.moraleBonus.total);
  },
  // lo que sube el tope: victoria reciente, todos bien armados, barco protegido
  get moraleBonus() {
    const E = M.ELATED,
      win = this.winT ? E.WIN * Math.max(0, 1 - (this.t - this.winT) / (E.WIN_MIN * 60000)) : 0,
      armed = this.crew > 0 && this.weapons.espadas >= this.crew && this.weapons.escudos >= this.crew ? E.ARMED : 0,
      defended = Object.values(this.defenses).filter(Boolean).length >= E.DEFENDED_MIN ? E.DEFENDED : 0;
    return { win, armed, defended, total: win + armed + defended };
  },
  // ¿se puede zarpar? Hacen falta al menos CREW_MIN marineros para gobernar el barco
  get canSail() {
    return this.crew >= B.CREW_MIN && !this.jailed; // en prisión, tu barco no sale (state_royal.js)
  },
  get sailBlock() {
    if (this.jailed)
      return `Estás en prisión ${this.jailLeft()} min más: tu barco no puede zarpar. Puedes sobornar al carcelero en los Bajos fondos.`;
    return this.canSail
      ? ''
      : `Necesitas ${B.CREW_MIN} marineros para zarpar y tienes ${this.crew}. Contrata más en la pestaña Tripulación.`;
  },
  // ¿entusiasmados? (moral media por encima de 100)
  get elated() {
    return this.moraleAvg > 100;
  },
  addSailor() {
    const s = Crew.sailor(
      this.sailorSeq++,
      this.sailors.map(x => x.name),
    );
    this.sailors.push(s);
    return s;
  },
  // sobran armas (hay menos marineros): se revenden a mitad de precio, o se las llevan (desertores)
  trimWeapons(sell = true) {
    for (const w of Object.keys(this.weapons)) {
      const extra = Math.max(0, this.weapons[w] - this.crew);
      this.weapons[w] -= extra;
      if (sell) this.money += extra * Math.floor(B.WEAPONS[w].price / 2);
    }
  },
  hire() {
    if (this.crew >= this.crewMax || this.money < B.HIRE_COST) return false; // bancos del barco (su nivel)
    this.addSailor();
    this.money -= B.HIRE_COST;
    this.changed();
    return true;
  },
  // despide al marinero con menos moral (o al indicado)
  fire(i = this.unhappiest()) {
    if (this.crew <= B.CREW_MIN || !this.sailors[i]) return false;
    this.sailors.splice(i, 1);
    this.trimWeapons();
    this.changed();
    return true;
  },
  unhappiest() {
    let k = 0;
    this.sailors.forEach((s, i) => {
      if (s.morale < this.sailors[k].morale) k = i;
    });
    return k;
  },
  // moral media (0-100) y cuántos hay de cada ánimo
  get moraleAvg() {
    return this.sailors.reduce((a, s) => a + s.morale, 0) / Math.max(1, this.crew);
  },
  moods() {
    const out = { contento: 0, tranquilo: 0, triste: 0, furioso: 0 };
    for (const s of this.sailors) out[Crew.mood(s.morale)]++;
    return out;
  },
  // con la moral baja se rema más despacio (lo usa main.js)
  get rowMorale() {
    return this.moraleAvg < M.SLOW_BELOW ? M.ROW_SLOW : this.elated ? M.ELATED.ROW : 1;
  },

  // ---------------------------------------------------------------- paga y capitán
  get captainLevel() {
    return this.captain ? this.captain.level : 0;
  },
  setPay(level) {
    if (!Object.hasOwn(B.PAY_LEVELS, level) || level === this.payLevel) return false; // 'toString' no es una paga
    this.payLevel = level;
    this.changed();
    return true;
  },
  // sueldos cada WAGE_S segundos: marineros (según la paga) + capitán
  get wagePerPeriod() {
    return this.crew * B.WAGE * B.PAY_LEVELS[this.payLevel].k + (this.captain ? B.CAPTAINS[this.captain.level].wage : 0);
  },
  get wagePerHour() {
    return Math.round((this.wagePerPeriod * 3600) / B.WAGE_S);
  },
  // los 3 candidatos a capitán de esta ciudad (cambian cada 15 min)
  captainOffers(cityId) {
    return Crew.captains(cityId, Missions.slot(this.t));
  },
  hireCaptain(cityId, level) {
    const c = this.captainOffers(cityId).find(x => x.level === +level),
      C = B.CAPTAINS[+level];
    if (!c || this.captain || this.money < C.hire) return false;
    this.captain = c;
    this.money -= C.hire;
    this.changed();
    return true;
  },
  fireCaptain() {
    if (!this.captain || this.voyage) return false; // de viaje no se le puede despedir
    this.captain = null;
    this.ship.follow = false; // sin capitán no puede seguirte
    this.changed();
    return true;
  },

  // ---------------------------------------------------------------- moral con el tiempo
  // dónde está el barco (main.js, cada fotograma): en el mar cuenta el tiempo seguido navegando
  setAtSea(atSea) {
    this.atSea = atSea;
  },
  // si están remando y a qué ritmo (main.js, cada fotograma): remar mucho seguido baja la moral
  setRowing(rowing, pace = 1) {
    this.rowing = rowing;
    this.rowPace = pace;
  },
  // los remeros se acaban de quedar agotados (main.js): les baja la moral de golpe
  rowersExhausted() {
    for (const s of this.sailors) Crew.exhausted(s, this.captainLevel);
  },
  // d segundos jugando (desde simulate) en toda la flota: los sueldos de todos de una vez y, en
  // cada barco, sus pagas y la moral de sus marineros (navegando si va de viaje o fondeado; el
  // que manejas, según main.js; solo remas en el que manejas)
  fleetCrewStep(d) {
    this.wageAcc = this.pay(this.wageAcc + (this.fleetWagePerPeriod * d) / B.WAGE_S);
    const sel = this.sel,
      { atSea, rowing } = this,
      sea = this.fleet.map((_, i) => this.shipAtSea(i));
    for (let i = 0; i < this.fleet.length; i++)
      this.withShip(i, () => {
        Object.assign(this, { atSea: sea[i], rowing: i === sel && rowing });
        this.crewStep(d, false);
      });
    Object.assign(this, { atSea, rowing });
  },
  // d segundos jugando en el barco seleccionado: sueldos (si wages; la flota los cobra junta),
  // pagas sin cobrar y moral
  crewStep(d, wages = true) {
    if (this.atSea) this.seaS += d;
    // día de paga cada WAGE_S: si no hay monedas, es una paga sin cobrar
    if (wages) this.wageAcc = this.pay(this.wageAcc + (this.wagePerPeriod * d) / B.WAGE_S);
    this.payS += d;
    while (this.payS >= B.WAGE_S) {
      this.payS -= B.WAGE_S;
      if (this.money <= 0) {
        this.unpaidCount++;
        for (const s of this.sailors) Crew.unpaid(s, this.captainLevel);
      } else this.unpaidCount = 0;
    }
    // en puerto, quien está a moral 0 se va en ese momento (en el mar, al llegar: arrive)
    if (!this.atSea)
      this.reportGone(
        this.leave(s => s.morale <= 0),
        'en el puerto',
      );
    // segundos seguidos remando: suben remando y bajan al mismo ritmo descansando
    this.rowS = this.rowing ? this.rowS + d : Math.max(0, this.rowS - d);
    const ctx = {
      atSea: this.atSea,
      seaS: this.seaS,
      pay: this.payLevel,
      lvl: this.captainLevel,
      top: this.moraleTop,
      rowing: this.rowing,
      rowS: this.rowS,
      pace: this.rowPace,
    };
    for (const s of this.sailors) Crew.step(s, d, ctx);
  },
  // el barco ha atracado: se acaba el tiempo seguido en el mar; los que tienen la moral a 0 se van
  // y los muy descontentos pueden desertar (se llevan sus armas; nunca por debajo de CREW_MIN).
  // Devuelve los nombres.
  arrive() {
    this.seaS = 0;
    this.atSea = false;
    const gone = this.leave(s => s.morale <= 0);
    if (!B.CAPTAINS[this.captainLevel].noDesert) gone.push(...this.leave(s => s.morale < M.DESERT_BELOW && this.rand() < M.DESERT_CHANCE));
    this.reportGone(gone, 'al llegar a puerto');
    if (this.mutinyRisk(M.MUTINY_BELOW)) this.mutiny();
    this.changed();
    return gone;
  },
  // ¿hay riesgo de motín? (solo quedan CREW_MIN marineros y la moral media está por debajo de below)
  mutinyRisk(below = M.MUTINY_WARN) {
    return this.crew <= B.CREW_MIN && this.moraleAvg < below;
  },
  // motín: se llevan la carga, lo de tus almacenes y tus edificios; si no tienes nada, pierdes la
  // partida. Deja mutinyResult { lost, text, seq } para el aviso de main.js
  mutiny() {
    const seq = (this.mutinyResult ? this.mutinyResult.seq : 0) + 1;
    if (this.mutinyLoot() > 0) this.mutinyTakeAll(seq);
    else if (this.fleet.length > 1) this.mutinyTakeShip(seq);
    else this.mutinyLoseAll(seq);
  },
  // lo que pueden llevarse los amotinados: cargas, flechas, lo de los almacenes y los edificios
  mutinyLoot() {
    const stored = Object.values(this.warehouses).reduce((a, W) => a + Object.keys(W).length, 0),
      works = Object.values(this.buildings).reduce((a, bs) => a + Object.keys(bs).length, 0);
    return Object.keys(this.cargo).length + this.fireArrows + this.arrows + stored + works;
  },
  // se llevan la carga, lo de tus almacenes y tus edificios (los transportes fallan) y se calman
  mutinyTakeAll(seq) {
    for (const m of [...this.active])
      if (m.type === 'transport' && this.locked(m.good)) this.failMission(m, ' (se la llevaron los amotinados)');
    this.cargo = {};
    this.fireArrows = 0;
    this.arrows = 0;
    for (const id of Object.keys(this.warehouses)) this.warehouses[id] = {};
    this.buildings = {};
    this.prog = {};
    for (const s of this.sailors) s.morale = M.MUTINY_AFTER;
    this.mutinyResult = {
      lost: false,
      seq,
      text: 'Tus marineros se han amotinado y se han llevado la carga del barco, lo que tenías en tus almacenes y tus edificios. Con el botín se han calmado.',
    };
    this.note('Motín: se han llevado la carga, los almacenes y los edificios.');
  },
  // sin nada que llevarse y con más barcos: se quedan con este y te quedan los demás
  mutinyTakeShip(seq) {
    const name = this.shipName;
    this.removeShip(this.ship.id);
    this.mutinyResult = {
      lost: false,
      shipLost: true,
      seq,
      text: `Los marineros del «${name}» se han amotinado y, como no había nada que llevarse, se han quedado con el barco. Ahora manejas el «${this.shipName}».`,
    };
    this.note(`Motín: has perdido el «${name}».`);
  },
  // sin nada que llevarse y con un solo barco: pierdes la partida
  mutinyLoseAll(seq) {
    this.resetAll();
    this.mutinyResult = {
      lost: true,
      seq,
      text: 'Tus marineros se han amotinado y no tenías nada que darles: te han echado del barco. Empiezas de nuevo en Tiro.',
    };
    this.note('Motín: lo has perdido todo. Empiezas de nuevo.');
  },
  // partida nueva: todo como al empezar (lo usa el motín cuando no hay nada que llevarse)
  resetAll() {
    const blank = new /** @type {any} */ (this.constructor)(this.cities, { getItem: () => null, setItem() {} });
    const keep = ['storage', 'listeners', 'cities', 'skew', 'saveT', 't', 'mutinyResult', 'crewGone', 'voyageResult'];
    for (const k of Object.keys(blank)) if (!keep.includes(k)) this[k] = blank[k];
  },
  // quita a los marineros que cumplen fn (mientras queden más de CREW_MIN); devuelve sus nombres
  leave(fn) {
    const gone = [];
    for (let i = this.sailors.length - 1; i >= 0 && this.crew > B.CREW_MIN; i--)
      if (fn(this.sailors[i])) gone.push(this.sailors.splice(i, 1)[0].name);
    if (gone.length) this.trimWeapons(false);
    return gone;
  },
  // apunta en el registro quién se ha ido y lo deja en crewGone para el aviso de main.js
  reportGone(gone, where) {
    if (!gone.length) return;
    this.note(`${gone.join(', ')} ${gone.length === 1 ? 'se ha ido' : 'se han ido'} de la tripulación ${where}.`);
    this.crewGone = { names: gone, seq: (this.crewGone ? this.crewGone.seq : 0) + 1 };
  },
  // lo que dice el marinero i: { quote, facts, warning } (game/crew.js, game/sayings.js)
  talk(i) {
    return Crew.talk(this.sailors[i], this);
  },

  // ---------------------------------------------------------------- armas
  buyWeapon(w) {
    const W = Object.hasOwn(B.WEAPONS, w) && B.WEAPONS[w]; // 'toString' no es un arma
    if (!W || this.weapons[w] >= this.crew || this.money < W.price) return false;
    this.weapons[w]++;
    this.money -= W.price;
    this.changed();
    return true;
  },
  sellWeapon(w) {
    const W = Object.hasOwn(B.WEAPONS, w) && B.WEAPONS[w];
    if (!W || this.weapons[w] <= 0) return false;
    this.weapons[w]--;
    this.money += Math.floor(W.price / 2);
    this.changed();
    return true;
  },
};
