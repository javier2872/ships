// Interfaz del juego (todo lo que va encima del mar): brújula, minimapa, botones (vela, mapa,
// zoom), aviso de puerto con el botón Atracar / Zarpar, ficha de ciudad y mapa de la región.
// main.js crea la UI y la llama en cada fotograma con ui.update().
class UI {
  constructor({ ship, land, wind, cam, world, zoomBy }) {
    Object.assign(this, { ship, land, wind, cam, world, zoomBy });
    const $ = id => document.getElementById(id);
    this.el = { card: $('cityCard'), toast: $('toast'), dock: $('dock'), sail: $('sail'), minimap: $('minimap') };
    this.compass = new Compass($('compass'));
    this.initCard();
    this.regionMap = new RegionMap($('regionMap'), land, () => ship, c => this.openCard(c));
    this.regionMap.isBlocked = () => this.cardOpen;          // con la ficha abierta, tocar el mapa la cierra
    this.regionMap.onBlockedTap = () => this.closeCard();
    this.regionMap.onClose = () => this.closeCard();
    this.initButtons($);
    this.initMinimap();
    this.portKey = '';
  }

  // ---------------------------------------------------------------- ficha de ciudad
  // Muestra lo que produce (con su receta) y lo que necesita. Se cierra con su ✕ o tocando
  // fuera (el mar o el mapa de fondo); tocar dentro no la cierra.
  initCard() {
    this.el.card.addEventListener('pointerdown', e => {
      e.stopPropagation();
      if (e.target.closest('.x')) this.closeCard();
    });
  }
  get cardOpen() { return this.el.card.classList.contains('on'); }
  closeCard() { this.el.card.classList.remove('on'); }
  openCard(c) {
    const ic = id => `<img src="${Goods.dataURL(id)}" alt="">`;
    const recipe = id => Goods.inputs(id).length ? ` <small>← ${Goods.inputs(id).map(s => ic(s) + Goods.name(s)).join(' + ')}</small>` : '';
    const row = (ids, withRecipe) => ids.map(id => `<span class="g">${ic(id)}${Goods.name(id)}${withRecipe ? recipe(id) : ''}</span>`).join('');
    const card = this.el.card;
    card.innerHTML = `<button class="x" aria-label="Cerrar">✕</button><b>${c.name}</b>`
      + `<div class="r p"><i>▲ Produce</i>${row(c.produce || [], true)}</div>`
      + `<div class="r n"><i>▼ Necesita</i>${row(c.needs || [], false)}</div>`;
    card.dataset.city = c.id;
    card.classList.add('on');
  }
  // toque corto en el mar: sobre el nombre de una ciudad abre su ficha; en otro sitio la cierra
  tapAt(x, y) {
    const c = this.land.labelAt(x, y);
    if (c) this.openCard(c); else this.closeCard();
  }

  // ---------------------------------------------------------------- botones
  initButtons($) {
    this.el.sail.onclick = () => this.toggleSail();
    $('mapBtn').onclick = () => this.openMap();
    $('zin').onclick = () => this.zoomBy(1.25);
    $('zout').onclick = () => this.zoomBy(1 / 1.25);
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
    let msg = '', btn = '';
    if (s.mode === 'sail' && c) { msg = '⚓ Puerto de ' + c.name; btn = c.berths && c.berths.length ? '⚓ Atracar' : ''; }
    else if (s.mode === 'docking') msg = '⚓ Atracando en ' + c.name + '…';
    else if (s.mode === 'docked') { msg = '⚓ Atracado en ' + c.name; btn = '⛵ Zarpar'; }
    else if (s.mode === 'undocking') msg = '⛵ Zarpando de ' + c.name + '…';
    const key = msg + '|' + btn;
    if (key === this.portKey) return;                       // solo se toca el DOM cuando cambia
    this.portKey = key;
    this.el.toast.querySelector('b').textContent = msg;
    this.el.toast.classList.toggle('on', !!msg);
    this.el.dock.textContent = btn;
    this.el.dock.classList.toggle('on', !!btn);
    this.syncSailBtn();
  }

  // ---------------------------------------------------------------- minimapa
  // Viento de todo el mar, costa, ciudades, barco y lo que se ve. Tocarlo abre el mapa de la región.
  initMinimap() {
    const W = this.world, mm = this.el.minimap;
    this.MH = Math.round(Math.min(150, innerHeight * 0.32)); this.MW = Math.round(this.MH * W.w / W.h);
    this.FW = 30; this.FH = Math.round(30 * W.h / W.w);
    this.field = document.createElement('canvas'); this.field.width = this.FW; this.field.height = this.FH;
    mm.width = this.MW * 2; mm.height = this.MH * 2; mm.style.width = this.MW + 'px'; mm.style.height = this.MH + 'px';
    this.landMini = document.createElement('canvas'); this.landMini.width = this.MW * 2; this.landMini.height = this.MH * 2;
    { const g = this.landMini.getContext('2d'); g.scale(2, 2); this.land.drawMini(g, this.MW, this.MH); }
    document.documentElement.style.setProperty('--mmh', this.MH + 'px');
    this.mctx = mm.getContext('2d');
    this.mmTimer = 0;
    mm.addEventListener('pointerdown', e => { e.stopPropagation(); this.openMap(); });
  }
  drawMinimap(dt, VW, VH) {
    const { MW, MH, FW, FH, world: W, wind, land, cam, ship, mctx } = this;
    this.mmTimer -= dt;
    if (this.mmTimer <= 0) {                                 // el campo de viento se recalcula cada 0,4 s
      this.mmTimer = 0.4;
      const fctx = this.field.getContext('2d'), img = fctx.createImageData(FW, FH), d = img.data;
      for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
        const s = wind.sample((i + 0.5) / FW * W.w, (j + 0.5) / FH * W.h).s, o = (j * FW + i) * 4;
        d[o] = 60 - 45 * s; d[o + 1] = 150 - 95 * s; d[o + 2] = 190 - 90 * s; d[o + 3] = 255;
      }
      fctx.putImageData(img, 0, 0);
    }
    mctx.setTransform(2, 0, 0, 2, 0, 0);
    mctx.imageSmoothingEnabled = true; mctx.drawImage(this.field, 0, 0, MW, MH);
    const kx = MW / W.w, ky = MH / W.h;
    mctx.drawImage(this.landMini, 0, 0, MW, MH);
    mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 1;          // flechas de viento
    for (let j = 1; j < 6; j++) for (let i = 1; i < 4; i++) {
      const x = i / 4 * W.w * 0.75, y = j / 6 * W.h, w = wind.sample(x, y), l = 4 + 9 * w.s;
      if (land.onLand(x, y)) continue;
      const ux = Math.cos(w.dir), uy = -Math.sin(w.dir), X = x * kx, Y = y * ky;
      mctx.beginPath(); mctx.moveTo(X - ux * l, Y - uy * l); mctx.lineTo(X + ux * l, Y + uy * l);
      mctx.lineTo(X + ux * l - ux * 3 - uy * 2, Y + uy * l - uy * 3 + ux * 2); mctx.stroke();
    }
    const SE = ShipModel.SE, vw = VW / cam.z, vh = VH / (cam.z * SE);      // lo que se ve
    mctx.strokeStyle = '#fff'; mctx.strokeRect((cam.x - vw / 2) * kx, (cam.y - vh / 2) * ky, vw * kx, vh * ky);
    mctx.fillStyle = '#ffd34d'; mctx.beginPath(); mctx.arc(ship.x * kx, ship.y * ky, 3, 0, Math.PI * 2); mctx.fill();
  }

  // ---------------------------------------------------------------- cada fotograma
  // zona libre de la pantalla para la etiqueta del puerto: sin brújula, minimapa ni botones de la
  // derecha, por debajo del aviso de arriba y por encima de los botones de abajo
  safeRect(VW, VH) {
    if (this._safe && this._safe.VW === VW && this._safe.VH === VH) return this._safe;
    const R = id => document.getElementById(id).getBoundingClientRect();
    const right = Math.min(R('minimap').left, R('btns').left);
    this._safe = { VW, VH, x0: R('compass').right + 8, x1: right - 8, y0: 64, y1: VH - 92 };
    return this._safe;
  }

  update(dt, VW, VH) {
    this.updatePort();
    this.compass.draw(this.ship);
    this.drawMinimap(dt, VW, VH);
    this.regionMap.draw();
  }
}
