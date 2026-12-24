// Minimapa (arriba a la derecha): viento, costa, ciudades, barco y lo que se ve en pantalla.
// Enseña un trozo del mapa (VIEW_H de norte a sur, todo el ancho y algo de tierra al este) que
// sigue al barco: cuando se acerca al borde de arriba o de abajo (EDGE), el trozo se desliza.
// Se adapta a la altura de la pantalla (máx. MAX_H px, H_K del alto). Tocarlo abre el mapa de la región (onTap).
import { ShipModel } from '../ship/model3d.js';

export class Minimap {
  static VIEW_H = 13300; // unidades de norte a sur que se ven (el alto del mapa de antes de Biblos y Dor)
  static EAST = 11800; // hasta dónde llega al este (algo de tierra detrás de la costa)
  static EDGE = 0.22; // a menos de esta parte del alto del borde, el trozo se desliza
  static MAX_H = 165;
  static H_K = 0.36;
  constructor(el, { world, wind, land, cam, ship, onTap }) {
    /** @type {HTMLCanvasElement} */
    this.el = el;
    /** @type {any[]} barcos piratas (los pone main.js) */
    this.pirates = [];
    this.fleet = null; // los demás barcos de tu flota: () => [{ x, y }] (main.js)
    this.escort = null; // el mercante que escoltas: () => { x, y } | null (main.js)
    /** @type {any} las tormentas (world/storms.js; las pone main.js) */
    this.storms = null;
    this.world = world;
    this.wind = wind;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.cam = cam;
    this.ship = ship;
    this.VH = Math.min(Minimap.VIEW_H, world.h);
    this.y0 = null; // borde norte del trozo que se ve (null: aún sin colocar)
    this.FW = 30;
    this.FH = Math.round((30 * world.h) / world.w);
    this.field = document.createElement('canvas');
    this.field.width = this.FW;
    this.field.height = this.FH;
    this.landMini = document.createElement('canvas');
    this.resize();
    addEventListener('resize', () => this.resize()); // al girar el móvil o cambiar el tamaño
    this.ctx = el.getContext('2d');
    this.timer = 0;
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      onTap();
    });
  }

  // tamaño según la altura de la pantalla; el fondo de costa (de todo el mapa) se vuelve a dibujar solo si cambia
  resize() {
    const W = this.world,
      MH = Math.round(Math.min(Minimap.MAX_H, innerHeight * Minimap.H_K));
    if (MH === this.MH) return;
    this.MH = MH;
    this.k = MH / this.VH; // px por unidad del mundo
    this.MW = Math.round(Minimap.EAST * this.k);
    const el = this.el;
    el.width = this.MW * 2;
    el.height = MH * 2;
    el.style.width = this.MW + 'px';
    el.style.height = MH + 'px';
    this.landMini.width = this.MW * 2;
    this.landMini.height = Math.ceil(W.h * this.k * 2);
    const g = this.landMini.getContext('2d');
    g.scale(2, 2);
    this.land.drawMini(g, W.w * this.k, W.h * this.k);
  }
  // el trozo sigue al barco: se desliza cuando el barco se acerca al borde de arriba o de abajo
  follow(p) {
    const { VH } = this,
      edge = VH * Minimap.EDGE,
      max = this.world.h - VH;
    if (this.y0 === null) this.y0 = p.y - VH / 2;
    if (p.y < this.y0 + edge) this.y0 = p.y - edge;
    if (p.y > this.y0 + VH - edge) this.y0 = p.y - VH + edge;
    this.y0 = Math.min(max, Math.max(0, this.y0));
  }

  draw(dt, VW, VH) {
    const { MW, MH, world: W, cam, ship, ctx } = this;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.4; // el campo de viento se recalcula cada 0,4 s
      this.paintWindField();
    }
    const p = ship.mapPos || ship; // de viaje con el capitán, por su ruta
    this.follow(p);
    const kx = this.k,
      ky = this.k,
      top = this.y0 * ky;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = '#8fa860'; // tierra al este, más allá del mapa
    ctx.fillRect(0, 0, MW, MH);
    ctx.translate(0, -top);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.field, 0, 0, W.w * kx, W.h * ky);
    ctx.drawImage(this.landMini, 0, 0, this.landMini.width / 2, this.landMini.height / 2);
    this.windArrows(ctx, kx, ky);
    if (this.storms) this.storms.drawMap(ctx, (x, y) => [x * kx, y * ky], kx);
    const SE = ShipModel.SE,
      vw = VW / cam.z,
      vh = VH / (cam.z * SE); // lo que se ve
    ctx.strokeStyle = '#fff';
    ctx.strokeRect((cam.x - vw / 2) * kx, (cam.y - vh / 2) * ky, vw * kx, vh * ky);
    this.dots(
      ctx,
      (this.pirates || []).filter(q => q.mode !== 'sinking'),
      '#c0392b',
      3,
      { kx, ky },
    ); // piratas
    this.dots(ctx, this.fleet ? this.fleet() : [], '#f3e6c4', 2.5, { kx, ky }); // los demás barcos de tu flota
    const m = this.escort ? this.escort() : null;
    if (m) this.dots(ctx, [m], '#7fd4a0', 3, { kx, ky }); // el mercante que escoltas, en verde
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(p.x * kx, p.y * ky, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // el fondo: más oscuro donde el viento sopla más fuerte
  paintWindField() {
    const { FW, FH, world: W, wind } = this;
    const fctx = this.field.getContext('2d'),
      img = fctx.createImageData(FW, FH),
      d = img.data;
    for (let j = 0; j < FH; j++)
      for (let i = 0; i < FW; i++) {
        const s = wind.sample(((i + 0.5) / FW) * W.w, ((j + 0.5) / FH) * W.h).s,
          o = (j * FW + i) * 4;
        d[o] = 60 - 45 * s;
        d[o + 1] = 150 - 95 * s;
        d[o + 2] = 190 - 90 * s;
        d[o + 3] = 255;
      }
    fctx.putImageData(img, 0, 0);
  }
  // flechas de viento sobre el mar
  windArrows(ctx, kx, ky) {
    const { world: W, wind, land } = this;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 1; // flechas de viento
    for (let j = 1; j < 10; j++)
      for (let i = 1; i < 4; i++) {
        const x = (i / 4) * W.w * 0.75,
          y = (j / 10) * W.h,
          w = wind.sample(x, y),
          l = 4 + 9 * w.s;
        if (land.onLand(x, y)) continue;
        const ux = Math.cos(w.dir),
          uy = -Math.sin(w.dir),
          X = x * kx,
          Y = y * ky;
        ctx.beginPath();
        ctx.moveTo(X - ux * l, Y - uy * l);
        ctx.lineTo(X + ux * l, Y + uy * l);
        ctx.lineTo(X + ux * l - ux * 3 - uy * 2, Y + uy * l - uy * 3 + ux * 2);
        ctx.stroke();
      }
  }
  // puntos de una lista de { x, y } del mundo
  dots(ctx, list, color, r, { kx, ky }) {
    ctx.fillStyle = color;
    for (const q of list) {
      ctx.beginPath();
      ctx.arc(q.x * kx, q.y * ky, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
