// Brújula del viento (arriba a la izquierda): dirección y fuerza del viento donde está el barco,
// rumbo del barco y efecto en la velocidad.
class Compass {
  constructor(canvas) { this.cv = canvas; this.ctx = canvas.getContext('2d'); }

  draw(ship) {
    const cv = this.cv, ctx = this.ctx, d = Math.min(2, window.devicePixelRatio || 1), W = 150, H = 196;
    if (cv.width !== W * d) { cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const w = ship.wind, cx = 75, cy = 70, R = 58;

    // panel
    ctx.fillStyle = 'rgba(20,30,40,.55)';
    ctx.beginPath(); ctx.roundRect(2, 2, W - 4, H - 4, 14); ctx.fill();

    // esfera
    const g = ctx.createRadialGradient(cx - 15, cy - 15, 5, cx, cy, R);
    g.addColorStop(0, '#f8eed6'); g.addColorStop(1, '#d9c49a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3518'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(90,53,24,.6)'; ctx.lineWidth = 1;
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, r0 = k % 4 === 0 ? R - 10 : k % 2 === 0 ? R - 7 : R - 4;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy - Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (R - 1), cy - Math.sin(a) * (R - 1)); ctx.stroke();
    }
    // rosa de los vientos
    ctx.fillStyle = 'rgba(90,53,24,.18)';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 === 0 ? R - 14 : 12; ctx.lineTo(cx + Math.cos(a) * r, cy - Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3518'; ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [['N', Math.PI / 2], ['E', 0], ['S', -Math.PI / 2], ['O', Math.PI]].forEach(([t, a]) => ctx.fillText(t, cx + Math.cos(a) * (R - 18), cy - Math.sin(a) * (R - 18)));

    // rumbo del barco (marca dorada en el borde)
    const hx = Math.cos(ship.h), hy = -Math.sin(ship.h);
    ctx.fillStyle = '#e0b23a'; ctx.strokeStyle = '#5a3518'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + hx * (R + 2), cy + hy * (R + 2));
    ctx.lineTo(cx + hx * (R - 10) - hy * 6, cy + hy * (R - 10) + hx * 6);
    ctx.lineTo(cx + hx * (R - 10) + hy * 6, cy + hy * (R - 10) - hx * 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // flecha del viento: hacia dónde sopla. Color de calma (verde) a temporal (rojo)
    const s = w.s, ux = Math.cos(w.dir), uy = -Math.sin(w.dir), px = -uy, py = ux;
    const col = `hsl(${Math.round(120 - 120 * s)},70%,${40 - 5 * s}%)`;
    const L0 = R - 22, wid = 4 + 5 * s;
    ctx.fillStyle = col; ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath();
    ctx.moveTo(cx + ux * L0, cy + uy * L0);
    ctx.lineTo(cx + ux * (L0 - 16) + px * (wid + 5), cy + uy * (L0 - 16) + py * (wid + 5));
    ctx.lineTo(cx + ux * (L0 - 14) + px * wid * 0.45, cy + uy * (L0 - 14) + py * wid * 0.45);
    ctx.lineTo(cx - ux * L0 + px * wid * 0.45, cy - uy * L0 + py * wid * 0.45);
    ctx.lineTo(cx - ux * L0 - px * wid * 0.45, cy - uy * L0 - py * wid * 0.45);
    ctx.lineTo(cx + ux * (L0 - 14) - px * wid * 0.45, cy + uy * (L0 - 14) - py * wid * 0.45);
    ctx.lineTo(cx + ux * (L0 - 16) - px * (wid + 5), cy + uy * (L0 - 16) - py * (wid + 5));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a3518'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();

    // textos
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f6ecd4'; ctx.font = 'bold 13px Georgia';
    ctx.fillText(Wind.label(s), 10, 147);
    ctx.font = '12px Georgia'; ctx.fillStyle = '#d9ccb0';
    ctx.textAlign = 'right'; ctx.fillText('del ' + Wind.fromName(w.dir), W - 10, 147); ctx.textAlign = 'left';
    for (let k = 0; k < 6; k++) {                       // barras de fuerza
      ctx.fillStyle = s * 6 > k + 0.15 ? col : 'rgba(255,255,255,.18)';
      ctx.fillRect(10 + k * 12, 168 - (k + 1) * 2.4, 9, (k + 1) * 2.4 + 2);
    }
    const c = Math.cos(ship.rel);
    const rel = !ship.sailUp ? 'vela arriada' : c > 0.5 ? 'a favor' : c < -0.5 ? 'en contra' : 'de través';
    ctx.fillStyle = ship.factor >= 1 ? '#9be38f' : '#ff9a7a'; ctx.font = 'bold 13px Georgia';
    ctx.textAlign = 'right'; ctx.fillText('×' + ship.factor.toFixed(1), W - 10, 170);
    ctx.textAlign = 'left'; ctx.fillStyle = '#d9ccb0'; ctx.font = '12px Georgia';
    ctx.fillText(rel, 10, 186);
    ctx.textAlign = 'right'; ctx.fillText((ship.v / 11).toFixed(1) + ' nudos', W - 10, 186);
  }
}
