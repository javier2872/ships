// Ruido suave (value noise) con semilla: base del viento y de las formas de las islas.
const Noise = (() => {
  function hash(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const smooth = t => t * t * (3 - 2 * t);
  function n2(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    const u = smooth(xf), v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // varias octavas: rachas grandes con detalle pequeño
  const fbm = (x, y, s) => n2(x, y, s) * 0.6 + n2(x * 2.1, y * 2.1, s + 7) * 0.3 + n2(x * 4.3, y * 4.3, s + 13) * 0.1;
  const n1 = (t, s) => n2(t, 0.5, s);
  // generador pseudoaleatorio reproducible
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  return { n2, fbm, n1, rng };
})();

const MathX = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  wrap: a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; },   // (-π, π]
  smoothstep: (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); },
  approach: (v, target, dt, tau) => v + (target - v) * (1 - Math.exp(-dt / tau)),
};
