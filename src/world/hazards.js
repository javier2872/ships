// Obstáculos del mar: rocas y islotes (sólidos, como la costa), arrecifes y bajos de arena (se
// pueden cruzar, pero rozan el casco y frenan). Se generan siempre igual (semilla fija) a partir de
// la costa, lejos de los puertos y de su camino de atraque (BALANCE.HAZARDS).
// Los usan Land (choques, camino de atraque, minimapa), Sea (dibujo de arrecifes y bajos bajo las
// olas), ship/hull.js (daños) y el mapa de la región.
import { Noise } from '../core/noise.js';
import { MathX } from '../core/math.js';
import { BALANCE } from '../game/balance.js';
import { ShipModel } from '../ship/model3d.js';
import { Whirlpools } from './whirlpools.js';
import { Currents } from './currents.js';
import { screenOf } from '../core/view.js';

const H = BALANCE.HAZARDS;

// polígono irregular y redondeado alrededor de (x, y): radios de 72 % a 100 % de r, suavizados
function blob(x, y, r, n, rnd) {
  const k = Array.from({ length: 8 }, () => 0.72 + 0.28 * rnd()); // 8 radios al azar…
  const at = a => {
    // …interpolados con coseno alrededor del contorno (curvas suaves, sin picos)
    const f = (a / (Math.PI * 2)) * k.length,
      i = Math.floor(f),
      t = (1 - Math.cos((f - i) * Math.PI)) / 2;
    return k[i % k.length] * (1 - t) + k[(i + 1) % k.length] * t;
  };
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r * at(a), y + Math.sin(a) * r * at(a)];
  });
  return { x, y, r, pts, x0: x - r, y0: y - r, x1: x + r, y1: y + r };
}
const inBox = (o, x, y, m = 0) => x >= o.x0 - m && x <= o.x1 + m && y >= o.y0 - m && y <= o.y1 + m;

export class Hazards {
  constructor(land) {
    this.land = land;
    this.rocks = []; // { x, y, r, s } (s: semilla de su forma)
    this.reefs = [];
    this.islets = [];
    this.banks = [];
    this.whirls = []; // remolinos { x, y, r, s } (world/whirlpools.js)
    this.currents = []; // corrientes { x, y, r, ri, s } alrededor de islotes (world/currents.js)
    this.generate();
    this.pickCurrents();
  }

  // ---------------------------------------------------------------- generación
  generate() {
    const rnd = Noise.rng(H.seed),
      land = this.land,
      placed = []; // { x, y, r } de todo lo colocado, para que no se solapen
    const ok = (x, y, r, [d0, d1], clear = H.portClear) => {
      if (x < 300 || y < 300 || x > land.map.w - 300 || y > land.map.h - 300) return false;
      if (land.inside(x, y)) return false;
      const d = land.seaDist(x, y);
      if (d < d0 + r || d > d1) return false;
      if (land.ports.some(c => Math.hypot(x - c.port[0], y - c.port[1]) < clear + r)) return false;
      return !placed.some(p => Math.hypot(x - p.x, y - p.y) < p.r + r + 150);
    };
    const place = (spec, make) => {
      for (let n = 0, tries = 0; n < spec.count && tries < spec.count * 400; tries++) {
        const x = rnd() * land.map.w,
          y = rnd() * land.map.h,
          r = spec.r[0] + (spec.r[1] - spec.r[0]) * rnd();
        const R = make === 'rocks' ? r + 60 : r;
        if (!ok(x, y, R, spec.d, spec.clear)) continue;
        placed.push({ x, y, r: R });
        n++;
        if (make === 'rocks') {
          const k = 2 + Math.floor(rnd() * 3); // 2-4 rocas juntas
          for (let i = 0; i < k; i++) {
            const a = rnd() * Math.PI * 2,
              dd = i ? 25 + 35 * rnd() : 0;
            this.rocks.push({ x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd, r: r * (i ? 0.5 + 0.4 * rnd() : 1), s: rnd() });
          }
        } else if (make === 'whirls') this.whirls.push({ x, y, r, s: rnd() });
        else this[make].push(Object.assign(blob(x, y, r, 40, rnd), { s: rnd() }));
      }
    };
    place(H.islets, 'islets');
    place(H.banks, 'banks');
    place(H.reefs, 'reefs');
    place(H.rocks, 'rocks');
    // mar adentro (después, así lo de cerca de la costa sale igual que antes)
    place(H.seaIslets, 'islets');
    place(H.seaRocks, 'rocks');
    place(H.whirls, 'whirls');
  }

  // las corrientes, alrededor de islotes de mar adentro lejos de los puertos y de los remolinos; con
  // su propia semilla y después de todo lo demás, así no mueven nada de lo que ya había
  pickCurrents() {
    const C = H.currents,
      rnd = Noise.rng(H.seed + 1),
      land = this.land;
    const fits = o => {
      const r = o.r + C.reach;
      if (land.seaDist(o.x, o.y) < r) return false;
      if (land.ports.some(c => Math.hypot(o.x - c.port[0], o.y - c.port[1]) < C.portClear + r)) return false;
      return !this.whirls.some(w => Math.hypot(o.x - w.x, o.y - w.y) < w.r + r + C.whirlClear);
    };
    const pool = this.islets.filter(fits);
    while (this.currents.length < C.count && pool.length) {
      const o = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      this.currents.push({ x: o.x, y: o.y, r: o.r + C.reach, ri: o.r, s: rnd() });
    }
  }

  // ---------------------------------------------------------------- consultas
  // ¿hay roca o islote en (x, y)?
  solidAt(x, y) {
    for (const o of this.rocks) if (Math.hypot(x - o.x, y - o.y) < o.r) return true;
    for (const o of this.islets) if (inBox(o, x, y) && MathX.pip(x, y, o.pts)) return true;
    return false;
  }
  // arrecife o bajo de arena en (x, y): 'reef', 'bank' o null
  zoneAt(x, y) {
    for (const o of this.reefs) if (inBox(o, x, y) && MathX.pip(x, y, o.pts)) return 'reef';
    for (const o of this.banks) if (inBox(o, x, y) && MathX.pip(x, y, o.pts)) return 'bank';
    return null;
  }
  // distancia aproximada al obstáculo sólido más cercano (para dejar salir al barco que ya lo toca)
  clearance(x, y) {
    let d = 1e9;
    for (const o of this.rocks) d = Math.min(d, Math.hypot(x - o.x, y - o.y) - o.r);
    for (const o of this.islets) d = Math.min(d, Math.hypot(x - o.x, y - o.y) - o.r * 0.86);
    return d;
  }
  // ¿pasa el camino automático de atraque por (x, y)? Lejos (margin) de rocas e islotes y fuera de
  // arrecifes y bajos
  // ¿hay un remolino a menos de su radio + margin (por defecto WHIRL.AVOID)? Los caminos por el mar
  // (world/land/routes.js), los de tu grupo (world/convoy.js) y los piratas los esquivan
  whirlNear(x, y, margin = BALANCE.WHIRL.AVOID) {
    return Whirlpools.near(this.whirls, x, y, margin);
  }
  // ¿hay una corriente traicionera a menos de su radio + margin (por defecto CURRENT.AVOID)?
  currentNear(x, y, margin = BALANCE.CURRENT.AVOID) {
    return Currents.near(this.currents, x, y, margin);
  }
  // ¿estorba algo en (x, y) para trazar un camino? Rocas, arrecifes, islotes y bajos a margin, remolinos
  // y corrientes
  inTheWay(x, y, margin) {
    return this.blocks(x, y, margin) || this.whirlNear(x, y) || this.currentNear(x, y);
  }
  blocks(x, y, margin) {
    for (const o of this.rocks) if (Math.hypot(x - o.x, y - o.y) < o.r + margin) return true;
    for (const list of [this.islets, this.reefs, this.banks])
      for (const o of list) if (inBox(o, x, y, margin) && Math.hypot(x - o.x, y - o.y) < o.r + margin) return true;
    return false;
  }

  // ---------------------------------------------------------------- dibujo
  static path(ctx, pts, toS) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const s = toS(x, y);
      if (i) ctx.lineTo(s[0], s[1]);
      else ctx.moveTo(s[0], s[1]);
    });
    ctx.closePath();
  }
  view(cam, VW, VH) {
    const z = cam.z,
      SE = ShipModel.SE;
    const toS = screenOf(cam, VW, VH);
    const mx = VW / 2 / z + 200,
      my = VH / 2 / (z * SE) + 200;
    const seen = o => Math.abs(o.x - cam.x) < mx + o.r && Math.abs(o.y - cam.y) < my + o.r;
    return { z, SE, toS, seen };
  }
  // bajo las olas: bajos de arena (arena clara con ondas) y arrecifes (turquesa con rompiente)
  drawUnder(ctx, cam, VW, VH, t = 0) {
    const view = this.view(cam, VW, VH),
      { z, toS, seen } = view;
    Whirlpools.draw(ctx, this.whirls, view, t);
    Currents.draw(ctx, this.currents, view, t);
    for (const o of this.banks) {
      if (!seen(o)) continue;
      Hazards.path(ctx, o.pts, toS);
      ctx.fillStyle = 'rgba(226, 206, 150, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(170, 215, 205, 0.8)'; // borde de agua clara
      ctx.lineWidth = 14 * z;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(160, 135, 85, 0.45)'; // ondas en la arena
      ctx.lineWidth = 2 * z;
      for (let k = -2; k <= 2; k++) {
        const [a, b] = toS(o.x - o.r * 0.5, o.y + k * o.r * 0.25),
          [c, d] = toS(o.x + o.r * 0.5, o.y + k * o.r * 0.25 + o.r * 0.06);
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.quadraticCurveTo((a + c) / 2, b - 6 * z, c, d);
        ctx.stroke();
      }
    }
    for (const o of this.reefs) {
      if (!seen(o)) continue;
      Hazards.path(ctx, o.pts, toS);
      ctx.fillStyle = 'rgba(110, 210, 200, 0.55)';
      ctx.fill();
      ctx.setLineDash([6 * z, 5 * z]);
      ctx.lineDashOffset = -t * 0.01;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 2.2 * z;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(80, 110, 100, 0.55)'; // corales
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + o.s * 6,
          rr = o.r * (0.15 + 0.6 * ((i * 0.37 + o.s) % 1));
        const [x, y] = toS(o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr);
        ctx.beginPath();
        ctx.arc(x, y, 4 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // sobre las olas: islotes (agua clara, playa, verde con árboles) y rocas (con espuma)
  drawSolid(ctx, cam, VW, VH) {
    const { z, SE, toS, seen } = this.view(cam, VW, VH);
    for (const o of this.islets) {
      if (!seen(o)) continue;
      const ring = (k, col) => {
        Hazards.path(
          ctx,
          o.pts.map(([x, y]) => [o.x + (x - o.x) * k, o.y + (y - o.y) * k]),
          toS,
        );
        ctx.fillStyle = col;
        ctx.fill();
      };
      ring(1.25, 'rgba(150, 225, 225, 0.5)');
      ring(1, '#e3cf98');
      ring(0.76, '#93ad62');
      ctx.fillStyle = '#6f8a4a';
      for (let i = 0; i < 6; i++) {
        const a = i * 1.7 + o.s * 5,
          rr = o.r * 0.45 * ((i * 0.29 + o.s) % 1);
        const [x, y] = toS(o.x + Math.cos(a) * rr, o.y + Math.sin(a) * rr);
        ctx.beginPath();
        ctx.arc(x, y, 7 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const o of this.rocks) {
      if (!seen(o)) continue;
      const [x, y] = toS(o.x, o.y),
        r = o.r * z;
      const shape = (k, dx = 0, dy = 0) => {
        ctx.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2,
            kk = k * (0.75 + 0.25 * Math.abs(Math.sin(o.s * 40 + i * 2.7)));
          ctx[i ? 'lineTo' : 'moveTo'](x + dx + Math.cos(a) * r * kk, y + dy + Math.sin(a) * r * kk * SE);
        }
        ctx.closePath();
      };
      shape(1.35, 0, 2 * z);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2.5 * z;
      ctx.stroke();
      shape(1);
      ctx.fillStyle = '#6d6558';
      ctx.fill();
      shape(0.55, -r * 0.25, -r * 0.2);
      ctx.fillStyle = '#9a9081';
      ctx.fill();
    }
  }
  // en un mapa pequeño (minimapa o mapa de la región): toM pasa del mundo al mapa
  drawMap(g, toM, k) {
    const poly = (o, col) => {
      g.beginPath();
      o.pts.forEach(([x, y], i) => {
        const [a, b] = toM(x, y);
        if (i) g.lineTo(a, b);
        else g.moveTo(a, b);
      });
      g.closePath();
      g.fillStyle = col;
      g.fill();
    };
    for (const o of this.banks) poly(o, 'rgba(225, 205, 140, 0.8)');
    for (const o of this.reefs) poly(o, 'rgba(150, 235, 225, 0.85)');
    for (const o of this.islets) poly(o, '#93ad62');
    Whirlpools.drawMap(g, this.whirls, toM, k);
    Currents.drawMap(g, this.currents, toM, k);
    g.fillStyle = '#5d564b';
    for (const o of this.rocks) {
      const [a, b] = toM(o.x, o.y);
      g.beginPath();
      g.arc(a, b, MathX.clamp(o.r * k, 0.8, 3), 0, Math.PI * 2);
      g.fill();
    }
  }
}
