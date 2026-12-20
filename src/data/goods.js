// Mercancías del juego, sus iconos y de qué se hace cada una (cadenas de producción).
// Iconos dibujados con canvas en un estilo sencillo y antiguo
// (se ven igual en todos los móviles). Cada icono se pinta una vez en un lienzo de 24×24
// unidades a 3× y luego se copia donde haga falta.
import { iconMaker } from '../core/icon_canvas.js';

export const Goods = (() => {
  const LIST = {
    telas: 'Telas',
    purpura: 'Púrpura',
    bronce: 'Bronce',
    cobre: 'Cobre',
    ceramica: 'Cerámica',
    aceite: 'Aceite de oliva',
    vino: 'Vino',
    trigo: 'Trigo',
    madera: 'Madera',
    lana: 'Lana',
    hierro: 'Hierro',
    herramientas: 'Herramientas',
    carne: 'Carne',
    sal: 'Sal',
    pescado: 'Pescado salado',
    cuero: 'Cuero',
    frutas: 'Frutas',
  };
  // productos elaborados: de qué materias se hacen. Lo que no está aquí es materia prima
  // (sale de la tierra de la ciudad o llega por caravana / por mar)
  const RECIPES = {
    aceite: ['ceramica'], // ánforas para guardarlo y transportarlo
    vino: ['ceramica'],
    telas: ['lana', 'purpura'], // lana teñida con púrpura: los famosos paños púrpura fenicios
    herramientas: ['hierro', 'madera'], // cabeza de hierro y mango de madera
    pescado: ['sal'], // salado con la sal de las salinas
    bronce: ['cobre'], // cobre fundido (el estaño llegaba de muy lejos: en el juego no se cuenta)
  };
  // precio base de cada mercancía (en monedas). Los elaborados valen más que sus materias primas.
  // El precio real en cada ciudad depende de si la produce o la necesita y de sus existencias
  // (src/game/market.js)
  const PRICES = {
    trigo: 8,
    lana: 10,
    madera: 9,
    hierro: 16,
    cobre: 14,
    bronce: 38,
    carne: 10,
    cuero: 12,
    sal: 6,
    frutas: 7,
    ceramica: 8,
    purpura: 30, // tinte de múrice: miles de caracolas para un poco de tinte
    aceite: 22,
    vino: 24,
    telas: 60,
    herramientas: 36,
    pescado: 16,
  };
  // espacio que ocupa una unidad en la bodega y en el almacén (una ánfora de vino no ocupa lo mismo
  // que un saco de trigo): ½ barras y frascos pequeños, 1 lo normal, 1½ ánforas y fardos medianos,
  // 2 sacos y fardos grandes, 3 troncos
  const SIZE = {
    purpura: 0.5,
    cobre: 1,
    bronce: 1,
    hierro: 1,
    sal: 1,
    cuero: 1,
    telas: 1,
    herramientas: 1,
    aceite: 1.5,
    vino: 1.5,
    carne: 1.5,
    frutas: 1.5,
    pescado: 1.5,
    trigo: 2,
    lana: 2,
    ceramica: 2,
    madera: 3,
  };
  // nivel de cada mercancía: una ciudad la produce o la necesita solo desde su tamaño
  // (1 pueblo, 2 villa, 3 ciudad, 4 metrópolis; src/game/city_level.js)
  const TIER = {
    madera: 1,
    trigo: 1,
    frutas: 1,
    lana: 1,
    sal: 1,
    hierro: 2,
    cobre: 2,
    ceramica: 2,
    carne: 2,
    cuero: 2,
    pescado: 2,
    aceite: 3,
    vino: 3,
    herramientas: 3,
    bronce: 3,
    telas: 4,
    purpura: 4,
  };
  // cargas que solo dan los piratas de los bajos fondos (contrabando): no se compran ni se venden
  // en ningún mercado ni se guardan en el almacén; ocupan bodega como las mercancías
  const SPECIAL = {
    armas: { name: 'Cajas de armas', size: 1, price: 20 },
    paquetes: { name: 'Fardos sin marcar', size: 2, price: 25 },
    gente: { name: 'Pasajeros', size: 1, price: 15 },
    carta: { name: 'Carta sellada', size: 0, price: 0 }, // las cartas del rey (state_royal.js): no ocupa ni se vende
  };
  const OUT = '#3a2410';
  const P = (g, pts) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  const fillStroke = (g, fill, lw = 1.2) => {
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = lw;
    g.strokeStyle = OUT;
    g.stroke();
  };
  const circle = (g, x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
  };

  const DRAW = {
    armas(g) {
      // caja de madera con puntas de lanza y una empuñadura asomando
      g.strokeStyle = OUT;
      g.lineWidth = 1.3;
      for (const [x0, y0, x1, y1] of [
        [7, 11, 4, 3],
        [12, 11, 12, 2.5],
      ]) {
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      P(g, [
        [2.5, 4.5],
        [4, 1],
        [5.5, 4.5],
      ]);
      fillStroke(g, '#c9cdd2', 0.8);
      P(g, [
        [10.5, 3.5],
        [12, 0],
        [13.5, 3.5],
      ]);
      fillStroke(g, '#c9cdd2', 0.8);
      g.beginPath();
      g.moveTo(17, 11);
      g.lineTo(18.5, 5);
      g.lineWidth = 2.4;
      g.stroke();
      g.beginPath();
      g.moveTo(15.5, 6.5);
      g.lineTo(21, 7.8);
      g.strokeStyle = '#c8a24a';
      g.lineWidth = 1.6;
      g.stroke();
      g.beginPath();
      g.rect(2, 10, 20, 11);
      fillStroke(g, '#a8713c');
      g.strokeStyle = 'rgba(58,36,16,.6)';
      g.lineWidth = 0.9;
      for (const y of [13.7, 17.4]) {
        g.beginPath();
        g.moveTo(2, y);
        g.lineTo(22, y);
        g.stroke();
      }
    },
    paquetes(g) {
      // fardo atado con cuerda y una marca de interrogación: nadie sabe qué lleva
      g.beginPath();
      g.moveTo(3, 8);
      g.quadraticCurveTo(12, 4, 21, 8);
      g.lineTo(21, 19);
      g.quadraticCurveTo(12, 22, 3, 19);
      g.closePath();
      fillStroke(g, '#b9a37a');
      g.strokeStyle = '#6e4a22';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(12, 5.3);
      g.lineTo(12, 20.8);
      g.moveTo(3, 13.5);
      g.quadraticCurveTo(12, 11, 21, 13.5);
      g.stroke();
      g.fillStyle = '#3a2410';
      g.font = 'bold 8px serif';
      g.textAlign = 'center';
      g.fillText('?', 7.3, 19);
    },
    gente(g) {
      // dos pasajeros con manto
      const person = (x, c) => {
        circle(g, x, 7, 3);
        fillStroke(g, '#c99a6e', 1);
        g.beginPath();
        g.moveTo(x - 5, 21);
        g.quadraticCurveTo(x - 4.5, 11, x, 10.5);
        g.quadraticCurveTo(x + 4.5, 11, x + 5, 21);
        g.closePath();
        fillStroke(g, c, 1);
      };
      person(15.5, '#6f7f8c');
      person(8.5, '#8e5a3a');
    },
    carta(g) {
      // rollo de papiro atado con un cordón y sellado con cera púrpura
      g.beginPath();
      g.roundRect(3, 7, 18, 10, 3);
      fillStroke(g, '#e6d3a1');
      g.beginPath();
      g.ellipse(4, 12, 1.8, 5, 0, 0, Math.PI * 2);
      fillStroke(g, '#d4bd85', 1);
      g.strokeStyle = '#8a6a3a';
      g.lineWidth = 0.7;
      for (const x of [8, 13, 17]) {
        g.beginPath();
        g.moveTo(x, 8.5);
        g.lineTo(x, 15.5);
        g.stroke();
      }
      g.strokeStyle = '#6b3a1a';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(12, 6);
      g.lineTo(12, 18);
      g.stroke();
      circle(g, 12, 15.5, 3.2);
      fillStroke(g, '#7b2d8e', 1);
      g.fillStyle = 'rgba(255,220,255,.6)';
      g.fillRect(11, 14.2, 1.4, 1.4);
    },
    telas(g) {
      // pila de telas dobladas con aguja e hilo
      const cloth = (y, c, c2) => {
        g.beginPath();
        g.moveTo(3, y);
        g.lineTo(19, y);
        g.quadraticCurveTo(21, y + 2, 19, y + 4.5);
        g.lineTo(3, y + 4.5);
        g.closePath();
        fillStroke(g, c, 1);
        g.beginPath();
        g.moveTo(15, y + 0.3);
        g.quadraticCurveTo(17.5, y + 2.2, 15, y + 4.2);
        g.strokeStyle = c2;
        g.lineWidth = 0.9;
        g.stroke();
      };
      cloth(15.5, '#e8dcc0', '#b8a882');
      cloth(11, '#b23a3a', '#7e2323');
      cloth(6.5, '#7b2d8e', '#55196a');
      g.strokeStyle = '#8c949a';
      g.lineWidth = 1.3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(6, 2.5);
      g.lineTo(15, 5);
      g.stroke();
      g.beginPath();
      g.ellipse(7, 2.8, 1, 0.45, 0.27, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = '#d4a52c';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(6, 2.5);
      g.quadraticCurveTo(2, 3, 3, 6.3);
      g.stroke();
    },
    cobre(g) {
      // lingote de cobre con forma de piel de buey (así viajaba el cobre de Chipre por el mar)
      const hide = (dx, dy, c) => {
        g.beginPath();
        g.moveTo(3 + dx, 9 + dy);
        g.quadraticCurveTo(8 + dx, 11 + dy, 12 + dx, 9.5 + dy);
        g.quadraticCurveTo(16 + dx, 11 + dy, 21 + dx, 9 + dy);
        g.quadraticCurveTo(18.5 + dx, 13.5 + dy, 21 + dx, 18 + dy);
        g.quadraticCurveTo(16 + dx, 16 + dy, 12 + dx, 17.5 + dy);
        g.quadraticCurveTo(8 + dx, 16 + dy, 3 + dx, 18 + dy);
        g.quadraticCurveTo(5.5 + dx, 13.5 + dy, 3 + dx, 9 + dy);
        g.closePath();
        fillStroke(g, c);
      };
      hide(0, 2.5, '#8e4a26');
      hide(0, -2.5, '#c8733e');
      g.fillStyle = 'rgba(255,220,180,.55)';
      g.beginPath();
      g.ellipse(9.5, 9.6, 3.2, 0.9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(70,150,120,.7)'; // verdín
      for (const [x, y] of [
        [15.5, 12],
        [6.5, 12.6],
      ])
        g.fillRect(x, y, 1.3, 1.3);
    },
    bronce(g) {
      // cuenco de bronce fenicio (pátera) con el ombligo en el centro y un friso grabado
      g.beginPath();
      g.ellipse(12, 10, 10, 4.2, 0, 0, Math.PI * 2);
      fillStroke(g, '#c9963e');
      g.beginPath();
      g.moveTo(2, 10);
      g.quadraticCurveTo(3, 19, 12, 19.5);
      g.quadraticCurveTo(21, 19, 22, 10);
      g.quadraticCurveTo(12, 15, 2, 10);
      g.closePath();
      fillStroke(g, '#9a6a26');
      g.beginPath();
      g.ellipse(12, 10, 7, 2.8, 0, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(90,55,15,.7)';
      g.lineWidth = 0.8;
      g.setLineDash([1.1, 1]);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.ellipse(12, 10, 2.4, 1.1, 0, 0, Math.PI * 2);
      fillStroke(g, '#e2b45c', 0.8);
      g.strokeStyle = 'rgba(255,235,180,.8)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(5, 15);
      g.quadraticCurveTo(8, 18, 12, 18.2);
      g.stroke();
    },
    ceramica(g) {
      // ánfora de cerámica (arcilla de la propia ciudad)
      g.beginPath();
      g.moveTo(10, 3);
      g.lineTo(14, 3);
      g.lineTo(14, 6);
      g.quadraticCurveTo(19, 9, 17, 16);
      g.lineTo(12, 22);
      g.lineTo(7, 16);
      g.quadraticCurveTo(5, 9, 10, 6);
      g.closePath();
      fillStroke(g, '#c0683a');
      g.strokeStyle = OUT;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(10, 6);
      g.quadraticCurveTo(6.5, 6, 7.5, 10);
      g.moveTo(14, 6);
      g.quadraticCurveTo(17.5, 6, 16.5, 10);
      g.stroke();
      g.strokeStyle = 'rgba(40,20,10,.55)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(8, 12);
      g.lineTo(16, 12);
      g.stroke();
    },
    aceite(g) {
      // rama de olivo con aceitunas
      g.strokeStyle = '#6b4a24';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(3, 20);
      g.quadraticCurveTo(10, 12, 21, 4);
      g.stroke();
      for (const [x, y, a] of [
        [8, 12, -0.9],
        [13, 11, 0.6],
        [15, 6, -0.9],
        [18, 8, 0.7],
      ]) {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.beginPath();
        g.ellipse(0, 0, 4, 1.4, 0, 0, Math.PI * 2);
        g.fillStyle = '#7d9a4a';
        g.fill();
        g.restore();
      }
      for (const [x, y] of [
        [9, 17],
        [13, 15.5],
        [16.5, 12.5],
      ]) {
        g.beginPath();
        g.ellipse(x, y, 2.2, 2.8, 0.4, 0, Math.PI * 2);
        fillStroke(g, '#4d5a1e', 0.8);
      }
    },
    vino(g) {
      // racimo de uvas
      for (const [x, y] of [
        [8, 9],
        [12, 9],
        [16, 9],
        [10, 13],
        [14, 13],
        [12, 17],
        [8, 13.5],
        [16, 13.5],
      ]) {
        circle(g, x, y, 2.6);
        fillStroke(g, '#7a1f33', 0.8);
      }
      g.beginPath();
      g.ellipse(15, 4.5, 4, 2, -0.4, 0, Math.PI * 2);
      g.fillStyle = '#6f9a42';
      g.fill();
      g.strokeStyle = '#6b4a24';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(12, 6.5);
      g.lineTo(12, 3);
      g.stroke();
    },
    trigo(g) {
      // espiga de trigo
      g.strokeStyle = '#a87a24';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(12, 22);
      g.lineTo(12, 4);
      g.stroke();
      for (let k = 0; k < 4; k++)
        for (const s of [-1, 1]) {
          g.save();
          g.translate(12 + s * 1.6, 6.5 + k * 3.3);
          g.rotate(s * 0.5);
          g.beginPath();
          g.ellipse(0, 0, 1.6, 2.6, 0, 0, Math.PI * 2);
          fillStroke(g, '#e0b44a', 0.7);
          g.restore();
        }
    },
    madera(g) {
      // pila de tres troncos cortados: dos abajo y uno encima, con los anillos en la punta
      for (const [x, y] of [
        [3, 15.5],
        [3, 8.5],
        [7, 12],
      ].sort((a, b) => a[1] - b[1])) {
        // el cuerpo del tronco (corteza)
        g.beginPath();
        g.roundRect(x, y - 3.3, 12, 6.6, 2.5);
        fillStroke(g, '#7a4f28', 0.9);
        g.strokeStyle = '#5a3518';
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(x + 2, y - 1);
        g.lineTo(x + 9, y - 1);
        g.moveTo(x + 3, y + 1.4);
        g.lineTo(x + 10, y + 1.4);
        g.stroke();
        // la punta cortada, con sus anillos
        g.beginPath();
        g.ellipse(x + 12, y, 3, 3.4, 0, 0, Math.PI * 2);
        fillStroke(g, '#e2b878', 0.9);
        g.beginPath();
        g.ellipse(x + 12, y, 1.7, 2, 0, 0, Math.PI * 2);
        g.strokeStyle = '#a8763c';
        g.lineWidth = 0.7;
        g.stroke();
        g.fillStyle = '#8a5a2c';
        g.fillRect(x + 11.6, y - 0.4, 0.8, 0.8);
      }
    },
    lana(g) {
      // ovillo / vellón de lana
      for (const [x, y, r] of [
        [8, 13, 4.5],
        [12, 10, 5],
        [16, 13, 4.5],
        [12, 15, 5],
      ]) {
        circle(g, x, y, r);
        g.fillStyle = '#f3efe4';
        g.fill();
      }
      for (const [x, y, r] of [
        [8, 13, 4.5],
        [12, 10, 5],
        [16, 13, 4.5],
        [12, 15, 5],
      ]) {
        circle(g, x, y, r);
        g.lineWidth = 1;
        g.strokeStyle = OUT;
        g.stroke();
      }
      for (const [x, y, r] of [
        [8, 13, 3.6],
        [12, 10, 4.1],
        [16, 13, 3.6],
        [12, 15, 4.1],
      ]) {
        circle(g, x, y, r);
        g.fillStyle = '#f3efe4';
        g.fill();
      }
    },
    hierro(g) {
      // piedra de mineral de hierro
      P(g, [
        [3, 16],
        [5, 9],
        [10, 5],
        [16, 6],
        [21, 11],
        [20, 18],
        [12, 21],
        [6, 20],
      ]);
      fillStroke(g, '#5f5a58');
      P(g, [
        [5, 9],
        [10, 5],
        [16, 6],
        [13, 10],
        [8, 11],
      ]);
      fillStroke(g, '#7a7472', 0.7);
      P(g, [
        [16, 6],
        [21, 11],
        [20, 18],
        [15, 14],
        [13, 10],
      ]);
      fillStroke(g, '#4a4544', 0.7);
      g.strokeStyle = '#a5472c';
      g.lineWidth = 1.3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(6, 15);
      g.lineTo(9, 13);
      g.lineTo(11, 16);
      g.moveTo(14, 17);
      g.lineTo(17, 15.5);
      g.stroke();
      for (const [x, y] of [
        [8, 17.5],
        [16, 11],
        [11, 8.5],
      ]) {
        circle(g, x, y, 0.9);
        g.fillStyle = '#c2683f';
        g.fill();
      }
    },
    herramientas(g) {
      // martillo
      g.save();
      g.translate(12, 12);
      g.rotate(-0.6);
      P(g, [
        [-1.4, -3],
        [1.4, -3],
        [1.4, 10],
        [-1.4, 10],
      ]);
      fillStroke(g, '#8a5a2e');
      P(g, [
        [-7.5, -8],
        [6.5, -8],
        [7.5, -6.5],
        [7.5, -2.5],
        [6.5, -1],
        [-7.5, -1],
      ]);
      fillStroke(g, '#8f989e');
      P(g, [
        [-7, -7.4],
        [6.2, -7.4],
        [6.8, -6.2],
        [-7, -6.2],
      ]);
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fill();
      g.restore();
    },
    carne(g) {
      // chuletón con hueso y borde de grasa
      g.beginPath();
      g.moveTo(3, 11);
      g.bezierCurveTo(3, 4, 13, 3, 18, 6);
      g.bezierCurveTo(22, 8.5, 22, 15, 17, 18);
      g.bezierCurveTo(12, 21, 4, 19, 3, 11);
      g.closePath();
      fillStroke(g, '#f1e2c6'); // grasa
      g.beginPath();
      g.moveTo(5, 11);
      g.bezierCurveTo(5, 6, 13, 5, 17, 7.5);
      g.bezierCurveTo(20, 9.5, 20, 14.5, 16, 16.5);
      g.bezierCurveTo(12, 18.5, 6, 17, 5, 11);
      g.closePath();
      g.fillStyle = '#b83a32';
      g.fill(); // carne
      g.strokeStyle = 'rgba(240,200,190,.55)';
      g.lineWidth = 0.8; // vetas
      g.beginPath();
      g.moveTo(7, 10);
      g.quadraticCurveTo(10, 8.5, 12, 11);
      g.moveTo(9, 14.5);
      g.quadraticCurveTo(12, 13, 15, 14);
      g.stroke();
      P(g, [
        [13.5, 7],
        [15, 7.5],
        [13.5, 16.5],
        [12, 16],
      ]);
      fillStroke(g, '#f4efe2', 0.8); // hueso en T
      P(g, [
        [9.5, 11.2],
        [17.5, 10.2],
        [17.7, 11.6],
        [9.7, 12.6],
      ]);
      fillStroke(g, '#f4efe2', 0.8);
    },
    cuero(g) {
      // piel curtida extendida
      g.beginPath();
      g.moveTo(6, 4);
      g.quadraticCurveTo(12, 6, 18, 4);
      g.quadraticCurveTo(17, 8, 21, 9);
      g.quadraticCurveTo(18, 12, 21, 16);
      g.quadraticCurveTo(17, 16, 18, 21);
      g.quadraticCurveTo(12, 18, 6, 21);
      g.quadraticCurveTo(7, 16, 3, 16);
      g.quadraticCurveTo(6, 12, 3, 9);
      g.quadraticCurveTo(7, 8, 6, 4);
      g.closePath();
      fillStroke(g, '#a8693a');
      g.beginPath();
      g.ellipse(12, 12.5, 4.5, 5.5, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(210,150,95,.6)';
      g.fill();
      g.strokeStyle = 'rgba(70,40,15,.5)';
      g.lineWidth = 0.8;
      g.setLineDash([1.2, 1.2]);
      g.beginPath();
      g.ellipse(12, 12.5, 6.5, 7.5, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    },
    frutas(g) {
      // higo y granada
      g.beginPath();
      g.moveTo(8, 4);
      g.bezierCurveTo(12, 6, 13, 12, 12.5, 15);
      g.bezierCurveTo(12, 19, 3, 19, 3.5, 14);
      g.bezierCurveTo(4, 10, 7, 9, 8, 4);
      g.closePath();
      fillStroke(g, '#6e3a6b'); // higo
      g.strokeStyle = '#4c7a2e';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(8, 4);
      g.lineTo(9, 2);
      g.stroke();
      g.beginPath();
      g.ellipse(6.5, 13, 1.2, 2.4, 0.3, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.fill();
      circle(g, 15.5, 15, 6);
      fillStroke(g, '#c94b34'); // granada
      P(g, [
        [13.5, 9.3],
        [15.5, 7.6],
        [17.5, 9.3],
        [15.5, 10.3],
      ]);
      fillStroke(g, '#a53a26', 0.7);
      circle(g, 13.6, 13, 1.4);
      g.fillStyle = 'rgba(255,255,255,.45)';
      g.fill();
    },
    sal(g) {
      // montón de sal de las salinas
      g.beginPath();
      g.moveTo(2.5, 19.5);
      g.quadraticCurveTo(7, 9, 12, 6);
      g.quadraticCurveTo(17, 9, 21.5, 19.5);
      g.closePath();
      fillStroke(g, '#f4f4f0');
      g.beginPath();
      g.moveTo(12, 6);
      g.quadraticCurveTo(17, 9, 21.5, 19.5);
      g.lineTo(14, 19.5);
      g.quadraticCurveTo(15, 12, 12, 6);
      g.fillStyle = '#d9dde0';
      g.fill();
      g.fillStyle = 'rgba(120,140,160,.55)';
      for (const [x, y] of [
        [8, 15],
        [11, 12],
        [14, 16],
        [10, 17.5],
        [16.5, 13.5],
      ]) {
        g.fillRect(x, y, 1.4, 1.4);
      }
      g.strokeStyle = '#4a8fb8';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(1.5, 21.5);
      g.quadraticCurveTo(6, 20.5, 12, 21.5);
      g.quadraticCurveTo(18, 22.5, 22.5, 21.5);
      g.stroke();
    },
    purpura(g) {
      // caracola de múrice y una gota de tinte púrpura
      g.beginPath();
      g.moveTo(4, 5);
      g.quadraticCurveTo(10, 2.5, 15, 6);
      g.quadraticCurveTo(19, 10, 16, 14.5);
      g.quadraticCurveTo(13, 19, 6.5, 21);
      g.quadraticCurveTo(8, 17, 6.5, 14);
      g.quadraticCurveTo(2, 10, 4, 5);
      g.closePath();
      fillStroke(g, '#e6d3ad');
      g.strokeStyle = '#a07a4a';
      g.lineWidth = 0.9;
      for (const t of [0, 1, 2]) {
        g.beginPath();
        g.moveTo(5 + t * 1.2, 7.5 + t * 3.3);
        g.quadraticCurveTo(10 + t, 6.5 + t * 3.6, 14.5 - t * 0.8, 9 + t * 3.2);
        g.stroke();
      }
      g.fillStyle = '#a07a4a'; // púas
      for (const [x, y, dx, dy] of [
        [15, 6, 2.5, -2],
        [17.3, 10.5, 3, 0],
        [15.8, 14.5, 2.6, 2],
        [4, 5, -2, -2.2],
        [3.6, 10, -2.6, 0],
      ]) {
        g.beginPath();
        g.moveTo(x - dy * 0.3, y + dx * 0.3);
        g.lineTo(x + dx, y + dy);
        g.lineTo(x + dy * 0.3, y - dx * 0.3);
        g.fill();
      }
      g.beginPath();
      g.moveTo(18, 14);
      g.quadraticCurveTo(21.5, 18.5, 18.5, 21.5);
      g.quadraticCurveTo(15.2, 18.5, 18, 14);
      fillStroke(g, '#7b2d8e', 1);
      g.beginPath();
      g.ellipse(17.6, 18.8, 0.7, 1.2, 0.3, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.fill();
    },
    pescado(g) {
      // pescado salado
      g.beginPath();
      g.moveTo(3, 12);
      g.quadraticCurveTo(9, 5, 16, 9);
      g.lineTo(21, 5.5);
      g.lineTo(19.5, 12);
      g.lineTo(21, 18.5);
      g.lineTo(16, 15);
      g.quadraticCurveTo(9, 19, 3, 12);
      g.closePath();
      fillStroke(g, '#8fa4b0');
      g.beginPath();
      g.moveTo(3, 12);
      g.quadraticCurveTo(9, 5, 16, 9);
      g.lineTo(16, 12);
      g.lineTo(3, 12);
      g.fillStyle = '#6f8794';
      g.fill();
      circle(g, 6.8, 11, 1.1);
      g.fillStyle = '#1a0f06';
      g.fill();
      g.strokeStyle = 'rgba(40,50,60,.5)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(10, 9.5);
      g.quadraticCurveTo(11.5, 12, 10, 14.5);
      g.stroke();
      g.fillStyle = '#ffffff';
      for (const [x, y] of [
        [9, 13.5],
        [12.5, 11],
        [13.5, 14.5],
        [15, 10.5],
        [11, 16],
      ]) {
        g.fillRect(x, y, 1.5, 1.5);
      }
    },
  };

  const icon = iconMaker((id, g) =>
    (
      DRAW[id] ||
      (gg => {
        circle(gg, 12, 12, 8);
        fillStroke(gg, '#999');
      })
    )(g),
  );
  // ¿es una mercancía? (solo las propias: 'toString' o 'constructor' no lo son)
  const has = id => Object.hasOwn(LIST, id);
  const special = id => Object.hasOwn(SPECIAL, id);
  // ¿puede ir en la bodega? (las mercancías y las cargas del contrabando)
  const isCargo = id => has(id) || special(id);
  const name = id => (has(id) ? LIST[id] : special(id) ? SPECIAL[id].name : id);
  const dataURL = id => icon(id).toDataURL();
  const inputs = id => RECIPES[id] || [];
  const isRaw = id => !RECIPES[id];
  const price = id => (special(id) ? SPECIAL[id].price : PRICES[id] || 10);
  const size = id => (special(id) ? SPECIAL[id].size : SIZE[id] || 1);
  const tier = id => TIER[id] || 1;
  // espacio que ocupa un montón { mercancía: unidades }
  const space = pile => Object.entries(pile || {}).reduce((a, [id, n]) => a + n * size(id), 0);
  return {
    LIST,
    RECIPES,
    PRICES,
    SIZE,
    TIER,
    SPECIAL,
    size,
    tier,
    space,
    has,
    special,
    isCargo,
    icon,
    name,
    dataURL,
    inputs,
    isRaw,
    price,
    ids: Object.keys(LIST),
  };
})();
