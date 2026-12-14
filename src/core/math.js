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
  // el elemento de `list` más cercano a (x, y), a menos de `max` → { item, d } (item null si no hay);
  // `at(o)` da su posición [x, y]
  nearest(list, x, y, at = o => [o.x, o.y], max = Infinity) {
    let item = null,
      d = max;
    for (const o of list) {
      const [ox, oy] = at(o),
        k = Math.hypot(ox - x, oy - y);
      if (k < d) [item, d] = [o, k];
    }
    return { item, d };
  },
  // ¿está (x, y) dentro del polígono pts [[x, y], …]? (regla par-impar)
  pip(x, y, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x1, y1] = pts[i],
        [x2, y2] = pts[j];
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) c = !c;
    }
    return c;
  },
};
