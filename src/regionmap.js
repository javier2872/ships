// Mapa de la región a pantalla completa: la costa con las ciudades dibujadas encima, cada una
// con su nombre y lo que produce (▲) y necesita (▼), y la posición de tu barco.
// Es una pantalla bloqueada: solo se sale con la ✕ o con «Ver en el mar» en la ficha de una ciudad.
class RegionMap {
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
    const top = 44, bottom = 30, side = 16;
    const s = Math.min((VH - top - bottom) / (this.y1 - this.y0), (VW - 2 * side - 60) / (this.x1 - this.x0));
    this.s = s;
    this.mapW = (this.x1 - this.x0) * s; this.mapH = (this.y1 - this.y0) * s;
    this.ox = (VW - this.mapW) / 2; this.oy = top + (VH - top - bottom - this.mapH) / 2;
  }

  toM(x, y) { return [this.ox + (x - this.x0) * this.s, this.oy + (y - this.y0) * this.s]; }

  hitAt(x, y) {
    for (const h of this.hits) if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.c;
    return null;
  }

  // tamaño de la etiqueta de una ciudad (nombre arriba, filas ▲ y ▼ debajo)
  labelSize(g, c, IS) {
    g.font = 'bold 13px Georgia';
    const rowW = n => n ? 14 + n * (IS + 2) + 2 : 0;
    const w = Math.max(g.measureText(c.name).width + 16, rowW((c.produce || []).length), rowW((c.needs || []).length)) + 10;
    return { w, h: 18 + 2 * (IS + 6) + 4 };
  }

  draw() {
    if (!this.isOpen) return;
    const g = this.ctx, { VW, VH, DPR } = this;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#efe2c2'; g.fillRect(0, 0, VW, VH);
    g.fillStyle = '#3e2410'; g.font = 'bold 17px Georgia'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(`🗺 ${this.land.map.name} · ${this.land.map.era}`, 14, 22);
    g.font = '12px Georgia'; g.fillStyle = '#5a3d1e';
    g.fillText('▲ produce (compra barato)   ▼ necesita (vende caro)   · Toca una ciudad para ver su ficha', 14, VH - 14);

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

    // ciudades: punto en su sitio y etiqueta al lado. De norte a sur se alternan a la izquierda
    // (en el mar) y a la derecha (sobre tierra) para que quepan; si dos de un mismo lado están
    // muy cerca, la etiqueta se desplaza y una línea la une a su ciudad
    this.hits = [];
    const IS = this.mapH < 300 ? 14 : 16;
    const all = [...this.land.cities].sort((a, b) => a.y - b.y).map((c, i) => {
      const [cx, cy] = this.toM(c.x, c.y), sz = this.labelSize(g, c, IS);
      const side = i % 2 === 0 ? -1 : 1;
      const x = side < 0 ? Math.max(4, cx - 16 - sz.w) : Math.min(VW - 4 - sz.w, cx + 16);
      return { c, cx, cy, ...sz, x, y: cy - sz.h / 2, side };
    });
    const GAP = 4, minY = 40, maxY = VH - 28;
    for (const side of [-1, 1]) {
      const items = all.filter(it => it.side === side);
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
    for (const it of all) {                                                // líneas y puntos primero
      const fac = this.land.map.factions[it.c.faction] || { color: '#555' };
      g.strokeStyle = 'rgba(62,36,16,.8)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(it.side < 0 ? it.x + it.w : it.x, it.y + it.h / 2); g.lineTo(it.cx, it.cy); g.stroke();
      g.fillStyle = fac.color; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(it.cx, it.cy, 3.5 + it.c.size * 1.3, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    for (const { c, cx, cy, w, h, x, y } of all) {
      const fac = this.land.map.factions[c.faction] || { color: '#555' };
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
      this.hits.push({ c, x0: x, y0: y, x1: x + w, y1: y + h, label: true });
      this.hits.push({ c, x0: cx - 14, y0: cy - 14, x1: cx + 14, y1: cy + 14 });
    }
  }
}
