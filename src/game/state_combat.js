// Combate con los piratas, lo que toca a tu partida (métodos de GameState, se añaden en
// game/state.js): tus andanadas (flechas, flechas de fuego y lanzas: qué gastan y cuánto dañan),
// lo que te hacen sus flechas (casco, marineros muertos, incendio), tu barco ardiendo, el botín al
// hundir un pirata y tu barco destruido (vuelves a Tiro con el gaulo pequeño). Los piratas en el
// mar (dónde están, cómo se mueven y cuándo disparan) están en world/pirates.js. Números en
// game/balance.js (PIRATES).
import { BALANCE as B } from './balance.js';

const P = B.PIRATES;

export const CombatMethods = {
  // cuántos disparan o lanzan en una andanada de cada tipo (0 = no se puede)
  volleySize(kind) {
    const archers = Math.min(this.weapons.arcos, this.crew);
    if (kind === 'flechas') return Math.min(archers, this.arrows); // una flecha por arco y andanada
    if (kind === 'fuego') return Math.min(archers, this.fireArrows);
    if (kind === 'lanzas') return Math.min(this.weapons.lanzas, this.crew);
    return 0;
  },
  // dispara (gasta flechas, flechas de fuego o lanzas) → { n, damage, kills, ignite } o null si no hay con qué
  shoot(kind) {
    const n = this.volleySize(kind);
    if (!n) return null;
    if (kind === 'fuego') this.fireArrows -= n;
    if (kind === 'flechas') this.arrows -= n;
    if (kind === 'lanzas') this.weapons.lanzas -= n; // cada lanza se usa una vez
    const fire = kind === 'fuego' && this.rand() < B.SHIP.FIRE_ARROWS.ignite;
    this.changed();
    return { n, damage: n * P.DAMAGE[kind], kills: this.roll(n * P.KILL[kind]), ignite: fire };
  },

  // una andanada de un pirata con `archers` arqueros (fire: flechas de fuego) → { killed, destroyed }
  takeVolley(archers, fire) {
    const shield = this.defenses.escudos ? P.SHIELDS_K : 1;
    const killed = this.killSailors(this.roll(archers * P.HIT_KILL * shield));
    if (fire && !this.defenses.pieles && this.rand() < P.IGNITE) this.burnT = Math.max(this.burnT, P.FIRE.S);
    const destroyed = this.damageHull(archers * P.HIT_HULL * shield);
    return { killed, destroyed };
  },
  // tu barco ardiendo: cada segundo quema más (FIRE.GROW) hasta que se apaga solo (FIRE.S) o con
  // agua; devuelve true si se hunde
  burnStep(dt) {
    this.waterCool = Math.max(0, this.waterCool - dt);
    this.waterT = Math.max(0, this.waterT - dt);
    if (this.burnT <= 0) return false;
    const dps = P.FIRE.DPS * (1 + this.burnAge * P.FIRE.GROW);
    this.burnAge += dt;
    this.burnT = Math.max(0, this.burnT - dt);
    if (!this.burnT) this.burnAge = 0;
    return this.damageHull(dps * dt);
  },
  // «Agua»: los marineros echan cubos al fuego (cada FIRE.COOL s) → true si han podido
  douse() {
    if (this.burnT <= 0 || this.waterCool > 0) return false;
    this.burnT = Math.max(0, this.burnT - P.FIRE.PUT);
    if (!this.burnT) this.burnAge = 0;
    this.waterCool = P.FIRE.COOL;
    this.waterT = P.FIRE.BUSY;
    return true;
  },
  // con los cubos en la mano reman menos (lo usa main.js)
  get waterRowK() {
    return this.waterT > 0 ? P.FIRE.ROW_K : 1;
  },
  // mueren n marineros (al azar; siempre queda uno al timón) → nombres
  killSailors(n) {
    const gone = [];
    while (n-- > 0 && this.sailors.length > 1) {
      const i = Math.floor(this.rand() * this.sailors.length);
      gone.push(this.sailors.splice(i, 1)[0].name);
    }
    if (gone.length) {
      for (const w of Object.keys(this.weapons)) this.weapons[w] = Math.min(this.weapons[w], this.crew); // sus armas caen al mar
      this.note(`Los piratas han matado a ${gone.join(', ')}.`);
      this.changed();
    }
    return gone;
  },
  // x con decimales → entero al azar con esa media (2,3 → 2 o 3)
  roll(x) {
    const k = Math.floor(x);
    return k + (this.rand() < x - k ? 1 : 0);
  },

  // has hundido un pirata de tipo `type` cerca de la ciudad `cityId` → monedas de botín
  pirateSunk(type, cityId) {
    const T = P.TYPES[type];
    this.money += T.loot;
    if (cityId) this.addInfluence(cityId, P.WIN_INFLUENCE);
    this.winT = this.t; // victoria: la moral puede pasar de 100 un rato
    this.cheer(P.WIN_MORALE);
    this.note(`Has hundido ${T.un} ${T.name.toLowerCase()}: +${T.loot} monedas de botín.`);
    this.changed();
    return T.loot;
  },

  // embestida con el espolón: daño al casco → true si te hunden
  rammed(dmg) {
    return this.damageHull(dmg);
  },
  // tu fuerza en un abordaje: marineros + lanzas y escudos que te quedan + capitán
  get boardStrength() {
    const S = P.STRENGTH,
      c = this.crew;
    const arms = ['espadas', 'lanzas', 'escudos'].reduce((t, w) => t + S[w] * Math.min(this.weapons[w], c), 0);
    return (c + arms + S.captain * this.captainLevel) * (this.elated ? B.MORALE.ELATED.BOARD : 1); // entusiasmados luchan mejor
  },
  // abordaje contra `crew` piratas de tipo `type`, armados como `arms` (PIRATES.ARMS), con tu orden
  // (ORDERS: 'defend', 'attack' o nada) → { win, mine, theirs, lost, theirLoss, stolen, loot }
  // Si ganas, huyen y dejan parte del botín (la mitad; al ataque, todo); si pierdes, se llevan la
  // carga (toda; defendiéndola, la mitad) y los transportes que se quedan sin su carga fallan. Los
  // dos bandos pierden marineros (al ataque, tú más).
  board(type, crew, order = null, arms = 'armados') {
    const O = P.ORDERS[order] || { strength: 1, loss: 1, steal: 1, loot: P.REPEL_LOOT_K };
    const luck = () => 1 + P.LUCK * (2 * this.rand() - 1);
    const mine = this.boardStrength * O.strength * luck(),
      theirs = crew * pirateStrength(arms) * luck(),
      win = mine >= theirs;
    const lost = this.killSailors(Math.round(this.crew * P.LOSS[win ? 'win' : 'lose'] * O.loss));
    const theirLoss = Math.round(crew * P.LOSS[win ? 'lose' : 'win']);
    let stolen = {},
      loot = 0;
    if (win) {
      loot = Math.round(P.TYPES[type].loot * O.loot * (P.ARMS[arms] || P.ARMS.armados).loot); // los bien armados llevan más
      this.money += loot;
      this.winT = this.t;
      this.cheer(P.WIN_MORALE);
    } else stolen = this.stealPart(O.steal, ' (te la robaron los piratas)');
    const all = O.steal >= 1 ? 'toda la carga' : 'la mitad de la carga';
    this.note(win ? `Habéis rechazado el abordaje: +${loot} monedas.` : `Los piratas te han abordado y se han llevado ${all}.`);
    this.changed();
    return { win, mine, theirs, lost, theirLoss, stolen, loot, order };
  },
  // te rinden la carga: les das ORDERS.surrender.give de lo que llevas libre (no la de las
  // misiones) y de las flechas de fuego; nadie lucha → lo que se han llevado
  surrender() {
    const k = P.ORDERS.surrender.give;
    const given = this.takeFromHold(id => Math.floor(this.free(id) * k), k);
    this.note('Te has rendido a los piratas: les das la mitad de la carga y se van.');
    this.changed();
    return given;
  },
  // los piratas se llevan una parte k (0..1) de cada carga y de las flechas de fuego (k = 1: todo,
  // loseCargo); los transportes que se quedan sin su carga fallan con su deuda → lo que se llevan
  stealPart(k, why) {
    if (k >= 1) return this.loseCargo(why);
    const stolen = this.takeFromHold(id => Math.floor(this.have(id) * k), k);
    for (const m of this.active.filter(a => a.type === 'transport' && this.have(a.good) < this.need(a.good))) this.failMission(m, why);
    return stolen;
  },
  // quita de la bodega howMany(id) de cada carga y la parte k de las flechas de fuego y de las
  // normales → lo quitado ({ mercancía: n, fuego: flechas de fuego, flechas: flechas })
  takeFromHold(howMany, k) {
    const out = {};
    for (const id of Object.keys(this.cargo)) {
      const n = howMany(id);
      if (n <= 0) continue;
      out[id] = n;
      this.addCargo(id, -n);
    }
    const f = Math.floor(this.fireArrows * k);
    if (f) {
      out.fuego = f;
      this.fireArrows -= f;
    }
    const a = Math.floor(this.arrows * k);
    if (a) {
      out.flechas = a;
      this.arrows -= a;
    }
    return out;
  },
  // unidades de id que necesitan tus transportes en curso
  need(id) {
    return this.active.filter(m => m.type === 'transport' && m.good === id).reduce((t, m) => t + m.qty, 0);
  },
  // los piratas han destruido tu barco: vuelves a Tiro con el gaulo pequeño (8 marineros, sin
  // defensas, sin armas y sin carga); conservas las monedas, el capitán, los almacenes y los edificios
  shipDestroyed() {
    this.loseCargo(' (los piratas hundieron tu barco)');
    const name = this.shipName;
    Object.assign(this, { burnT: 0, burnAge: 0, shipLevel: 1, hull: B.HULL_MAX, seaS: 0 });
    this.defenses = { escudos: false, pieles: false, plomo: false };
    for (const w of Object.keys(this.weapons)) this.weapons[w] = 0;
    if (this.crew > B.CREW_MIN) this.sailors.length = B.CREW_MIN;
    else this.crew = B.CREW_MIN; // en Tiro te dan marineros hasta tener los 8 del gaulo pequeño
    this.note(`Los piratas han hundido el «${name}». Vuelves a Tiro con un gaulo pequeño.`);
    this.changed();
  },
};

// lo que vale en un abordaje cada pirata armado como `arms`: 1 más sus espadas, lanzas y escudos
// (la parte de ellos que los lleva × lo que vale cada arma, igual que en tu tripulación)
export function pirateStrength(arms) {
  const A = P.ARMS[arms] || P.ARMS.armados;
  return 1 + ['espadas', 'lanzas', 'escudos'].reduce((t, w) => t + P.STRENGTH[w] * A[w], 0);
}
