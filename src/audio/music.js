// El sonido del juego, hecho al momento con Web Audio (sin ficheros). Music es el motor: crea el
// contexto de audio con el primer toque (el navegador no deja sonar antes), lo calla en segundo plano
// y con el botón de la lira, y toca la música que le dicta el compositor (composer.js): la melodía
// del aulós, la lira rasgueada, un bajo de lira grave y el tof (pandero). Los efectos y el ambiente
// (olas, gaviotas, remos, flechas, espadas…) los toca Sfx (sfx.js) por el mismo motor.
import { PIECES, bar, barSeconds, stepSeconds, hz } from './composer.js';
import { Sfx } from './sfx.js';
import { Voice } from './voice.js';
import { PREFS } from '../core/prefs.js';

const KEY = PREFS.sound; // '0' = sonido apagado (core/prefs.js)
const VOLUME = 1; // volumen general
const MUSIC_VOL = 0.75; // la música, un poco por debajo de los efectos
const FX_VOL = 1;
const AHEAD = 0.35; // segundos que se programan por delante
const TICK_MS = 60; // cada cuánto se programa
const PIECE_BARS = 32; // compases que dura una pieza antes de pasar a la siguiente del mismo ambiente

export class Music {
  constructor(storage = null) {
    this.storage = storage;
    let off = false;
    try {
      off = !!storage && storage.getItem(KEY) === '0';
    } catch {
      off = false;
    }
    this.enabled = !off;
    this.mood = 'sea'; // el que suena
    this.want = 'sea'; // el que toca (cambia al empezar el siguiente compás)
    this.piece = 0; // la pieza que suena de ese ambiente (composer.js PIECES)
    /** @type {Record<string, number>} la última pieza que sonó de cada ambiente, para turnarlas */
    this.lastPiece = {};
    /** @type {any} AudioContext (o, para grabar una muestra, uno sin altavoz) */
    this.ctx = null;
    /** @type {any} */
    this.master = null;
    /** @type {any} la música */
    this.bus = null;
    /** @type {any} los efectos y el ambiente */
    this.fxBus = null;
    /** @type {any} */
    this.noise = null;
    /** @type {Sfx | null} */
    this.fx = null;
    this.nextT = 0; // hora (del audio) del próximo compás
    this.barN = 0;
    this.played = 0; // notas tocadas (para las pruebas)
    this.seed = 1 + Math.floor(Math.random() * 1e6);
    /** @type {any} */
    this.timer = null;
    this.hidden = false; // juego en segundo plano
    this.voice = new Voice(this); // la voz de los personajes (voice.js)
  }

  // ---------------------------------------------------------------- encender, apagar, ambiente
  // con el primer toque del jugador (antes el navegador no deja sonar)
  unlock() {
    if (!this.enabled) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !this.hidden) this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AC) return;
    this.start(new AC());
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }
  // monta los canales sobre un contexto (también uno sin altavoz, para grabar una muestra)
  start(ctx, destination = ctx.destination) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = VOLUME;
    this.master.connect(destination);
    this.bus = ctx.createGain();
    this.bus.gain.value = MUSIC_VOL;
    this.bus.connect(this.master);
    this.fxBus = ctx.createGain();
    this.fxBus.gain.value = FX_VOL;
    this.fxBus.connect(this.master);
    this.noise = this.makeNoise();
    this.fx = new Sfx(this);
    this.nextT = ctx.currentTime + 0.1;
  }
  toggle() {
    this.enabled = !this.enabled;
    try {
      if (this.storage) this.storage.setItem(KEY, this.enabled ? '1' : '0');
    } catch {
      // sin almacenamiento: no se recuerda
    }
    if (!this.enabled) {
      this.voice.stop();
      if (this.ctx) this.ctx.suspend();
    } else if (this.ctx) {
      this.nextT = this.ctx.currentTime + 0.1;
      this.ctx.resume();
    } else this.unlock();
    return this.enabled;
  }
  // con el juego en segundo plano se calla
  pause(hidden) {
    this.hidden = hidden;
    if (hidden) this.voice.stop();
    if (!this.ctx || !this.enabled) return;
    if (hidden) this.ctx.suspend();
    else this.ctx.resume();
  }
  // 'sea' | 'port' | 'city' | 'tavern' | 'battle' (cambia al empezar el siguiente compás)
  setMood(mood) {
    if (PIECES[mood]) this.want = mood;
  }
  // la pieza que suena ahora: { mood, piece, name }
  get playing() {
    const list = PIECES[this.mood];
    return { mood: this.mood, piece: this.piece, name: list[this.piece % list.length].name };
  }
  // pasa a otra pieza: la siguiente del ambiente que toca (las piezas se van turnando)
  nextPiece() {
    const n = PIECES[this.want].length,
      last = this.lastPiece[this.want];
    this.mood = this.want;
    this.piece = last === undefined ? Math.floor(Math.random() * n) : (last + 1) % n;
    this.lastPiece[this.mood] = this.piece;
    this.barN = 0;
  }
  // ¿se puede sonar ahora? (para los efectos)
  get live() {
    return !!this.ctx && this.enabled && this.ctx.state === 'running';
  }

  // ---------------------------------------------------------------- programar los compases
  tick() {
    const ctx = this.ctx;
    if (!this.live) return;
    if (this.nextT < ctx.currentTime) this.nextT = ctx.currentTime + 0.05; // tras una pausa, sin amontonar
    while (this.nextT < ctx.currentTime + AHEAD) {
      if (this.want !== this.mood || this.barN >= PIECE_BARS) this.nextPiece();
      const step = stepSeconds(this.mood, this.piece);
      for (const n of bar(this.mood, this.barN, this.seed, this.piece)) this.play(n, this.nextT + n.step * step, n.len * step);
      this.nextT += barSeconds(this.mood, this.piece);
      this.barN++;
    }
  }
  play(n, t, len) {
    this.played++;
    if (n.inst === 'dum') this.dum(t, n.vel);
    else if (n.inst === 'tek') this.tek(t, n.vel);
    else if (n.inst === 'lyre')
      this.lyre(t + (n.k || 0) * 0.028, hz(n.midi), n.vel); // rasgueo: cuerda a cuerda
    else if (n.inst === 'bass') this.bass(t, hz(n.midi), n.vel);
    else this.aulos(t, hz(n.midi), len, n.vel);
  }

  // ---------------------------------------------------------------- piezas comunes (también para sfx.js)
  // envolvente: sube en a segundos hasta peak y baja hasta casi nada en d segundos → nodo de ganancia
  env(t, peak, a, d, out = this.bus) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(out);
    return g;
  }
  osc(type, f, t, dur, out) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }
  filter(type, f, q, out) {
    const b = this.ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.connect(out);
    return b;
  }
  // ruido (de un búfer común) por un filtro: soplos, chapoteos, golpes
  noiseBurst(t, dur, filt) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.connect(filt);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return src;
  }
  makeNoise() {
    const ctx = this.ctx,
      buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // ---------------------------------------------------------------- instrumentos
  // tof, golpe grave: un tono que cae de 130 a 60 Hz
  dum(t, vel, out = this.bus) {
    const o = this.osc('sine', 130, t, 0.35, this.env(t, 0.55 * vel, 0.004, 0.28, out));
    o.frequency.exponentialRampToValueAtTime(60, t + 0.1);
  }
  // tof, golpe agudo en el borde: un chasquido de ruido
  tek(t, vel) {
    this.noiseBurst(t, 0.08, this.filter('bandpass', 3400, 1.2, this.env(t, 0.22 * vel, 0.002, 0.06)));
  }
  // lira: cuerda punteada, brillante, que se apaga sola
  lyre(t, f, vel) {
    const g = this.env(t, 0.09 * vel, 0.003, 1.1);
    this.osc('triangle', f, t, 1.2, g);
    this.partial(g, 0.35, f * 2, t, 0.8);
    this.partial(g, 0.12, f * 3, t, 0.5);
  }
  // un armónico (onda pura) con su volumen
  partial(out, gain, f, t, dur) {
    const h = this.ctx.createGain();
    h.gain.value = gain;
    h.connect(out);
    this.osc('sine', f, t, dur, h);
  }
  // bajo: lira grave, redonda
  bass(t, f, vel) {
    const g = this.env(t, 0.16 * vel, 0.005, 0.7);
    this.osc('triangle', f, t, 0.8, g);
    this.partial(g, 0.5, f / 2, t, 0.6);
  }
  // aulós: lengüeta doble, alegre y nasal, con vibrato
  aulos(t, f, len, vel) {
    const ctx = this.ctx,
      g = ctx.createGain(),
      end = t + Math.max(0.1, len * 0.92);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05 * vel, t + 0.025);
    g.gain.setValueAtTime(0.05 * vel, end - 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.05);
    g.connect(this.bus);
    const bp = this.filter('bandpass', 1900, 0.8, g);
    const a = this.osc('sawtooth', f, t, end - t + 0.1, bp),
      b = this.osc('triangle', f * 2.002, t, end - t + 0.1, bp);
    const lfo = ctx.createOscillator(),
      depth = ctx.createGain();
    lfo.frequency.value = 6;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.005, t + 0.15);
    lfo.connect(depth);
    depth.connect(a.frequency);
    depth.connect(b.frequency);
    lfo.start(t);
    lfo.stop(end + 0.1);
  }
}
