// Pestaña Misiones: tu influencia en la ciudad, los encargos que ofrece (aceptar) y tus misiones
// en curso (entregar cuando estás en la ciudad de destino con la mercancía en la bodega, o pedírsela
// al capitán, que se lleva el barco: game/state_voyage.js).
import { BALANCE as B } from '../../game/balance.js';
import { Goods } from '../../data/goods.js';
import { Missions } from '../../game/missions.js';
import { coin, clock, timeLeft, escapeHTML } from '../format.js';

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
      const here = s.canDeliver(m, c.id);
      const why =
        m.to !== c.id
          ? `entrégalo en ${name(m.to)}`
          : s.missing(m)
            ? `te faltan ${s.missing(m)} de ${Goods.name(m.good).toLowerCase()}${s.locked(m.good) && m.type === 'deliver' ? ' (la de otras misiones no cuenta)' : ''}`
            : '';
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
          .map(l => `${clock(l.t)}: ${escapeHTML(l.text)}`)
          .join('<br>')}</p>`
      : '';
    return `<div class="infl"><b>Tu influencia en ${c.name}: ${Math.floor(inf)}</b> · ${Missions.level(inf)}
        <span class="bar"><i style="width:${inf}%"></i></span>
        <small>Ahora: misiones con un +${Math.round(inf * B.INFLUENCE_REWARD * 100)} % de premio, edificios que producen un +${Math.round(inf * B.INFLUENCE_PROD * 100)} % y precios un ${Math.round(inf * B.INFLUENCE_BONUS * 100)} % mejores (con 100: +${Math.round(100 * B.INFLUENCE_REWARD * 100)} %, +${Math.round(100 * B.INFLUENCE_PROD * 100)} % y ${Math.round(100 * B.INFLUENCE_BONUS * 100)} %). Sube cumpliendo misiones y vendiendo lo que la ciudad necesita.</small></div>
      <div class="market">
        <section class="buy"><h3>Encargos de ${c.name}</h3>${full}${offers.map(offer).join('') || '<p class="hint">No hay encargos ahora: vuelve en unos minutos.</p>'}</section>
        <section class="sell"><h3>Tus misiones (${s.active.length}/${Missions.MAX_ACTIVE})</h3>${s.active.map(active).join('') || '<p class="hint">No tienes misiones en curso.</p>'}${log}</section>
      </div>`;
  },
  act(act, d, w) {
    const s = w.state,
      id = +d.id;
    if (act === 'captain') {
      if (!s.startVoyage(id, w.city.id)) return 'El capitán no puede hacer esa misión.';
      return `${s.captain.name} ha zarpado con tu barco hacia ${s.cityName(s.voyage.to)}.`;
    }
    if (act === 'accept') {
      const m = (s.offers[w.city.id] || []).find(o => o.id === id);
      if (!m) return '';
      if (!s.accept(w.city.id, id))
        return m.type === 'transport' && s.fitsInShip(m.good) < m.qty
          ? 'No cabe la carga en la bodega.'
          : 'No puedes aceptar más misiones.';
      return m.type === 'transport'
        ? `Misión aceptada: ya tienes ${m.qty} de ${Goods.name(m.good).toLowerCase()} en la bodega.`
        : 'Misión aceptada.';
    }
    if (act === 'deliver') {
      const m = s.active.find(a => a.id === id),
        r = m && m.reward;
      const ok = s.deliver(id, w.city.id);
      if (ok === 'caught') return '¡Te han pillado con el contrabando! Requisan la carga y pagas la multa.';
      return ok ? `¡Misión cumplida! +${r} monedas e influencia.` : 'Todavía no puedes entregarla.';
    }
    return '';
  },
};
