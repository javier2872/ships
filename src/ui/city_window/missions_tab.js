// Pestaña Misiones: tu influencia en la ciudad, los encargos que ofrece (aceptar) y tus misiones
// en curso (entregar cuando estás en la ciudad de destino con la mercancía en la bodega, o pedírsela
// al capitán, que se lleva el barco: game/state_voyage.js).
import { BALANCE as B } from '../../game/balance.js';
import { Goods } from '../../data/goods.js';
import { Missions } from '../../game/missions.js';
import { coin, ago, timeLeft, escapeHTML } from '../format.js';

// debajo de cada misión, si tienes capitán: «Pedírselo al capitán» con lo que tardará y la
// probabilidad de cumplirla, o por qué no puede; si ya la está haciendo, cuánto le queda
function captainRow(s, m, c) {
  if (!s.captain) return '';
  const v = s.voyage;
  if (v && v.id === m.id)
    return `<div class="capRow"><small>${escapeHTML(s.captain.name)} la está haciendo con tu barco · llega en ${Math.max(0, Math.ceil((v.end - s.t) / 60000))} min</small></div>`;
  const p = s.voyagePlan(m.id, c.id);
  const info = p.ok
    ? `llega en ~${p.mins} min · éxito ${Math.round(p.chance * 100)} %${p.load ? ` · sube ${p.load} de tu almacén` : ''}`
    : p.why;
  return `<div class="capRow"><small>${escapeHTML(info)}</small><button data-act="captain" data-id="${m.id}" ${p.ok ? '' : 'disabled'}>Pedírselo al capitán</button></div>`;
}

// la escolta: el mercante que escoltas (dónde va, cómo va su casco) o el que ofrece la ciudad
const SHIP_ICON =
  '<svg class="uw" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 19 H28 L24 25 H8 Z" fill="#8a5a2b" stroke="#4a2c12" stroke-width="1.2"/><path d="M16 5 V19" stroke="#4a2c12" stroke-width="1.6"/><path d="M16 6 L25 17 H16 Z" fill="#f1e3c0" stroke="#7a5a30"/></svg>';
function escortView(s, c) {
  const g = s.escort,
    name = id => s.cityName(id);
  if (g) {
    const where =
      g.phase === 'wait'
        ? `te espera en ${name(g.from)}: zarpa cuando quieras`
        : g.phase === 'attack'
          ? '¡lo atacan los piratas!'
          : `navega hacia ${name(g.to)} (${Math.round(s.escortProgress() * 100)} % del camino)`;
    return `<div class="row escort">${SHIP_ICON}<span class="nm">«${escapeHTML(g.name)}» de ${name(g.from)} a ${name(g.to)}<small>${where} · casco ${Math.ceil(g.hull)}/${B.ESCORT.HULL} · si lo pierdes, debes ${g.debt}</small></span><span class="pr">${coin()}${g.reward}</span></div>`;
  }
  const o = s.escortOffer(c.id);
  if (!o) return '<p class="hint">Ningún mercante sale de aquí ahora.</p>';
  const why = s.escortBlock(c.id);
  return `<div class="row escort">${SHIP_ICON}<span class="nm">Escoltar a «${escapeHTML(o.name)}» hasta ${name(o.to)}<small>${Math.round(o.km)} km · unos ${o.mins} min · navega solo: no te separes de él, que le saldrán piratas · si lo pierdes, debes ${o.debt} y −${B.ESCORT.FAIL_INFLUENCE} de influencia${why ? ` · ${why}` : ''}</small></span>
    <span class="pr">${coin()}${o.reward}</span><button data-act="escort" ${why ? 'disabled' : ''}>Aceptar</button></div>`;
}

// acciones de la pestaña (data-act): cada una devuelve el texto que se enseña, o ''
const ACTIONS = {
  escort(s, id, cid) {
    return s.acceptEscort(cid) ? `«Zarpamos cuando tú zarpes, patrón», dice el capitán del mercante.` : 'No puedes aceptarla.';
  },
  captain(s, id, cid) {
    if (!s.startVoyage(id, cid)) return 'El capitán no puede hacer esa misión.';
    return `${escapeHTML(s.captain.name)} ha zarpado con tu barco hacia ${s.cityName(s.voyage.to)}.`;
  },
  accept(s, id, cid) {
    const m = (s.offers[cid] || []).find(o => o.id === id);
    if (!m) return '';
    if (!s.accept(cid, id))
      return m.type === 'transport' && s.fitsInShip(m.good) < m.qty ? 'No cabe la carga en la bodega.' : 'No puedes aceptar más misiones.';
    return m.type === 'transport'
      ? `Misión aceptada: ya tienes ${m.qty} de ${Goods.name(m.good).toLowerCase()} en la bodega.`
      : 'Misión aceptada.';
  },
  deliver(s, id, cid) {
    const m = s.active.find(a => a.id === id),
      r = m && m.reward;
    const ok = s.deliver(id, cid);
    if (ok === 'caught') return '¡Te han pillado con el contrabando! Requisan la carga y pagas la multa.';
    return ok ? `¡Misión cumplida! +${r} monedas e influencia.` : 'Todavía no puedes entregarla.';
  },
};

// por qué no se puede entregar aquí una misión aceptada ('' si se puede)
function whyNotHere(s, m, c) {
  const carrier = s.carries(m) ? null : s.shipById(m.ship); // la carga va en otro barco de tu flota
  if (carrier) return `la carga va en el «${escapeHTML(carrier.shipName)}»`;
  if (m.to !== c.id) return `entrégalo en ${s.cityName(m.to)}`;
  if (!s.missing(m)) return '';
  const others = s.locked(m.good) && m.type === 'deliver' ? ' (la de otras misiones no cuenta)' : '';
  return `te faltan ${s.missing(m)} de ${Goods.name(m.good).toLowerCase()}${others}`;
}

export const MissionsTab = {
  render(w) {
    const s = w.state,
      c = w.city,
      inf = s.influenceAt(c.id),
      name = id => s.cityName(id);
    const left = m => `quedan ${timeLeft(s.left(m)).text}`;
    const offer = m => `<div class="row" data-offer="${m.id}"><img src="${Goods.dataURL(m.good)}" alt="">
        <span class="nm">${Missions.text(m, name)}<small>${m.type === 'transport' ? `Te dan la carga (bloqueada; si fallas, debes ${Missions.debt(m)} monedas) · ` : ''}plazo ${m.mins} min · +${m.infl} de influencia</small></span>
        <span class="pr">${coin()}${s.rewardOf(m)}</span>
        <button data-act="accept" data-id="${m.id}" ${s.canAccept(m) ? '' : 'disabled'}>Aceptar</button></div>`;
    const active = m => {
      const here = s.canDeliver(m, c.id),
        why = whyNotHere(s, m, c);
      return `<div class="row" data-active="${m.id}"><img src="${Goods.dataURL(m.good)}" alt="">
        <span class="nm">${m.smuggle ? '<b class="smug">Contrabando</b> ' : ''}${Missions.text(m, name)}<small>${left(m)}${why ? ' · ' + why : ''}${m.smuggle ? ` · ${Math.round(B.UNDERWORLD.SMUGGLE.CATCH * 100)} % de que te pillen al entregarlo` : ''}</small></span>
        <span class="pr">${coin()}${m.reward}</span>
        <button data-act="deliver" data-id="${m.id}" ${here ? '' : 'disabled'}>Entregar</button></div>${captainRow(s, m, c)}`;
    };
    const offers = s.offers[c.id] || [];
    const full =
      s.active.length >= Missions.MAX_ACTIVE
        ? `<p class="hint">Ya tienes ${Missions.MAX_ACTIVE} misiones: cumple alguna para aceptar otra.</p>`
        : '';
    const log = s.log.length
      ? `<p class="hint">${s.log
          .slice(0, 3)
          .map(l => `${ago(s.t - l.t)}: ${escapeHTML(l.text)}`)
          .join('<br>')}</p>`
      : '';
    return `<div class="infl"><b>Tu influencia en ${c.name}: ${Math.floor(inf)}</b> · ${Missions.level(inf)}
        <span class="bar"><i style="width:${inf}%"></i></span>
        <small>Ahora: misiones con un +${Math.round(inf * B.INFLUENCE_REWARD * 100)} % de premio, edificios que producen un +${Math.round(inf * B.INFLUENCE_PROD * 100)} % y precios un ${Math.round(inf * B.INFLUENCE_BONUS * 100)} % mejores (con 100: +${Math.round(100 * B.INFLUENCE_REWARD * 100)} %, +${Math.round(100 * B.INFLUENCE_PROD * 100)} % y ${Math.round(100 * B.INFLUENCE_BONUS * 100)} %). Sube cumpliendo misiones y vendiendo lo que la ciudad necesita.</small></div>
      <div class="market">
        <section class="buy"><h3>Encargos de ${c.name}</h3>${full}${offerRows(w, offers, offer) || '<p class="hint">No hay encargos ahora: vuelve en unos minutos.</p>'}
          <h3>Escoltar un mercante</h3>${escortView(s, c)}</section>
        <section class="sell"><h3>Tus misiones (${s.active.length}/${Missions.MAX_ACTIVE})</h3>${s.active.map(active).join('') || '<p class="hint">No tienes misiones en curso.</p>'}${log}</section>
      </div>`;
  },
  act(act, d, w) {
    if (act === 'accept') return acceptKeepingRow(w, +d.id);
    return ACTIONS[act] ? ACTIONS[act](w.state, +d.id, w.city.id) : '';
  },
};

// la misión recién aceptada se queda ACCEPTED_MS en su sitio, en gris y con «✓ Aceptada», para que
// las de debajo no suban bajo el dedo (con un doble toque se aceptaba también la siguiente)
const ACCEPTED_MS = 1500;
function acceptKeepingRow(w, id) {
  const s = w.state,
    cid = w.city.id,
    offers = s.offers[cid] || [],
    i = offers.findIndex(o => o.id === id),
    m = offers[i];
  const note = ACTIONS.accept(s, id, cid);
  if (m && !offers.includes(m)) {
    w.accepted = { city: cid, i, t: performance.now(), good: m.good, text: Missions.text(m, c => s.cityName(c)) };
    setTimeout(() => {
      if (w.isOpen && w.tabId === 'misiones') w.render();
    }, ACCEPTED_MS + 50);
  }
  return note;
}
function offerRows(w, offers, row) {
  const rows = offers.map(row),
    a = w.accepted;
  if (a && a.city === w.city.id && performance.now() - a.t < ACCEPTED_MS)
    rows.splice(
      Math.min(a.i, rows.length),
      0,
      `<div class="row done"><img src="${Goods.dataURL(a.good)}" alt=""><span class="nm">${a.text}<small>ya está en «Tus misiones»</small></span>
        <span class="pr"></span><button disabled>✓ Aceptada</button></div>`,
    );
  return rows.join('');
}
