// Lo que dicen los marineros (en la ficha de la pestaña Tripulación): una frase con gracia según lo que más les
// pesa y su ánimo. game/crew.js elige el motivo; aquí están las frases. {cap} es el nombre del
// capitán. Cada marinero dice siempre la misma de las tres (según su cara, `look`), para que no
// cambie cada vez que se abre la ficha, pero no todos dicen la misma.

// motivo → ánimo → frases. Los motivos malos tienen «triste» y «furioso»; los buenos, «tranquilo» y
// «contento». Si un ánimo no tiene frases, se usa el otro del mismo grupo.
export const SAYINGS = {
  // motín a la vista: solo quedan 8 marineros y están furiosos
  mutiny: {
    triste: [
      'Como esto siga, el barco y lo que lleva será nuestro.',
      'Ya hemos echado a suertes quién se queda con tu almacén, patrón.',
      'Los demás hablan de motín. Yo no digo nada… todavía.',
    ],
    furioso: [
      '¡Ocho somos y ocho remos! ¡El barco es nuestro si queremos!',
      '¡Al próximo puerto, la carga se reparte entre los que reman!',
      '¡Que el patrón nade, que el barco lo llevamos nosotros!',
    ],
  },
  // se va a ir (moral 0) o puede desertar (moral < 25)
  leave: {
    triste: [
      'En el próximo puerto me bajo. Y no pienso mirar atrás.',
      'Diles a los demás que me fui a criar cabras.',
      'Mi madre tenía razón: tenía que haber sido alfarero.',
    ],
    furioso: [
      '¡En cuanto pise tierra, me largo! ¡Y me llevo mi remo!',
      'Que reme Baal, que yo ya he remado bastante.',
      '¡Este barco y yo hemos terminado!',
    ],
  },
  // no cobra (monedas a 0)
  unpaid: {
    triste: [
      '¿Paga? ¿Qué paga? Ah, esa leyenda que contaban los viejos.',
      'Mi familia espera unas monedas que no llegan.',
      'Ni para un mendrugo me da ya, patrón.',
    ],
    furioso: [
      '¡Ni un remo más hasta que suene la plata!',
      '¡Hasta los esclavos de Asiria comen caliente!',
      '¡O monedas, o me como la vela!',
    ],
  },
  // rema demasiado (más de 1 min 40 s seguidos)
  row: {
    triste: [
      'Tengo más callos que un camello de Damasco.',
      'Remo, remo, remo… ¿para qué tenemos vela, patrón?',
      'Ya no siento los brazos. Ni las piernas. Ni las ganas.',
    ],
    furioso: [
      'Si Baal hubiera querido que remáramos tanto, nos habría dado cuatro brazos.',
      '¡Tengo las manos en carne viva! Ni una palada más.',
      '¡Remamos más que los galeotes de Sidón!',
    ],
  },
  // mucho tiempo seguido en el mar
  sea: {
    triste: [
      'Ya hablo con los peces. Y me contestan.',
      'Echo de menos la tierra firme… ¿cuándo atracamos?',
      'Sueño con pan recién hecho y me despierto con sal.',
    ],
    furioso: [
      'Como no pise tierra pronto, me caso con una sirena.',
      '¡Horas y horas sin ver un puerto! ¿Vamos a Tarsis o qué?',
      '¡Si veo una ola más, la muerdo!',
    ],
  },
  // la paga es baja
  payLow: {
    triste: [
      'Con esto no me llega ni para el vino aguado de Aco.',
      'Mi mujer cree que reparto pescado, no que soy marinero.',
      'Por esta paga, que rememos con cucharas.',
    ],
    furioso: [
      '¡Esto no es una paga, es una limosna!',
      '¡En Sidón pagan el doble por remar la mitad!',
      '¡Que me paguen en conchas de múrice!',
    ],
  },
  // sin capitán
  noCaptain: {
    triste: [
      'Aquí manda todo el mundo y no manda nadie.',
      'Un barco sin capitán es como un ánfora sin asas.',
      '¿Quién lleva el timón? ¿Tú? ¿Yo? ¿El gato?',
    ],
    furioso: [
      '¡Este barco va a la deriva, y yo con él!',
      '¡Que alguien mande aquí antes de que nos comamos la costa!',
      '¡Ni capitán ni rumbo!',
    ],
  },
  // capitán aprendiz
  rookie: {
    triste: [
      'El capitán ha preguntado dónde está la proa. Dos veces.',
      '{cap} aún no distingue babor de estribor.',
      'Con {cap} al mando, rezo a todos los dioses. Por si acaso.',
    ],
    furioso: [
      '¡{cap} casi nos estampa contra el muelle!',
      '¡Que alguien le enseñe a {cap} lo que es el viento!',
      '¡Ese capitán no sabe ni nadar!',
    ],
  },
  // la paga es generosa
  payHigh: {
    tranquilo: ['Con esta paga, hasta me caen bien las olas.', 'Paga buena, barco bueno.', 'No me quejo. Bueno, un poco, por costumbre.'],
    contento: [
      '¡Con esta paga remo hasta Tarsis y vuelvo cantando!',
      '¡Esta noche invito yo a vino en el puerto!',
      '¡Patrón, por usted remo hasta las columnas de Melqart!',
    ],
  },
  // capitán veterano o maestro
  goodCaptain: {
    tranquilo: [
      'Con {cap} al timón se duerme tranquilo.',
      '{cap} sabe lo que hace. Eso ya es mucho.',
      'Hay capitanes y hay capitanes. {cap} es de los buenos.',
    ],
    contento: [
      'Con {cap} al timón, hasta las tormentas piden permiso.',
      '¡{cap} huele el viento antes de que sople!',
      '¡A las órdenes de {cap} iría hasta el fin del mar!',
    ],
  },
  // descansando en el puerto
  port: {
    tranquilo: [
      'Pan, vino y tierra firme: que los dioses no me pidan más.',
      'Un buen descanso y como nuevo.',
      'Aquí se está bien. Mañana, ya veremos.',
    ],
    contento: ['¡Que los dioses guarden este barco!', '¡Música, vino y ni una ola! ¡Esto es vida!', '¡Esta noche se canta en la taberna!'],
  },
  // sin motivo claro
  calm: {
    tranquilo: ['Ni bien ni mal, aquí seguimos.', 'Buen viento y poca charla, así me gusta.', 'Mientras no se hunda, todo bien.'],
    contento: ['¡Buen barco, buena gente y buen mar!', '¡Que sople el viento y que no pare!', '¡Hoy hasta el agua sabe menos salada!'],
  },
};

// lo que grita un marinero al avistar un barco pirata, según cómo vengan armados (PIRATES.ARMS).
// Habla un marinero fenicio: sus dioses son Baal, Melqart (el de Tiro), Eshmún (el que cura, de
// Sidón), Astarté y Resef (el de la guerra y la peste). Se elige una al azar
export const PIRATE_SHOUTS = {
  mal: [
    '¡Mirad esa chusma: palos y cuchillos de destripar pescado! Melqart se ríe de ellos.',
    'Esos no llevan ni un escudo. ¡Traen más hambre que bronce!',
    '¡Por Baal, si van armados con remos rotos! Que vengan, que vengan…',
    'Cuatro harapientos y una espada oxidada. Esta noche cenamos tranquilos.',
  ],
  armados: [
    'Llevan espadas y escudos, patrón. Estos saben pelear: ¡ojo avizor!',
    'Veo brillar el bronce en esa cubierta. ¡Afilad las lanzas!',
    '¡Por Melqart, que traen lanzas! Aquí no se duerme nadie.',
    'Escudos colgados de la borda… esos no vienen a comprar púrpura.',
  ],
  dientes: [
    '¡Por Baal! ¡Vienen armados hasta los dientes!',
    '¡Que Eshmún nos guarde: espadas, lanzas y escudos para todos!',
    'Brilla el bronce como el sol sobre Tiro… ¡son muchos y bien armados!',
    '¡Resef navega con ellos, patrón! Mejor buscar un puerto, y rápido.',
  ],
};
