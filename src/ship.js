// Física del barco: rumbo, velocidad según el viento (con inercia), deriva, vela y balanceo.
class Ship {
  static BASE = 55;        // velocidad con viento de través o en calma (unidades/s)
  static MIN_FACTOR = 0;   // con viento máximo en contra el barco se para (0 = parado, 0.25 = avanza a remo)
  static IDLE_TIME = 3;
  static FURLED_MAX_DRIFT = 1.1;   // deriva máxima con la vela arriada y temporal (≈ 0,1 nudos)    // segundos sin tocar el timón antes de dejarse llevar por el viento

  constructor(x, y) {
    Object.assign(this, {
      x, y, h: 0, desired: 0, v: 0, sailUp: true,
      yard: 0, fill: 0, bsign: 1, luff: 0, flap: 0, reef: 1,
      heel: 0, rollOsc: 0, pitchOsc: 0, bobZ: 0, t: 0, factor: 1, rel: 0,
      wind: { dir: 0, s: 0, vx: 0, vy: 0 }, sternTrail: 0, idle: 0, adrift: 0, dvx: 0, dvy: 0, groundSpeed: 0, rowK: 0, rowDir: 1, rowPhase: 0,
    });
  }

  get fwd() { return [Math.cos(this.h), -Math.sin(this.h)]; }   // en el mundo (y hacia abajo)

  update(dt, wind) {
    const { clamp, wrap, smoothstep, approach } = MathX;
    this.t += dt;
    const w = wind.sample(this.x, this.y);
    this.wind = w;

    // sin nadie al timón el barco se deja llevar: va girando hasta tener el viento por la popa
    // (solo con la vela izada: con la vela recogida el viento no lo orienta)
    this.idle += dt;
    this.adrift = this.sailUp ? smoothstep(Ship.IDLE_TIME, Ship.IDLE_TIME + 3, this.idle) : 0;
    if (this.adrift > 0) {
      const toWind = wrap(w.dir - this.desired);
      this.desired = wrap(this.desired + clamp(toWind, -1, 1) * 0.25 * this.adrift * dt);
    }

    // timón: gira hacia el rumbo deseado; gobierna mejor cuanto más rápido va
    // con la vela arriada se vira a remo: una banda rema hacia delante y la otra cía
    const dh = wrap(this.desired - this.h);
    const furled = this.reef < 0.55;
    const turning = Math.abs(dh) > 0.03;
    this.rowK = approach(this.rowK, furled && turning ? 1 : 0, dt, 0.35);
    if (turning) this.rowDir = Math.sign(dh);
    this.rowPhase = (this.rowPhase + dt * 0.85) % 1;          // una palada cada ~1,2 s
    const turnRate = furled ? 0.32 * this.rowK : 0.3 + 0.8 * clamp(this.v / Ship.BASE, 0, 1);
    this.h = wrap(this.h + clamp(dh, -turnRate * dt, turnRate * dt));

    // ángulo del viento respecto a la proa: 0 = de popa (a favor), ±π = de proa (en contra)
    const rel = wrap(w.dir - this.h), c = Math.cos(rel);
    this.rel = rel;

    // vela izada o arriada (se recoge poco a poco)
    this.reef = approach(this.reef, this.sailUp ? 1 : 0.12, dt, 1.2);
    const sailEff = (this.reef - 0.12) / 0.88;

    // la verga se orienta para recibir el viento lo más de lleno posible (máx. ±60°)
    let n = rel;
    if (n > Math.PI / 2) n -= Math.PI;
    if (n < -Math.PI / 2) n += Math.PI;
    const yardT = this.sailUp ? clamp(n, -1.05, 1.05) : 0;
    this.yard += clamp(yardT - this.yard, -0.6 * dt, 0.6 * dt);

    // forma de la vela: se hincha a favor, cuelga en calma, flamea en contra
    const into = Math.cos(rel - this.yard);
    const against = smoothstep(-0.15, -0.6, c);
    this.luff = approach(this.luff, w.s * against * sailEff, dt, 0.8);
    this.fill = approach(this.fill, w.s * Math.abs(into) * (1 - against) * sailEff, dt, 1.2);
    if (Math.abs(into) > 0.08) this.bsign = Math.sign(into);
    this.flap += dt * (5 + 12 * w.s);

    // velocidad: x0 (viento máximo en contra) ... x2 (viento máximo a favor), sin cambios bruscos
    this.factor = Math.max(Ship.MIN_FACTOR, 1 + w.s * c);
    const target = Ship.BASE * this.factor * sailEff;
    this.v = approach(this.v, target, dt, target > this.v ? 4.0 : 2.5);

    // avance + deriva por el viento
    const [fx, fy] = this.fwd;
    const along = w.vx * fx + w.vy * fy;
    const px = w.vx - along * fx, py = w.vy - along * fy;
    const leeway = (12 + 18 * this.adrift) * sailEff;   // deriva lateral con la vela izada
    // con la vela arriada el barco se queda quieto; solo con viento fuerte/temporal deriva muy despacio
    const furledDrift = Ship.FURLED_MAX_DRIFT * smoothstep(0.7, 1.0, w.s) * (1 - sailEff);
    const wl = Math.hypot(w.vx, w.vy) || 1;
    this.dvx = approach(this.dvx, px * leeway + w.vx / wl * furledDrift, dt, 2.5);
    this.dvy = approach(this.dvy, py * leeway + w.vy / wl * furledDrift, dt, 2.5);
    const gvx = fx * this.v + this.dvx, gvy = fy * this.v + this.dvy;
    this.x += gvx * dt;
    this.y += gvy * dt;
    this.groundSpeed = Math.hypot(gvx, gvy);            // velocidad real (la que muestra la brújula)

    // movimiento del barco: escora con viento de través, cabeceo con viento de proa, oleaje
    this.heel = approach(this.heel, -Math.sin(rel) * 0.22 * this.fill, dt, 1.5);
    const sea = 0.3 + 0.7 * w.s;
    this.rollOsc = (0.012 + 0.05 * w.s * Math.abs(Math.sin(rel))) * Math.sin(this.t * 1.3);
    this.pitchOsc = (0.008 + 0.05 * w.s * (1 - c) / 2) * Math.sin(this.t * 1.75 + 0.6);
    this.bobZ = sea * 1.6 * Math.sin(this.t * 1.9);
  }

  steer(heading) { this.desired = heading; this.idle = 0; }

  renderState() {
    return {
      h: this.h, heel: this.heel + this.rollOsc, pitch: this.pitchOsc, bob: this.bobZ,
      yard: this.yard, fill: this.fill, bsign: this.bsign, luff: this.luff, flap: this.flap, reef: this.reef,
      speed01: MathX.clamp(this.v / (Ship.BASE * 2), 0, 1),
      rowK: this.rowK, rowDir: this.rowDir, rowPhase: this.rowPhase,
    };
  }
}
