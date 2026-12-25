// Terreno: relieve aproximado, textura del suelo con su trama de detalle, montañas en
// perspectiva, rótulos del mapa y bajíos (agua clara junto a la costa y en los puertos).
// Métodos de Land (se añaden a la clase en land.js).
import { MathX } from '../../core/math.js';
import { Noise } from '../../core/noise.js';
import { ShipModel } from '../../ship/model3d.js';
import { screenOf } from '../../core/view.js';
export const TerrainMethods = {
  // altura aproximada del terreno (0 = costa, ~1,3 = cumbres): las montañas empiezan a ~8-10 km
  // de la costa (cordillera del Líbano, colinas de Galilea) y se añaden relieves conocidos (Carmelo)
  elevAt(x, y, d) {
    const ridge = 1 - Math.abs(Noise.fbm(x / 1400, y / 1400, 81) * 2 - 1); // crestas
    let e =
      MathX.smoothstep(400, 2300, d) * (0.45 + 0.55 * ridge) * (0.75 + 0.6 * Noise.fbm(x / 800, y / 800, 77)) +
      0.05 * Noise.fbm(x / 420, y / 420, 78) * MathX.smoothstep(40, 400, d);
    for (const r of this.map.reliefs || []) {
      const k = Math.hypot(x - r.x, y - r.y) / r.r;
      if (k < 1.6)
        e = Math.max(e, r.h * Math.exp(-k * k * 1.6) * (0.8 + 0.4 * Noise.fbm(x / 300, y / 300, 83)) * MathX.smoothstep(20, 220, d));
    }
    return e;
  },

  // la textura del terreno (1 px = 40 u): colores y relieve grandes, con sombreado
  buildTexture() {
    const T = (this.TC = 40),
      tw = Math.ceil(this.map.w / T),
      th = Math.ceil(this.map.h / T);
    const { elev, dist } = this.sampleTerrain(T, tw, th);
    this.elev = elev;
    this.ew = tw;
    this.tex = this.paintTerrain({ T, tw, th, elev, dist });
    this.buildDetail();
    this.buildShallows();
    this.buildPeaks();
  },
  // altura y distancia a la costa en el centro de cada cuadro
  sampleTerrain(T, tw, th) {
    const elev = new Float32Array(tw * th),
      dist = new Float32Array(tw * th);
    for (let j = 0; j < th; j++)
      for (let i = 0; i < tw; i++) {
        const x = (i + 0.5) * T,
          y = (j + 0.5) * T,
          k = j * tw + i;
        // se pinta TODO (también los cuadros de la orilla): el polígono de la costa recorta luego,
        // así no quedan huecos azules dentro de la tierra
        const d = this.onLand(x, y) ? this.coastDist(x, y) : 0;
        dist[k] = d;
        elev[k] = this.elevAt(x, y, d);
      }
    return { elev, dist };
  },
  // el color de cada cuadro: orilla, campos, colinas, cedros, roca y nieve, con luz del noroeste
  paintTerrain({ T, tw, th, elev, dist }) {
    const cv = document.createElement('canvas');
    cv.width = tw;
    cv.height = th;
    const g = cv.getContext('2d'),
      img = g.createImageData(tw, th),
      px = img.data;
    const mix = (a, b, t) => a.map((v, n) => v + (b[n] - v) * t);
    const COAST = [178, 186, 112],
      FIELD = [140, 170, 90],
      HILL = [118, 132, 76],
      ROCK = [146, 132, 102],
      CEDAR = [62, 96, 54],
      SNOW = [236, 236, 230];
    for (let j = 0; j < th; j++)
      for (let i = 0; i < tw; i++) {
        const k = j * tw + i,
          o = k * 4;
        const x = (i + 0.5) * T,
          y = (j + 0.5) * T,
          d = dist[k],
          e = elev[k];
        let c = mix(COAST, FIELD, MathX.smoothstep(20, 160, d));
        c = mix(c, HILL, MathX.smoothstep(0.2, 0.6, e));
        const forest =
          MathX.smoothstep(0.42, 0.75, Noise.fbm(x / 900, y / 900, 91)) *
          MathX.smoothstep(0.35, 0.6, e) *
          (1 - MathX.smoothstep(0.95, 1.15, e));
        c = mix(c, CEDAR, forest * 0.9);
        c = mix(c, ROCK, MathX.smoothstep(0.8, 1.1, e) * 0.85);
        c = mix(c, SNOW, MathX.smoothstep(1.12, 1.25, e));
        // sombreado del relieve, más marcado (luz del noroeste)
        const eL = i > 0 ? elev[k - 1] : e,
          eU = j > 0 ? elev[k - tw] : e;
        const sh = MathX.clamp(1 + (e - eL) * 11 + (e - eU) * 8, 0.7, 1.25);
        px[o] = c[0] * sh;
        px[o + 1] = c[1] * sh;
        px[o + 2] = c[2] * sh;
        px[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    return cv;
  },

  // trama de detalle (olivos, matorral, lindes de campos) que se repite y se ve nítida a cualquier zoom
  buildDetail() {
    const N = 160,
      cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const g = cv.getContext('2d'),
      r = Noise.rng(99);
    g.strokeStyle = 'rgba(90,80,40,.1)';
    g.lineWidth = 1; // lindes de campos
    for (let k = 0; k < 7; k++) {
      const y = r() * N,
        x = r() * N;
      g.beginPath();
      g.moveTo(x - 60, y);
      g.lineTo(x + 60, y + (r() - 0.5) * 20);
      g.stroke();
    }
    for (let k = 0; k < 90; k++) {
      // olivos y matorral
      const x = r() * N,
        y = r() * N,
        s = 1.2 + r() * 2.2;
      g.fillStyle = `rgba(${(50 + r() * 30) | 0},${(70 + r() * 30) | 0},${(35 + r() * 15) | 0},${0.1 + r() * 0.17})`;
      g.beginPath();
      g.ellipse(x, y, s, s * 0.8, 0, 0, Math.PI * 2);
      g.fill();
      for (const dx of [-N, N]) {
        g.beginPath();
        g.ellipse(x + dx, y, s, s * 0.8, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    this.detail = cv;
  },

  // profundidad del mar: franja de agua clara junto a la costa (~3-4 km) y bahías poco profundas
  // alrededor de los puertos (~7 km); se funde poco a poco con el azul del mar abierto
  buildShallows() {
    const T = 40,
      tw = Math.ceil(this.map.w / T),
      th = Math.ceil(this.map.h / T);
    const cv = document.createElement('canvas');
    cv.width = tw;
    cv.height = th;
    const g = cv.getContext('2d'),
      img = g.createImageData(tw, th),
      px = img.data;
    const ports = this.map.cities.filter(c => c.port);
    for (let j = 0; j < th; j++)
      for (let i = 0; i < tw; i++) {
        const x = (i + 0.5) * T,
          y = (j + 0.5) * T,
          o = (j * tw + i) * 4;
        const d = this.seaDist(x, y);
        let s = 1 - MathX.smoothstep(0, 380, d * (0.85 + 0.3 * Noise.fbm(x / 500, y / 500, 61)));
        for (const c of ports) {
          const dp = Math.hypot(x - c.port[0], y - c.port[1]);
          s = Math.max(s, (1 - MathX.smoothstep(150, 750, dp)) * (1 - MathX.smoothstep(250, 900, d)));
        }
        if (s <= 0) continue;
        // de turquesa (más hondo) a verde arena (muy poco fondo)
        const sand = MathX.smoothstep(0.75, 1, s);
        px[o] = 95 + 90 * sand;
        px[o + 1] = 200 + 25 * sand;
        px[o + 2] = 205 - 15 * sand;
        px[o + 3] = 210 * Math.pow(s, 1.3);
      }
    g.putImageData(img, 0, 0);
    this.shallow = cv;
  },

  // picos en perspectiva sobre las zonas altas
  buildPeaks() {
    const r = Noise.rng(4242),
      C = 300,
      out = [];
    for (let y = C / 2; y < this.map.h; y += C)
      for (let x = C / 2; x < this.map.w + 600; x += C) {
        const px = x + (r() - 0.5) * C * 0.8,
          py = y + (r() - 0.5) * C * 0.8;
        if (!this.inside(px, py)) continue;
        const d = this.coastDist(px, py),
          e = this.elevAt(px, py, d);
        if (e < 0.5 || r() > 0.35 + 0.6 * (e - 0.5)) continue;
        const s = 0.7 + 0.6 * r();
        const ridge = [r(), r(), r(), r()].map(v => 0.75 + 0.5 * v);
        out.push({
          x: px,
          y: py,
          e,
          w: (150 + 220 * e) * s,
          h: (70 + 250 * e) * s * (0.8 + 0.4 * r()),
          sk: (r() - 0.5) * 0.5,
          forest: e < 0.95 && r() < 0.6,
          ridge,
        });
      }
    out.sort((a, b) => a.y - b.y);
    this.peaks = out;
  },

  drawShallows(ctx, cam, VW, VH) {
    const z = cam.z,
      SE = ShipModel.SE,
      o = screenOf(cam, VW, VH)(0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.shallow, o[0], o[1], this.shallow.width * 40 * z, this.shallow.height * 40 * SE * z);
  },

  // eslint-disable-next-line max-params, max-lines-per-function -- ~300 picos por fotograma: se evita crear objetos
  drawPeaks(ctx, toS, cam, VW, VH, z) {
    const CE = ShipModel.CE,
      mx = VW / 2 / z + 400,
      my = VH / 2 / (z * ShipModel.SE) + 400;
    for (const p of this.peaks) {
      if (Math.abs(p.x - cam.x) > mx || Math.abs(p.y - cam.y) > my) continue;
      const [sx, sy] = toS(p.x, p.y),
        w = (p.w * z) / 2,
        h = p.h * CE * z,
        ax = sx + p.sk * w;
      const rock = MathX.smoothstep(0.75, 1.05, p.e);
      const lit = p.forest ? [96, 128, 70] : [156 - 20 * (1 - rock), 146 - 4 * (1 - rock), 112 - 20 * (1 - rock)];
      const sh = lit.map(v => v * 0.62);
      ctx.fillStyle = 'rgba(30,40,25,.18)'; // sombra al sureste
      ctx.beginPath();
      ctx.ellipse(sx + w * 0.35, sy + 2 * z, w * 1.05, w * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      const R = p.ridge; // cresta irregular
      const L1 = [sx - w * 0.62, sy - h * 0.34 * R[0]],
        L2 = [ax - w * 0.3, sy - h * 0.66 * R[1]];
      const R1 = [ax + w * 0.28, sy - h * 0.7 * R[2]],
        R2 = [sx + w * 0.6, sy - h * 0.36 * R[3]];
      const foot = [ax + w * 0.08, sy];
      const g1 = ctx.createLinearGradient(0, sy - h, 0, sy);
      g1.addColorStop(0, `rgb(${lit.map(v => Math.min(255, v * 1.12) | 0)})`);
      g1.addColorStop(1, `rgb(${lit.map(v => (v * 0.92) | 0)})`);
      ctx.fillStyle = g1; // ladera iluminada (oeste)
      ctx.beginPath();
      ctx.moveTo(sx - w, sy);
      ctx.lineTo(...L1);
      ctx.lineTo(...L2);
      ctx.lineTo(ax, sy - h);
      ctx.lineTo(...foot);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `rgb(${sh.map(v => v | 0)})`; // ladera en sombra (este)
      ctx.beginPath();
      ctx.moveTo(ax, sy - h);
      ctx.lineTo(...R1);
      ctx.lineTo(...R2);
      ctx.lineTo(sx + w, sy);
      ctx.lineTo(...foot);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,35,20,.25)';
      ctx.lineWidth = Math.max(0.6, 1.2 * z); // arista
      ctx.beginPath();
      ctx.moveTo(ax, sy - h);
      ctx.lineTo(...foot);
      ctx.stroke();
      if (p.e > 1.08) {
        // nieve en las cumbres
        const k = MathX.clamp((p.e - 1.08) * 2.2 + 0.25, 0.25, 0.45);
        ctx.fillStyle = '#f1f1ec';
        ctx.beginPath();
        ctx.moveTo(ax, sy - h);
        ctx.lineTo(ax - w * 0.35 * k * 2.2, sy - h * (1 - k));
        ctx.lineTo(ax - w * 0.05, sy - h * (1 - k * 0.7));
        ctx.lineTo(ax + w * 0.12, sy - h * (1 - k));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c9ccd0';
        ctx.beginPath();
        ctx.moveTo(ax, sy - h);
        ctx.lineTo(ax + w * 0.12, sy - h * (1 - k));
        ctx.lineTo(ax + w * 0.4 * k * 1.6, sy - h * (1 - k * 0.9));
        ctx.closePath();
        ctx.fill();
      }
    }
  },

  drawMapLabels(ctx, toS, VW, VH) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic bold 15px Georgia';
    for (const L of this.map.labels || []) {
      const [x, y] = toS(L.x, L.y);
      if (x < -200 || x > VW + 200 || y < -50 || y > VH + 50) continue;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(40,30,15,.55)';
      ctx.strokeText(L.text, x, y);
      ctx.fillStyle = 'rgba(246,236,212,.9)';
      ctx.fillText(L.text, x, y);
    }
    ctx.restore();
  },
};
