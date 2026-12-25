// Tormentas (2026-12-24, pedido por Javier: que la navegación sea más entretenida): navegando,
// cada pocos minutos aparece una por delante de ti, a barlovento; viaja con el viento, crece y se
// deshace. Dentro: el viento sopla más fuerte y cambia (world/wind.js, wind.storm), el mar se
// oscurece, llueve y caen rayos; con la vela izada el casco sufre mucho y arriada poco (como hacían
// los marinos: arriar y aguantar). No se guardan: al abrir el juego el cielo está despejado.
// Los números, en BALANCE.STORM. Los usan main.js (mover, daño, dibujo), el minimapa y la música.
import { BALANCE } from '../game/balance.js';
import { MathX } from '../core/math.js';
import { ShipModel } from '../ship/model3d.js';
import { screenOf } from '../core/view.js';

const S = BALANCE.STORM;
const rnd = (a, b) => a + Math.random() * (b - a);
const RAIN = 140; // gotas en pantalla en el centro de una tormenta

export class Storms {
  constructor(land) {
    /** @type {any} */
    this.land = land;
    /** @type {{ x: number, y: number, r: number, age: number, life: number, seq: number }[]} */
    this.list = [];
    this.next = S.FIRST_S; // s navegando hasta la próxima
    this.seq = 0;
    this.flash = 0; // relámpago en pantalla, 1 → 0
    this.boltT = 0; // s hasta el próximo rayo
    this.here = 0; // cuánto dentro está tu barco, 0..1
    /** @type {((k: number) => void) | null} trueno (lo pone main.js: music.fx.thunder) */
    this.onThunder = null;
    /** @type {((st: any) => void) | null} aviso «Se acerca una tormenta» (main.js) */
    this.onNear = null;
    this.warned = 0; // la última tormenta avisada (seq)
  }
  // al cambiar de barco, tras un hundimiento o al llevar el barco a un puerto (app/placement.js)
  reset() {
    this.list = [];
    this.here = 0;
    this.flash = 0;
  }

  // ---------------------------------------------------------------- dónde
  // fuerza de las tormentas en (x, y): 0 fuera, 1 en la mitad de dentro (y en su mejor momento)
  at(x, y) {
    let f = 0;
    for (const st of this.list) {
      const d = Math.hypot(x - st.x, y - st.y);
      if (d < st.r) f = Math.max(f, Storms.grow(st) * MathX.clamp((st.r - d) / (st.r * 0.5), 0, 1));
    }
    return f;
  }
  // crece al empezar y se deshace al final (20 s cada cosa)
  static grow(st) {
    return MathX.clamp(Math.min(st.age / 20, (st.life - st.age) / 20), 0, 1);
  }

  // ---------------------------------------------------------------- cada fotograma
  update(dt, ship, wind) {
    if (ship.mode === 'sail') this.next -= dt;
    if (this.next <= 0) {
      this.next = rnd(S.EVERY_S[0], S.EVERY_S[1]);
      if (!this.list.length) this.spawn(ship, wind);
    }
    for (const st of this.list) {
      st.age += dt;
      st.x += Math.cos(wind.dir) * S.DRIFT * dt; // viaja con el viento (dir: hacia dónde sopla)
      st.y -= Math.sin(wind.dir) * S.DRIFT * dt;
    }
    this.list = this.list.filter(st => st.age < st.life);
    this.here = ship.mode === 'sail' ? this.at(ship.x, ship.y) : 0;
    this.watch(ship);
    this.lightning(dt);
  }
  // por delante del barco y a barlovento (de donde viene el viento), en el mar
  spawn(ship, wind) {
    const [fx, fy] = ship.fwd,
      ux = -Math.cos(wind.dir),
      uy = Math.sin(wind.dir); // hacia donde viene el viento
    for (let i = 0; i < 8; i++) {
      const a = rnd(-0.6, 0.6),
        dx = fx * 0.6 + ux * 0.8,
        dy = fy * 0.6 + uy * 0.8;
      const ca = Math.cos(a),
        sa = Math.sin(a),
        n = Math.hypot(dx, dy) || 1;
      const x = ship.x + ((dx * ca - dy * sa) / n) * S.AHEAD,
        y = ship.y + ((dx * sa + dy * ca) / n) * S.AHEAD;
      if (this.land.inside(x, y)) continue;
      this.list.push({ x, y, r: rnd(S.R[0], S.R[1]), age: 0, life: rnd(S.LIFE_S[0], S.LIFE_S[1]), seq: ++this.seq });
      return;
    }
  }
  // aviso cuando una tormenta está cerca (una vez por tormenta)
  watch(ship) {
    for (const st of this.list) {
      if (st.seq === this.warned || ship.mode !== 'sail') continue;
      if (Math.hypot(ship.x - st.x, ship.y - st.y) < st.r * S.WARN) {
        this.warned = st.seq;
        if (this.onNear) this.onNear(st);
      }
    }
  }
  // rayos: dentro de una tormenta, cada 3-9 s (más a menudo cuanto más dentro)
  lightning(dt) {
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.here < 0.2) return;
    this.boltT -= dt * this.here;
    if (this.boltT > 0) return;
    this.boltT = rnd(3, 9);
    this.flash = 1;
    if (this.onThunder) this.onThunder(this.here);
  }
  // daño al casco de este fotograma (con la vela izada mucho más)
  damage(dt, ship) {
    if (this.here <= 0) return 0;
    return this.here * (ship.sailUp ? S.SAIL_DPS : S.FURLED_DPS) * dt;
  }

  // ---------------------------------------------------------------- dibujo
  // encima del mar y los barcos: la sombra de la tormenta, la lluvia y el relámpago
  draw(ctx, cam, VW, VH, t) {
    const z = cam.z,
      SE = ShipModel.SE,
      toS = screenOf(cam, VW, VH);
    for (const st of this.list) {
      const k = Storms.grow(st),
        [cx, cy] = toS(st.x, st.y),
        R = st.r * z;
      if (cx + R < 0 || cx - R > VW || cy + R * SE < 0 || cy - R * SE > VH) continue;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, `rgba(18, 24, 36, ${0.55 * k})`);
      g.addColorStop(0.55, `rgba(22, 28, 40, ${0.42 * k})`);
      g.addColorStop(1, 'rgba(22, 28, 40, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, SE);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.restore();
    }
    if (this.here > 0.02) this.rain(ctx, VW, VH, t);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(235, 240, 255, ${0.45 * this.flash})`;
      ctx.fillRect(0, 0, VW, VH);
    }
  }
  // lluvia en diagonal, más cuanto más dentro
  rain(ctx, VW, VH, t) {
    const n = Math.round(RAIN * this.here),
      T = t * 0.001;
    ctx.strokeStyle = `rgba(200, 215, 235, ${0.25 + 0.35 * this.here})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = (i * 97.13) % 1,
        sy = (i * 57.71) % 1,
        sp = 0.8 + ((i * 13.7) % 1) * 0.6;
      const x = ((sx + T * 0.25 * sp) % 1) * (VW + 60) - 30,
        y = ((sy + T * 1.6 * sp) % 1) * (VH + 40) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 18);
    }
    ctx.stroke();
  }
  // en el minimapa: nubes grises
  drawMap(ctx, toM, k) {
    for (const st of this.list) {
      const [a, b] = toM(st.x, st.y);
      ctx.fillStyle = `rgba(50, 58, 72, ${0.55 * Storms.grow(st)})`;
      ctx.beginPath();
      ctx.arc(a, b, Math.max(4, st.r * k), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
