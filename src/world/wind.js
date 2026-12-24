// Campo de viento: depende sobre todo de la ZONA del mar (zonas grandes de ~3200 u), así que
// cambia poco a poco cuando el barco se aleja; con el tiempo solo cambia muy despacio (minutos).
// Encima hay rachas pequeñas y tranquilas que se desplazan con el viento.
// Ángulos en radianes: 0 = este (derecha), π/2 = norte (arriba). La dirección es HACIA dónde sopla.
import { Noise } from '../core/noise.js';
import { MathX } from '../core/math.js';

export class Wind {
  constructor(seed = (Math.random() * 1e6) | 0) {
    this.seed = seed;
    this.t = Math.random() * 1000;
    this.dir = Math.random() * Math.PI * 2;
    this.base = 0.5; // fuerza general 0..1
    /** @type {((x: number, y: number) => number) | null} */
    this.shelter = null; // abrigo de la costa (lo pone main.js: land.shelter)
    /** @type {((x: number, y: number) => number) | null} */
    this.storm = null; // cuánto dentro de una tormenta, 0..1 (lo pone main.js: world/storms.js)
    this.STORM_WIND = 0.75; // en el centro de una tormenta el viento sopla esto más (BALANCE.STORM.WIND)
    this.ox = 0;
    this.oy = 0;
    this.GUST_SCALE = 1300; // tamaño de las rachas pequeñas (unidades de mundo)
    this.ZONE_SCALE = 3200; // tamaño de las zonas de viento (al cruzarlas, el viento cambia)
  }

  update(dt) {
    this.t += dt;
    // con el tiempo la dirección general rola muy despacio (máx. ~1°/s, normalmente mucho menos)
    const turn = (Noise.n1(this.t * 0.008, this.seed) - 0.5) * 2;
    this.dir = MathX.wrap(this.dir + turn * 0.018 * dt);
    // la fuerza general sube y baja muy despacio (ciclos de varios minutos)
    const g = Noise.n1(this.t * 0.006 + 100, this.seed + 3);
    this.base = 0.35 + 0.65 * MathX.clamp((g - 0.12) / 0.76, 0, 1);
    // las rachas pequeñas viajan con el viento, sin prisa
    const sp = 8 + 30 * this.base;
    this.ox += Math.cos(this.dir) * sp * dt;
    this.oy -= Math.sin(this.dir) * sp * dt;
  }

  // viento local en un punto del mundo (x a la derecha, y hacia abajo)
  sample(x, y) {
    // zona del mar (fija en el mundo): marca la fuerza y la dirección de esa región
    const zx = x / this.ZONE_SCALE,
      zy = y / this.ZONE_SCALE;
    const zoneS = MathX.clamp((Noise.fbm(zx, zy, this.seed + 5) - 0.2) / 0.6, 0, 1);
    const zoneDir = (Noise.fbm(zx + 30, zy, this.seed + 31) - 0.5) * 2.4; // ± ~70°
    // rachas pequeñas
    const fx = (x - this.ox) / this.GUST_SCALE,
      fy = (y - this.oy) / this.GUST_SCALE;
    const gust = Noise.fbm(fx, fy, this.seed + 11); // ~0.15..0.85
    let s = MathX.clamp(this.base * (0.12 + 1.05 * zoneS) * (0.8 + 0.5 * gust), 0, 1);
    if (this.shelter) s *= this.shelter(x, y); // cerca de la costa sopla más flojo
    const dev = (Noise.fbm(fx * 0.7 + 50, fy * 0.7, this.seed + 21) - 0.5) * 0.4; // ± ~10°
    let dir = this.dir + zoneDir + dev;
    const f = this.storm ? this.storm(x, y) : 0;
    if (f > 0) {
      s += f * this.STORM_WIND; // en una tormenta: más fuerte (hasta ~1,7) y cambiando de dirección
      dir += f * 0.7 * Math.sin(this.t * 0.6 + x * 0.002);
    }
    return { dir, s, vx: Math.cos(dir) * s, vy: -Math.sin(dir) * s };
  }

  static label(s) {
    if (s < 0.1) return 'Calma';
    if (s < 0.3) return 'Brisa suave';
    if (s < 0.5) return 'Brisa';
    if (s < 0.7) return 'Viento fresco';
    if (s < 0.87) return 'Viento fuerte';
    return 'Temporal';
  }

  // nombre de la dirección DE la que viene el viento
  static fromName(dir) {
    const names = ['E', 'NE', 'N', 'NO', 'O', 'SO', 'S', 'SE'];
    const a = MathX.wrap(dir + Math.PI);
    return names[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
  }
}
