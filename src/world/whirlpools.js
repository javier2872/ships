// Remolinos (2026-12-24): unos pocos en sitios fijos del mar abierto (los coloca world/hazards.js,
// land.hazards.whirls). Dentro de su círculo el agua arrastra el barco hacia el centro y alrededor;
// en el ojo lo hace girar y daña el casco. Remando se sale mejor. Los números, en BALANCE.WHIRL.
// Los usa main.js (cada fotograma, solo navegando) y world/hazards.js (dibujo).
import { BALANCE } from '../game/balance.js';

const W = BALANCE.WHIRL;

export const Whirlpools = {
  // el remolino en el que está (x, y) y cuánto dentro (0 en el borde, 1 en el centro), o null
  at(whirls, x, y) {
    for (const o of whirls) {
      const d = Math.hypot(x - o.x, y - o.y);
      if (d < o.r) return { o, d, f: 1 - d / o.r };
    }
    return null;
  },
  // mueve el barco (navegando) y devuelve el daño de este fotograma
  step(dt, ship, whirls) {
    const w = ship.mode === 'sail' ? Whirlpools.at(whirls, ship.x, ship.y) : null;
    ship.whirl = w ? w.f : 0;
    if (!w) return 0;
    const { o, d, f } = w,
      k = ship.rowing ? W.ROW_K : 1; // remando se sale mejor
    const ux = (o.x - ship.x) / (d || 1),
      uy = (o.y - ship.y) / (d || 1);
    const pull = W.PULL * f * k,
      swirl = W.SWIRL * f * k;
    ship.x += (ux * pull - uy * swirl) * dt; // hacia el centro y alrededor
    ship.y += (uy * pull + ux * swirl) * dt;
    const core = f > 1 - W.CORE;
    if (core) {
      ship.h += W.SPIN * k * dt; // en el ojo da vueltas
      ship.desired = ship.h;
    }
    return core ? W.CORE_DPS * dt : 0;
  },
  // dibujo bajo las olas: agua más oscura con espirales de espuma que giran
  draw(ctx, whirls, { toS, seen, z, SE }, t) {
    for (const o of whirls) {
      if (!seen(o)) continue;
      const [cx, cy] = toS(o.x, o.y),
        R = o.r * z;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, 'rgba(10, 30, 55, 0.75)');
      g.addColorStop(0.45, 'rgba(20, 60, 95, 0.4)');
      g.addColorStop(1, 'rgba(20, 60, 95, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, SE);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      Whirlpools.spirals(ctx, R, t * 0.0012 + o.s * 6, z);
      ctx.restore();
    }
  },
  // cuatro brazos de espuma en espiral
  spirals(ctx, R, rot, z) {
    ctx.strokeStyle = 'rgba(235, 245, 250, 0.55)';
    ctx.lineWidth = Math.max(1, 2.2 * z);
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24,
          a = rot + (arm * Math.PI) / 2 + u * 4.2,
          r = R * (0.08 + 0.85 * u);
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    }
  },
  // en el minimapa y el mapa de la región: un aro con espiral
  drawMap(g, whirls, toM, k) {
    g.strokeStyle = 'rgba(25, 60, 100, 0.9)';
    g.lineWidth = 1.2;
    for (const o of whirls) {
      const [a, b] = toM(o.x, o.y),
        r = Math.max(2.5, o.r * k);
      g.beginPath();
      for (let i = 0; i <= 16; i++) {
        const u = i / 16,
          an = u * 9;
        g[i ? 'lineTo' : 'moveTo'](a + Math.cos(an) * r * u, b + Math.sin(an) * r * u);
      }
      g.stroke();
    }
  },
};
