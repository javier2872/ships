// Ficha de tu barco, encima del mapa de la región: se abre con «Ver barco» en el perfil del jugador
// («Tus barcos»). A la izquierda, una escena pequeña que se mueve: el barco navegando por el mar (con
// sus olas y su estela) o atracado junto al muelle. A la derecha, dónde está, el casco, la bodega
// (con candado la carga de las misiones), el armamento y las defensas. Atracado, el botón
// «Entrar en …» cierra el mapa y abre la ciudad en el Muelle. Se cierra con la ✕, tocando el mapa o
// al cerrar el mapa. Solo lee la partida; el texto se repinta si algo cambia y la escena cada fotograma.
import { Goods } from '../data/goods.js';
import { BALANCE as B } from '../game/balance.js';
import { ShipModel } from '../ship/model3d.js';
import { Ship } from '../ship/physics.js';
import { goodImg, iconImg, lock, decimal, escapeHTML, fireArrowIcon, strengthColor } from './format.js';

const KNOT = Ship.KNOT; // u/s por nudo
// rumbo con que se dibuja el barco en la escena: de tres cuartos, hacia arriba a la izquierda (en pantalla,
// ShipModel pone la proa hacia (cos h, −sen h))
const VIEW_H = 2.4;

// dónde está el barco: «Atracado en Tiro», «Navegando cerca de Sidón»… (también lo usa el perfil)
export function shipWhere(state, land, ship) {
  const v = state.voyage;
  if (v) return `De viaje con el capitán hacia ${state.cityName(v.to)}`;
  if (ship.mode === 'docked') return `Atracado en ${ship.port.name}`;
  if (ship.mode === 'docking') return `Atracando en ${ship.port.name}`;
  if (ship.mode === 'undocking') return `Zarpando de ${ship.port.name}`;
  let best = null,
    bd = Infinity;
  for (const c of land.cities) {
    const d = Math.hypot(c.port[0] - ship.x, c.port[1] - ship.y);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best ? `Navegando cerca de ${best.name}` : 'Navegando';
}

export class ShipCard {
  constructor(el, { state, land, getShip, onEnter }) {
    /** @type {HTMLElement} */
    this.el = el;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.getShip = getShip;
    this.onEnter = onEnter; // atracado: entrar en la ciudad del barco
    this.isOpen = false;
    this.key = '';
    this.t = 0; // tiempo de la escena (s)
    /** @type {HTMLCanvasElement | null} */
    this.cv = null;
    el.addEventListener('pointerdown', e => e.stopPropagation()); // tocar la ficha no toca el mapa de debajo
    el.addEventListener('click', e => {
      if (e.target.closest('.x')) this.close();
      else if (e.target.closest('[data-act="enter"]') && this.canEnter) this.onEnter();
    });
  }
  // atracado de verdad (no de viaje con el capitán): se puede entrar en su ciudad
  get canEnter() {
    return this.getShip().mode === 'docked' && !this.state.voyage;
  }
  // la escena: barco en el mar (navegando o de viaje) o atracado (atracado, atracando o zarpando)
  get atSea() {
    return !!this.state.voyage || this.getShip().mode === 'sail';
  }
  open() {
    this.isOpen = true;
    this.key = '';
    this.el.classList.add('on');
    this.update(0);
  }
  close() {
    this.isOpen = false;
    this.el.classList.remove('on');
  }
  // tamaño y posición: encima del mapa, a la derecha del perfil (lo pone el mapa de la región)
  place(panelW, I) {
    Object.assign(this.el.style, {
      left: 8 + I.left + (panelW ? panelW + 8 : 0) + 'px',
      right: 8 + I.right + 'px',
      top: 8 + I.top + 'px',
      bottom: 8 + I.bottom + 'px',
    });
  }
  // cada fotograma con el mapa abierto: repinta el texto si cambió y mueve la escena
  update(dt) {
    if (!this.isOpen) return;
    this.t += dt;
    const key = this.keyNow();
    if (key !== this.key) {
      this.key = key;
      this.el.innerHTML = this.render();
      this.cv = this.el.querySelector('canvas');
    }
    this.drawScene();
  }
  keyNow() {
    const s = this.state,
      ship = this.getShip();
    return JSON.stringify([
      s.cargo,
      s.weapons,
      s.defenses,
      s.fireArrows,
      s.arrows,
      Math.ceil(s.hull),
      s.crew,
      Math.round(s.moraleAvg),
      s.shipName,
      s.shipLevel,
      s.active.length,
      shipWhere(s, this.land, ship),
      this.atSea ? Math.round((ship.groundSpeed / KNOT) * 2) : 0,
      s.voyage ? Math.round(s.voyageProgress * 20) : 0,
    ]);
  }

  // ---------------------------------------------------------------- texto
  render() {
    const s = this.state,
      ship = this.getShip();
    const kn = !s.voyage && ship.mode === 'sail' ? ` · ${decimal(Math.round((ship.groundSpeed / KNOT) * 10) / 10)} nudos` : '';
    const where = escapeHTML(shipWhere(s, this.land, ship));
    const h = Math.ceil(s.hull);
    return `<div class="hd"><div><b>«${escapeHTML(s.shipName)}»</b><small>${s.shipInfo.name} · ${where}${kn}</small></div>
        <button class="x" aria-label="Cerrar">✕</button></div>
      <div class="bd"><div class="scene"><canvas></canvas><span class="tag">${this.atSea ? 'Navegando' : where}</span></div>
      <div class="info">${this.voyageLine()}
        <h4>Casco ${h}/100 · ${s.crew} marineros · moral ${Math.round(s.moraleAvg)}</h4>
        <div class="bar"><i style="width:${h}%;background:${strengthColor(h / 100)}"></i></div>
        <h4>Bodega ${decimal(s.cargoUsed)}/${s.capacity}</h4>${this.hold()}
        <h4>Armamento</h4>${this.arms()}
        <h4>Defensas</h4>${this.defenses()}
        ${this.canEnter ? `<button class="go" data-act="enter">Entrar en ${escapeHTML(ship.port.name)}</button>` : ''}</div></div>`;
  }
  voyageLine() {
    const v = this.state.voyage;
    if (!v) return '';
    const left = Math.max(0, Math.ceil((v.end - this.state.t) / 60000));
    return `<p class="away">Tu capitán lo lleva a ${escapeHTML(this.state.cityName(v.to))}: llega en ${left} min.</p>`;
  }
  // lo que llevas en la bodega: cantidad de cada cosa y, con candado, la de las misiones (las flechas
  // de fuego, que también ocupan bodega, van con el armamento)
  hold() {
    const s = this.state;
    const items = Object.entries(s.cargo).map(([id, n]) => {
      const k = Math.min(n, s.locked(id));
      return `<span class="it">${goodImg(id)}${Goods.name(id)} <b>${n}</b>${k ? ` <small class="lk">${lock}${k}</small>` : ''}</span>`;
    });
    return items.length ? `<div class="g">${items.join('')}</div>` : '<p class="empty">La bodega está vacía.</p>';
  }
  // armas: cuántas de cuántos marineros, y las flechas de fuego (se disparan con las Flechas)
  arms() {
    const s = this.state;
    const items = Object.entries(B.WEAPONS).map(
      ([k, W]) => `<span class="it">${iconImg(k)}${W.name} <b>${s.weapons[k]}</b><small>/${s.crew}</small></span>`,
    );
    items.push(`<span class="it">${iconImg('arcos')}Flechas <b>${s.arrows}</b></span>`);
    items.push(`<span class="it">${fireArrowIcon}Flechas de fuego <b>${s.fireArrows}</b></span>`);
    return `<div class="g">${items.join('')}</div>`;
  }
  defenses() {
    const s = this.state;
    return `<div class="g">${Object.entries(B.SHIP.DEFENSES)
      .map(([id, D]) => `<span class="it ${s.defenses[id] ? 'have' : 'no'}">${s.defenses[id] ? '✓' : '·'} ${D.name}</span>`)
      .join('')}</div>`;
  }

  // ---------------------------------------------------------------- escena
  drawScene() {
    const cv = this.cv;
    if (!cv) return;
    const r = cv.getBoundingClientRect(),
      k = Math.min(2, window.devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    if (cv.width !== Math.round(r.width * k)) cv.width = Math.round(r.width * k);
    if (cv.height !== Math.round(r.height * k)) cv.height = Math.round(r.height * k);
    const ctx = cv.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const W = r.width,
      H = r.height,
      z = Math.min(0.9, Math.min(W, H) / 200);
    if (this.atSea) this.drawSailing(ctx, { W, H, z });
    else this.drawDocked(ctx, { W, H, z });
  }
  // barco navegando: el mar pasa por debajo (olas y estela hacia atrás) y el barco cabecea un poco
  drawSailing(ctx, { W, H, z }) {
    const t = this.t,
      ship = this.getShip();
    const v = this.state.voyage ? 45 : Math.max(8, ship.groundSpeed);
    const st = this.shipState({ sailing: true });
    sea(ctx, W, H);
    // las olas se mueven hacia la popa (al revés del rumbo con que se dibuja el barco)
    const back = { x: -Math.cos(VIEW_H), y: Math.sin(VIEW_H) * ShipModel.SE }; // hacia la popa, en pantalla
    waves(ctx, { W, H, ox: back.x * v * t * z, oy: back.y * v * t * z });
    const cx = W / 2,
      cy = H * 0.48;
    wake(ctx, { cx, cy, back, z: z * (ship.len || 1), t });
    ShipModel.render(ctx, cx, cy, z, st);
  }
  // barco atracado junto al muelle, con la tierra a la derecha y el mar que apenas se mueve
  drawDocked(ctx, { W, H, z }) {
    sea(ctx, W, H);
    waves(ctx, { W, H, ox: Math.sin(this.t * 0.6) * 6, oy: 0 });
    ctx.fillStyle = '#d9c79c'; // tierra
    ctx.fillRect(W * 0.78, 0, W, H);
    ctx.fillStyle = '#c9b27e';
    ctx.fillRect(W * 0.78, 0, 4, H);
    const py = H * 0.62; // muelle
    ctx.fillStyle = '#7a5a2a';
    ctx.fillRect(W * 0.2, py, W * 0.6, 9 * z + 4);
    ctx.fillStyle = '#5a3d1a';
    for (let x = W * 0.24; x < W * 0.78; x += 22 * z + 6) ctx.fillRect(x, py + 9 * z + 4, 3, 6);
    ShipModel.render(ctx, W * 0.47, py - 34 * z, z, this.shipState({ sailing: false }));
  }
  // el estado del barco para dibujarlo: el de verdad (vela, remos, escudos…) con el rumbo de la escena
  shipState({ sailing }) {
    const ship = this.getShip(),
      st = ship.renderState();
    const bob = Math.sin(this.t * 1.7);
    Object.assign(st, { h: sailing ? VIEW_H : 0, moor: null, rowK: 0, rowMode: 0, bob: bob * 0.8, pitch: sailing ? bob * 0.03 : 0 });
    if (this.state.voyage) Object.assign(st, { reef: 0, fill: 0.7, stow: 1, luff: 0.1 }); // de viaje: vela izada
    if (!sailing) Object.assign(st, { stow: 1, reef: 1, heel: 0 });
    return st;
  }
}

// ---------------------------------------------------------------- dibujo de la escena
function sea(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f7fae');
  g.addColorStop(1, '#1d5f8a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
// crestas de ola en una rejilla que se desplaza (ox, oy) y se repite
function waves(ctx, { W, H, ox, oy }) {
  const S = 46;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let j = -1; j < H / S + 1; j++)
    for (let i = -1; i < W / S + 1; i++) {
      const x = i * S + ((((ox + (j % 2) * S * 0.5) % S) + S) % S),
        y = j * S + (((oy % S) + S) % S);
      ctx.moveTo(x + 6, y);
      ctx.arc(x, y, 6, 0, Math.PI, true);
    }
  ctx.stroke();
}
// estela: dos líneas que salen de la popa hacia atrás y se abren, con espuma que parpadea
function wake(ctx, { cx, cy, back, z, t }) {
  const L = 140 * z,
    sx = cx + back.x * 48 * z,
    sy = cy + back.y * 48 * z;
  const nx = -back.y,
    ny = back.x;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 + 0.15 * Math.sin(t * 4 + side)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + back.x * L + nx * side * L * 0.35, sy + back.y * L + ny * side * L * 0.35);
    ctx.stroke();
  }
}
