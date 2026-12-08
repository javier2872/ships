// Tierra y ciudades del mapa (MAP, generado por tools/build_map.py): costa real con playa y
// bajíos, relieve hacia las montañas del Líbano, colisión, ciudades con edificios, puertos,
// nombres y aviso al entrar en un puerto.
class Land {
  static GOODS_MIN_ZOOM = 0.45;   // por debajo de este zoom solo se ve el nombre de la ciudad
  static SHELTER_MIN = 0.6;     // fuerza del viento junto a la costa
  static SHELTER_NEAR = 300;    // hasta ~3 km de la costa: abrigo máximo
  static SHELTER_FAR = 1200;    // a ~12 km el viento ya sopla con toda su fuerza

  constructor(map) {
    this.map = map;
    this.polys = [map.land, ...map.islands].map(p => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return { pts: p, x0, y0, x1, y1 };
    });
    // segmentos de costa (sin el cierre del polígono de tierra, que está fuera del mapa por el este)
    this.coastSegs = [];
    const L = map.land;
    for (let i = 0; i < L.length - 3; i++) this.coastSegs.push([L[i], L[i + 1]]);
    for (const isl of map.islands) for (let i = 0; i < isl.length; i++) this.coastSegs.push([isl[i], isl[(i + 1) % isl.length]]);
    this.buildMask();
    this.buildSeaDist();
    this.buildTexture();
    this.cities = map.cities.map(c => Object.assign({}, c, this.makeCity(c)));
    this.ports = this.cities.filter(c => c.port);
  }

  // ---------------------------------------------------------------- geometría
  static pip(x, y, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[j];
      if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c;
    }
    return c;
  }
  inside(x, y) {
    for (const p of this.polys) if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1 && Land.pip(x, y, p.pts)) return true;
    return false;
  }
  buildMask() {                                 // rejilla rápida para olas y efectos
    const C = this.MC = 50;
    this.mw = Math.ceil(this.map.w / C); this.mh = Math.ceil(this.map.h / C);
    this.mask = new Uint8Array(this.mw * this.mh);
    for (let j = 0; j < this.mh; j++) for (let i = 0; i < this.mw; i++) this.mask[j * this.mw + i] = this.inside((i + 0.5) * C, (j + 0.5) * C) ? 1 : 0;
  }
  onLand(x, y) {
    const i = Math.floor(x / this.MC), j = Math.floor(y / this.MC);
    if (i < 0 || j < 0 || i >= this.mw || j >= this.mh) return this.inside(x, y);
    return this.mask[j * this.mw + i] === 1;
  }
  // distancia a la costa en el mar (rejilla de 100 u, interpolada): para el abrigo del viento
  buildSeaDist() {
    const C = this.DC = 100;
    this.dw = Math.ceil(this.map.w / C) + 1; this.dh = Math.ceil(this.map.h / C) + 1;
    this.sdist = new Float32Array(this.dw * this.dh);
    for (let j = 0; j < this.dh; j++) for (let i = 0; i < this.dw; i++) {
      const x = i * C, y = j * C;
      this.sdist[j * this.dw + i] = this.inside(x, y) ? 0 : this.coastDist(x, y);
    }
  }
  seaDist(x, y) {
    const fx = MathX.clamp(x / this.DC, 0, this.dw - 1.001), fy = MathX.clamp(y / this.DC, 0, this.dh - 1.001);
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, W = this.dw, d = this.sdist;
    const a = d[j * W + i], b = d[j * W + i + 1], c = d[(j + 1) * W + i], e = d[(j + 1) * W + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  }
  // factor del viento por abrigo de la costa: 60 % pegado a tierra, 100 % a partir de ~12 km
  shelter(x, y) {
    return Land.SHELTER_MIN + (1 - Land.SHELTER_MIN) * MathX.smoothstep(Land.SHELTER_NEAR, Land.SHELTER_FAR, this.seaDist(x, y));
  }

  coastDist(x, y) {
    let best = 1e9;
    for (const [[ax, ay], [bx, by]] of this.coastSegs) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const ex = ax + t * dx - x, ey = ay + t * dy - y, d = ex * ex + ey * ey;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  // el barco no puede entrar en tierra: comprueba proa, centro y popa
  collide(ship, px, py) {
    const [fx, fy] = ship.fwd;
    const hit = [0, 55, -55].some(k => this.inside(ship.x + fx * k, ship.y + fy * k)) || this.hitsPier(ship);
    if (hit) { ship.x = px; ship.y = py; ship.v *= 0.25; ship.dvx = ship.dvy = 0; }
    ship.x = MathX.clamp(ship.x, 60, this.map.w - 60);
    ship.y = MathX.clamp(ship.y, 60, this.map.h - 60);
    return hit;
  }

  // ¿el casco toca algún muelle? El muelle es un segmento de 16 u de ancho; el casco se comprueba
  // en 5 puntos a lo largo de la quilla y en ambos costados (±15 u)
  hitsPier(ship) {
    const [fx, fy] = ship.fwd, PIER_HALF = 8;
    const pts = [];
    for (const k of [-55, -27, 0, 27, 55]) for (const sd of [0, 15, -15]) pts.push([ship.x + fx * k - fy * sd, ship.y + fy * k + fx * sd]);
    for (const c of this.ports) {
      const p = c.pier; if (!p) continue;
      if (Math.hypot(ship.x - p.x0, ship.y - p.y0) > 400) continue;          // muelle lejano
      const dx = p.x1 - p.x0, dy = p.y1 - p.y0, L2 = dx * dx + dy * dy;
      for (const [x, y] of pts) {
        const t = MathX.clamp(((x - p.x0) * dx + (y - p.y0) * dy) / L2, 0, 1);
        if (Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t) < PIER_HALF) return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- textura del terreno
  // altura aproximada del terreno (0 = costa, ~1,3 = cumbres): las montañas empiezan a ~8-10 km
  // de la costa (cordillera del Líbano, colinas de Galilea) y se añaden relieves conocidos (Carmelo)
  elevAt(x, y, d) {
    const ridge = 1 - Math.abs(Noise.fbm(x / 1400, y / 1400, 81) * 2 - 1);          // crestas
    let e = MathX.smoothstep(400, 2300, d) * (0.45 + 0.55 * ridge) * (0.75 + 0.6 * Noise.fbm(x / 800, y / 800, 77))
          + 0.05 * Noise.fbm(x / 420, y / 420, 78) * MathX.smoothstep(40, 400, d);
    for (const r of this.map.reliefs || []) {
      const k = Math.hypot(x - r.x, y - r.y) / r.r;
      if (k < 1.6) e = Math.max(e, r.h * Math.exp(-k * k * 1.6) * (0.8 + 0.4 * Noise.fbm(x / 300, y / 300, 83)) * MathX.smoothstep(20, 220, d));
    }
    return e;
  }

  buildTexture() {
    const T = this.TC = 40, tw = Math.ceil(this.map.w / T), th = Math.ceil(this.map.h / T);
    const elev = new Float32Array(tw * th), dist = new Float32Array(tw * th);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const x = (i + 0.5) * T, y = (j + 0.5) * T, k = j * tw + i;
      // se pinta TODO (también los cuadros de la orilla): el polígono de la costa recorta luego,
      // así no quedan huecos azules dentro de la tierra
      const d = this.onLand(x, y) ? this.coastDist(x, y) : 0;
      dist[k] = d; elev[k] = this.elevAt(x, y, d);
    }
    this.elev = elev; this.ew = tw;
    const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    const g = cv.getContext('2d'), img = g.createImageData(tw, th), px = img.data;
    const mix = (a, b, t) => a.map((v, n) => v + (b[n] - v) * t);
    const COAST = [178, 186, 112], FIELD = [140, 170, 90], HILL = [118, 132, 76], ROCK = [146, 132, 102], CEDAR = [62, 96, 54], SNOW = [236, 236, 230];
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const k = j * tw + i, o = k * 4;
      const x = (i + 0.5) * T, y = (j + 0.5) * T, d = dist[k], e = elev[k];
      let c = mix(COAST, FIELD, MathX.smoothstep(20, 160, d));
      c = mix(c, HILL, MathX.smoothstep(0.2, 0.6, e));
      const forest = MathX.smoothstep(0.42, 0.75, Noise.fbm(x / 900, y / 900, 91)) * MathX.smoothstep(0.35, 0.6, e) * (1 - MathX.smoothstep(0.95, 1.15, e));
      c = mix(c, CEDAR, forest * 0.9);
      c = mix(c, ROCK, MathX.smoothstep(0.8, 1.1, e) * 0.85);
      c = mix(c, SNOW, MathX.smoothstep(1.12, 1.25, e));
      // sombreado del relieve, más marcado (luz del noroeste)
      const eL = i > 0 ? elev[k - 1] : e, eU = j > 0 ? elev[k - tw] : e;
      const sh = MathX.clamp(1 + (e - eL) * 11 + (e - eU) * 8, 0.7, 1.25);
      px[o] = c[0] * sh; px[o + 1] = c[1] * sh; px[o + 2] = c[2] * sh; px[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.tex = cv;
    this.buildDetail();
    this.buildShallows();
    this.buildPeaks();
  }

  // trama de detalle (olivos, matorral, lindes de campos) que se repite y se ve nítida a cualquier zoom
  buildDetail() {
    const N = 160, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), r = Noise.rng(99);
    g.strokeStyle = 'rgba(90,80,40,.1)'; g.lineWidth = 1;                       // lindes de campos
    for (let k = 0; k < 7; k++) { const y = r() * N, x = r() * N; g.beginPath(); g.moveTo(x - 60, y); g.lineTo(x + 60, y + (r() - 0.5) * 20); g.stroke(); }
    for (let k = 0; k < 90; k++) {                                              // olivos y matorral
      const x = r() * N, y = r() * N, s = 1.2 + r() * 2.2;
      g.fillStyle = `rgba(${50 + r() * 30 | 0},${70 + r() * 30 | 0},${35 + r() * 15 | 0},${0.1 + r() * 0.17})`;
      g.beginPath(); g.ellipse(x, y, s, s * 0.8, 0, 0, Math.PI * 2); g.fill();
      for (const dx of [-N, N]) { g.beginPath(); g.ellipse(x + dx, y, s, s * 0.8, 0, 0, Math.PI * 2); g.fill(); }
    }
    this.detail = cv;
  }

  // profundidad del mar: franja de agua clara junto a la costa (~3-4 km) y bahías poco profundas
  // alrededor de los puertos (~7 km); se funde poco a poco con el azul del mar abierto
  buildShallows() {
    const T = 40, tw = Math.ceil(this.map.w / T), th = Math.ceil(this.map.h / T);
    const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    const g = cv.getContext('2d'), img = g.createImageData(tw, th), px = img.data;
    const ports = this.map.cities.filter(c => c.port);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const x = (i + 0.5) * T, y = (j + 0.5) * T, o = (j * tw + i) * 4;
      const d = this.seaDist(x, y);
      let s = 1 - MathX.smoothstep(0, 380, d * (0.85 + 0.3 * Noise.fbm(x / 500, y / 500, 61)));
      for (const c of ports) {
        const dp = Math.hypot(x - c.port[0], y - c.port[1]);
        s = Math.max(s, (1 - MathX.smoothstep(150, 750, dp)) * (1 - MathX.smoothstep(250, 900, d)));
      }
      if (s <= 0) continue;
      // de turquesa (más hondo) a verde arena (muy poco fondo)
      const sand = MathX.smoothstep(0.75, 1, s);
      px[o] = 95 + 90 * sand; px[o + 1] = 200 + 25 * sand; px[o + 2] = 205 - 15 * sand; px[o + 3] = 210 * Math.pow(s, 1.3);
    }
    g.putImageData(img, 0, 0);
    this.shallow = cv;
  }

  // picos en perspectiva sobre las zonas altas
  buildPeaks() {
    const r = Noise.rng(4242), C = 300, out = [];
    for (let y = C / 2; y < this.map.h; y += C) for (let x = C / 2; x < this.map.w + 600; x += C) {
      const px = x + (r() - 0.5) * C * 0.8, py = y + (r() - 0.5) * C * 0.8;
      if (!this.inside(px, py)) continue;
      const d = this.coastDist(px, py), e = this.elevAt(px, py, d);
      if (e < 0.5 || r() > 0.35 + 0.6 * (e - 0.5)) continue;
      const s = 0.7 + 0.6 * r();
      const ridge = [r(), r(), r(), r()].map(v => 0.75 + 0.5 * v);
      out.push({ x: px, y: py, e, w: (150 + 220 * e) * s, h: (70 + 250 * e) * s * (0.8 + 0.4 * r()), sk: (r() - 0.5) * 0.5, forest: e < 0.95 && r() < 0.6, ridge });
    }
    out.sort((a, b) => a.y - b.y);
    this.peaks = out;
  }

  drawShallows(ctx, cam, VW, VH) {
    const z = cam.z, SE = ShipModel.SE, o = [(0 - cam.x) * z + VW / 2, (0 - cam.y) * SE * z + VH / 2];
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.shallow, o[0], o[1], this.shallow.width * 40 * z, this.shallow.height * 40 * SE * z);
  }

  drawPeaks(ctx, toS, cam, VW, VH, z) {
    const CE = ShipModel.CE, mx = VW / 2 / z + 400, my = VH / 2 / (z * ShipModel.SE) + 400;
    for (const p of this.peaks) {
      if (Math.abs(p.x - cam.x) > mx || Math.abs(p.y - cam.y) > my) continue;
      const [sx, sy] = toS(p.x, p.y), w = p.w * z / 2, h = p.h * CE * z, ax = sx + p.sk * w;
      const rock = MathX.smoothstep(0.75, 1.05, p.e);
      const lit = p.forest ? [96, 128, 70] : [156 - 20 * (1 - rock), 146 - 4 * (1 - rock), 112 - 20 * (1 - rock)];
      const sh = lit.map(v => v * 0.62);
      ctx.fillStyle = 'rgba(30,40,25,.18)';                                   // sombra al sureste
      ctx.beginPath(); ctx.ellipse(sx + w * 0.35, sy + 2 * z, w * 1.05, w * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      const R = p.ridge;                                                         // cresta irregular
      const L1 = [sx - w * 0.62, sy - h * 0.34 * R[0]], L2 = [ax - w * 0.3, sy - h * 0.66 * R[1]];
      const R1 = [ax + w * 0.28, sy - h * 0.7 * R[2]], R2 = [sx + w * 0.6, sy - h * 0.36 * R[3]];
      const foot = [ax + w * 0.08, sy];
      const g1 = ctx.createLinearGradient(0, sy - h, 0, sy);
      g1.addColorStop(0, `rgb(${lit.map(v => Math.min(255, v * 1.12) | 0)})`); g1.addColorStop(1, `rgb(${lit.map(v => v * 0.92 | 0)})`);
      ctx.fillStyle = g1;                                                        // ladera iluminada (oeste)
      ctx.beginPath(); ctx.moveTo(sx - w, sy); ctx.lineTo(...L1); ctx.lineTo(...L2); ctx.lineTo(ax, sy - h); ctx.lineTo(...foot); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgb(${sh.map(v => v | 0)})`;                             // ladera en sombra (este)
      ctx.beginPath(); ctx.moveTo(ax, sy - h); ctx.lineTo(...R1); ctx.lineTo(...R2); ctx.lineTo(sx + w, sy); ctx.lineTo(...foot); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,35,20,.25)'; ctx.lineWidth = Math.max(0.6, 1.2 * z);  // arista
      ctx.beginPath(); ctx.moveTo(ax, sy - h); ctx.lineTo(...foot); ctx.stroke();
      if (p.e > 1.08) {                                                        // nieve en las cumbres
        const k = MathX.clamp((p.e - 1.08) * 2.2 + 0.25, 0.25, 0.45);
        ctx.fillStyle = '#f1f1ec';
        ctx.beginPath(); ctx.moveTo(ax, sy - h); ctx.lineTo(ax - w * 0.35 * k * 2.2, sy - h * (1 - k)); ctx.lineTo(ax - w * 0.05, sy - h * (1 - k * 0.7)); ctx.lineTo(ax + w * 0.12, sy - h * (1 - k)); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c9ccd0';
        ctx.beginPath(); ctx.moveTo(ax, sy - h); ctx.lineTo(ax + w * 0.12, sy - h * (1 - k)); ctx.lineTo(ax + w * 0.4 * k * 1.6, sy - h * (1 - k * 0.9)); ctx.closePath(); ctx.fill();
      }
    }
  }

  drawMapLabels(ctx, toS, VW, VH) {
    ctx.save(); ctx.textAlign = 'center'; ctx.font = 'italic bold 15px Georgia';
    for (const L of this.map.labels || []) {
      const [x, y] = toS(L.x, L.y);
      if (x < -200 || x > VW + 200 || y < -50 || y > VH + 50) continue;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,30,15,.55)'; ctx.strokeText(L.text, x, y);
      ctx.fillStyle = 'rgba(246,236,212,.9)'; ctx.fillText(L.text, x, y);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- ciudades
  makeCity(c) {
    const r = Noise.rng(c.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    const R = [0, 190, 270, 330][c.size], N = [0, 22, 38, 60][c.size];
    const b = [];
    let tries = 0;
    while (b.length < N && tries++ < N * 30) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
      const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d * 0.85;
      const w = 22 + r() * 26, dd = 18 + r() * 22;
      if (![[-w / 2, -dd / 2], [w / 2, -dd / 2], [-w / 2, dd / 2], [w / 2, dd / 2]].every(([ox, oy]) => this.inside(x + ox, y + oy))) continue;
      if (b.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < (q.d + dd) / 2 + 4)) continue;
      const near = 1 - d / R;
      b.push({ x, y, w, d: dd, h: 12 + r() * 14 + near * 14, roof: r() < 0.18 ? 1 : 0, win: r() });
    }
    if (b.length) {                                      // templo en el centro
      const t = b.reduce((m, q) => Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(m.x - c.x, m.y - c.y) ? q : m, b[0]);
      Object.assign(t, { w: t.w + 14, d: t.d + 10, h: t.h + 16, temple: true });
    }
    b.sort((p, q) => p.y - q.y);
    // muelle: desde el puerto hacia la ciudad hasta tocar tierra
    let pier = null;
    if (c.port) {
      const [px, py] = c.port, dx = c.x - px, dy = c.y - py, L = Math.hypot(dx, dy);
      let k = 0; while (k < L && !this.inside(px + dx / L * k, py + dy / L * k)) k += 8;
      // el muelle sale 200 u desde la costa hacia el mar (aunque el punto del puerto esté más cerca)
      pier = { x0: px + dx / L * (k - 200), y0: py + dy / L * (k - 200), x1: px + dx / L * (k + 20), y1: py + dy / L * (k + 20) };
    }
    return { buildings: b, R, pier, berths: pier ? this.makeBerths(pier) : [] };
  }

  // amarraderos a cada lado del muelle: el barco queda paralelo, con la proa hacia tierra
  makeBerths(p) {
    const L = Math.hypot(p.x1 - p.x0, p.y1 - p.y0), ux = (p.x1 - p.x0) / L, uy = (p.y1 - p.y0) / L;
    const nx = -uy, ny = ux, out = [];
    for (const s of [1, -1]) {
      const cx = p.x0 + ux * 90 + nx * s * 38, cy = p.y0 + uy * 90 + ny * s * 38;
      const free = [[0, 0], [55, 0], [-55, 0], [55, 17], [55, -17], [-55, 17], [-55, -17]]
        .every(([a, b]) => !this.inside(cx + ux * a + nx * b, cy + uy * a + ny * b));
      if (!free) continue;
      out.push({ x: cx, y: cy, h: Math.atan2(-uy, ux), ux, uy,
                 ax: cx - ux * 230, ay: cy - uy * 230,                    // punto de aproximación
                 nx: nx * s, ny: ny * s,                                  // hacia el lado del agua
                 rings: [[cx - nx * s * 33 + ux * 45, cy - ny * s * 33 + uy * 45],
                         [cx - nx * s * 33 - ux * 45, cy - ny * s * 33 - uy * 45]] });
    }
    return out;
  }

  // ---------------------------------------------------------------- dibujo
  draw(ctx, cam, VW, VH, t) {
    const z = cam.z, SE = ShipModel.SE;
    const toS = (x, y) => [(x - cam.x) * z + VW / 2, (y - cam.y) * SE * z + VH / 2];
    const path = () => {
      ctx.beginPath();
      for (const p of this.polys) p.pts.forEach(([x, y], k) => { const s = toS(x, y); k ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
    };
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // rompiente suave en la orilla
    path();
    ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.12 * Math.sin(t / 700)})`; ctx.lineWidth = 26 * z; ctx.stroke();
    // terreno
    ctx.save(); path(); ctx.clip('nonzero');
    const o = toS(0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.tex, o[0], o[1], this.tex.width * this.TC * z, this.tex.height * this.TC * SE * z);
    if (!this.detailPat) this.detailPat = ctx.createPattern(this.detail, 'repeat');
    const k = 2.6 * z;                                                          // 1 px de la trama = 2,6 u
    this.detailPat.setTransform(new DOMMatrix([k, 0, 0, k * SE, o[0], o[1]]));
    ctx.fillStyle = this.detailPat; ctx.fillRect(0, 0, VW, VH);
    this.drawPeaks(ctx, toS, cam, VW, VH, z);
    ctx.restore();
    // playa
    path(); ctx.strokeStyle = '#e3cf98'; ctx.lineWidth = 12 * z; ctx.stroke();
    ctx.restore();
    this.drawMapLabels(ctx, toS, VW, VH);

    // ciudades visibles
    const mx = VW / 2 / z + 500, my = VH / 2 / (z * SE) + 500;
    for (const c of this.cities) {
      if (Math.abs(c.x - cam.x) > mx || Math.abs(c.y - cam.y) > my) continue;
      if (c.id === 'tiro') this.drawWalls(ctx, toS, z, SE);
      if (c.pier) this.drawPier(ctx, c.pier, toS, z, SE);
      for (const q of c.buildings) this.drawBuilding(ctx, q, toS, z, SE);
    }
  }

  drawWalls(ctx, toS, z, SE) {               // murallas de la isla de Tiro
    const isl = this.map.islands[0], H = 16 * ShipModel.CE * z;
    const ring = (dy) => { ctx.beginPath(); isl.forEach(([x, y], k) => { const s = toS(x, y); k ? ctx.lineTo(s[0], s[1] - dy) : ctx.moveTo(s[0], s[1] - dy); }); ctx.closePath(); };
    ctx.save(); ctx.lineJoin = 'round';
    ring(0); ctx.strokeStyle = '#8f7d5c'; ctx.lineWidth = 9 * z; ctx.stroke();
    ring(H / 2); ctx.strokeStyle = '#a8946d'; ctx.lineWidth = 9 * z; ctx.stroke();
    ring(H); ctx.strokeStyle = '#d6c49a'; ctx.lineWidth = 7 * z; ctx.stroke();
    ctx.restore();
  }

  drawPier(ctx, p, toS, z) {
    const a = toS(p.x0, p.y0), b = toS(p.x1, p.y1);
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(20,50,70,.35)'; ctx.lineWidth = 20 * z; ctx.beginPath(); ctx.moveTo(a[0] + 3 * z, a[1] + 5 * z); ctx.lineTo(b[0] + 3 * z, b[1] + 5 * z); ctx.stroke();
    ctx.strokeStyle = '#9a8662'; ctx.lineWidth = 16 * z; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = '#c9b68c'; ctx.lineWidth = 11 * z; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 3 * z); ctx.lineTo(b[0], b[1] - 3 * z); ctx.stroke();
    ctx.restore();
  }

  drawBuilding(ctx, q, toS, z, SE) {
    const CE = ShipModel.CE, [sx, sy] = toS(q.x, q.y);
    const w = q.w * z, d = q.d * SE * z, h = q.h * CE * z;
    const x0 = sx - w / 2, yTop = sy - d / 2 - h, yFront = sy + d / 2 - h;
    ctx.fillStyle = 'rgba(30,40,20,.22)';                       // sombra hacia el sureste
    ctx.fillRect(x0 + h * 0.35, sy - d / 2 + h * 0.15, w, d);
    ctx.fillStyle = q.temple ? '#cdbb92' : '#c7b48b';            // fachada sur
    ctx.fillRect(x0, yFront, w, h);
    ctx.fillStyle = q.temple ? '#f4ead0' : (q.roof ? '#b7744a' : '#ece0c0');   // azotea / tejado
    ctx.fillRect(x0, yTop, w, d);
    ctx.strokeStyle = 'rgba(70,50,30,.45)'; ctx.lineWidth = Math.max(0.5, 0.8 * z);
    ctx.strokeRect(x0, yTop, w, d + h);
    if (z > 0.6) {                                               // ventanas / columnas
      ctx.fillStyle = q.temple ? '#a8946d' : 'rgba(60,40,25,.55)';
      const n = q.temple ? 5 : 1 + Math.floor(q.win * 3);
      for (let k = 0; k < n; k++) {
        const wx = x0 + w * (k + 0.5) / n - (q.temple ? 1.5 : 2) * z;
        ctx.fillRect(wx, yFront + h * (q.temple ? 0.1 : 0.35), (q.temple ? 3 : 4) * z, h * (q.temple ? 0.85 : 0.3));
      }
    }
    if (q.temple) { ctx.fillStyle = '#7b2d8e'; ctx.fillRect(x0 + w * 0.42, yTop - 8 * z, w * 0.16, 8 * z); }  // estandarte púrpura
  }

  // nombres de ciudades, mercancías (produce / necesita) y anclas de puerto (encima de todo)
  // Etiquetas de las ciudades: nombre y, con zoom suficiente, filas ▲ produce / ▼ necesita.
  // El bloque se coloca junto al extremo del muelle que toca la costa (no sobre el centro de la
  // ciudad), así se lee bien al atracar. Para la ciudad del puerto cercano (focus) se prueban
  // varias posiciones alrededor del muelle y se elige la que cabe en la zona libre de la pantalla
  // (safe: sin brújula, minimapa, aviso ni botones) sin tapar el barco (shipRect).
  drawLabels(ctx, cam, VW, VH, { hidePortOf = null, focus = null, safe = null, shipRect = null } = {}) {
    const z = cam.z, SE = ShipModel.SE;
    const toS = (x, y) => [(x - cam.x) * z + VW / 2, (y - cam.y) * SE * z + VH / 2];
    const showGoods = z >= Land.GOODS_MIN_ZOOM;
    const IS = 18, GAP = 3;
    this.labelRects = [];
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const c of this.cities) {
      // tamaño del bloque
      const fs = 12 + c.size * 2;
      ctx.font = `bold ${fs}px Georgia`;
      const tw = ctx.measureText(c.name).width + 18, nameH = fs * 1.6;
      const rows = showGoods ? [['▲', c.produce || [], 'rgba(52,110,58,.9)'], ['▼', c.needs || [], 'rgba(160,100,32,.92)']].filter(r => r[1].length) : [];
      const rowW = n => 16 + n * (IS + GAP) + 3;
      const bw = Math.max(tw, ...rows.map(r => rowW(r[1].length))), bh = nameH + rows.length * (IS + 7) + (rows.length ? 4 : 0);
      // punto de anclaje: extremo del muelle en la costa (o la ciudad si no hay muelle)
      let cx, cy;
      if (c.pier) {
        const [ax, ay] = toS(c.pier.x1, c.pier.y1), [bx, by] = toS(c.pier.x0, c.pier.y0);
        let dx = ax - bx, dy = ay - by; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;   // hacia tierra
        const place = (ux, uy) => {                                    // bloque pegado al punto, en la dirección (ux, uy)
          const k = 12 + Math.abs(ux) * bw / 2 + Math.abs(uy) * bh / 2;
          return [ax + ux * k, ay + uy * k];
        };
        const cands = [place(dx, dy), place(-dy, dx), place(dy, -dx), place(0, -1), place(0, 1)];
        [cx, cy] = cands[0];
        if (c === focus && safe) {
          const score = ([x, y]) => {
            const r = { x0: x - bw / 2, y0: y - bh / 2, x1: x + bw / 2, y1: y + bh / 2 };
            let o = Math.max(0, safe.x0 - r.x0) + Math.max(0, r.x1 - safe.x1) + Math.max(0, safe.y0 - r.y0) + Math.max(0, r.y1 - safe.y1);
            if (shipRect) { const w = Math.min(r.x1, shipRect.x1) - Math.max(r.x0, shipRect.x0), h = Math.min(r.y1, shipRect.y1) - Math.max(r.y0, shipRect.y0); if (w > 0 && h > 0) o += Math.min(w, h); }
            return o;
          };
          let best = cands[0], bs = Infinity;
          for (const q of cands) { const sc = score(q); if (sc < bs - 0.5) { bs = sc; best = q; } }
          // si aún no cabe del todo, se mete dentro de la zona libre
          cx = MathX.clamp(best[0], safe.x0 + bw / 2, Math.max(safe.x0 + bw / 2, safe.x1 - bw / 2));
          cy = MathX.clamp(best[1], safe.y0 + bh / 2, Math.max(safe.y0 + bh / 2, safe.y1 - bh / 2));
        }
      } else {
        const [sx, sy] = toS(c.x, c.y - c.R * 0.7); cx = sx; cy = sy - 26 - bh / 2;
      }
      const top = cy - bh / 2, left = cx - bw / 2;
      if (left > VW + 20 || left + bw < -20 || top > VH + 20 || top + bh < -20) continue;
      // nombre
      const fac = this.map.factions[c.faction] || { color: '#555' };
      const y = top + nameH / 2;
      ctx.font = `bold ${fs}px Georgia`;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(cx - tw / 2 + 2, top + 2, tw, nameH, 8); ctx.fill();
      ctx.fillStyle = fac.color; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.roundRect(cx - tw / 2, top, tw, nameH, 8); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#f1e4c8'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#f6ecd4'; ctx.fillText(c.name, cx, y + 1);
      // filas de mercancías
      let ry = top + nameH + 4;
      for (const [mark, ids, bg] of rows) {
        const w = rowW(ids.length), x0 = cx - w / 2;
        ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, ry, w, IS + 4, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(241,228,200,.7)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#f6ecd4'; ctx.font = 'bold 10px Georgia'; ctx.fillText(mark, x0 + 9, ry + IS / 2 + 2.5);
        ids.forEach((id, k) => ctx.drawImage(Goods.icon(id), x0 + 16 + k * (IS + GAP), ry + 2, IS, IS));
        ry += IS + 7;
      }
      this.labelRects.push({ c, x0: left - 6, y0: top - 6, x1: left + bw + 6, y1: top + bh + 6 });
      if (c.port && c !== hidePortOf) {
        const [px, py] = toS(c.port[0], c.port[1]);
        ctx.fillStyle = 'rgba(20,30,40,.55)'; ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f6ecd4'; ctx.font = 'bold 13px Georgia'; ctx.fillText('⚓', px, py + 1);
      }
    }
    ctx.restore();
  }

  // ¿se ha tocado la etiqueta de una ciudad? (coordenadas de pantalla)
  labelAt(x, y) {
    for (const r of this.labelRects || []) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.c;
    return null;
  }

  // puerto más cercano dentro del radio
  portNear(x, y, radius = 520) {
    let best = null, bd = radius;
    for (const c of this.ports) { const d = Math.hypot(c.port[0] - x, c.port[1] - y); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  // dibujo para el minimapa (una vez)
  drawMini(g, W, H) {
    const kx = W / this.map.w, ky = H / this.map.h;
    g.fillStyle = '#8fa860'; g.strokeStyle = '#e3cf98'; g.lineWidth = 1;
    for (const p of this.polys) { g.beginPath(); p.pts.forEach(([x, y], k) => k ? g.lineTo(x * kx, y * ky) : g.moveTo(x * kx, y * ky)); g.closePath(); g.fill(); g.stroke(); }
    g.font = 'bold 9px Georgia'; g.textBaseline = 'middle';
    for (const c of this.cities) {
      if (c.size < 1) continue;
      g.fillStyle = (this.map.factions[c.faction] || {}).color || '#555';
      g.beginPath(); g.arc(c.x * kx, c.y * ky, 2 + c.size * 0.7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1a0a';
      const right = c.x * kx > W - 42;                  // cerca del borde: nombre a la izquierda
      g.textAlign = right ? 'right' : 'left';
      g.fillText(c.name, c.x * kx + (right ? -5 : 5), c.y * ky);
    }
  }
}
