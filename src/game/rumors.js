// Rumores de piratas: en cada turno de 15 min (el de las misiones) corre por las tabernas un rumor
// sobre una zona de la costa donde rondan piratas. Se oye invitando a un vino en los Bajos fondos.
// La mayoría son ciertos (RUMORS.TRUE): allí salen más piratas, de barcos más grandes y armados
// como dice el rumor (world/pirates.js). Todo sale de una semilla del turno: no hace falta guardarlo.
import { Noise } from '../core/noise.js';
import { BALANCE as B } from './balance.js';
import { Missions } from './missions.js';

const R = B.RUMORS;

// lo que te cuenta el viejo marinero, según cómo dice que van armados
const SAYS = {
  armados: [
    'Dicen que un barco pirata ronda la costa de {c}. Llevan lanzas y escudos.',
    'Un pescador de {c} ha visto una vela negra cerca del puerto. Iban armados.',
    'Por {c} anda un pirata que no deja pasar a nadie sin pagar.',
  ],
  dientes: [
    'Cuidado con {c}, patrón: hay piratas armados hasta los dientes.',
    'Los de {c} no salen a pescar: dicen que hay una hemiolia llena de espadas.',
    'Por Melqart, no vayas a {c}: los piratas de allí ya han hundido dos barcos esta luna.',
  ],
};

// el rumor del turno slot: { slot, city, arms, real, v } (real: si es verdad; el jugador no lo sabe)
export function rumorOf(slot, cities) {
  const r = Noise.rng(slot * 104729 + 31);
  const city = cities[Math.floor(r() * cities.length) % cities.length];
  const arms = R.ARMS[Math.floor(r() * R.ARMS.length) % R.ARMS.length];
  return { slot, city: city.id, arms, real: r() < R.TRUE, v: Math.floor(r() * 3) };
}
export const rumorNow = (t, cities) => rumorOf(Missions.slot(t), cities);

// lo que dice el rumor («Cuidado con Aczib, patrón: …»)
export function rumorText(rumor, cityName) {
  const list = SAYS[rumor.arms] || SAYS.armados;
  return list[rumor.v % list.length].replace('{c}', cityName);
}
