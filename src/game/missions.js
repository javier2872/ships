// Misiones (encargos de las ciudades) e influencia.
//  - «deliver»: la ciudad necesita una mercancía; llévale N unidades antes del día indicado.
//  - «transport»: la ciudad te da N unidades de lo que produce para llevarlas a otra ciudad.
// Al cumplirlas ganas monedas e influencia; si se pasa el plazo pierdes influencia y, en los
// transportes, la ciudad recupera su cargamento y te cobra lo que falte (a su precio base). La influencia (0-100) mejora tus precios en esa
// ciudad (hasta un 10 %) y también sube un poco al venderle lo que necesita.
import { Goods } from '../data/goods.js';
import { Noise } from '../core/noise.js';

export const Missions = {
  OFFERS_PER_CITY: 3,       // encargos que ofrece cada ciudad a la vez
  MAX_ACTIVE: 3,            // misiones que puedes tener aceptadas a la vez
  OFFER_DAYS: 3,            // un encargo sin aceptar desaparece a los 3 días
  FAIL_INFLUENCE: 5,        // influencia que pierdes si no cumples a tiempo
  SPEED: 55,                // velocidad para calcular plazos (u/s, viento de través)

  LEVELS: [[80, 'Ilustre'], [50, 'Respetado'], [20, 'Conocido'], [0, 'Desconocido']],
  level: inf => Missions.LEVELS.find(([min]) => inf >= min)[1],
  bonus: inf => Math.floor(inf) / 1000,                    // 100 de influencia = precios un 10 % mejores

  // días de viaje entre dos ciudades (de puerto a puerto, en línea recta) + margen
  days(a, b, dayS) {
    const d = Math.hypot(a.port[0] - b.port[0], a.port[1] - b.port[1]);
    return Math.ceil(d / Missions.SPEED / dayS) + 2;
  },

  // genera un encargo de la ciudad c (rng: generador con semilla)
  make(c, cities, day, dayS, id, r) {
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const others = cities.filter(o => o !== c && o.port);
    if (r() < 0.5 && (c.needs || []).length) {
      const good = pick(c.needs), qty = 5 + Math.floor(r() * 4) * 5;               // 5, 10, 15 o 20
      const src = others.filter(o => (o.produce || []).includes(good));
      const far = src.length ? Math.max(...src.map(o => Missions.days(c, o, dayS))) : 4;
      return { id, type: 'deliver', from: c.id, to: c.id, good, qty, offered: day, due: day + far * 2,
               reward: Math.round(qty * Goods.price(good) * 1.6 + 30), infl: 6 + Math.round(qty / 5) };
    }
    // transporte: a una ciudad que no necesite esa mercancía (así no compensa quedársela y venderla allí)
    const good = pick(c.produce), qty = 5 + Math.floor(r() * 3) * 5;
    const dest = others.filter(o => !(o.needs || []).includes(good)), to = pick(dest.length ? dest : others);
    const days = Missions.days(c, to, dayS);
    return { id, type: 'transport', from: c.id, to: to.id, good, qty, offered: day, due: day + days,
             reward: Math.round(40 + days * 25 + qty * 2), infl: 5 + Math.round(qty / 5) };
  },

  // repone los encargos de cada ciudad (quita los caducados y completa hasta OFFERS_PER_CITY)
  refresh(state, cities, dayS) {
    for (const c of cities) {
      const list = (state.offers[c.id] || []).filter(m => state.day - m.offered < Missions.OFFER_DAYS);
      const r = Noise.rng(state.day * 7919 + [...c.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 17));
      while (list.length < Missions.OFFERS_PER_CITY) list.push(Missions.make(c, cities, state.day, dayS, state.nextMissionId++, r));
      state.offers[c.id] = list;
    }
  },

  // texto de una misión
  text(m, cityName) {
    const g = Goods.name(m.good).toLowerCase();
    return m.type === 'deliver' ? `Llevar ${m.qty} de ${g} a ${cityName(m.to)}` : `Transportar ${m.qty} de ${g} de ${cityName(m.from)} a ${cityName(m.to)}`;
  },
};
