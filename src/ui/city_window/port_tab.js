// Pestaña Puerto: tu barco con su bodega (cada hueco, un espacio; cada mercancía ocupa según su
// tamaño, Goods.size) y el armamento (uno por
// marinero como máximo). Los marineros se contratan y despiden en la Dársena (dock_tab.js).
import { Goods } from '../../data/goods.js';
import { ShipModel } from '../../ship/model3d.js';
import { GameState, WEAPONS } from '../../game/state.js';
import { iconImg as ic, lock, shipAway, decimal } from '../format.js';

export const PortTab = {
  render(w) {
    const s = w.state,
      G = GameState;
    // cada hueco, un espacio (½ ánfora, 3 un tronco…); los de la carga de una misión llevan candado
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
    const slots = Array.from({ length: G.CAPACITY }, (_, i) =>
      units[i]
        ? `<span class="slot full${units[i][1] ? ' locked' : ''}"><img src="${Goods.dataURL(units[i][0])}" alt="${Goods.name(units[i][0])}">${units[i][1] ? lock : ''}</span>`
        : '<span class="slot"></span>',
    ).join('');
    const list =
      Object.entries(s.cargo)
        .map(([id, n]) => {
          const k = Math.min(n, s.locked(id));
          return `<span class="ld"><img src="${Goods.dataURL(id)}" alt="">${Goods.name(id)} ${n} <small>(ocupa ${decimal(n * Goods.size(id))})</small>${k ? ` (${lock}${k} de misión)` : ''}</span>`;
        })
        .join('') || '<span class="ld empty">La bodega está vacía</span>';
    const wrow = ([
      k,
      W,
    ]) => `<div class="row" data-weapon="${k}">${ic(k)}<span class="nm">${W.name}<small>${s.weapons[k]} de ${s.crew} marineros</small></span>
      <button data-act="buyWeapon" data-id="${k}" ${s.weapons[k] < s.crew && s.money >= W.price ? '' : 'disabled'}>Comprar ${ic('moneda')}${W.price}</button>
      <button data-act="sellWeapon" data-id="${k}" ${s.weapons[k] > 0 ? '' : 'disabled'}>Vender</button></div>`;
    return `<div class="port">
      <section class="ship"><canvas class="shipPic"></canvas>
        ${s.voyage ? `<h3>Bodega</h3>${shipAway(s)}` : `<h3>Bodega ${decimal(s.cargoUsed)}/${G.CAPACITY} <small>de espacio</small></h3><div class="hold">${slots}</div><div class="load">${list}</div>`}</section>
      <section class="crewArms">
        <h3>Marineros</h3>
        <div class="row" data-crew>${ic('marinero')}<span class="nm">${s.crew} marineros${s.captain ? ' y capitán' : ''}<small>moral media ${Math.round(s.moraleAvg)} · contrata, despide y elige capitán en la Dársena</small></span>
          <button data-tab="darsena">Ir a la Dársena</button></div>
        <h3>Armamento</h3>${Object.entries(WEAPONS).map(wrow).join('')}
        <p class="hint">Las armas se revenden a mitad de precio. Servirán para defenderte de los piratas.</p>
      </section></div>`;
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
      z = Math.min(W / 150, H / 85);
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
    });
    ShipModel.render(g, W / 2, H * 0.7, z, st);
  },

  act(act, d, w) {
    const s = w.state;
    if (act === 'buyWeapon') return s.buyWeapon(d.id) ? 'Has comprado ' + WEAPONS[d.id].one + '.' : 'No puedes comprar más.';
    if (act === 'sellWeapon') return s.sellWeapon(d.id) ? 'Has vendido ' + WEAPONS[d.id].one + '.' : '';
    return '';
  },
};
