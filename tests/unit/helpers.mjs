// Utilidades comunes de las pruebas unitarias: ciudades, almacenamiento en memoria, reloj falso,
// partida nueva y azar fijo.
import { GameState } from '../../src/game/state.js';
import { SAVE_KEY } from '../../src/game/save.js';
import { MAP } from '../../src/data/maps/fenicia.js';

export const CITIES = MAP.cities;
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

// reloj falso: la partida lee la hora de aquí; tick(ms) lo adelanta (o lo atrasa)
let clock = 1.8e12;
GameState.now = () => clock;
export const now = () => clock;
export const tick = ms => (clock += ms);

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

// partida nueva (o la guardada saved) con almacenamiento en memoria
export const fresh = saved => new GameState(CITIES, memory(saved ? { [SAVE_KEY]: JSON.stringify(saved) } : {}));

// los materiales para construir un barco nuevo (gaulo pequeño), en la bodega del que manejas
import { BALANCE } from '../../src/game/balance.js';
export const shipKit = (s, n = 1) => {
  for (const [id, k] of Object.entries(BALANCE.SHIP.NEW.goods)) s.addCargo(id, k * n);
};
// construir un barco nuevo en cityId con sus materiales
export const buyNew = (s, cityId) => {
  shipKit(s);
  return s.buyShip(cityId);
};
