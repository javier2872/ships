// Pestaña Mercado: comprar lo que produce la ciudad (barato) y vender lo que necesita (caro).
// Cada unidad cambia las existencias de la ciudad y por tanto el precio de la siguiente. Con almacén
// en la ciudad, lo que compras puede ir al barco o al almacén (w.buyTo).
import { Goods } from '../../data/goods.js';
import { Buildings } from '../../data/buildings.js';
import { levelName } from '../../game/city_level.js';
import { coin as coinImg, held, shipAway, decimal, newsTag, NEWS_ICON } from '../format.js';

const coin = () => coinImg('c');

// a dónde va lo que compras: al barco o, si tienes almacén aquí, a donde elijas
const dest = w => (w.state.hasWarehouse(w.city.id) ? w.buyTo || 'ship' : 'ship');
function destPicker(w) {
  const s = w.state,
    cid = w.city.id;
  if (!s.hasWarehouse(cid)) return '';
  const opt = (to, label, extra) =>
    `<button data-act="buyTo" data-to="${to}" class="${dest(w) === to ? 'on' : ''}">${label}<small>${extra}</small></button>`;
  return `<div class="buyTo"><span>Llevar lo que compres a:</span>${opt('ship', 'Barco', s.voyage ? 'de viaje' : `${decimal(s.cargoUsed)}/${s.capacity}`)}${opt('warehouse', 'Almacén', `${decimal(s.storedUsed(cid))}/${Buildings.WAREHOUSE.capacity}`)}</div>`;
}

// un producto que la ciudad no puede hacer por falta de materias: « · parado: falta lana»
function stalledText(m, id) {
  const miss = m.stalled(id);
  return miss.length ? ` · <b class="stall">parado: falta ${miss.map(x => Goods.name(x).toLowerCase()).join(' y ')}</b>` : '';
}
function row(w, id, mode) {
  const s = w.state,
    m = s.markets[w.city.id],
    cid = w.city.id;
  const price = mode === 'buy' ? s.buyPrice(cid, id) : s.sellPrice(cid, id);
  const can = mode === 'buy' ? s.maxBuy(cid, id, dest(w)) : s.maxSell(cid, id);
  const btn = (n, label) => `<button data-act="${mode}" data-id="${id}" data-n="${n}" ${can > 0 ? '' : 'disabled'}>${label}</button>`;
  const btns = mode === 'buy' ? btn(1, '+1') + btn(5, '+5') : btn(1, '−1') + btn(999, 'Todo');
  const n = s.newsFor(cid, id);
  return `<div class="row${n ? ' news' : ''}" data-good="${id}"><img src="${Goods.dataURL(id)}" alt="">
    <span class="nm">${Goods.name(id)}${n ? newsTag(n, s.t) : ''}<small>Hay ${m.stock(id)}${stalledText(m, id)} · ocupa ${decimal(Goods.size(id))}${mode === 'buy' && s.hasWarehouse(cid) ? ` · almacén ${s.stored(cid, id)}` : ''}${s.voyage ? '' : ' · ' + held(s, id)}</small></span>
    <span class="pr">${coin()}${price}</span>${btns}</div>`;
}

// las noticias de la ciudad, arriba del todo («Fiesta de Melqart en Tiro · se paga bien: vino»)
function newsLine(w) {
  const list = w.state.newsList(w.city.id);
  return list.map(n => `<p class="hint top newsLine">${NEWS_ICON} ${n.text}</p>`).join('');
}
// acciones de la pestaña (data-act): cada una devuelve el texto que se enseña, o ''
const ACTIONS = {
  buyTo(s, d, w) {
    w.buyTo = d.to === 'warehouse' ? 'warehouse' : 'ship';
    return '';
  },
  buy(s, d, w) {
    const cid = w.city.id,
      before = s.money,
      to = dest(w),
      k = s.buy(cid, d.id, +d.n, to);
    if (!k) return 'No puedes comprar más: ' + buyFail(s, cid, d.id, to);
    return `Has comprado ${k} de ${Goods.name(d.id)} por ${before - s.money} monedas${to === 'warehouse' ? ' (al almacén)' : ''}.`;
  },
  sell(s, d, w) {
    const before = s.money,
      k = s.sell(w.city.id, d.id, +d.n);
    if (k) return `Has vendido ${k} de ${Goods.name(d.id)} por ${s.money - before} monedas.`;
    return s.locked(d.id)
      ? `La ${Goods.name(d.id).toLowerCase()} de tu misión no se puede vender: entrégala en su destino.`
      : 'No llevas ' + Goods.name(d.id) + ' en la bodega.';
  },
};
// por qué no se ha podido comprar
function buyFail(s, cid, id, to) {
  if (s.roomFor(cid, id, to) <= 0)
    return to === 'warehouse' ? 'el almacén está lleno.' : s.voyage ? 'tu barco está de viaje.' : 'la bodega está llena.';
  return s.markets[cid].stock(id) <= 0 ? 'no quedan existencias.' : 'no tienes monedas suficientes.';
}

// un pueblo que todavía no produce nada
function nothingYet(w) {
  const first = w.city.trade.produce.map(id => Goods.tier(id)).sort((a, b) => a - b)[0];
  const when = first ? ` Empezará a producir cuando sea una ${levelName(first).toLowerCase()}.` : '';
  return `<p class="hint">${w.city.name} todavía es pequeña y no produce nada que vender.${when}</p>`;
}
// «Pueblo · 34/100 para villa»
function growthText(w) {
  const g = w.state.cityInfo(w.city.id);
  return g.next ? `${g.name.toLowerCase()} · ${g.points}/${g.next.at} para ser una ${g.next.name.toLowerCase()}` : 'ya es una metrópolis';
}

export const MarketTab = {
  render(w) {
    const m = w.state.markets[w.city.id],
      bonus = Math.round(w.state.bonus(w.city.id) * 100);
    return `${newsLine(w)}${bonus ? `<p class="hint top">Por tu influencia en ${w.city.name}: compras un ${bonus} % más barato y vendes un ${bonus} % más caro.</p>` : ''}<div class="market">
      <section class="buy"><h3>▲ Comprar: lo que produce ${w.city.name}</h3>${m.produce.length ? destPicker(w) + m.produce.map(id => row(w, id, 'buy')).join('') : nothingYet(w)}</section>
      <section class="sell"><h3>▼ Vender: lo que necesita ${w.city.name}</h3>${shipAway(w.state)}${m.needs.map(id => row(w, id, 'sell')).join('')}
        <p class="hint">Cada unidad que le vendes ayuda a ${w.city.name} a crecer (${growthText(w)}).</p></section>
    </div>`;
  },
  act(act, d, w) {
    return ACTIONS[act] ? ACTIONS[act](w.state, d, w) : '';
  },
};
