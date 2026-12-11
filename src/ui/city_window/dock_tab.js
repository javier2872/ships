// Pestaña Dársena: tu barco, el estado del casco y su reparación con madera y monedas, y la
// tripulación: la cara y la moral de cada marinero, el capitán (se elige entre 3 candidatos según
// su experiencia), contratar y despedir, y la paga. La madera sale primero de tu bodega, después
// de tu almacén en esta ciudad y, si falta, del mercado (solo si la ciudad produce madera).
// La lógica está en game/state_hull.js, game/state_crew.js y game/crew.js.
import { BALANCE as B } from '../../game/balance.js';
import { Crew } from '../../game/crew.js';
import { iconImg as ic, goodImg, strengthColor } from '../format.js';
import { faceSVG, MOOD_COLOR } from '../faces.js';
import { PortTab } from './port_tab.js';

const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const pct = x => Math.round(x * 100);
const plural = (n, one) => (n === 1 ? one : one.replace(/o$/, 'os').replace(/e$/, 'es'));

// ficha del marinero: su frase, los datos en corto y el aviso en rojo
const sailorCard = (m, t) =>
  `<div class="sailorCard">${faceSVG(m.look, Crew.mood(m.morale), 40)}<div><b>${m.name}</b> · moral ${Math.round(m.morale)}/100
    <q>${t.quote}</q><small>${t.facts}</small>${t.warning ? `<small class="warn">${t.warning}</small>` : ''}</div></div>`;

// caras de la tripulación, recuento por ánimo y ficha del marinero elegido
function crewView(w) {
  const s = w.state,
    sel = Math.min(w.sailorSel ?? s.unhappiest(), s.crew - 1);
  const faces = s.sailors
    .map(
      (m, i) =>
        `<button class="sailor${i === sel ? ' on' : ''}" data-act="sailor" data-i="${i}" aria-label="${m.name}">${faceSVG(m.look, Crew.mood(m.morale))}<small>${m.name}</small></button>`,
    )
    .join('');
  const count = Object.entries(s.moods())
    .filter(([, n]) => n)
    .map(([k, n]) => `<b style="color:${MOOD_COLOR[k]}">${n} ${plural(n, k)}</b>`)
    .join(' · ');
  const m = s.sailors[sel];
  const riot = s.mutinyRisk()
    ? `<p class="hint warn mutiny">¡Peligro de motín! Solo te quedan ${B.CREW_MIN} marineros y están furiosos: si la moral media baja de ${B.MORALE.MUTINY_BELOW}, al llegar a puerto se llevarán la carga, lo de tus almacenes y tus edificios. Si no tienes nada, perderás la partida.</p>`
    : '';
  return `<h3>Tripulación</h3>${riot}<div class="faces">${faces}</div>
    <p class="hint">${count}. Moral media ${Math.round(s.moraleAvg)}${s.moraleAvg < B.MORALE.SLOW_BELOW ? ': reman más despacio' : ''}. Toca a un marinero para ver qué dice.</p>
    ${sailorCard(m, s.talk(sel))}`;
}

// capitán, marineros y paga
function hireView(w) {
  const s = w.state,
    c = s.captain;
  const cap = c
    ? `<div class="row" data-captain>${faceSVG(c.look, 'contento', 30, true)}<span class="nm"><span>${c.name} · ${B.CAPTAINS[c.level].title} ${stars(c.level)}</span><small>${s.voyage ? 'de viaje con tu barco · ' : ''}${c.years} años de mar · sueldo ${B.CAPTAINS[c.level].wage} cada 5 min · casco −${pct(1 - B.CAPTAINS[c.level].hull)} % de daño</small></span>
        <button data-act="captainFire" ${s.voyage ? 'disabled title="Está de viaje con tu barco"' : ''}>Despedir</button></div>`
    : `<div class="row" data-captain>${ic('marinero')}<span class="nm">Sin capitán<small>elige uno según su experiencia</small></span>
        <button data-act="captainPick">Elegir capitán</button></div>`;
  const pay = Object.entries(B.PAY_LEVELS)
    .map(([k, P]) => `<button data-act="pay" data-id="${k}" class="${k === s.payLevel ? 'on' : 'off'}">${P.name}</button>`)
    .join('');
  const payText = { baja: 'menos contentos', normal: 'ni suben ni bajan', generosa: 'más contentos' }[s.payLevel];
  return `<h3>Contratar y despedir</h3>${cap}
    <div class="row" data-crew>${ic('marinero')}<span class="nm">${s.crew} marineros<small>de ${B.CREW_MIN} a ${B.CREW_MAX} · se despide al más descontento</small></span>
      <button data-act="hire" ${s.crew < B.CREW_MAX && s.money >= B.HIRE_COST ? '' : 'disabled'}>Contratar ${ic('moneda')}${B.HIRE_COST}</button>
      <button data-act="fire" ${s.crew > B.CREW_MIN ? '' : 'disabled'}>Despedir</button></div>
    <div class="row" data-pay>${ic('moneda')}<span class="nm">Paga de los marineros<small>${B.PAY_LEVELS[s.payLevel].name.toLowerCase()}: sueldos ${s.wagePerHour} monedas/hora jugando · ${payText}</small></span>
      <span class="payBtns">${pay}</span></div>`;
}

// elegir capitán: los 3 candidatos de la ciudad
function captainPicker(w) {
  const s = w.state;
  const rows = s
    .captainOffers(w.city.id)
    .map(c => {
      const C = B.CAPTAINS[c.level];
      const eff = `La moral baja un ${pct(C.calm)} % más despacio · tope de moral ${C.max}${C.noDesert ? ' · nadie deserta' : ''} · el casco se daña un ${pct(1 - C.hull)} % menos`;
      return `<div class="cand" data-level="${c.level}">${faceSVG(c.look, 'contento', 44, true)}<div class="nm"><span><b>${c.name}</b> · ${C.title} ${stars(c.level)}</span><small>${c.years} años de mar</small><small>${eff}</small></div>
        <div class="buy"><button data-act="captainHire" data-level="${c.level}" ${s.money >= C.hire ? '' : 'disabled'}>Contratar ${ic('moneda')}${C.hire}</button><small>sueldo ${C.wage} cada 5 min</small></div></div>`;
    })
    .join('');
  return `<div class="capPick"><div class="dlg"><div class="dh"><b>Elegir capitán en ${w.city.name}</b><button data-act="captainClose" aria-label="Cerrar">✕</button></div>
    <p class="hint">Cuanta más experiencia, más tranquila tiene a la tripulación, pero cobra más. Los candidatos cambian cada 15 min.</p>${rows}</div></div>`;
}

// frase con los daños según la vida del casco
function damageText(h) {
  if (h >= 100) return 'El casco está perfecto.';
  if (h >= 75) return 'Algunos arañazos y tablas rozadas: nada grave.';
  if (h >= 50) return 'Tablas sueltas en la amura y una vía de agua pequeña.';
  if (h >= 25) return 'Vía de agua: el barco va un 15 % más lento.';
  return 'Vía de agua grande: el barco va un 30 % más lento y puede hundirse.';
}

// acciones de la pestaña (data-act): cada una devuelve el texto que se enseña, o ''
const ACTIONS = {
  repair(s, d, w) {
    const n = s.repair(w.city.id, +d.pts);
    return n ? `Casco reparado: +${n} puntos.` : 'No se ha podido reparar.';
  },
  sailor(s, d, w) {
    w.sailorSel = +d.i;
  },
  hire: s => (s.hire() ? `Has contratado a ${s.sailors[s.crew - 1].name}.` : 'No puedes contratar más marineros.'),
  fire(s, d, w) {
    const name = s.sailors[s.unhappiest()].name;
    w.sailorSel = null;
    return s.fire() ? `Has despedido a ${name}.` : `Necesitas al menos ${B.CREW_MIN} marineros para navegar.`;
  },
  pay(s, d) {
    s.setPay(d.id);
  },
  captainPick(s, d, w) {
    w.captainPick = true;
  },
  captainClose(s, d, w) {
    w.captainPick = false;
  },
  captainHire(s, d, w) {
    w.captainPick = false;
    return s.hireCaptain(w.city.id, +d.level) ? `${s.captain.name} es tu capitán.` : 'No puedes contratar a ese capitán.';
  },
  captainFire(s) {
    const name = s.captain && s.captain.name;
    return s.fireCaptain() ? `Has despedido al capitán ${name}.` : 'No puedes despedir al capitán mientras está de viaje.';
  },
};

export const DockTab = {
  render(w) {
    const s = w.state,
      cid = w.city.id,
      h = Math.ceil(s.hull),
      src = s.woodSources(cid);
    const plan10 = s.repairPlan(cid, B.REPAIR_PER_WOOD),
      planAll = s.repairPlan(cid);
    const costText = p => {
      const wood = p.wood.cargo + p.wood.warehouse + p.wood.buy;
      return `${wood} madera${p.wood.buy ? ` (${p.wood.buy} comprada, ${p.buyCost} monedas)` : ''} + ${p.labor} monedas de mano de obra`;
    };
    const row = (p, label, n) =>
      `<div class="row" data-repair="${n}">${goodImg('madera')}<span class="nm">${label}<small>${p.points ? costText(p) : p.why}</small></span>
        <button data-act="repair" data-pts="${p.points}" ${p.ok ? '' : 'disabled'}>Reparar ${p.ok ? `${ic('moneda')}${p.cost}` : ''}</button></div>`;
    return `<div class="port dock">
      <section class="ship"><canvas class="shipPic"></canvas>
        <h3>Estado del casco</h3>
        <div class="hullBar"><div class="track"><div class="fill" style="width:${h}%;background:${strengthColor(h / 100)}"></div></div><b>${h}/100</b></div>
        <p class="hint">${damageText(h)}</p>${crewView(w)}</section>
      <section class="crewArms">${hireView(w)}
        <h3>Reparar en la dársena</h3>
        ${row(plan10, `Reparar ${Math.min(B.REPAIR_PER_WOOD, s.hullMissing)} puntos`, 10)}
        ${row(planAll, `Reparar todo (${s.hullMissing} puntos)`, 'all')}
        <h3>Madera para la reparación</h3>
        <div class="row">${goodImg('madera')}<span class="nm">En tu bodega: ${src.cargo}<small>se usa primero</small></span></div>
        <div class="row">${goodImg('madera')}<span class="nm">En tu almacén de ${w.city.name}: ${src.warehouse}<small>después</small></span></div>
        <div class="row">${goodImg('madera')}<span class="nm">${src.sells ? `En el mercado: ${src.market}` : 'El mercado no vende madera'}<small>${src.sells ? 'si falta, se compra' : 'la madera se compra en Berito'}</small></span></div>
        <p class="hint">Cada madera repara ${B.REPAIR_PER_WOOD} puntos; la mano de obra cuesta ${B.REPAIR_COINS * 10} monedas por cada ${B.REPAIR_PER_WOOD}.</p>
      </section></div>${w.captainPick ? captainPicker(w) : ''}`;
  },
  after: (body, w) => PortTab.after(body, w),
  act(act, d, w) {
    const fn = ACTIONS[act];
    return fn ? fn(w.state, d, w) || '' : '';
  },
};
