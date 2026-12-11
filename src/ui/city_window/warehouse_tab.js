// Pestaña Almacén (solo si tienes almacén en la ciudad): lo que guardas y lo que producen tus
// edificios. Se carga en el barco o se descarga del barco al almacén.
import { Goods } from '../../data/goods.js';
import { Buildings } from '../../data/buildings.js';
import { decimal, held, holdText, shipAway } from '../format.js';

function row(w, id, mode) {
  const s = w.state,
    cid = w.city.id;
  const can = mode === 'toShip' ? s.maxToShip(cid, id) : s.maxToWarehouse(cid, id);
  const btn = (n, label) => `<button data-act="${mode}" data-id="${id}" data-n="${n}" ${can > 0 ? '' : 'disabled'}>${label}</button>`;
  return `<div class="row" data-good="${id}"><img src="${Goods.dataURL(id)}" alt="">
    <span class="nm">${Goods.name(id)}<small>Almacén ${s.stored(cid, id)}${s.voyage ? '' : ' · ' + held(s, id, 'Barco')}</small></span>${btn(1, '+1')}${btn(5, '+5')}${btn(999, 'Todo')}</div>`;
}

export const WarehouseTab = {
  render(w) {
    const s = w.state,
      cid = w.city.id,
      cap = Buildings.WAREHOUSE.capacity;
    const inWh = Object.keys(s.warehouses[cid] || {}),
      inShip = Object.keys(s.cargo);
    const prod = Object.entries(s.buildings[cid] || {})
      .map(([id, n]) => {
        const B = Buildings.forGood(id);
        const k = decimal(Math.round(n * B.perHour * 10) / 10);
        return `+${k} ${Goods.name(id).toLowerCase()}${B.inputs.length ? ` (gasta ${B.inputs.map(i => k + ' ' + Goods.name(i).toLowerCase()).join(' + ')})` : ''}`;
      })
      .join(' · ');
    return `<p class="hint top">Almacén ${decimal(s.storedUsed(cid))}/${cap} · ${s.voyage ? holdText(s) : `Bodega del barco ${decimal(s.cargoUsed)}/${s.constructor.CAPACITY}`}${prod ? ` · Cada hora: ${prod}` : ''}</p>
    <div class="market">
      <section class="buy"><h3>Cargar en el barco</h3>${inWh.map(id => row(w, id, 'toShip')).join('') || '<p class="hint">El almacén está vacío.</p>'}</section>
      <section class="sell"><h3>Dejar en el almacén</h3>${shipAway(s) || inShip.map(id => row(w, id, 'toWarehouse')).join('') || '<p class="hint">La bodega del barco está vacía.</p>'}</section>
    </div>`;
  },
  act(act, d, w) {
    const s = w.state,
      cid = w.city.id,
      n = +d.n;
    if (act === 'toShip') {
      const k = s.toShip(cid, d.id, n);
      return k ? `Has cargado ${k} de ${Goods.name(d.id)} en el barco.` : 'No cabe más en la bodega.';
    }
    if (act === 'toWarehouse') {
      const k = s.toWarehouse(cid, d.id, n);
      return k ? `Has dejado ${k} de ${Goods.name(d.id)} en el almacén.` : 'No cabe más en el almacén.';
    }
    return '';
  },
};
