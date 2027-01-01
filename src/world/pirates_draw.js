// Dibujo de los piratas (world/pirates.js): sus barcos con el modelo de ship/model3d.js pero con el
// casco y la vela oscuros, roda sencilla y espolón (sin la cabeza de caballo fenicia), ardiendo si
// les has prendido fuego y hundiéndose al final; su rótulo con el nombre, las estrellas y la vida
// del casco, y las flechas y lanzas que vuelan entre los barcos.
import { ShipModel } from '../ship/model3d.js';
import { BALANCE as B } from '../game/balance.js';
import { screenOf } from '../core/view.js';

// colores de los piratas: casco, borda, cubierta y escudos oscuros
const PAL = {
  '178,50,42': [38, 30, 26],
  '150,98,52': [84, 60, 42],
  '190,140,88': [112, 84, 58],
  '190,145,92': [118, 92, 64],
  '217,180,74': [128, 104, 70],
  '47,95,138': [96, 40, 32],
  '#5a3518': '#20140c',
  '#7a4a22': '#2a1c12',
};
// colores de la trirreme griega: casco negro de brea, bandas rojas de almagre (miltos) y escudos de bronce
const GREEK = {
  ...PAL,
  '178,50,42': [168, 42, 30],
  '150,98,52': [30, 28, 32],
  '190,140,88': [112, 90, 66],
  '190,145,92': [118, 96, 70],
  '217,180,74': [196, 150, 70],
  '47,95,138': [40, 40, 46],
};
// vela de cada tipo: parda (lembos), negra y roja (hemiolia), negra y roja sangre (gran hemiolia)
const SAILS = {
  lembos: [
    [120, 98, 72],
    [150, 128, 96],
  ],
  hemiolia: [
    [30, 26, 24],
    [120, 34, 28],
  ],
  gran: [
    [22, 18, 16],
    [150, 24, 20],
  ],
  trirreme: [
    [232, 226, 208],
    [200, 190, 164],
  ],
};

function shipState(p, t) {
  const T = B.PIRATES.TYPES[p.type],
    [sailA, sailB] = SAILS[p.type],
    sink = p.mode === 'sinking' ? p.sinkT : 0;
  return {
    h: p.h,
    heel: sink * 0.15,
    pitch: 0,
    bob: -sink * 6,
    yard: 0.3,
    fill: 0.7,
    bsign: 1,
    luff: 0,
    flap: t * 3,
    reef: p.sailing ? 1 : 0, // a vela con la vela izada; a remo, recogida (Pirates.seaSpeed)
    speed01: Math.min(1, p.v / (110 * B.SEA_K)),
    rowK: p.sailing ? 0 : 1,
    rowDir: 1,
    rowMode: 1,
    rowPhase: (p.rowT / 1.1) % 1,
    moor: null,
    stow: p.sailing ? 1 : 0, // a vela, los remos recogidos
    oars: p.oarsT > 0 ? 0 : T.oars, // sin remos: se los has partido
    len: T.len,
    shields: p.type !== 'lembos',
    ram: p.type !== 'lembos',
    stem: true,
    pal: T.greek ? GREEK : PAL,
    sailA,
    sailB,
    fire: p.burnT > 0 || sink ? 3 : 0,
    fireT: t,
  };
}

// rótulo sobre el barco: nombre, estrellas, cómo van armados (en su color) y vida del casco (y «¡ARDE!»)
function drawLabel(ctx, p, x, y, VW) {
  const T = B.PIRATES.TYPES[p.type],
    A = B.PIRATES.ARMS[p.arms] || B.PIRATES.ARMS.armados,
    w = 176;
  x = Math.max(w / 2 + 8, Math.min(VW - w / 2 - 8, x)); // dentro de la pantalla
  y = Math.max(8, y);
  ctx.save();
  ctx.fillStyle = 'rgba(32,22,16,.88)';
  ctx.strokeStyle = '#9a3324';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, 54, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f3e7c9';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(`${T.name} ${'★'.repeat(T.stars)}`, x - w / 2 + 8, y + 16);
  ctx.fillStyle = A.color;
  ctx.font = 'italic bold 11px Georgia, serif';
  ctx.fillText(A.name, x - w / 2 + 8, y + 31);
  ctx.fillStyle = '#4a3a2c';
  ctx.fillRect(x - w / 2 + 8, y + 38, w - 16, 8);
  ctx.fillStyle = '#b0482c';
  ctx.fillRect(x - w / 2 + 8, y + 38, ((w - 16) * Math.max(0, p.hull)) / T.hull, 8);
  if (p.burnT > 0) {
    ctx.fillStyle = '#ffcf6a';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('¡ARDE!', x + w / 2 - 52, y + 47); // sobre la barra de vida
  }
  ctx.restore();
}

// flechas (y lanzas) en el aire: una curva de un barco a otro
function drawShots(ctx, shots, scr, z) {
  for (const s of shots) {
    const a = scr(s.x0, s.y0),
      b = scr(s.x1, s.y1);
    for (let i = 0; i < s.n; i++) {
      const k = Math.min(1, s.t / s.dur + i * 0.04),
        lift = Math.sin(Math.PI * k) * 50 * z;
      const at = q => [
        a[0] + (b[0] - a[0]) * q + (i - s.n / 2) * 4 * z,
        a[1] + (b[1] - a[1]) * q - Math.sin(Math.PI * q) * 50 * z - 20 * z,
      ];
      const [x, y] = at(k),
        [x2, y2] = at(Math.max(0, k - (s.spear ? 0.08 : 0.05)));
      ctx.strokeStyle = '#3a2410';
      ctx.lineWidth = s.spear ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (s.fire) {
        ctx.fillStyle = 'rgba(255,150,40,.95)';
        ctx.beginPath();
        ctx.arc(x, y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (lift < 0) break;
    }
  }
}

// abordaje: garfios y cabos entre los dos barcos, y la lucha en cubierta (barra de progreso)
function drawBoarding(ctx, p, a, b, z) {
  ctx.save();
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 1.6;
  for (const k of [-30, 0, 30]) {
    ctx.beginPath();
    ctx.moveTo(a[0] + k * z, a[1] - 14 * z);
    ctx.quadraticCurveTo((a[0] + b[0]) / 2 + k * z, (a[1] + b[1]) / 2 - 4 * z, b[0] + k * z, b[1] - 14 * z);
    ctx.stroke();
  }
  // destellos de la lucha (bronce que choca)
  const t = performance.now() / 120;
  ctx.fillStyle = 'rgba(255,230,150,.9)';
  for (let i = 0; i < 4; i++) {
    const x = (a[0] + b[0]) / 2 + Math.sin(t + i * 2.1) * 26 * z,
      y = (a[1] + b[1]) / 2 - 18 * z + Math.cos(t * 1.3 + i) * 8 * z;
    ctx.beginPath();
    ctx.arc(x, y, 2.2 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }
  const w = 120,
    x = (a[0] + b[0]) / 2 - w / 2,
    y = Math.min(a[1], b[1]) - 70 * z - 20;
  ctx.fillStyle = 'rgba(32,22,16,.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#f3e7c9';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText('¡Abordaje!', x + 8, y + 13);
  ctx.fillStyle = '#4a3a2c';
  ctx.fillRect(x + 8, y + 18, w - 16, 6);
  ctx.fillStyle = '#d9b44a';
  ctx.fillRect(x + 8, y + 18, ((w - 16) * p.boardT) / B.PIRATES.BOARD_S, 6);
  ctx.restore();
}
// embestida: salpicadura blanca donde ha golpeado el espolón
function drawRam(ctx, p, at, z) {
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${p.ramFx})`;
  ctx.lineWidth = 2.5;
  for (const r of [14, 24, 34]) {
    ctx.beginPath();
    ctx.ellipse(at[0], at[1], r * z * (1.5 - p.ramFx * 0.5), r * z * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// «¡Van a embestir!»: línea roja discontinua del pirata a tu barco y una flecha que late junto a
// tu barco, apuntando hacia de dónde viene el golpe
function drawRamWarn(ctx, [px, py], [sx, sy], t) {
  const a = Math.atan2(py - sy, px - sx),
    pulse = 0.55 + 0.45 * Math.sin(t / 90);
  ctx.save();
  ctx.strokeStyle = `rgba(200,40,30,${0.5 * pulse})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(sx + Math.cos(a) * 70, sy + Math.sin(a) * 70);
  ctx.rotate(a + Math.PI); // la punta hacia tu barco
  ctx.fillStyle = `rgba(214,48,32,${0.6 + 0.4 * pulse})`;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -14);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// lo que se dibuja entre el pirata y tu barco: abordaje, salpicadura de la embestida y aviso
function drawWithYou(ctx, p, { at, scr, ship, z, t }) {
  if (p.mode === 'board') drawBoarding(ctx, p, at, scr(ship.x, ship.y), z);
  if (p.ramFx > 0) drawRam(ctx, p, scr((p.x + ship.x) / 2, (p.y + ship.y) / 2), z);
  if (p.charging && p.mode === 'close') drawRamWarn(ctx, at, scr(ship.x, ship.y), t);
}

export function drawPirates(ctx, { cam, VW, VH, t, ship }, pirates) {
  const z = cam.z,
    /** @type {(x: number, y: number) => [number, number]} */
    scr = screenOf(cam, VW, VH);
  for (const p of pirates.list) {
    const [sx, sy] = scr(p.x, p.y);
    if (sx < -300 || sx > VW + 300 || sy < -300 || sy > VH + 300) continue;
    ctx.save();
    if (p.mode === 'sinking') ctx.globalAlpha = Math.max(0, 1 - p.sinkT / B.PIRATES.SINK_S);
    ShipModel.render(ctx, sx, sy, z, shipState(p, t / 1000));
    ctx.restore();
    if (p.mode !== 'sinking' && p.mode !== 'board') drawLabel(ctx, p, sx, sy - 75 * z - 44, VW);
    if (ship) drawWithYou(ctx, p, { at: [sx, sy], scr, ship, z, t });
  }
  drawShots(ctx, pirates.shots, scr, z);
}
