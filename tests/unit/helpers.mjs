// Utilidades comunes de las pruebas unitarias: ciudades, almacenamiento en memoria, reloj falso,
// partida nueva y azar fijo.
import { GameState } from '../../src/game/state.js';
import { SAVE_KEY } from '../../src/game/save.js';
import { MAP } from '../../src/data/maps/fenicia.js';
import { BALANCE } from '../../src/game/balance.js';
import { bindCities } from '../../src/game/city_level.js';
import { CollisionMethods } from '../../src/world/land/collision.js';

export const CITIES = MAP.cities;
// sin partida, las ciudades son metrópolis (lo producen y necesitan todo); cada partida nueva las
// vuelve a atar a su propio tamaño (src/game/city_level.js)
bindCities(CITIES, () => BALANCE.CITY_LEVELS.length);
export const city = id => CITIES.find(c => c.id === id);

// localStorage en memoria
export const memory = (data = {}) => ({
  data,
  getItem(k) {
    return this.data[k] ?? null;
  },
  setItem(k, v) {
    this.data[k] = v;
  },
});

// sin asedios que lleguen solos (siege.test.mjs los enciende): cambiarían mercados y tamaños
GameState.siegesOn = false;

// reloj falso: la partida lee la hora de aquí; tick(ms) lo adelanta (o lo atrasa)
let clock = 1.8e12;
GameState.now = () => clock;
export const now = () => clock;
export const tick = ms => (clock += ms);
// pasa tiempo de juego en la partida s sin cobrar sueldos (con el juego abierto pero sin jugar a
// nada); el reloj falso va con ella. Con el juego cerrado la partida está en pausa (state_time.js)
export const elapse = (s, ms) => {
  clock += ms;
  s.simulate(ms / 1000, false);
  s.housekeeping();
};

// fija el azar del juego mientras dura fn y lo deja como estaba aunque fn falle
export const withRand = (value, fn) => {
  const rand = GameState.rand;
  GameState.rand = () => value;
  try {
    return fn();
  } finally {
    GameState.rand = rand;
  }
};

// partida nueva (o la guardada saved) con almacenamiento en memoria. Las ciudades empiezan siendo
// metrópolis (lo producen y necesitan todo, como se escribieron casi todas las pruebas); town()
// empieza con todas pueblos y newGame() es la partida nueva de verdad (cada ciudad con su tamaño
// de inicio, BALANCE.CITY_START)
const METROPOLIS = BALANCE.CITY_LEVELS[BALANCE.CITY_LEVELS.length - 1].at;
const REAL_START = GameState.startGrowth;
GameState.startGrowth = cities => Object.fromEntries(cities.map(c => [c.id, METROPOLIS]));
export const fresh = saved => new GameState(CITIES, memory(saved ? { [SAVE_KEY]: JSON.stringify(saved) } : {}));
const startingWith = (start, saved) => {
  const before = GameState.startGrowth;
  GameState.startGrowth = start;
  try {
    return fresh(saved);
  } finally {
    GameState.startGrowth = before;
  }
};
export const town = saved => startingWith(() => ({}), saved);
export const newGame = () => startingWith(REAL_START);

// los materiales para construir un barco nuevo (gaulo pequeño), en la bodega del que manejas
export const shipKit = (s, n = 1) => {
  for (const [id, k] of Object.entries(BALANCE.SHIP.NEW.goods)) s.addCargo(id, k * n);
};
// construir un barco nuevo en cityId con sus materiales
export const buyNew = (s, cityId) => {
  shipKit(s);
  return s.buyShip(cityId);
};

// un mar de mentira para los piratas y la flota: todo es mar salvo lo que se le diga, con los
// choques de verdad (world/land/collision.js: costa, muelles y rocas) y sin obstáculos
export const openSea = (ports = [], more = {}) =>
  Object.assign(
    {
      map: { w: 1e7, h: 1e7 },
      ports: ports.map(c => ({ piers: [], ...c })),
      inside: () => false,
      seaDist: () => 1000,
      hazards: { clearance: () => 1e9, solidAt: () => false, whirlNear: () => false, currentNear: () => false, whirls: [], currents: [] },
    },
    CollisionMethods,
    more,
  );
