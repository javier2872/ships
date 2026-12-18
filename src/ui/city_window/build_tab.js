// Pestaña Ciudad: comprar tu almacén en la ciudad y construir edificios que producen para ti
// las mercancías de esa ciudad. Lo que producen va a tu almacén en tiempo real (también con el juego cerrado).
import { Goods } from '../../data/goods.js';
import { Buildings } from '../../data/buildings.js';
import { coin, decimal, goodImg as gi, stopReason } from '../format.js';
import { BUTTON_ICONS } from '../button_icons.js';
import { matsText, priceText } from './dock_tab.js';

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
      <div class="col"><section><h3>Almacén</h3>${wh}</section>
      <section><h3>Tu puerto: amarres para tus barcos</h3>${portRow(s, c)}</section></div>
      <section><h3>Edificios: producen para ti también con el juego cerrado (máx. ${Buildings.MAX_PER_TYPE} de cada)</h3>${note}${Buildings.forCity(c).map(row).join('')}
        <p class="hint">Los talleres gastan de tu almacén las materias que necesitan; tráelas en el barco y déjalas en el almacén.</p></section>
    </div>`;
  },
  act(act, d, w) {
    const s = w.state,
      c = w.city;
    if (act === 'port')
      return s.upgradePort(c.id)
        ? `Puerto ampliado: ${s.portInfo(c.id).name.toLowerCase()}, ${s.portBerths(c.id)} amarres.`
        : 'No se ha podido ampliar.';
    if (act === 'warehouse') return s.buyWarehouse(c.id) ? `Ya tienes almacén en ${c.name}.` : 'No tienes monedas suficientes.';
    if (act === 'build') {
      const B = Buildings.forGood(d.id);
      return s.build(c, d.id) ? `Has construido: ${B.name}. Ya está produciendo.` : 'No puedes construirlo.';
    }
    return '';
  },
};

// fila del puerto: cuántos amarres tienes y cuántos ocupan tus barcos, y ampliarlo (muelle alargado,
// dársena propia) con lo que cuesta, de dónde sale la madera y el mantenimiento
function portRow(s, c) {
  const info = s.portInfo(c.id),
    p = s.portPlan(c.id);
  const now = `${info.name} · ${s.portUsed(c.id)}/${info.berths} amarres ocupados`;
  if (!p)
    return `<div class="row" data-port>${BUTTON_ICONS.atracar}<span class="nm">${now}<small>Tu puerto ya está al máximo (${info.berths} amarres) · mantenimiento ${info.upkeep} monedas/hora</small></span></div>`;
  const N = p.next,
    how = p.ok ? `${N.coins} monedas${p.mats.length ? ' + ' + matsText(p) : ''}` : `${priceText(N.coins, N.goods)} · ${p.why}`;
  const what =
    p.level === 1 ? 'el muelle sale más mar adentro, con 2 amarres más en la punta' : 'un muelle propio al lado, con un amarre más';
  return `<div class="row" data-port>${BUTTON_ICONS.atracar}<span class="nm">${now}
      <small>Sin amarre libre no puedes atracar aquí ni comprar un barco. Ampliar a ${N.name.toLowerCase()}: ${what} (${N.berths} amarres) · ${how} · mantenimiento ${N.upkeep} monedas/hora</small></span>
      <button data-act="port" ${p.ok ? '' : 'disabled'}>Ampliar ${coin()}${p.cost}</button></div>`;
}
