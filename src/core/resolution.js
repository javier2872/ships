// Resolución adaptable del lienzo del mar: si el juego va lento (pocos fotogramas por segundo),
// pinta con menos píxeles (devicePixelRatio más bajo) y, si va sobrado un buen rato, vuelve a
// subirla. Pintar a doble resolución cuesta unas 3 veces más que a la normal, y en un móvil flojo
// es lo que más pesa. Solo es lógica (sin DOM): main.js le pasa el tiempo entre fotogramas y, si
// cambia `dpr`, redimensiona el lienzo. Lo prueban tests/unit/perf.test.mjs.

export class Resolution {
  // max: la resolución del móvil (devicePixelRatio, como mucho 2)
  constructor(max) {
    this.max = Math.max(1, Math.min(2, max || 1));
    /** @type {number[]} escalones de mayor a menor (sin repetir y nunca por encima de max) */
    this.levels = [...new Set([this.max, 1.5, 1.25, 1].filter(d => d <= this.max))];
    this.level = 0; // índice en levels: se empieza con la mejor
    this.winMs = 0; // tiempo y fotogramas de la ventana de medida actual
    this.frames = 0;
    this.goodMs = 0; // tiempo seguido yendo sobrado
    this.waitMs = 0; // tras bajar por haber subido demasiado pronto, espera antes de volver a probar
    this.backoff = Resolution.RETRY_MS;
    this.raisedAt = -1; // nivel desde el que se subió la última vez (para saber si fue mal)
  }
  get dpr() {
    return this.levels[this.level];
  }
  // un fotograma de dt ms. Devuelve true si la resolución ha cambiado
  frame(dt) {
    if (!(dt > 0) || dt > Resolution.SKIP_MS) return false; // pestaña en segundo plano o pausa: no cuenta
    this.winMs += dt;
    this.frames++;
    this.waitMs = Math.max(0, this.waitMs - dt);
    if (this.winMs < Resolution.WINDOW_MS) return false;
    const fps = (1000 * this.frames) / this.winMs;
    this.winMs = 0;
    this.frames = 0;
    if (fps < Resolution.LOW_FPS) return this.lower();
    if (fps >= Resolution.HIGH_FPS) return this.maybeRaise(Resolution.WINDOW_MS);
    this.goodMs = 0;
    return false;
  }
  lower() {
    this.goodMs = 0;
    if (this.raisedAt === this.level) {
      // acababa de subir y no aguanta: se vuelve atrás y se espera más antes de reintentarlo
      this.waitMs = this.backoff;
      this.backoff = Math.min(this.backoff * 2, Resolution.RETRY_MAX_MS);
    }
    this.raisedAt = -1;
    if (this.level >= this.levels.length - 1) return false;
    this.level++;
    return true;
  }
  // 10 s sobrado en un escalón: aguanta (si se acababa de subir, se olvida el castigo) y se prueba el siguiente
  maybeRaise(ms) {
    this.goodMs += ms;
    if (this.goodMs < Resolution.RAISE_AFTER_MS) return false;
    this.goodMs = 0;
    if (this.raisedAt === this.level) this.backoff = Resolution.RETRY_MS; // la última subida salió bien
    this.raisedAt = -1;
    if (this.level === 0 || this.waitMs > 0) return false;
    this.level--;
    this.raisedAt = this.level;
    return true;
  }
}
Resolution.WINDOW_MS = 2000; // se mide la media de fps cada 2 s
Resolution.LOW_FPS = 40; // por debajo, se baja un escalón
Resolution.HIGH_FPS = 56; // por encima (casi 60) …
Resolution.RAISE_AFTER_MS = 10000; // … durante 10 s seguidos, se prueba a subir uno
Resolution.RETRY_MS = 30000; // si al subir vuelve a ir lento, no se reintenta en 30 s (y luego 60, 120…)
Resolution.RETRY_MAX_MS = 240000;
Resolution.SKIP_MS = 250; // fotogramas de más de 0,25 s (segundo plano) no cuentan
