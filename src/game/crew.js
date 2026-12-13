// Tripulación: cada marinero con su nombre, su cara, su moral y lo que le afecta; y los capitanes
// que se pueden contratar en cada ciudad. Solo datos y cálculos (sin interfaz); la partida los usa
// en game/state_crew.js. Los números, en game/balance.js (MORALE, PAY_LEVELS, CAPTAINS).
//
// Moral de un marinero (0-100, y hasta 120 «entusiasmado»: MORALE.ELATED), cada paso de tiempo jugando:
//   - en el mar, tras MORALE.SEA_FREE_MIN minutos seguidos, baja SEA_DROP_PER_MIN por minuto;
//     atracado, sube PORT_RECOVER_PER_MIN por minuto;
//   - la paga la sube o la baja un poco cada hora (PAY_LEVELS.*.moralePerHour); una paga sin
//     cobrar la baja UNPAID de golpe;
//   - remando, tras ROW_FREE_S segundos seguidos, baja ROW_DROP_PER_MIN por minuto × ritmo²;
//     agotarse (fuerza a 0) quita EXHAUSTED_DROP de golpe;
//   - el capitán frena las bajadas (calm) y marca el tope (max); por encima del tope la moral baja
//     poco a poco (OVER_TOP_PER_MIN). Sin capitán el tope es 100.
// Cada marinero tiene su sensibilidad (sens.cap, sens.sea, sens.pay, sens.row entre 0,5 y 2).
import { Noise } from '../core/noise.js';
import { BALANCE as B } from './balance.js';
import { SAYINGS } from './sayings.js';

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
      sens: { cap: sens(r), sea: sens(r), pay: sens(r), row: sens(r) },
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

  // pasan d segundos jugando. ctx = { atSea, seaS (segundos seguidos en el mar), pay, lvl,
  // rowing, rowS (segundos seguidos remando), pace (ritmo) }
  step(s, d, ctx) {
    const top = ctx.top ?? B.CAPTAINS[ctx.lvl].max,
      keep = 1 - this.calm(s, ctx.lvl); // parte de cada bajada que se nota
    let dm = 0;
    if (ctx.atSea) {
      const over = Math.min(d, Math.max(0, ctx.seaS - M.SEA_FREE_MIN * 60)); // segundos de este paso tras los libres
      dm -= ((M.SEA_DROP_PER_MIN * over) / 60) * s.sens.sea * keep;
    } else dm += (M.PORT_RECOVER_PER_MIN * d) / 60;
    if (ctx.rowing) {
      const over = Math.min(d, Math.max(0, ctx.rowS - M.ROW_FREE_S)); // segundos de este paso tras los libres
      dm -= ((M.ROW_DROP_PER_MIN * over) / 60) * ctx.pace * ctx.pace * (s.sens.row ?? 1) * keep;
    }
    const ph = B.PAY_LEVELS[ctx.pay].moralePerHour * s.sens.pay;
    dm += ((ph < 0 ? ph * keep : ph) * d) / 3600;
    // la subida no pasa del tope; la bajada sí puede dejarla bajo él
    if (dm > 0) s.morale = Math.max(s.morale, Math.min(top, s.morale + dm));
    else s.morale = clamp(s.morale + dm, 0, M.ELATED.MAX);
    // por encima del tope del capitán (un capitán poco experto recién contratado): baja poco a poco
    if (s.morale > top) s.morale = Math.max(top, s.morale - (M.OVER_TOP_PER_MIN * d) / 60);
  },

  // quedarse agotados remando: EXHAUSTED_DROP de golpe (× sensibilidad × lo que no frena el capitán)
  exhausted(s, lvl) {
    s.morale = clamp(s.morale - M.EXHAUSTED_DROP * (s.sens.row ?? 1) * (1 - this.calm(s, lvl)), 0, M.ELATED.MAX);
  },
  // una paga sin cobrar
  unpaid(s, lvl) {
    s.morale = clamp(s.morale - M.UNPAID * s.sens.pay * (1 - this.calm(s, lvl)), 0, M.ELATED.MAX);
  },

  // lo que dice el marinero (ficha de la pestaña Tripulación) → { quote, facts, warning }
  //   quote: su frase, según lo que más le pesa y su ánimo (game/sayings.js);
  //   facts: los datos en corto («42 min en el mar · remando sin parar · paga baja · sin capitán»);
  //   warning: aviso en rojo (tope del capitán, se va o puede desertar).
  talk(s, st) {
    const mood = this.mood(s.morale),
      bad = mood === 'triste' || mood === 'furioso';
    const cause = bad ? this.badCause(s, st) : this.goodCause(st);
    const list = SAYINGS[cause][mood] || Object.values(SAYINGS[cause])[0];
    const cap = st.captain ? st.captain.name : 'el capitán';
    return {
      quote: list[s.look % list.length].replaceAll('{cap}', cap),
      facts: this.facts(s, st),
      warning: this.warning(s, st.captainLevel, st.moraleTop).trim(),
    };
  },
  // lo que más le pesa a un marinero triste o furioso
  badCause(s, st) {
    const lvl = st.captainLevel;
    if (st.mutinyRisk()) return 'mutiny';
    if (this.leaving(s, lvl)) return 'leave';
    if (st.unpaidCount) return 'unpaid';
    if (st.rowS > M.ROW_FREE_S) return 'row';
    if (st.atSea && st.seaS >= M.SEA_FREE_MIN * 60) return 'sea';
    if (st.payLevel === 'baja') return 'payLow';
    return ['noCaptain', 'rookie'][lvl] || (st.atSea ? 'sea' : 'payLow');
  },
  // ¿se va (moral 0) o puede desertar (moral baja sin un capitán que lo evite)?
  leaving(s, lvl) {
    return s.morale <= 0 || (s.morale < M.DESERT_BELOW && !B.CAPTAINS[lvl].noDesert);
  },
  // lo que le alegra a un marinero tranquilo o contento
  goodCause(st) {
    if (st.payLevel === 'generosa') return 'payHigh';
    if (st.captainLevel >= 2) return 'goodCaptain';
    return st.atSea ? 'calm' : 'port';
  },
  // los datos en corto, y lo que más le afecta a este marinero si destaca
  facts(s, st) {
    const lvl = st.captainLevel,
      out = [st.atSea ? `${Math.floor(st.seaS / 60)} min en el mar` : 'en el puerto'];
    if (st.rowS > M.ROW_FREE_S) out.push('remando sin parar');
    out.push(st.unpaidCount ? `sin cobrar (${st.unpaidCount} ${st.unpaidCount === 1 ? 'paga' : 'pagas'})` : `paga ${st.payLevel}`);
    out.push(lvl ? `capitán ${B.CAPTAINS[lvl].title.toLowerCase()}` : 'sin capitán');
    const [k, v] = Object.entries(s.sens).sort((a, b) => b[1] - a[1])[0];
    const care = { cap: 'el capitán', sea: 'el tiempo en el mar', pay: 'la paga', row: 'remar' };
    if (v >= 1.4) out.push(`lo que más le pesa: ${care[k]}`);
    return out.join(' · ');
  },

  // aviso al final de la ficha: tope del capitán, se va o puede desertar
  warning(s, lvl, top = B.CAPTAINS[lvl].max) {
    let w = s.morale > top ? ` ${top < 100 ? 'Con este capitán su' : 'Su'} moral irá bajando hasta ${Math.round(top)}.` : '';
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
