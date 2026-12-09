// Edificios que puedes construir en una ciudad: uno por cada mercancía que esa ciudad produce.
// Producen para ti cada día y lo dejan en tu almacén de esa ciudad (como en Patrician).
// Las materias primas salen de la tierra; los talleres gastan de tu almacén las materias de su
// receta (Goods.RECIPES): una unidad de cada materia por cada unidad que fabrican.
import { Goods } from './goods.js';

const NAMES = {
  trigo: 'Granja de trigo', lana: 'Rebaño de ovejas', madera: 'Aserradero', hierro: 'Mina de hierro',
  plata: 'Mina de plata', carne: 'Granja de ganado', cuero: 'Curtiduría', sal: 'Salinas', frutas: 'Huerto',
  ceramica: 'Alfarería', aceite: 'Almazara', vino: 'Lagar', telas: 'Taller de tintes', herramientas: 'Herrería',
  pescado: 'Saladero', purpura: 'Pesquería de múrice',
};

export const Buildings = {
  MAX_PER_TYPE: 3,             // como mucho 3 edificios iguales por ciudad
  RAW_PER_DAY: 3,              // una granja, mina… produce 3 unidades al día
  WORKSHOP_PER_DAY: 2,         // un taller fabrica 2 al día (si tiene materias)

  WAREHOUSE: { name: 'Almacén', cost: 400, upkeep: 4, capacity: 100 },

  // edificio que produce la mercancía id
  forGood(id) {
    const base = Goods.price(id), raw = Goods.isRaw(id);
    return {
      id, good: id, name: NAMES[id] || 'Taller de ' + Goods.name(id).toLowerCase(),
      raw, inputs: Goods.inputs(id),
      perDay: raw ? Buildings.RAW_PER_DAY : Buildings.WORKSHOP_PER_DAY,
      cost: raw ? 20 * base + 150 : 15 * base + 200,          // lo que cuesta construirlo
      upkeep: raw ? Math.round(base / 2) + 2 : Math.round(base / 3) + 3,   // mantenimiento al día
    };
  },
  forCity(city) { return (city.produce || []).map(id => Buildings.forGood(id)); },
};
