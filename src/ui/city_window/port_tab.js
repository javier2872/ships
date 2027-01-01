// Pestaña Muelle: donde se carga y descarga el barco. A la izquierda, tu barco con su bodega (cada
// hueco, un espacio; cada mercancía ocupa según su tamaño, Goods.size); a la derecha, tu almacén
// en la ciudad para cargar y descargar (warehouse_tab.js) o, si no lo tienes, un aviso.
// El armamento está en el Astillero (dock_tab.js) y los marineros en Tripulación (crew_tab.js).
import { Goods } from '../../data/goods.js';
import { ShipModel } from '../../ship/model3d.js';
import { lock, lockedOwner, shipAway, decimal, fireArrowIcon, iconImg } from '../format.js';
import { BALANCE as B } from '../../game/balance.js';
import { WarehouseView } from './warehouse_tab.js';

// los huecos de la bodega: cada hueco, un espacio (½ ánfora, 3 un tronco…); los de la carga de una
// misión llevan candado
function holdSlots(s) {
  const units = [];
  let room = 0;
  const fill = (id, space, locked) => {
    const to = Math.round(room + space);
    for (let i = Math.round(room); i < to; i++) units.push([id, locked]);
    room += space;
  };
  for (const [id, n] of Object.entries(s.cargo)) {
    const k = Math.min(n, s.locked(id));
    fill(id, (n - k) * Goods.size(id), false);
    fill(id, k * Goods.size(id), true);
  }
  const A = B.SHIP;
  if (s.fireArrows) fill('fuego', s.arrowBoxes * A.FIRE_ARROWS.space, false); // cajas de flechas de fuego
  if (s.arrows) fill('flechas', s.arrowBundles * A.ARROWS.space, false); // haces de flechas
  return Array.from({ length: s.capacity }, (_, i) => slotHTML(units[i])).join('');
}
function slotHTML(u) {
  if (!u) return '<span class="slot"></span>';
  const [id, locked] = u;
  if (id === 'fuego') return `<span class="slot full">${fireArrowIcon}</span>`;
  if (id === 'flechas') return `<span class="slot full">${iconImg('arcos')}</span>`;
  return `<span class="slot full${locked ? ' locked' : ''}"><img src="${Goods.dataURL(id)}" alt="${Goods.name(id)}">${locked ? lock : ''}</span>`;
}
// la lista de lo que lleva la bodega (con lo que ocupa cada carga)
function holdList(s) {
  const A = B.SHIP;
  const goods = Object.entries(s.cargo).map(([id, n]) => {
    const k = Math.min(n, s.locked(id));
    return `<span class="ld"><img src="${Goods.dataURL(id)}" alt="">${Goods.name(id)} ${n} <small>(ocupa ${decimal(n * Goods.size(id))})</small>${k ? ` (${lock}${k} ${lockedOwner(s, id)} · ${decimal(k * Goods.size(id))} huecos)` : ''}</span>`;
  });
  if (s.arrows)
    goods.push(
      `<span class="ld">${iconImg('arcos')}Flechas ${s.arrows} <small>(${s.arrowBundles} ${s.arrowBundles === 1 ? 'haz' : 'haces'}, ocupa ${decimal(s.arrowBundles * A.ARROWS.space)})</small></span>`,
    );
  if (s.fireArrows)
    goods.push(
      `<span class="ld">${fireArrowIcon}Flechas de fuego ${s.fireArrows} <small>(${s.arrowBoxes} ${s.arrowBoxes === 1 ? 'caja' : 'cajas'}, ocupa ${decimal(s.arrowBoxes * A.FIRE_ARROWS.space)})</small></span>`,
    );
  return goods.join('') || '<span class="ld empty">La bodega está vacía</span>';
}

export const PortTab = {
  render(w) {
    const s = w.state,
      slots = holdSlots(s),
      list = holdList(s);
    return `<div class="port">
      <section class="ship"><canvas class="shipPic"></canvas>
        ${s.voyage ? `<h3>Bodega</h3>${shipAway(s)}` : `<h3>Bodega ${decimal(s.cargoUsed)}/${s.capacity} <small>de espacio</small></h3><div class="load">${list}</div><div class="hold">${slots}</div>`}</section>
      <section class="crewArms wh">${
        s.hasWarehouse(w.city.id)
          ? WarehouseView.render(w)
          : `<h3>Tu almacén en ${w.city.name}</h3><p class="hint">No tienes almacén en ${w.city.name}. Se compra en la pestaña Ciudad (guarda hasta ${WarehouseView.capacity} de espacio) para dejar mercancía y construir edificios.</p>`
      }</section></div>`;
  },

  // dibujo del barco atracado, visto de lado y un poco desde arriba
  after(body, w) {
    const cv = body.querySelector('.shipPic');
    if (!cv) return;
    const DPR = Math.min(2, window.devicePixelRatio || 1),
      W = cv.clientWidth,
      H = cv.clientHeight;
    cv.width = W * DPR;
    cv.height = H * DPR;
    const g = cv.getContext('2d');
    g.scale(DPR, DPR);
    const sea = g.createLinearGradient(0, H * 0.45, 0, H);
    sea.addColorStop(0, '#5fa9c9');
    sea.addColorStop(1, '#2f7fa6');
    g.fillStyle = '#efe2c2';
    g.fillRect(0, 0, W, H);
    g.fillStyle = sea;
    g.fillRect(0, H * 0.62, W, H * 0.38);
    const ship = w.getShip(),
      z = Math.min(W / (150 * Math.max(1, w.state.shipLen)), H / 85); // el gran gaulo es más largo
    ship.hullPct = w.state.hull; // el casco de ahora: recién reparado, ya se ve arreglado (main.js lo pone en cada fotograma)
    const st = Object.assign(ship.renderState(), {
      h: Math.PI + 0.25,
      heel: 0,
      pitch: 0,
      bob: 0,
      moor: null,
      rowMode: 0,
      rowK: 0,
      stow: 1,
      yard: 1.4,
      fill: 0,
      reef: 0.12,
      len: w.state.shipLen,
      shields: w.state.defenses.escudos,
      hides: w.state.defenses.pieles,
      lead: w.state.defenses.plomo,
    });
    ShipModel.render(g, W / 2, H * 0.7, z, st);
  },

  act(act, d, w) {
    return WarehouseView.act(act, d, w);
  },
};
