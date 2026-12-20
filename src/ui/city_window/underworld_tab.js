// Pestaña Bajos fondos: el prestamista, el perista, los piratas de la taberna (contrabando) y las
// rondas para la tripulación (vino y dados). La lógica está en game/state_underworld.js.
import { BALANCE as B } from '../../game/balance.js';
import { Goods } from '../../data/goods.js';
import { coin, decimal } from '../format.js';

const U = B.UNDERWORLD;
// iconos dibujados (sin emojis): bolsa de monedas, caja, bandera pirata, copa de vino y dados
const svg = body => `<svg class="uw" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const ICON = {
  bolsa: svg(
    '<path d="M11 9 Q16 5 21 9 L19 11 Q26 15 25 23 Q24 29 16 29 Q8 29 7 23 Q6 15 13 11 Z" fill="#a0782c" stroke="#3a2410" stroke-width="1.3"/><path d="M12 10 H20" stroke="#3a2410" stroke-width="1.6"/><circle cx="14" cy="22" r="3.2" fill="#e8c766" stroke="#3a2410" stroke-width="0.9"/><circle cx="18.5" cy="20" r="3.2" fill="#e8c766" stroke="#3a2410" stroke-width="0.9"/>',
  ),
  caja: svg(
    '<rect x="5" y="10" width="22" height="17" rx="1.5" fill="#9b6b3a" stroke="#3a2410" stroke-width="1.3"/><path d="M5 15 H27 M12 10 V27 M20 10 V27" stroke="#3a2410" stroke-width="1"/><path d="M3 10 L16 4 L29 10 Z" fill="#7d5229" stroke="#3a2410" stroke-width="1.2"/>',
  ),
  bandera: svg(
    '<line x1="7" y1="3" x2="7" y2="29" stroke="#3a2410" stroke-width="2"/><path d="M8 5 H27 L24 11 L27 17 H8 Z" fill="#2a2a2a" stroke="#111" stroke-width="1"/><circle cx="16" cy="10" r="3" fill="#f6ecd4"/><path d="M12 14 L20 9 M12 9 L20 14" stroke="#f6ecd4" stroke-width="1.3"/>',
  ),
  copa: svg(
    '<path d="M8 5 H24 Q24 15 16 17 Q8 15 8 5 Z" fill="#7b2d8e" stroke="#3a2410" stroke-width="1.3"/><path d="M9 8 H23" stroke="#c9a3d6" stroke-width="1"/><line x1="16" y1="17" x2="16" y2="25" stroke="#3a2410" stroke-width="2"/><path d="M10 27 Q16 24 22 27 Z" fill="#b08f3c" stroke="#3a2410" stroke-width="1.2"/>',
  ),
  // el viejo marinero: cabeza de perfil con barba blanca y gorro
  viejo: svg(
    '<path d="M9 12 Q9 5 17 5 Q24 5 24 12 L24 15 Q24 22 17 23 Q12 23 10 19 Z" fill="#c98f5e" stroke="#3a2410" stroke-width="1.2"/><path d="M8 11 Q16 2 25 11 Z" fill="#5a3d6e" stroke="#3a2410" stroke-width="1.1"/><path d="M11 18 Q14 29 20 27 Q24 25 24 17 Q19 21 11 18 Z" fill="#e8e0d0" stroke="#3a2410" stroke-width="1"/><circle cx="20" cy="13" r="1.1" fill="#3a2410"/><path d="M5 12 Q3 15 5 18 M3 10 Q0 15 3 20" stroke="#7b2d8e" stroke-width="1.2" fill="none"/>',
  ),
  dados: svg(
    '<rect x="4" y="11" width="13" height="13" rx="2.5" fill="#f6ecd4" stroke="#3a2410" stroke-width="1.3" transform="rotate(-12 10 17)"/><rect x="15" y="6" width="13" height="13" rx="2.5" fill="#f6ecd4" stroke="#3a2410" stroke-width="1.3" transform="rotate(10 21 12)"/><g fill="#3a2410"><circle cx="8" cy="15" r="1.3"/><circle cx="12" cy="20" r="1.3"/><circle cx="19" cy="9" r="1.3"/><circle cx="21.5" cy="12.5" r="1.3"/><circle cx="24" cy="16" r="1.3"/></g>',
  ),
};
const btn = (act, label, ok, extra = '') => `<button data-act="${act}" ${extra} ${ok ? '' : 'disabled'}>${label}</button>`;

// el prestamista: los préstamos o la deuda que tienes con él
function lender(s, cid) {
  const L = s.loan;
  if (L) {
    const left = Math.ceil((L.due - s.t) / 60000);
    const when =
      left > 0 ? `tienes ${left} min para devolverlo` : `¡vencido! sube un ${Math.round(U.LATE_K * 100)} % cada ${U.LATE_MIN} min`;
    const here = L.city === cid; // solo se le devuelve al prestamista que te lo dio
    return `<div class="row">${ICON.bolsa}<span class="nm">Le debes ${L.owe} monedas<small>préstamo de ${s.cityName(L.city)} · ${when}${here ? '' : ` · solo se devuelve en ${s.cityName(L.city)}`}</small></span>
      ${here ? btn('repay', `Devolver ${coin()}${L.owe}`, s.money >= L.owe) : ''}</div>`;
  }
  return Object.entries(U.LOANS)
    .map(
      ([
        k,
        P,
      ]) => `<div class="row">${ICON.bolsa}<span class="nm">${P.name} · ${P.amount} monedas<small>devuelves ${P.repay} en ${U.DUE_MIN} min</small></span>
      ${btn('loan', 'Pedir', !!cid, `data-id="${k}"`)}</div>`,
    )
    .join('');
}

// el perista: lo que llevas en el barco (la carga libre) a su precio
function fence(s) {
  if (s.voyage) return '<p class="hint">Tu barco está de viaje: no tienes nada que venderle.</p>';
  const rows = Object.keys(s.cargo)
    .filter(id => s.free(id) > 0)
    .map(
      id => `<div class="row"><img src="${Goods.dataURL(id)}" alt=""><span class="nm">${Goods.name(id)}<small>llevas ${s.free(id)} · paga ${s.fencePrice(id)} cada una</small></span>
      ${btn('fence', 'Vender 1', true, `data-id="${id}" data-n="1"`)}${btn('fence', 'Todo', true, `data-id="${id}" data-n="999"`)}</div>`,
    );
  return rows.join('') || '<p class="hint">No llevas nada que venderle (la carga de las misiones no se vende).</p>';
}

// los piratas: su encargo de contrabando de este turno
function pirates(s, cid) {
  const o = s.smuggleOffer(cid);
  if (!o) return '<p class="hint">«Ya te dimos trabajo, patrón. Vuelve dentro de un rato.»</p>';
  const ok = !s.voyage && s.active.length < B.MAX_ACTIVE && s.fitsInShip(o.good) >= o.qty;
  const K = U.SMUGGLE.KINDS[o.kind];
  return `<div class="row"><img src="${Goods.dataURL(o.good)}" alt=""><span class="nm">Contrabando: ${o.qty} ${Goods.name(o.good).toLowerCase()} a ${s.cityName(o.to)}<small>${K.what} · premio ${o.reward} monedas · ${o.mins} min · ocupa ${decimal(o.qty * Goods.size(o.good))} de bodega · ${Math.round(s.catchChance(o) * 100)} % de que te pillen (requisan la carga, multa de ${Math.round(o.reward * U.SMUGGLE.FINE_K)} y −${U.SMUGGLE.CATCH_INFLUENCE} de influencia)</small></span>
    ${btn('smuggle', 'Aceptar', ok)}</div>`;
}

// el viejo marinero de la taberna: por un vino te cuenta el rumor de piratas de este turno
function rumor(s) {
  const r = s.heardRumor;
  if (r)
    return `<div class="row rumor">${ICON.viejo}<span class="nm">«${r.text}»<small>Puede que no sea verdad. La zona sale en rojo en el mapa de la región; el rumor cambia cada ${B.SLOT_MIN} min.</small></span></div>`;
  return `<div class="row rumor">${ICON.viejo}<span class="nm">Un viejo marinero sabe dónde rondan los piratas<small>invítale a un vino y te lo cuenta · ${B.RUMORS.PRICE} monedas</small></span>
    ${btn('rumor', `Invitar ${coin()}${B.RUMORS.PRICE}`, s.money >= B.RUMORS.PRICE)}</div>`;
}

// rondas para la tripulación
function rounds(s) {
  const rw = s.roundWait(),
    dw = s.diceWait();
  return `<div class="row">${ICON.copa}<span class="nm">Invitar a vino · ${s.roundCost} monedas<small>+${U.ROUND_MORALE} de moral a todos${rw ? ` · otra ronda en ${rw} min` : ` · una vez cada ${U.ROUND_MIN} min`}</small></span>
      ${btn('round', 'Invitar', !rw && s.money >= s.roundCost)}</div>
    <div class="row">${ICON.dados}<span class="nm">Dados con los marineros · ${U.DICE_COST} monedas<small>+${U.DICE_MORALE[0]} a +${U.DICE_MORALE[1]} de moral, al azar${dw ? ` · otra partida en ${dw} min` : ''}</small></span>
      ${btn('dice', 'Jugar', !dw && s.money >= U.DICE_COST)}</div>`;
}

// el carcelero: si estás en prisión, sobornarlo (state_royal.js)
function jailer(s) {
  if (!s.jailed) return '';
  const p = s.bribePlan();
  return `<h3>El carcelero</h3><p class="hint q">«Las llaves pesan mucho, patrón… a no ser que algo las aligere.»</p>
    <div class="row">${ICON.bolsa}<span class="nm">Sobornarle · te quedan ${s.jailLeft()} min<small>sale bien ${Math.round(p.chance * 100)} de cada 100 veces; si sale mal, pierdes las monedas y la condena crece${p.ok ? '' : ` · ${p.why}`}</small></span>
    ${btn('bribe', `Sobornar ${coin()}${p.cost}`, p.ok)}</div>`;
}

const ACTIONS = {
  bribe(s) {
    const r = s.bribe();
    if (r === 'free') return '«Yo no he visto nada.» Sales de prisión.';
    return r === 'caught' ? '«¡Guardia! Este quería sobornarme.» Tu condena es más larga.' : 'No puedes sobornarle ahora.';
  },
  loan: (s, d, w) =>
    s.takeLoan(d.id, w.city.id) ? `El prestamista te da ${U.LOANS[d.id].amount} monedas. «No me hagas buscarte.»` : 'Ya le debes dinero.',
  repay: (s, d, w) => (s.repayLoan(w.city.id) ? '«Un placer hacer negocios contigo.»' : 'No tienes monedas suficientes.'),
  fence(s, d) {
    const before = s.money,
      n = s.fence(d.id, +d.n);
    return n ? `El perista se queda ${n} de ${Goods.name(d.id)} por ${s.money - before} monedas.` : '';
  },
  smuggle: (s, d, w) =>
    s.acceptSmuggle(w.city.id) ? '«Ni una palabra a nadie.» Encargo de contrabando aceptado.' : 'No puedes aceptarlo.',
  rumor(s) {
    const r = s.hearRumor();
    return r ? `«Escucha bien, patrón… ${r.text}»` : 'No tienes monedas para invitarle.';
  },
  round: s => (s.buyRound() ? '«¡A la salud del patrón!» La tripulación está más contenta.' : 'No puedes invitar ahora.'),
  dice(s) {
    const n = s.playDice();
    return n ? `¡Buena partida! La moral sube +${n}.` : 'No podéis jugar ahora.';
  },
};

export const UnderworldTab = {
  render(w) {
    const s = w.state,
      cid = w.city.id;
    return `<div class="port uw">
      <section class="crewArms">${jailer(s)}
        <h3>El prestamista</h3><p class="hint q">«¿Sin plata, patrón? Yo tengo. Pero la quiero de vuelta… con intereses.»</p>${lender(s, cid)}
        <p class="hint warn">Si no pagas a tiempo, la deuda sube un ${Math.round(U.LATE_K * 100)} % cada ${U.LATE_MIN} min y sus matones te quitan influencia en la ciudad donde lo pediste.</p>
        <h3>El perista</h3><p class="hint q">«Lo que sea, de donde sea. Sin preguntas. Eso sí, pago lo que pago.» (${Math.round(U.FENCE_K * 100)} % del precio base)</p>${fence(s)}
      </section>
      <section class="crewArms">
        <h3>Piratas en la taberna</h3><p class="hint q">«Un trabajito rápido, sin preguntas. ¿Te interesa?»</p>${pirates(s, cid)}
        <h3>Rumores de piratas</h3>${rumor(s)}
        <h3>Ronda para la tripulación</h3><p class="hint q">«¡A la salud del patrón!» · moral media ${Math.round(s.moraleAvg)}</p>${rounds(s)}
      </section></div>`;
  },
  act(act, d, w) {
    const fn = ACTIONS[act];
    return fn ? fn(w.state, d, w) || '' : '';
  },
};
