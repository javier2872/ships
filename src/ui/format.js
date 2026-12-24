// Piezas de texto e iconos que repite la interfaz: imágenes de mercancías e iconos, la moneda,
// decimales con coma, el tiempo que le queda a una misión (en naranja si queda poco), la hora y
// por qué está parado un edificio. Así todas las pantallas lo muestran igual.
import { Goods } from '../data/goods.js';
import { Icons } from './icons.js';
import { NEWS_LABEL } from '../game/news.js';
import { Missions } from '../game/missions.js';
import { BALANCE } from '../game/balance.js';

export const goodImg = (id, alt = '') => `<img src="${Goods.dataURL(id)}" alt="${alt}">`; // icono de mercancía
export const iconImg = id => `<img src="${Icons.dataURL(id)}" alt="">`; // moneda, marinero, armas…
export const coin = (cls = '') => `<img${cls ? ` class="${cls}"` : ''} src="${Icons.dataURL('moneda')}" alt="">`;
// candado pequeño (carga bloqueada de una misión), en SVG para que se vea igual en todos los móviles
export const lock = `<svg class="lock" viewBox="0 0 12 14" aria-label="bloqueado"><path d="M3 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="#5a3518" stroke-width="1.6"/><rect x="1" y="6" width="10" height="7.5" rx="1.5" fill="#b8862b" stroke="#5a3518" stroke-width="1"/></svg>`;
// de quién es la carga bloqueada de id: «del encargo de Aco» (los transportes que la llevan en este barco)
export const lockedOwner = (s, id) => {
  const from = [...new Set(s.active.filter(m => m.type === 'transport' && m.good === id && s.carries(m)).map(m => s.cityName(m.from)))];
  return from.length ? `del encargo de ${from.join(' y ')}` : 'de misión';
};
// lo que tienes de una mercancía, con lo bloqueado por misiones: «Tienes 20 · 🔒5 del encargo de Aco»
// (la carga de un transporte es de la ciudad que te la dio; la de un encargo de llevar es tuya)
export const held = (s, id, label = 'Tienes') => {
  if (s.voyage) return ''; // el barco no está: no se enseña su carga
  const k = s.locked(id);
  return `${label} ${s.have(id)}${k ? ` · ${lock}${Math.min(k, s.have(id))} ${lockedOwner(s, id)}` : ''}`;
};
// con el barco de viaje con el capitán, su carga no está en la ciudad: aviso en lugar de la bodega
// («Tu barco está de viaje con el capitán Mattan hacia Sidón (llega en 9 min): su carga no está aquí.»)
export const shipAway = s => {
  const v = s.voyage;
  if (!v) return '';
  const cap = s.captain ? ` ${escapeHTML(s.captain.name)}` : '';
  const left = Math.max(0, Math.ceil((v.end - s.t) / 60000));
  return `<p class="hint away">Tu barco está de viaje con el capitán${cap} hacia ${escapeHTML(s.cityName(v.to))} (llega en ${left} min): su carga no está aquí.</p>`;
};
// en la cabecera y en las listas: «Bodega 12/40» o «Barco: de viaje hacia Sidón»
export const holdText = (s, cap) =>
  s.voyage ? `Barco: de viaje hacia ${escapeHTML(s.cityName(s.voyage.to))}` : `Bodega ${decimal(s.cargoUsed)}/${cap}`;
// monedas, en rojo si hay deuda
export const money = m => `<span class="${m < 0 ? 'debt' : ''}">${m < 0 ? '−' + -m : m}</span>`;
// texto seguro dentro de HTML (para todo lo que venga de la partida guardada o de los datos)
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// icono de las flechas de fuego (Astillero, bodega): el mismo arco de las Flechas con la flecha en
// llamas, como el botón de combate
export const fireArrowIcon = `<svg class="uw" viewBox="0 0 32 32" aria-hidden="true">${'<path d="M8 3 Q26 16 8 29" fill="none" stroke="#3b2412" stroke-width="3.4"/><path d="M8 3 Q26 16 8 29" fill="none" stroke="#a0703a" stroke-width="1.8"/><path d="M8 3 L8 29" stroke="#e8dcc0" stroke-width="1"/><path d="M4 16 H24" stroke="#3b2412" stroke-width="1.6"/><path d="M22 16 Q27 6 30 13 Q31 18 26 19 Q23 19 22 16 Z" fill="#e0722a"/><path d="M24 15 Q27 10 28.5 13.5 Q29 16 26.5 16.5 Z" fill="#f6c24a"/>'}</svg>`;

export const escapeHTML = v => String(v).replace(/[&<>"']/g, ch => ESC[ch]);
export const decimal = x => String(x).replace('.', ','); // 5.9 → «5,9»

// tiempo que le queda a una misión: { text: «13 min» o «¡2 min!», late: queda poco }
export function timeLeft(ms) {
  const late = ms < BALANCE.LATE_MS,
    t = Missions.timeText(ms);
  return { late, text: late ? `¡${t}!` : t };
}
// tamaño de una ciudad con sus puntos: «Villa · 120/350» (o solo «Metrópolis»); g = state.cityInfo
export const sizeText = g => (g.next ? `${g.name} · ${g.points}/${g.next.at}` : g.name);
// cuánto hace, en tiempo de la partida (que se para con el juego cerrado): «hace 12 min»
export const ago = ms => {
  const min = Math.floor(Math.max(0, ms) / 60000);
  if (min < 1) return 'ahora';
  return min < 60 ? `hace ${min} min` : `hace ${Math.floor(min / 60)} h ${min % 60 ? (min % 60) + ' min' : ''}`.trim();
};

// por qué está parado un edificio (lastReport de la partida), o '' si produce
export function stopReason(r) {
  if (!r) return '';
  if (r.short.length) return `parado: falta ${r.short.map(i => Goods.name(i).toLowerCase()).join(' y ')}`;
  return r.full ? 'parado: almacén lleno' : r.broke ? 'parado: sin monedas' : '';
}

// color de una barra (fuerza de los remeros, casco): oliva (llena) -> bronce -> óxido rojizo (vacía)
const STRENGTH = [
  [154, 51, 36], // óxido rojizo
  [154, 122, 62], // bronce
  [95, 112, 52], // oliva
];
export function strengthColor(e) {
  const t = Math.min(1, Math.max(0, e)) * 2,
    i = Math.min(1, Math.floor(t)),
    k = t - i;
  const [a, b] = [STRENGTH[i], STRENGTH[i + 1]];
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
}

// etiqueta corta de una noticia que mueve un precio: «▲ ×1,8 · 23 min» (sube) o «▼ ×0,6 · 12 min» (baja);
// el nombre de la noticia sale arriba, en las líneas de noticias (y en el título de la etiqueta)
export function newsTag(n, now) {
  const up = n.k > 1;
  return `<b class="nw ${up ? 'up' : 'down'}" title="${NEWS_LABEL[n.kind]}">${up ? '▲' : '▼'} ×${decimal(n.k)} · ${Missions.timeText(n.end - now)}</b>`;
}
// icono de las noticias: un rollo de papiro
export const NEWS_ICON =
  '<svg class="papiro" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" fill="#efe0b8" stroke="#5a3d1e" stroke-width="1.2"/><ellipse cx="5" cy="12" rx="2.2" ry="7" fill="#d8c48e" stroke="#5a3d1e" stroke-width="1.2"/><ellipse cx="19" cy="12" rx="2.2" ry="7" fill="#d8c48e" stroke="#5a3d1e" stroke-width="1.2"/><path d="M9 9 H16 M9 12 H16 M9 15 H14" stroke="#7a5a2e" stroke-width="1"/></svg>';

// ---------------------------------------------------------------- asedios (game/state_siege.js)
// «Trirreme griega» → «trirremes griegas»; «Gran hemiolia» → «grandes hemiolias»; «Lembos» → «lembos»
const plural = name =>
  name
    .toLowerCase()
    .split(' ')
    .map(w => (w === 'gran' ? 'grandes' : w.endsWith('s') ? w : w + 's'))
    .join(' ');
// el asedio de ahora en una línea para las noticias: { city, text, tag } o null
export function siegeLine(state) {
  const g = state.siege;
  if (!g) return null;
  const left = Math.max(1, Math.ceil(((state.siegeArrived ? g.end : g.arrive) - state.t) / 60000));
  return {
    city: g.city,
    text: `<b>¡${siegeWho(g)} atacan ${state.cityName(g.city)}!</b>`,
    tag: state.siegeArrived ? `sitiada · asaltan en ${left} min` : `llegan en ${left} min`,
  };
}
// con artículo, para empezar una frase: «Los piratas» / «Las trirremes griegas»
export function siegeThe(g) {
  return g.faction === 'griegos' ? 'Las trirremes griegas' : 'Los piratas';
}
// quién ataca: «Piratas» o «Trirremes griegas»
export function siegeWho(g) {
  return g.faction === 'griegos' ? 'Trirremes griegas' : 'Piratas';
}
// el aviso de un asedio nuevo: qué barcos, cuándo llegan y la defensa que tiene la ciudad
export function siegeNews(g, state) {
  const n = {};
  for (const x of g.ships) n[x.type] = (n[x.type] || 0) + 1;
  const fleet = Object.entries(n)
    .map(([t, k]) => `${k} ${k > 1 ? plural(BALANCE.PIRATES.TYPES[t].name) : BALANCE.PIRATES.TYPES[t].name.toLowerCase()}`)
    .join(' y ');
  const mins = Math.max(1, Math.ceil((g.arrive - state.t) / 60000));
  return `${fleet} llegan en ${mins} min. Llévale armas y comida (pestaña Defensa) o ve a hundirlos frente al puerto.`;
}
