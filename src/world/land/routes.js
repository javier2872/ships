// Camino de atraque que no atraviesa la tierra ni los muelles (métodos de Land, se añaden en land.js).
// Lo usa Ship.dock (ship/physics.js) a través de la interfaz (ui/hud.js).
//
// 1. Se prueba la curva directa (Bézier) desde el barco hasta la entrada del muelle (A).
// 2. Si pasa a menos de DOCK_CLEARANCE de la costa o cruza un muelle, se busca un camino por el
//    mar con A* (búsqueda del camino más corto) sobre la rejilla de distancia a la costa (100 u),
//    se acorta quitando los rodeos innecesarios y se suaviza.
// 3. Al final siempre va la recta de A al amarradero, pegada al muelle.
import { MathX } from '../../core/math.js';
import { BALANCE } from '../../game/balance.js';
import { Ship } from '../../ship/physics.js';

const STEP = 20; // se comprueba el camino cada 20 u

export const RouteMethods = {
  // ¿puede pasar el barco por (x, y)? Mar con margen a la costa y lejos de los muelles. Cerca del
  // punto de salida (start) basta con que sea mar: el barco puede estar ya junto a la costa.
  routeFree(x, y, start = null) {
    if (this.inside(x, y)) return false;
    const nearStart = start && Math.hypot(x - start[0], y - start[1]) < 120;
    if (!nearStart && this.seaDist(x, y) < BALANCE.DOCK_CLEARANCE) return false;
    if (this.hazards && this.hazards.inTheWay(x, y, BALANCE.DOCK_CLEARANCE)) return false; // rocas, arrecifes… y remolinos
    if (!nearStart && this.nearBerth(x, y)) return false; // por encima de un barco amarrado
    return !this.nearPier(x, y, 30); // eje del muelle ± 30 u
  },
  // ¿(x, y) está a menos de r del eje de algún muelle?
  nearPier(x, y, r) {
    for (const c of this.ports)
      for (const p of c.piers) {
        const dx = p.x1 - p.x0,
          dy = p.y1 - p.y0,
          t = MathX.clamp(((x - p.x0) * dx + (y - p.y0) * dy) / (dx * dx + dy * dy), 0, 1);
        if (Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t) < r) return true;
      }
    return false;
  },
  // ¿(x, y) cae sobre un amarradero (donde puede haber un barco tuyo amarrado)? El barco amarrado es
  // un segmento de ±75 u a lo largo del muelle; se deja un margen de 40 u
  nearBerth(x, y) {
    for (const c of this.ports) {
      if (Math.hypot(x - c.port[0], y - c.port[1]) > 1200) continue;
      for (const B of c.berths) {
        const t = MathX.clamp((x - B.x) * B.ux + (y - B.y) * B.uy, -75, 75);
        if (Math.hypot(x - B.x - B.ux * t, y - B.y - B.uy * t) < 40) return true;
      }
    }
    return false;
  },
  // ¿se puede ir en línea recta de a a b?
  segmentFree(a, b, start = null) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP));
    for (let i = 0; i <= n; i++) if (!this.routeFree(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, start)) return false;
    return true;
  },
  pathFree(pts, start) {
    for (let i = 1; i < pts.length; i++) if (!this.segmentFree(pts[i - 1], pts[i], start)) return false;
    return true;
  },

  // puntos del camino de atraque desde (x, y) con rumbo h hasta el amarradero B
  dockRoute(x, y, h, B) {
    const start = [x, y],
      A = [B.ax, B.ay];
    const direct = Ship.directPts(x, y, h, B),
      curve = direct.slice(0, 41),
      final = direct.slice(41); // curva hasta A + recta al muelle
    if (this.pathFree(curve, start)) return curve.concat(final);
    const way = this.searchSea(start, A);
    if (!way) return curve.concat(final); // sin camino por el mar (no debería pasar): curva directa
    // entrada alineada con el muelle: un punto antes de A, en la misma línea, si se puede
    const pre = [B.ax - B.ux * 120, B.ay - B.uy * 120];
    if (this.routeFree(pre[0], pre[1]) && this.segmentFree(pre, A)) way.splice(way.length - 1, 0, pre);
    const short = this.shortcut(way, start),
      soft = smooth(short);
    return (this.pathFree(soft, start) ? soft : short).concat(final); // si al suavizar roza la costa, sin suavizar
  },

  // A* sobre la rejilla de distancia a la costa (celdas de 100 u, 8 vecinos)
  searchSea(start, goal) {
    const C = this.DC,
      W = this.dw;
    const ok = (i, j) => this.routeFree(i * C, j * C, start);
    const s = this.nearestFree(start, start, ok),
      g = this.nearestFree(goal, start, ok);
    if (!s || !g) return null;
    const from = astar(s, g, W, this.dh, ok);
    if (!from) return null;
    const pts = [goal];
    for (let k = from.get(g[1] * W + g[0]); k !== undefined; k = from.get(k)) pts.push([(k % W) * C, Math.floor(k / W) * C]);
    pts.push(start);
    return pts.reverse();
  },
  // la celda libre más cercana a p a la que se llega en línea recta (sin cruzar tierra ni muelles),
  // buscando en anillos de hasta 5 celdas
  nearestFree(p, start, ok) {
    const C = this.DC,
      W = this.dw,
      H = this.dh;
    const i0 = MathX.clamp(Math.round(p[0] / C), 0, W - 1),
      j0 = MathX.clamp(Math.round(p[1] / C), 0, H - 1);
    const fits = (i, j) => inGrid(i, j, W, H) && ok(i, j) && this.segmentFree(p, [i * C, j * C], start);
    for (let r = 0; r < 6; r++) for (const [i, j] of ring(i0, j0, r)) if (fits(i, j)) return [i, j];
    return null;
  },

  // quita los rodeos: desde cada punto salta al más lejano que se ve en línea recta
  shortcut(pts, start) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1;) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.segmentFree(pts[i], pts[j], start)) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  },
};

// A* en una rejilla W×H de celdas (8 vecinos; ok(i, j) dice si se puede pasar). Devuelve el mapa
// celda -> celda anterior para rehacer el camino, o null si no se llega a la meta
function astar(s, g, W, H, ok) {
  const key = (i, j) => j * W + i,
    gk = key(g[0], g[1]);
  const S = { key, g, W, H, ok, cost: new Map([[key(s[0], s[1]), 0]]), from: new Map(), open: [[0, s[0], s[1]]] },
    done = new Set();
  while (S.open.length) {
    const [, i, j] = popBest(S.open),
      k0 = key(i, j);
    if (done.has(k0)) continue;
    done.add(k0);
    if (k0 === gk) return S.from;
    expand(S, i, j, done);
  }
  return null;
}
// saca de la lista abierta la celda con menos coste estimado
function popBest(open) {
  let bi = 0;
  for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k;
  return open.splice(bi, 1)[0];
}
// mira los 8 vecinos de (i, j): si se llega a uno más barato que antes, lo apunta
function expand({ key, g, W, H, ok, cost, from, open }, i, j, done) {
  const k0 = key(i, j);
  for (const [di, dj] of NEIGHBOURS) {
    const ni = i + di,
      nj = j + dj,
      nk = key(ni, nj);
    if (!inGrid(ni, nj, W, H) || done.has(nk) || !ok(ni, nj)) continue;
    const c = cost.get(k0) + Math.hypot(di, dj);
    if (c >= (cost.get(nk) ?? Infinity)) continue;
    cost.set(nk, c);
    from.set(nk, k0);
    open.push([c + Math.hypot(g[0] - ni, g[1] - nj), ni, nj]);
  }
}
// las celdas del anillo r alrededor de (i0, j0), fila a fila (en el orden de siempre)
function ring(i0, j0, r) {
  const out = [];
  for (let j = j0 - r; j <= j0 + r; j++)
    for (let i = i0 - r; i <= i0 + r; i++) if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) === r) out.push([i, j]);
  return out;
}
const inGrid = (i, j, W, H) => i >= 0 && j >= 0 && i < W && j < H;
const NEIGHBOURS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

// suaviza las esquinas (Chaikin, 2 pasadas) sin mover el primer ni el último punto
function smooth(pts) {
  for (let it = 0; it < 2; it++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}
