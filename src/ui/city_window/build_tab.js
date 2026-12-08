// Pestaña Ciudad: comprar tu almacén en la ciudad y construir edificios que producen para ti
// las mercancías de esa ciudad. Lo que producen va cada día a tu almacén.
import { Goods } from '../../data/goods.js';
import { Buildings } from '../../data/buildings.js';
import { Icons } from '../icons.js';

const coin = () => `<img src="${Icons.dataURL('moneda')}" alt="">`;
const gi = id => `<img src="${Goods.dataURL(id)}" alt="">`;

export const BuildTab = {
  render(w) {
    const s = w.state, c = w.city, WH = Buildings.WAREHOUSE, has = s.hasWarehouse(c.id);
    const wh = has
      ? `<div class="row" data-warehouse>${gi('ceramica')}<span class="nm">Tu almacén en ${c.name}<small>${s.storedUsed(c.id)}/${WH.capacity} ocupado · mantenimiento ${WH.upkeep} monedas/día</small></span>
           <button data-tab="almacen">Abrir</button></div>`
      : `<div class="row" data-warehouse>${gi('ceramica')}<span class="nm">Almacén<small>Guarda hasta ${WH.capacity} mercancías en ${c.name}. Hace falta para tener edificios: lo que producen va aquí. Mantenimiento ${WH.upkeep} monedas/día.</small></span>
           <button data-act="warehouse" ${s.money >= WH.cost ? '' : 'disabled'}>Comprar ${coin()}${WH.cost}</button></div>`;
    const rep = s.lastReport[c.id] || {};
    const row = B => {
      const n = s.count(c.id, B.id), r = rep[B.id];
      const recipe = B.inputs.length ? ` · gasta ${B.inputs.map(i => B.perDay + ' ' + Goods.name(i).toLowerCase()).join(' + ')}` : '';
      let status = '';
      if (n && r) status = r.short.length ? ` · ayer: faltó ${r.short.map(i => Goods.name(i).toLowerCase()).join(' y ')}`
                         : r.full ? ' · ayer: almacén lleno' : ` · ayer: +${r.made}`;
      return `<div class="row" data-building="${B.id}">${gi(B.good)}<span class="nm">${B.name}${n ? ` ×${n}` : ''}
          <small>${B.perDay} ${Goods.name(B.good).toLowerCase()}/día${recipe} · mantenimiento ${B.upkeep}/día${status}</small></span>
          <button data-act="build" data-id="${B.id}" ${s.canBuild(c, B.id) ? '' : 'disabled'}>Construir ${coin()}${B.cost}</button></div>`;
    };
    const note = has ? '' : '<p class="hint">Primero compra un almacén: los edificios dejan ahí lo que producen.</p>';
    return `<div class="build">
      <section><h3>Almacén</h3>${wh}</section>
      <section><h3>Edificios: producen para ti cada día (máx. ${Buildings.MAX_PER_TYPE} de cada)</h3>${note}${Buildings.forCity(c).map(row).join('')}
        <p class="hint">Los talleres gastan de tu almacén las materias que necesitan; tráelas en el barco y déjalas en el almacén.</p></section>
    </div>`;
  },
  act(act, d, w) {
    const s = w.state, c = w.city;
    if (act === 'warehouse') return s.buyWarehouse(c.id) ? `Ya tienes almacén en ${c.name}.` : 'No tienes monedas suficientes.';
    if (act === 'build') {
      const B = Buildings.forGood(d.id);
      return s.build(c, d.id) ? `Has construido: ${B.name}. Producirá desde mañana.` : 'No puedes construirlo.';
    }
    return '';
  },
};
