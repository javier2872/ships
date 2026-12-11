// Pestaña Dársena: tu barco, el estado del casco y su reparación con madera y monedas. La madera
// sale primero de tu bodega, después de tu almacén en esta ciudad y, si falta, del mercado (solo
// si la ciudad produce madera). La lógica está en game/state_hull.js.
import { BALANCE as B } from '../../game/balance.js';
import { iconImg as ic, goodImg, strengthColor } from '../format.js';
import { PortTab } from './port_tab.js';

// frase con los daños según la vida del casco
function damageText(h) {
  if (h >= 100) return 'El casco está perfecto.';
  if (h >= 75) return 'Algunos arañazos y tablas rozadas: nada grave.';
  if (h >= 50) return 'Tablas sueltas en la amura y una vía de agua pequeña.';
  if (h >= 25) return 'Vía de agua: el barco va un 15 % más lento.';
  return 'Vía de agua grande: el barco va un 30 % más lento y puede hundirse.';
}

export const DockTab = {
  render(w) {
    const s = w.state,
      cid = w.city.id,
      h = Math.ceil(s.hull),
      src = s.woodSources(cid);
    const plan10 = s.repairPlan(cid, B.REPAIR_PER_WOOD),
      planAll = s.repairPlan(cid);
    const costText = p => {
      const wood = p.wood.cargo + p.wood.warehouse + p.wood.buy;
      return `${wood} madera${p.wood.buy ? ` (${p.wood.buy} comprada, ${p.buyCost} monedas)` : ''} + ${p.labor} monedas de mano de obra`;
    };
    const row = (p, label, n) =>
      `<div class="row" data-repair="${n}">${goodImg('madera')}<span class="nm">${label}<small>${p.points ? costText(p) : p.why}</small></span>
        <button data-act="repair" data-pts="${p.points}" ${p.ok ? '' : 'disabled'}>Reparar ${p.ok ? `${ic('moneda')}${p.cost}` : ''}</button></div>`;
    return `<div class="port dock">
      <section class="ship"><canvas class="shipPic"></canvas>
        <h3>Estado del casco</h3>
        <div class="hullBar"><div class="track"><div class="fill" style="width:${h}%;background:${strengthColor(h / 100)}"></div></div><b>${h}/100</b></div>
        <p class="hint">${damageText(h)}</p></section>
      <section class="crewArms">
        <h3>Reparar en la dársena</h3>
        ${row(plan10, `Reparar ${Math.min(B.REPAIR_PER_WOOD, s.hullMissing)} puntos`, 10)}
        ${row(planAll, `Reparar todo (${s.hullMissing} puntos)`, 'all')}
        <h3>Madera para la reparación</h3>
        <div class="row">${goodImg('madera')}<span class="nm">En tu bodega: ${src.cargo}<small>se usa primero</small></span></div>
        <div class="row">${goodImg('madera')}<span class="nm">En tu almacén de ${w.city.name}: ${src.warehouse}<small>después</small></span></div>
        <div class="row">${goodImg('madera')}<span class="nm">${src.sells ? `En el mercado: ${src.market}` : 'El mercado no vende madera'}<small>${src.sells ? 'si falta, se compra' : 'la madera se compra en Berito'}</small></span></div>
        <p class="hint">Cada madera repara ${B.REPAIR_PER_WOOD} puntos; la mano de obra cuesta ${B.REPAIR_COINS * 10} monedas por cada ${B.REPAIR_PER_WOOD}.</p>
      </section></div>`;
  },
  after: (body, w) => PortTab.after(body, w),
  act(act, d, w) {
    if (act !== 'repair') return '';
    const n = w.state.repair(w.city.id, +d.pts);
    return n ? `Casco reparado: +${n} puntos.` : 'No se ha podido reparar.';
  },
};
