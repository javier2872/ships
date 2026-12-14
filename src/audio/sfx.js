// Efectos y ambiente del juego, sintetizados al momento con Web Audio (sin ficheros), por el canal
// de efectos de Music (music.js):
//   ambiente  olas (más con viento), viento, crujir de la madera en el mar; en el puerto, gaviotas,
//             gente hablando y martillazos del astillero
//   remar     cada palada: chapoteo de los remos y el chirrido del escálamo; si remas tú, además el
//             golpe del tambor del cómitre y el «¡ho!» de los remeros
//   batalla   flechas que silban (las de fuego, con un rugido) y se clavan en la madera, lanzas,
//             espadas que chocan en el abordaje y gritos, el golpe del espolón, los garfios, cortar
//             los cabos, el fuego que crepita y el barco que se hunde
// main.js llama a scene() cada fotograma (dónde estás y qué pasa) y a los demás cuando ocurren.
const rnd = (a, b) => a + (b - a) * Math.random();

export class Sfx {
  constructor(m) {
    this.m = m; // Music: contexto, canales y piezas (env, osc, filter, noiseBurst)
    this.ctx = m.ctx;
    this.out = m.fxBus;
    // ambiente continuo: ruido por un filtro y una ganancia que va cambiando
    this.waves = this.loop('lowpass', 520, 0.6);
    this.wash = this.loop('bandpass', 1400, 0.5); // espuma y chapoteo de las olas
    this.wind = this.loop('bandpass', 900, 0.4);
    this.crowd = this.loop('bandpass', 650, 1.1);
    this.swell = 1; // la ola que viene (0,4..1,3)
    this.murmur = 1; // cuánto habla la gente del puerto ahora
    this.timers = { swell: 0, murmur: 0, gull: rnd(1, 4), hammer: rnd(2, 5), creak: rnd(2, 6), sword: 0, crackle: 0, shout: 0, param: 0 };
    this.count = 0; // sonidos tocados (para las pruebas)
  }
  loop(type, f, q) {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.connect(this.out);
    const src = this.ctx.createBufferSource();
    src.buffer = this.m.noise;
    src.loop = true;
    src.connect(this.m.filter(type, f, q, g));
    src.start(this.ctx.currentTime, Math.random() * 1.5);
    return g;
  }
  get now() {
    return this.ctx.currentTime;
  }
  env(t, peak, a, d) {
    this.count++;
    return this.m.env(t, peak, a, d, this.out);
  }

  // ---------------------------------------------------------------- ambiente
  // s: { port 0..1 (cuánto se oye el puerto), wind 0..1, speed 0..1,5, burning, fight }
  scene(dt, s) {
    if (!this.m.live) return;
    const T = this.timers,
      t = this.now;
    for (const k in T) T[k] -= dt;
    const sea = 1 - 0.7 * s.port;
    if (T.swell <= 0) {
      T.swell = rnd(3, 6); // cada pocos segundos llega una ola más grande o más pequeña
      this.swell = rnd(0.45, 1.3);
    }
    if (T.murmur <= 0) {
      T.murmur = rnd(0.15, 0.4); // la gente habla a ratos
      this.murmur = rnd(0.5, 1.3);
    }
    if (T.param <= 0) {
      T.param = 0.2;
      const W = 0.3 + s.wind;
      this.set(this.waves, 0.07 * W * this.swell * (sea + 0.35 * s.port), 1.2);
      this.set(this.wash, 0.018 * W * this.swell * (0.5 + 0.6 * Math.min(1, s.speed)) * sea, 0.8);
      this.set(this.wind, 0.035 * s.wind * s.wind * sea, 1.5);
      this.set(this.crowd, (0.03 * s.port + (s.fight ? 0.05 : 0)) * (this.murmur || 1), 0.12);
    }
    this.events(s, t, sea);
  }
  set(g, v, tau) {
    g.gain.setTargetAtTime(v, this.now, tau);
  }
  // sonidos sueltos del ambiente: gaviotas y martillos en el puerto, crujidos en el mar, espadas y
  // gritos en el abordaje, chasquidos del fuego
  events(s, t, sea) {
    this.placeEvents(s, t, sea);
    this.battleEvents(s, t);
  }
  placeEvents(s, t, sea) {
    const T = this.timers;
    if (T.gull <= 0) {
      T.gull = rnd(2.5, 7) / Math.max(0.3, s.port + 0.15);
      if (s.port > 0.25 || Math.random() < 0.15) this.gull(t, s.port);
    }
    if (T.hammer <= 0) {
      T.hammer = rnd(2, 6);
      if (s.port > 0.5) this.hammer(t);
    }
    if (T.creak <= 0) {
      T.creak = rnd(2.5, 7);
      if (sea > 0.4) this.creak(t, 0.5 + 0.5 * Math.min(1, s.wind + s.speed * 0.5));
    }
  }
  battleEvents(s, t) {
    const T = this.timers;
    if (s.fight && T.sword <= 0) {
      T.sword = rnd(0.12, 0.45);
      this.clang(t, rnd(0.5, 1));
    }
    if (s.fight && T.shout <= 0) {
      T.shout = rnd(0.6, 1.6);
      this.shout(t);
    }
    if (s.burning && T.crackle <= 0) {
      T.crackle = rnd(0.03, 0.12);
      this.crackle(t);
    }
  }
  // gaviota: dos o tres graznidos que suben y bajan
  gull(t, k) {
    const n = 2 + Math.floor(Math.random() * 2),
      f0 = rnd(1300, 1700);
    for (let i = 0; i < n; i++) {
      const at = t + i * rnd(0.22, 0.32),
        o = this.m.osc('triangle', f0, at, 0.3, this.m.filter('bandpass', 2200, 1.5, this.env(at, 0.05 * (0.4 + k), 0.02, 0.22)));
      o.frequency.linearRampToValueAtTime(f0 * 1.55, at + 0.07);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.1, at + 0.24);
    }
  }
  // martillazos en el astillero: dos o tres golpes de madera
  hammer(t) {
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) this.knock(t + i * rnd(0.3, 0.45), 0.6);
  }
  knock(t, vel) {
    this.m.noiseBurst(t, 0.06, this.m.filter('bandpass', 1700, 2, this.env(t, 0.07 * vel, 0.001, 0.05)));
    this.m.osc('sine', 360, t, 0.08, this.env(t, 0.05 * vel, 0.001, 0.06));
  }
  // la madera del barco cruje
  creak(t, k) {
    const f = rnd(85, 150),
      o = this.m.osc('sawtooth', f, t, 0.6, this.m.filter('bandpass', rnd(450, 700), 9, this.env(t, 0.035 * k, 0.18, 0.35)));
    o.frequency.linearRampToValueAtTime(f * rnd(1.1, 1.3), t + 0.45);
  }
  // el fuego: chasquidos
  crackle(t) {
    this.m.noiseBurst(t, 0.03, this.m.filter('bandpass', rnd(1500, 3500), 1, this.env(t, rnd(0.03, 0.08), 0.001, 0.015)));
  }

  // ---------------------------------------------------------------- remar
  // una palada: chapoteo de los remos (varios, casi a la vez) y el escálamo; si remas tú, también el
  // tambor del cómitre y el «¡ho!» de los remeros
  stroke(player = true, oars = 12) {
    if (!this.m.live) return;
    const t = this.now,
      n = Math.min(5, 2 + Math.floor(oars / 5));
    for (let i = 0; i < n; i++) {
      const at = t + 0.07 + i * 0.025 + rnd(0, 0.03);
      this.m.noiseBurst(at, 0.35, this.m.filter('bandpass', rnd(700, 1300), 0.9, this.env(at, rnd(0.07, 0.11), 0.02, 0.28)));
    }
    const o = this.m.osc('sawtooth', 240, t, 0.15, this.m.filter('bandpass', 1000, 7, this.env(t, 0.02, 0.01, 0.1)));
    o.frequency.linearRampToValueAtTime(190, t + 0.12);
    if (!player) return;
    this.m.dum(t, 0.9, this.out);
    this.count++;
    this.voice(t + 0.02, rnd(125, 150), 0.07);
  }
  // una voz corta («¡ho!»): un zumbido por dos formantes de la vocal o
  voice(t, f, vel, dur = 0.18) {
    const g = this.env(t, vel, 0.03, dur),
      a = this.m.filter('bandpass', 480, 4, g),
      b = this.m.filter('bandpass', 850, 5, g);
    const o = this.m.osc('sawtooth', f, t, dur + 0.05, a);
    o.connect(b);
    o.frequency.linearRampToValueAtTime(f * 0.85, t + dur);
  }
  // gritos de la pelea: varias voces a la vez
  shout(t) {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.voice(t + rnd(0, 0.25), rnd(150, 230), 0.05, rnd(0.2, 0.35));
  }

  // ---------------------------------------------------------------- batalla
  // una andanada en vuelo (pirates.shots): flechas que silban (las de fuego con un rugido) o lanzas
  volley(shot) {
    if (!this.m.live) return;
    const t = this.now,
      n = shot.spear ? 2 : Math.min(5, 1 + Math.ceil((shot.n || 3) / 2));
    for (let i = 0; i < n; i++) this.whoosh(t + rnd(0, 0.18), shot.spear);
    if (shot.fire) this.m.noiseBurst(t, 0.6, this.m.filter('lowpass', 700, 0.7, this.env(t, 0.06, 0.08, 0.5)));
    this.thuds(n, t + (shot.dur || 0.9) * 0.9); // al llegar, se clavan
  }
  whoosh(t, heavy) {
    const f = this.m.filter('bandpass', heavy ? 1600 : 3600, heavy ? 2 : 3.5, this.env(t, heavy ? 0.08 : 0.06, 0.06, heavy ? 0.4 : 0.3));
    f.frequency.exponentialRampToValueAtTime(heavy ? 450 : 900, t + (heavy ? 0.45 : 0.35));
    this.m.noiseBurst(t, 0.5, f);
  }
  // golpes de punta en la madera
  thuds(n, t) {
    for (let i = 0; i < Math.min(5, n); i++) {
      const at = t + rnd(0, 0.2);
      this.m.noiseBurst(at, 0.06, this.m.filter('lowpass', 1300, 0.8, this.env(at, 0.12, 0.002, 0.05)));
      const o = this.m.osc('sine', 210, at, 0.12, this.env(at, 0.09, 0.002, 0.09));
      o.frequency.exponentialRampToValueAtTime(95, at + 0.08);
    }
  }
  // espadas que chocan: un golpe metálico con armónicos que no casan (bronce)
  clang(t, vel) {
    const f = rnd(520, 950);
    [1, 2.76, 5.4, 8.93].forEach((k, i) =>
      this.m.osc('sine', f * k, t, 0.5, this.env(t, (0.05 * vel) / (1 + i * 0.7), 0.001, rnd(0.2, 0.45))),
    );
    this.m.noiseBurst(t, 0.03, this.m.filter('highpass', 4000, 0.7, this.env(t, 0.05 * vel, 0.001, 0.02)));
  }
  // los sucesos de la batalla (los eventos de world/pirates.js)
  event(e) {
    if (!this.m.live) return;
    const t = this.now;
    if (e.type === 'ram') this.ram(t, e.glance ? 0.4 : 1);
    else if (e.type === 'board')
      [0, 0.12, 0.3].forEach(d => this.clang(t + d, 0.6)); // garfios
    else if (e.type === 'cut')
      [0, 0.25].forEach(d => this.knock(t + d, 1.2)); // hachazos
    else if (e.type === 'sunk' || e.type === 'destroyed') this.sink(t);
    else if (e.type === 'oars') [0, 0.08, 0.17, 0.3].forEach(d => this.knock(t + d, 1));
  }
  // el espolón: un golpe grave y la madera que se astilla
  ram(t, k) {
    const o = this.m.osc('sine', 75, t, 0.9, this.env(t, 0.4 * k, 0.005, 0.8));
    o.frequency.exponentialRampToValueAtTime(32, t + 0.6);
    this.m.noiseBurst(t, 0.6, this.m.filter('lowpass', 2600, 0.7, this.env(t, 0.25 * k, 0.003, 0.5)));
    for (let i = 0; i < 4; i++) this.knock(t + 0.05 + i * rnd(0.04, 0.09), 0.9 * k);
  }
  // un barco que se hunde: el agua que entra y burbujas
  sink(t) {
    const f = this.m.filter('lowpass', 1400, 0.7, this.env(t, 0.22, 0.1, 2.2));
    f.frequency.exponentialRampToValueAtTime(180, t + 2.2);
    this.m.noiseBurst(t, 2.5, f);
    for (let i = 0; i < 9; i++) {
      const at = t + 0.4 + rnd(0, 2),
        o = this.m.osc('sine', rnd(300, 600), at, 0.12, this.env(at, 0.04, 0.005, 0.08));
      o.frequency.exponentialRampToValueAtTime(rnd(800, 1400), at + 0.08);
    }
  }
}
