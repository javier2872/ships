// Pestaña Defensa: prepara la ciudad para aguantar un asedio (game/state_defense.js).
//  - Armero: le dejas metal (hierro o cobre) y madera o cuero y él hace las armas de la ciudad.
//  - Granero: le dejas comida; cada unidad es una ración.
//  - Murallas, torre y guarnición: se construyen una vez.
// No te pagan: si la ciudad gana un asedio, te dará influencia según lo que le llevaste.
import { Goods } from '../../data/goods.js';
import { BALANCE } from '../../game/balance.js';
import { coin, decimal, goodImg as gi, siegeWho } from '../format.js';
import { matsText, priceText } from './dock_tab.js';

const D = BALANCE.DEFENSE;
const pct = x => `${Math.round(x * 100)} %`;

// iconos de las obras (SVG de 26×26, en el color de la piedra y la madera)
const WORK_ICONS = {
  // arsenal: escudo redondo de bronce con dos lanzas cruzadas detrás y una espada delante
  arsenal:
    '<svg class="ic" viewBox="0 0 26 26" width="26" height="26" aria-hidden="true"><path d="M3 23L22 4M23 23L4 4" stroke="#6b4422" stroke-width="1.6"/><path d="M22 4l1.8-2.6-.8 3.1zM4 4L2.2 1.4l.8 3.1z" fill="#9aa1a6" stroke="#4a4f55" stroke-width=".8"/><circle cx="13" cy="14" r="7.2" fill="#c9963e" stroke="#5a3518" stroke-width="1.2"/><circle cx="13" cy="14" r="4.6" fill="none" stroke="#8a5f22" stroke-width=".8"/><path d="M13 5.5v13.5" stroke="#cfd5d9" stroke-width="2" stroke-linecap="round"/><path d="M13 5.5v13.5" stroke="#4a4f55" stroke-width=".5"/><path d="M10 19.5h6M13 19.5v3.5" stroke="#5a3518" stroke-width="1.6" stroke-linecap="round"/></svg>',
  muralla:
    '<svg class="ic" viewBox="0 0 26 26" width="26" height="26" aria-hidden="true"><path d="M2 24V9h4v3h3V9h4v3h3V9h4v3h4V9h0v15z" fill="#c9b38a" stroke="#5a3518" stroke-width="1.2"/><path d="M2 17h22M8 17v7M15 17v7M5 20.5h3M11 20.5h4M18 20.5h4" stroke="#5a3518" stroke-width=".8"/></svg>',
  torre:
    '<svg class="ic" viewBox="0 0 26 26" width="26" height="26" aria-hidden="true"><path d="M7 24V9H5V3h3v2h3V3h4v2h3V3h3v6h-2v15z" fill="#c9b38a" stroke="#5a3518" stroke-width="1.2"/><path d="M11 24v-5a2 2 0 0 1 4 0v5M11 11h4v3h-4z" fill="#5a3518"/></svg>',
  guarnicion:
    '<svg class="ic" viewBox="0 0 26 26" width="26" height="26" aria-hidden="true"><path d="M19 2v22" stroke="#6b4422" stroke-width="1.6"/><path d="M19 1l2.5 5h-5z" fill="#9aa1a6" stroke="#4a4f55" stroke-width=".8"/><path d="M5 13a6 6 0 0 1 12 0v2H5z" fill="#c9963e" stroke="#5a3518" stroke-width="1.1"/><path d="M11 7v-3M8 15v5h6v-5" stroke="#5a3518" stroke-width="1.1" fill="#c98a4a"/></svg>',
};

// barra «tiene / quiere» con la parte tuya marcada
function stockBar(have, goal, mine) {
  const full = Math.min(1, have / goal),
    width = x => `${(x * 100).toFixed(1)}%`;
  return `<i class="bar def"><em class="city" style="width:${width(full)}"></em><em class="mine" style="width:${width(full * mine)}"></em></i>`;
}
// una fila por mercancía que acepta el armero o el granero
function giveRow(s, c, id) {
  const want = s.defenseWant(c.id, id),
    have = s.defenseHave(c.id, id),
    n = Math.min(want, have);
  const where = have ? `tienes ${have}` : 'no tienes';
  const left = want ? `le faltan ${want}` : 'no le hace falta más';
  return `<div class="row give" data-give="${id}">${gi(id)}<span class="nm">${Goods.name(id)}<small>${where} · ${left}</small></span>
    <button data-act="give" data-id="${id}" ${n ? '' : 'disabled'}>Entregar ${n || ''}</button></div>`;
}
function armory(s, c, info) {
  const mats = s.defenseOf(c.id).mats;
  const waiting = Object.entries(mats).map(([id, n]) => `${n} ${Goods.name(id).toLowerCase()}`);
  return `<section class="armory"><h3>Armero: armas para la ciudad</h3>
    <div class="row stock">${WORK_ICONS.arsenal}<span class="nm">Arsenal · ${Math.floor(info.arms)}/${info.armsGoal} armas
      <small>Tuyas: ${pct(info.armsMine)} · hace ${info.perHour} por hora con 1 de metal y 1 de madera o cuero${waiting.length ? ` · espera: ${waiting.join(', ')}` : ''}</small>
      ${stockBar(info.arms, info.armsGoal, info.armsMine)}</span></div>
    ${[...D.METALS, ...D.HAFTS].map(id => giveRow(s, c, id)).join('')}</section>`;
}
function granary(s, c, info) {
  return `<section class="granary"><h3>Granero: comida para aguantar un asedio</h3>
    <div class="row stock">${gi('trigo')}<span class="nm">Granero · ${Math.floor(info.food)}/${info.foodGoal} raciones
      <small>Tuyas: ${pct(info.foodMine)} · cada unidad es una ración · se estropea un ${decimal(D.FOOD_DECAY_H * 100)} % cada hora</small>
      ${stockBar(info.food, info.foodGoal, info.foodMine)}</span></div>
    ${D.FOOD_GOODS.map(id => giveRow(s, c, id)).join('')}</section>`;
}
// una obra: construida o con su precio
function workRow(s, c, kind) {
  const W = D.WORKS[kind],
    built = s.defenseOf(c.id).works[kind],
    upkeep = W.upkeep ? ` · sueldo ${W.upkeep} monedas/hora` : '';
  if (built)
    return `<div class="row work done" data-work="${kind}">${WORK_ICONS[kind]}<span class="nm">${W.name}<small>Construida · defensa +${W.power}${upkeep}</small></span></div>`;
  const p = s.worksPlan(c.id, kind),
    how = p.ok ? `${W.coins} monedas${p.mats.length ? ' + ' + matsText(p) : ''}` : `${priceText(W.coins, W.goods)} · ${p.why}`;
  return `<div class="row work" data-work="${kind}">${WORK_ICONS[kind]}<span class="nm">${W.name}<small>Defensa +${W.power}${upkeep} · ${how}</small></span>
    <button data-act="work" data-id="${kind}" ${p.ok ? '' : 'disabled'}>Construir ${coin()}${p.cost}</button></div>`;
}

// la fuerza de la defensa de la ciudad contra la de los atacantes; si la sitian, cuándo llegan o
// cuánto les queda (state_siege.js)
function siegeBanner(s, c) {
  const g = s.siege && s.siege.city === c.id ? s.siege : null,
    def = Math.round(s.siegeDefense(c.id));
  if (!g)
    return `<p class="hint siegeOdds">Fuerza de la defensa de ${c.name}: <b>${def}</b> (soldados, arsenal y obras, por lo lleno del granero).</p>`;
  const att = Math.round(s.siegeAttack(g)),
    left = Math.max(1, Math.ceil(((s.siegeArrived ? g.end : g.arrive) - s.t) / 60000));
  const when = s.siegeArrived ? `Sitian la ciudad: asaltan en ${left} min` : `Llegan en ${left} min`;
  return `<p class="hint warn siege"><b>¡${siegeWho(g)} atacan ${c.name}!</b> ${when}. Defensa <b>${def}</b> contra <b>${att}</b> de los atacantes${g.sunk ? ` (has hundido ${g.sunk})` : ''}. Llévale armas y comida o ve a hundirlos frente al puerto.</p>`;
}

export const DefenseTab = {
  render(w) {
    const s = w.state,
      c = w.city,
      info = s.defenseInfo(c.id);
    return `${siegeBanner(s, c)}<p class="hint top">Cuanto más grande es ${c.name}, más armas y comida necesita. No te pagan por lo que dejas: si la ciudad resiste un asedio, te lo agradecerá con influencia según lo que le hayas llevado.</p>
    <div class="build defense">
      <div class="col">${armory(s, c, info)}
        <section class="works"><h3>Murallas y soldados · defensa ${info.power}</h3>${Object.keys(D.WORKS)
          .map(k => workRow(s, c, k))
          .join('')}</section></div>
      <div class="col">${granary(s, c, info)}</div>
    </div>`;
  },
  act(act, d, w) {
    const s = w.state,
      c = w.city;
    if (act === 'give') {
      const n = s.giveDefense(c.id, d.id, Infinity);
      return n ? `Has dejado ${n} de ${Goods.name(d.id).toLowerCase()} para la defensa de ${c.name}.` : 'No puedes dejar nada de eso.';
    }
    if (act === 'work') return s.buildWork(c.id, d.id) ? `${D.WORKS[d.id].name} construida en ${c.name}.` : 'No se ha podido construir.';
    return '';
  },
};
