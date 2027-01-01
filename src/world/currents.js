// Corrientes traicioneras (2026-12-26, pedido por Javier: «zonas que hagan que el barco se sienta
// atraído»; primero se pensó en sirenas, pero son un mito griego y se eligieron corrientes): alrededor
// de unos pocos islotes del mar abierto (los elige world/hazards.js, land.hazards.currents) el agua
// tira del barco hacia el islote, lo frena y le tuerce la proa hacia él. No hacen daño por sí
// mismas: lo hace chocar con el islote. Se sale navegando en dirección contraria. Los números, en
// BALANCE.CURRENT. Los usan main.js (tu barco, cada fotograma), los piratas y los de tu grupo
// (`npc`), los caminos por el mar (`near`) y world/hazards.js (dibujo).
import { BALANCE } from '../game/balance.js';
import { MathX } from '../core/math.js';

const C = BALANCE.CURRENT;

export const Currents = {
  // la corriente en la que está (x, y) y cuánto dentro (0 en su borde, 1 junto al islote), o null.
  // Cada una es { x, y, r (hasta dónde llega), ri (el islote), s (semilla del dibujo) }
  at(list, x, y) {
    for (const o of list) {
      const d = Math.hypot(x - o.x, y - o.y);
      if (d < o.r) return { o, d, f: MathX.clamp((o.r - d) / (o.r - o.ri), 0, 1) };
    }
    return null;
  },
  // ¿(x, y) está a menos de r + margin de alguna? (para esquivarlas)
  near(list, x, y, margin) {
    for (const o of list) if (Math.hypot(x - o.x, y - o.y) < o.r + margin) return true;
    return false;
  },
  // tu barco (navegando): lo arrastra y le tuerce la proa → cuánto le queda de velocidad (1 fuera).
  // hits(ship): ¿el casco toca algo? (Land.hullHits), para no meterlo en el islote
  /** @param {(ship: any) => boolean} [hits] */
  step(dt, ship, list, hits = () => false) {
    const w = ship.mode === 'sail' ? Currents.at(list, ship.x, ship.y) : null;
    ship.current = w ? w.f : 0;
    if (!w) return 1;
    Currents.drag(dt, ship, w, { k: 1, hits });
    return 1 - C.SLOW * w.f;
  },
  // los demás barcos: también los arrastra, pero menos (sus capitanes conocen estas aguas)
  /** @param {(ship: any) => boolean} [hits] */
  npc(dt, o, list, hits = () => false) {
    const w = Currents.at(list, o.x, o.y);
    if (w) Currents.drag(dt, o, w, { k: C.NPC_K, hits });
  },
  // hacia el islote (PULL u/s × lo dentro × k) y la proa, poco a poco, hacia él (TURN rad/s). Si con
  // eso el casco tocara el islote, se queda donde estaba: la corriente lo deja pegado, no lo mete dentro
  drag(dt, ship, { o, d, f }, { k, hits }) {
    const { x, y, h } = ship;
    const ux = (o.x - ship.x) / (d || 1),
      uy = (o.y - ship.y) / (d || 1);
    ship.x += ux * C.PULL * f * k * dt;
    ship.y += uy * C.PULL * f * k * dt;
    const toIslet = Math.atan2(-uy, ux),
      turn = C.TURN * f * k * dt;
    const dh = MathX.clamp(MathX.wrap(toIslet - ship.h), -turn, turn);
    ship.h = MathX.wrap(ship.h + dh);
    if (hits(ship)) {
      Object.assign(ship, { x, y, h });
      return;
    }
    // el rumbo que se lleva gira igual (si no, el timón la devolvería); con el joystick manda el jugador
    if (ship.desired !== undefined) ship.desired = MathX.wrap(ship.desired + dh);
  },

  // ---------------------------------------------------------------- dibujo
  // bajo las olas: el agua más verdosa y rayas de espuma que corren hacia el islote
  draw(ctx, list, { z, SE, toS, seen }, t) {
    for (const o of list) {
      if (!seen(o)) continue;
      const [cx, cy] = toS(o.x, o.y),
        R = o.r * z,
        Ri = o.ri * z;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, SE);
      const g = ctx.createRadialGradient(0, 0, Ri, 0, 0, R);
      g.addColorStop(0, 'rgba(20, 110, 110, 0.5)');
      g.addColorStop(1, 'rgba(20, 110, 110, 0.08)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      Currents.streaks(ctx, { R, Ri, z, phase: t * C.DRAW_SPEED + o.s * 10 });
      ctx.strokeStyle = 'rgba(235, 250, 248, 0.35)'; // su borde, discontinuo
      ctx.lineWidth = Math.max(1, 1.5 * z);
      ctx.setLineDash([14 * z, 12 * z]);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  },
  // STREAKS rayas que nacen en el borde y se acercan al islote girando un poco, cada vez más tenues
  streaks(ctx, { R, Ri, z, phase }) {
    ctx.lineWidth = Math.max(1.5, 3 * z);
    ctx.lineCap = 'round';
    for (let i = 0; i < C.STREAKS; i++) {
      const u = (i * 0.618 + phase) % 1, // lo que ha recorrido, de 0 (borde) a 1 (islote)
        r = R - (R - Ri) * u,
        a = (i * 2 * Math.PI) / C.STREAKS + u * 0.9;
      ctx.strokeStyle = `rgba(235, 250, 248, ${(0.8 * Math.sin(u * Math.PI)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + 0.45);
      ctx.stroke();
    }
  },
  // en el minimapa y el mapa de la región: un aro de rayas alrededor del islote
  drawMap(g, list, toM, k) {
    g.strokeStyle = 'rgba(30, 110, 110, 0.85)';
    g.lineWidth = 1.2;
    g.setLineDash([2, 2]);
    for (const o of list) {
      const [a, b] = toM(o.x, o.y);
      g.beginPath();
      g.arc(a, b, Math.max(3, o.r * k), 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
  },
};
