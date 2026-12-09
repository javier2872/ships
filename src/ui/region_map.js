// Mapa de la región a pantalla completa: la costa con las ciudades dibujadas encima, cada una
// con su nombre y lo que produce (▲) y necesita (▼), y la posición de tu barco.
// A la derecha, una leyenda explica las flechas (▲ produce, ▼ necesita) y cada mercancía; el título
// va dentro del mapa, sobre el mar (arriba a la izquierda, sobre el mar).
// Es una pantalla bloqueada: solo se sale con la ✕.
import { Goods } from '../data/goods.js';
import { MathX } from '../core/math.js';

export class RegionMap {
  constructor(el, land, getShip, onCity) {
    this.el = el; this.land = land; this.getShip = getShip; this.onCity = onCity;
    this.cv = el.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.hits = [];
    this.cv.addEventListener('pointerdown', e => { this.down = { x: e.clientX, y: e.clientY }; });
    this.cv.addEventListener('pointerup', e => {
      if (!this.down || Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 12) return;
      if (this.isBlocked && this.isBlocked()) { this.onBlockedTap && this.onBlockedTap(); return; }   // cierra la ficha
      const c = this.hitAt(e.clientX, e.clientY);
      if (c) this.onCity(c);                                       // tocar fuera NO cierra el mapa
    });
    el.querySelector('.close').addEventListener('click', () => this.close());
    addEventListener('resize', () => { if (this.isOpen) this.layout(); });
  }

  get isOpen() { return this.el.classList.contains('on'); }
  open() { this.el.classList.add('on'); this.layout(); this.draw(); }
  close() { this.el.classList.remove('on'); if (this.onClose) this.onClose(); }

  // márgenes de seguridad de la pantalla (zona de la cámara frontal, barras) en px, leídos de
  // env(safe-area-inset-*) con un elemento invisible (#safeProbe)
  static safeInsets() {
    const el = document.getElementById('safeProbe');
    if (!el) return { top: 0, right: 0, bottom: 0, left: 0 };
    const cs = getComputedStyle(el), n = v => parseFloat(v) || 0;
    return { top: n(cs.paddingTop), right: n(cs.paddingRight), bottom: n(cs.paddingBottom), left: n(cs.paddingLeft) };
  }

  layout() {
    const DPR = Math.min(2, window.devicePixelRatio || 1), VW = innerWidth, VH = innerHeight;
    this.VW = VW; this.VH = VH; this.DPR = DPR;
    this.cv.width = VW * DPR; this.cv.height = VH * DPR;
    const cs = this.land.cities, M = this.land.map;
    // zona: de norte a sur todas las ciudades con margen; de oeste a este, mar abierto (donde van
    // los nombres) hasta el interior
    const ys = cs.map(c => c.y), xs = cs.map(c => c.x);
    this.y0 = Math.max(0, Math.min(...ys) - 800); this.y1 = Math.min(M.h, Math.max(...ys) + 700);
    this.x0 = 0; this.x1 = Math.min(M.w, Math.max(...xs) + 1600);
    this.insets = RegionMap.safeInsets();
    this.legend = this.layoutLegend(this.ctx, VW, VH);
    // el mapa llena todo el espacio que deja la leyenda (alto y ancho), mostrando más mar o más
    // costa según la forma de la pantalla. Márgenes: los bordes de la pantalla más la zona de la cámara frontal (si la hay); abajo, sitio
    // para el texto «Toca una ciudad…»
    const I = this.insets, top = 8 + I.top, bottom = 26 + I.bottom, left = 12 + I.left, right = this.legend.x - 12;
    // si sobra ancho, el mapa se amplía hacia el oeste (más mar abierto) para que el título y las
    // etiquetas de la izquierda quepan sobre el mar sin tapar las ciudades
    const sH = (VH - top - bottom) / (this.y1 - this.y0), availW = right - left;
    // al este, sitio para las etiquetas de la derecha (sobre tierra; el polígono de tierra llega a x ≈ 13900)
    this.x1 = Math.min(13900, Math.max(...xs) + Math.max(1600, 175 / sH));
    let s;
    if ((this.x1 - this.x0) * sH <= availW) { s = sH; this.x0 = this.x1 - availW / s; }          // sobra ancho: más mar al oeste
    else {
      // pantalla estrecha: el ancho manda, así que se aprovecha el alto que sobra mostrando más
      // costa al sur (y, si no hay más mapa, al norte): las etiquetas tienen más sitio
      s = availW / (this.x1 - this.x0);
      const want = (VH - top - bottom) / s, M = this.land.map;
      this.y1 = Math.min(M.h, this.y0 + want); this.y0 = Math.max(0, this.y1 - want);
    }
    this.s = s;
    this.mapW = (this.x1 - this.x0) * s; this.mapH = (this.y1 - this.y0) * s;
    this.ox = left + (right - left - this.mapW) / 2; this.oy = top;                  // pegado arriba: sin hueco
  }

  // leyenda (panel a la derecha, con la ✕ en la cabecera): qué significan ▲ y ▼ y el nombre de cada
  // mercancía con su icono. Ocupa todo el alto de la pantalla y se adapta a ella: se elige la letra
  // más grande (con sus iconos y filas) con la que cabe en el alto, en una o dos columnas, sin pasar
  // del 30 % del ancho (el mapa se queda al menos con el 70 %)
  layoutLegend(g, VW, VH) {
    const pad = 8;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const tw = (t, f) => { g.font = f; return g.measureText(t).width; };
    const arrows = [['▲', 'Produce', 'rgba(52,110,58,.95)'], ['▼', 'Necesita', 'rgba(160,100,32,.95)']];
    const goods = [['h', 'Materias primas'], ...Goods.ids.filter(Goods.isRaw).map(id => ['g', id]),
                   ['h', 'Elaborados'], ...Goods.ids.filter(id => !Goods.isRaw(id)).map(id => ['g', id])];
    const I = this.insets || { top: 0, right: 0, bottom: 0, left: 0 }, y = 8 + I.top, h = VH - 16 - I.top - I.bottom;
    const maxW = VW * 0.30 - 10, headH = 52;             // la leyenda, como mucho el 30 % del ancho
    const fit = (fs, rf = 1.55) => {
      const rowH = Math.round(fs * rf), IS = Math.round(fs * 1.25), font = `${fs}px Georgia`;
      const arrowsH = arrows.length * rowH + 6;
      const rows = Math.max(4, Math.floor((h - headH - arrowsH - 2 * pad) / rowH));
      const cols = Math.ceil(goods.length / rows), perCol = Math.ceil(goods.length / cols);
      // los elaborados llevan detrás «←» y los iconos de lo que se necesita para hacerlos
      const recipeW = id => Goods.isRaw(id) ? 0 : 6 + tw('←', font) + 3 + Goods.inputs(id).length * (IS + 2);
      const colW = Math.max(...goods.map(([k, v]) => k === 'h' ? tw(v, `bold ${fs - 0.5}px Georgia`) : IS + 6 + tw(Goods.name(v), font) + recipeW(v))) + 12;
      const w = Math.ceil(Math.max(cols * colW, ...arrows.map(a => 22 + tw(a[1], font)), 90) + 2 * pad);
      return { fs, rowH, IS, font, bold: `bold ${fs}px Georgia`, arrowsH, cols, perCol, colW, w,
               ok: w <= maxW && cols <= 2 && headH + arrowsH + perCol * rowH + 2 * pad <= h };
    };
    let L = null;
    for (let fs = 26; fs >= 9.5 && !(L && L.ok); fs -= 0.5) L = fit(fs);
    for (let fs = 11; fs >= 8.5 && !L.ok; fs -= 0.5) L = fit(fs, 1.3);       // móvil muy pequeño: filas más juntas
    g.restore();
    const x = VW - L.w - 10 - I.right;
    // lo que sobre de alto se reparte entre las filas de mercancías (hasta 1,5 veces más separadas)
    L.gRowH = Math.min(L.rowH * 1.5, Math.max(L.rowH, (h - headH - L.arrowsH - 2 * pad) / L.perCol));
    return Object.assign(L, { x, y, h, pad, arrows, goods, headH });
  }

  drawLegend(g) {
    const L = this.legend, { x, y, w, h, pad, fs, rowH, IS } = L;
    g.save();
    g.fillStyle = 'rgba(246,236,212,.97)'; g.strokeStyle = '#5a3518'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill(); g.stroke();
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = '#3e2410'; g.font = `bold ${fs + 3}px Georgia`; g.fillText('Leyenda', x + pad + 2, y + 28);   // la ✕ queda a la derecha
    let ry = y + L.headH;
    for (const [mark, text, bg] of L.arrows) {
      g.fillStyle = bg; g.beginPath(); g.roundRect(x + pad, ry + 1, 16, rowH - 2, 4); g.fill();
      g.fillStyle = '#f6ecd4'; g.font = `bold ${fs - 1}px Georgia`; g.textAlign = 'center'; g.fillText(mark, x + pad + 8, ry + rowH / 2 + 1);
      g.textAlign = 'left'; g.fillStyle = '#3e2410'; g.font = L.font; g.fillText(text, x + pad + 22, ry + rowH / 2 + 1);
      ry += rowH;
    }
    ry += 6;
    g.strokeStyle = 'rgba(90,53,24,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + pad, ry - 3); g.lineTo(x + w - pad, ry - 3); g.stroke();
    L.goods.forEach(([k, v], i) => {
      const cx = x + pad + Math.floor(i / L.perCol) * L.colW, cy = ry + (i % L.perCol) * L.gRowH + L.gRowH / 2;
      if (k === 'h') { g.fillStyle = '#7a5530'; g.font = `bold ${fs - 0.5}px Georgia`; g.fillText(v, cx, cy + 1); return; }
      g.drawImage(Goods.icon(v), cx, cy - IS / 2, IS, IS);
      g.fillStyle = '#3e2410'; g.font = L.font; g.fillText(Goods.name(v), cx + IS + 6, cy + 1);
      if (!Goods.isRaw(v)) {                                             // receta: ← iconos de las materias
        let rx = cx + IS + 6 + g.measureText(Goods.name(v)).width + 6;
        g.fillStyle = '#7a5530'; g.fillText('←', rx, cy + 1); rx += g.measureText('←').width + 3;
        for (const id of Goods.inputs(v)) { g.drawImage(Goods.icon(id), rx, cy - IS / 2, IS, IS); rx += IS + 2; }
      }
    });
    g.restore();
  }

  // título dentro del mapa, en la esquina de arriba a la izquierda (sobre el mar)
  drawTitle(g) {
    const M = this.land.map, x = this.ox + 10, y = this.oy + 10, k = MathX.clamp(this.mapH / 430, 0.75, 1.8);
    g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y);       // a escala, como las etiquetas
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = 'bold 15px Georgia'; const w1 = g.measureText(M.name).width;
    g.font = 'italic 11px Georgia'; const w = Math.max(w1, g.measureText(M.era).width) + 20, h = 40;
    g.fillStyle = 'rgba(246,236,212,.93)'; g.strokeStyle = '#5a3518'; g.lineWidth = 1.5;
    g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke();
    g.fillStyle = '#3e2410'; g.font = 'bold 15px Georgia'; g.fillText(M.name, x + 10, y + 13);
    g.fillStyle = '#5a3d1e'; g.font = 'italic 11px Georgia'; g.fillText(M.era, x + 10, y + 30);
    g.restore();
    this.titleRect = { x0: x, y0: y, x1: x + w * k, y1: y + h * k };
  }

  toM(x, y) { return [this.ox + (x - this.x0) * this.s, this.oy + (y - this.y0) * this.s]; }

  hitAt(x, y) {
    for (const h of this.hits) if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.c;
    return null;
  }

  // tamaño de la etiqueta de una ciudad (nombre arriba, filas ▲ y ▼ debajo), ya multiplicado por
  // la escala k de las etiquetas
  labelSize(g, c, IS, k) {
    g.font = 'bold 13px Georgia';
    const rowW = n => n ? 14 + n * (IS + 2) + 2 : 0;
    const w = Math.max(g.measureText(c.name).width + 16, rowW((c.produce || []).length), rowW((c.needs || []).length)) + 10;
    return { w: w * k, h: (18 + 2 * (IS + 6) + 4) * k, k };
  }

  draw() {
    if (!this.isOpen) return;
    const g = this.ctx, { VW, VH, DPR } = this;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#efe2c2'; g.fillRect(0, 0, VW, VH);
    g.textAlign = 'left'; g.textBaseline = 'middle';

    // mar y tierra
    g.save();
    g.beginPath(); g.roundRect(this.ox, this.oy, this.mapW, this.mapH, 10); g.clip();
    g.fillStyle = '#2f86ad'; g.fillRect(this.ox, this.oy, this.mapW, this.mapH);
    g.lineJoin = 'round';
    for (const p of this.land.polys) {
      g.beginPath(); p.pts.forEach(([x, y], k) => { const q = this.toM(x, y); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
      g.strokeStyle = 'rgba(160,225,225,.6)'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#93ad62'; g.fill();
      g.strokeStyle = '#e3cf98'; g.lineWidth = 1.5; g.stroke();
    }
    g.fillStyle = 'rgba(90,80,50,.35)';                                    // montañas
    for (const pk of this.land.peaks) {
      if (pk.y < this.y0 || pk.y > this.y1) continue;
      const [x, y] = this.toM(pk.x, pk.y), w = 2 + pk.e * 3;
      g.beginPath(); g.moveTo(x - w, y + w * 0.6); g.lineTo(x, y - w); g.lineTo(x + w, y + w * 0.6); g.closePath(); g.fill();
    }
    g.font = 'italic 11px Georgia'; g.textAlign = 'center'; g.fillStyle = 'rgba(60,45,20,.7)';
    for (const L of this.land.map.labels || []) { const [x, y] = this.toM(L.x, L.y); g.fillText(L.text, x, y); }
    const sh = this.getShip();                                             // barco
    if (sh) {
      const [x, y] = this.toM(sh.x, sh.y);
      g.save(); g.translate(x, y); g.rotate(-sh.h);
      g.fillStyle = '#ffd34d'; g.strokeStyle = '#3e2410'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(10, 0); g.lineTo(-7, -5.5); g.lineTo(-4, 0); g.lineTo(-7, 5.5); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }

    g.restore();
    g.strokeStyle = '#5a3518'; g.lineWidth = 2; g.beginPath(); g.roundRect(this.ox, this.oy, this.mapW, this.mapH, 10); g.stroke();
    this.drawTitle(g);
    this.drawLegend(g);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5a3d1e'; g.font = 'italic 12px Georgia';
    g.fillText('Toca una ciudad para ver su ficha', this.ox + this.mapW / 2, this.oy + this.mapH + 13);
    g.restore();

    // ciudades: punto en su sitio y etiqueta al lado. De norte a sur se alternan a la izquierda
    // (en el mar) y a la derecha (sobre tierra) para que quepan; si dos de un mismo lado están
    // muy cerca, la etiqueta se desplaza y una línea la une a su ciudad
    this.hits = [];
    // las etiquetas (y el título) se escalan con el tamaño del mapa: pequeñas en un móvil pequeño y
    // grandes en una tableta u ordenador
    const IS = 16, K = MathX.clamp(this.mapH / 430, 0.75, 1.8);
    const all = [...this.land.cities].sort((a, b) => a.y - b.y).map((c, i) => {
      const [cx, cy] = this.toM(c.x, c.y), sz = this.labelSize(g, c, IS, K);
      const side = i % 2 === 0 ? -1 : 1;
      const x = side < 0 ? Math.max(4, cx - 16 - sz.w) : Math.min(this.legend.x - 6 - sz.w, cx + 16);
      return { c, cx, cy, ...sz, x, y: cy - sz.h / 2, side };
    });
    const GAP = 4, maxY = this.oy + this.mapH - 4;
    for (const side of [-1, 1]) {
      const items = all.filter(it => it.side === side);
      const T = this.titleRect, first = items[0];                     // la primera de la izquierda no tapa el título
      const minY = side < 0 && first && first.x < T.x1 + 4 && first.x + first.w > T.x0 - 4 ? T.y1 + 6 : this.oy + 6;
      for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + items[i - 1].h + GAP);
      const last = items[items.length - 1];
      if (last && last.y + last.h > maxY) {
        last.y = maxY - last.h;
        for (let i = items.length - 2; i >= 0; i--) items[i].y = Math.min(items[i].y, items[i + 1].y - items[i].h - GAP);
      }
      if (items.length && items[0].y < minY) {
        items[0].y = minY;
        for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + items[i - 1].h + GAP);
      }
    }
    // una etiqueta de la izquierda que choca con una de la derecha (p. ej. Tiro, que está en una isla
    // al oeste de la costa) se aparta más hacia el mar
    for (const a of all.filter(it => it.side < 0)) for (const b of all.filter(it => it.side > 0))
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) a.x = Math.max(4, b.x - a.w - 4);
    // ninguna etiqueta tapa el punto de otra ciudad: la de la izquierda se aparta hacia el mar y la
    // de la derecha hacia tierra (sin pisar la leyenda)
    for (let pass = 0; pass < 2; pass++) for (const a of all) for (const o of all) {
      if (o === a || o.cy < a.y - 6 || o.cy > a.y + a.h + 6 || o.cx < a.x - 6 || o.cx > a.x + a.w + 6) continue;
      if (a.side < 0) a.x = Math.max(4, o.cx - 10 - a.w);
      else a.x = Math.min(this.legend.x - 6 - a.w, o.cx + 10);
      // si pegada al borde todavía lo tapa, se sube (o se baja) para dejar el punto a la vista
      if (o.cx > a.x - 6 && o.cx < a.x + a.w + 6) {
        const free = y => y >= this.oy + 4 && y + a.h <= this.oy + this.mapH - 4
          && !all.some(q => q !== a && a.x < q.x + q.w && q.x < a.x + a.w && y < q.y + q.h + 4 && q.y < y + a.h + 4);
        const up = o.cy - 12 - a.h, down = o.cy + 12;
        if (free(up)) a.y = up; else if (free(down)) a.y = down;
      }
    }
    for (const it of all) {                                                // líneas y puntos primero
      const fac = this.land.map.factions[it.c.faction] || { color: '#555' };
      g.strokeStyle = 'rgba(62,36,16,.8)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(it.side < 0 ? it.x + it.w : it.x, it.y + it.h / 2); g.lineTo(it.cx, it.cy); g.stroke();
      g.fillStyle = fac.color; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(it.cx, it.cy, 3.5 + it.c.size * 1.3, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    for (const { c, cx, cy, w, h, x, y, k } of all) {
      const fac = this.land.map.factions[c.faction] || { color: '#555' };
      this.hits.push({ c, x0: x, y0: y, x1: x + w, y1: y + h, label: true });
      this.hits.push({ c, x0: cx - 14, y0: cy - 14, x1: cx + 14, y1: cy + 14 });
      g.save(); g.translate(x, y); g.scale(k, k);                        // la etiqueta se dibuja a escala k
      this.drawCityLabel(g, c, fac, w / k, h / k, IS);
      g.restore();
    }
  }

  // etiqueta de una ciudad a tamaño base (quien la llama aplica la escala)
  drawCityLabel(g, c, fac, w, h, IS) {
    const x = 0, y = 0;
    {
      g.fillStyle = 'rgba(40,28,16,.9)'; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill();
      g.strokeStyle = fac.color; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#f6ecd4'; g.font = 'bold 13px Georgia'; g.textAlign = 'left';
      g.fillText(c.name, x + 8, y + 11);
      let ry = y + 20;
      for (const [mark, ids, bg] of [['▲', c.produce || [], 'rgba(52,110,58,.95)'], ['▼', c.needs || [], 'rgba(160,100,32,.95)']]) {
        if (!ids.length) continue;
        const cw = 14 + ids.length * (IS + 2) + 2;
        g.fillStyle = bg; g.beginPath(); g.roundRect(x + 5, ry, cw, IS + 4, 5); g.fill();
        g.fillStyle = '#f6ecd4'; g.font = 'bold 9px Georgia'; g.fillText(mark, x + 9, ry + (IS + 4) / 2);
        ids.forEach((id, k) => g.drawImage(Goods.icon(id), x + 18 + k * (IS + 2), ry + 2, IS, IS));
        ry += IS + 6;
      }
    }
  }
}
