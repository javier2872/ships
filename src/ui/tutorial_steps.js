// Pasos del tutorial de la primera partida y consejos sueltos (ui/tutorial.js los enseña).
// Cada paso:
//  - id, title y text (texto o función T => texto; T es el Tutorial, con ayudas para leer la partida)
//  - sel: lo que se ilumina (selector CSS, o función T => elemento | selector | null)
//  - next: con botón «Siguiente» (o el texto del botón); si no, done(T) dice cuándo está hecho
//  - inCity: hace falta la ventana de la ciudad abierta (si la cierras, vuelve a «Entra en la ciudad»)
//  - goal: es del primer encargo (sin encargo posible, se salta)
//  - hint: sin oscurecer la pantalla (mientras navegas); dim: oscurecer entera (bienvenida y final)
// Los consejos se enseñan una sola vez, la primera vez que pasa algo (when).

const tab = id => `#cityWin .tabs [data-tab="${id}"]`;
const listOf = ids => ids.join(', ');

export const STEPS = [
  {
    id: 'hola',
    dim: true,
    next: 'Empezar',
    title: T => `Bienvenido, ${T.state.merchantName()}`,
    text: T =>
      `Eres un mercader fenicio de Tiro, hacia el 340 a.C. Tienes un gaulo pequeño, ${T.state.crew} marineros y ${T.coins} monedas. ` +
      'En unos minutos aprenderás a navegar, comerciar, cumplir encargos y construir.',
  },
  {
    id: 'entrar',
    sel: '#enterCity',
    hint: T => !T.docked(),
    title: 'Entra en la ciudad',
    text: T =>
      T.docked()
        ? `Tu barco está atracado en ${T.portName}. Toca «Entrar en ${T.portName}» para ver su mercado, sus encargos y tu tripulación.`
        : 'Navega hasta un puerto, toca «Atracar» y luego «Entrar en …».',
    done: T => T.win.isOpen,
  },
  {
    id: 'cabecera',
    inCity: true,
    sel: '#cityWin .head .info',
    next: true,
    title: 'Tu casa comercial',
    text: 'Arriba tienes tus monedas, lo que llevas en la bodega y tu influencia en esta ciudad. En el Muelle cargas y descargas el barco.',
  },
  {
    id: 'tabMercado',
    inCity: true,
    sel: tab('mercado'),
    title: 'El mercado',
    text: 'Toca la pestaña «Mercado».',
    done: T => T.win.tabId === 'mercado',
  },
  {
    id: 'mercado',
    inCity: true,
    sel: tab('mercado'),
    next: true,
    title: 'Comprar y vender',
    text: T => {
      const c = T.win.city,
        made = c.produce.length ? `produce ${listOf(T.goodNames(c.produce))}` : 'aún es un pueblo y no produce nada';
      return (
        `Cada ciudad vende lo que produce (▲) y compra lo que necesita (▼); con pocas existencias, más caro. ${c.name} ${made}` +
        `${c.needs.length ? ' y necesita ' + listOf(T.goodNames(c.needs)) : ''}. Las ciudades crecen con lo que les vendes de lo que necesitan.`
      );
    },
  },
  {
    id: 'tabMisiones',
    inCity: true,
    sel: tab('misiones'),
    title: 'Encargos',
    text: 'Toca la pestaña «Misiones».',
    enter: T => T.makeGoal(),
    done: T => T.win.tabId === 'misiones',
  },
  {
    id: 'aceptar',
    inCity: true,
    goal: true,
    sel: T => T.offerRow(),
    title: 'Acepta un encargo',
    text: T =>
      `${T.cityName(T.goal.to)} necesita ${T.goodName}. Acepta «${T.goal.text}»: ${T.cityName(T.goal.from)} lo produce, ` +
      `a ${T.goal.km} km al ${T.goal.dir}. Toca «Aceptar».`,
    done: T => T.goalAccepted(),
  },
  {
    id: 'tabCiudad',
    inCity: true,
    sel: tab('ciudad'),
    title: 'Tu almacén y tus edificios',
    text: 'Toca la pestaña «Ciudad».',
    done: T => T.win.tabId === 'ciudad',
  },
  {
    id: 'ciudad',
    inCity: true,
    sel: tab('ciudad'),
    next: true,
    title: 'Edificios',
    text:
      'Con un almacén en la ciudad puedes construir edificios de lo que produce: granjas, minas, talleres… ' +
      'Producen para ti cada hora mientras juegas y se pagan solos en unas 4 horas. Constrúyelos cuando te sobren monedas.',
  },
  {
    id: 'otras',
    inCity: true,
    sel: '#cityWin .tabs',
    next: true,
    title: 'Las demás pestañas',
    text:
      'Astillero: repara el casco, amplía y arma tu barco. Tripulación: la moral de tus marineros, su paga y tu capitán. ' +
      'Defensa, Palacio y Bajos fondos los irás descubriendo.',
  },
  {
    id: 'cerrar',
    sel: '#cityWin .head .x',
    title: 'Vuelve al barco',
    text: 'Toca la ✕ para salir de la ciudad.',
    done: T => !T.win.isOpen,
  },
  {
    id: 'zarpar',
    sel: '#dock',
    title: 'Zarpa',
    text: T => (T.ship.mode === 'undocking' ? 'Zarpando… Tus marineros sacan el barco del puerto a remo.' : 'Toca «Zarpar».'),
    done: T => T.ship.mode === 'sail',
  },
  {
    id: 'timon',
    sel: '#stick',
    next: true,
    title: 'El timón',
    text: 'Arrastra el joystick hacia donde quieras ir. Si lo sueltas, el barco se deja llevar por el viento.',
  },
  {
    id: 'viento',
    sel: '#compass',
    next: true,
    title: 'El viento',
    text:
      'La flecha verde de la brújula es el viento: cuanto más larga, más fuerte. Con el viento por la popa vas el doble de rápido; ' +
      'de cara, la vela casi no avanza. Debajo, tu velocidad en nudos.',
  },
  {
    id: 'vela',
    sel: '#sail',
    next: true,
    title: 'La vela',
    text: '«Izar vela» para navegar con el viento; «Arriar vela» para parar o para remar.',
  },
  {
    id: 'remar',
    sel: '#row',
    next: true,
    title: 'Remar',
    text:
      'Con la vela arriada, toca «Remar» a ritmo: cada toque es una palada. Muy deprisa, los remeros se cansan (la barra del botón baja) ' +
      'y se enfadan. Con el viento de cara, remar es más rápido que la vela.',
  },
  {
    id: 'casco',
    sel: '#hull',
    next: true,
    title: 'El casco',
    text:
      'Esta barra es la vida de tu barco. Las rocas, los arrecifes, los bajos de arena y rozar la orilla la bajan; ' +
      'si llega a 0, te hundes. Se repara en el Astillero.',
  },
  {
    id: 'minimapa',
    sel: '#minimap',
    title: 'El mapa',
    text: 'Toca el minimapa para abrir el mapa de la región.',
    done: T => T.ui.regionMap.isOpen,
  },
  {
    id: 'region',
    next: true,
    title: 'El mapa de la región',
    text: T =>
      'A la izquierda, tu casa comercial: monedas, barcos, ciudades, misiones, noticias y Ajustes (ahí puedes repetir este tutorial). ' +
      `Arrastra el mapa para moverlo.${T.goal ? ` ${T.cityName(T.goal.from)} está al ${T.goal.dir} de ${T.cityName(T.goal.to)}.` : ''}`,
  },
  {
    id: 'cerrarMapa',
    sel: '#regionMap .close',
    title: 'Vuelve al mar',
    text: 'Toca la ✕ para cerrar el mapa.',
    done: T => !T.ui.regionMap.isOpen,
  },
  {
    id: 'ir',
    goal: true,
    hint: true,
    sel: T => (T.near(T.goal.from) ? T.shown('#dock') : null),
    title: T => `Rumbo a ${T.cityName(T.goal.from)}`,
    text: T => `Navega al ${T.goal.dir} hasta ${T.cityName(T.goal.from)} y, al llegar, toca «Atracar»: el barco atraca solo.`,
    done: T => T.docked(T.goal.from),
  },
  {
    id: 'comprar',
    goal: true,
    hint: T => !T.win.isOpen, // fuera de la ciudad, pequeña (que se vea el barco)
    sel: T => T.buySel(),
    title: T => `Compra ${T.goodName}`,
    text: T => `Entra en ${T.cityName(T.goal.from)}, ve al «Mercado» y compra ${T.goal.qty} de ${T.goodName} (te faltan ${T.goalMissing}).`,
    done: T => T.goalMissing === 0,
  },
  {
    id: 'volver',
    goal: true,
    hint: true,
    sel: T => {
      if (T.win.isOpen) return '#cityWin .head .x';
      return T.docked() || T.near(T.goal.to) ? T.shown('#dock') : null; // zarpar o atracar
    },
    title: T => `Vuelve a ${T.cityName(T.goal.to)}`,
    text: T => `Zarpa y vuelve a ${T.cityName(T.goal.to)}. El plazo del encargo corre: lo ves en el botón de avisos, debajo del minimapa.`,
    done: T => T.docked(T.goal.to),
  },
  {
    id: 'entregar',
    goal: true,
    hint: T => !T.win.isOpen,
    sel: T => T.deliverSel(),
    title: 'Entrega el encargo',
    text: T => `Entra en ${T.cityName(T.goal.to)}, ve a «Misiones» y toca «Entregar».`,
    done: T => !T.goalActive(),
  },
  {
    id: 'fin',
    dim: true,
    next: 'Terminar',
    title: T => (T.goalDone() ? '¡Encargo cumplido!' : 'Ya sabes lo básico'),
    text: T =>
      `${T.goalDone() ? `Has ganado monedas e influencia en ${T.cityName(T.goal.to)}. ` : ''}` +
      'Ahora te toca a ti: compra barato lo que una ciudad produce y véndelo en otra que lo necesite, construye edificios, ' +
      'contrata un capitán y amplía tu barco. Lejos de los puertos hay piratas. El tutorial se repite en Ajustes del mapa.',
  },
];

// consejos sueltos: la primera vez que pasa algo
export const TIPS = [
  {
    id: 'abordaje',
    sel: '#boardBar',
    when: T => !!T.pirates.boardState,
    title: '¡Abordaje!',
    text:
      'Te han enganchado con garfios. Toca «¡Cortad los cabos!» para soltarte; si no, en la lucha elige defender la carga, ' +
      'atacar o rendirte. Cuentan tus marineros, sus armas y tu capitán.',
  },
  {
    id: 'fuego',
    sel: '#water',
    when: T => T.state.burnT > 0,
    title: '¡Fuego a bordo!',
    text: 'Tu barco arde y el fuego crece. Toca «Agua» una y otra vez hasta apagarlo.',
  },
  {
    id: 'pirata',
    sel: '#combat',
    when: T => T.pirates.list.some(p => (p.mode === 'chase' || p.mode === 'close') && !p.siegeShip),
    title: '¡Piratas!',
    text:
      'Un barco pirata va a por ti. Dispárale con los botones redondos: Flechas y Fuego (hacen falta arcos) y Lanzas, de cerca; ' +
      'el anillo es la recarga. Si te refugias junto a un puerto, se retiran. Armas y defensas, en el Astillero.',
  },
  {
    id: 'tormenta',
    sel: '#sail',
    when: T => T.ship.storm > 0.15,
    title: '¡Tormenta!',
    text: 'El viento sopla fuerte y caen rayos. Arría la vela: con ella izada el casco se rompe deprisa. Sal remando o espera a que pase.',
  },
  {
    id: 'remolino',
    sel: '#row',
    when: T => T.ship.whirl > 0.1,
    title: 'Un remolino',
    text: 'El agua te arrastra hacia el centro dando vueltas, y en el ojo se rompe el casco. Arría la vela y rema fuerte hacia fuera.',
  },
  {
    id: 'bajio',
    when: T => !!(T.ship.hazard && T.ship.hazard.zone),
    title: T => (T.ship.hazard.zone === 'reef' ? 'Un arrecife' : 'Un bajo de arena'),
    text: 'Aquí el agua es poco profunda: el barco va más despacio y el casco se daña mientras avanzas. Sal de la zona clara del mar.',
  },
  {
    id: 'noticia',
    sel: '#notes',
    when: T => T.state.news.length > 0 || !!T.state.siege,
    title: 'Noticias de la costa',
    text:
      'Una fiesta, una sequía o la flota del Gran Rey suben o bajan los precios de una ciudad un rato; a veces los piratas asedian una. ' +
      'Las ves en este botón, junto a tus encargos.',
  },
  {
    id: 'bajos',
    when: T => T.win.isOpen && T.win.tabId === 'bajos',
    title: 'Los bajos fondos',
    text:
      'Préstamos (devuélvelos a tiempo), el perista (compra cualquier cosa, barata), contrabando (más premio, pero te pueden pillar), ' +
      'una ronda de vino para animar a tus marineros y, por un vino, rumores de piratas.',
  },
];
