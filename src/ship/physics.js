// Física del barco: rumbo, velocidad según el viento (con inercia), deriva, vela y balanceo.
import { BALANCE as B } from '../game/balance.js';
import { MathX } from '../core/math.js';

export class Ship {
  static BASE = 55 * B.SEA_K; // velocidad con viento de través o en calma (unidades/s; SEA_K en balance.js)
  static KNOT = 11 * B.SEA_K; // u/s por nudo (de verdad: 11 u/s, pero los barcos van SEA_K veces más rápido)
  static MIN_FACTOR = 0; // con viento máximo en contra el barco se para (0 = parado, 0.25 = avanza a remo)
  static IDLE_TIME = 3; // segundos sin tocar el timón antes de dejarse llevar por el viento
  static FURLED_MAX_DRIFT = 1.1; // deriva máxima con la vela arriada y temporal (≈ 0,1 nudos)

  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.h = 0;
    this.desired = 0;
    this.v = 0;
    this.sailUp = true;
    this.yard = 0;
    this.fill = 0;
    this.bsign = 1;
    this.luff = 0;
    this.flap = 0;
    this.reef = 1;
    this.heel = 0;
    this.rollOsc = 0;
    this.pitchOsc = 0;
    this.bobZ = 0;
    this.t = 0;
    this.factor = 1;
    this.rel = 0;
    /** @type {{ dir: number, s: number, vx: number, vy: number }} */
    this.wind = { dir: 0, s: 0, vx: 0, vy: 0 };
    this.sternTrail = 0;
    this.idle = 0;
    this.adrift = 0;
    this.dvx = 0;
    this.dvy = 0;
    this.groundSpeed = 0;
    this.rowK = 0;
    this.rowDir = 1;
    this.rowPhase = 0;
    this.rowMode = 0;
    this.oars = 12;
    this.strokeT = Infinity; // remos (los pone main.js según los marineros) y tiempo desde la última palada
    this.strokeLen = B.STROKE_S; // lo que dura la palada actual (según el ritmo)
    this.pace = 1; // velocidad a remo según el ritmo (×0,6..×1,4)
    /** @type {number[]} */
    this.taps = []; // hora de los últimos toques de «Remar»
    this.energy = 1; // fuerza de los remeros: 1 descansados .. 0 agotados
    /** @type {{ x: number, y: number, h: number } | null} */
    this.mapPos = null; // lo pone main.js: de viaje con el capitán, dónde se dibuja en los mapas
    this.crewMul = 1; // lo pone main.js: con la moral de los marineros baja, reman más despacio
    this.speedMul = 1; // lo pone main.js: arrecifes, bajos de arena y casco dañado frenan el barco
    this.len = 1; // lo pone main.js: largo del barco según su nivel (1 = 120 u); los choques lo usan
    /** @type {{ escudos?: boolean, pieles?: boolean, plomo?: boolean }} */
    this.gear = {}; // lo pone main.js: defensas que se dibujan (escudos, pieles, plomo)
    this.burning = false; // lo pone main.js: tu barco arde (flechas de fuego de los piratas)
    this.hullPct = 100; // lo pone main.js: vida del casco (cuanto más baja, más roto se ve)
    /** @type {any} lo pone main.js: lo que devuelve Hull.step (zona, roce, daño); lo leen las pruebas */
    this.hazard = null;
    this.whirl = 0; // cuánto dentro de un remolino, 0..1 (world/whirlpools.js)
    this.current = 0; // cuánto te arrastra una corriente traicionera, 0..1 (world/currents.js)
    this.storm = 0; // cuánto dentro de una tormenta, 0..1 (world/storms.js, lo pone main.js)
    this.exhausted = false; // agotados: no reman hasta recuperar ROW_EXHAUSTED_RESUME
    this.mode = 'sail';
    /** @type {any} */
    this.berth = null;
    /** @type {any} */
    this.port = null;
    this.stage = 0;
    this.stow = 0;
  }

  get fwd() {
    return [Math.cos(this.h), -Math.sin(this.h)];
  } // en el mundo (y hacia abajo)

  update(dt, wind) {
    this.t += dt;
    const w = wind.sample(this.x, this.y);
    this.wind = w;
    this.rest(dt);
    if (this.mode !== 'sail') {
      this.maneuver(dt, w);
      return;
    }
    this.driftWithWind(dt, w);
    const furled = this.helm(dt);
    // ángulo del viento respecto a la proa: 0 = de popa (a favor), ±π = de proa (en contra)
    const rel = MathX.wrap(w.dir - this.h),
      c = Math.cos(rel);
    this.rel = rel;
    const sailEff = this.trimSail(dt, w, rel, c);
    this.updateSpeed(dt, w, { rel, c, sailEff, furled });
    this.move(dt, w, sailEff);
    this.sway(dt, w, rel, c);
  }

  // sin nadie al timón el barco se deja llevar: va girando hasta tener el viento por la popa
  // (solo con la vela izada: con la vela recogida el viento no lo orienta)
  driftWithWind(dt, w) {
    const { clamp, wrap, smoothstep } = MathX;
    this.idle += dt;
    this.adrift = this.sailUp ? smoothstep(Ship.IDLE_TIME, Ship.IDLE_TIME + 3, this.idle) : 0;
    if (this.adrift > 0) {
      const toWind = wrap(w.dir - this.desired);
      this.desired = wrap(this.desired + clamp(toWind, -1, 1) * 0.25 * this.adrift * dt);
    }
  }

  // timón: gira hacia el rumbo deseado; gobierna mejor cuanto más rápido va.
  // Con la vela arriada se vira a remo: una banda rema hacia delante y la otra cía.
  // Devuelve si la vela está arriada.
  helm(dt) {
    const { clamp, wrap, approach } = MathX;
    const dh = wrap(this.desired - this.h);
    const furled = this.reef < 0.55;
    const turning = Math.abs(dh) > 0.03;
    this.strokeT += dt;
    if (this.sailUp) this.strokeT = Infinity; // al izar la vela se deja de remar
    // con la vela izada los remeros recogen los remos a lo largo de la borda; al arriarla los sacan
    this.stow = approach(this.stow, this.sailUp ? 1 : 0, dt, B.OARS_STOW_TAU);
    if (this.stroking) {
      // palada del jugador: todos los remos a la vez
      this.rowK = approach(this.rowK, 1, dt, 0.15);
      this.rowPhase = this.strokeT / this.strokeLen;
    } else {
      this.rowK = approach(this.rowK, furled && turning ? 1 : 0, dt, 0.35);
      this.rowPhase = (this.rowPhase + dt * 0.85) % 1; // virando a remo: una palada cada ~1,2 s
    }
    if (turning) this.rowDir = Math.sign(dh);
    let turnRate = furled ? 0.32 * this.rowK : B.SAIL_TURN_MIN + (B.SAIL_TURN_MAX - B.SAIL_TURN_MIN) * clamp(this.v / Ship.BASE, 0, 1);
    if (this.rowing) turnRate = Math.max(turnRate, B.ROW_TURN); // remando se gobierna mejor
    this.h = wrap(this.h + clamp(dh, -turnRate * dt, turnRate * dt));
    return furled;
  }

  // ángulo al que quiere ir la verga con el viento a `rel` de la proa (hacia dónde sopla): la mitad,
  // hasta YARD_MAX. Con el viento casi de proa se queda en la banda de la verga actual `yard`
  static yardFor(rel, yard = 0) {
    const r = Math.PI - Math.abs(rel) < B.YARD_HOLD && yard ? Math.sign(yard) * Math.abs(rel) : rel;
    return MathX.clamp(r / 2, -B.YARD_MAX, B.YARD_MAX);
  }
  // vela izada o arriada (se recoge poco a poco), verga y forma de la vela. Devuelve cuánto
  // empuja la vela (0 arriada .. 1 izada)
  trimSail(dt, w, rel, c) {
    const { clamp, smoothstep, approach } = MathX;
    const reefTo = this.sailUp ? 1 : 0.12;
    this.reef = approach(this.reef, reefTo, dt, 1.2);
    if (Math.abs(this.reef - reefTo) < 1e-3) this.reef = reefTo; // del todo: arriada no empuja nada (antes quedaban décimas de milésima)
    const sailEff = (this.reef - 0.12) / 0.88;
    // la verga se gira la mitad del ángulo del viento (máx. ±60°), sin saltos de banda
    const yardT = this.sailUp ? Ship.yardFor(rel, this.yard) : 0;
    this.yard += clamp(yardT - this.yard, -B.YARD_RATE * dt, B.YARD_RATE * dt);
    // forma de la vela: se hincha a favor, cuelga en calma, flamea en contra
    const into = Math.cos(rel - this.yard);
    const against = smoothstep(-0.15, -0.6, c);
    this.luff = approach(this.luff, w.s * against * sailEff, dt, 0.8);
    this.fill = approach(this.fill, w.s * Math.abs(into) * (1 - against) * sailEff, dt, 1.2);
    if (Math.abs(into) > 0.08) this.bsign = Math.sign(into);
    this.flap += dt * (5 + 12 * w.s);
    return sailEff;
  }

  // empuje de la vela (×0..×2) con viento de fuerza s y c = cos(ángulo entre viento y proa). Una
  // vela cuadra no ciñe: con el viento por la proa (los 60° de cada lado) empuja hasta
  // 1 + SAIL_HEAD_K veces menos, así que con viento fuerte de proa remar es más rápido
  static sailFactor(s, c) {
    const head = 1 + B.SAIL_HEAD_K * MathX.smoothstep(-0.5, -1, c);
    return Math.max(Ship.MIN_FACTOR, 1 + s * c * (c < 0 ? head : 1));
  }

  // velocidad: x0 (viento máximo en contra) ... x2 (viento máximo a favor), sin cambios bruscos
  updateSpeed(dt, w, { rel, c, sailEff, furled }) {
    this.factor = Ship.sailFactor(w.s, c);
    const sailTarget = Ship.BASE * this.factor * sailEff;
    const rowTarget = this.stroking ? this.rowSpeed(w.s, rel) * this.pace * this.strength * this.crewMul : 0; // remos, ritmo, cansancio y moral
    const target = Math.max(sailTarget, rowTarget) * this.speedMul; // arrecife, bajo o casco dañado: más lento
    const glide = furled && this.strokeT < this.strokeLen + 8; // acaba de remar: se desliza por inercia
    let tau = 2.5;
    if (target > this.v) tau = rowTarget > sailTarget ? B.ROW_ACCEL_TAU : 4.0;
    else if (glide) tau = B.ROW_GLIDE_TAU;
    this.v = MathX.approach(this.v, target, dt, tau);
    if (target === 0 && this.v < 0.5) this.v = 0; // casi parado: se detiene del todo (0,0 nudos)
  }

  // avance + deriva por el viento
  move(dt, w, sailEff) {
    const { smoothstep, approach } = MathX;
    const [fx, fy] = this.fwd;
    const along = w.vx * fx + w.vy * fy;
    const px = w.vx - along * fx,
      py = w.vy - along * fy;
    const leeway = (12 + 18 * this.adrift) * sailEff; // deriva lateral con la vela izada
    // con la vela arriada el barco se queda quieto; solo con viento fuerte/temporal deriva muy despacio
    // remando no hay deriva: los remeros mantienen el rumbo
    const furledDrift = this.rowing ? 0 : Ship.FURLED_MAX_DRIFT * smoothstep(0.7, 1.0, w.s) * (1 - sailEff);
    const wl = Math.hypot(w.vx, w.vy) || 1;
    this.dvx = approach(this.dvx, px * leeway + (w.vx / wl) * furledDrift, dt, 2.5);
    this.dvy = approach(this.dvy, py * leeway + (w.vy / wl) * furledDrift, dt, 2.5);
    // sin vela ni deriva: quieto (furledDrift es exactamente 0 con viento flojo: smoothstep)
    if (leeway < 0.05 && furledDrift < 1e-9 && Math.hypot(this.dvx, this.dvy) < 0.3) {
      this.dvx = 0;
      this.dvy = 0;
    }
    const gvx = fx * this.v + this.dvx,
      gvy = fy * this.v + this.dvy;
    this.x += gvx * dt;
    this.y += gvy * dt;
    this.groundSpeed = Math.hypot(gvx, gvy); // velocidad real (la que muestra la brújula)
  }

  // movimiento del barco: escora con viento de través, cabeceo con viento de proa, oleaje
  sway(dt, w, rel, c) {
    this.heel = MathX.approach(this.heel, -Math.sin(rel) * 0.22 * this.fill, dt, 1.5);
    const sea = 0.3 + 0.7 * w.s;
    this.rollOsc = (0.012 + 0.05 * w.s * Math.abs(Math.sin(rel))) * Math.sin(this.t * 1.3);
    this.pitchOsc = (0.008 + (0.05 * w.s * (1 - c)) / 2) * Math.sin(this.t * 1.75 + 0.6);
    this.bobZ = sea * 1.6 * Math.sin(this.t * 1.9);
  }

  steer(heading) {
    if (this.mode !== 'sail') return;
    this.desired = heading;
    this.idle = 0;
  }

  // ---------------------------------------------------------------- remar (una palada por toque)
  // Solo navegando y con la vela arriada. Cada toque es una palada (también a mitad de la anterior);
  // el ritmo de los últimos toques marca la velocidad (pace) y lo que dura cada palada (strokeLen).
  get canRow() {
    return this.mode === 'sail' && !this.sailUp;
  }
  get stroking() {
    return this.strokeT < this.strokeLen;
  }
  // lo que rinden los remeros según su cansancio (agotados, la mitad)
  get strength() {
    return B.ROW_TIRED_MIN + (1 - B.ROW_TIRED_MIN) * this.energy;
  }
  // los remeros recuperan fuerzas: un poco mientras reman (descanso activo) y más sin tocar «Remar»;
  // agotados no vuelven a remar hasta recuperar ROW_EXHAUSTED_RESUME
  rest(dt) {
    const rate = this.strokeT > B.ROW_REST_DELAY ? B.ROW_RECOVER : B.ROW_ACTIVE_RECOVER;
    this.energy = Math.min(1, this.energy + rate * dt);
    if (this.exhausted && this.energy >= B.ROW_EXHAUSTED_RESUME) this.exhausted = false;
  }
  // remando hace poco: el barco es más manejable
  get rowing() {
    return this.strokeT < B.ROW_TURN_S;
  }
  stroke() {
    if (!this.canRow || this.exhausted || this.strokeT < B.STROKE_MIN_GAP) return false;
    const last = this.taps[this.taps.length - 1];
    if (last === undefined || this.t - last > B.ROW_RESET_S) this.taps = [];
    this.taps.push(this.t);
    if (this.taps.length > 4) this.taps.shift();
    const n = this.taps.length;
    const gap = n > 1 ? (this.taps[n - 1] - this.taps[0]) / (n - 1) : B.STROKE_S; // tiempo medio entre toques
    this.pace = Ship.paceFor(gap);
    this.energy = Math.max(0, this.energy - B.ROW_TIRE * this.pace ** 2); // cada palada cansa, mucho más si es rápida
    if (this.energy <= 0) this.exhausted = true; // agotados: dejan de remar hasta recuperarse
    this.strokeLen = MathX.clamp(gap, B.STROKE_FAST_S, B.STROKE_S);
    this.strokeT = 0;
    this.idle = 0;
    return true;
  }
  // velocidad según el ritmo (s entre toques): ×1,4 rápido (≤ 0,5 s), ×1 normal (1,2 s), ×0,6 lento (≥ 2 s)
  static paceFor(gap) {
    if (gap <= B.STROKE_S) {
      const k = MathX.clamp((B.STROKE_S - gap) / (B.STROKE_S - B.STROKE_FAST_S), 0, 1);
      return 1 + (B.ROW_PACE_MAX - 1) * k;
    }
    const k = MathX.clamp((gap - B.STROKE_S) / (B.STROKE_SLOW_S - B.STROKE_S), 0, 1);
    return 1 - (1 - B.ROW_PACE_MIN) * k;
  }
  // velocidad a remo (u/s) con los remos que lleva y el viento: de proa frena, de popa ayuda
  rowSpeed(windS = this.wind.s, rel = this.rel || 0) {
    return Ship.rowSpeedFor(this.oars, windS, rel);
  }
  // …con `oars` remos (también la de los piratas, world/pirates.js)
  static rowSpeedFor(oars, windS, rel) {
    const kn = B.ROW_MAX_KN * Math.pow(Math.max(0, oars) / B.ROW_REF_OARS, B.ROW_CREW_EXP);
    return kn * Ship.KNOT * (1 + B.ROW_WIND_K * windS * Math.cos(rel)); // nudos → u/s
  }

  // ---------------------------------------------------------------- atracar / zarpar
  // Elige el amarradero libre más cercano del puerto y empieza la maniobra a remo.
  // route(x, y, h, B): puntos del camino hasta el amarradero B que bordea la tierra
  // (Land.dockRoute, world/land/routes.js); sin él, curva directa. free: los amarraderos que no
  // ocupan otros barcos de tu flota (si están todos ocupados, el más cercano: ellos pasan a la rada).
  dock(city, route = null, free = city.berths) {
    if (this.mode !== 'sail' || !city.berths || !city.berths.length) return false;
    this.berth = (free && free.length ? free : city.berths).reduce((a, b) =>
      Math.hypot(b.ax - this.x, b.ay - this.y) < Math.hypot(a.ax - this.x, a.ay - this.y) ? b : a,
    );
    this.port = city;
    this.mode = 'docking';
    this.sailUp = false;
    this.strokeT = Infinity;
    this.path = Ship.measure(route ? route(this.x, this.y, this.h, this.berth) : Ship.directPts(this.x, this.y, this.h, this.berth));
    this.ps = 0;
    return true;
  }
  undock() {
    if (this.mode !== 'docked') return false;
    const berth = this.berth;
    this.path = Ship.linePath(berth.x, berth.y, berth.ax, berth.ay); // sale marcha atrás por el mismo carril
    this.ps = 0;
    this.v = 0;
    this.mode = 'undocking';
    return true;
  }

  // trayectoria directa (sin mirar la costa): curva suave hasta la entrada del muelle (A) y recta pegada al muelle
  static directPts(x, y, h, berth) {
    const pts = [],
      fx = Math.cos(h),
      fy = -Math.sin(h);
    const d = Math.hypot(berth.ax - x, berth.ay - y),
      k0 = Math.min(90, d * 0.35),
      k1 = Math.min(160, d * 0.45);
    const P0 = [x, y],
      P1 = [x + fx * k0, y + fy * k0],
      P2 = [berth.ax - berth.ux * k1, berth.ay - berth.uy * k1],
      P3 = [berth.ax, berth.ay];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40,
        u = 1 - t;
      pts.push([0, 1].map(j => u * u * u * P0[j] + 3 * u * u * t * P1[j] + 3 * u * t * t * P2[j] + t * t * t * P3[j]));
    }
    for (let i = 1; i <= 20; i++) pts.push([berth.ax + ((berth.x - berth.ax) * i) / 20, berth.ay + ((berth.y - berth.ay) * i) / 20]);
    return pts;
  }
  static linePath(x0, y0, x1, y1) {
    const pts = [];
    for (let i = 0; i <= 20; i++) pts.push([x0 + ((x1 - x0) * i) / 20, y0 + ((y1 - y0) * i) / 20]);
    return Ship.measure(pts);
  }
  static measure(pts) {
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, len, total: len[len.length - 1] };
  }
  static pathAt(P, s) {
    // posición y dirección a la distancia s
    let i = 1;
    while (i < P.len.length - 1 && P.len[i] < s) i++;
    const a = P.pts[i - 1],
      b = P.pts[i],
      seg = P.len[i] - P.len[i - 1] || 1,
      t = MathX.clamp((s - P.len[i - 1]) / seg, 0, 1);
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  }

  maneuver(dt, w) {
    const { approach } = MathX;
    const berth = this.berth,
      moving = this.mode === 'docking' || this.mode === 'undocking';
    if (!berth || (moving && !this.path)) {
      // sin amarradero o sin trayectoria: vuelve a navegar
      Object.assign(this, { mode: 'sail', berth: null, path: null, v: 0, desired: this.h });
      return;
    }
    // vela recogida y quieta
    this.reef = approach(this.reef, 0.12, dt, 1.0);
    this.yard = approach(this.yard, this.mode === 'docked' ? 1.4 : 0, dt, 1.0); // atracado: verga a lo largo del barco
    this.fill = approach(this.fill, 0, dt, 0.8);
    this.luff = approach(this.luff, 0, dt, 0.8);
    const row = moving ? this.followPath(dt, berth) : this.holdBerth(dt, berth);
    this.dvx = this.dvy = 0;
    this.groundSpeed = Math.abs(this.v);
    // atracado: los remeros recogen los remos a lo largo de la borda
    this.stow = approach(this.stow, this.mode === 'docked' ? 1 : 0, dt, 0.6);
    // remos: todos reman a la vez (adelante) o cían (atrás)
    this.rowK = approach(this.rowK, row ? 1 : 0, dt, 0.35);
    if (row) this.rowMode = row;
    this.rowPhase = (this.rowPhase + dt * 0.85) % 1;
    // balanceo suave en puerto
    this.heel = approach(this.heel, 0, dt, 1.5);
    this.rollOsc = 0.01 * Math.sin(this.t * 1.3);
    this.pitchOsc = 0.006 * Math.sin(this.t * 1.75 + 0.6);
    this.bobZ = (0.4 + 0.6 * w.s) * Math.sin(this.t * 1.9);
    this.adrift = 0;
  }

  // atracado: se queda en su amarradero, paralelo al muelle (no rema)
  holdBerth(dt, berth) {
    const { clamp, wrap, approach } = MathX;
    this.x = approach(this.x, berth.x, dt, 0.6);
    this.y = approach(this.y, berth.y, dt, 0.6);
    this.h = wrap(this.h + clamp(wrap(berth.h - this.h), -0.5 * dt, 0.5 * dt));
    this.v = 0;
    return 0;
  }
  // atracando o zarpando: recorre la trayectoria a remo (frena al llegar). Devuelve 1 si rema
  // hacia delante (atracar) o -1 si cía (zarpar, con la proa hacia tierra)
  followPath(dt, berth) {
    const { clamp, wrap, approach } = MathX;
    const P = this.path,
      left = P.total - this.ps,
      docking = this.mode === 'docking';
    const target = clamp(left * 0.43 * B.SEA_K, 5.2, (docking ? 61 : 34) * B.SEA_K);
    this.v = approach(Math.abs(this.v), target, dt, 0.8);
    this.ps = Math.min(P.total, this.ps + this.v * dt);
    const q = Ship.pathAt(P, this.ps);
    this.x = q.x;
    this.y = q.y;
    this.h = wrap(this.h + clamp(wrap((docking ? q.h : berth.h) - this.h), -1.2 * dt, 1.2 * dt));
    if (left < 1) {
      if (docking) {
        this.mode = 'docked';
        this.v = 0;
      } else Object.assign(this, { mode: 'sail', v: 0, desired: this.h, idle: 0, berth: null });
    }
    return docking ? 1 : -1;
  }

  // amarras hacia el muelle (en coordenadas relativas al barco), solo atracado
  moorLines() {
    if (this.mode !== 'docked' || !this.berth) return null;
    const berth = this.berth,
      portX = -Math.sin(this.h),
      portY = -Math.cos(this.h);
    const side = -berth.nx * portX + -berth.ny * portY > 0 ? 1 : -1; // banda que da al muelle
    return { side, pts: berth.rings.map(([x, y]) => [x - this.x, y - this.y]) };
  }

  renderState() {
    return {
      h: this.h,
      heel: this.heel + this.rollOsc + Ship.listFor(this.hullPct), // muy dañado, escora (hace agua)
      pitch: this.pitchOsc,
      bob: this.bobZ,
      yard: this.yard,
      fill: this.fill,
      bsign: this.bsign,
      luff: this.luff,
      flap: this.flap,
      reef: this.reef,
      speed01: MathX.clamp(this.v / (Ship.BASE * 2), 0, 1),
      rowK: this.rowK,
      rowDir: this.rowDir,
      rowPhase: this.rowPhase,
      rowMode: this.mode === 'sail' ? (this.stroking ? 1 : 0) : this.rowMode,
      moor: this.moorLines(),
      stow: this.stow,
      oars: this.oars,
      len: this.len, // largo del barco según su nivel (lo pone main.js)
      horse: true, // roda con cabeza de caballo (los piratas no la llevan)
      fire: this.burning ? 3 : 0, // ardiendo por las flechas de fuego de los piratas (lo pone main.js)
      fireT: performance.now() / 1000,
      shields: this.gear.escudos, // defensas que se ven (lo pone main.js)
      hides: this.gear.pieles,
      lead: this.gear.plomo,
      dmg1: this.hullPct < 75, // daños que se ven (model3d.js): manchas y rozaduras, vela con un desgarrón
      dmg2: this.hullPct < 50, // boquetes, borda partida y vela rota
      dmg3: this.hullPct < 25, // boquetes grandes, vela en jirones y marineros achicando agua
    };
  }
  // escora por el agua que entra: nada hasta 50 de casco, ~4° por debajo y ~7,5° por debajo de 25
  static listFor(hull) {
    return hull < 25 ? 0.13 : hull < 50 ? 0.07 : 0;
  }
}
