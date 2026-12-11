// Tripulación: cada marinero con su nombre, su cara, su moral y lo que le afecta; y los capitanes
// que se pueden contratar en cada ciudad. Solo datos y cálculos (sin interfaz); la partida los usa
// en game/state_crew.js. Los números, en game/balance.js (MORALE, PAY_LEVELS, CAPTAINS).
//
// Moral de un marinero (0-100), cada paso de tiempo jugando:
//   - en el mar, tras MORALE.SEA_FREE_MIN minutos seguidos, baja SEA_DROP_PER_MIN por minuto;
//     atracado, sube PORT_RECOVER_PER_MIN por minuto;
//   - la paga la sube o la baja un poco cada hora (PAY_LEVELS.*.moralePerHour); una paga sin
//     cobrar la baja UNPAID de golpe;
//   - el capitán frena las bajadas (calm) y marca el tope (max); por encima del tope la moral baja
//     poco a poco (OVER_TOP_PER_MIN). Sin capitán el tope es 100.
// Cada marinero tiene su sensibilidad (sens.cap, sens.sea, sens.pay entre 0,5 y 2).
import { Noise } from '../core/noise.js';
import { BALANCE as B } from './balance.js';

const M = B.MORALE;

// nombres fenicios (de inscripciones de Tiro, Sidón, Biblos y Cartago)
const NAMES = [
  'Abdmelqart',
  'Bodashtart',
  'Hiram',
  'Magón',
  'Eshmunazar',
  'Baalyaton',
  'Gerashtart',
  'Azemilk',
  'Yehawmilk',
  'Milkpilles',
  'Bodmelqart',
  'Abibaal',
  'Ahiram',
  'Ittobaal',
  'Abdeshmun',
  'Baalshillek',
  'Shipitbaal',
  'Elibaal',
  'Yatonbaal',
  'Adonibaal',
  'Himilk',
  'Hannón',
  'Asdrúbal',
  'Amílcar',
  'Bomílcar',
  'Gisgón',
  'Abdosir',
  'Batnoam',
  'Zakarbaal',
  'Mattan',
  'Pumayyaton',
  'Baalazor',
];
const CAPTAIN_NAMES = ['Abibaal', 'Hannón', 'Ahiram', 'Mattan', 'Himilk', 'Gisgón', 'Bodashtart', 'Ittobaal', 'Zakarbaal', 'Adonibaal'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// sensibilidad al azar entre SENS[0] y SENS[1], repartida en escala logarítmica (1 en el medio)
const sens = r => +(M.SENS[0] * Math.pow(M.SENS[1] / M.SENS[0], r())).toFixed(2);

export const Crew = {
  NAMES,

  // marinero nuevo con la semilla seq (nombre que no se repita si se puede)
  sailor(seq, taken = []) {
    const r = Noise.rng(seq * 7919 + 17);
    const free = NAMES.filter(n => !taken.includes(n)),
      pool = free.length ? free : NAMES;
    return {
      name: pool[Math.floor(r() * pool.length)],
      look: Math.floor(r() * 1e6), // cara: piel, pelo, barba y gorro
      morale: M.START,
      sens: { cap: sens(r), sea: sens(r), pay: sens(r) },
    };
  },

  // estado de ánimo para la cara y los textos
  mood(morale) {
    return M.MOODS.find(([min]) => morale >= min)[1];
  },

  // cuánto le calma el capitán de nivel lvl (0..MAX_CALM)
  calm(s, lvl) {
    return Math.min(M.MAX_CALM, B.CAPTAINS[lvl].calm * s.sens.cap);
  },

  // pasan d segundos jugando. ctx = { atSea, seaS (segundos seguidos en el mar), pay, lvl }
  step(s, d, ctx) {
    const top = B.CAPTAINS[ctx.lvl].max,
      keep = 1 - this.calm(s, ctx.lvl); // parte de cada bajada que se nota
    let dm = 0;
    if (ctx.atSea) {
      const over = Math.min(d, Math.max(0, ctx.seaS - M.SEA_FREE_MIN * 60)); // segundos de este paso tras los libres
      dm -= ((M.SEA_DROP_PER_MIN * over) / 60) * s.sens.sea * keep;
    } else dm += (M.PORT_RECOVER_PER_MIN * d) / 60;
    const ph = B.PAY_LEVELS[ctx.pay].moralePerHour * s.sens.pay;
    dm += ((ph < 0 ? ph * keep : ph) * d) / 3600;
    // la subida no pasa del tope; la bajada sí puede dejarla bajo él
    if (dm > 0) s.morale = Math.max(s.morale, Math.min(top, s.morale + dm));
    else s.morale = clamp(s.morale + dm, 0, 100);
    // por encima del tope del capitán (un capitán poco experto recién contratado): baja poco a poco
    if (s.morale > top) s.morale = Math.max(top, s.morale - (M.OVER_TOP_PER_MIN * d) / 60);
  },

  // una paga sin cobrar
  unpaid(s, lvl) {
    s.morale = clamp(s.morale - M.UNPAID * s.sens.pay * (1 - this.calm(s, lvl)), 0, 100);
  },

  // por qué está así (frase para la ficha del marinero). st = la partida
  reasons(s, st) {
    const out = [],
      seaMin = Math.floor(st.seaS / 60),
      lvl = st.captainLevel;
    if (st.atSea) out.push(seaMin >= M.SEA_FREE_MIN ? `lleva ${seaMin} min en el mar sin pisar puerto` : 'acaba de salir a navegar');
    else out.push('descansa en el puerto');
    if (st.unpaidCount) out.push(`no cobra desde hace ${st.unpaidCount} ${st.unpaidCount === 1 ? 'paga' : 'pagas'}`);
    else if (st.payLevel === 'baja') out.push('la paga es baja');
    else if (st.payLevel === 'generosa') out.push('la paga es generosa');
    const c = this.calm(s, lvl);
    if (!lvl) out.push('no hay capitán que le calme');
    else
      out.push(
        `el capitán (${B.CAPTAINS[lvl].title.toLowerCase()}) ${c >= 0.5 ? 'le calma mucho' : c >= 0.25 ? 'le calma' : 'apenas le calma'}`,
      );
    const big = Object.entries(s.sens).sort((a, b) => b[1] - a[1])[0];
    const care = {
      cap: lvl ? 'confía mucho en el capitán' : 'un buen capitán le calmaría mucho',
      sea: 'lleva mal pasar mucho tiempo en el mar',
      pay: 'le importa mucho la paga',
    };
    let text = out.join(', ').replace(/, ([^,]*)$/, ' y $1');
    text = text[0].toUpperCase() + text.slice(1) + '.';
    if (big[1] >= 1.4) text += ` ${care[big[0]][0].toUpperCase()}${care[big[0]].slice(1)}.`;
    text += this.warning(s, lvl);
    return text;
  },

  // aviso al final de la ficha: tope del capitán, se va o puede desertar
  warning(s, lvl) {
    const top = B.CAPTAINS[lvl].max;
    let w = s.morale > top ? ` Con este capitán su moral irá bajando hasta ${top}.` : '';
    if (s.morale <= 0) w += ' Se irá de la tripulación en cuanto pise puerto.';
    else if (s.morale < M.DESERT_BELOW && !B.CAPTAINS[lvl].noDesert) w += ' Puede desertar en el próximo puerto.';
    return w;
  },

  // los 3 capitanes que se ofrecen en una ciudad (uno de cada nivel; cambian con slot)
  captains(cityId, slot) {
    let h = slot * 131;
    for (const ch of cityId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const r = Noise.rng(h);
    const names = [...CAPTAIN_NAMES];
    return [1, 2, 3].map(level => {
      const C = B.CAPTAINS[level],
        name = names.splice(Math.floor(r() * names.length), 1)[0];
      return { name, level, years: C.years[0] + Math.floor(r() * (C.years[1] - C.years[0] + 1)), look: Math.floor(r() * 1e6) };
    });
  },
};
