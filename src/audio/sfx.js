// Efectos y ambiente del juego, sintetizados al momento con Web Audio (sin ficheros), por el canal
// de efectos de Music (music.js):
//   ambiente  olas (más con viento), viento, crujir de la madera en el mar; en el puerto, gaviotas,
//             gente hablando y martillazos del astillero
//   ciudad    el bullicio del mercado: mucha gente, vendedores que pregonan, monedas, cacharros de
//             barro, el yunque del herrero y algún burro; en la taberna (Bajos fondos), copas,
//             risas y dados
//   remar     cada palada: chapoteo de los remos y el chirrido del escálamo; si remas tú, además el
//             golpe del tambor del cómitre y el «¡ho!» de los remeros
//   batalla   flechas que silban (las de fuego, con un rugido) y se clavan en la madera, lanzas,
//             espadas que chocan en el abordaje y gritos, el golpe del espolón, los garfios, cortar
//             los cabos, el fuego que crepita y el barco que se hunde
// main.js llama a scene() cada fotograma (dónde estás y qué pasa) y a los demás cuando ocurren.
const rnd = (a, b) => a + (b - a) * Math.random();
// los dos formantes (Hz) de las vocales a, e, i, o, u: con ellos un zumbido suena a voz
const VOWELS = [
  [800, 1200],
  [500, 1800],
  [300, 2300],
  [480, 850],
  [320, 800],
];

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
    this.chatter = this.loop('bandpass', 1150, 1.6); // muchas voces a la vez (en la ciudad)
    this.swell = 1; // la ola que viene (0,4..1,3)
    this.murmur = 1; // cuánto habla la gente del puerto ahora
    this.timers = { swell: 0, murmur: 0, gull: rnd(1, 4), hammer: rnd(2, 5), creak: rnd(2, 6), sword: 0, crackle: 0, shout: 0, param: 0 };
    this.cityT = { call: 1, coins: 2, clink: 1.5, anvil: 3, donkey: rnd(8, 20), laugh: 2, dice: 5 }; // la ciudad y la taberna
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
  // s: { port 0..1 (cuánto se oye el puerto), city (dentro de la ciudad), tavern (en los Bajos
  // fondos), wind 0..1, speed 0..1,5, burning, fight }
  scene(dt, s) {
    if (!this.m.live) return;
    const T = this.timers,
      t = this.now;
    for (const k in T) T[k] -= dt;
    const sea = (1 - 0.7 * s.port) * (s.city ? 0.15 : 1); // dentro de la ciudad el mar se oye lejos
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
      this.levels(s, sea);
    }
    this.events(s, t, sea);
    if (s.city) this.cityEvents(s, dt, t);
  }
  // el volumen de cada sonido de fondo (olas, espuma, viento, gente)
  levels(s, sea) {
    const W = 0.3 + s.wind,
      far = s.city ? 0.4 : 1, // dentro de la ciudad el mar se oye lejos
      talk = this.murmur || 1;
    this.set(this.waves, 0.07 * W * this.swell * (sea + 0.35 * s.port) * far, 1.2);
    this.set(this.wash, 0.018 * W * this.swell * (0.5 + 0.6 * Math.min(1, s.speed)) * sea, 0.8);
    this.set(this.wind, 0.035 * s.wind * s.wind * sea, 1.5);
    this.set(this.crowd, (0.03 * s.port + (s.city ? 0.05 : 0) + (s.fight ? 0.05 : 0)) * talk, 0.12);
    this.set(this.chatter, s.city ? (s.tavern ? 0.022 : 0.03) * talk : 0, 0.1);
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

  // ---------------------------------------------------------------- la ciudad y la taberna
  cityEvents(s, dt, t) {
    const C = this.cityT;
    for (const k in C) C[k] -= dt;
    if (C.call <= 0) {
      C.call = rnd(1.2, 3.5); // un vendedor pregona (o, en la taberna, alguien habla alto)
      this.cry(t, rnd(150, 260));
    }
    if (s.tavern) {
      this.tavernEvents(C, t);
      return;
    }
    if (C.coins <= 0) {
      C.coins = rnd(2.5, 6);
      this.coins(t);
    }
    if (C.clink <= 0) {
      C.clink = rnd(1.5, 5);
      this.clink(t, rnd(1700, 2600));
    }
    if (C.anvil <= 0) {
      C.anvil = rnd(3, 7);
      [0, 0.42].forEach(d => this.clang(t + d, 0.35));
    }
    if (C.donkey <= 0) {
      C.donkey = rnd(15, 35);
      this.donkey(t);
    }
  }
  tavernEvents(C, t) {
    if (C.clink <= 0) {
      C.clink = rnd(0.8, 2.5); // copas que chocan
      this.clink(t, rnd(2400, 3400));
      if (Math.random() < 0.5) this.clink(t + 0.05, rnd(2400, 3400));
    }
    if (C.laugh <= 0) {
      C.laugh = rnd(2.5, 6);
      this.laugh(t);
    }
    if (C.dice <= 0) {
      C.dice = rnd(5, 11);
      for (let i = 0; i < 5; i++) this.knock(t + i * rnd(0.05, 0.09), 0.25);
    }
  }
  // un pregón: dos o tres sílabas con su vocal y su tono, como «¡aceite de oliva!»
  cry(t, f) {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const up = i === n - 1 ? 1.25 : rnd(0.9, 1.1); // la última sube
      this.voice(t + i * rnd(0.14, 0.2), f * up, 0.035, rnd(0.12, 0.2), VOWELS[Math.floor(Math.random() * VOWELS.length)]);
    }
  }
  // monedas que tintinean
  coins(t) {
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const at = t + i * rnd(0.03, 0.07);
      this.m.osc('sine', rnd(3200, 6200), at, 0.2, this.env(at, 0.025, 0.001, rnd(0.08, 0.16)));
    }
  }
  // cacharro de barro o copa que choca
  clink(t, f) {
    this.m.osc('sine', f, t, 0.2, this.env(t, 0.03, 0.001, 0.12));
    this.m.osc('sine', f * 2.4, t, 0.12, this.env(t, 0.012, 0.001, 0.06));
  }
  // un burro: «¡hiii-aaa!» dos veces
  donkey(t) {
    for (let i = 0; i < 2; i++) {
      this.voice(t + i * 0.7, 520, 0.03, 0.3, VOWELS[2]);
      this.voice(t + i * 0.7 + 0.32, 190, 0.035, 0.32, VOWELS[0]);
    }
  }
  // risas: «¡ja, ja, ja!» que bajan
  laugh(t) {
    const n = 4 + Math.floor(Math.random() * 3),
      f = rnd(180, 260);
    for (let i = 0; i < n; i++) this.voice(t + i * 0.13, f * (1 - i * 0.05), 0.04, 0.09, VOWELS[0]);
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
  // una voz corta («¡ho!»): un zumbido por los dos formantes de una vocal (por defecto, la o)
  voice(t, f, vel, dur = 0.18, vowel = VOWELS[3]) {
    const g = this.env(t, vel, 0.03, dur),
      a = this.m.filter('bandpass', vowel[0], 4, g),
      b = this.m.filter('bandpass', vowel[1], 5, g);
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
  // trueno de una tormenta (world/storms.js): un estallido y un retumbar grave que se apaga;
  // k 0..1 = lo cerca que cae el rayo
  thunder(k = 1) {
    const t = this.now;
    const f = this.m.filter('lowpass', 900 + 900 * k, 0.6, this.env(t, 0.32 * k + 0.08, 0.01, 2.6));
    f.frequency.exponentialRampToValueAtTime(120, t + 2.4);
    this.m.noiseBurst(t, 2.8, f);
    const o = this.m.osc('sine', 48, t, 2.2, this.env(t, 0.18 * k, 0.05, 2));
    o.frequency.exponentialRampToValueAtTime(30, t + 2);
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
