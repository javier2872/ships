// Números del juego (equilibrio): TODO lo que se ajusta al probar el juego está aquí, con su
// explicación. Los demás módulos los leen de este fichero; no hay números de juego repartidos.
// Los precios base de cada mercancía están en data/goods.js (Goods.PRICES), junto a su receta.
//
// Unidades: el mundo usa 1 u = 10 m; el tiempo es REAL (segundos o minutos del reloj).

// todos los barcos (el tuyo, los piratas, tu flota y los mercantes) van SEA_K veces más rápido que
// a escala real, para que los viajes no se hagan largos (pedido por Javier el 2026-12-24: «el
// jugador pasa mucho tiempo navegando»); la costa sigue siendo la real y la brújula enseña los nudos
// de verdad (velocidad / SEA_K)
const SEA_K = 1.6;

export const BALANCE = {
  SEA_K,
  // ---------------------------------------------------------------- partida y barco
  START_MONEY: 1000, // monedas al empezar
  // el barco: niveles que se compran en el Astillero (state_ship.js). Cada nivel da más bancos de
  // remo (marineros como máximo), más bodega (espacio: cada mercancía ocupa según su tamaño,
  // Goods.SIZE) y un casco más largo (len: 1 = 120 u). Ampliar cuesta monedas y madera (la madera
  // sale de la bodega, del almacén de la ciudad o del mercado, como al reparar).
  // el mercader (state_merchant.js, ui/intro.js): en la primera partida se elige el nombre (uno de
  // NAMES al azar para empezar, como mucho NAME_MAX letras) y la facción, y ya no se cambian. Solo se
  // juega con las que tienen open: las demás se ven en gris («Próximamente»). DEFAULT: aún sin elegir.
  MERCHANT: {
    NAME_MAX: 24,
    DEFAULT: 'Mercader',
    NAMES: [
      'Abdmelqart',
      'Gerashtart',
      'Abdeshmun',
      'Baalshillem',
      'Yatonbaal',
      'Elibaal',
      'Hiram',
      'Magón',
      'Bomilcar',
      'Himilcón',
      'Abdosir',
      'Tabnit',
    ],
    FACTIONS: [
      { id: 'fenicios', name: 'Fenicios', what: 'Tiro · púrpura y cedro', open: true },
      { id: 'griegos', name: 'Griegos', what: 'Próximamente', open: false },
      { id: 'egipcios', name: 'Egipcios', what: 'Próximamente', open: false },
    ],
  },
  SHIP: {
    LEVELS: [
      { name: 'Gaulo pequeño', crew: 8, capacity: 40, len: 0.85, cost: 0, wood: 0 },
      { name: 'Gaulo', crew: 12, capacity: 60, len: 1, cost: 600, wood: 10 },
      { name: 'Gaulo grande', crew: 16, capacity: 80, len: 1.15, cost: 1500, wood: 20 },
      { name: 'Gran gaulo', crew: 20, capacity: 100, len: 1.3, cost: 3000, wood: 30 },
    ],
    // nombres fenicios para un barco nuevo (luego se puede cambiar; como mucho NAME_MAX letras)
    NAMES: [
      'Hija de Tiro',
      'Estrella de Astarté',
      'Melqart',
      'Elisa',
      'Púrpura del Mar',
      'Ojo de Eshmún',
      'Caballo de Yam',
      'Viento de Biblos',
    ],
    NAME_MAX: 24,
    // flota (state_fleet.js): como mucho FLEET_MAX barcos. Siempre se construye un gaulo pequeño
    // (luego se amplía como el tuyo): NEW monedas y materiales, más sus CREW_MIN marineros
    // (HIRE_COST cada uno)
    FLEET_MAX: 5,
    NEW: { coins: 1500, goods: { madera: 20, herramientas: 10, telas: 10 } },
    // defensas de los mercantes de la época (se compran una vez y se ven en el barco). Las de
    // combate (escudos, pieles) servirán cuando haya piratas; el forro de plomo ya protege el casco
    DEFENSES: {
      escudos: { name: 'Escudos en la borda', price: 150, what: 'Contra flechas y piedras: menos bajas cuando haya piratas.' },
      pieles: {
        name: 'Pieles mojadas',
        price: 200,
        goods: { cuero: 10 },
        what: 'Cueros empapados contra las flechas de fuego: tu barco no arde cuando haya piratas.',
      },
      plomo: {
        name: 'Forro de plomo',
        price: 600,
        goods: { herramientas: 10 }, // la mejora más cara: hace falta clavar las planchas (herramientas de Sidón)
        hull: 0.7, // el casco se daña un 30 % menos
        speed: 0.95, // pero el barco va un 5 % más lento por el peso
        what: 'Planchas de plomo bajo el agua: el casco se daña un 30 % menos, pero vas un 5 % más lento.',
      },
    },
    // flechas de fuego para los arcos de tus marineros: se compran por cajas de `per` y ocupan
    // bodega (`space` por caja empezada); state.fireArrows cuenta flechas sueltas
    FIRE_ARROWS: { per: 20, price: 60, goods: { aceite: 1 }, space: 0.5, damage: 2, normal: 1, ignite: 0.2 },
    // flechas normales: se gastan (una por arco en cada andanada); se compran por haces de `per` y
    // cada haz empezado ocupa `space` de bodega; state.arrows cuenta flechas sueltas. Las partidas de
    // antes (flechas infinitas) empiezan con `legacy` por cada arco
    ARROWS: { per: 50, price: 25, space: 0.5, legacy: 20 },
  },
  // piratas (world/pirates.js, game/state_combat.js). Distancias en u (100 u = 1 km)
  PIRATES: {
    // tipos: casco, marineros, arqueros, largo y remos del dibujo, velocidad (u/s; tu barco va a 55
    // de través y hasta 110 con viento a favor), a qué distancia te ve, si lanza fuego, botín;
    // un / el: artículos para los avisos
    TYPES: {
      lembos: {
        name: 'Lembos pirata',
        un: 'un',
        el: 'el',
        stars: 1,
        hull: 40,
        crew: 10,
        archers: 6,
        arrows: 60, // flechas que lleva: con cada andanada gasta una por arquero; sin flechas, se lanza al abordaje
        len: 0.75,
        oars: 8,
        sight: 450,
        fire: false,
        loot: 120,
      },
      hemiolia: {
        name: 'Hemiolia pirata',
        un: 'una',
        el: 'la',
        stars: 2,
        hull: 70,
        crew: 16,
        archers: 9,
        arrows: 100, // flechas que lleva: con cada andanada gasta una por arquero; sin flechas, se lanza al abordaje
        len: 1,
        oars: 14,
        sight: 550,
        fire: false,
        loot: 300,
      },
      gran: {
        name: 'Gran hemiolia',
        un: 'una',
        el: 'la',
        stars: 3,
        hull: 100,
        crew: 24,
        archers: 12,
        arrows: 150, // flechas que lleva: con cada andanada gasta una por arquero; sin flechas, se lanza al abordaje
        len: 1.25,
        oars: 20,
        sight: 650,
        fire: true,
        loot: 600,
      },
      // trirreme griega (2026-12-20): no sale sola; la mandan a por las cartas del rey (state_royal.js).
      // Tres filas de remeros: la más rápida, con espolón de bronce y soldados de cubierta (epibatai)
      trirreme: {
        name: 'Trirreme griega',
        un: 'una',
        el: 'la',
        stars: 3,
        greek: true, // colores y vela griegos (pirates_draw.js)
        hull: 90,
        crew: 30,
        archers: 6, // pocos arqueros: lucha con el espolón y abordando
        arrows: 90,
        len: 1.4,
        oars: 40, // se dibujan 20 por banda (eran 170 remeros en tres filas)
        sight: 900,
        fire: false,
        loot: 500,
      },
    },
    // probabilidad de cada tipo según el nivel de tu barco (lembos, hemiolia, gran hemiolia; la
    // trirreme no sale sola)
    BY_LEVEL: [
      [1, 0, 0],
      [0.6, 0.4, 0],
      [0.1, 0.65, 0.25],
      [0, 0.25, 0.75],
    ],
    SPAWN_EVERY: [90, 150], // segundos navegando entre un pirata y el siguiente (al azar)
    SPAWN_DIST: 750, // aparece a esta distancia de ti, fuera de la vista
    PORT_SAFE: 800, // cerca de un puerto no aparecen y los que te persiguen se retiran
    LOSE_K: 2, // te pierden de vista a sight × LOSE_K
    KEEP: 210, // se quedan a esta distancia para disparar (sin abordaje todavía)
    PATROL_SPEED: 28 * SEA_K,
    // cómo navegan (mejora 5 de Javier, 2027-01-01; antes, una velocidad fija por tipo): a vela como tu
    // barco o a remo, lo que vaya más deprisa con el viento que tienen (Pirates.seaSpeed). Reman ROW_K
    // veces mejor que tus marineros (barcos ligeros y remeros de guerra): con viento de popa a vela no te
    // alcanzan; con el viento de proa, remando, sí
    ROW_K: 1.3,
    ARROW_RANGE: 280, // alcance de las flechas (las tuyas y las suyas)
    SPEAR_RANGE: 120, // alcance de las lanzas (solo tuyas; cada lanza se usa una vez)
    RELOAD: { flechas: 4, fuego: 5, lanzas: 6, pirate: 5 }, // segundos entre andanadas
    DAMAGE: { flechas: 1, fuego: 2, lanzas: 3 }, // daño al casco por flecha o lanza
    KILL: { flechas: 0.04, fuego: 0.04, lanzas: 0.12 }, // marineros piratas que mata cada una
    // sus flechas: daño a tu casco y marineros muertos por arquero; los escudos en la borda reducen
    // las bajas y el daño; las pieles mojadas evitan que tu barco arda
    HIT_HULL: 0.8,
    HIT_KILL: 0.03,
    SHIELDS_K: 0.5,
    IGNITE: 0.25, // probabilidad de incendiar con una andanada de fuego (la tuya usa FIRE_ARROWS.ignite)
    BURN_S: 8, // un barco pirata incendiado arde estos segundos
    BURN_DPS: 2, // y pierde esta vida de casco por segundo
    // tu barco ardiendo: el fuego dura FIRE.S si nadie lo apaga y cada segundo quema más (GROW);
    // «Agua»: los marineros echan cubos (quitan PUT segundos de fuego, cada COOL s) y mientras
    // tanto (BUSY s) reman a ROW_K
    FIRE: { S: 14, DPS: 1.5, GROW: 0.1, PUT: 5, COOL: 1.5, BUSY: 2, ROW_K: 0.75 },
    // segunda entrega: tras disparar un rato (CLOSE_AFTER s) se lanzan a por ti; las hemiolias te
    // embisten con el espolón (RAM: daño al casco, a menos de RAM_DIST) y todos intentan abordarte:
    // si se quedan a menos de BOARD_DIST durante BOARD_HOLD s, te enganchan y luchan BOARD_S s
    CLOSE_AFTER: { lembos: 8, hemiolia: 14, gran: 20, trirreme: 6 },
    CLOSE_SPEED_K: 1.15,
    RAM: { hemiolia: 18, gran: 26, trirreme: 30 },
    RAM_DIST: 75,
    BOARD_DIST: 85,
    BOARD_HOLD: 2,
    BOARD_S: 4,
    GRAPPLED_SPEED: 0.1, // enganchado, tu barco casi no se mueve
    // fuerza en el abordaje: cada marinero 1, más STRENGTH por lanza y escudo que te queden y por
    // nivel de capitán; cada pirata vale 1 más lo que le den sus armas (ARMS); la suerte cambia cada
    // fuerza ±LUCK
    STRENGTH: { espadas: 1, lanzas: 0.5, escudos: 0.5, captain: 2 },
    // cómo van armados los piratas: qué parte de ellos lleva espada, lanza y escudo (cuentan con
    // STRENGTH, igual que los tuyos), cuánto más botín dejan (`loot`) y el color del rótulo. Al
    // aparecer, cada barco sale con un nivel al azar según su tipo (ARMS_BY_TYPE: mal / armados /
    // hasta los dientes)
    ARMS: {
      mal: { name: 'Mal armados', espadas: 0.1, lanzas: 0.1, escudos: 0.1, loot: 0.8, color: '#9fc27a' },
      armados: { name: 'Armados', espadas: 0.3, lanzas: 0.2, escudos: 0.2, loot: 1, color: '#e3c46a' },
      dientes: { name: 'Armados hasta los dientes', espadas: 0.7, lanzas: 0.4, escudos: 0.7, loot: 1.4, color: '#ff8a6a' },
    },
    ARMS_BY_TYPE: { lembos: [0.6, 0.35, 0.05], hemiolia: [0.3, 0.5, 0.2], gran: [0.15, 0.5, 0.35], trirreme: [0, 0.4, 0.6] },
    LUCK: 0.25,
    LOSS: { win: 0.15, lose: 0.4 }, // marineros que pierde quien gana y quien pierde
    REPEL_LOOT_K: 0.5, // si los rechazas, huyen y dejan la mitad del botín
    // ---- batallas con decisiones (2026-12-13)
    RAM_WARN: 280, // cargando de frente a menos de esto, avisan «¡Van a embestir!»
    RAM_GLANCE: 0.25, // si te pillan de proa o de popa solo te rozan (daño × esto); de costado, el golpe entero
    OAR_BREAK: { DIST: 80, SPEED: 30 * SEA_K, ANGLE: 0.5, S: 20, SLOW: 0.35 }, // pasando pegado a su costado (a menos de DIST, rumbos casi paralelos ± ANGLE rad) a SPEED u/s o más, les partes los remos: van a SLOW de su velocidad durante S s
    CUT_S: 2.5, // tras engancharte tienes este rato para cortar los cabos…
    CUT_COOLDOWN: 8, // …y si los cortas tardan esto en volver a intentarlo
    // órdenes en el abordaje: defender la carga (si pierdes, solo se llevan KEEP… la mitad), al ataque
    // (más fuerza y más botín, más bajas) o rendirse (les das GIVE de la carga libre y nadie lucha)
    ORDERS: {
      defend: { name: '¡Defended la carga!', strength: 1, loss: 1, steal: 0.5, loot: 0.5 },
      attack: { name: '¡Al ataque!', strength: 1.15, loss: 1.5, steal: 1, loot: 1 },
      surrender: { name: '¡Rendíos!', give: 0.5 },
    },
    WIN_MORALE: 10, // hundir un pirata alegra a la tripulación
    WIN_INFLUENCE: 5, // e influencia en el puerto más cercano
    // cómo navegan (world/pirates.js)
    SPAWN_SEA_DIST: 150, // aparecen a más de esta distancia de la costa
    TURN: 1.2, // giro máximo (rad/s, radianes por segundo)
    ACCEL_TAU: 2, // inercia de la velocidad (s)
    LAND_SLOW: 0.3, // si van a tocar tierra, frenan a este factor
    SHIP_GAP: 55, // no se acercan más (de centro a centro) al barco que persiguen, salvo al abordarlo (2026-12-26)
    AVOID_LOOK: 150, // miran este trecho por delante para esquivar tierra
    AVOID_SEA_DIST: 60, // y buscan un rumbo con al menos esta distancia a la costa
    AVOID_TURNS: [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, Math.PI], // rumbos que prueban (rad)
    WAYPOINT_DIST: 500, // patrullando, cada punto nuevo a esta distancia
    WAYPOINT_REACHED: 60, // y lo dan por alcanzado a menos de esta
    GONE_FLEE: 1600, // huyendo, desaparecen a esta distancia de ti
    GONE_PATROL: 2500, // patrullando, a esta
    SIDE_K: 0.7, // lanzándose a por ti, a menos de BOARD_DIST × SIDE_K se ponen a tu costado
    SIDE_SPEED_MIN: 8, // a tu costado van al menos a esta velocidad
    ALONGSIDE: 62, // abordando, pegados a tu costado a esta distancia del centro
    STICK_K: 0.2, // cuánto se acercan cada fotograma a ese sitio (0..1)
    RAM_ANGLE: 0.6, // embisten si te tienen de frente (± rad)
    RAM_SLOW: 0.3, // tras embestir frenan a este factor
    SINK_S: 3, // segundos hundiéndose antes de desaparecer
    SINK_SHOWN_S: 1.5, // los botones de combate siguen visibles este rato tras hundirlo
    VOLLEY_SHOWN: 6, // flechas dibujadas como mucho por andanada
  },
  CREW_START: 8, // marineros al empezar (el gaulo pequeño)
  CREW_MIN: 8, // mínimo para gobernar el barco
  CREW_MAX: 20,
  HIRE_COST: 25, // contratar a un marinero
  WAGE: 1, // sueldo de cada marinero: WAGE monedas…
  WAGE_S: 300, // …cada 5 minutos, solo mientras juegas
  // paga de los marineros (la elige el jugador en la pestaña Tripulación): multiplica el sueldo y mueve la moral
  PAY_LEVELS: {
    baja: { name: 'Baja', k: 0.6, moralePerHour: -3 },
    normal: { name: 'Normal', k: 1, moralePerHour: 0 },
    generosa: { name: 'Generosa', k: 1.5, moralePerHour: 3 },
  },
  // capitán: se elige en la pestaña Tripulación entre 3 candidatos de la ciudad (uno de cada nivel, cambian
  // cada 15 min). calm = cuánto frena las bajadas de moral; max = tope de moral de la tripulación.
  // El nivel 0 es «sin capitán» (la moral puede llegar a 100; un capitán poco experto la limita). wage = monedas cada WAGE_S (como los marineros); years = años de mar;
  // hull = parte del daño al casco que se nota (choques, roces, arrecifes y bajos): navega con más cuidado.
  CAPTAINS: [
    { title: 'Sin capitán', calm: 0, max: 100, hull: 1 },
    { title: 'Aprendiz', hire: 90, wage: 2, calm: 0.2, max: 85, hull: 0.85, years: [2, 4] },
    { title: 'Veterano', hire: 220, wage: 4, calm: 0.4, max: 95, hull: 0.7, years: [8, 14] },
    { title: 'Maestro', hire: 480, wage: 7, calm: 0.6, max: 100, hull: 0.5, years: [20, 30], noDesert: true },
  ],
  // viajes con el capitán (misiones que se le piden): tu barco se va con él y vuelve atracado en el
  // destino. Duración = (BASE_MIN + km / KM_PER_MIN) × SPEED[nivel]; tiene que acabar antes del
  // plazo de la misión. CHANCE[nivel] = probabilidad de cumplirla; si falla, la misión falla con su
  // castigo y el casco vuelve con FAIL_DAMAGE puntos de daño (con la rebaja del capitán); si sale
  // bien, con un daño al azar entre OK_DAMAGE[0] y OK_DAMAGE[1].
  VOYAGE: {
    BASE_MIN: 3,
    KM_PER_MIN: 6 * SEA_K, // los barcos van SEA_K veces más rápido
    SPEED: [0, 1.3, 1, 0.8],
    CHANCE: [0, 0.8, 0.92, 0.99],
    FAIL_DAMAGE: 20,
    OK_DAMAGE: [0, 6],
  },
  // rutas comerciales de los capitanes (state_route.js): de 2 a 4 ciudades en bucle, con órdenes en
  // cada una (descargar al almacén, vender, cargar del almacén, comprar). Cada trayecto dura lo que
  // un viaje con el capitán (VOYAGE) y sale bien con su misma probabilidad; si sale mal, daños y los
  // piratas se llevan STEAL_K de la carga. En cada ciudad comercia PORT_MIN minutos.
  ROUTE: {
    MIN_STOPS: 2,
    MAX_STOPS: 4,
    MAX_ORDERS: 4, // órdenes por parada
    PORT_MIN: 1,
    STEAL_K: 0.5,
    MIN_HULL: 30, // con el casco por debajo de 30 el capitán no zarpa: la ruta se para
    RESERVE: 500, // reserva mínima por defecto: no compra si te dejaría con menos monedas
    CAP: 1000, // gasto máximo por parada por defecto
    LOG: 8, // lo que recuerda de sus últimas paradas
  },
  // bajos fondos (pestaña de cada ciudad): préstamos, perista, contrabando y rondas para la tripulación
  UNDERWORLD: {
    // préstamos: solo uno a la vez; se devuelve repay en DUE_MIN minutos. Pasado el plazo, cada
    // LATE_MIN minutos la deuda sube LATE_K (10 %) y los matones quitan LATE_INFLUENCE de influencia
    // en la ciudad donde lo pediste
    LOANS: {
      pequeno: { name: 'Préstamo pequeño', amount: 200, repay: 240 },
      grande: { name: 'Préstamo grande', amount: 600, repay: 750 },
    },
    DUE_MIN: 60,
    LATE_MIN: 15,
    LATE_K: 0.1,
    LATE_INFLUENCE: 5,
    FENCE_K: 0.6, // el perista compra cualquier mercancía al 60 % del precio base
    // contrabando: un encargo por ciudad cada 15 min; premio = transporte normal × REWARD_K; al
    // entregarlo, CATCH de que te pillen: requisan la carga, multa = premio × FINE_K y
    // −CATCH_INFLUENCE de influencia en el destino
    SMUGGLE: {
      REWARD_K: 2.5,
      CATCH: 0.25, // (el de la mercancía; cada tipo lleva el suyo en KINDS)
      FINE_K: 0.5,
      CATCH_INFLUENCE: 10,
      // tipos de encargo de los piratas: peso al sortearlo, cantidades, premio (× el del transporte ×
      // REWARD_K) y probabilidad de que te pillen al entregarlo. Las armas, los fardos y los pasajeros
      // son cargas que solo dan ellos (data/goods.js SPECIAL): ocupan bodega y no se venden.
      KINDS: {
        goods: { weight: 4, qty: [5, 10, 15], reward: 1, catch: 0.25, what: 'mercancía de la ciudad' },
        armas: { weight: 2, qty: [4, 8, 12], reward: 1.4, catch: 0.35, what: 'armas para alguien que no debería tenerlas' },
        paquetes: { weight: 2, qty: [3, 5, 8], reward: 1.8, catch: 0.45, what: 'nadie te dice qué llevan' },
        gente: { weight: 2, qty: [3, 5, 8], reward: 1.6, catch: 0.3, what: 'gente que no quiere que la vean subir a un barco' },
      },
    },
    // ronda de vino: ROUND_PER_SAILOR monedas por marinero, +ROUND_MORALE a todos, una vez cada ROUND_MIN
    ROUND_PER_SAILOR: 3,
    ROUND_MORALE: 15,
    ROUND_MIN: 60,
    // dados: DICE_COST monedas, +DICE_MORALE[0]..[1] de moral al azar, una vez cada DICE_MIN
    DICE_COST: 20,
    DICE_MORALE: [5, 20],
    DICE_MIN: 10,
  },
  // noticias que mueven los precios (game/news.js, state_news.js): cada EVERY_MIN minutos (al
  // azar entre los dos) llega una a una ciudad, como mucho MAX a la vez, y dura LAST_MIN. La primera
  // llega a los FIRST_MIN de una partida nueva. Cada tipo dice si toca a lo que la ciudad necesita
  // (side 'need': te pagan más al vender) o a lo que produce ('produce': compras más barato), a qué
  // mercancías (goods; null = cualquiera), cuánto cambia el precio (k) y su peso al sortearlo
  NEWS: {
    EVERY_MIN: [12, 20],
    FIRST_MIN: 5,
    LAST_MIN: [25, 45],
    MAX: 3,
    KINDS: {
      sequia: { side: 'need', goods: ['trigo', 'frutas', 'carne', 'pescado'], k: 1.7, weight: 3 },
      fiesta: { side: 'need', goods: ['vino', 'aceite', 'frutas', 'carne'], k: 1.8, weight: 2 },
      flota: { side: 'need', goods: ['trigo', 'madera', 'hierro', 'herramientas', 'sal', 'cuero', 'pescado'], k: 1.6, weight: 2 },
      talleres: { side: 'need', goods: ['lana', 'purpura', 'cobre', 'bronce', 'ceramica', 'telas', 'herramientas'], k: 1.5, weight: 2 },
      cosecha: { side: 'produce', goods: ['trigo', 'aceite', 'vino', 'frutas', 'carne', 'lana'], k: 0.6, weight: 2 },
      rebosan: { side: 'produce', goods: null, k: 0.65, weight: 2 },
    },
  },
  // rumores de piratas (game/rumors.js): en cada turno de 15 min (el de las misiones) hay un rumor
  // en las tabernas sobre una zona de la costa: los piratas rondan a menos de R de una ciudad. Se
  // oye invitando a un vino (PRICE) en los Bajos fondos. TRUE de los rumores son ciertos: en esa
  // zona los piratas salen SPAWN_K veces más a menudo, de un barco más grande (un nivel más) y
  // armados como dice el rumor. En el mapa de la región se ve la zona una vez oído
  RUMORS: {
    PRICE: 5,
    R: 2500, // ~25 km
    TRUE: 0.8,
    SPAWN_K: 2,
    ARMS: ['armados', 'dientes'], // cómo dice el rumor que van (al azar)
  },
  // moral de cada marinero (0-100). Depende de la paga, del tiempo seguido en el mar y del capitán.
  // A cada marinero le afectan con una sensibilidad propia (entre SENS[0] y SENS[1]), para que no
  // estén todos igual. Solo cambia mientras juegas.
  MORALE: {
    START: 75, // los recién contratados
    SEA_FREE_MIN: 15, // los primeros minutos seguidos en el mar no afectan…
    SEA_DROP_PER_MIN: 0.5, // …después, la moral baja esto por minuto
    PORT_RECOVER_PER_MIN: 2, // atracado se recupera esto por minuto (hasta el tope del capitán)
    OVER_TOP_PER_MIN: 0.5, // por encima del tope (al contratar un capitán poco experto) baja esto por minuto hasta él
    UNPAID: 10, // cada paga sin cobrar (monedas a 0 o en negativo) quita esto de golpe
    SENS: [0.5, 2],
    MAX_CALM: 0.9, // el capitán nunca frena más del 90 % de una bajada
    MOODS: [
      [70, 'contento'],
      [45, 'tranquilo'],
      [25, 'triste'],
      [0, 'furioso'],
    ],
    // remar: los primeros ROW_FREE_S segundos seguidos no cuentan; después baja ROW_DROP_PER_MIN por
    // minuto × ritmo² (lento ~0,4, normal 1, rápido ~2) × sens.row. Al dejar de remar el contador
    // baja al mismo ritmo. Quedarse agotados (fuerza a 0) quita EXHAUSTED_DROP de golpe.
    ROW_FREE_S: 100,
    ROW_DROP_PER_MIN: 1,
    EXHAUSTED_DROP: 3,
    // motín: con solo CREW_MIN marineros (ya no se puede ir nadie) y la moral media por debajo de
    // MUTINY_BELOW, al llegar a puerto se lo llevan todo (carga, lo de tus almacenes y tus edificios)
    // y su moral sube a MUTINY_AFTER; si no tienes nada, pierdes la partida y empiezas de cero.
    // Por debajo de MUTINY_WARN se avisa en la pestaña Tripulación.
    MUTINY_BELOW: 10,
    MUTINY_WARN: 20,
    MUTINY_AFTER: 50,
    SLOW_BELOW: 50, // con la moral media por debajo, reman más despacio…
    ROW_SLOW: 0.9, // …al 90 %
    DESERT_BELOW: 25, // al atracar, los marineros con menos moral pueden desertar…
    DESERT_CHANCE: 0.5, // …con esta probabilidad cada uno (se llevan sus armas)
    // por encima de 100: «entusiasmados», lo máximo de lo máximo. El tope del capitán sube con una
    // victoria reciente (WIN, que se pierde poco a poco en WIN_MIN minutos), con todos armados con
    // espada y escudo (ARMED) y con al menos DEFENDED_MIN defensas en el barco (DEFENDED), hasta MAX.
    // La moral no sube sola hasta ahí: hay que ganársela (puerto, ronda, dados, victorias).
    // Con la moral media por encima de 100 reman ROW más rápido y luchan BOARD mejor en un abordaje.
    ELATED: { MAX: 120, WIN: 10, WIN_MIN: 60, ARMED: 5, DEFENDED: 5, DEFENDED_MIN: 2, ROW: 1.05, BOARD: 1.1 },
    // con la moral a 0 el marinero se va de la tripulación (en puerto en ese momento; en el mar, al
    // llegar), aunque haya capitán maestro. Nunca quedan menos de CREW_MIN.
  },
  WEAPONS: {
    // armamento: uno de cada por marinero como máximo; se revende a la mitad. Los arcos se compran
    // una vez y no se gastan; su munición son las flechas (haces, SHIP.ARROWS) y las flechas de
    // fuego (cajas, SHIP.FIRE_ARROWS). Del 2026-12-13 al 14 los arcos se llamaron «Flechas»
    espadas: { name: 'Espadas', one: 'una espada', price: 18, what: 'para luchar en cubierta si te abordan' },
    lanzas: {
      name: 'Lanzas',
      one: 'una lanza',
      price: 15,
      what: 'se lanzan de cerca y se gastan; las que te queden ayudan en el abordaje',
    },
    escudos: { name: 'Escudos', one: 'un escudo', price: 12, what: 'ayudan en el abordaje' },
    arcos: {
      name: 'Arcos',
      one: 'un arco con su aljaba',
      price: 22,
      what: 'se compra una vez y no se gasta: con él se disparan las flechas y las flechas de fuego',
    },
  },

  // ---------------------------------------------------------------- remar (hippos fenicio)
  OARS_STOW_TAU: 0.6, // segundos (τ) que tardan en recoger o sacar los remos al izar o arriar la vela
  // Solo con la vela arriada; el jugador toca «Remar» una vez por palada.
  // Remos = marineros redondeado a par (un remero por remo, la mitad en cada banda).
  // Velocidad a remo = ROW_MAX_KN × (remos / ROW_REF_OARS)^ROW_CREW_EXP: con más remeros se va más
  // rápido (8 remos ≈ 2,2 nudos, 12 ≈ 2,7, 20 ≈ 3,5 a ritmo normal; ×1,4 a ritmo rápido), y 8
  // remando rápido no llegan a 20 remando normal. Referencia: una trirreme con 170 remeros iba de
  // crucero a 5-7 nudos.
  ROW_MAX_KN: 3.5,
  ROW_REF_OARS: 20,
  ROW_CREW_EXP: 0.5,
  STROKE_S: 1.2, // ritmo normal: un toque cada 1,2 s (velocidad ×1); es también lo que dura una palada suelta
  // Ritmo: cuanto más deprisa tocas «Remar», más rápido va (se mide con los últimos 4 toques).
  // Un toque cada STROKE_FAST_S o menos = ×ROW_PACE_MAX; cada STROKE_SLOW_S o más = ×ROW_PACE_MIN.
  STROKE_FAST_S: 0.5,
  STROKE_SLOW_S: 2,
  ROW_PACE_MAX: 1.4,
  ROW_PACE_MIN: 0.6,
  STROKE_MIN_GAP: 0.35, // dos toques más juntos que esto cuentan como uno (doble toque sin querer)
  ROW_RESET_S: 3, // tras 3 s sin tocar, el ritmo vuelve a empezar
  ROW_TURN: 0.55, // remando (palada en los últimos ROW_TURN_S), el timón gira hasta 0,55 rad/s (~32°/s)
  ROW_TURN_S: 2,
  // Cansancio de los remeros (energía 1 = descansados, 0 = agotados). Cada palada gasta
  // ROW_TIRE × ritmo² (las rápidas cansan mucho más). Remando se recupera ROW_ACTIVE_RECOVER por
  // segundo (descanso activo) y, sin tocar «Remar» durante ROW_REST_DELAY s, ROW_RECOVER.
  //   un toque cada 0,5 s: la barra baja (~2 % por palada) y se vacía en ~25 s (~50 paladas)
  //   cada ~0,8 s: se queda igual; cada 1,2 s o más despacio: sube aunque sigas remando
  //   parado: de agotados a descansados en ~11 s
  // Con la energía a 0 los remeros no reman hasta recuperar ROW_EXHAUSTED_RESUME (~4 s parados).
  // Cansados reman más despacio: velocidad × (ROW_TIRED_MIN + (1 − ROW_TIRED_MIN) × energía).
  ROW_TIRE: 0.02,
  ROW_ACTIVE_RECOVER: 0.04,
  ROW_RECOVER: 0.09,
  ROW_REST_DELAY: 1,
  ROW_EXHAUSTED_RESUME: 0.3,
  ROW_TIRED_MIN: 0.5,
  // Gobierno con la vela izada: gira peor que a remo, de SAIL_TURN_MIN (casi parado, ~9°/s) a
  // SAIL_TURN_MAX (a velocidad normal o más, ~23°/s) rad/s
  SAIL_TURN_MIN: 0.15,
  SAIL_TURN_MAX: 0.4,
  // Vela: la verga se gira la mitad del ángulo del viento (como un marinero: 0° con viento de popa,
  // ~45° de través) hasta YARD_MAX (60°), a YARD_RATE rad/s. Con el viento casi de proa (a menos de
  // YARD_HOLD de ±180°) se queda del lado en que estaba, para no cambiar de banda con cada racha
  YARD_MAX: 1.05,
  YARD_RATE: 0.6,
  YARD_HOLD: 0.25,
  ROW_ACCEL_TAU: 2, // remando a buen ritmo se llega a la velocidad en ~5 paladas
  ROW_GLIDE_TAU: 3, // sin remar, el barco se frena en unos segundos (inercia)
  ROW_WIND_K: 0.25, // viento de proa: hasta −25 %; de popa: hasta +25 %
  // la vela con el viento por la proa (a menos de 60° de cada lado) pierde hasta SAIL_HEAD_K veces más:
  // viento máximo de proa junto a la costa (abrigo, fuerza 0,6) ×0,04 ≈ 0,2 nudos; remando ≈ 1,9 nudos
  SAIL_HEAD_K: 0.6,

  // ---------------------------------------------------------------- puertos
  PORT_NOTICE_R: 300, // a menos de 300 u (~3 km) del puerto sale «⚓ Puerto de …» y el botón Atracar
  DOCK_CLEARANCE: 60, // al atracar, el camino se aparta al menos 60 u (~600 m) de la costa

  // ---------------------------------------------------------------- casco (vida del barco)
  HULL_MAX: 100,
  HIT_DAMAGE: [5, 15], // chocar con la costa, un muelle, una roca o un islote: 5 + 15 × (velocidad / normal, máx. 1,5)
  HIT_MIN_SPEED: 2, // un roce casi parado (< 2 u/s) no hace daño
  HIT_COOLDOWN: 1, // un mismo golpe no cuenta dos veces en 1 s
  SCRAPE_DIST: 30, // a menos de 30 u (~300 m) de la orilla se roza el fondo…
  SCRAPE_DPS: 1, // …y se pierde 1 punto/s a velocidad normal (parado, nada)
  REEF_DPS: 3, // sobre un arrecife: 3 puntos/s a velocidad normal (según la velocidad; parado, nada)
  REEF_SLOW: 0.6, // y el barco va al 60 %
  BANK_DPS: 1.5, // encallado en un bajo de arena: 1,5 puntos/s a velocidad normal (parado, nada)
  BANK_SLOW: 0.35, // y va muy despacio (35 %), pero no se para
  // cuanto más dañado el casco, más lento, poco a poco: con 100, toda la velocidad; con 0, esta parte
  // (Hull.speedFactor; pedido por Javier el 2026-12-26: antes, 85 % por debajo de 50 y 70 % por debajo de 25)
  HULL_SLOW_MIN: 0.5,
  // con el casco a 0 el barco se hunde; el rescate (salvar a la tripulación) cuesta una parte de
  // tus monedas: K = 200 / 3000 (≈ 6,7 %, 200 si tienes 3.000) y al menos MIN; si no lo tienes, no hay
  RESCUE: { K: 200 / 3000, MIN: 50, SINK_S: 4.5 }, // SINK_S: lo que tarda en hundirse (la animación)
  REPAIR_PER_WOOD: 10, // reparar: cada madera repara 10 puntos…
  REPAIR_COINS: 1.5, // …y la mano de obra cuesta 1,5 monedas por punto (15 por cada 10)

  // ---------------------------------------------------------------- obstáculos en el mar
  // Siempre en el mismo sitio (semilla fija), lejos de los puertos y de su camino de atraque.
  // count: cuántos; r: radio (u); d: distancia a la costa a la que pueden estar (u)
  HAZARDS: {
    seed: 7311,
    portClear: 1000, // nada a menos de 1000 u (~10 km) de un puerto
    rocks: { count: 30, r: [10, 26], d: [150, 1600] }, // grupos de 2-4 rocas
    reefs: { count: 10, r: [70, 120], d: [300, 1800] },
    islets: { count: 6, r: [70, 140], d: [500, 2500] },
    banks: { count: 8, r: [150, 320], d: [200, 1500] }, // bajos de arena
    // mar adentro (2026-12-24, pedido por Javier: «que hubiera islotes en mitad del mar»): islotes
    // con rocas alrededor y remolinos, más lejos de la costa
    seaIslets: { count: 8, r: [80, 160], d: [2600, 6500] },
    seaRocks: { count: 18, r: [12, 28], d: [2400, 7000] },
    whirls: { count: 3, r: [230, 300], d: [1800, 5000], clear: 2500 }, // remolinos (clear: lejos de los puertos)
    // corrientes traicioneras alrededor de islotes de mar adentro (world/currents.js): cuántas, hasta
    // dónde llegan desde la orilla del islote y lejos de qué (puertos y remolinos)
    currents: { count: 3, reach: 380, portClear: 3000, whirlClear: 600 },
  },
  // corrientes traicioneras (world/currents.js, 2026-12-26): junto al islote tiran del barco hacia él
  // (PULL u/s × lo dentro), lo frenan (velocidad × 1 − SLOW × lo dentro) y le tuercen la proa hacia él
  // (TURN rad/s); a los demás barcos, × NPC_K. Se sale navegando en dirección contraria
  CURRENT: {
    PULL: 30,
    SLOW: 0.3,
    TURN: 0.25,
    NPC_K: 0.5,
    AVOID: 150, // los caminos por el mar y los piratas no pasan a menos de r + AVOID
    STREAKS: 24, // rayas de espuma del dibujo
    DRAW_SPEED: 0.00018, // lo que avanzan por milisegundo (de 0 a 1, del borde al islote)
  },
  // remolinos (world/whirlpools.js): dentro del círculo el agua te arrastra hacia el centro y te
  // hace girar; en el ojo (CORE de su radio) daña el casco. Remando (palada en los últimos 2 s) se
  // sale mejor: el arrastre × ROW_K
  WHIRL: {
    PULL: 45, // u/s hacia el centro, en el ojo (en el borde, 0)
    SWIRL: 70, // u/s alrededor (en sentido contrario a las agujas del reloj)
    SPIN: 0.7, // rad/s que gira el barco en el ojo
    CORE: 0.35, // parte del radio que es el ojo
    CORE_DPS: 4, // daño por segundo en el ojo
    ROW_K: 0.35,
    AVOID: 150, // los demás barcos (piratas, los de tu grupo, el mercante) no pasan a menos de r + AVOID (2026-12-25)
  },
  // tormentas (world/storms.js): aparecen navegando por delante de ti, viajan con el viento y
  // pasan. Dentro, viento más fuerte, olas, lluvia y rayos; con la vela izada el casco sufre mucho
  // (SAIL_DPS) y arriada poco (FURLED_DPS), como hacían los marinos: arriar y aguantar
  STORM: {
    FIRST_S: 150, // la primera, tras 2,5 min navegando en una partida…
    EVERY_S: [240, 420], // …y luego cada 4-7 min navegando
    R: [900, 1400], // radio (u)
    LIFE_S: [110, 170], // lo que dura
    AHEAD: 2000, // aparece a esta distancia, por delante y a barlovento
    DRIFT: 22 * SEA_K, // u/s con el viento
    WIND: 0.75, // fuerza del viento que suma en el centro
    SAIL_DPS: 1.6, // daño por segundo con la vela izada (en el centro)
    FURLED_DPS: 0.25, // arriada
    WARN: 1.5, // aviso cuando está a menos de WARN radios
    // los demás barcos (2026-12-25, pedido por Javier: «lo notan pero lo intentan evitar»): arrían
    // la vela donde la tormenta pasa de FURL (y sufren FURLED_DPS), y los piratas no ponen rumbo
    // hacia donde pasa de AVOID. Ni las tormentas ni los remolinos los hunden: su casco no baja de 1.
    FURL: 0.15,
    AVOID: 0.15,
  },

  // ---------------------------------------------------------------- tiempo
  SIM_STEP_S: 60, // los saltos grandes de tiempo se simulan en pasos de 1 min
  SAVE_EVERY_S: 5, // además de en cada cambio, se guarda cada 5 s (la hora)

  // ---------------------------------------------------------------- mercado de cada ciudad
  PRODUCE_TARGET: 60, // existencias normales de lo que la ciudad produce
  NEED_TARGET: 30, // existencias con las que estaría bien servida de lo que necesita…
  // …multiplicadas por el tamaño de la ciudad (1 pueblo, 2 villa, 3 ciudad, 4 metrópolis): las
  // grandes necesitan y consumen más (se les puede vender más sin hundir el precio) y piden encargos mayores
  NEEDS_BY_SIZE: { 1: 0.6, 2: 0.8, 3: 1.1, 4: 1.5 },
  // ---------------------------------------------------------------- las ciudades crecen
  // empiezan siendo pueblos y crecen con lo que les llevas: cada unidad que les vendes de lo que
  // necesitan (también tus capitanes en sus rutas) o que les entregas en un encargo de llevar suma
  // un punto. Nunca bajan. Con cada tamaño producen y necesitan las mercancías de ese nivel
  // (Goods.TIER: 1 básicas, 2 medias, 3 altas, 4 de lujo; src/game/city_level.js)
  CITY_LEVELS: [
    { name: 'Pueblo', at: 0 },
    { name: 'Villa', at: 60 },
    { name: 'Ciudad', at: 210 }, // 150 más
    { name: 'Metrópolis', at: 510 }, // 300 más (un 40 % menos que antes de 2026-12-26: 100, 350 y 850)
  ],
  // con qué tamaño empieza cada ciudad en una partida nueva (1 pueblo … 4 metrópolis; las que no
  // salen, pueblos). Elegido por Javier el 2026-12-26 («más variado»): Sidón, la más rica bajo los
  // persas; Tiro; Biblos y Aco (base de la flota persa). Las partidas guardadas no cambian
  CITY_START: { sidon: 4, tiro: 3, biblos: 2, aco: 2 },
  PRODUCE_K: 0.7, // lo que produce sale barato: 0,7 × precio base con existencias normales
  NEED_K: 1.4, // lo que necesita se paga caro: 1,4 × precio base
  RECOVER_S: 900, // en 15 min la ciudad produce (o consume) sus existencias normales
  PRODUCE_CAP: 1.5, // lo producido se acumula hasta 1,5 × lo normal
  SPREAD: 0.05, // diferencia entre comprar y vender (+5 % / −5 %)

  // ---------------------------------------------------------------- almacenes y edificios
  // navegar en grupo (world/convoy.js): los barcos con capitán que te siguen van en cuña detrás de ti
  // (fila n: BACK × n hacia atrás y SIDE × n a cada lado); si su sitio cae en tierra o junto a la
  // costa, van por tu estela, a TRAIL_GAP uno de otro
  CONVOY: {
    JOIN_R: 500, // para unirse al grupo hay que estar a menos de 500 u (~5 km) o en tu mismo puerto
    KEEP_R: 1500, // al cambiar de barco, los que quedan a más de 1.500 u (~15 km) dejan el grupo
    BACK: 190,
    SIDE: 150,
    TRAIL_GAP: 230,
    MAX_V: 140 * SEA_K, // velocidad máxima para alcanzar su sitio (u/s; tu barco va hasta ~110 × SEA_K)
    CATCH_K: 1.2, // cuánto aceleran según lo lejos que estén de su sitio
    ACC_TAU: 1.5, // inercia (s)
    TURN: 1.0, // giro máximo (rad/s)
    LAND_MARGIN: 45, // su sitio tiene que estar a más de 45 u de la costa
    UNDOCK_GAP_S: 1.5, // al zarpar, salen uno detrás de otro cada 1,5 s
    GRAPPLED_V: 6, // enganchado por los piratas casi no se mueve
  },

  // amarres de tus barcos en cada puerto (state_port.js): al principio 2 (los del muelle). Se amplía
  // en la pestaña Ciudad, con almacén en esa ciudad: alargar el muelle (4 amarres) y la dársena
  // propia (5). Mantenimiento en monedas/hora, como el almacén
  PORT: {
    LEVELS: [
      { name: 'Muelle', berths: 2, coins: 0, goods: {}, upkeep: 0 },
      { name: 'Muelle alargado', berths: 4, coins: 2000, goods: { madera: 30, herramientas: 10 }, upkeep: 8 },
      { name: 'Dársena propia', berths: 5, coins: 5000, goods: { madera: 50, herramientas: 25 }, upkeep: 15 },
    ],
  },
  // ---------------------------------------------------------------- cartas del rey (state_royal.js)
  // Con influencia 100 en una ciudad su rey te recibe (pestaña Palacio) y te da cartas selladas para
  // el rey de otra ciudad. Al zarpar con la carta salen a por ti barcos que la quieren (no se
  // retiran hasta el puerto de destino). Cada carta entregada sube tu favor con ese rey (FAVOR:
  // título) y la siguiente es más difícil y mejor pagada (LETTERS, por favor 0..4); si fallas, el
  // rey se enfada: baja tu favor, pierdes ANGER_INFLUENCE de influencia y vas a prisión
  ROYAL: {
    INFLUENCE: 100, // influencia que hace falta para que el rey te reciba
    // reyes: Azemilco de Tiro y Abdastarto de Sidón son históricos (c. 340 a.C.); los demás, nombres
    // fenicios inventados para el juego (de esas ciudades no se sabe quién mandaba)
    KINGS: {
      tiro: 'Azemilco',
      sidon: 'Abdastarto',
      berito: 'Baalshilem',
      sarepta: 'Eshmunazar',
      aczib: 'Hiram',
      aco: 'Itobaal',
      biblos: 'Aynel', // rey de Biblos cuando llegó Alejandro (332 a.C.)
      dor: 'Baalyaton',
    },
    FAVOR: ['Desconocido', 'Mensajero', 'Hombre de confianza', 'Amigo del rey', 'Consejero', 'Embajador'],
    // cada carta según tu favor: a qué distancia (km, la más cercana o la más lejana de las que
    // cumplen), quién te persigue (tipo de barco y cómo van armados), plazo (× lo que tarda un
    // transporte normal: cuanto más bajo, más justo), premio y minutos de prisión si fallas
    LETTERS: [
      { far: false, maxKm: 35, hunters: [['lembos', 'armados']], time: 1.6, reward: 300, prison: 10 },
      { far: false, maxKm: 70, hunters: [['hemiolia', 'armados']], time: 1.5, reward: 600, prison: 10 },
      { far: true, maxKm: 999, hunters: [['trirreme', 'armados']], time: 1.4, reward: 1000, prison: 20 },
      {
        far: true,
        maxKm: 999,
        hunters: [
          ['trirreme', 'dientes'],
          ['hemiolia', 'armados'],
        ],
        time: 1.25,
        reward: 1600,
        prison: 30,
      },
      {
        far: true,
        maxKm: 999,
        hunters: [
          ['trirreme', 'dientes'],
          ['gran', 'dientes'],
        ],
        time: 1.2,
        reward: 2200,
        prison: 30,
      },
    ],
    ANGER_INFLUENCE: 25,
    AMBASSADOR_DISCOUNT: 0.05, // de embajador, el rey te consigue mejores precios en su ciudad (compra y venta)
    HUNT_DIST: 700, // los perseguidores aparecen a esta distancia de ti al zarpar
    // sobornar al carcelero (Bajos fondos): BRIBE_PER_MIN monedas por minuto que te queda; sale bien
    // con BRIBE_CHANCE y, si sale mal, te quedas sin las monedas y la condena crece BRIBE_FAIL_K
    BRIBE_PER_MIN: 15,
    BRIBE_CHANCE: 0.6,
    BRIBE_FAIL_K: 0.5,
    BRIBE_EVERY_MIN: 5, // solo un intento cada tanto
  },
  // ---------------------------------------------------------------- defensa de las ciudades
  // pestaña Defensa (state_defense.js): el armero hace armas para la ciudad con el metal (hierro o
  // cobre) y la madera o el cuero que le llevas; el granero guarda comida para aguantar un asedio;
  // y se construyen murallas, torre y guarnición. Lo que necesita depende de su tamaño (pueblo,
  // villa, ciudad, metrópolis). No te pagan: si la ciudad gana un asedio, te dará influencia según
  // la parte del arsenal y del granero que le llevaste tú (los asedios llegarán en otra entrega)
  DEFENSE: {
    ARMS: [20, 50, 100, 200], // armas que quiere tener en su arsenal, por tamaño
    FOOD: [30, 80, 150, 300], // raciones que quiere en su granero
    START_K: 0.25, // al empezar, cada ciudad tiene una cuarta parte (suya, no tuya)
    ARMORY_PER_H: [10, 12, 16, 24], // armas que hace el armero por hora, por tamaño
    METALS: ['hierro', 'cobre'], // cada arma gasta 1 de metal…
    HAFTS: ['madera', 'cuero'], // …y 1 de madera o cuero (astil, escudo, correas)
    FOOD_GOODS: ['trigo', 'carne', 'vino', 'frutas', 'pescado'], // cada unidad, una ración
    ARMS_DECAY_H: 0.02, // el arsenal pierde un 2 % cada hora (las armas se oxidan y se pierden)
    FOOD_DECAY_H: 0.04, // el granero, un 4 % (el grano se estropea antes que el hierro)
    WORKS: {
      muralla: { name: 'Muralla', coins: 800, goods: { madera: 40 }, power: 30, upkeep: 0 },
      torre: { name: 'Torre', coins: 600, goods: { madera: 20, hierro: 10 }, power: 20, upkeep: 0 },
      guarnicion: { name: 'Guarnición', coins: 500, goods: {}, power: 25, upkeep: 10 }, // sueldo de los soldados, monedas/hora
    },
  },
  // escoltas: un mercante va solo de una ciudad a otra y tú lo proteges (game/state_escort.js;
  // su barco, world/escort.js)
  ESCORT: {
    MIN_KM: 15, // a otra ciudad a 15 km o más
    WAIT_MIN: 3, // espera en el puerto a que zarpes (o 3 min, lo que pase antes)
    SPEED: 45 * SEA_K, // u/s: más despacio que tu barco, para que puedas seguirlo
    ROUTE_K: 1.35, // el camino por el mar es más largo que la línea recta (solo para calcular cuánto tarda)
    REWARD: [150, 8], // premio: 150 + 8 por km
    INFLUENCE: [6, 3], // influencia al llegar: en la ciudad de salida y en la de llegada
    CARGO: [400, 12], // lo que vale su carga: 400 + 12 por km…
    DEBT_K: 0.5, // …y si lo pierdes, debes la mitad
    FAIL_INFLUENCE: 8, // y pierdes 8 de influencia en la ciudad de salida
    HULL: 60, // casco del mercante
    AMBUSH: [0.3, 0.7], // los piratas le salen al paso entre el 30 % y el 70 % del camino
    // quién le sale al paso según los km del viaje (hasta 25, hasta 45, más)
    PIRATES: [
      [['lembos', 'armados']],
      [['hemiolia', 'armados']],
      [
        ['hemiolia', 'armados'],
        ['lembos', 'armados'],
      ],
    ],
    NEAR_R: 1200, // tienes que estar a menos de esto del mercante cuando lo ataquen
    AMBUSH_DIST: 600, // aparecen a esta distancia del mercante
    NAMES: ['Ánfora de Tiro', 'Hija de Baal', 'Estrella de Sidón', 'Gacela', 'Viento del norte', 'Paloma de Astarté', 'Cedro', 'Buena mar'],
  },
  // asedios: piratas o griegos atacan una ciudad (game/state_siege.js; sus barcos, world/pirates.js)
  SIEGE: {
    FIRST_MIN: 30, // el primero se anuncia a los 30 min de empezar la partida
    EVERY_MIN: [30, 45], // y luego uno cada 30-45 min (desde que se anuncia el anterior)
    WARN_MIN: 10, // del aviso a que lleguen los barcos
    LAST_MIN: 8, // lo que dura el asedio: tiempo para hundirlos antes de que asalten la ciudad
    GREEK_CHANCE: 0.35, // de una villa para arriba, a veces son trirremes griegas en vez de piratas
    // barcos que atacan según el tamaño de la ciudad (pueblo, villa, ciudad, metrópolis)
    FLEETS: {
      piratas: [['lembos'], ['lembos', 'hemiolia'], ['hemiolia', 'hemiolia'], ['gran', 'hemiolia', 'hemiolia']],
      griegos: [null, ['trirreme'], ['trirreme', 'trirreme'], ['trirreme', 'trirreme', 'trirreme']],
    },
    ARMS: 'armados', // cómo vienen armados los atacantes
    // fuerza del ataque: marineros × fuerza de sus armas (como en un abordaje) de cada barco que queda.
    // fuerza de la defensa: (soldados de la ciudad + armas del arsenal + murallas, torre y guarnición)
    // × lo lleno que esté el granero (la mitad con el granero vacío)
    BASE: [20, 40, 70, 110], // soldados de la ciudad por tamaño
    HUNGRY_K: 0.5, // con el granero vacío la defensa vale la mitad
    LUCK: 0.25, // las dos fuerzas × (1 ± 0,25) al azar
    SPEND: 0.3, // si resiste, gasta el 30 % de lo tuyo del arsenal y del granero
    INFLUENCE: 20, // si resiste, hasta +20 de influencia según tu parte del arsenal y del granero…
    SUNK_INFLUENCE: 5, // …y +5 por cada atacante que hayas hundido
    VIEW_R: 2000, // los barcos del asedio aparecen frente al puerto cuando navegas a menos de esta distancia
    DROP_R: 3200, // y se quitan del mar (siguen allí) si te alejas más que esto
    RING: [350, 700], // dan vueltas frente al puerto a esta distancia
  },
  WAREHOUSE: { name: 'Almacén', cost: 400, upkeep: 5, capacity: 150 }, // mantenimiento en monedas/hora; capacidad en espacio (antes 100 unidades)
  MAX_PER_TYPE: 3, // como mucho 3 edificios iguales por ciudad
  RAW_COST: [20, 150], // coste de una granja, mina…: 20 × precio base + 150
  WORKSHOP_COST: [15, 200], // coste de un taller: 15 × precio base + 200
  PAYBACK_H: 4, // un edificio produce en 4 horas lo que cuesta (a precio base)
  UPKEEP_K: 0.15, // el mantenimiento es el 15 % de lo que produce

  // ---------------------------------------------------------------- misiones e influencia
  OFFERS_PER_CITY: 3, // encargos que ofrece cada ciudad a la vez
  MAX_ACTIVE: 3, // misiones aceptadas a la vez
  SLOT_MIN: 15, // cada 15 min cada ciudad repone sus encargos
  OFFER_MIN: 45, // un encargo sin aceptar desaparece a los 45 min
  TRANSPORT_MIN: [10, 7.5, 20], // plazo de transportar: 10 + km / 7,5 min, hasta 20
  DELIVER_MIN: [20, 3.75, 40], // plazo de llevar: 20 + km / 3,75 min, hasta 40 (hay que ir a comprarlo)
  DELIVER_REWARD: [1.6, 30], // premio de llevar: N × precio base × 1,6 + 30
  TRANSPORT_REWARD: [40, 2, 15], // premio de transportar: 40 + 2 × N + 15 por cada 10 km
  FAIL_INFLUENCE: 5, // influencia que pierdes si no cumples a tiempo
  TRANSPORT_DEBT_K: 2, // si falla un transporte, debes la carga a 2 × precio base (más de lo que
  // sacarías vendiéndola: así nunca compensa quedársela)
  LATE_MS: 3 * 60000, // con menos de 3 min la misión sale en naranja
  SELL_INFLUENCE: 0.1, // venderle a una ciudad lo que necesita: +1 de influencia por cada 10
  INFLUENCE_BONUS: 0.0015, // cada punto de influencia mejora tus precios un 0,15 % (100 = 15 %)
  INFLUENCE_REWARD: 0.005, // …y el premio de sus misiones un 0,5 % (100 = +50 %; el contrabando no)
  INFLUENCE_PROD: 0.002, // …y lo que producen tus edificios allí un 0,2 % (100 = +20 %)
  LEVELS: [
    [80, 'Ilustre'],
    [50, 'Respetado'],
    [20, 'Conocido'],
    [0, 'Desconocido'],
  ],
};
