// Ciudades: edificios generados con semilla, murallas de Tiro, muelle y amarraderos de cada
// puerto, y el puerto más cercano al barco.
// Métodos de Land (se añaden a la clase en land.js).
import { BALANCE } from '../../game/balance.js';
import { Noise } from '../../core/noise.js';
import { MathX } from '../../core/math.js';
import { ShipModel } from '../../ship/model3d.js';
const portPos = c => c.port;

export const CityMethods = {
  makeCity(c) {
    const r = Noise.rng(c.id.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    const R = [0, 190, 270, 330][c.size],
      N = [0, 22, 38, 60][c.size];
    const b = [];
    let tries = 0;
    while (b.length < N && tries++ < N * 30) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * R;
      const x = c.x + Math.cos(a) * d,
        y = c.y + Math.sin(a) * d * 0.85;
      const w = 22 + r() * 26,
        dd = 18 + r() * 22;
      if (
        ![
          [-w / 2, -dd / 2],
          [w / 2, -dd / 2],
          [-w / 2, dd / 2],
          [w / 2, dd / 2],
        ].every(([ox, oy]) => this.inside(x + ox, y + oy))
      )
        continue;
      if (b.some(q => Math.abs(q.x - x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < (q.d + dd) / 2 + 4)) continue;
      const near = 1 - d / R;
      b.push({ x, y, w, d: dd, h: 12 + r() * 14 + near * 14, roof: r() < 0.18 ? 1 : 0, win: r() });
    }
    if (b.length) {
      // templo en el centro
      const t = b.reduce((m, q) => (Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(m.x - c.x, m.y - c.y) ? q : m), b[0]);
      Object.assign(t, { w: t.w + 14, d: t.d + 10, h: t.h + 16, temple: true });
    }
    b.sort((p, q) => p.y - q.y);
    // muelle: desde el puerto hacia la ciudad hasta tocar tierra
    let pier = null;
    if (c.port) {
      const [px, py] = c.port,
        dx = c.x - px,
        dy = c.y - py,
        L = Math.hypot(dx, dy);
      let k = 0;
      while (k < L && !this.inside(px + (dx / L) * k, py + (dy / L) * k)) k += 8;
      // el muelle sale 200 u desde la costa hacia el mar (aunque el punto del puerto esté más cerca)
      pier = { x0: px + (dx / L) * (k - 200), y0: py + (dy / L) * (k - 200), x1: px + (dx / L) * (k + 20), y1: py + (dy / L) * (k + 20) };
    }
    return { buildings: b, R, pier, berths: pier ? this.makeBerths(pier) : [] };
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
