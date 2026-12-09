// Edificios que puedes construir en una ciudad: uno por cada mercancía que esa ciudad produce.
// Producen para ti en tiempo real (también con el juego cerrado) y lo dejan en tu almacén de esa ciudad (como en Patrician).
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
  PAYBACK_H: 4,                // un edificio produce en 4 horas lo que cuesta (a precio base)
  UPKEEP_K: 0.15,              // el mantenimiento es el 15 % de lo que produce

  WAREHOUSE: { name: 'Almacén', cost: 400, upkeep: 5, capacity: 100 },   // mantenimiento 5 monedas/hora

  // edificio que produce la mercancía id
  forGood(id) {
    const base = Goods.price(id), raw = Goods.isRaw(id);
    const cost = raw ? 20 * base + 150 : 15 * base + 200;
    const perHour = Math.round(cost / (Buildings.PAYBACK_H * base) * 10) / 10;
    return {
      id, good: id, name: NAMES[id] || 'Taller de ' + Goods.name(id).toLowerCase(),
      raw, inputs: Goods.inputs(id),
      cost,                                                     // lo que cuesta construirlo
      perHour,                                                  // unidades por hora (se paga en PAYBACK_H horas)
      upkeep: Math.max(1, Math.round(Buildings.UPKEEP_K * perHour * base)),   // mantenimiento, monedas por hora
    };
  },
  forCity(city) { return (city.produce || []).map(id => Buildings.forGood(id)); },
};
