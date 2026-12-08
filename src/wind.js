// Campo de viento: un viento general que cambia al azar poco a poco, más un mapa de rachas
// que varía en cada zona del mar y se desplaza con el propio viento.
// Ángulos en radianes: 0 = este (derecha), π/2 = norte (arriba). La dirección es HACIA dónde sopla.
class Wind {
  constructor(seed = (Math.random() * 1e6) | 0) {
    this.seed = seed;
    this.t = Math.random() * 1000;
    this.dir = Math.random() * Math.PI * 2;
    this.base = 0.5;        // fuerza general 0..1
    this.ox = 0; this.oy = 0;
    this.GUST_SCALE = 1300; // tamaño de las zonas de racha (unidades de mundo)
  }

  update(dt) {
    this.t += dt;
    // la dirección general rola despacio (máx. ~6°/s, normalmente mucho menos)
    const turn = (Noise.n1(this.t * 0.035, this.seed) - 0.5) * 2;
    this.dir = MathX.wrap(this.dir + turn * 0.1 * dt);
    // la fuerza general sube y baja al azar (ciclos de ~20-40 s), de calma a temporal
    const g = Noise.n1(this.t * 0.04 + 100, this.seed + 3);
    this.base = MathX.clamp((g - 0.12) / 0.76, 0, 1);
    // las rachas viajan con el viento
    const sp = 30 + 140 * this.base;
    this.ox += Math.cos(this.dir) * sp * dt;
    this.oy -= Math.sin(this.dir) * sp * dt;
  }

  // viento local en un punto del mundo (x a la derecha, y hacia abajo)
  sample(x, y) {
    const fx = (x - this.ox) / this.GUST_SCALE, fy = (y - this.oy) / this.GUST_SCALE;
    const gust = Noise.fbm(fx, fy, this.seed + 11);                 // ~0.15..0.85
    const s = MathX.clamp(this.base * (0.3 + 1.4 * gust), 0, 1);
    const dev = (Noise.fbm(fx * 0.7 + 50, fy * 0.7, this.seed + 21) - 0.5) * 1.1; // ± ~30°
    const dir = this.dir + dev;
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
