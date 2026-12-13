// Pestaña Ciudad: comprar tu almacén en la ciudad y construir edificios que producen para ti
// las mercancías de esa ciudad. Lo que producen va a tu almacén en tiempo real (también con el juego cerrado).
import { Goods } from '../../data/goods.js';
import { Buildings } from '../../data/buildings.js';
import { coin, decimal, goodImg as gi, stopReason } from '../format.js';

export const BuildTab = {
  render(w) {
    const s = w.state,
      c = w.city,
      WH = Buildings.WAREHOUSE,
      has = s.hasWarehouse(c.id);
    const wh = has
      ? `<div class="row" data-warehouse>${gi('ceramica')}<span class="nm">Tu almacén en ${c.name}<small>${decimal(s.storedUsed(c.id))}/${WH.capacity} de espacio ocupado · mantenimiento ${WH.upkeep} monedas/hora</small></span>
           <button data-tab="muelle">Cargar en el Muelle</button></div>`
      : `<div class="row" data-warehouse>${gi('ceramica')}<span class="nm">Almacén<small>Guarda hasta ${WH.capacity} de espacio en ${c.name}. Hace falta para tener edificios: lo que producen va aquí. Mantenimiento ${WH.upkeep} monedas/hora.</small></span>
           <button data-act="warehouse" ${s.money >= WH.cost ? '' : 'disabled'}>Comprar ${coin()}${WH.cost}</button></div>`;
    const rep = s.lastReport[c.id] || {};
    const row = B => {
      const n = s.count(c.id, B.id),
        r = rep[B.id];
      const recipe = B.inputs.length ? ` · gasta lo mismo de ${B.inputs.map(i => Goods.name(i).toLowerCase()).join(' + ')}` : '';
      let status = '';
      if (n && r) status = ' · ' + (stopReason(r) || 'produciendo');
      return `<div class="row" data-building="${B.id}">${gi(B.good)}<span class="nm">${B.name}${n ? ` ×${n}` : ''}
          <small>${decimal(s.perHourAt(c.id, B.id))} ${Goods.name(B.good).toLowerCase()}/hora${recipe} · mantenimiento ${B.upkeep}/hora${status}</small></span>
          <button data-act="build" data-id="${B.id}" ${s.canBuild(c, B.id) ? '' : 'disabled'}>Construir ${coin()}${B.cost}</button></div>`;
    };
    const note = has ? '' : '<p class="hint">Primero compra un almacén: los edificios dejan ahí lo que producen.</p>';
    return `<div class="build">
      <section><h3>Almacén</h3>${wh}</section>
      <section><h3>Edificios: producen para ti también con el juego cerrado (máx. ${Buildings.MAX_PER_TYPE} de cada)</h3>${note}${Buildings.forCity(c).map(row).join('')}
        <p class="hint">Los talleres gastan de tu almacén las materias que necesitan; tráelas en el barco y déjalas en el almacén.</p></section>
    </div>`;
  },
  act(act, d, w) {
    const s = w.state,
      c = w.city;
    if (act === 'warehouse') return s.buyWarehouse(c.id) ? `Ya tienes almacén en ${c.name}.` : 'No tienes monedas suficientes.';
    if (act === 'build') {
      const B = Buildings.forGood(d.id);
      return s.build(c, d.id) ? `Has construido: ${B.name}. Ya está produciendo.` : 'No puedes construirlo.';
    }
    return '';
  },
};
