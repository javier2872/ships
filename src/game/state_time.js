// Paso del tiempo REAL de la partida (métodos de GameState, se añaden en game/state.js).
// La hora de la partida (state.t, ms) sigue al reloj del móvil: en cada fotograma se simula el
// tiempo que ha pasado de verdad. Si es mucho (la app estuvo en segundo plano o cerrada), se
// simula como tiempo «sin jugar»: sin sueldos y con el aviso «Mientras no estabas».
// Los saltos grandes se hacen en pasos de SIM_STEP_S. Los números, en game/balance.js.
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';

const AWAY_S = 3; // un salto de más de 3 s es que el juego no estaba en pantalla

export const TimeMethods = {
  // hora «del reloj» (las pruebas la adelantan con advance(); un reloj que va hacia atrás no
  // hace retroceder la partida)
  now() {
    return /** @type {any} */ (this.constructor).now() + this.skew;
  },

  // cada fotograma, con el juego abierto
  update() {
    const gone = (this.now() - this.t) / 1000;
    if (gone <= 0) {
      this.t = Math.max(this.t, this.now());
      return;
    }
    if (gone > AWAY_S)
      this.away = this.simulateAway(gone); // vuelve de segundo plano
    else this.simulate(gone, true);
    this.housekeeping();
    if ((this.saveT += gone) > B.SAVE_EVERY_S) {
      this.saveT = 0;
      this.save();
    }
  },

  // misiones vencidas y encargos nuevos (tras cualquier paso de tiempo)
  housekeeping() {
    this.loanStep(); // intereses y matones si el préstamo vence
    this.prisonStep(); // sales de prisión al cumplir la condena
    this.routeStep(); // los barcos en ruta comercial llegan, comercian y zarpan
    this.voyageStep(); // antes de que venzan: un viaje acabado entrega su misión a tiempo
    this.expireMissions();
    this.newsStep(); // noticias que llegan y se van
    this.siegeStep(); // asedios que se anuncian, llegan y se resuelven
    this.escortStep(); // el mercante que escoltas: zarpa, le salen piratas, llega
    if (Missions.slot(this.t) !== this.offerSlot) {
      Missions.refresh(this, this.cities, this.t);
      this.changed();
    }
  },

  // tiempo sin jugar (juego cerrado o en segundo plano), como mucho MAX_AWAY_H. Devuelve lo que
  // produjeron los edificios ({ sec, made: { ciudad: { mercancía: n } }, seq }) o null
  simulateAway(sec) {
    const s = Math.min(sec, B.MAX_AWAY_H * 3600),
      t0 = this.t;
    const made = this.simulate(s, false);
    this.t = Math.max(this.t, this.now()); // lo que pasó de más de 3 días no cuenta
    this.siegePause(this.t - t0); // los asedios solo cuentan el tiempo jugado
    return { sec: s, made, seq: (this.away ? this.away.seq : 0) + 1 };
  },

  // pasan sec segundos: sueldos (solo jugando), mantenimiento, edificios, defensa de las ciudades y mercados.
  // Devuelve lo producido por ciudad.
  simulate(sec, playing) {
    const made = {};
    for (let left = sec; left > 0;) {
      const d = Math.min(left, B.SIM_STEP_S);
      left -= d;
      this.t += d * 1000;
      if (playing) this.fleetCrewStep(d); // sueldos, pagas sin cobrar y moral de los marineros de cada barco
      this.upkeepAcc = this.pay(this.upkeepAcc + (this.upkeep() * d) / 3600);
      this.produce(d, made);
      this.defenseStep(d); // el armero hace armas; el arsenal y el granero se gastan poco a poco
      for (const m of Object.values(this.markets)) m.tick(d);
    }
    return made;
  },
  // cobra las monedas enteras de sueldos o mantenimiento (nunca por debajo de 0, y con deuda no se cobra más); devuelve lo que queda
  pay(acc) {
    const n = Math.floor(acc);
    if (n && this.money > 0) this.money = Math.max(0, this.money - n);
    return acc - n;
  },

  // para las pruebas: adelanta el reloj sec segundos como si estuvieras jugando
  advance(sec) {
    this.skew += sec * 1000;
    this.simulate(sec, true);
    this.housekeeping();
    this.save();
  },

  // ms que quedan de una misión
  left(m) {
    return m.due - this.t;
  },
};
