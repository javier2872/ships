// Interfaz del juego (todo lo que va encima del mar): brújula, minimapa, botones (vela, mapa,
// zoom), aviso de puerto con los botones Atracar / Zarpar y «Entrar en …», ficha de ciudad,
// ventana de la ciudad (cuando estás atracado) y mapa de la región.
// main.js la crea y la llama en cada fotograma con ui.update().
import { Compass } from './compass.js';
import { CityCard } from './city_card.js';
import { Minimap } from './minimap.js';
import { RegionMap } from './region_map.js';
import { CityWindow } from './city_window/city_window.js';
import { Goods } from '../data/goods.js';

export class UI {
  constructor({ ship, land, wind, cam, world, zoomBy, state }) {
    Object.assign(this, { ship, land, wind, cam, world, zoomBy, state });
    const $ = id => document.getElementById(id);
    this.el = { toast: $('toast'), res: $('toast').querySelector('.res'), dock: $('dock'), enter: $('enterCity'), sail: $('sail') };
    this.compass = new Compass($('compass'));
    this.card = new CityCard($('cityCard'));
    this.regionMap = new RegionMap($('regionMap'), land, () => ship, c => this.openCard(c));
    this.regionMap.isBlocked = () => this.cardOpen;          // con la ficha abierta, tocar el mapa la cierra
    this.regionMap.onBlockedTap = () => this.closeCard();
    this.regionMap.onClose = () => this.closeCard();
    this.cityWin = new CityWindow($('cityWin'), { state, getShip: () => ship });
    this.minimap = new Minimap($('minimap'), { world, wind, land, cam, ship, onTap: () => this.openMap() });
    this.initButtons($);
    this.portKey = '';
  }

  // ---------------------------------------------------------------- ficha de ciudad
  get cardOpen() { return this.card.isOpen; }
  openCard(c) { this.card.open(c); }
  closeCard() { this.card.close(); }
  // toque corto en el mar: sobre el nombre de una ciudad abre su ficha (o, si estás atracado en
  // ella, la ventana de la ciudad); en otro sitio cierra la ficha
  tapAt(x, y) {
    const c = this.land.labelAt(x, y);
    if (c && this.ship.mode === 'docked' && c === this.ship.port) { this.closeCard(); this.openCity(); }
    else if (c) this.openCard(c); else this.closeCard();
  }
  openCity(tab) { if (this.ship.mode === 'docked') this.cityWin.open(this.ship.port, tab); }

  // ---------------------------------------------------------------- botones
  initButtons($) {
    this.el.sail.onclick = () => this.toggleSail();
    $('mapBtn').onclick = () => this.openMap();
    $('zin').onclick = () => this.zoomBy(1.25);
    $('zout').onclick = () => this.zoomBy(1 / 1.25);
    this.el.enter.onclick = () => this.openCity();
    // panel de recursos bajo el aviso del puerto: abre la ficha (o la ventana de la ciudad si estás atracado)
    this.el.res.addEventListener('pointerdown', e => e.stopPropagation());
    this.el.res.onclick = () => {
      const s = this.ship, c = s.mode === 'sail' ? this.land.portNear(s.x, s.y) : s.port;
      if (!c) return;
      if (s.mode === 'docked') this.openCity(); else this.openCard(c);
    };
    this.el.dock.onclick = () => {
      const s = this.ship;
      if (s.mode === 'sail') { const c = this.land.portNear(s.x, s.y); if (c) s.dock(c); }
      else if (s.mode === 'docked') s.undock();
    };
  }
  openMap() { this.closeCard(); this.regionMap.open(); }
  toggleSail() {
    if (this.ship.mode !== 'sail') return;
    this.ship.sailUp = !this.ship.sailUp;
    this.syncSailBtn();
  }
  syncSailBtn() {
    this.el.sail.textContent = this.ship.sailUp ? '⛵ Arriar vela' : '⛵ Izar vela';
    this.el.sail.style.opacity = this.ship.mode === 'sail' ? 1 : 0.4;
  }

  // ---------------------------------------------------------------- aviso de puerto + Atracar / Zarpar
  updatePort() {
    const s = this.ship, near = this.land.portNear(s.x, s.y);
    const c = s.mode === 'sail' ? near : s.port;
    let msg = '', btn = '', enter = '';
    if (s.mode === 'sail' && c) { msg = '⚓ Puerto de ' + c.name; btn = c.berths && c.berths.length ? '⚓ Atracar' : ''; }
    else if (s.mode === 'docking') msg = '⚓ Atracando en ' + c.name + '…';
    else if (s.mode === 'docked') { msg = '⚓ Atracado en ' + c.name; btn = '⛵ Zarpar'; enter = 'Entrar en ' + c.name; }
    else if (s.mode === 'undocking') msg = '⛵ Zarpando de ' + c.name + '…';
    if (s.mode !== 'docked' && this.cityWin.isOpen) this.cityWin.close();
    const key = msg + '|' + btn + '|' + enter + '|' + (msg && c ? c.id : '');
    if (key === this.portKey) return;                       // solo se toca el DOM cuando cambia
    this.portKey = key;
    this.el.toast.querySelector('b').textContent = msg;
    this.el.toast.classList.toggle('on', !!msg);
    // debajo del aviso: lo que la ciudad produce (▲) y necesita (▼), mientras dura el aviso
    const ic = ids => ids.map(id => `<img src="${Goods.dataURL(id)}" alt="${Goods.name(id)}">`).join('');
    this.el.res.innerHTML = msg && c ? `<span class="p"><i>▲</i>${ic(c.produce || [])}</span><span class="n"><i>▼</i>${ic(c.needs || [])}</span>` : '';
    this.el.res.dataset.city = msg && c ? c.id : '';
    this.el.res.classList.toggle('on', !!(msg && c));
    this.el.dock.textContent = btn;
    this.el.dock.classList.toggle('on', !!btn);
    this.el.enter.textContent = enter;
    this.el.enter.classList.toggle('on', !!enter);
    this.syncSailBtn();
  }

  // zona libre de la pantalla para la etiqueta del puerto: sin brújula, minimapa ni botones de la
  // derecha, por debajo del aviso de arriba y por encima de los botones de abajo
  safeRect(VW, VH) {
    const t = this.el.toast, top = t.classList.contains('on') ? t.offsetTop + t.offsetHeight + 8 : 64;   // debajo del aviso (y sus recursos)
    if (this._safe && this._safe.VW === VW && this._safe.VH === VH && this._safe.y0 === top) return this._safe;
    const R = id => document.getElementById(id).getBoundingClientRect();
    const right = Math.min(R('minimap').left, R('btns').left);
    this._safe = { VW, VH, x0: R('compass').right + 8, x1: right - 8, y0: top, y1: VH - 92 };
    return this._safe;
  }

  // ---------------------------------------------------------------- cada fotograma
  update(dt, VW, VH) {
    this.updatePort();
    this.compass.draw(this.ship);
    this.minimap.draw(dt, VW, VH);
    this.regionMap.draw();
  }
}
