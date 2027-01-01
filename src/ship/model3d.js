// Modelo 3D del barco fenicio dibujado en tiempo real en un canvas con la misma cámara
// oblicua que tools/ship3d.py (48°). Permite rumbo continuo, escora, cabeceo y una vela
// que gira y se hincha según el viento.
// Coordenadas del barco: x = eslora (proa +x), y = manga (babor +y), z = altura (agua z = 0).
// La perspectiva (48°) está en core/view.js.
import { SE, CE } from '../core/view.js';

// eslint-disable-next-line complexity -- módulo entero dentro de una función (cuenta todos sus caminos)
export const ShipModel = (() => {
  const norm = v => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const LIGHT = norm([-0.45, -0.35, 0.82]);
  const NO_PAL = {};
  const CAM = [0, -CE, SE]; // hacia la cámara
  const L = 60,
    W = 17;
  const WOOD = [150, 98, 52],
    WOOD_IN = [190, 140, 88],
    DECK = [190, 145, 92],
    RED = [178, 50, 42];
  const CREAM = [241, 228, 200],
    SAILRED = [184, 56, 46],
    DARK = '#3e2410';
  const rgb = (c, k) => `rgb(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0})`;
  const halfW = x => {
    const t = Math.min(1, Math.abs(x) / L);
    return W * Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), 0.65);
  };
  const zg = x => 12 + 7 * Math.pow(Math.abs(x) / L, 3);
  // un punto pegado al costado (un poco por fuera, `out`) a la altura z: lo usan los daños y el ojo de proa
  const onHull = (x, side, z, out = 0.45) => {
    const t = Math.min(1, Math.max(0, z / (zg(x) - 3)));
    return [x, side * (halfW(x) * (0.78 + 0.18 * t) + out), z];
  };
  const MX = 4; // posición del mástil

  // ---------------------------------------------------------------- geometría estática
  const P = [],
    SUB = [];
  let TAG = null; // pieza que solo se dibuja si st[TAG] (cabeza de caballo, roda pirata, espolón)
  const poly = (p, c, o = {}) => P.push(Object.assign({ k: 'poly', p, c }, TAG ? { gear: TAG } : {}, o));
  const line = (a, b, col, w, o = {}) => P.push(Object.assign({ k: 'line', a, b, col, w }, TAG ? { gear: TAG } : {}, o));
  const polyline = (pts, col, w, o) => {
    for (let i = 0; i < pts.length - 1; i++) line(pts[i], pts[i + 1], col, w, o);
  };
  // eslint-disable-next-line max-params -- se llama cientos de veces por fotograma: sin objetos nuevos
  function disc(center, n, rx, ry, c, o = {}) {
    n = norm(n);
    const u = Math.abs(n[2]) < 0.95 ? norm(cross([0, 0, 1], n)) : [1, 0, 0];
    const v = cross(n, u),
      p = [];
    for (let i = 0; i < 16; i++) {
      const a = (2 * Math.PI * i) / 16;
      p.push([0, 1, 2].map(j => center[j] + u[j] * rx * Math.cos(a) + v[j] * ry * Math.sin(a)));
    }
    poly(
      p,
      c,
      Object.assign({ n, cull: true, stroke: DARK, sw: 0.6, dot: { p: center, r: o.dotR || rx * 0.28, col: o.dotCol || DARK } }, o),
    );
  }

  const xs = [];
  for (let i = 0; i <= 22; i++) xs.push(-L * Math.cos((Math.PI * i) / 22));
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i],
      b = xs[i + 1],
      wa = halfW(a),
      wb = halfW(b),
      ga = zg(a),
      gb = zg(b);
    for (const s of [1, -1]) {
      const top_a = [a, s * wa, ga],
        top_b = [b, s * wb, gb];
      const band_a = [a, s * wa * 0.96, ga - 3],
        band_b = [b, s * wb * 0.96, gb - 3];
      const bot_a = [a, s * wa * 0.78, 0],
        bot_b = [b, s * wb * 0.78, 0];
      const sub_a = [a, s * wa * 0.5, -6],
        sub_b = [b, s * wb * 0.5, -6];
      const dk_a = [a, s * wa * 0.88, ga - 3.2],
        dk_b = [b, s * wb * 0.88, gb - 3.2];
      const red = [band_a, band_b, top_b, top_a],
        wood = [bot_a, bot_b, band_b, band_a],
        inner = [top_a, top_b, dk_b, dk_a];
      const subq = [sub_a, sub_b, bot_b, bot_a];
      poly(s === 1 ? red.slice().reverse() : red, RED, { cull: true });
      poly(s === 1 ? [band_a, band_b, bot_b, bot_a] : wood, WOOD, { cull: true });
      poly(s === 1 ? inner : inner.slice().reverse(), WOOD_IN, { cull: true });
      line(top_a, top_b, '#5a3518', 1.4, { bias: -0.3 });
      // forro de plomo: la franja de planchas que asoma en la línea de flotación (solo si se compra)
      const LZ = 4.5, // alto de la franja de plomo sobre el agua
        lw = (w, g) => w * (0.78 + (0.18 * LZ) / (g - 3));
      const la = [a, s * lw(wa, ga), LZ],
        lb = [b, s * lw(wb, gb), LZ];
      const lead = [bot_a, bot_b, lb, la];
      poly(s === 1 ? lead.slice().reverse() : lead, [128, 134, 140], { cull: true, bias: -6, gear: 'lead', stroke: '#5c6268', sw: 0.4 });
      SUB.push({
        p: s === -1 ? subq : subq.slice().reverse(),
        foam: [
          [a, s * wa * 0.78, 0.2],
          [b, s * wb * 0.78, 0.2],
        ],
        wet: [
          [a, s * wa * 0.8, 1.2],
          [b, s * wb * 0.8, 1.2],
        ],
      });
    }
    poly(
      [
        [a, -wa * 0.88, ga - 3.2],
        [b, -wb * 0.88, gb - 3.2],
        [b, wb * 0.88, gb - 3.2],
        [a, wa * 0.88, ga - 3.2],
      ],
      DECK,
      { two: true, bias: 0.5 },
    );
    for (const f of [-0.55, -0.2, 0.2, 0.55]) line([a, f * wa, ga - 3.15], [b, f * wb, gb - 3.15], '#9c6c3c', 0.5, { bias: 0.2 });
  }
  for (let x = -36; x < 40; x += 12) {
    const w = halfW(x) * 0.86;
    line([x, -w, zg(x) - 2.6], [x, w, zg(x) - 2.6], '#7a4a22', 1.6, { bias: 0.1 });
  }
  // escudos
  let si = 0;
  for (let x = -40; x < 46; x += 9, si++)
    for (const s of [1, -1])
      disc([x, s * (halfW(x) + 0.4), zg(x) - 0.6], [0, s, 0.25], 3.1, 3.1, si % 2 === 0 ? [217, 180, 74] : [47, 95, 138], {
        bias: -0.6,
        gear: 'shields',
      });
  // pieles mojadas (contra el fuego): toldo de pieles cosidas a dos aguas sobre la cubierta, con
  // las costuras alternando el tono del cuero. Solo si se compran
  for (let x = -40; x < 42; x += 8) {
    const a = x,
      b = x + 8,
      ra = [a, 0, zg(a) + 3],
      rb = [b, 0, zg(b) + 3];
    for (const s of [1, -1]) {
      const ea = [a, s * halfW(a) * 0.86, zg(a) - 1.2],
        eb = [b, s * halfW(b) * 0.86, zg(b) - 1.2];
      poly([ra, rb, eb, ea], (x / 8) % 2 ? [128, 86, 50] : [112, 74, 42], {
        two: true,
        stroke: '#3a2410',
        sw: 0.6,
        bias: 0.2,
        gear: 'hides',
      });
    }
  }
  // ojos de proa: pegados al costado y mirando hacia donde mira el casco en ese punto (hacia fuera y
  // algo hacia delante, porque allí se estrecha), con el bias de los parches de daños para que no los
  // tape la madera (mejora 8 de Javier, 2027-01-01: antes desaparecían en algunos rumbos)
  const EYE_X = 49,
    EYE_Z = 4.8,
    slope = onHull(EYE_X + 0.5, 1, EYE_Z, 0)[1] - onHull(EYE_X - 0.5, 1, EYE_Z, 0)[1]; // cuánto se estrecha el costado ahí
  for (const s of [1, -1])
    disc(onHull(EYE_X, s, EYE_Z, 0.3), [-slope, s, 0.1], 3.2, 1.5, CREAM, { bias: -6.5, dotR: 0.8, dotCol: '#1a0f06' });
  // remos (se cortan con el agua al dibujar): tantos como remeros, la mitad en cada banda,
  // repartidos a lo largo del casco (oarsFor(n), se calcula una vez por número de remos)
  const OAR_SETS = {};
  const oarsFor = n => {
    const k = Math.max(1, Math.floor(n / 2));
    if (OAR_SETS[k]) return OAR_SETS[k];
    const out = [];
    for (let i = 0; i < k; i++) {
      const x = k === 1 ? 0 : -36 + (72 * i) / (k - 1),
        w = halfW(x);
      for (const s of [1, -1]) out.push({ s, a: [x, s * w * 0.97, zg(x) - 2.2], b: [x - 9, s * (w + 25), -3.5] });
    }
    return (OAR_SETS[k] = out);
  };
  // dos timones
  for (const s of [1, -1]) {
    const a = [-48, s * (halfW(-48) + 0.8), zg(-48) + 3],
      b = [-63, s * (halfW(-48) + 5), -1];
    line(a, b, '#5a3518', 2.3, { bias: -0.4 });
    const m = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * 0.75);
    poly([m, [b[0] - 1, b[1], b[2] + 0.5], [b[0] + 1.5, b[1] + s * 0.5, b[2] - 0.5], [m[0] + 2.5, m[1], m[2]]], [122, 74, 34], {
      two: true,
      stroke: '#4a2c12',
      sw: 0.5,
      bias: -0.45,
    });
  }
  TAG = 'horse'; // tu barco fenicio (los piratas no la llevan)
  // roda con cabeza de caballo
  polyline(
    [
      [L - 1, 0, zg(L)],
      [L + 3, 0, 19],
      [L + 5, 0, 24],
    ],
    '#7a4a22',
    3.6,
    { bias: -0.2 },
  );
  const hx = L + 5,
    hz = 24,
    T = 2.0;
  const prof = [
    [-2, -2],
    [-2.5, 4],
    [-0.5, 8],
    [3, 10.5],
    [7.5, 10],
    [11.5, 7.5],
    [12.5, 5.5],
    [10, 4.8],
    [6.5, 5.2],
    [3.5, 2.5],
    [3, -2],
  ].map(([px, pz]) => [hx + px * 0.95, hz + pz * 0.95]);
  for (const s of [1, -1]) {
    const pts = prof.map(([px, pz]) => [px, s * T, pz]);
    poly(s === 1 ? pts : pts.slice().reverse(), [155, 101, 51], { cull: true, stroke: DARK, sw: 0.6, bias: -0.5 });
    disc([hx + 6.2, s * (T + 0.05), hz + 7.8], [0, s, 0], 0.9, 0.9, [26, 15, 6], { bias: -0.7, dotR: 0.3 });
    poly(
      [
        [hx + 1.0, s * 1.2, hz + 8.5],
        [hx + 1.8, s * 1.2, hz + 13.5],
        [hx + 3.4, s * 1.2, hz + 9.2],
      ],
      [122, 74, 34],
      { two: true, stroke: DARK, sw: 0.5, bias: -0.6 },
    );
  }
  for (let k = 0; k < prof.length; k++) {
    const p = prof[k],
      q = prof[(k + 1) % prof.length];
    poly(
      [
        [p[0], T, p[1]],
        [q[0], T, q[1]],
        [q[0], -T, q[1]],
        [p[0], -T, p[1]],
      ],
      [130, 84, 42],
      { cull: true, bias: -0.45 },
    );
  }
  TAG = null;
  // barcos piratas: roda sencilla y espolón de bronce en la línea de flotación
  TAG = 'stem';
  polyline(
    [
      [L - 1, 0, zg(L)],
      [L + 4, 0, 20],
      [L + 3, 0, 25],
      [L - 1, 0, 27],
    ],
    '#2a1c12',
    3.6,
    { bias: -0.2 },
  );
  TAG = 'ram';
  for (const s of [1, -1]) {
    poly(
      [
        [L + 16, 0, 1],
        [L - 3, s * 4.5, 3.5],
        [L - 3, s * 3, -1.5],
      ],
      [168, 132, 62],
      { two: true, stroke: '#5a4520', sw: 0.6, bias: -0.6 },
    );
  }
  TAG = null;
  // codaste en voluta
  polyline(
    [
      [-L + 1, 0, zg(L)],
      [-L - 4, 0, 21],
      [-L - 5, 0, 27],
      [-L - 2, 0, 31],
      [-L + 2, 0, 30.5],
      [-L + 2.5, 0, 27.5],
      [-L + 0.5, 0, 26.5],
    ],
    '#7a4a22',
    3.6,
    { bias: -0.2 },
  );
  // mástil y cofa
  for (let z = 6; z < 72; z += 11) line([MX, 0, z], [MX, 0, Math.min(72, z + 11)], '#6b4220', 3.2);
  const ring = (r, z) =>
    Array.from({ length: 8 }, (_, k) => [MX + r * Math.cos((2 * Math.PI * k) / 8), r * Math.sin((2 * Math.PI * k) / 8), z]);
  const lo = ring(3.4, 69),
    hi = ring(4.6, 76);
  for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8;
    poly([lo[k], lo[j], hi[j], hi[k]], [138, 90, 43], { cull: true, stroke: '#4a2c12', sw: 0.4, bias: -0.1 });
  }
  poly(hi.slice().reverse(), [70, 42, 18], { cull: true, bias: 0.3 });
  // estays
  line([MX, 0, 70], [L + 3, 0, 19], '#2e1f12', 0.6, { bias: -0.1 });
  line([MX, 0, 70], [-L - 3, 0, 22], '#2e1f12', 0.6, { bias: -0.1 });

  // ---------------------------------------------------------------- daños que se ven
  // Según el casco (main.js pone st.dmg1 < 75, st.dmg2 < 50 y st.dmg3 < 25): manchas y rozaduras,
  // boquetes y la borda partida, y boquetes grandes. Son parches pegados al costado (un poco por
  // fuera, bias −6,5 para que no los tape la madera) que solo se dibujan con su nivel de daño.
  const JAG = [1, 0.7, 1.12, 0.8, 1.2, 0.74, 1.05, 0.86, 1.16]; // borde irregular (siempre el mismo)
  function patch(x, side, z, size, c) {
    const [rx, rz] = [size[0] * 1.9, size[1] * 1.5],
      pts = JAG.map((k, i) => {
        const a = (2 * Math.PI * i) / JAG.length;
        return onHull(x + Math.cos(a) * rx * k, side, z + Math.sin(a) * rz * k);
      });
    poly(side === 1 ? pts : pts.slice().reverse(), c, {
      n: [0, side, 0.15],
      cull: true,
      bias: -6.5,
      stroke: 'rgba(20,12,6,.55)',
      sw: 0.35,
    });
  }
  // en cubierta (lo que más se ve desde arriba): tablas rotas, boquetes y agua
  function deckPatch(x, y, size, c) {
    const [rx, ry] = [size[0] * 1.4, size[1] * 1.4],
      z = zg(x) - 3.05;
    const pts = JAG.map((k, i) => {
      const a = (2 * Math.PI * i) / JAG.length;
      return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, z];
    });
    poly(pts.slice().reverse(), c, { n: [0, 0, 1], cull: true, bias: 0.15, stroke: 'rgba(20,12,6,.5)', sw: 0.3 });
  }
  const plank = (a, b) => line([a[0], a[1], zg(a[0]) - 2.9], [b[0], b[1], zg(b[0]) - 2.9], '#5e3a1c', 1.8, { bias: 0.1 });
  const scratch = (side, a, b) => line(onHull(a[0], side, a[1], 0.5), onHull(b[0], side, b[1], 0.5), '#e6cc9f', 0.9, { bias: -6.6 });
  const STAIN = [74, 44, 20],
    HOLE = [26, 17, 10],
    RAW = [122, 80, 41], // madera partida (la borda rota)
    WATER = [70, 128, 156]; // agua que entra
  TAG = 'dmg1'; // < 75: manchas y rozaduras
  for (const [x, side, z, rx, rz] of [
    [-35, 1, 5, 6, 2.2],
    [20, -1, 4, 7, 2],
    [42, 1, 6.5, 4, 1.5],
    [-14, -1, 6, 5, 1.8],
  ])
    patch(x, side, z, [rx, rz], STAIN);
  scratch(1, [-6, 3], [10, 5.5]);
  scratch(-1, [24, 2.5], [38, 4.5]);
  scratch(-1, [-46, 4.5], [-32, 3]);
  scratch(1, [28, 3], [40, 2]);
  deckPatch(-24, 4, [5, 3], STAIN);
  deckPatch(30, -5, [4, 2.5], STAIN);
  deckPatch(2, -7, [3.5, 2], STAIN);
  plank([12, -6], [20, -3]);
  plank([-40, 2], [-33, 6]);
  TAG = 'dmg2'; // < 50: boquetes y la borda partida
  for (const [x, side, z, rx, rz] of [
    [10, 1, 5, 3.2, 2.4],
    [-28, -1, 4.5, 3, 2.2],
    [35, -1, 6, 2.6, 2],
  ])
    patch(x, side, z, [rx, rz], HOLE);
  for (const [x, side] of [
    [-8, 1],
    [30, -1],
  ]) {
    const g = zg(x);
    const top = [-5, -2.5, 0, 2.5, 5].map((d, i) => onHull(x + d, side, g - (i % 2 ? 0.2 : 2.6), 0.5));
    const pts = [onHull(x - 6, side, g - 3.4, 0.5), ...top, onHull(x + 6, side, g - 3.4, 0.5)];
    poly(side === 1 ? pts : pts.slice().reverse(), RAW, { n: [0, side, 0.3], cull: true, bias: -6.5, stroke: '#3e2410', sw: 0.4 });
  }
  deckPatch(16, 3, [4.5, 3.2], HOLE);
  deckPatch(-36, -4, [3.5, 2.6], HOLE);
  plank([18, 7], [26, 10]);
  plank([-30, -9], [-21, -6]);
  plank([4, 8], [-3, 11]);
  TAG = 'dmg3'; // < 25: boquetes grandes y más manchas
  for (const [x, side, z, rx, rz, c] of [
    [-5, -1, 4, 5, 3, HOLE],
    [-42, 1, 4, 4, 2.6, HOLE],
    [25, 1, 3.6, 4.2, 2.8, HOLE],
    [48, -1, 5, 3.5, 1.8, STAIN],
    [-22, 1, 6.5, 6, 2, STAIN],
  ])
    patch(x, side, z, [rx, rz], c);
  deckPatch(-8, -2, [9, 5], WATER); // agua en cubierta
  deckPatch(34, 3, [6, 4], WATER);
  deckPatch(-12, 6, [4.5, 3], HOLE);
  TAG = null;

  // ---------------------------------------------------------------- render por fotograma
  // st: { h, heel, pitch, bob, yard, fill, bsign, luff, flap, reef, speed01, oars, rowPhase, rowK,
  //       rowMode, rowDir, stow, moor }
  // Cada fotograma se arma una «escena» F con las transformaciones y la lista de piezas (items) que
  // se ordenan por profundidad y se pintan al final (algoritmo del pintor).
  function render(ctx, cx, cy, zoom, st) {
    if (st.sink) {
      renderSinking(ctx, cx, cy, zoom, st);
      return;
    }
    const F = scene(ctx, cx, cy, zoom, st);
    addHull(F);
    drawWater(F);
    addSail(F);
    addMoorings(F);
    paint(ctx, F.items);
    drawOverlays(F);
  }
  // hundiéndose (st.sink 0..1): el barco se pinta aparte y se le pone encima el azul del mar, cada
  // vez más tapado (parece que se mete bajo el agua), y al final se desvanece; luego las tablas y
  // las burbujas. Solo se usa unos segundos, para un barco.
  let sinkCanvas = null;
  function renderSinking(ctx, cx, cy, zoom, st) {
    const CW = ctx.canvas.width,
      CH = ctx.canvas.height;
    if (!sinkCanvas) sinkCanvas = document.createElement('canvas');
    if (sinkCanvas.width !== CW || sinkCanvas.height !== CH) Object.assign(sinkCanvas, { width: CW, height: CH });
    const g = sinkCanvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, CW, CH);
    g.setTransform(ctx.getTransform());
    const F = scene(g, cx, cy, zoom, st);
    addHull(F);
    addSail(F);
    paint(g, F.items);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop'; // el agua solo encima del barco
    g.fillStyle = `rgba(28,96,132,${Math.min(0.9, st.sink * 1.15)})`;
    g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = st.sink > 0.7 ? Math.max(0, 1 - (st.sink - 0.7) / 0.3) : 1;
    ctx.drawImage(sinkCanvas, 0, 0);
    ctx.restore();
    const M = Object.assign({}, F, { ctx });
    if (st.fire) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - st.sink * 1.1); // las llamas siguen ardiendo hasta que el agua las apaga
      drawFire(M);
      ctx.restore();
    }
    drawWreck(M);
  }
  // las piezas fijas del barco (casco, mástil, defensas, daños…) en la escena del fotograma
  function addHull(F) {
    const { st } = F,
      pal = st.pal || NO_PAL; // los piratas cambian los colores (casco y escudos oscuros)
    for (const q of P) {
      if (q.gear && !st[q.gear]) continue; // escudos, pieles, plomo, daños, cabeza de caballo…: solo si los hay
      if (q.k === 'poly') {
        const c = pal[q.c.join()];
        F.addPoly(c ? Object.assign({}, q, { c }) : q, q.p.map(F.Tw));
      } else F.addLine(F.Tw(q.a), F.Tw(q.b), pal[q.col] || q.col, q.w, q.bias || 0, q.op || 1);
    }
  }
  // capa del agua, siempre debajo del barco: línea de flotación, casco sumergido, remos y bigote
  function drawWater(F) {
    F.ctx.save();
    drawWaterline(F);
    drawUnderwater(F);
    drawOars(F);
    drawBowWave(F);
    F.ctx.restore();
  }
  // encima del barco: fuego y marineros achicando agua
  function drawOverlays(F) {
    const { st } = F;
    if (st.fire) drawFire(F);
    if (st.dmg3) drawBailing(F);
  }

  // casco muy dañado: los marineros achican el agua con cubos por la borda (chorros que caen al mar)
  function drawBailing({ ctx, zoom, st, Tw, proj }) {
    const t = (st.fireT || 0) * 1.3;
    for (const [k, x, side] of [
      [0, -12, 1],
      [1, 18, -1],
      [2, 30, 1],
    ]) {
      const ph = (t + k * 0.37) % 1;
      if (ph > 0.55) continue; // entre cubo y cubo
      const a = proj(Tw([x, side * (halfW(x) + 1), zg(x)])),
        b = proj(Tw([x, side * (halfW(x) + 9), 0]));
      for (let i = 0; i < 5; i++) {
        const u = Math.min(1, ph / 0.55 + i * 0.06),
          px = a[0] + (b[0] - a[0]) * u,
          py = a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * 6 * zoom;
        ctx.fillStyle = `rgba(215,238,250,${0.85 - i * 0.12})`;
        ctx.beginPath();
        ctx.arc(px, py, (2.6 - i * 0.3) * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // hundiéndose: burbujas que suben y tablas que quedan flotando
  const DEBRIS = [
    [-40, 22, 0.4],
    [-12, -30, -0.6],
    [18, 26, 1.1],
    [44, -18, 0.2],
    [2, 8, -1.2],
    [-28, -10, 0.9],
  ];
  function drawWreck({ ctx, zoom, st, G }) {
    const sink = st.sink,
      t = st.fireT || 0;
    const at = (x, y) => G([x, y, 0]); // en el agua, alrededor del barco
    ctx.save();
    for (const [i, [x, y, a]] of DEBRIS.entries()) {
      const k = Math.min(1, Math.max(0, sink * 2 - 0.3 - i * 0.08));
      if (!k) continue;
      const p = at(x * (0.6 + 0.6 * sink), y * (0.6 + 0.6 * sink));
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = st.char ? '#2b1d14' : '#7a5230';
      ctx.translate(p[0], p[1]);
      ctx.rotate(a + Math.sin(t * 0.8 + i) * 0.15);
      ctx.fillRect(-7 * zoom, -1.6 * zoom, 14 * zoom, 3.2 * zoom);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 10; i++) {
      const u = (t * 0.9 + i * 0.37) % 1,
        p = at(Math.sin(i * 2.1) * 40, (i % 2 ? 1 : -1) * (19 + 6 * Math.abs(Math.cos(i * 1.7))));
      ctx.strokeStyle = `rgba(230,245,255,${(1 - u) * 0.7 * Math.min(1, sink * 3)})`;
      ctx.lineWidth = 1.2 * zoom;
      ctx.beginPath();
      ctx.arc(p[0], p[1] - u * 4 * zoom, (1.5 + u * 5) * zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // barco incendiado (st.fire = cuántos fuegos, st.fireT = tiempo para que parpadeen): llamas
  // sobre la cubierta y humo
  function drawFire({ ctx, zoom, st, Tw, proj }) {
    const t = st.fireT || 0;
    for (const [i, x] of [-30, -12, 8, 26, 40].entries()) {
      if (i >= st.fire) break;
      const b = proj(Tw([x, (i % 2 ? 1 : -1) * 4, zg(x) - 2]));
      for (let k = 0; k < 3; k++) drawFlame(ctx, b, zoom, { t, i, k });
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = `rgba(60,55,50,${0.35 - k * 0.07})`;
        ctx.beginPath();
        ctx.arc(b[0] + (k * 6 + 3) * zoom, b[1] - (24 + k * 12) * zoom, (5 + k * 3) * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const FLAME = ['rgba(255,120,30,.85)', 'rgba(255,190,60,.9)', 'rgba(255,245,180,.95)'];
  function drawFlame(ctx, b, zoom, { t, i, k }) {
    const hgt = (14 + 6 * Math.sin(t * 9 + i * 2 + k)) * zoom * (1 - k * 0.25),
      wid = (5 - k) * zoom;
    ctx.fillStyle = FLAME[k];
    ctx.beginPath();
    ctx.moveTo(b[0] - wid, b[1]);
    ctx.quadraticCurveTo(b[0] - wid * 1.1, b[1] - hgt * 0.55, b[0] + Math.sin(t * 7 + i) * 2 * zoom, b[1] - hgt);
    ctx.quadraticCurveTo(b[0] + wid * 1.1, b[1] - hgt * 0.55, b[0] + wid, b[1]);
    ctx.fill();
  }

  // transformaciones del fotograma (escora -> cabeceo -> rumbo, oleaje y proyección) y piezas
  // eslint-disable-next-line max-lines-per-function -- camino caliente: las funciones del fotograma comparten estas variables
  function scene(ctx, cx, cy, zoom, st) {
    const sink = st.sink || 0; // hundiéndose (0..1): escora, mete la proa y baja
    const heel = st.heel + sink * 0.55,
      pitch = st.pitch + sink * 0.3,
      bob = st.bob - sink * sink * 34;
    const ch = Math.cos(st.h),
      sh = Math.sin(st.h),
      cr = Math.cos(heel),
      sr = Math.sin(heel);
    const cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    const R = p => {
      const y1 = p[1] * cr - p[2] * sr,
        z1 = p[1] * sr + p[2] * cr;
      const x2 = p[0] * cp + z1 * sp,
        z2 = -p[0] * sp + z1 * cp;
      return [x2 * ch - y1 * sh, x2 * sh + y1 * ch, z2];
    };
    // largo del barco (st.len, 1 = gaulo de 120 u): se estira la parte central del casco; la roda,
    // el codaste y el mástil no se deforman. La vela usa Ts (sin estirar).
    const D = ((st.len || 1) - 1) * L,
      MID = 10;
    const S = p => {
      const a = Math.abs(p[0]);
      if (!D || a <= MID) return p;
      const nx = a >= L ? a + D : MID + ((a - MID) * (L + D - MID)) / (L - MID);
      return [Math.sign(p[0]) * nx, p[1], p[2]];
    };
    const Ts = p => {
      const r = R(p);
      r[2] += bob;
      return r;
    };
    const Tw = p => Ts(S(p));
    const proj = w => [cx + w[0] * zoom, cy - (w[1] * SE + w[2] * CE) * zoom, w[1] * CE - w[2] * SE];
    const G = p => {
      const w = Tw(p);
      w[2] = 0;
      return proj(w);
    }; // proyectado sobre el agua
    const items = [];
    const dark = (1 - 0.62 * (st.char || 0)) * (st.dmg2 ? (st.dmg3 ? 0.86 : 0.93) : 1); // quemado se ennegrece; muy dañado, madera más apagada
    const shade = (n, two) => {
      let d = dot(n, LIGHT);
      if (two) d = Math.abs(d);
      return (0.62 + 0.45 * Math.max(0, d)) * dark;
    };
    // eslint-disable-next-line complexity -- camino caliente (cientos de veces por fotograma): sin objetos de más
    const addPoly = (q, wpts) => {
      let n = q.n ? R(q.n) : norm(cross(sub(wpts[1], wpts[0]), sub(wpts[2], wpts[0])));
      const f = dot(n, CAM);
      if (q.cull && f <= (q.n ? 0.05 : 0)) return;
      if (q.two && f < 0) n = n.map(v => -v);
      const s = wpts.map(proj);
      const d = s.reduce((a, p) => a + p[2], 0) / s.length + (q.bias || 0);
      const fill = rgb(q.c, shade(n, q.two));
      items.push({ d, t: 0, s, fill, stroke: q.stroke || fill, sw: (q.sw || 0.5) * zoom });
      if (q.dot) {
        const c = proj(Tw(q.dot.p));
        items.push({ d: d - 0.01, t: 2, x: c[0], y: c[1], r: q.dot.r * zoom, col: q.dot.col });
      }
    };
    // opciones de una línea: bias (profundidad) y op (opacidad)
    // eslint-disable-next-line max-params -- igual que disc: camino caliente del dibujo
    const addLine = (a, b, col, w, bias = 0, op = 1) => {
      const A = proj(a),
        B = proj(b);
      items.push({ d: (A[2] + B[2]) / 2 + bias, t: 1, a: A, b: B, col, w: w * zoom, op });
    };
    return { ctx, zoom, st, R, Tw, Ts, proj, G, items, addPoly, addLine };
  }

  // línea de flotación: sombra del casco en el agua con un borde claro
  function drawWaterline({ ctx, zoom, G }) {
    const wl = xs
      .map(x => [x, 0.78 * halfW(x) + 1.8, 0])
      .concat(
        xs
          .slice()
          .reverse()
          .map(x => [x, -(0.78 * halfW(x) + 1.8), 0]),
      )
      .map(G);
    ctx.beginPath();
    wl.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fillStyle = 'rgba(11,42,68,.28)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.3)';
    ctx.lineWidth = 2.6 * zoom;
    ctx.stroke();
  }

  // casco sumergido (tintado de agua), con espuma y madera mojada en la línea de flotación
  function drawUnderwater({ ctx, st, Tw, proj, addLine }) {
    const under = [];
    for (const q of SUB) {
      const w = q.p.map(Tw);
      const n = norm(cross(sub(w[1], w[0]), sub(w[2], w[0])));
      if (dot(n, CAM) <= 0) continue;
      const s = w.map(proj);
      under.push({ d: (s[0][2] + s[1][2] + s[2][2] + s[3][2]) / 4, s });
      addLine(Tw(q.foam[0]), Tw(q.foam[1]), '#ffffff', 1.6, -0.4, 0.8);
      addLine(Tw(q.wet[0]), Tw(q.wet[1]), '#3b2a1c', 1.4, -0.35, 0.45);
    }
    under.sort((a, b) => b.d - a.d);
    ctx.fillStyle = st.lead ? 'rgba(96,104,112,.62)' : 'rgba(47,93,110,.55)'; // forro de plomo: gris
    for (const u of under) {
      ctx.beginPath();
      u.s.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fill();
    }
  }

  // remos: parte seca en la escena, parte mojada en el agua, salpicadura.
  // Ciclo de palada: la pala empuja dentro del agua (proa -> popa) y vuelve por el aire.
  // Al virar, la banda exterior rema hacia delante y la interior cía (al revés).
  function drawOars(F) {
    const { st } = F,
      ph = st.rowPhase || 0,
      rk = st.rowK || 0,
      drive = ph < 0.5;
    const stroke = {
      ph,
      rk,
      drive,
      sweepF: drive ? 1 - 4 * ph : -1 + 4 * (ph - 0.5), // +1 adelante .. -1 atrás
      lift: drive ? 0 : Math.sin(Math.PI * (ph - 0.5) * 2) * 6,
    };
    for (const o of oarsFor(st.oars ?? 14)) drawOar(F, o, stroke);
  }
  function drawOar({ ctx, zoom, st, Tw, proj, addLine }, o, { ph, rk, drive, sweepF, lift }) {
    const sideDir = st.rowMode ? st.rowMode : -o.s * (st.rowDir || 1); // +1 rema, -1 cía
    const sweep = sideDir * sweepF * rk;
    let tip = [o.b[0] + 11 * sweep, o.b[1] - o.s * 3 * Math.abs(sweep), o.b[2] + lift * rk];
    const so = st.stow || 0; // remos recogidos sobre la borda
    if (so > 0) {
      const inb = [o.a[0] - 26, o.a[1] + o.s * 3, o.a[2] + 2.5];
      tip = tip.map((v, k) => v + (inb[k] - v) * so);
    }
    const a = Tw(o.a),
      b0 = Tw(tip);
    if (b0[2] >= 0) {
      addLine(a, b0, '#4a2c12', 1.5, -0.2);
      return;
    } // pala fuera del agua
    const t = a[2] / (a[2] - b0[2]);
    const b = [0, 1, 2].map(k => a[k] + (b0[k] - a[k]) * t);
    addLine(a, b, '#4a2c12', 1.5, -0.2);
    const P0 = proj(b),
      P1 = proj(b0);
    ctx.strokeStyle = 'rgba(47,93,110,.6)';
    ctx.lineWidth = 1.5 * zoom;
    ctx.beginPath();
    ctx.moveTo(P0[0], P0[1]);
    ctx.lineTo(P1[0], P1[1]);
    ctx.stroke();
    const entering = drive ? 1 - ph * 2 : 0;
    const splash = rk > 0.05 && drive ? 1 + 1.4 * rk * entering : 1; // salpica al entrar
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.35 * rk * entering})`;
    ctx.lineWidth = 0.7 * zoom * splash;
    ctx.beginPath();
    ctx.ellipse(P0[0], P0[1], 2.3 * splash * zoom, 2.3 * splash * SE * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ola de proa, según la velocidad
  function drawBowWave({ ctx, zoom, st, G }) {
    const v = st.speed01;
    if (v <= 0.02) return;
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.55 * v})`;
    ctx.lineWidth = (1.2 + 1.2 * v) * zoom;
    ctx.lineCap = 'round';
    const len = 0.35 + 0.65 * v;
    for (const s of [1, -1]) {
      const p0 = G([L + 2, 0, 0]),
        p1 = G([L - 14 * len, s * (halfW(L - 14) + 6 * len), 0]),
        p2 = G([L - 34 * len, s * (halfW(L - 34) + 12 * len), 0]);
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]);
      ctx.stroke();
    }
  }

  // vela (malla que se hincha y flamea), verga y escotas
  const SAIL = { NC: 14, NR: 5, TOP: 62.5, BOT: 24, HALF: 31, BULGE: 12 }; // columnas y filas de la malla, alto, medio ancho y bolsa
  function addSail(F) {
    const be = F.st.yard,
      fwd = [Math.cos(be), Math.sin(be), 0],
      acr = [-Math.sin(be), Math.cos(be), 0];
    const yc = [MX + fwd[0] * 2.2, fwd[1] * 2.2]; // centro de la verga
    const grid = sailGrid(F, { fwd, acr, yc });
    addSailCloth(F, grid);
    addYard(F, grid, { acr, yc });
  }
  // puntos de la malla de la vela ya proyectados: grid[columna][fila]
  function sailGrid({ st, Ts }, { fwd, acr, yc }) {
    const { NC, NR, TOP, BOT, HALF, BULGE } = SAIL,
      bottom = TOP - (TOP - BOT) * st.reef;
    const point = (ii, j) => {
      const u = ii / NC,
        v2 = j / NR,
        s = -HALF + 2 * HALF * u,
        z = TOP - (TOP - bottom) * v2;
      const bulge = st.bsign * BULGE * st.fill * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + 0.75 * v2));
      const flap = st.luff * 3.2 * Math.sin(st.flap + u * 7 + v2 * 2.5) * Math.sin(Math.PI * u) * (0.35 + v2);
      const off = 0.6 + bulge + flap;
      return [yc[0] + acr[0] * s + fwd[0] * off, yc[1] + acr[1] * s + fwd[1] * off, z];
    };
    const grid = [];
    for (let ii = 0; ii <= NC; ii++) {
      grid.push([]);
      for (let j = 0; j <= NR; j++) grid[ii].push(Ts(point(ii, j)));
    }
    return grid;
  }
  // el paño a rayas (la de los piratas, oscura) y su borde
  function addSailCloth({ st, addPoly, addLine }, grid) {
    const { NC, NR } = SAIL,
      torn = sailTears(st);
    for (let ii = 0; ii < NC; ii++) {
      const col = ii % 2 === 0 ? st.sailA || SAILRED : st.sailB || CREAM;
      for (let j = 0; j < NR; j++) {
        const cut = torn.get(ii * 10 + j); // 2: agujero; 1: desgarrón (medio paño)
        if (cut === 2) continue;
        const q = [grid[ii][j], grid[ii + 1][j], grid[ii + 1][j + 1], grid[ii][j + 1]];
        addPoly({ c: col, two: true, sw: 0.6 }, cut === 1 ? [q[0], q[1], q[2]] : q);
      }
    }
    for (let ii = 0; ii < NC; ii++) addLine(grid[ii][NR], grid[ii + 1][NR], '#4a2c12', 0.9, -0.05);
    for (let j = 0; j < NR; j++) {
      addLine(grid[0][j], grid[0][j + 1], '#4a2c12', 0.9, -0.05);
      addLine(grid[NC][j], grid[NC][j + 1], '#4a2c12', 0.9, -0.05);
    }
  }
  // la vela rota según el daño (st.dmg1..3): desgarrones (1) y agujeros (2) en paños fijos;
  // muy dañada, la parte de abajo hecha jirones
  const TEARS = [
    [1, 9, 1, 1],
    [1, 4, 3, 1],
    [2, 3, 2, 2],
    [2, 11, 3, 2],
    [2, 6, 1, 2],
    [2, 8, 2, 1],
    [2, 12, 1, 1],
    [3, 1, 3, 2],
    [3, 7, 2, 2],
    [3, 5, 0, 2],
    [3, 10, 2, 2],
    [3, 2, 1, 1],
  ];
  const NO_TEARS = new Map();
  function sailTears(st) {
    if (!st.dmg1) return NO_TEARS;
    const out = new Map();
    for (const [lvl, ii, j, cut] of TEARS) if (st['dmg' + lvl]) out.set(ii * 10 + j, cut);
    if (st.dmg3) for (let ii = 0; ii < SAIL.NC; ii++) if (ii % 3 !== 1) out.set(ii * 10 + SAIL.NR - 1, ii % 2 ? 1 : 2); // jirones
    return out;
  }
  // la verga (un poco curvada) y las escotas y brazas hasta la borda
  function addYard({ Tw, Ts, addLine }, grid, { acr, yc }) {
    const { NC, NR } = SAIL;
    const yp = k => {
      const s = -34 + k * 6.8;
      return Ts([yc[0] + acr[0] * s, yc[1] + acr[1] * s, 63 + 1.5 * (s / 34) ** 2]);
    };
    for (let k = 0; k < 10; k++) addLine(yp(k), yp(k + 1), '#5a3518', 2.4, -0.15);
    for (const s of [1, -1]) {
      addLine(grid[s < 0 ? 0 : NC][NR], Tw([-14, s * halfW(-14), zg(-14)]), '#2e1f12', 0.6, -0.1);
      addLine(yp(s < 0 ? 0 : 10), Tw([MX + 1, s * halfW(MX) * 0.95, zg(MX)]), '#2e1f12', 0.5, -0.1);
    }
  }

  // amarras al muelle (atracado)
  function addMoorings({ st, Tw, addLine }) {
    if (!st.moor) return;
    const s = st.moor.side;
    const ends = [
      [45, s * halfW(45) * 0.95, zg(45)],
      [-45, s * halfW(-45) * 0.95, zg(-45)],
    ];
    st.moor.pts.forEach(([dx, dy], k) => {
      addLine(Tw(ends[k]), [dx, -dy, 4], '#5a3d1e', 2.4, -0.8);
      addLine(Tw(ends[k]), [dx, -dy, 4], '#d8c091', 1.3, -0.81);
    });
  }

  // pintar de atrás hacia delante: polígonos (t 0), líneas (t 1) y puntos (t 2)
  // pinta las piezas de atrás hacia delante. Solo cambia el color, el grosor o la transparencia del
  // pincel cuando de verdad cambian: con ~500 piezas por barco, volver a poner el mismo color (que
  // el navegador interpreta cada vez) era lo que más tiempo se llevaba del dibujo
  function paint(ctx, items) {
    items.sort((a, b) => b.d - a.d);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const pen = { fill: null, stroke: null, w: -1, alpha: 1 };
    for (const it of items) {
      if (it.t === 0) paintPoly(ctx, it, pen);
      else if (it.t === 1) paintLine(ctx, it, pen);
      else {
        setAlpha(ctx, pen, 1);
        setFill(ctx, pen, it.col);
        ctx.beginPath();
        ctx.arc(it.x, it.y, Math.max(0.3, it.r), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  function paintPoly(ctx, it, pen) {
    setAlpha(ctx, pen, 1);
    ctx.beginPath();
    const s = it.s;
    ctx.moveTo(s[0][0], s[0][1]);
    for (let k = 1; k < s.length; k++) ctx.lineTo(s[k][0], s[k][1]);
    ctx.closePath();
    setFill(ctx, pen, it.fill);
    ctx.fill();
    setStroke(ctx, pen, it.stroke, it.sw);
    ctx.stroke();
  }
  function paintLine(ctx, it, pen) {
    setAlpha(ctx, pen, it.op);
    setStroke(ctx, pen, it.col, it.w);
    ctx.beginPath();
    ctx.moveTo(it.a[0], it.a[1]);
    ctx.lineTo(it.b[0], it.b[1]);
    ctx.stroke();
  }
  function setFill(ctx, pen, c) {
    if (pen.fill !== c) ctx.fillStyle = pen.fill = c;
  }
  function setStroke(ctx, pen, c, w) {
    if (pen.stroke !== c) ctx.strokeStyle = pen.stroke = c;
    if (pen.w !== w) ctx.lineWidth = pen.w = w;
  }
  function setAlpha(ctx, pen, a) {
    if (pen.alpha !== a) ctx.globalAlpha = pen.alpha = a;
  }

  // nº de remos que se dibujan para n remeros (siempre par; para las pruebas)
  const oarCount = n => oarsFor(n).length;

  return { render, oarCount, SE, CE, L };
})();
