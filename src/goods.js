// Mercancías del juego, sus iconos y de qué se hace cada una (cadenas de producción).
// Iconos dibujados con canvas en un estilo sencillo y antiguo
// (se ven igual en todos los móviles). Cada icono se pinta una vez en un lienzo de 24×24
// unidades a 3× y luego se copia donde haga falta.
const Goods = (() => {
  const LIST = {
    tejidos:     'Tejidos',
    joyas:       'Joyas',
    marfil:      'Marfil',
    plata:       'Plata',
    ceramica:    'Cerámica y ánforas',
    aceite:      'Aceite de oliva',
    vino:        'Vino',
    trigo:       'Trigo',
    verduras:    'Verduras y fruta',
    madera:      'Madera de cedro',
    lana:        'Lana',
    hierro:      'Hierro',
    herramientas:'Herramientas',
    arena:       'Arena',
    vidrio:      'Vidrio',
  };
  // productos elaborados: de qué materias se hacen. Lo que no está aquí es materia prima
  // (sale de la tierra de la ciudad o llega por caravana / por mar)
  const RECIPES = {
    ceramica:     ['madera'],            // leña para los hornos de alfarero
    aceite:       ['ceramica'],          // ánforas para guardarlo y transportarlo
    vino:         ['ceramica'],
    tejidos:      ['lana'],              // teñida con la púrpura del múrex local
    herramientas: ['hierro', 'madera'],  // cabeza de hierro y mango de madera
    joyas:        ['plata', 'marfil'],
    vidrio:       ['arena', 'madera'],   // cuentas y frasquitos; leña para los hornos
  };
  const OUT = '#3a2410';
  const P = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  const fillStroke = (g, fill, lw = 1.2) => { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = OUT; g.stroke(); };
  const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };

  const DRAW = {
    tejidos(g) {                         // pila de telas dobladas con aguja e hilo
      const cloth = (y, c, c2) => {
        g.beginPath(); g.moveTo(3, y); g.lineTo(19, y); g.quadraticCurveTo(21, y + 2, 19, y + 4.5); g.lineTo(3, y + 4.5); g.closePath(); fillStroke(g, c, 1);
        g.beginPath(); g.moveTo(15, y + 0.3); g.quadraticCurveTo(17.5, y + 2.2, 15, y + 4.2); g.strokeStyle = c2; g.lineWidth = 0.9; g.stroke();
      };
      cloth(15.5, '#e8dcc0', '#b8a882');
      cloth(11, '#b23a3a', '#7e2323');
      cloth(6.5, '#7b2d8e', '#55196a');
      g.strokeStyle = '#8c949a'; g.lineWidth = 1.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, 2.5); g.lineTo(15, 5); g.stroke();
      g.beginPath(); g.ellipse(7, 2.8, 1, 0.45, 0.27, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      g.strokeStyle = '#d4a52c'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, 2.5); g.quadraticCurveTo(2, 3, 3, 6.3); g.stroke();
    },
    joyas(g) {                           // diamante tallado
      P(g, [[6, 8], [9, 4], [15, 4], [18, 8], [12, 21]]); fillStroke(g, '#9fdcf2');
      P(g, [[6, 8], [18, 8], [12, 21]]); fillStroke(g, '#6cc3e6', 0.9);
      g.strokeStyle = OUT; g.lineWidth = 0.8; g.beginPath();
      g.moveTo(9, 4); g.lineTo(10.5, 8); g.lineTo(12, 4); g.lineTo(13.5, 8); g.lineTo(15, 4);
      g.moveTo(10.5, 8); g.lineTo(12, 21); g.lineTo(13.5, 8); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.85)'; P(g, [[8, 7.5], [9.5, 5], [10, 7.5]]); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(20, 3); g.lineTo(20, 6); g.moveTo(18.5, 4.5); g.lineTo(21.5, 4.5); g.stroke();
    },
    marfil(g) {                          // colmillo de marfil
      g.beginPath(); g.moveTo(4, 19); g.quadraticCurveTo(6, 5, 20, 4); g.quadraticCurveTo(10, 9, 9, 20); g.closePath(); fillStroke(g, '#efe3c2');
      g.strokeStyle = 'rgba(120,100,60,.5)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(7, 17); g.quadraticCurveTo(9, 9, 17, 6); g.stroke();
    },
    plata(g) {                           // barras de plata apiladas
      const bar = (x, y) => { P(g, [[x, y], [x + 9, y], [x + 11, y + 4], [x - 2, y + 4]]); fillStroke(g, '#d7dde2', 1);
        P(g, [[x + 0.6, y + 0.6], [x + 8.4, y + 0.6], [x + 9, y + 1.8], [x, y + 1.8]]); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill(); };
      g.save(); g.translate(0, 0);
      P(g, [[3, 15], [12, 15], [13.5, 19.5], [1.5, 19.5]]); fillStroke(g, '#bfc7ce');
      P(g, [[12.5, 15], [21.5, 15], [23, 19.5], [11, 19.5]]); fillStroke(g, '#bfc7ce');
      bar(7.5, 10.5);
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.7)'; P(g, [[4, 15.6], [11.5, 15.6], [12, 16.8], [3.6, 16.8]]); g.fill();
      P(g, [[13.5, 15.6], [21, 15.6], [21.5, 16.8], [13.1, 16.8]]); g.fill();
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
    madera(g) {                          // cedro y tronco
      P(g, [[12, 2], [19, 11], [15.5, 11], [20, 16], [4, 16], [8.5, 11], [5, 11]]); fillStroke(g, '#3f6b3a');
      P(g, [[10.5, 16], [13.5, 16], [13.5, 21], [10.5, 21]]); fillStroke(g, '#7a4f28', 0.9);
    },
    lana(g) {                            // ovillo / vellón de lana
      for (const [x, y, r] of [[8, 13, 4.5], [12, 10, 5], [16, 13, 4.5], [12, 15, 5]]) { circle(g, x, y, r); g.fillStyle = '#f3efe4'; g.fill(); }
      for (const [x, y, r] of [[8, 13, 4.5], [12, 10, 5], [16, 13, 4.5], [12, 15, 5]]) { circle(g, x, y, r); g.lineWidth = 1; g.strokeStyle = OUT; g.stroke(); }
      for (const [x, y, r] of [[8, 13, 3.6], [12, 10, 4.1], [16, 13, 3.6], [12, 15, 4.1]]) { circle(g, x, y, r); g.fillStyle = '#f3efe4'; g.fill(); }
    },
    hierro(g) {                          // piedra de mineral de hierro
      P(g, [[3, 16], [5, 9], [10, 5], [16, 6], [21, 11], [20, 18], [12, 21], [6, 20]]); fillStroke(g, '#5f5a58');
      P(g, [[5, 9], [10, 5], [16, 6], [13, 10], [8, 11]]); fillStroke(g, '#7a7472', 0.7);
      P(g, [[16, 6], [21, 11], [20, 18], [15, 14], [13, 10]]); fillStroke(g, '#4a4544', 0.7);
      g.strokeStyle = '#a5472c'; g.lineWidth = 1.3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(6, 15); g.lineTo(9, 13); g.lineTo(11, 16); g.moveTo(14, 17); g.lineTo(17, 15.5); g.stroke();
      for (const [x, y] of [[8, 17.5], [16, 11], [11, 8.5]]) { circle(g, x, y, 0.9); g.fillStyle = '#c2683f'; g.fill(); }
    },
    herramientas(g) {                    // martillo
      g.save(); g.translate(12, 12); g.rotate(-0.6);
      P(g, [[-1.4, -3], [1.4, -3], [1.4, 10], [-1.4, 10]]); fillStroke(g, '#8a5a2e');
      P(g, [[-7.5, -8], [6.5, -8], [7.5, -6.5], [7.5, -2.5], [6.5, -1], [-7.5, -1]]); fillStroke(g, '#8f989e');
      P(g, [[-7, -7.4], [6.2, -7.4], [6.8, -6.2], [-7, -6.2]]); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
      g.restore();
    },
    arena(g) {                           // montón de arena con cuentas de vidrio
      g.beginPath(); g.moveTo(2, 20); g.quadraticCurveTo(12, 4, 22, 20); g.closePath(); fillStroke(g, '#e6cf92');
      for (const [x, y, c] of [[9, 16, '#3aa6b9'], [14, 14, '#58b56a'], [16.5, 18, '#3aa6b9']]) { circle(g, x, y, 1.7); fillStroke(g, c, 0.7); }
    },
    vidrio(g) {                          // frasquito de perfume de vidrio con franjas de colores
      g.beginPath(); g.moveTo(10, 3); g.lineTo(14, 3); g.lineTo(14, 7); g.quadraticCurveTo(19, 10, 18, 16); g.quadraticCurveTo(17, 21, 12, 21);
      g.quadraticCurveTo(7, 21, 6, 16); g.quadraticCurveTo(5, 10, 10, 7); g.closePath(); fillStroke(g, '#2d5fa8');
      g.lineWidth = 1.3; g.strokeStyle = '#f2d24a'; g.beginPath(); g.moveTo(7, 12); g.lineTo(9, 10.5); g.lineTo(11, 12); g.lineTo(13, 10.5); g.lineTo(15, 12); g.lineTo(17, 10.5); g.stroke();
      g.strokeStyle = '#f4f1e6'; g.beginPath(); g.moveTo(6.6, 15.5); g.lineTo(9, 14); g.lineTo(12, 15.5); g.lineTo(15, 14); g.lineTo(17.4, 15.5); g.stroke();
      g.strokeStyle = '#3aa6b9'; g.beginPath(); g.moveTo(8, 18.5); g.lineTo(12, 17.5); g.lineTo(16, 18.5); g.stroke();
      P(g, [[9.5, 2], [14.5, 2], [14.5, 4], [9.5, 4]]); fillStroke(g, '#2d5fa8', 0.9);
      g.beginPath(); g.ellipse(9, 14, 0.8, 2.2, 0.2, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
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
  const inputs = id => RECIPES[id] || [];
  const isRaw = id => !RECIPES[id];
  return { LIST, RECIPES, icon, name, dataURL, inputs, isRaw, ids: Object.keys(LIST) };
})();
