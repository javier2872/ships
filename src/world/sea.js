// El mar: color con zonas de racha, olas y borreguitos que siguen al viento local,
// líneas de viento y estela del barco. La tierra y las ciudades están en land.js.
import { MathX } from '../core/math.js';
import { Ship } from '../ship/physics.js';
import { ShipModel } from '../ship/model3d.js';

export class Sea {
  constructor(world, wind, land) {
    this.world = world;
    this.wind = wind;
    this.land = land;
    this.waves = [];
    this.streaks = [];
    this.trail = [];
    this.gust = document.createElement('canvas');
    this.gctx = this.gust.getContext('2d');
    this.frame = 0; // contador de fotogramas (para repartir el trabajo entre varios)
    this.gustT = 0;
    this.gustAt = null; // el color del mar se recalcula 5 veces por segundo
    this.gustJob = null; // rejilla nueva a medio calcular (ver drawGusts)
  }

  onLand(x, y) {
    return this.land ? this.land.onLand(x, y) : false;
  }

  update(dt, cam, VW, VH, ship) {
    const z = cam.z,
      SE = ShipModel.SE;
    const hw = VW / 2 / z + 120,
      hh = VH / 2 / (z * SE) + 120;
    const inView = p => Math.abs(p.x - cam.x) < hw && Math.abs(p.y - cam.y) < hh;
    const spawn = p => {
      p.x = cam.x + (Math.random() * 2 - 1) * hw;
      p.y = cam.y + (Math.random() * 2 - 1) * hh;
      p.age = 0;
      p.life = 2.5 + Math.random() * 3.5;
      p.k = 0.6 + Math.random() * 0.8;
      p.white = Math.random() < 0.45;
      return p;
    };
    // olas: cantidad según el área visible
    const want = MathX.clamp(Math.round((hw * hh) / 1500), 80, 420);
    while (this.waves.length < want) this.waves.push(spawn({}));
    if (this.waves.length > want) this.waves.length = want;
    // cada ola consulta el viento cada 4 fotogramas (el viento cambia despacio): ~4 veces menos cálculo
    this.frame++;
    this.waves.forEach((p, i) => {
      p.age += dt;
      if (!p.w || (i + this.frame) % 4 === 0) p.w = this.wind.sample(p.x, p.y);
      const w = p.w;
      const sp = 12 + 55 * w.s;
      p.x += Math.cos(w.dir) * sp * dt;
      p.y -= Math.sin(w.dir) * sp * dt;
      if (p.age > p.life || !inView(p) || this.onLand(p.x, p.y)) {
        spawn(p);
        p.w = null;
      }
    });
    this.gustT -= dt;
    // líneas de viento (solo con viento apreciable)
    while (this.streaks.length < 28) this.streaks.push(spawn({}));
    for (const p of this.streaks) {
      p.age += dt;
      const w = this.wind.sample(p.x, p.y);
      p.w = w;
      const sp = 90 + 260 * w.s;
      p.x += Math.cos(w.dir) * sp * dt;
      p.y -= Math.sin(w.dir) * sp * dt;
      if (p.age > p.life * 0.6 || !inView(p) || this.onLand(p.x, p.y)) spawn(p);
    }
    this.updateTrail(dt, ship);
  }
  // estela: puntos desde la popa que el viento arrastra y se borran a los 7 s
  updateTrail(dt, ship) {
    const [fx, fy] = ship.fwd;
    const sx = ship.x - fx * 58,
      sy = ship.y - fy * 58;
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(last.x - sx, last.y - sy) > 6)
      this.trail.push({ x: sx, y: sy, px: -fy, py: fx, v: ship.v / (Ship.BASE * 2), age: 0 });
    for (const p of this.trail) {
      p.age += dt;
      p.x += ship.wind.vx * 4 * dt;
      p.y += ship.wind.vy * 4 * dt;
    }
    while (this.trail.length && this.trail[0].age > 7) this.trail.shift();
  }

  draw(ctx, cam, VW, VH) {
    const z = cam.z,
      SE = ShipModel.SE;
    const toS = (x, y) => [(x - cam.x) * z + VW / 2, (y - cam.y) * SE * z + VH / 2];
    // fondo
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#2b82aa');
    g.addColorStop(1, '#1a6187');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);
    this.drawGusts(ctx, cam, VW, VH);
    // bajíos: agua clara junto a la costa y en los puertos (debajo de las olas)
    if (this.land) {
      this.land.drawShallows(ctx, cam, VW, VH);
      this.land.hazards.drawUnder(ctx, cam, VW, VH, performance.now()); // arrecifes y bajos de arena
    }
    this.drawStreaks(ctx, toS, z);
    ctx.lineCap = 'round';
    for (const p of this.waves) if (p.w) this.drawWave(ctx, toS, z, p);
    this.drawTrail(ctx, toS, z);
  }

  // zonas de racha: el agua se oscurece donde sopla fuerte y se aclara en calma. La rejilla (una
  // muestra de viento cada GUST_CELL px) se recalcula 5 veces por segundo y, entre medias, se
  // desplaza con la cámara. Para no dar tirones, la rejilla nueva se calcula por trozos en
  // GUST_STEPS fotogramas (con su propia posición de cámara) mientras se sigue viendo la anterior;
  // solo al cambiar el zoom o el tamaño de la pantalla se calcula entera de golpe
  drawGusts(ctx, cam, VW, VH) {
    const z = cam.z,
      SE = ShipModel.SE,
      CELL = GUST_CELL;
    const gw = Math.ceil(VW / CELL) + 4,
      gh = Math.ceil(VH / CELL) + 4;
    const G = this.gustAt;
    if (!G || G.z !== z || G.gw !== gw || G.gh !== gh) {
      this.gustJob = null;
      this.finishGust(this.gustRows(this.newGustJob(cam, VW, VH, { gw, gh }), gh));
    } else if (this.gustJob || this.gustT <= 0) {
      const job = this.gustJob || (this.gustJob = this.newGustJob(cam, VW, VH, { gw, gh }));
      this.gustRows(job, Math.ceil(gh / GUST_STEPS));
      if (job.row >= gh) this.finishGust(job);
    }
    const A = this.gustAt,
      offX = (A.x - cam.x) * z - 2 * CELL,
      offY = (A.y - cam.y) * SE * z - 2 * CELL;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.gust, 0, 0, gw, gh, offX, offY, gw * CELL, gh * CELL);
  }

  // una rejilla de rachas por calcular, anclada a la cámara de ahora
  newGustJob(cam, VW, VH, { gw, gh }) {
    return { x: cam.x, y: cam.y, z: cam.z, VW, VH, gw, gh, img: this.gctx.createImageData(gw, gh), row: 0 };
  }
  // calcula hasta n filas más de la rejilla
  gustRows(job, n) {
    const { x, y, z, VW, VH, gw, gh } = job,
      SE = ShipModel.SE,
      d = job.img.data;
    for (const end = Math.min(gh, job.row + n); job.row < end; job.row++) {
      const j = job.row,
        wy = y + ((j - 2) * GUST_CELL - VH / 2) / (z * SE);
      for (let i = 0; i < gw; i++) gustPixel(d, (j * gw + i) * 4, this.wind.sample(x + ((i - 2) * GUST_CELL - VW / 2) / z, wy).s);
    }
    return job;
  }
  // la rejilla terminada pasa a verse
  finishGust(job) {
    if (this.gust.width !== job.gw || this.gust.height !== job.gh) {
      this.gust.width = job.gw;
      this.gust.height = job.gh;
    }
    this.gctx.putImageData(job.img, 0, 0);
    this.gustAt = { x: job.x, y: job.y, z: job.z, gw: job.gw, gh: job.gh };
    this.gustJob = null;
    this.gustT = 0.2;
  }

  // líneas de viento
  drawStreaks(ctx, toS, z) {
    ctx.lineCap = 'round';
    for (const p of this.streaks) {
      const w = p.w;
      if (!w || w.s < 0.25) continue;
      const len = (50 + 140 * w.s) * p.k,
        a = Math.sin(Math.PI * Math.min(1, p.age / (p.life * 0.6)));
      const s0 = toS(p.x, p.y),
        s1 = toS(p.x - Math.cos(w.dir) * len, p.y + Math.sin(w.dir) * len);
      ctx.strokeStyle = `rgba(255,255,255,${(0.05 + 0.13 * w.s) * a})`;
      ctx.lineWidth = 1.2 * z;
      ctx.beginPath();
      ctx.moveTo(s0[0], s0[1]);
      ctx.lineTo(s1[0], s1[1]);
      ctx.stroke();
    }
  }

  // una ola: cresta perpendicular al viento, más grande y con espuma cuanto más sopla
  drawWave(ctx, toS, z, p) {
    const SE = ShipModel.SE,
      w = p.w;
    const a = Math.sin(Math.PI * Math.min(1, p.age / p.life));
    const len = (10 + 38 * w.s) * p.k;
    const ux = Math.cos(w.dir),
      uy = -Math.sin(w.dir),
      vx = -uy,
      vy = ux; // u: viento, v: cresta
    const s0 = toS(p.x - (vx * len) / 2, p.y - (vy * len) / 2),
      s1 = toS(p.x + (vx * len) / 2, p.y + (vy * len) / 2);
    const sc = toS(p.x + ux * len * 0.22, p.y + uy * len * 0.22);
    ctx.strokeStyle = `rgba(255,255,255,${(0.1 + 0.4 * w.s) * a})`;
    ctx.lineWidth = (0.9 + 1.6 * w.s) * z;
    ctx.beginPath();
    ctx.moveTo(s0[0], s0[1]);
    ctx.quadraticCurveTo(sc[0], sc[1], s1[0], s1[1]);
    ctx.stroke();
    ctx.strokeStyle = `rgba(10,50,80,${0.12 * a * (0.3 + w.s)})`;
    const b0 = toS(p.x - (vx * len) / 2 - ux * 3, p.y - (vy * len) / 2 - uy * 3),
      b1 = toS(p.x + (vx * len) / 2 - ux * 3, p.y + (vy * len) / 2 - uy * 3),
      bc = toS(p.x + ux * len * 0.22 - ux * 3, p.y + uy * len * 0.22 - uy * 3);
    ctx.beginPath();
    ctx.moveTo(b0[0], b0[1]);
    ctx.quadraticCurveTo(bc[0], bc[1], b1[0], b1[1]);
    ctx.stroke();
    if (p.white && w.s > 0.55) {
      // borreguitos
      ctx.fillStyle = `rgba(255,255,255,${(w.s - 0.55) * 1.6 * a})`;
      ctx.beginPath();
      ctx.ellipse(sc[0], sc[1], len * 0.18 * z, len * 0.08 * z * SE + 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // estela
  drawTrail(ctx, toS, z) {
    const tr = this.trail;
    for (let k = 1; k < tr.length; k++) {
      const p = tr[k - 1],
        q = tr[k];
      const vf = Math.max(0.05, q.v),
        al = (1 - q.age / 7) * (0.15 + 0.5 * vf);
      if (al <= 0) continue;
      for (const s of [1, -1]) {
        const sp0 = (4 + p.age * (5 + 9 * vf)) * s,
          sp1 = (4 + q.age * (5 + 9 * vf)) * s;
        const a0 = toS(p.x + p.px * sp0, p.y + p.py * sp0),
          a1 = toS(q.x + q.px * sp1, q.y + q.py * sp1);
        ctx.strokeStyle = `rgba(255,255,255,${al})`;
        ctx.lineWidth = (1 + vf) * z;
        ctx.beginPath();
        ctx.moveTo(a0[0], a0[1]);
        ctx.lineTo(a1[0], a1[1]);
        ctx.stroke();
      }
      if (q.age < 2.5) {
        const c0 = toS(p.x, p.y),
          c1 = toS(q.x, q.y);
        ctx.strokeStyle = `rgba(220,240,245,${(1 - q.age / 2.5) * 0.25 * vf})`;
        ctx.lineWidth = (6 + 10 * vf) * z;
        ctx.beginPath();
        ctx.moveTo(c0[0], c0[1]);
        ctx.lineTo(c1[0], c1[1]);
        ctx.stroke();
      }
    }
  }
}

// color de un píxel de la capa de rachas: azul oscuro con viento fuerte, claro en calma
// tamaño de cada celda de la rejilla de rachas (px) y en cuántos fotogramas se calcula una nueva
const GUST_CELL = 36,
  GUST_STEPS = 6;
function gustPixel(d, o, s) {
  if (s > 0.35) {
    d[o] = 8;
    d[o + 1] = 38;
    d[o + 2] = 66;
    d[o + 3] = (s - 0.35) * 200;
  } else {
    d[o] = 150;
    d[o + 1] = 210;
    d[o + 2] = 230;
    d[o + 3] = (0.35 - s) * 150;
  }
}
