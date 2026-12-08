// Mercancías del juego y sus iconos, dibujados con canvas en un estilo sencillo y antiguo
// (se ven igual en todos los móviles). Cada icono se pinta una vez en un lienzo de 24×24
// unidades a 3× y luego se copia donde haga falta.
const Goods = (() => {
  const LIST = {
    purpura:     'Tejidos de púrpura',
    joyas:       'Joyas',
    marfil:      'Marfil tallado',
    plata:       'Plata labrada',
    ceramica:    'Cerámica y ánforas',
    aceite:      'Aceite de oliva',
    vino:        'Vino',
    trigo:       'Trigo',
    verduras:    'Verduras y fruta',
    agua:        'Agua dulce',
    madera:      'Madera de cedro',
    lana:        'Lana',
    metales:     'Metales en bruto',
    herramientas:'Herramientas',
    arena:       'Arena para vidrio',
  };
  const OUT = '#3a2410';
  const P = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const fillStroke = (g, fill, lw = 1.2) => { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = OUT; g.stroke(); };
  const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };

  const DRAW = {
    purpura(g) {                         // pieza de tela teñida, doblada
      P(g, [[3, 8], [21, 6], [21, 18], [3, 20]]); fillStroke(g, '#7b2d8e');
      P(g, [[3, 8], [21, 6], [21, 10], [3, 12]]); fillStroke(g, '#a14bb5', 0.8);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(5, 15); g.lineTo(19, 13.5); g.stroke();
    },
    joyas(g) {                           // collar de oro con piedra
      g.beginPath(); g.arc(12, 9, 7.5, 0.15 * Math.PI, 0.85 * Math.PI); g.lineWidth = 2.4; g.strokeStyle = '#d4a52c'; g.stroke();
      circle(g, 12, 17.5, 3.4); fillStroke(g, '#2f7fb0');
      circle(g, 11, 16.5, 1); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
    },
    marfil(g) {                          // colmillo de marfil
      g.beginPath(); g.moveTo(4, 19); g.quadraticCurveTo(6, 5, 20, 4); g.quadraticCurveTo(10, 9, 9, 20); g.closePath(); fillStroke(g, '#efe3c2');
      g.strokeStyle = 'rgba(120,100,60,.5)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(7, 17); g.quadraticCurveTo(9, 9, 17, 6); g.stroke();
    },
    plata(g) {                           // crátera de plata
      g.beginPath(); g.moveTo(3, 7); g.lineTo(21, 7); g.quadraticCurveTo(20, 16, 13.5, 16.5); g.lineTo(10.5, 16.5); g.quadraticCurveTo(4, 16, 3, 7); g.closePath(); fillStroke(g, '#c9d0d6');
      P(g, [[10.5, 16.5], [13.5, 16.5], [15, 21], [9, 21]]); fillStroke(g, '#aab3bb');
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, 9); g.quadraticCurveTo(7, 13, 10, 14); g.stroke();
    },
    ceramica(g) {                        // ánfora
      g.beginPath(); g.moveTo(10, 3); g.lineTo(14, 3); g.lineTo(14, 6); g.quadraticCurveTo(19, 9, 17, 16); g.lineTo(12, 22); g.lineTo(7, 16);
      g.quadraticCurveTo(5, 9, 10, 6); g.closePath(); fillStroke(g, '#c0683a');
      g.strokeStyle = OUT; g.lineWidth = 1.1; g.beginPath(); g.moveTo(10, 6); g.quadraticCurveTo(6.5, 6, 7.5, 10); g.moveTo(14, 6); g.quadraticCurveTo(17.5, 6, 16.5, 10); g.stroke();
      g.strokeStyle = 'rgba(40,20,10,.55)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(8, 12); g.lineTo(16, 12); g.stroke();
    },
    aceite(g) {                          // rama de olivo con aceitunas
      g.strokeStyle = '#6b4a24'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(3, 20); g.quadraticCurveTo(10, 12, 21, 4); g.stroke();
      for (const [x, y, a] of [[8, 12, -0.9], [13, 11, 0.6], [15, 6, -0.9], [18, 8, 0.7]]) {
        g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 4, 1.4, 0, 0, Math.PI * 2); g.fillStyle = '#7d9a4a'; g.fill(); g.restore();
      }
      for (const [x, y] of [[9, 17], [13, 15.5], [16.5, 12.5]]) { g.beginPath(); g.ellipse(x, y, 2.2, 2.8, 0.4, 0, Math.PI * 2); fillStroke(g, '#4d5a1e', 0.8); }
    },
    vino(g) {                            // racimo de uvas
      for (const [x, y] of [[8, 9], [12, 9], [16, 9], [10, 13], [14, 13], [12, 17], [8, 13.5], [16, 13.5]]) { circle(g, x, y, 2.6); fillStroke(g, '#7a1f33', 0.8); }
      g.beginPath(); g.ellipse(15, 4.5, 4, 2, -0.4, 0, Math.PI * 2); g.fillStyle = '#6f9a42'; g.fill();
      g.strokeStyle = '#6b4a24'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(12, 6.5); g.lineTo(12, 3); g.stroke();
    },
    trigo(g) {                           // espiga de trigo
      g.strokeStyle = '#a87a24'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(12, 22); g.lineTo(12, 4); g.stroke();
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) {
        g.save(); g.translate(12 + s * 1.6, 6.5 + k * 3.3); g.rotate(s * 0.5); g.beginPath(); g.ellipse(0, 0, 1.6, 2.6, 0, 0, Math.PI * 2); fillStroke(g, '#e0b44a', 0.7); g.restore();
      }
    },
    verduras(g) {                        // granada y hoja
      g.beginPath(); g.ellipse(9, 9, 6, 3, -0.6, 0, Math.PI * 2); fillStroke(g, '#6f9a42', 0.9);
      circle(g, 13.5, 14.5, 6); fillStroke(g, '#c94b34');
      P(g, [[11.5, 8.8], [13.5, 7.2], [15.5, 8.8], [13.5, 9.8]]); fillStroke(g, '#a53a26', 0.7);
      circle(g, 11.5, 12.5, 1.4); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
    },
    agua(g) {                            // gota de agua
      g.beginPath(); g.moveTo(12, 2.5); g.bezierCurveTo(16, 9, 19, 12, 19, 15.5); g.arc(12, 15.5, 7, 0, Math.PI); g.bezierCurveTo(5, 12, 8, 9, 12, 2.5); g.closePath(); fillStroke(g, '#3c8fd0');
      g.beginPath(); g.ellipse(9.5, 15, 1.4, 2.6, 0.3, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
    },
    madera(g) {                          // cedro y tronco
      P(g, [[12, 2], [19, 11], [15.5, 11], [20, 16], [4, 16], [8.5, 11], [5, 11]]); fillStroke(g, '#3f6b3a');
      P(g, [[10.5, 16], [13.5, 16], [13.5, 21], [10.5, 21]]); fillStroke(g, '#7a4f28', 0.9);
    },
    lana(g) {                            // ovillo / vellón de lana
      for (const [x, y, r] of [[8, 13, 4.5], [12, 10, 5], [16, 13, 4.5], [12, 15, 5]]) { circle(g, x, y, r); g.fillStyle = '#f3efe4'; g.fill(); }
      for (const [x, y, r] of [[8, 13, 4.5], [12, 10, 5], [16, 13, 4.5], [12, 15, 5]]) { circle(g, x, y, r); g.lineWidth = 1; g.strokeStyle = OUT; g.stroke(); }
      for (const [x, y, r] of [[8, 13, 3.6], [12, 10, 4.1], [16, 13, 3.6], [12, 15, 4.1]]) { circle(g, x, y, r); g.fillStyle = '#f3efe4'; g.fill(); }
    },
    metales(g) {                         // lingote de "piel de buey" de cobre
      g.beginPath(); g.moveTo(3, 6); g.quadraticCurveTo(12, 9, 21, 6); g.quadraticCurveTo(18, 12, 21, 18); g.quadraticCurveTo(12, 15, 3, 18); g.quadraticCurveTo(6, 12, 3, 6); g.closePath();
      fillStroke(g, '#b8683a');
      g.strokeStyle = 'rgba(255,220,180,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, 8.5); g.quadraticCurveTo(12, 10.5, 18, 8.5); g.stroke();
    },
    herramientas(g) {                    // hacha / azuela
      g.strokeStyle = '#7a4f28'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, 21); g.lineTo(16, 5); g.stroke();
      g.beginPath(); g.moveTo(14, 4); g.quadraticCurveTo(21, 3, 22, 9); g.lineTo(17.5, 9.5); g.lineTo(15, 8); g.closePath(); fillStroke(g, '#9aa3a8');
    },
    arena(g) {                           // montón de arena con cuentas de vidrio
      g.beginPath(); g.moveTo(2, 20); g.quadraticCurveTo(12, 4, 22, 20); g.closePath(); fillStroke(g, '#e6cf92');
      for (const [x, y, c] of [[9, 16, '#3aa6b9'], [14, 14, '#58b56a'], [16.5, 18, '#3aa6b9']]) { circle(g, x, y, 1.7); fillStroke(g, c, 0.7); }
    },
  };

  const SCALE = 3, cache = {};
  function icon(id) {
    if (cache[id]) return cache[id];
    const cv = document.createElement('canvas'); cv.width = cv.height = 24 * SCALE;
    const g = cv.getContext('2d'); g.scale(SCALE, SCALE); g.lineJoin = 'round';
    (DRAW[id] || ((gg) => { circle(gg, 12, 12, 8); fillStroke(gg, '#999'); }))(g);
    return (cache[id] = cv);
  }
  const name = id => LIST[id] || id;
  const dataURL = id => icon(id).toDataURL();
  return { LIST, icon, name, dataURL, ids: Object.keys(LIST) };
})();
