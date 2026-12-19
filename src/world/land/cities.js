// Ciudades: edificios generados con semilla, murallas de Tiro, muelle y amarraderos de cada
// puerto, y el puerto más cercano al barco.
// Métodos de Land (se añaden a la clase en land.js).
import { BALANCE } from '../../game/balance.js';
import { Noise } from '../../core/noise.js';
import { MathX } from '../../core/math.js';
import { ShipModel } from '../../ship/model3d.js';
const portPos = c => c.port;
const PORT_EXT = [210, 240, 180, 270]; // cuánto se alarga el muelle hacia el mar (se prueba en este orden)
// distancia del punto (x, y) al muelle p (segmento de x0, y0 a x1, y1)
function segDist(p, x, y) {
  const dx = p.x1 - p.x0,
    dy = p.y1 - p.y0,
    t = Math.max(0, Math.min(1, ((x - p.x0) * dx + (y - p.y0) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t);
}
// extensión (u) y número de casas de una ciudad según su tamaño: pueblo, villa, ciudad, metrópolis
const CITY_R = [0, 150, 200, 270, 330];
const CITY_HOUSES = [0, 9, 20, 38, 60];
const DOCK_OFFSETS = [150, 180, 210, 130, 240, 270, 300, 330]; // a qué distancia del muelle principal va la dársena

export const CityMethods = {
  makeCity(c) {
    const R = CITY_R[c.size] || CITY_R[1],
      b = this.cityBuildings(c, R);
    const pier = c.port ? this.cityPier(c) : null;
    if (!pier) return { buildings: b, R, pier, piers: [], berths: [], harbor: null };
    const harbor = this.makePort(pier);
    return { buildings: b, R, pier, piers: [pier], berths: harbor.levels[0], harbor, portLevel: 0 };
  },
  // al crecer la ciudad (state_city.js): más casas y más extensión; el puerto no cambia
  rebuildCity(c) {
    c.R = CITY_R[c.size] || CITY_R[1];
    c.buildings = this.cityBuildings(c, c.R);
  },
  // los edificios de la ciudad, con semilla (siempre los mismos, y al crecer se añaden casas sin
  // mover las que había): cajas en tierra que no se tocan y, desde villa, el templo en el centro.
  // Ordenados de atrás adelante para dibujarlos
  cityBuildings(c, R) {
    const r = Noise.rng(c.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    const N = CITY_HOUSES[c.size] || CITY_HOUSES[1];
    const b = [];
    let tries = 0;
    while (b.length < N && tries++ < N * 30) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * R;
      const x = c.x + Math.cos(a) * d,
        y = c.y + Math.sin(a) * d * 0.85;
      const w = 22 + r() * 26,
        dd = 18 + r() * 22;
      if (!this.boxOnLand(x, y, w, dd)) continue;
      if (b.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < (q.d + dd) / 2 + 4)) continue;
      const near = 1 - d / R;
      b.push({ x, y, w, d: dd, h: 12 + r() * 14 + near * 14, roof: r() < 0.18 ? 1 : 0, win: r() });
    }
    if (b.length && c.size >= 2) {
      // templo en el centro
      const t = b.reduce((m, q) => (Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(m.x - c.x, m.y - c.y) ? q : m), b[0]);
      Object.assign(t, { w: t.w + 14, d: t.d + 10, h: t.h + 16, temple: true });
    }
    return b.sort((p, q) => p.y - q.y);
  },
  // ¿las cuatro esquinas de una caja de w × d centrada en (x, y) están en tierra?
  boxOnLand(x, y, w, d) {
    return [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [-w / 2, d / 2],
      [w / 2, d / 2],
    ].every(([ox, oy]) => this.inside(x + ox, y + oy));
  },
  // muelle: desde el puerto hacia la ciudad hasta tocar tierra; sale 200 u desde la costa hacia el
  // mar (aunque el punto del puerto esté más cerca)
  cityPier(c) {
    const [px, py] = c.port,
      dx = c.x - px,
      dy = c.y - py,
      L = Math.hypot(dx, dy);
    let k = 0;
    while (k < L && !this.inside(px + (dx / L) * k, py + (dy / L) * k)) k += 8;
    return { x0: px + (dx / L) * (k - 200), y0: py + (dy / L) * (k - 200), x1: px + (dx / L) * (k + 20), y1: py + (dy / L) * (k + 20) };
  },

  // el puerto de una ciudad según cuánto lo hayas ampliado (state_port.js): los muelles y los
  // amarraderos de cada nivel. 0: el muelle con sus 2 amarraderos. 1: el muelle alargado hacia el mar
  // (EXT u) con 2 amarraderos más en la punta; los de dentro entran en diagonal para no pasar por
  // encima de los barcos de la punta. 2: además, la dársena: un muelle más corto al lado, con el
  // quinto amarradero por fuera → { base, ext, dock, levels: [[…], […], […]] }
  makePort(p0) {
    const L = Math.hypot(p0.x1 - p0.x0, p0.y1 - p0.y0),
      u = /** @type {[number, number]} */ ([(p0.x1 - p0.x0) / L, (p0.y1 - p0.y0) / L]);
    const base = this.makeBerths(p0);
    let ext = null,
      outer = [];
    for (const k of PORT_EXT) {
      const q = { ...p0, x0: p0.x0 - u[0] * k, y0: p0.y0 - u[1] * k };
      const bs = this.makeBerths(q).filter(B => this.approachFree(B));
      if (!this.inside(q.x0, q.y0) && bs.length === 2) {
        ext = q;
        outer = bs;
        break;
      }
    }
    const inner = this.makeBerths(p0).map(B => this.sideApproach(B));
    const dock = ext ? this.makeDock(p0, u, [...inner, ...outer]) : null;
    return {
      base: p0,
      ext,
      dock: dock && dock.pier,
      levels: [base, ext ? [...inner, ...outer] : base, ext && dock ? [...inner, ...outer, dock.berth] : ext ? [...inner, ...outer] : base],
    };
  },
  // entrada en diagonal a un amarradero de dentro del muelle alargado: el punto de aproximación se
  // aparta hacia el agua (la recta final pasa por fuera de los barcos de la punta)
  sideApproach(B) {
    const ax = B.x - B.ux * 200 + B.nx * 125,
      ay = B.y - B.uy * 200 + B.ny * 125;
    return { ...B, ax, ay };
  },
  // ¿el punto de aproximación del amarradero está en el mar, lejos de la costa?
  approachFree(B) {
    if (this.inside(B.ax, B.ay) || this.seaDist(B.ax, B.ay) <= BALANCE.DOCK_CLEARANCE) return false;
    // cabe el barco más largo (gran gaulo, 1,3 × 55 u de proa a centro) sin tocar tierra
    for (const a of [-75, -40, 0, 40, 75])
      for (const sd of [-17, 0, 17]) if (this.inside(B.x + B.ux * a + B.nx * sd, B.y + B.uy * a + B.ny * sd)) return false;
    return true;
  },
  // la dársena: un muelle paralelo al principal, a un lado, con un amarradero por fuera que no
  // estorba a los demás → { pier, berth } o null
  makeDock(p0, [ux, uy], others) {
    for (const off of DOCK_OFFSETS)
      for (const side of [1, -1]) {
        const nx = -uy * side,
          ny = ux * side,
          r = this.tryDock(p0, [ux, uy], [nx, ny], off, others);
        if (r) return r;
      }
    return null;
  },
  // la dársena a `off` u del muelle principal, por el lado (nx, ny): se prueba empezando a varias
  // distancias de la punta (más corta o más larga) → { pier, berth } o null
  tryDock(p0, [ux, uy], [nx, ny], off, others) {
    for (const along of [40, 100, -40]) {
      const q = { x0: p0.x0 + nx * off + ux * along, y0: p0.y0 + ny * off + uy * along, x1: p0.x1 + nx * off, y1: p0.y1 + ny * off };
      if (this.inside(q.x0, q.y0)) continue;
      let k = 0;
      while (k < 800 && !this.inside(q.x1 + ux * k, q.y1 + uy * k)) k += 8;
      if (k >= 800) continue;
      q.x1 += ux * (k + 20);
      q.y1 += uy * (k + 20);
      if (others.some(o => segDist(q, o.ax, o.ay) < 70)) continue; // taparía la entrada de otro amarradero
      const berth = this.makeBerths(q).find(
        B => B.nx * nx + B.ny * ny > 0 && this.approachFree(B) && others.every(o => Math.hypot(o.x - B.x, o.y - B.y) > 140),
      );
      if (berth) return { pier: q, berth };
    }
    return null;
  },
  // pone el puerto de la ciudad c en el nivel l (muelles que se dibujan y chocan, y amarraderos)
  setPortLevel(c, l) {
    if (!c.harbor || c.portLevel === l) return false;
    const P = c.harbor,
      lv = Math.max(0, Math.min(l, 2));
    c.portLevel = lv;
    c.pier = lv >= 1 && P.ext ? P.ext : P.base;
    c.piers = lv >= 2 && P.dock ? [c.pier, P.dock] : [c.pier];
    c.berths = P.levels[lv];
    return true;
  },

  // amarraderos a cada lado del muelle: el barco queda paralelo, con la proa hacia tierra
  makeBerths(p) {
    const L = Math.hypot(p.x1 - p.x0, p.y1 - p.y0),
      ux = (p.x1 - p.x0) / L,
      uy = (p.y1 - p.y0) / L;
    const nx = -uy,
      ny = ux,
      out = [];
    for (const s of [1, -1]) {
      const cx = p.x0 + ux * 90 + nx * s * 38,
        cy = p.y0 + uy * 90 + ny * s * 38;
      const free = [
        [0, 0],
        [55, 0],
        [-55, 0],
        [55, 17],
        [55, -17],
        [-55, 17],
        [-55, -17],
      ].every(([a, b]) => !this.inside(cx + ux * a + nx * b, cy + uy * a + ny * b));
      if (!free) continue;
      out.push({
        x: cx,
        y: cy,
        h: Math.atan2(-uy, ux),
        ux,
        uy,
        ax: cx - ux * 230,
        ay: cy - uy * 230, // punto de aproximación
        nx: nx * s,
        ny: ny * s, // hacia el lado del agua
        rings: [
          [cx - nx * s * 33 + ux * 45, cy - ny * s * 33 + uy * 45],
          [cx - nx * s * 33 - ux * 45, cy - ny * s * 33 - uy * 45],
        ],
      });
    }
    return out;
  },

  drawWalls(ctx, toS, z) {
    // murallas de la isla de Tiro
    const isl = this.map.islands[0],
      H = 16 * ShipModel.CE * z;
    const ring = dy => {
      ctx.beginPath();
      isl.forEach(([x, y], k) => {
        const s = toS(x, y);
        if (k) ctx.lineTo(s[0], s[1] - dy);
        else ctx.moveTo(s[0], s[1] - dy);
      });
      ctx.closePath();
    };
    ctx.save();
    ctx.lineJoin = 'round';
    ring(0);
    ctx.strokeStyle = '#8f7d5c';
    ctx.lineWidth = 9 * z;
    ctx.stroke();
    ring(H / 2);
    ctx.strokeStyle = '#a8946d';
    ctx.lineWidth = 9 * z;
    ctx.stroke();
    ring(H);
    ctx.strokeStyle = '#d6c49a';
    ctx.lineWidth = 7 * z;
    ctx.stroke();
    ctx.restore();
  },

  drawPier(ctx, p, toS, z) {
    const a = toS(p.x0, p.y0),
      b = toS(p.x1, p.y1);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(20,50,70,.35)';
    ctx.lineWidth = 20 * z;
    ctx.beginPath();
    ctx.moveTo(a[0] + 3 * z, a[1] + 5 * z);
    ctx.lineTo(b[0] + 3 * z, b[1] + 5 * z);
    ctx.stroke();
    ctx.strokeStyle = '#9a8662';
    ctx.lineWidth = 16 * z;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.strokeStyle = '#c9b68c';
    ctx.lineWidth = 11 * z;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1] - 3 * z);
    ctx.lineTo(b[0], b[1] - 3 * z);
    ctx.stroke();
    ctx.restore();
  },

  drawBuilding(ctx, q, toS, z, SE) {
    const CE = ShipModel.CE,
      [sx, sy] = toS(q.x, q.y);
    const w = q.w * z,
      d = q.d * SE * z,
      h = q.h * CE * z;
    const x0 = sx - w / 2,
      yTop = sy - d / 2 - h,
      yFront = sy + d / 2 - h;
    ctx.fillStyle = 'rgba(30,40,20,.22)'; // sombra hacia el sureste
    ctx.fillRect(x0 + h * 0.35, sy - d / 2 + h * 0.15, w, d);
    ctx.fillStyle = q.temple ? '#cdbb92' : '#c7b48b'; // fachada sur
    ctx.fillRect(x0, yFront, w, h);
    ctx.fillStyle = q.temple ? '#f4ead0' : q.roof ? '#b7744a' : '#ece0c0'; // azotea / tejado
    ctx.fillRect(x0, yTop, w, d);
    ctx.strokeStyle = 'rgba(70,50,30,.45)';
    ctx.lineWidth = Math.max(0.5, 0.8 * z);
    ctx.strokeRect(x0, yTop, w, d + h);
    if (z > 0.6) drawWindows(ctx, q, { x0, yFront, w, h, z });
    if (q.temple) {
      ctx.fillStyle = '#7b2d8e';
      ctx.fillRect(x0 + w * 0.42, yTop - 8 * z, w * 0.16, 8 * z);
    } // estandarte púrpura
  },

  // puerto más cercano dentro del radio
  portNear(x, y, radius = BALANCE.PORT_NOTICE_R) {
    return MathX.nearest(this.ports, x, y, portPos, radius).item;
  },
  // el puerto más cercano donde se puede atracar (con amarraderos), a cualquier distancia
  berthNear(x, y) {
    return MathX.nearest(
      this.ports.filter(c => c.berths && c.berths.length),
      x,
      y,
      portPos,
    ).item;
  },
};

// ventanas de una casa o columnas de un templo en la fachada sur (con zoom suficiente)
function drawWindows(ctx, q, { x0, yFront, w, h, z }) {
  const t = q.temple;
  ctx.fillStyle = t ? '#a8946d' : 'rgba(60,40,25,.55)';
  const n = t ? 5 : 1 + Math.floor(q.win * 3);
  const half = t ? 1.5 : 2,
    width = t ? 3 : 4,
    top = t ? 0.1 : 0.35,
    tall = t ? 0.85 : 0.3;
  for (let k = 0; k < n; k++) ctx.fillRect(x0 + (w * (k + 0.5)) / n - half * z, yFront + h * top, width * z, h * tall);
}
