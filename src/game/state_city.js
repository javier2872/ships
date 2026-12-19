// Las ciudades crecen (métodos de GameState): pueblo → villa → ciudad → metrópolis
// (BALANCE.CITY_LEVELS). Cada unidad que le vendes de lo que necesita, o que le entregas en un
// encargo de llevar, suma un punto (state.growth: ciudad -> puntos; se guarda). Nunca bajan.
// Al crecer, su mercado abre las mercancías del nuevo nivel (Market.sync) y queda cityGrew para el
// aviso (app/notices.js) y para dibujar la ciudad más grande (main.js).
import { BALANCE as B } from './balance.js';
import { CITY_MAX, levelFor } from './city_level.js';
import { Missions } from './missions.js';

const LEVELS = B.CITY_LEVELS;

export const GrowthMethods = {
  cityLevel(cityId) {
    return levelFor((this.growth || {})[cityId] || 0);
  },
  // { level, name, points, next: { name, at } | null, left: puntos que le faltan, part: 0..1 del tramo }
  cityInfo(cityId) {
    const points = Math.floor((this.growth || {})[cityId] || 0),
      level = this.cityLevel(cityId),
      next = level < CITY_MAX ? LEVELS[level] : null,
      from = LEVELS[level - 1].at;
    return {
      level,
      name: LEVELS[level - 1].name,
      points,
      next,
      left: next ? next.at - points : 0,
      part: next ? (points - from) / (next.at - from) : 1,
    };
  },
  // pone el crecimiento de golpe, sin avisos (las pruebas): abre los mercados y rehace los encargos
  setGrowth(growth) {
    this.growth = { ...growth };
    for (const m of Object.values(this.markets)) m.sync();
    this.applyNews();
    this.offers = {};
    Missions.refresh(this, this.cities, this.t);
    this.changed();
  },
  // n unidades de lo que necesita la ciudad → n puntos; si cambia de tamaño, abre su mercado y avisa
  growCity(cityId, n) {
    if (!(n > 0) || !this.markets[cityId]) return;
    const before = this.cityLevel(cityId);
    this.growth[cityId] = (this.growth[cityId] || 0) + n;
    const after = this.cityLevel(cityId);
    if (after === before) return;
    this.markets[cityId].sync();
    this.applyNews();
    this.growSeq = (this.growSeq || 0) + 1;
    this.cityGrew = { city: cityId, level: after, seq: this.growSeq };
    this.note(`${this.cityName(cityId)} ya es una ${LEVELS[after - 1].name.toLowerCase()}.`);
  },
};
