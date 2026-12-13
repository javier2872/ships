// Medidor de rendimiento: cronometra cada parte del fotograma (partida, barco, piratas, mar,
// dibujo, interfaz) y guarda los últimos tiempos. Con tres toques seguidos en la brújula se
// enciende o se apaga un panel pequeño arriba a la izquierda con los fps, los ms de cálculo por
// fotograma (mediana y el 5 % peor), la parte que más tarda y la resolución con que se pinta.
// Se recuerda encendido o apagado (localStorage). Lo leen también las pruebas
// (window.__demo.perf.stats()).

const N = 240; // fotogramas que se recuerdan (~4 s a 60 fps)

export class PerfMeter {
  constructor() {
    /** @type {Object<string, Float32Array>} ms de cada parte en los últimos N fotogramas */
    this.parts = {};
    this.total = new Float32Array(N); // ms de cálculo de cada fotograma (todas las partes)
    this.gaps = new Float32Array(N); // ms entre fotogramas (de ahí salen los fps)
    this.i = 0; // posición en el anillo
    this.count = 0;
    this.t0 = 0;
    this.lastMark = 0;
    this.lastFrame = 0;
    /** @type {HTMLElement | null} */
    this.el = null;
    this.shownAt = 0;
    this.dpr = 1; // lo pone main.js
  }
  // empieza un fotograma (now = performance.now())
  begin(now) {
    if (this.lastFrame) this.gaps[this.i] = now - this.lastFrame;
    this.lastFrame = now;
    this.t0 = this.lastMark = now;
  }
  // termina la parte `name` (cuenta desde la marca anterior)
  mark(name) {
    const now = performance.now();
    (this.parts[name] || (this.parts[name] = new Float32Array(N)))[this.i] = now - this.lastMark;
    this.lastMark = now;
  }
  end() {
    this.total[this.i] = performance.now() - this.t0;
    this.i = (this.i + 1) % N;
    this.count = Math.min(N, this.count + 1);
    if (this.el && this.lastFrame - this.shownAt > 500) this.show();
  }
  // resumen: fps, ms de cálculo (mediana y percentil 95) y ms de cada parte (mediana y p95)
  stats() {
    const n = this.count;
    const pct = (a, q) => {
      const s = Array.from(a.subarray(0, n)).sort((x, y) => x - y);
      return n ? s[Math.min(n - 1, Math.floor(q * n))] : 0;
    };
    const gaps = Array.from(this.gaps.subarray(0, n)).filter(g => g > 0 && g < 250);
    const mean = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
    const parts = {};
    for (const [k, a] of Object.entries(this.parts)) parts[k] = { p50: pct(a, 0.5), p95: pct(a, 0.95) };
    return { frames: n, fps: mean ? 1000 / mean : 0, p50: pct(this.total, 0.5), p95: pct(this.total, 0.95), parts, dpr: this.dpr };
  }

  // ---------------------------------------------------------------- panel
  // tres toques seguidos (en menos de 0,8 s) en `target` encienden o apagan el panel
  attach(target) {
    let taps = [];
    target.addEventListener('pointerdown', () => {
      const now = performance.now();
      taps = taps.filter(t => now - t < 800).concat(now);
      if (taps.length >= 3) {
        taps = [];
        this.toggle();
      }
    });
    if (readFlag()) this.toggle();
  }
  toggle() {
    if (this.el) {
      this.el.remove();
      this.el = null;
    } else {
      this.el = document.createElement('div');
      this.el.id = 'perf';
      document.body.appendChild(this.el);
      this.show();
    }
    saveFlag(!!this.el);
  }
  show() {
    this.shownAt = this.lastFrame;
    const s = this.stats();
    const worst = Object.entries(s.parts).sort((a, b) => b[1].p95 - a[1].p95)[0];
    const f = x => x.toFixed(1).replace('.', ',');
    this.el.textContent =
      `${Math.round(s.fps)} fps · cálculo ${f(s.p50)} ms (peor ${f(s.p95)})` +
      (worst ? ` · ${worst[0]} ${f(worst[1].p95)}` : '') +
      ` · ${f(s.dpr)}×`;
    this.el.classList.toggle('slow', s.fps > 0 && s.fps < 40);
  }
}

const KEY = 'ships.fps';
function readFlag() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
function saveFlag(on) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* sin almacenamiento: no se recuerda */
  }
}
