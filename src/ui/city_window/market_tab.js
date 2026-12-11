// Pestaña Mercado: comprar lo que produce la ciudad (barato) y vender lo que necesita (caro).
// Cada unidad cambia las existencias de la ciudad y por tanto el precio de la siguiente.
import { Goods } from '../../data/goods.js';
import { coin as coinImg, held, shipAway, decimal } from '../format.js';

const coin = () => coinImg('c');

function row(w, id, mode) {
  const s = w.state,
    m = s.markets[w.city.id],
    cid = w.city.id;
  const price = mode === 'buy' ? s.buyPrice(cid, id) : s.sellPrice(cid, id);
  const can = mode === 'buy' ? s.maxBuy(cid, id) : s.maxSell(cid, id);
  const btn = (n, label) => `<button data-act="${mode}" data-id="${id}" data-n="${n}" ${can > 0 ? '' : 'disabled'}>${label}</button>`;
  const btns = mode === 'buy' ? btn(1, '+1') + btn(5, '+5') : btn(1, '−1') + btn(999, 'Todo');
  return `<div class="row" data-good="${id}"><img src="${Goods.dataURL(id)}" alt="">
    <span class="nm">${Goods.name(id)}<small>Hay ${m.stock(id)} · ocupa ${decimal(Goods.size(id))}${s.voyage ? '' : ' · ' + held(s, id)}</small></span>
    <span class="pr">${coin()}${price}</span>${btns}</div>`;
}

export const MarketTab = {
  render(w) {
    const m = w.state.markets[w.city.id],
      bonus = Math.round(w.state.bonus(w.city.id) * 100);
    return `${bonus ? `<p class="hint top">Por tu influencia en ${w.city.name}: compras un ${bonus} % más barato y vendes un ${bonus} % más caro.</p>` : ''}<div class="market">
      <section class="buy"><h3>▲ Comprar: lo que produce ${w.city.name}</h3>${m.produce.map(id => row(w, id, 'buy')).join('')}</section>
      <section class="sell"><h3>▼ Vender: lo que necesita ${w.city.name}</h3>${shipAway(w.state)}${m.needs.map(id => row(w, id, 'sell')).join('')}</section>
    </div>`;
  },
  act(act, d, w) {
    const s = w.state,
      cid = w.city.id,
      id = d.id,
      n = +d.n;
    const before = s.money;
    if (act === 'buy') {
      const k = s.buy(cid, id, n);
      if (!k)
        return (
          'No puedes comprar más: ' +
          (s.fitsInShip(id) <= 0
            ? 'la bodega está llena.'
            : s.markets[cid].stock(id) <= 0
              ? 'no quedan existencias.'
              : 'no tienes monedas suficientes.')
        );
      return `Has comprado ${k} de ${Goods.name(id)} por ${before - s.money} monedas.`;
    }
    if (act === 'sell') {
      const k = s.sell(cid, id, n);
      if (!k)
        return s.locked(id)
          ? `La ${Goods.name(id).toLowerCase()} de tu misión no se puede vender: entrégala en su destino.`
          : 'No llevas ' + Goods.name(id) + ' en la bodega.';
      return `Has vendido ${k} de ${Goods.name(id)} por ${s.money - before} monedas.`;
    }
    return '';
  },
};
