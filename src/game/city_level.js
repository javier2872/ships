// Tamaño de cada ciudad: pueblo, villa, ciudad o metrópolis (BALANCE.CITY_LEVELS). Empiezan siendo
// pueblos y crecen con lo que les llevas (state_city.js). Cada ciudad trae del mapa lo que producirá
// y necesitará como metrópolis (c.trade); según su tamaño solo produce y necesita las mercancías de
// su nivel o de uno más bajo (Goods.TIER).
//
// bindCity pone en la ciudad c.produce, c.needs, c.size y c.level como getters, así todo el código
// que ya leía c.produce o c.needs ve lo de su tamaño actual. Antes de que haya partida (la tierra se
// crea primero), las ciudades son pueblos.
import { Goods } from '../data/goods.js';
import { BALANCE as B } from './balance.js';

export const CITY_MAX = B.CITY_LEVELS.length;

// tamaño (1..4) con unos puntos de crecimiento
export function levelFor(points) {
  let lv = 1;
  for (const [i, L] of B.CITY_LEVELS.entries()) if (points >= L.at) lv = i + 1;
  return lv;
}

// nombre de un tamaño: «Pueblo», «Villa», «Ciudad», «Metrópolis»
export const levelName = level => B.CITY_LEVELS[level - 1].name;
// ¿una ciudad de ese tamaño produce o necesita esta mercancía (si está en su lista)?
export const openAt = (level, id) => Goods.tier(id) <= level;

// levelOf(id) → tamaño de esa ciudad (lo da la partida)
/** @param {any} c @param {(id: string) => number} [levelOf] */
export function bindCity(c, levelOf = () => 1) {
  const trade = c.trade || { produce: [], needs: [] };
  const get = fn => ({ get: fn, configurable: true, enumerable: true });
  Object.defineProperties(c, {
    trade: { value: trade, writable: true, configurable: true, enumerable: true },
    level: get(() => levelOf(c.id)),
    size: get(() => levelOf(c.id)),
    produce: get(() => trade.produce.filter(id => openAt(levelOf(c.id), id))),
    needs: get(() => trade.needs.filter(id => openAt(levelOf(c.id), id))),
  });
  return c;
}
export function bindCities(cities, levelOf) {
  for (const c of cities) bindCity(c, levelOf);
}
