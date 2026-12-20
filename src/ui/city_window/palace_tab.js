// Pestaña Palacio: el rey de la ciudad (game/state_royal.js). Con influencia 100 te recibe y te da
// cartas selladas para el rey de otra ciudad; aquí también se le entrega la carta que viene para él.
import { BALANCE } from '../../game/balance.js';
import { coin, goodImg as gi, timeLeft } from '../format.js';

const R = BALANCE.ROYAL,
  P = BALANCE.PIRATES;
// corona del rey (SVG)
const CROWN =
  '<svg class="uw" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 24 L4 10 L11 16 L16 6 L21 16 L28 10 L27 24 Z" fill="#d9b25a" stroke="#5a3518" stroke-width="1.4"/><rect x="5" y="24" width="22" height="4" rx="1" fill="#7b2d8e" stroke="#5a3518" stroke-width="1.2"/><circle cx="16" cy="18" r="2" fill="#7b2d8e"/></svg>';
const pct = x => `${Math.round(Math.min(1, x) * 100)}%`;

// quién te perseguirá: «una trirreme griega (armados hasta los dientes) y una hemiolia pirata»
function huntersText(hunters) {
  return hunters
    .map(([type, arms]) => `${P.TYPES[type].un} ${P.TYPES[type].name.toLowerCase()} (${P.ARMS[arms].name.toLowerCase()})`)
    .join(' y ');
}
// el rey te recibe… o todavía no
function kingRow(s, c) {
  const r = s.royalOf(c.id),
    king = s.kingName(c.id);
  if (!s.royalAccess(c.id)) {
    const inf = s.influenceAt(c.id);
    return `<div class="row king">${CROWN}<span class="nm">${king}, rey de ${c.name}<small>Solo recibe a quien tiene influencia ${R.INFLUENCE} en su ciudad: tienes ${Math.floor(inf)}. Vende lo que necesita y cumple sus encargos.</small>
      <i class="bar grow"><em style="width:${pct(inf / R.INFLUENCE)}"></em></i></span></div>`;
  }
  return `<div class="row king">${CROWN}<span class="nm">${king}, rey de ${c.name}<small>Para él eres: <b>${s.favorTitle(c.id)}</b> · cartas entregadas ${r.done} · fallidas ${r.failed}${s.royalBonus(c.id) ? ` · como embajador, precios un ${Math.round(R.AMBASSADOR_DISCOUNT * 100)} % mejores` : ''}</small></span></div>`;
}
// la carta que traes para este rey
function deliverRow(s, c) {
  const m = s.letter();
  if (!m || m.to !== c.id) return '';
  const ok = s.canDeliver(m, c.id);
  return `<div class="row letter">${gi('carta')}<span class="nm">Carta de ${s.kingName(m.from)} de ${s.cityName(m.from)}<small>${ok ? 'El rey la está esperando.' : 'La lleva otro de tus barcos: tráela con el barco que la lleva.'}</small></span>
    <button data-act="deliver" data-id="${m.id}" ${ok ? '' : 'disabled'}>Entregar ${coin()}${m.reward}</button></div>`;
}
// la carta que te ofrece el rey, o la que ya llevas
function offerRow(s, c) {
  const m = s.letter();
  if (m && m.to !== c.id) {
    const left = timeLeft(m.due - s.t);
    return `<div class="row letter">${gi('carta')}<span class="nm">Llevas la carta de ${s.kingName(m.from)} para ${s.kingName(m.to)} de ${s.cityName(m.to)}<small>Te quedan ${left.text}. No puedes aceptar otra hasta entregarla.</small></span></div>`;
  }
  const o = s.letterOffer(c.id);
  if (!o) return '';
  const why = s.letterBlock(c.id);
  return `<div class="row letter">${gi('carta')}<span class="nm">Carta sellada para ${s.kingName(o.to)} de ${s.cityName(o.to)}
      <small>${Math.round(o.km)} km · plazo ${o.mins} min · te perseguirá ${huntersText(o.hunters)}${why ? ` · ${why}` : ''}</small></span>
    <button data-act="letter" ${why ? 'disabled' : ''}>Aceptar ${coin()}${o.reward}</button></div>`;
}

export const PalaceTab = {
  render(w) {
    const s = w.state,
      c = w.city;
    const jail = s.jailed
      ? `<p class="hint warn">Estás en prisión ${s.jailLeft()} min más: no puedes zarpar ni comerciar. En los Bajos fondos puedes sobornar al carcelero.</p>`
      : '';
    return `<div class="port palace"><section class="crewArms">
      <h3>El rey</h3>${jail}${kingRow(s, c)}${s.royalAccess(c.id) || s.letter() ? deliverRow(s, c) + offerRow(s, c) : deliverRow(s, c)}
      <p class="hint">Cada carta que entregas sube tu favor con el rey y la siguiente es más difícil y mejor pagada. Al zarpar con la carta saldrán a por ti barcos que la quieren, y no se retiran hasta que llegues a su destino. Si te abordan y pierdes, se la llevan. Si fallas, el rey se enfada: pierdes su favor y ${R.ANGER_INFLUENCE} de influencia, y vas a prisión.</p>
    </section></div>`;
  },
  act(act, d, w) {
    const s = w.state,
      c = w.city;
    if (act === 'letter')
      return s.acceptLetter(c.id)
        ? `«Que llegue sellada a manos de ${s.kingName(s.letter().to)}», te dice ${s.kingName(c.id)}.`
        : 'No puedes aceptarla.';
    if (act === 'deliver') {
      const m = s.letter(),
        from = m && s.kingName(m.from);
      return s.deliver(+d.id, c.id) === true
        ? `«${from} siempre elige bien a sus mensajeros», dice ${s.kingName(c.id)}.`
        : 'No puedes entregarla.';
    }
    return '';
  },
};
