// Piezas de texto e iconos que repite la interfaz: imágenes de mercancías e iconos, la moneda,
// decimales con coma, el tiempo que le queda a una misión (en naranja si queda poco), la hora y
// por qué está parado un edificio. Así todas las pantallas lo muestran igual.
import { Goods } from '../data/goods.js';
import { Icons } from './icons.js';
import { Missions } from '../game/missions.js';
import { BALANCE } from '../game/balance.js';

export const goodImg = (id, alt = '') => `<img src="${Goods.dataURL(id)}" alt="${alt}">`;     // icono de mercancía
export const iconImg = id => `<img src="${Icons.dataURL(id)}" alt="">`;                      // moneda, marinero, armas…
export const coin = (cls = '') => `<img${cls ? ` class="${cls}"` : ''} src="${Icons.dataURL('moneda')}" alt="">`;
export const decimal = x => String(x).replace('.', ',');                                    // 5.9 → «5,9»

// tiempo que le queda a una misión: { text: «13 min» o «¡2 min!», late: queda poco }
export function timeLeft(ms) {
  const late = ms < BALANCE.LATE_MS, t = Missions.timeText(ms);
  return { late, text: late ? `¡${t}!` : t };
}
// hora real «19:32»
export const clock = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

// por qué está parado un edificio (lastReport de la partida), o '' si produce
export function stopReason(r) {
  if (!r) return '';
  if (r.short.length) return `parado: falta ${r.short.map(i => Goods.name(i).toLowerCase()).join(' y ')}`;
  return r.full ? 'parado: almacén lleno' : r.broke ? 'parado: sin monedas' : '';
}
