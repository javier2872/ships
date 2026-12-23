// Mapa de la región a pantalla completa: la costa con las ciudades dibujadas encima, cada una
// con su nombre y lo que produce (▲) y necesita (▼), y la posición de tu barco.
// A la izquierda va el perfil del jugador («Tu casa comercial», ProfilePanel) y el mapa ocupa el
// resto de la pantalla (sin leyenda ni título: al tocar una ciudad se abre su ficha con todo). Las
// ciudades donde tienes almacén llevan una pequeña ánfora en la esquina de su etiqueta.
// Es una pantalla bloqueada: solo se sale con la ✕.
import { Goods } from '../data/goods.js';
import { MathX } from '../core/math.js';
import { Icons, FACTION_EMBLEM } from './icons.js';

// ¿se solapan dos rectángulos { x, y, w, h }? (con un margen vertical m)
const overlap = (a, b, m) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

export class RegionMap {
  // alto de la franja de «Toca una ciudad para ver su ficha», bajo el mapa
  static HINT_H = 30;
  static VIEW_SPAN = 8500; // de norte a sur se ven unas 8.500 u (85 km); el resto, arrastrando el dedo
  static DRAG_MIN = 8; // px que hay que mover el dedo para que sea deslizar y no tocar
  constructor(el, land, getShip, onCity) {
    this.el = el;
    this.land = land;
    this.getShip = getShip;
    this.onCity = onCity;
    // los pone UI: ¿hay algo encima (la ficha)?, tocar con algo encima, al cerrar, panel del perfil y ciudades con almacén
    /** @type {(() => boolean) | null} */
    this.isBlocked = null;
    /** @type {(() => void) | null} */
    this.onBlockedTap = null;
    /** @type {(() => void) | null} */
    this.onClose = null;
    this.hasPanel = false;
    /** @type {((w: number, I: any) => void) | null} */
    this.onLayout = null;
    /** @type {(() => string[]) | null} */
    this.owned = null;
    // ancho del perfil a la izquierda (columna de iconos y panel; lo pone UI) y tocar tu barco
    /** @type {((VW: number) => number) | null} */
    this.panelWidth = null;
    /** @type {(() => void) | null} */
    this.onShipTap = null;
    this.fleetMarks = null; // los demás barcos de la flota: () => [{ rec, n, x, y, h, voyage }] (main.js)
    this.onFleetTap = null; // tocar uno: (id) => manejarlo
    this.fleetAt = []; // dónde se han dibujado [{ id, x, y }]
    /** @type {{ x: number, y: number } | null} dónde se dibujó tu barco (para tocarlo) */
    this.shipAt = null;
    // zona del rumor de piratas que has oído ({ x, y, r } en el mundo) o null; la pone UI
    /** @type {(() => any) | null} */
    this.rumorZone = null;
    // el mercante que escoltas (o null): () => { x, y } (main.js, world/escort.js)
    this.escortMark = null;
    // la ciudad sitiada (o null): { city, arrived }; la pone UI (state_siege.js)
    this.siegeCity = null;
    this.cv = el.querySelector('canvas');
    this.ctx = this.cv.getContext('2d');
    this.hits = [];
    this.scroll = 0; // px deslizados hacia abajo (0 = norte del todo)
    this.maxScroll = 0;
    this.scrollX = 0; // px deslizados hacia el este (0 = oeste del todo)
    this.maxScrollX = 0;
    this.listenDrag();
    this.cv.addEventListener('pointerup', e => {
      const d = this.down;
      this.down = null;
      if (!d || d.drag || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
      if (this.isBlocked && this.isBlocked()) {
        if (this.onBlockedTap) this.onBlockedTap();
        return;
      } // cierra la ficha
      this.tap(e.clientX, e.clientY);
    });
    el.querySelector('.close').addEventListener('click', () => this.close());
    addEventListener('resize', () => {
      if (this.isOpen) {
        this.layout();
        this.draw(0, true);
      }
    });
  }

  get isOpen() {
    return this.el.classList.contains('on');
  }
  open() {
    this.el.classList.add('on');
    this.layout();
    this.centerOnShip();
    this.draw(0, true);
  }
  // arrastrar el dedo (o el ratón) mueve el mapa hacia donde va el dedo. Con el dedo se usan los
  // eventos táctiles (algunos Android no dan bien el movimiento con los de puntero); con el ratón, los de puntero
  listenDrag() {
    const cv = this.cv,
      start = (x, y) => (this.down = { x, y, scroll: this.scroll, scrollX: this.scrollX, drag: false });
    cv.addEventListener('pointerdown', e => start(e.clientX, e.clientY));
    cv.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return; // el dedo va por touchmove
      if (e.buttons) this.drag(e.clientX, e.clientY);
      else this.down = null; // se soltó fuera del mapa
    });
    cv.addEventListener('touchstart', e => {
      if (!this.down) start(e.touches[0].clientX, e.touches[0].clientY);
    });
    cv.addEventListener(
      'touchmove',
      e => {
        e.preventDefault(); // que el navegador no se lleve el gesto
        this.drag(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: false },
    );
    cv.addEventListener('touchend', () => (this.down = null)); // después de pointerup (el toque ya se ha mirado)
    cv.addEventListener('wheel', e => this.scrollTo(this.scroll + e.deltaY, this.scrollX + e.deltaX), { passive: true });
  }
  drag(x, y) {
    const d = this.down;
    if (!d) return;
    const dx = x - d.x,
      dy = y - d.y;
    if (!d.drag && Math.hypot(dx, dy) < RegionMap.DRAG_MIN) return;
    d.drag = true;
    this.scrollTo(d.scroll - dy, d.scrollX - dx);
  }
  // mueve lo que se ve: y px hacia el sur y x px hacia el este (desde el noroeste del mapa)
  scrollTo(y, x = this.scrollX) {
    const v = MathX.clamp(y, 0, this.maxScroll),
      h = MathX.clamp(x, 0, this.maxScrollX);
    if (v === this.scroll && h === this.scrollX) return;
    this.scroll = v;
    this.scrollX = h;
    this.oy = this.top - v;
    this.ox = this.left - h;
    this.draw(0, true);
  }
  // al abrirlo, tu barco en el centro
  centerOnShip() {
    const sh = this.getShip();
    if (!sh) return;
    const p = sh.mapPos || sh;
    this.scrollTo((p.y - this.y0) * this.s - this.mapH / 2, (p.x - this.x0) * this.s - this.viewW / 2);
  }
  close() {
    this.el.classList.remove('on');
    if (this.onClose) this.onClose();
  }

  // márgenes de seguridad de la pantalla (zona de la cámara frontal, barras) en px, leídos de
  // env(safe-area-inset-*) con un elemento invisible (#safeProbe)
  static safeInsets() {
    const el = document.getElementById('safeProbe');
    if (!el) return { top: 0, right: 0, bottom: 0, left: 0 };
    const cs = getComputedStyle(el),
      n = v => parseFloat(v) || 0;
    return { top: n(cs.paddingTop), right: n(cs.paddingRight), bottom: n(cs.paddingBottom), left: n(cs.paddingLeft) };
  }

  layout() {
    const DPR = Math.min(2, window.devicePixelRatio || 1),
      VW = innerWidth,
      VH = innerHeight;
    this.VW = VW;
    this.VH = VH;
    this.DPR = DPR;
    this.cv.width = VW * DPR;
    this.cv.height = VH * DPR;
    const cs = this.land.cities,
      M = this.land.map;
    // zona: de norte a sur todas las ciudades con margen; de oeste a este, mar abierto (donde van
    // los nombres) hasta el interior
    const ys = cs.map(c => c.y),
      xs = cs.map(c => c.x);
    this.y0 = Math.max(0, Math.min(...ys) - 800);
    this.y1 = Math.min(M.h, Math.max(...ys) + 700);
    this.x0 = 0;
    this.x1 = Math.min(M.w, Math.max(...xs) + 1600);
    this.insets = RegionMap.safeInsets();
    // el mapa llena toda la pantalla (alto y ancho), mostrando más mar o más
    // costa según la forma de la pantalla. Márgenes: los bordes de la pantalla más la zona de la cámara frontal (si la hay)
    // a la izquierda, el perfil del jugador (28 % del ancho, entre 200 y 300 px)
    this.panelW = this.hasPanel ? (this.panelWidth ? this.panelWidth(VW) : Math.round(MathX.clamp(VW * 0.28, 200, 300))) : 0;
    const I = this.insets,
      top = 8 + I.top,
      bottom = 8 + I.bottom + RegionMap.HINT_H, // abajo, la franja de «Toca una ciudad…»
      left = 12 + I.left + (this.panelW ? this.panelW + 8 : 0),
      right = VW - 12 - I.right;
    if (this.onLayout) this.onLayout(this.panelW, I);
    // escala: se ven VIEW_SPAN u de norte a sur; de oeste a este, todo el mar (desde x = 0) hasta
    // tierra adentro. Si sobra ancho, más mar al oeste y más tierra al este; si falta, se arrastra
    const viewH = VH - top - bottom,
      s = viewH / Math.min(RegionMap.VIEW_SPAN, this.y1 - this.y0),
      availW = right - left;
    this.x0 = 0;
    this.x1 = 13900; // el polígono de tierra llega a x ≈ 13900
    const extra = availW / s - (this.x1 - this.x0);
    if (extra > 0) {
      this.x1 += extra / 2;
      this.x0 -= extra / 2;
    }
    this.s = s;
    this.contentW = (this.x1 - this.x0) * s; // todo el mapa, de oeste a este
    this.contentH = (this.y1 - this.y0) * s; // y de norte a sur
    this.viewW = Math.min(this.contentW, availW); // lo que se ve
    this.mapW = this.viewW;
    this.mapH = Math.min(this.contentH, viewH);
    this.maxScroll = Math.max(0, this.contentH - this.mapH);
    this.maxScrollX = Math.max(0, this.contentW - this.viewW);
    this.scroll = MathX.clamp(this.scroll, 0, this.maxScroll);
    this.scrollX = MathX.clamp(this.scrollX, 0, this.maxScrollX);
    this.left = left + (availW - this.viewW) / 2; // borde izquierdo de lo que se ve
    this.top = top; // pegado arriba: sin hueco
    this.ox = this.left - this.scrollX; // el oeste del mapa (más a la izquierda si se ha arrastrado)
    this.oy = top - this.scroll; // el norte del mapa (más arriba si se ha arrastrado)
  }

  toM(x, y) {
    return [this.ox + (x - this.x0) * this.s, this.oy + (y - this.y0) * this.s];
  }

  // ¿(x, y) cae en lo que se ve del mapa?
  inView(x, y) {
    return x >= this.left && x <= this.left + this.mapW && y >= this.top && y <= this.top + this.mapH;
  }
  // ¿has tocado tu barco? (con margen para el dedo)
  shipHit(x, y) {
    return !!this.shipAt && Math.hypot(x - this.shipAt.x, y - this.shipAt.y) < 22;
  }
  // lo que hay en (x, y): primero las etiquetas, luego tu barco y por último el punto de la ciudad
  // (atracado, el barco está encima del punto: el punto lleva a la ciudad y la etiqueta, a su ficha)
  tap(x, y) {
    if (!this.inView(x, y)) return; // fuera de lo que se ve del mapa
    const label = this.hitAt(x, y, true);
    if (label) {
      this.onCity(label);
      return;
    }
    const other = this.fleetAt.find(f => Math.hypot(x - f.x, y - f.y) < 18);
    if (other && this.onFleetTap) {
      this.onFleetTap(other.id); // otro barco de tu flota: manejarlo
      return;
    }
    if (this.shipHit(x, y)) {
      // tu barco: ir a él
      if (this.onShipTap) this.onShipTap();
      return;
    }
    const c = this.hitAt(x, y);
    if (c) this.onCity(c); // tocar fuera NO cierra el mapa
  }
  hitAt(x, y, labelsOnly = false) {
    for (const h of this.hits) if ((!labelsOnly || h.label) && x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.c;
    return null;
  }

  // tamaño de la etiqueta de una ciudad (nombre arriba, filas ▲ y ▼ debajo), ya multiplicado por
  // la escala k de las etiquetas
  labelSize(g, c, IS, k) {
    g.font = 'bold 13px Georgia';
    const rowW = n => (n ? 14 + n * (IS + 2) + 2 : 0);
    const w =
      Math.max(
        g.measureText(c.name).width + 16 + (FACTION_EMBLEM[c.faction] ? 19 : 0),
        rowW((c.produce || []).length),
        rowW((c.needs || []).length),
      ) + 10;
    return { w: w * k, h: (18 + 2 * (IS + 6) + 4) * k, k };
  }

  // el mapa casi no cambia (solo se mueve el barco): se repinta como mucho 5 veces por segundo
  // (o al momento con force: al abrir o cambiar de tamaño) para ahorrar batería
  draw(dt = 0, force = false) {
    if (!this.isOpen) return;
    if (!force && (this.drawT = (this.drawT || 0) + dt) < 0.2) return;
    this.drawT = 0;
    const g = this.ctx,
      { VW, VH, DPR } = this;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#efe2c2';
    g.fillRect(0, 0, VW, VH);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    this.drawMap(g);
    // las etiquetas (y el título) se escalan con el tamaño del mapa: pequeñas en un móvil pequeño y
    // grandes en una tableta u ordenador
    const IS = 16,
      K = MathX.clamp(this.mapH / 430, 0.75, 1.8);
    const all = this.layoutLabels(g, IS, K);
    g.save(); // las etiquetas, solo dentro de lo que se ve del mapa
    g.beginPath();
    g.rect(this.left, this.top, this.mapW, this.mapH);
    g.clip();
    this.drawCities(g, all, IS);
    g.restore();
  }

  // ---------------------------------------------------------------- mar, tierra, montañas y barco
  drawMap(g) {
    g.save();
    g.beginPath();
    g.roundRect(this.left, this.top, this.mapW, this.mapH, [10, 10, 0, 0]);
    g.clip();
    g.fillStyle = '#2f86ad';
    g.fillRect(this.left, this.top, this.mapW, this.mapH);
    g.lineJoin = 'round';
    for (const p of this.land.polys) {
      g.beginPath();
      p.pts.forEach(([x, y], k) => {
        const q = this.toM(x, y);
        if (k) g.lineTo(q[0], q[1]);
        else g.moveTo(q[0], q[1]);
      });
      g.closePath();
      g.strokeStyle = 'rgba(160,225,225,.6)';
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = '#93ad62';
      g.fill();
      g.strokeStyle = '#e3cf98';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.fillStyle = 'rgba(90,80,50,.35)'; // montañas
    for (const pk of this.land.peaks) {
      if (pk.y < this.y0 || pk.y > this.y1) continue;
      const [x, y] = this.toM(pk.x, pk.y),
        w = 2 + pk.e * 3;
      g.beginPath();
      g.moveTo(x - w, y + w * 0.6);
      g.lineTo(x, y - w);
      g.lineTo(x + w, y + w * 0.6);
      g.closePath();
      g.fill();
    }
    g.font = 'italic 11px Georgia';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(60,45,20,.7)';
    for (const L of this.land.map.labels || []) {
      const [x, y] = this.toM(L.x, L.y);
      g.fillText(L.text, x, y);
    }
    this.land.hazards.drawMap(g, (x, y) => this.toM(x, y), this.s); // islotes, arrecifes, bajos y rocas
    this.drawRumor(g);
    this.drawSiege(g);
    this.drawEscort(g);
    this.drawShip(g);
    g.restore();
    this.drawHint(g);
    g.strokeStyle = '#5a3518';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(this.left, this.top, this.mapW, this.mapH + RegionMap.HINT_H, 10);
    g.stroke();
    this.drawScrollBar(g);
  }
  // «Toca una ciudad para ver su ficha»: en una franja de pergamino pegada bajo el mapa, dentro de su
  // marco (antes iba encima del mapa y tapaba etiquetas y ciudades del sur)
  drawHint(g) {
    const H = RegionMap.HINT_H,
      y = this.top + this.mapH;
    g.save();
    g.beginPath();
    g.roundRect(this.left, y, this.mapW, H, [0, 0, 10, 10]);
    g.fillStyle = '#f3e6c4';
    g.fill();
    g.strokeStyle = '#8a6a2f';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(this.left, y + 0.5);
    g.lineTo(this.left + this.mapW, y + 0.5);
    g.stroke();
    g.font = 'bold 14px Georgia';
    g.fillStyle = '#3a2414';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const more = this.maxScroll > 0 || this.maxScrollX > 0 ? ' · arrastra el mapa para moverlo' : '';
    g.fillText(`Toca una ciudad para ver su ficha${more}`, this.left + this.mapW / 2, y + H / 2 + 1, this.mapW - 16);
    g.restore();
  }
  // el mercante que escoltas: círculo verde con una «M»
  // barra a la derecha del mapa: qué parte de la costa se ve (solo si hay más que deslizar)
  drawScrollBar(g) {
    g.fillStyle = 'rgba(243, 230, 196, 0.85)';
    if (this.maxScroll > 0) {
      const H = this.mapH - 20,
        h = Math.max(30, (H * this.mapH) / this.contentH),
        y = this.top + 10 + ((H - h) * this.scroll) / this.maxScroll;
      g.beginPath();
      g.roundRect(this.left + this.mapW - 9, y, 5, h, 2.5);
      g.fill();
    }
    if (this.maxScrollX > 0) {
      const W = this.mapW - 20,
        w = Math.max(30, (W * this.mapW) / this.contentW),
        x = this.left + 10 + ((W - w) * this.scrollX) / this.maxScrollX;
      g.beginPath();
      g.roundRect(x, this.top + this.mapH - 9, w, 5, 2.5);
      g.fill();
    }
  }
  drawEscort(g) {
    const m = this.escortMark ? this.escortMark() : null;
    if (!m) return;
    const [x, y] = this.toM(m.x, m.y);
    g.save();
    g.fillStyle = '#7fd4a0';
    g.strokeStyle = '#1e4a2c';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, 8, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#1e4a2c';
    g.font = 'bold 11px Georgia';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('M', x, y + 0.5);
    g.restore();
  }
  // la ciudad sitiada: espadas cruzadas rojas sobre su punto (que laten si ya han llegado)
  drawSiege(g) {
    const sg = this.siegeCity ? this.siegeCity() : null,
      c = sg && this.land.city(sg.city);
    if (!c) return;
    const [x, y] = this.toM(c.port[0], c.port[1]),
      r = 13 + (sg.arrived ? 2 * Math.sin(performance.now() / 160) : 0);
    g.save();
    g.fillStyle = 'rgba(176, 40, 30, 0.85)';
    g.strokeStyle = '#f6ecd4';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x - r * 1.4, y - r * 1.4, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#f6ecd4';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    const cx = x - r * 1.4,
      cy = y - r * 1.4,
      k = r * 0.55;
    for (const s of [1, -1]) {
      // hoja de la espada y su guarda, cerca de la empuñadura
      g.beginPath();
      g.moveTo(cx - k * s, cy + k);
      g.lineTo(cx + k * s, cy - k);
      const gx = cx - k * 0.45 * s,
        gy = cy + k * 0.45;
      g.moveTo(gx - k * 0.32, gy - k * 0.32 * s);
      g.lineTo(gx + k * 0.32, gy + k * 0.32 * s);
      g.stroke();
    }
    g.restore();
  }
  // la zona del rumor de piratas: círculo rojo discontinuo con «Piratas (rumor)»
  drawRumor(g) {
    const z = this.rumorZone ? this.rumorZone() : null;
    if (!z) return;
    const [x, y] = this.toM(z.x, z.y),
      r = z.r * this.s;
    g.save();
    g.fillStyle = 'rgba(176, 40, 30, 0.14)';
    g.strokeStyle = 'rgba(176, 40, 30, 0.85)';
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.setLineDash([]);
    g.font = 'italic bold 12px Georgia';
    g.textAlign = 'right'; // abajo y hacia el mar, donde no tapan los nombres de las ciudades
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(246, 236, 212, 0.85)';
    g.strokeText('Piratas (rumor)', x - r * 0.2, y + r * 0.72);
    g.fillStyle = '#8a1e14';
    g.fillText('Piratas (rumor)', x - r * 0.2, y + r * 0.72);
    g.restore();
  }
  // los demás barcos de tu flota: su número en un círculo de pergamino (de viaje, con borde discontinuo)
  drawFleet(g) {
    this.fleetAt = [];
    const list = this.fleetMarks ? this.fleetMarks() : [];
    g.save();
    g.font = 'bold 11px Georgia';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of list) if (p.rec.route) this.drawRoute(g, p.rec.route);
    for (const p of list) {
      const [x, y] = this.toM(p.x, p.y),
        n = p.n;
      this.fleetAt.push({ id: p.rec.id, x, y });
      g.fillStyle = '#f3e6c4';
      g.strokeStyle = '#5a3518';
      g.lineWidth = 1.5;
      g.setLineDash(p.voyage ? [3, 2] : []);
      g.beginPath();
      g.arc(x, y, 8, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#5a3518';
      g.fillText(String(n), x, y + 0.5);
    }
    g.restore();
  }
  // la ruta comercial de un barco: línea discontinua verde por sus ciudades, en bucle
  drawRoute(g, rt) {
    const pts = rt.stops.map(st => {
      const c = this.land.city(st.city);
      return this.toM(c.port[0], c.port[1]);
    });
    g.save();
    g.strokeStyle = 'rgba(74, 122, 40, 0.85)';
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.stroke();
    g.restore();
  }
  drawShip(g) {
    this.drawFleet(g);
    const sh = this.getShip();
    if (!sh) return;
    const p = sh.mapPos || sh; // de viaje con el capitán, por su ruta
    const [x, y] = this.toM(p.x, p.y);
    this.shipAt = { x, y };
    g.save(); // un halo para que se vea que se puede tocar
    g.fillStyle = 'rgba(255, 211, 77, 0.28)';
    g.beginPath();
    g.arc(x, y, 14, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.save();
    g.translate(x, y);
    g.rotate(-p.h);
    g.fillStyle = '#ffd34d';
    g.strokeStyle = '#3e2410';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(10, 0);
    g.lineTo(-7, -5.5);
    g.lineTo(-4, 0);
    g.lineTo(-7, 5.5);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  // ---------------------------------------------------------------- dónde va cada etiqueta
  // ciudades: punto en su sitio y etiqueta al lado. De norte a sur se alternan a la izquierda
  // (en el mar) y a la derecha (sobre tierra) para que quepan; si dos de un mismo lado están
  // muy cerca, la etiqueta se desplaza y una línea la une a su ciudad
  layoutLabels(g, IS, K) {
    const all = [...this.land.cities]
      .sort((a, b) => a.y - b.y)
      .map((c, i) => {
        const [cx, cy] = this.toM(c.x, c.y),
          sz = this.labelSize(g, c, IS, K);
        const side = i % 2 === 0 ? -1 : 1;
        const x = side < 0 ? Math.max(this.ox + 4, cx - 16 - sz.w) : Math.min(this.ox + this.contentW - 6 - sz.w, cx + 16);
        return { c, cx, cy, ...sz, x, y: cy - sz.h / 2, side };
      });
    for (const side of [-1, 1])
      this.stackLabels(
        all.filter(it => it.side === side),
        side,
      );
    // una etiqueta de la izquierda que choca con una de la derecha (p. ej. Tiro, que está en una isla
    // al oeste de la costa) se aparta más hacia el mar
    for (const a of all.filter(it => it.side < 0))
      for (const b of all.filter(it => it.side > 0)) if (overlap(a, b, 0)) a.x = Math.max(this.ox + 4, b.x - a.w - 4);
    // ninguna etiqueta tapa el punto de otra ciudad
    for (let pass = 0; pass < 2; pass++) for (const a of all) for (const o of all) if (o !== a) this.uncoverDot(a, o, all);
    return all;
  }
  // las etiquetas de un lado, una debajo de otra sin solaparse y dentro del mapa
  stackLabels(items, side) {
    const GAP = 4,
      maxY = this.oy + this.contentH - 4;
    const minY = side > 0 ? this.oy + 58 : this.oy + 6; // a la derecha, por debajo de la ✕
    const down = () => {
      for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + items[i - 1].h + GAP);
    };
    down();
    const last = items[items.length - 1];
    if (last && last.y + last.h > maxY) {
      last.y = maxY - last.h;
      for (let i = items.length - 2; i >= 0; i--) items[i].y = Math.min(items[i].y, items[i + 1].y - items[i].h - GAP);
    }
    if (items.length && items[0].y < minY) {
      items[0].y = minY;
      down();
    }
  }
  // si la etiqueta a tapa el punto de la ciudad o: la de la izquierda se aparta hacia el mar y la de
  // la derecha hacia tierra (sin salirse del mapa); si pegada al borde todavía lo tapa, se sube (o
  // se baja) a un hueco libre para dejar el punto a la vista
  uncoverDot(a, o, all) {
    if (o.cy < a.y - 6 || o.cy > a.y + a.h + 6 || o.cx < a.x - 6 || o.cx > a.x + a.w + 6) return;
    a.x = a.side < 0 ? Math.max(this.ox + 4, o.cx - 10 - a.w) : Math.min(this.ox + this.contentW - 6 - a.w, o.cx + 10);
    if (o.cx <= a.x - 6 || o.cx >= a.x + a.w + 6) return;
    const free = y =>
      y >= this.oy + 4 && y + a.h <= this.oy + this.contentH - 4 && !all.some(q => q !== a && overlap({ x: a.x, y, w: a.w, h: a.h }, q, 4));
    const up = o.cy - 12 - a.h,
      below = o.cy + 12;
    if (free(up)) a.y = up;
    else if (free(below)) a.y = below;
  }

  // ---------------------------------------------------------------- ciudades y etiquetas
  drawCities(g, all, IS) {
    this.hits = [];
    this.ownedMarks = [];
    const faction = c => this.land.map.factions[c.faction] || { color: '#555' };
    for (const it of all) {
      // líneas y puntos primero
      g.strokeStyle = 'rgba(62,36,16,.8)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(it.side < 0 ? it.x + it.w : it.x, it.y + it.h / 2);
      g.lineTo(it.cx, it.cy);
      g.stroke();
      g.fillStyle = faction(it.c).color;
      g.strokeStyle = '#fff';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(it.cx, it.cy, 3.5 + it.c.size * 1.3, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    const owned = this.owned ? this.owned() : [];
    for (const { c, cx, cy, w, h, x, y, k } of all) {
      this.hits.push({ c, x0: x, y0: y, x1: x + w, y1: y + h, label: true });
      this.hits.push({ c, x0: cx - 14, y0: cy - 14, x1: cx + 14, y1: cy + 14 });
      g.save();
      g.translate(x, y);
      g.scale(k, k); // la etiqueta se dibuja a escala k
      this.drawCityLabel(g, c, { fac: faction(c), w: w / k, h: h / k, IS });
      g.restore();
      if (owned.includes(c.id)) this.drawOwned(g, c, x + w - 3, y + 3, 9 * Math.min(k, 1.3));
    }
  }
  // tienes almacén aquí: ánfora en la esquina de la etiqueta
  drawOwned(g, c, ax, ay, R) {
    g.fillStyle = '#f6ecd4';
    g.strokeStyle = '#5a3518';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(ax, ay, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.drawImage(Goods.icon('ceramica'), ax - R * 0.8, ay - R * 0.8, R * 1.6, R * 1.6);
    this.ownedMarks.push({ id: c.id, x: ax, y: ay });
  }

  // etiqueta de una ciudad a tamaño base (quien la llama aplica la escala)
  drawCityLabel(g, c, { fac, w, h, IS }) {
    const x = 0,
      y = 0;
    {
      g.fillStyle = 'rgba(40,28,16,.9)';
      g.beginPath();
      g.roundRect(x, y, w, h, 8);
      g.fill();
      g.strokeStyle = fac.color;
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#f6ecd4';
      g.font = 'bold 13px Georgia';
      g.textAlign = 'left';
      const em = FACTION_EMBLEM[c.faction]; // símbolo de la facción delante del nombre
      if (em) g.drawImage(Icons.icon(em), x + 6, y + 3, 16, 16);
      g.fillText(c.name, x + (em ? 25 : 8), y + 11);
      let ry = y + 20;
      for (const [mark, ids, bg] of [
        ['▲', c.produce || [], 'rgba(52,110,58,.95)'],
        ['▼', c.needs || [], 'rgba(160,100,32,.95)'],
      ]) {
        if (!ids.length) continue;
        const cw = 14 + ids.length * (IS + 2) + 2;
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(x + 5, ry, cw, IS + 4, 5);
        g.fill();
        g.fillStyle = '#f6ecd4';
        g.font = 'bold 9px Georgia';
        g.fillText(mark, x + 9, ry + (IS + 4) / 2);
        for (const [k, id] of ids.entries()) g.drawImage(Goods.icon(id), x + 18 + k * (IS + 2), ry + 2, IS, IS);
        ry += IS + 6;
      }
    }
  }
}
