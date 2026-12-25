// Tierra del mapa (MAP, generado por tools/map/build_map.py): costa real, geometría (dentro/fuera,
// distancia al mar, abrigo del viento), dibujo de la costa y las ciudades, y minimapa.
// Los métodos están repartidos por temas en esta carpeta y se añaden a la clase al final:
//   terrain.js (relieve, texturas, montañas, bajíos) · cities.js (edificios, muelles, amarraderos)
//   labels.js (etiquetas) · collision.js (choques con la costa y los muelles)
//   routes.js (camino de atraque que bordea la costa)
import { MathX } from '../../core/math.js';
import { ShipModel } from '../../ship/model3d.js';
import { TerrainMethods } from './terrain.js';
import { CityMethods } from './cities.js';
import { bindCity } from '../../game/city_level.js';
import { LabelMethods } from './labels.js';
import { CollisionMethods } from './collision.js';
import { RouteMethods } from './routes.js';
import { Hazards } from '../hazards.js';
import { screenOf } from '../../core/view.js';

export class Land {
  static SHELTER_MIN = 0.6; // fuerza del viento junto a la costa
  static SHELTER_NEAR = 300; // hasta ~3 km de la costa: abrigo máximo
  static SHELTER_FAR = 1200; // a ~12 km el viento ya sopla con toda su fuerza

  constructor(map) {
    this.map = map;
    this.polys = [map.land, ...map.islands].map(p => {
      let x0 = 1e9,
        y0 = 1e9,
        x1 = -1e9,
        y1 = -1e9;
      for (const [x, y] of p) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      return { pts: p, x0, y0, x1, y1 };
    });
    // segmentos de costa (sin el cierre del polígono de tierra, que está fuera del mapa por el este)
    this.coastSegs = [];
    const L = map.land;
    for (let i = 0; i < L.length - 3; i++) this.coastSegs.push([L[i], L[i + 1]]);
    for (const isl of map.islands) for (let i = 0; i < isl.length; i++) this.coastSegs.push([isl[i], isl[(i + 1) % isl.length]]);
    this.buildMask();
    this.buildSeaDist();
    // los métodos de terrain.js, cities.js… se añaden al prototipo (Object.assign al final del
    // fichero) y TypeScript no los ve: se llaman a través de `self`
    const self = /** @type {any} */ (this);
    self.buildTexture();
    // cada ciudad con su tamaño (game/city_level.js; pueblos hasta que la partida diga otra cosa)
    this.cities = map.cities.map(c => {
      const o = bindCity({ ...c });
      return Object.assign(o, self.makeCity(o));
    });
    this.ports = this.cities.filter(c => c.port);
    this.hazards = new Hazards(this); // rocas, arrecifes, islotes y bajos de arena
  }

  // ---------------------------------------------------------------- geometría
  // la ciudad de id (o undefined)
  city(id) {
    return this.cities.find(c => c.id === id);
  }
  inside(x, y) {
    for (const p of this.polys) if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && MathX.pip(x, y, p.pts)) return true;
    return false;
  }
  buildMask() {
    // rejilla rápida para olas y efectos
    const C = (this.MC = 50);
    this.mw = Math.ceil(this.map.w / C);
    this.mh = Math.ceil(this.map.h / C);
    this.mask = new Uint8Array(this.mw * this.mh);
    for (let j = 0; j < this.mh; j++)
      for (let i = 0; i < this.mw; i++) this.mask[j * this.mw + i] = this.inside((i + 0.5) * C, (j + 0.5) * C) ? 1 : 0;
  }
  onLand(x, y) {
    const i = Math.floor(x / this.MC),
      j = Math.floor(y / this.MC);
    if (i < 0 || j < 0 || i >= this.mw || j >= this.mh) return this.inside(x, y);
    return this.mask[j * this.mw + i] === 1;
  }
  // distancia a la costa en el mar (rejilla de 100 u, interpolada): para el abrigo del viento
  buildSeaDist() {
    const C = (this.DC = 100);
    this.dw = Math.ceil(this.map.w / C) + 1;
    this.dh = Math.ceil(this.map.h / C) + 1;
    this.sdist = new Float32Array(this.dw * this.dh);
    for (let j = 0; j < this.dh; j++)
      for (let i = 0; i < this.dw; i++) {
        const x = i * C,
          y = j * C;
        this.sdist[j * this.dw + i] = this.inside(x, y) ? 0 : this.coastDist(x, y);
      }
  }
  seaDist(x, y) {
    const fx = MathX.clamp(x / this.DC, 0, this.dw - 1.001),
      fy = MathX.clamp(y / this.DC, 0, this.dh - 1.001);
    const i = Math.floor(fx),
      j = Math.floor(fy),
      u = fx - i,
      v = fy - j,
      W = this.dw,
      d = this.sdist;
    const a = d[j * W + i],
      b = d[j * W + i + 1],
      c = d[(j + 1) * W + i],
      e = d[(j + 1) * W + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  }
  // factor del viento por abrigo de la costa: 60 % pegado a tierra, 100 % a partir de ~12 km
  shelter(x, y) {
    return Land.SHELTER_MIN + (1 - Land.SHELTER_MIN) * MathX.smoothstep(Land.SHELTER_NEAR, Land.SHELTER_FAR, this.seaDist(x, y));
  }

  coastDist(x, y) {
    let best = 1e9;
    for (const [[ax, ay], [bx, by]] of this.coastSegs) {
      const dx = bx - ax,
        dy = by - ay,
        l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const ex = ax + t * dx - x,
        ey = ay + t * dy - y,
        d = ex * ex + ey * ey;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  // ---------------------------------------------------------------- dibujo
  draw(ctx, cam, VW, VH, t) {
    const self = /** @type {any} */ (this); // métodos y texturas de los otros ficheros de land/
    const z = cam.z,
      SE = ShipModel.SE;
    const toS = screenOf(cam, VW, VH);
    const path = () => {
      ctx.beginPath();
      for (const p of this.polys)
        p.pts.forEach(([x, y], k) => {
          const s = toS(x, y);
          if (k) ctx.lineTo(s[0], s[1]);
          else ctx.moveTo(s[0], s[1]);
        });
    };
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // rompiente suave en la orilla
    path();
    ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.12 * Math.sin(t / 700)})`;
    ctx.lineWidth = 26 * z;
    ctx.stroke();
    // terreno
    ctx.save();
    path();
    ctx.clip('nonzero');
    const o = toS(0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(self.tex, o[0], o[1], self.tex.width * self.TC * z, self.tex.height * self.TC * SE * z);
    if (!this.detailPat) this.detailPat = ctx.createPattern(self.detail, 'repeat');
    const k = 2.6 * z; // 1 px de la trama = 2,6 u
    this.detailPat.setTransform(new DOMMatrix([k, 0, 0, k * SE, o[0], o[1]]));
    ctx.fillStyle = this.detailPat;
    ctx.fillRect(0, 0, VW, VH);
    self.drawPeaks(ctx, toS, cam, VW, VH, z);
    ctx.restore();
    // playa
    path();
    ctx.strokeStyle = '#e3cf98';
    ctx.lineWidth = 12 * z;
    ctx.stroke();
    ctx.restore();
    this.hazards.drawSolid(ctx, cam, VW, VH); // islotes y rocas
    self.drawMapLabels(ctx, toS, VW, VH);

    // ciudades visibles
    const mx = VW / 2 / z + 500,
      my = VH / 2 / (z * SE) + 500;
    for (const c of this.cities) {
      if (Math.abs(c.x - cam.x) > mx || Math.abs(c.y - cam.y) > my) continue;
      if (c.id === 'tiro') self.drawWalls(ctx, toS, z);
      for (const p of c.piers) self.drawPier(ctx, p, toS, z, SE);
      for (const q of c.buildings) self.drawBuilding(ctx, q, toS, z, SE);
    }
  }

  // dibujo para el minimapa (una vez)
  drawMini(g, W, H) {
    const kx = W / this.map.w,
      ky = H / this.map.h;
    g.fillStyle = '#8fa860';
    g.strokeStyle = '#e3cf98';
    g.lineWidth = 1;
    for (const p of this.polys) {
      g.beginPath();
      p.pts.forEach(([x, y], k) => (k ? g.lineTo(x * kx, y * ky) : g.moveTo(x * kx, y * ky)));
      g.closePath();
      g.fill();
      g.stroke();
    }
    this.hazards.drawMap(g, (x, y) => [x * kx, y * ky], kx);
    g.font = 'bold 9px Georgia';
    g.textBaseline = 'middle';
    for (const c of this.cities) {
      if (c.size < 1) continue;
      g.fillStyle = (this.map.factions[c.faction] || {}).color || '#555';
      g.beginPath();
      g.arc(c.x * kx, c.y * ky, 2 + c.size * 0.7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2a1a0a';
      const right = c.x * kx > W - 42; // cerca del borde: nombre a la izquierda
      g.textAlign = right ? 'right' : 'left';
      g.fillText(c.name, c.x * kx + (right ? -5 : 5), c.y * ky);
    }
  }
}

Object.assign(Land.prototype, TerrainMethods, CityMethods, LabelMethods, CollisionMethods, RouteMethods);
