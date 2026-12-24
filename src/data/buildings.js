// Edificios que puedes construir en una ciudad: uno por cada mercancía que esa ciudad produce.
// Producen para ti en tiempo real mientras juegas (con el juego cerrado la partida está en pausa) y lo dejan en tu almacén de esa ciudad (como en Patrician).
// Las materias primas salen de la tierra; los talleres gastan de tu almacén las materias de su
// receta (Goods.RECIPES): una unidad de cada materia por cada unidad que fabrican.
import { Goods } from './goods.js';
import { BALANCE as B } from '../game/balance.js';

const NAMES = {
  trigo: 'Granja de trigo',
  lana: 'Rebaño de ovejas',
  madera: 'Aserradero',
  hierro: 'Mina de hierro',
  cobre: 'Mina de cobre',
  bronce: 'Fundición de bronce',
  carne: 'Granja de ganado',
  cuero: 'Curtiduría',
  sal: 'Salinas',
  frutas: 'Huerto',
  ceramica: 'Alfarería',
  aceite: 'Almazara',
  vino: 'Lagar',
  telas: 'Taller de tintes',
  herramientas: 'Herrería',
  pescado: 'Saladero',
  purpura: 'Pesquería de múrice',
};

// cada edificio se calcula una sola vez (forGood se llama muchas veces por fotograma)
const cache = {};

export const Buildings = {
  MAX_PER_TYPE: B.MAX_PER_TYPE,
  WAREHOUSE: B.WAREHOUSE,

  // edificio que produce la mercancía id: coste, producción por hora (se paga en PAYBACK_H horas a
  // precio base) y mantenimiento por hora (UPKEEP_K de lo que produce). Ver game/balance.js.
  forGood(id) {
    if (cache[id]) return cache[id];
    const base = Goods.price(id),
      raw = Goods.isRaw(id);
    const [k, plus] = raw ? B.RAW_COST : B.WORKSHOP_COST,
      cost = k * base + plus;
    const perHour = Math.round((cost / (B.PAYBACK_H * base)) * 10) / 10;
    return (cache[id] = Object.freeze({
      id,
      good: id,
      name: NAMES[id] || 'Taller de ' + Goods.name(id).toLowerCase(),
      raw,
      inputs: Goods.inputs(id),
      cost,
      perHour,
      upkeep: Math.max(1, Math.round(B.UPKEEP_K * perHour * base)),
    }));
  },
  forCity(city) {
    return (city.produce || []).map(id => Buildings.forGood(id));
  },
};
