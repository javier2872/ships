// Iconos de la interfaz que no son mercancías (moneda, marinero, armas, símbolos de las facciones),
// dibujados con canvas en
// el mismo estilo que los de las mercancías (24×24 unidades a 3×, cacheados).
const OUT = '#3a2410';
const fs = (g, fill, lw = 1.2) => {
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = lw;
  g.strokeStyle = OUT;
  g.stroke();
};

const DRAW = {
  moneda(g) {
    // moneda de plata con un barco grabado
    g.beginPath();
    g.arc(12, 12, 9, 0, Math.PI * 2);
    fs(g, '#d9d4c4', 1.4);
    g.beginPath();
    g.arc(12, 12, 6.8, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(58,36,16,.5)';
    g.lineWidth = 0.8;
    g.stroke();
    g.beginPath();
    g.moveTo(7, 13);
    g.lineTo(17, 13);
    g.quadraticCurveTo(16, 16, 12, 16);
    g.quadraticCurveTo(8, 16, 7, 13);
    g.fillStyle = '#7a6a4a';
    g.fill();
    g.beginPath();
    g.moveTo(12, 13);
    g.lineTo(12, 7.5);
    g.strokeStyle = '#7a6a4a';
    g.lineWidth = 0.9;
    g.stroke();
    g.beginPath();
    g.moveTo(9.5, 8.5);
    g.lineTo(14.5, 8.5);
    g.lineTo(14, 11.5);
    g.lineTo(10, 11.5);
    g.closePath();
    g.fillStyle = '#9a8a66';
    g.fill();
  },
  marinero(g) {
    // marinero con gorro cónico
    g.beginPath();
    g.moveTo(6, 22);
    g.quadraticCurveTo(6, 14, 12, 14);
    g.quadraticCurveTo(18, 14, 18, 22);
    g.closePath();
    fs(g, '#8c5a9e');
    g.beginPath();
    g.arc(12, 10, 3.8, 0, Math.PI * 2);
    fs(g, '#c89068');
    g.beginPath();
    g.moveTo(8, 8.5);
    g.lineTo(12, 2);
    g.lineTo(16, 8.5);
    g.closePath();
    fs(g, '#e8dcc0', 1);
  },
  espadas(g) {
    // espada corta (xiphos) de hoja de laurel, con guarda y pomo
    g.beginPath();
    g.moveTo(20.5, 3.5);
    g.quadraticCurveTo(19.5, 8, 11.5, 13.5);
    g.lineTo(10.5, 12.5);
    g.quadraticCurveTo(16, 4.5, 20.5, 3.5);
    g.closePath();
    fs(g, '#c9cdd2', 1);
    g.beginPath();
    g.moveTo(8, 11);
    g.lineTo(13, 16);
    g.strokeStyle = OUT;
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(8, 11);
    g.lineTo(13, 16);
    g.strokeStyle = '#c8a24a';
    g.lineWidth = 1.6;
    g.stroke();
    g.beginPath();
    g.moveTo(10.5, 15.5);
    g.lineTo(5.5, 20.5);
    g.strokeStyle = OUT;
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(10.5, 15.5);
    g.lineTo(5.5, 20.5);
    g.strokeStyle = '#7a4a26';
    g.lineWidth = 1.6;
    g.stroke();
    g.beginPath();
    g.arc(4.5, 21.5, 1.8, 0, Math.PI * 2);
    fs(g, '#c8a24a', 1);
  },
  lanzas(g) {
    // lanza
    g.beginPath();
    g.moveTo(4, 21);
    g.lineTo(17, 8);
    g.strokeStyle = OUT;
    g.lineWidth = 2.4;
    g.stroke();
    g.beginPath();
    g.moveTo(4, 21);
    g.lineTo(17, 8);
    g.strokeStyle = '#9a6a38';
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.moveTo(15, 6.5);
    g.lineTo(21.5, 2.5);
    g.lineTo(17.5, 9);
    g.closePath();
    fs(g, '#b8bcc0', 1);
  },
  arcos(g) {
    // arco con flecha
    g.beginPath();
    g.moveTo(6, 3);
    g.quadraticCurveTo(20, 12, 6, 21);
    g.strokeStyle = OUT;
    g.lineWidth = 2.6;
    g.stroke();
    g.beginPath();
    g.moveTo(6, 3);
    g.quadraticCurveTo(20, 12, 6, 21);
    g.strokeStyle = '#a0703a';
    g.lineWidth = 1.4;
    g.stroke();
    g.beginPath();
    g.moveTo(6, 3);
    g.lineTo(6, 21);
    g.strokeStyle = '#e8dcc0';
    g.lineWidth = 0.8;
    g.stroke();
    g.beginPath();
    g.moveTo(3, 12);
    g.lineTo(19, 12);
    g.strokeStyle = OUT;
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.moveTo(21, 12);
    g.lineTo(18, 10);
    g.lineTo(18, 14);
    g.closePath();
    fs(g, '#b8bcc0', 0.8);
  },
  alef(g) {
    // letra fenicia alef (𐤀, «buey»): símbolo de los fenicios
    g.beginPath();
    g.arc(12, 12, 10.5, 0, Math.PI * 2);
    g.fillStyle = '#f3e6c4';
    g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = '#d9b870';
    g.stroke();
    g.beginPath();
    g.arc(12, 12, 8.8, 0, Math.PI * 2);
    g.lineWidth = 0.7;
    g.strokeStyle = 'rgba(90,29,107,.45)';
    g.stroke();
    g.strokeStyle = '#5a1d6b';
    g.lineWidth = 2.3;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(5.5, 9);
    g.lineTo(17.5, 6.8);
    g.lineTo(15.8, 17);
    g.closePath();
    g.moveTo(9.2, 4.2);
    g.lineTo(12.6, 19.6);
    g.stroke();
  },
  escudos(g) {
    // escudo redondo
    g.beginPath();
    g.arc(12, 12, 9, 0, Math.PI * 2);
    fs(g, '#b5763a', 1.4);
    g.beginPath();
    g.arc(12, 12, 6, 0, Math.PI * 2);
    g.strokeStyle = '#7b2d8e';
    g.lineWidth = 2;
    g.stroke();
    g.beginPath();
    g.arc(12, 12, 2.4, 0, Math.PI * 2);
    fs(g, '#d9c27a', 1);
  },
};

const SCALE = 3,
  cache = {};
// símbolo de cada facción, delante del nombre de sus ciudades
export const FACTION_EMBLEM = { fenicios: 'alef' };

export const Icons = {
  icon(id) {
    if (cache[id]) return cache[id];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 24 * SCALE;
    const g = cv.getContext('2d');
    g.scale(SCALE, SCALE);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    DRAW[id](g);
    return (cache[id] = cv);
  },
  dataURL(id) {
    return Icons.icon(id).toDataURL();
  },
};
