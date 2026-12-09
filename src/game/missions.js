// Misiones (encargos de las ciudades) e influencia.
//  - «deliver»: la ciudad necesita una mercancía; llévale N unidades antes de que acabe el plazo (minutos reales).
//  - «transport»: la ciudad te da N unidades de lo que produce para llevarlas a otra ciudad.
// Al cumplirlas ganas monedas e influencia; si se pasa el plazo pierdes influencia y, en los
// transportes, la ciudad recupera su cargamento y te cobra lo que falte (a su precio base). La influencia (0-100) mejora tus precios en esa
// ciudad (hasta un 10 %) y también sube un poco al venderle lo que necesita.
import { Goods } from '../data/goods.js';
import { Noise } from '../core/noise.js';

const MIN = 60000;                       // un minuto en milisegundos

export const Missions = {
  OFFERS_PER_CITY: 3,       // encargos que ofrece cada ciudad a la vez
  MAX_ACTIVE: 3,            // misiones que puedes tener aceptadas a la vez
  SLOT_MIN: 15,             // cada 15 min reales cada ciudad repone sus encargos
  OFFER_MIN: 45,            // un encargo sin aceptar desaparece a los 45 min
  FAIL_INFLUENCE: 5,        // influencia que pierdes si no cumples a tiempo

  LEVELS: [[80, 'Ilustre'], [50, 'Respetado'], [20, 'Conocido'], [0, 'Desconocido']],
  level: inf => Missions.LEVELS.find(([min]) => inf >= min)[1],
  bonus: inf => Math.floor(inf) / 1000,                    // 100 de influencia = precios un 10 % mejores

  // distancia entre dos ciudades en km (de puerto a puerto, en línea recta; 1 u = 10 m)
  km(a, b) { return Math.hypot(a.port[0] - b.port[0], a.port[1] - b.port[1]) / 100; },
  // plazos en minutos reales (el viaje dura 1-3 min): transportar 10-20 min; llevar 20-40 min,
  // porque antes hay que ir a comprarlo
  transportMin: km => Math.round(Math.min(20, 10 + km / 7.5)),
  deliverMin: km => Math.round(Math.min(40, 20 + km / 3.75)),

  // genera un encargo de la ciudad c (now: hora en ms; rng: generador con semilla)
  make(c, cities, now, id, r) {
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const others = cities.filter(o => o !== c && o.port);
    if (r() < 0.5 && (c.needs || []).length) {
      const good = pick(c.needs), qty = 5 + Math.floor(r() * 4) * 5;               // 5, 10, 15 o 20
      const src = others.filter(o => (o.produce || []).includes(good));
      const far = src.length ? Math.max(...src.map(o => Missions.km(c, o))) : 40;
      const mins = Missions.deliverMin(far);
      return { id, type: 'deliver', from: c.id, to: c.id, good, qty, offered: now, mins, due: 0,
               reward: Math.round(qty * Goods.price(good) * 1.6 + 30), infl: 6 + Math.round(qty / 5) };
    }
    // transporte: a una ciudad que no necesite esa mercancía (así no compensa quedársela y venderla allí)
    const good = pick(c.produce), qty = 5 + Math.floor(r() * 3) * 5;
    const dest = others.filter(o => !(o.needs || []).includes(good)), to = pick(dest.length ? dest : others);
    const km = Missions.km(c, to), mins = Missions.transportMin(km);
    return { id, type: 'transport', from: c.id, to: to.id, good, qty, offered: now, mins, due: 0,
             reward: Math.round(40 + 2 * qty + 15 * km / 10), infl: 5 + Math.round(qty / 5) };
  },

  // repone los encargos de cada ciudad (quita los caducados y completa hasta OFFERS_PER_CITY); se
  // llama al cambiar de «turno» de 15 min (state.offerSlot)
  refresh(state, cities, now) {
    const slot = Math.floor(now / (Missions.SLOT_MIN * MIN));
    for (const c of cities) {
      const list = (state.offers[c.id] || []).filter(m => now - m.offered < Missions.OFFER_MIN * MIN);
      const r = Noise.rng(slot * 7919 + [...c.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 17));
      while (list.length < Missions.OFFERS_PER_CITY) list.push(Missions.make(c, cities, now, state.nextMissionId++, r));
      state.offers[c.id] = list;
    }
    state.offerSlot = slot;
  },
  slot: now => Math.floor(now / (Missions.SLOT_MIN * MIN)),

  // «12 min», «1 h 5 min», «menos de 1 min»
  timeText(ms) {
    const m = Math.ceil(ms / MIN);
    if (m <= 1) return ms <= 0 ? 'se acabó el plazo' : 'menos de 1 min';
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
  },

  // texto de una misión
  text(m, cityName) {
    const g = Goods.name(m.good).toLowerCase();
    return m.type === 'deliver' ? `Llevar ${m.qty} de ${g} a ${cityName(m.to)}` : `Transportar ${m.qty} de ${g} de ${cityName(m.from)} a ${cityName(m.to)}`;
  },
};
