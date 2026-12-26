// Pestaña Tripulación: tu gente. La cara y la moral de cada marinero (con lo que dice), el aviso
// de motín, el capitán (se elige entre 3 candidatos según su experiencia), contratar y despedir, y
// la paga. La lógica está en game/state_crew.js y game/crew.js.
import { BALANCE as B } from '../../game/balance.js';
import { Crew } from '../../game/crew.js';
import { iconImg as ic, escapeHTML } from '../format.js';
import { faceSVG, MOOD_COLOR } from '../faces.js';

const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const pct = x => Math.round(x * 100);
const plural = (n, one) => (n === 1 ? one : one.replace(/o$/, 'os').replace(/e$/, 'es'));

// ficha del marinero: su frase, los datos en corto y el aviso en rojo
const sailorCard = (m, t) =>
  `<div class="sailorCard">${faceSVG(m.look, Crew.mood(m.morale), 40)}<div><b>${escapeHTML(m.name)}</b> · moral ${Math.round(m.morale)}/100${m.morale > 100 ? ' <b class="elated">¡entusiasmado!</b>' : ''}
    <q>${escapeHTML(t.quote)}</q><small>${t.facts}</small>${t.warning ? `<small class="warn">${t.warning}</small>` : ''}</div></div>`;

// hasta dónde puede llegar la moral: por encima de 100 con victorias, armas y defensas
function topView(s) {
  const E = B.MORALE.ELATED,
    b = s.moraleBonus;
  const part = (ok, txt, n) => `<span class="${ok ? 'on' : 'off'}">${ok ? '✓' : '·'} ${txt} +${n}</span>`;
  return `<p class="hint topMorale">Moral máxima ${Math.round(s.moraleTop)}: ${part(b.win > 0, 'victoria reciente', Math.round(b.win) || E.WIN)} ${part(b.armed, 'todos con espada y escudo', E.ARMED)} ${part(b.defended, `${E.DEFENDED_MIN} defensas en el barco`, E.DEFENDED)}</p>`;
}

// caras de la tripulación, recuento por ánimo y ficha del marinero elegido
function crewView(w) {
  const s = w.state,
    sel = Math.min(w.sailorSel ?? s.unhappiest(), s.crew - 1);
  const faces = s.sailors
    .map(
      (m, i) =>
        `<button class="sailor${i === sel ? ' on' : ''}${m.morale > 100 ? ' elated' : ''}" data-act="sailor" data-i="${i}" aria-label="${escapeHTML(m.name)}">${faceSVG(m.look, Crew.mood(m.morale))}<small>${escapeHTML(m.name)}</small></button>`,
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
  const short = s.canSail ? '' : `<p class="hint warn">${s.sailBlock}</p>`;
  return `<h3>Tripulación</h3>${short}${riot}<div class="faces">${faces}</div>
    <p class="hint">${count}. Moral media ${Math.round(s.moraleAvg)}${s.moraleAvg < B.MORALE.SLOW_BELOW ? ': reman más despacio' : s.elated ? ': ¡entusiasmados! reman más rápido y luchan mejor' : ''}. Toca a un marinero para ver qué dice.</p>
    ${topView(s)}
    ${sailorCard(m, s.talk(sel))}`;
}

// capitán, marineros y paga
function hireView(w) {
  const s = w.state,
    c = s.captain;
  const cap = c
    ? `<div class="row" data-captain>${faceSVG(c.look, 'contento', 30, true)}<span class="nm"><span>${escapeHTML(c.name)} · ${B.CAPTAINS[c.level].title} ${stars(c.level)}</span><small>${s.voyage ? 'de viaje con tu barco · ' : ''}${c.years} años de mar · sueldo ${B.CAPTAINS[c.level].wage} cada 5 min · casco −${pct(1 - B.CAPTAINS[c.level].hull)} % de daño</small></span>
        <button data-act="captainFire" ${s.voyage ? 'disabled title="Está de viaje con tu barco"' : ''}>Despedir</button></div>`
    : `<div class="row" data-captain>${ic('marinero')}<span class="nm">Sin capitán<small>elige uno según su experiencia</small></span>
        <button data-act="captainPick">Elegir capitán</button></div>`;
  const pay = Object.entries(B.PAY_LEVELS)
    .map(([k, P]) => `<button data-act="pay" data-id="${k}" class="${k === s.payLevel ? 'on' : 'off'}">${P.name}</button>`)
    .join('');
  const payText = { baja: 'menos contentos', normal: 'ni suben ni bajan', generosa: 'más contentos' }[s.payLevel];
  return `<h3>Capitán, marineros y paga</h3>${cap}
    <div class="row" data-crew>${ic('marinero')}<span class="nm">${s.crew} marineros<small>de ${B.CREW_MIN} a ${s.crewMax}${s.crew >= s.crewMax && s.crewMax < B.CREW_MAX ? ' (los bancos de tu barco: amplíalo en el Astillero)' : ''} · se despide al más descontento</small></span>
      <button data-act="hire" ${s.crew < s.crewMax && s.money >= B.HIRE_COST ? '' : 'disabled'}>Contratar ${ic('moneda')}${B.HIRE_COST}</button>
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
      return `<div class="cand" data-level="${c.level}">${faceSVG(c.look, 'contento', 44, true)}<div class="nm"><span><b>${escapeHTML(c.name)}</b> · ${C.title} ${stars(c.level)}</span><small>${c.years} años de mar</small><small>${eff}</small></div>
        <div class="buy"><button data-act="captainHire" data-level="${c.level}" ${s.money >= C.hire ? '' : 'disabled'}>Contratar ${ic('moneda')}${C.hire}</button><small>sueldo ${C.wage} cada 5 min</small></div></div>`;
    })
    .join('');
  return `<div class="capPick"><div class="dlg"><div class="dh"><b>Elegir capitán en ${w.city.name}</b><button data-act="captainClose" aria-label="Cerrar">✕</button></div>
    <p class="hint">Cuanta más experiencia, más tranquila tiene a la tripulación, pero cobra más. Los candidatos cambian cada 15 min.</p>${rows}</div></div>`;
}

// acciones de la pestaña (data-act): cada una devuelve el texto que se enseña, o ''
const ACTIONS = {
  sailor(s, d, w) {
    w.sailorSel = +d.i;
    if (w.say) w.say(`«${s.talk(+d.i).quote}»`, s.sailors[+d.i].name); // te lo dice en voz alta
  },
  hire: s => (s.hire() ? `Has contratado a ${escapeHTML(s.sailors[s.crew - 1].name)}.` : 'No puedes contratar más marineros.'),
  fire(s, d, w) {
    const name = s.sailors[s.unhappiest()].name;
    w.sailorSel = null;
    return s.fire() ? `Has despedido a ${escapeHTML(name)}.` : `Necesitas al menos ${B.CREW_MIN} marineros para navegar.`;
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
    return s.hireCaptain(w.city.id, +d.level) ? `${escapeHTML(s.captain.name)} es tu capitán.` : 'No puedes contratar a ese capitán.';
  },
  captainFire(s) {
    const name = s.captain && s.captain.name;
    return s.fireCaptain() ? `Has despedido al capitán ${escapeHTML(name)}.` : 'No puedes despedir al capitán mientras está de viaje.';
  },
};

export const CrewTab = {
  render(w) {
    return `<div class="port crew"><section class="crewArms">${crewView(w)}</section><section class="crewArms">${hireView(w)}</section></div>${w.captainPick ? captainPicker(w) : ''}`;
  },
  act(act, d, w) {
    const fn = ACTIONS[act];
    return fn ? fn(w.state, d, w) || '' : '';
  },
};
