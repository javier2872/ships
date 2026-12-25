// Mercancías del juego y de qué se hace cada una (cadenas de producción): nombre, receta, precio,
// tamaño y nivel. Los iconos, en data/goods_icons.js.
import { goodsIcon as icon } from './goods_icons.js';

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
