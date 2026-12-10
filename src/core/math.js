// Utilidades matemáticas: limitar, ángulos, transiciones suaves e inercia.
export const MathX = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  wrap: a => {
    a = (a + Math.PI) % (2 * Math.PI);
    if (a < 0) a += 2 * Math.PI;
    return a - Math.PI;
  }, // (-π, π]
  smoothstep: (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  },
  approach: (v, target, dt, tau) => v + (target - v) * (1 - Math.exp(-dt / tau)),
};
