// Misiones (encargos de las ciudades) e influencia.
//  - «deliver»: la ciudad necesita una mercancía; llévale N unidades antes de que acabe el plazo (minutos reales).
//  - «transport»: la ciudad te da N unidades de lo que produce para llevarlas a otra ciudad.
// Al cumplirlas ganas monedas e influencia; si se pasa el plazo pierdes influencia y, en los
// transportes, la ciudad recupera su cargamento y te cobra lo que falte (a su precio base).
// La influencia (0-100) mejora tus precios en esa ciudad (hasta un 10 %) y también sube un poco
// al venderle lo que necesita. Aquí se generan los encargos y sus textos; aceptar, entregar y
// vencer están en game/state_missions.js. Los números, en game/balance.js.
import { Goods } from '../data/goods.js';
import { Noise } from '../core/noise.js';
import { BALANCE as B } from './balance.js';

const MIN = 60000; // un minuto en milisegundos

export const Missions = {
  MAX_ACTIVE: B.MAX_ACTIVE,
  LEVELS: B.LEVELS,
  level: inf => B.LEVELS.find(([min]) => inf >= min)[1],
  bonus: inf => Math.floor(inf) * B.INFLUENCE_BONUS, // 100 de influencia = precios un 15 % mejores
  // deuda si falla un transporte: la carga a TRANSPORT_DEBT_K × precio base (0 en los encargos de llevar)
  debt: m => (m.type === 'transport' ? Math.round(m.qty * Goods.price(m.good) * B.TRANSPORT_DEBT_K) : 0),

  // distancia entre dos ciudades en km (de puerto a puerto, en línea recta; 1 u = 10 m)
  km(a, b) {
    return Math.hypot(a.port[0] - b.port[0], a.port[1] - b.port[1]) / 100;
  },
  // plazos en minutos reales (el viaje dura 1-3 min): transportar 10-20 min; llevar 20-40 min,
  // porque antes hay que ir a comprarlo
  transportMin: km => {
    const [a, k, max] = B.TRANSPORT_MIN;
    return Math.round(Math.min(max, a + km / k));
  },
  deliverMin: km => {
    const [a, k, max] = B.DELIVER_MIN;
    return Math.round(Math.min(max, a + km / k));
  },

  // genera un encargo de la ciudad c (now: hora en ms; rng: generador con semilla)
  make(c, cities, now, id, r) {
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const others = cities.filter(o => o !== c && o.port);
    if (r() < 0.5 && (c.needs || []).length) {
      const good = pick(c.needs),
        qty = Math.max(5, Math.round(((5 + Math.floor(r() * 4) * 5) * (B.NEEDS_BY_SIZE[c.size] || 1)) / 5) * 5); // 5-20, más en las ciudades grandes
      const src = others.filter(o => (o.produce || []).includes(good));
      const far = src.length ? Math.max(...src.map(o => Missions.km(c, o))) : 40;
      const mins = Missions.deliverMin(far);
      return {
        id,
        type: 'deliver',
        from: c.id,
        to: c.id,
        good,
        qty,
        offered: now,
        mins,
        due: 0,
        reward: Math.round(qty * Goods.price(good) * B.DELIVER_REWARD[0] + B.DELIVER_REWARD[1]),
        infl: 6 + Math.round(qty / 5),
      };
    }
    // transporte: a una ciudad que no necesite esa mercancía (así no compensa quedársela y venderla allí)
    const good = pick(c.produce),
      qty = 5 + Math.floor(r() * 3) * 5;
    const dest = others.filter(o => !(o.needs || []).includes(good)),
      to = pick(dest.length ? dest : others);
    const km = Missions.km(c, to),
      mins = Missions.transportMin(km);
    return {
      id,
      type: 'transport',
      from: c.id,
      to: to.id,
      good,
      qty,
      offered: now,
      mins,
      due: 0,
      reward: Math.round(B.TRANSPORT_REWARD[0] + B.TRANSPORT_REWARD[1] * qty + (B.TRANSPORT_REWARD[2] * km) / 10),
      infl: 5 + Math.round(qty / 5),
    };
  },

  // repone los encargos de cada ciudad (quita los caducados y completa hasta OFFERS_PER_CITY); se
  // llama al cambiar de «turno» de SLOT_MIN minutos (state.offerSlot)
  refresh(state, cities, now) {
    const slot = Missions.slot(now);
    for (const c of cities) {
      const list = (state.offers[c.id] || []).filter(m => now - m.offered < B.OFFER_MIN * MIN);
      const r = Noise.rng(slot * 7919 + [...c.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 17));
      while (list.length < B.OFFERS_PER_CITY) list.push(Missions.make(c, cities, now, state.nextMissionId++, r));
      state.offers[c.id] = list;
    }
    state.offerSlot = slot;
  },
  slot: now => Math.floor(now / (B.SLOT_MIN * MIN)),

  // «12 min», «1 h 5 min», «menos de 1 min»
  timeText(ms) {
    const m = Math.ceil(ms / MIN);
    if (m <= 1) return ms <= 0 ? 'se acabó el plazo' : 'menos de 1 min';
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
  },

  // texto de una misión
  text(m, cityName) {
    const g = Goods.name(m.good).toLowerCase();
    return m.type === 'deliver'
      ? `Llevar ${m.qty} de ${g} a ${cityName(m.to)}`
      : `Transportar ${m.qty} de ${g} de ${cityName(m.from)} a ${cityName(m.to)}`;
  },
};
