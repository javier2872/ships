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
    if (kind === 'flechas') return archers;
    if (kind === 'fuego') return Math.min(archers, this.fireArrows);
    if (kind === 'lanzas') return Math.min(this.weapons.lanzas, this.crew);
    return 0;
  },
  // dispara (gasta flechas de fuego o lanzas) → { n, damage, kills, ignite } o null si no hay con qué
  shoot(kind) {
    const n = this.volleySize(kind);
    if (!n) return null;
    if (kind === 'fuego') this.fireArrows -= n;
    if (kind === 'lanzas') this.weapons.lanzas -= n; // cada lanza se usa una vez
    const fire = kind === 'fuego' && this.rand() < B.SHIP.FIRE_ARROWS.ignite;
    this.changed();
    return { n, damage: n * P.DAMAGE[kind], kills: this.roll(n * P.KILL[kind]), ignite: fire };
  },

  // una andanada de un pirata con `archers` arqueros (fire: flechas de fuego) → { killed, destroyed }
  takeVolley(archers, fire) {
    const shield = this.defenses.escudos ? P.SHIELDS_K : 1;
    const killed = this.killSailors(this.roll(archers * P.HIT_KILL * shield));
    if (fire && !this.defenses.pieles && this.rand() < P.IGNITE) this.burnT = P.BURN_S;
    const destroyed = this.damageHull(archers * P.HIT_HULL * shield);
    return { killed, destroyed };
  },
  // tu barco ardiendo: devuelve true si se hunde
  burnStep(dt) {
    if (this.burnT <= 0) return false;
    this.burnT = Math.max(0, this.burnT - dt);
    return this.damageHull(P.BURN_DPS * dt);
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
    for (const s of this.sailors) s.morale = Math.min(100, s.morale + P.WIN_MORALE);
    this.note(`Has hundido ${T.un} ${T.name.toLowerCase()}: +${T.loot} monedas de botín.`);
    this.changed();
    return T.loot;
  },

  // los piratas han destruido tu barco: vuelves a Tiro con el gaulo pequeño (8 marineros, sin
  // defensas, sin armas y sin carga); conservas las monedas, el capitán, los almacenes y los edificios
  shipDestroyed() {
    for (const m of this.active.filter(a => a.type === 'transport')) this.failMission(m, ' (los piratas hundieron tu barco)');
    const name = this.shipName;
    Object.assign(this, { cargo: {}, fireArrows: 0, burnT: 0, shipLevel: 1, hull: B.HULL_MAX, seaS: 0 });
    this.defenses = { escudos: false, pieles: false, plomo: false };
    for (const w of Object.keys(this.weapons)) this.weapons[w] = 0;
    if (this.crew > B.CREW_MIN) this.sailors.length = B.CREW_MIN;
    else this.crew = B.CREW_MIN; // en Tiro te dan marineros hasta tener los 8 del gaulo pequeño
    this.note(`Los piratas han hundido el «${name}». Vuelves a Tiro con un gaulo pequeño.`);
    this.changed();
  },
};
