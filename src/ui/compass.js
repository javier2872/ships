// Brújula (arriba a la izquierda): silueta de tu barco apuntando hacia su rumbo y flecha que indica
// hacia dónde sopla el viento donde está el barco (su tamaño y color, la fuerza). Debajo, los nudos.

export class Compass {
  static SCALE = 0.72; // se dibuja a 150×160 y se muestra al 72 % (108×115 px)
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(ship) {
    const cv = this.cv,
      ctx = this.ctx,
      k = Compass.SCALE,
      d = Math.min(2, window.devicePixelRatio || 1) * k,
      W = 150,
      H = 160;
    if (cv.width !== Math.round(W * d)) {
      cv.width = Math.round(W * d);
      cv.height = Math.round(H * d);
      cv.style.width = Math.round(W * k) + 'px';
      cv.style.height = Math.round(H * k) + 'px';
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const w = ship.wind,
      cx = 75,
      cy = 70,
      R = 58;

    // panel
    ctx.fillStyle = 'rgba(20,30,40,.55)';
    ctx.beginPath();
    ctx.roundRect(2, 2, W - 4, H - 4, 14);
    ctx.fill();

    // esfera
    const g = ctx.createRadialGradient(cx - 15, cy - 15, 5, cx, cy, R);
    g.addColorStop(0, '#f8eed6');
    g.addColorStop(1, '#d9c49a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3518';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,53,24,.6)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8,
        r0 = k % 4 === 0 ? R - 10 : k % 2 === 0 ? R - 7 : R - 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy - Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (R - 1), cy - Math.sin(a) * (R - 1));
      ctx.stroke();
    }
    // rosa de los vientos
    ctx.fillStyle = 'rgba(90,53,24,.18)';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4,
        r = k % 2 === 0 ? R - 14 : 12;
      ctx.lineTo(cx + Math.cos(a) * r, cy - Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3518';
    ctx.font = 'bold 12px Georgia';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [
      ['N', Math.PI / 2],
      ['E', 0],
      ['S', -Math.PI / 2],
      ['O', Math.PI],
    ].forEach(([t, a]) => ctx.fillText(t, cx + Math.cos(a) * (R - 18), cy - Math.sin(a) * (R - 18)));

    // flecha del viento: hacia dónde sopla. Color de calma (verde) a temporal (rojo)
    const s = w.s,
      ux = Math.cos(w.dir),
      uy = -Math.sin(w.dir),
      px = -uy,
      py = ux;
    const col = `hsl(${Math.round(120 - 120 * s)},70%,${40 - 5 * s}%)`;
    const L0 = R - 34 + 16 * s,
      wid = 3 + 6 * s;
    ctx.fillStyle = col;
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath();
    ctx.moveTo(cx + ux * L0, cy + uy * L0);
    ctx.lineTo(cx + ux * (L0 - 16) + px * (wid + 5), cy + uy * (L0 - 16) + py * (wid + 5));
    ctx.lineTo(cx + ux * (L0 - 14) + px * wid * 0.45, cy + uy * (L0 - 14) + py * wid * 0.45);
    ctx.lineTo(cx - ux * L0 + px * wid * 0.45, cy - uy * L0 + py * wid * 0.45);
    ctx.lineTo(cx - ux * L0 - px * wid * 0.45, cy - uy * L0 - py * wid * 0.45);
    ctx.lineTo(cx + ux * (L0 - 14) - px * wid * 0.45, cy + uy * (L0 - 14) - py * wid * 0.45);
    ctx.lineTo(cx + ux * (L0 - 16) - px * (wid + 5), cy + uy * (L0 - 16) - py * (wid + 5));
    ctx.closePath();
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    // tu barco: silueta en el centro que apunta hacia donde va la proa
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-ship.h);
    ctx.fillStyle = 'rgba(224,178,58,.95)';
    ctx.strokeStyle = '#3e2410';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(20, 0); // proa
    ctx.quadraticCurveTo(10, -8, -6, -7.5);
    ctx.lineTo(-15, -5);
    ctx.quadraticCurveTo(-19, 0, -15, 5);
    ctx.lineTo(-6, 7.5);
    ctx.quadraticCurveTo(10, 8, 20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(62,36,16,.7)';
    ctx.lineWidth = 2; // verga
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(0, 9);
    ctx.stroke();
    ctx.restore();

    // velocidad
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f6ecd4';
    ctx.font = 'bold 17px Georgia';
    ctx.fillText((ship.groundSpeed / 11).toFixed(1) + ' nudos', cx, 150);
  }
}
