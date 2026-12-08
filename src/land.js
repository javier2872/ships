// Tierra y ciudades del mapa (MAP, generado por tools/build_map.py): costa real con playa y
// bajíos, relieve hacia las montañas del Líbano, colisión, ciudades con edificios, puertos,
// nombres y aviso al entrar en un puerto.
class Land {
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
    const hit = [0, 55, -55].some(k => this.inside(ship.x + fx * k, ship.y + fy * k));
    if (hit) { ship.x = px; ship.y = py; ship.v *= 0.25; ship.dvx = ship.dvy = 0; }
    ship.x = MathX.clamp(ship.x, 60, this.map.w - 60);
    ship.y = MathX.clamp(ship.y, 60, this.map.h - 60);
    return hit;
  }

  // ---------------------------------------------------------------- textura del terreno
  buildTexture() {
    const T = this.TC = 40, tw = Math.ceil(this.map.w / T), th = Math.ceil(this.map.h / T);
    const elev = new Float32Array(tw * th), landM = new Uint8Array(tw * th), dist = new Float32Array(tw * th);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const x = (i + 0.5) * T, y = (j + 0.5) * T, k = j * tw + i;
      if (!this.onLand(x, y)) continue;
      landM[k] = 1;
      const d = this.coastDist(x, y); dist[k] = d;
      const hills = MathX.smoothstep(300, 3500, d);
      elev[k] = hills * (0.6 + 0.8 * Noise.fbm(x / 900, y / 900, 77)) + 0.15 * Noise.fbm(x / 250, y / 250, 78);
    }
    const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
    const g = cv.getContext('2d'), img = g.createImageData(tw, th), px = img.data;
    const mix = (a, b, t) => a.map((v, n) => v + (b[n] - v) * t);
    const COAST = [178, 186, 112], FIELD = [140, 170, 90], HILL = [124, 138, 80], ROCK = [150, 136, 100], CEDAR = [74, 104, 60];
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const k = j * tw + i, o = k * 4;
      if (!landM[k]) continue;
      const x = (i + 0.5) * T, y = (j + 0.5) * T, d = dist[k], e = elev[k];
      let c = mix(COAST, FIELD, MathX.smoothstep(20, 160, d));
      c = mix(c, HILL, MathX.smoothstep(400, 2200, d));
      c = mix(c, ROCK, MathX.smoothstep(0.75, 1.15, e) * 0.8);
      const forest = MathX.smoothstep(0.55, 0.7, Noise.fbm(x / 600, y / 600, 91)) * MathX.smoothstep(1200, 3000, d);
      c = mix(c, CEDAR, forest * 0.85);
      if (d < 1500 && Noise.n2(x / 90, y / 90, 93) > 0.72) c = mix(c, [96, 118, 66], 0.5);    // olivares
      // sombreado del relieve (luz del noroeste)
      const eL = i > 0 ? elev[k - 1] : e, eU = j > 0 ? elev[k - tw] : e;
      const sh = MathX.clamp(1 + (e - eL) * 6 + (e - eU) * 6, 0.7, 1.25);
      px[o] = c[0] * sh; px[o + 1] = c[1] * sh; px[o + 2] = c[2] * sh; px[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.tex = cv;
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
    // bajíos y rompiente
    path();
    ctx.strokeStyle = 'rgba(120,205,215,.28)'; ctx.lineWidth = 150 * z; ctx.stroke();
    ctx.strokeStyle = 'rgba(160,225,225,.4)'; ctx.lineWidth = 70 * z; ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + 0.15 * Math.sin(t / 700)})`; ctx.lineWidth = 22 * z; ctx.stroke();
    // terreno
    ctx.save(); path(); ctx.clip('nonzero');
    const o = toS(0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.tex, o[0], o[1], this.tex.width * this.TC * z, this.tex.height * this.TC * SE * z);
    ctx.restore();
    // playa
    path(); ctx.strokeStyle = '#e3cf98'; ctx.lineWidth = 12 * z; ctx.stroke();
    ctx.restore();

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

  // nombres de ciudades y anclas de puerto (encima de todo)
  drawLabels(ctx, cam, VW, VH, hidePortOf = null) {
    const z = cam.z, SE = ShipModel.SE;
    const toS = (x, y) => [(x - cam.x) * z + VW / 2, (y - cam.y) * SE * z + VH / 2];
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const c of this.cities) {
      const [sx, sy] = toS(c.x, c.y - c.R * 0.7);
      if (sx < -150 || sx > VW + 150 || sy < -80 || sy > VH + 80) continue;
      const fac = this.map.factions[c.faction] || { color: '#555' };
      const fs = 12 + c.size * 2;
      ctx.font = `bold ${fs}px Georgia`;
      const tw = ctx.measureText(c.name).width + 18, y = sy - 26;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(sx - tw / 2 + 2, y - fs * 0.8 + 2, tw, fs * 1.6, 8); ctx.fill();
      ctx.fillStyle = fac.color; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.roundRect(sx - tw / 2, y - fs * 0.8, tw, fs * 1.6, 8); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#f1e4c8'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#f6ecd4'; ctx.fillText(c.name, sx, y + 1);
      if (c.port && c !== hidePortOf) {
        const [px, py] = toS(c.port[0], c.port[1]);
        ctx.fillStyle = 'rgba(20,30,40,.55)'; ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f6ecd4'; ctx.font = 'bold 13px Georgia'; ctx.fillText('⚓', px, py + 1);
      }
    }
    ctx.restore();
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
      if (c.size < 1 || c.id === 'ushu') continue;
      g.fillStyle = (this.map.factions[c.faction] || {}).color || '#555';
      g.beginPath(); g.arc(c.x * kx, c.y * ky, 2 + c.size * 0.7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1a0a';
      const right = c.x * kx > W - 42;                  // cerca del borde: nombre a la izquierda
      g.textAlign = right ? 'right' : 'left';
      g.fillText(c.name, c.x * kx + (right ? -5 : 5), c.y * ky);
    }
  }
}
