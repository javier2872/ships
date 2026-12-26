// Avisos de lo que pasa en la partida: combate con piratas (tuyo y de los barcos que te siguen),
// marineros que se van, motín, noticias de la costa, asedios, rutas comerciales y viajes con el capitán.
// Los textos están aquí, juntos, para cambiarlos sin buscar por todo el código. Usa las piezas de
// `app` (main.js): state, ui, music, pirates, convoy, sinking y placement.
import { PIRATE_SHOUTS } from '../game/sayings.js';
import { Goods } from '../data/goods.js';
import { siegeNews, siegeThe, siegeWho } from '../ui/format.js';

const cap = w => w[0].toUpperCase() + w.slice(1);

// resultado del abordaje: fuerzas, bajas y lo que se han llevado (o el botín)
export function boardText(e) {
  const fuerzas = `Tu tripulación (${Math.round(e.mine)}) contra los piratas (${Math.round(e.theirs)}).`,
    bajas = e.lost.length ? ` Han caído ${e.lost.length} de los tuyos.` : '';
  if (e.win) return `${fuerzas}${bajas} Huyen y dejan ${e.loot} monedas.`;
  const n = Object.keys(e.stolen).length;
  const what = e.order === 'defend' ? 'la mitad de la carga (la habéis defendido)' : 'toda la carga';
  return `${fuerzas}${bajas} ${n ? `Se han llevado ${what}.` : 'No llevabas carga que robar.'}`;
}

// avisos de cosas que pasan en la partida (GameState deja un resultado con un número `seq` que
// cambia cada vez): `get()` lee el resultado y `show(r)` lo enseña una sola vez
export function watcher(get, show, seq = 0) {
  return () => {
    const r = get();
    if (!r || r.seq === seq) return;
    seq = r.seq;
    show(r);
  };
}

export class Notices {
  /** @param {any} app las piezas del juego que crea main.js */
  constructor(app) {
    this.app = app;
    const say = (t, b) => app.ui.notice(t, b);
    // ---- tu barco contra los piratas (eventos de pirates.update)
    this.PIRATE = {
      hunt: (e, T) =>
        say(
          '¡Van a por la carta del rey!',
          `${cap(T.un)} ${T.name.toLowerCase()} ha salido tras de ti: quieren la carta. No se retirarán hasta que llegues a su destino.`,
        ),
      seen: (e, T) => say('¡Piratas!', `${cap(T.un)} ${T.name.toLowerCase()} te ha visto. ${this.lookoutShout(e.p.arms)}`),
      flee: (e, T) => say('Los piratas se retiran', `${cap(T.el)} ${T.name.toLowerCase()} no se atreve a seguirte hasta el puerto.`),
      sunk: (e, T) => {
        if (e.p.siege !== null) app.state.siegeSunk(e.p.siegeShip); // uno menos en el asedio
        const loot = app.state.pirateSunk(e.p.type, e.city && e.city.id);
        say('¡Pirata hundido!', `Has hundido ${T.un} ${T.name.toLowerCase()}: +${loot} monedas de botín y tus marineros lo celebran.`);
      },
      hit: e => e.killed.length && say('¡Bajas!', `Las flechas piratas han matado a ${e.killed.join(', ')}.`),
      noArrows: (e, T) => say('¡Se han quedado sin flechas!', `${cap(T.el)} ${T.name.toLowerCase()} ya no dispara: viene a abordarte.`),
      ramWarn: (e, T) =>
        say('¡Van a embestir!', `${cap(T.el)} ${T.name.toLowerCase()} carga con el espolón: gira para recibirlo de proa o de popa.`),
      ram: (e, T) =>
        say(
          e.glance ? '¡Solo te ha rozado!' : '¡Embestida!',
          `${cap(T.el)} ${T.name.toLowerCase()} te ${e.glance ? 'ha rozado' : 'ha embestido de costado'} con el espolón: −${e.dmg} de casco.`,
        ),
      oars: (e, T) =>
        say(
          '¡Remos partidos!',
          `Has pasado pegado a ${T.el} ${T.name.toLowerCase()} y le has partido los remos: irá muy despacio un rato.`,
        ),
      board: () => say('¡Abordaje!', 'Los piratas te han enganchado con garfios. ¡Cortad los cabos antes de que salten!'),
      boardYou: (e, T) =>
        say(
          '¡Al abordaje!',
          `Tus marineros saltan ${T.el === 'la' ? 'a la' : 'al'} ${T.name.toLowerCase()}. Se lucha con lo que llevéis: espadas, lanzas y escudos.`,
        ),
      cut: () => say('¡Cabos cortados!', 'Os habéis soltado. Volverán a intentarlo en unos segundos: aléjate o dispara.'),
      surrendered: () => say('Te has rendido', 'Les das la mitad de tu carga libre y se van sin luchar. Nadie ha muerto.'),
      boarded: e => say(e.win ? '¡Abordaje rechazado!' : 'Te han abordado', boardText(e)),
      destroyed: e => app.sinking.begin(!e.p || app.ship.burning), // sin pirata: lo ha hundido el fuego
    };
    // ---- lo que les pasa a los barcos que te siguen (se defienden solos; si se hunden, convoyLost)
    this.FOLLOWER = {
      hit: (e, T, n) => e.killed.length && say(`¡Bajas en el «${n}»!`, `Las flechas piratas han matado a ${e.killed.join(', ')}.`),
      ram: (e, T, n) =>
        say(`¡Embisten al «${n}»!`, `${cap(T.el)} ${T.name.toLowerCase()} lo ha embestido con el espolón: −${e.dmg} de casco.`),
      board: (e, T, n) => say(`¡Abordan al «${n}»!`, 'Los piratas lo han enganchado con garfios. Su capitán defiende la carga.'),
      boarded: (e, T, n) => say(e.win ? `El «${n}» rechaza el abordaje` : `Han abordado al «${n}»`, boardText(e)),
    };
    this.watchers = this.makeWatchers(say);
  }

  // dónde cumples la condena (y, si estabas en el mar, te llevan allí)
  jailCity() {
    const { ship, land, state, sinking, placement } = this.app;
    if (sinking.on && state.wreck) return placement.city(state.wreck.city);
    if ((ship.mode === 'docked' || ship.mode === 'docking') && ship.port) return ship.port;
    const c = land.berthNear(ship.x, ship.y);
    placement.relocate(c);
    return c;
  }
  // un suceso del combate: suena (espolón, garfios, cabos, hundirse…) y sale su aviso
  pirateEvent(e) {
    const { music, pirates } = this.app;
    if (music.fx) music.fx.event(e);
    const T = e.p && pirates.T[e.p.type];
    if (e.type === 'seen' && (e.p.siege !== null || e.p.escort)) return; // ya avisados: «¡X está sitiada!», «¡Atacan al mercante!»
    if (e.p && e.p.preyId === 'escort') {
      this.escortEvent(e, T);
      return;
    }
    if (e.p && e.p.preyId != null) this.followerEvent(e, T);
    else this.PIRATE[e.type](e, T);
  }
  // lo que le pasa al mercante que escoltas (game/state_escort.js)
  escortEvent(e, T) {
    const g = this.app.state.escort,
      name = g ? g.name : 'el mercante';
    const show = {
      ram: () =>
        this.app.ui.notice('¡Embisten al mercante!', `${cap(T.el)} ${T.name.toLowerCase()} ha embestido a «${name}»: −${e.dmg} de casco.`),
      board: () =>
        this.app.ui.notice(
          '¡Abordan al mercante!',
          `Los piratas han enganchado a «${name}». ¡Hunde a ${T.el} ${T.name.toLowerCase()} antes de que salten!`,
        ),
    }[e.type];
    if (show) show();
    else if (['sunk', 'flee', 'noArrows'].includes(e.type)) this.PIRATE[e.type](e, T);
  }
  followerEvent(e, T) {
    const r = this.app.state.shipById(e.p.preyId),
      show = this.FOLLOWER[e.type];
    if (r && show) show(e, T, r.shipName);
    else if (['seen', 'sunk', 'flee', 'noArrows'].includes(e.type)) this.PIRATE[e.type](e, T);
  }
  // el vigía grita cómo vienen armados: «Abdmelqart grita: “¡Por Baal! ¡Vienen armados hasta los dientes!”»
  lookoutShout(arms) {
    const { state, music } = this.app;
    const lines = PIRATE_SHOUTS[arms] || PIRATE_SHOUTS.armados,
      s = state.sailors[Math.floor(Math.random() * state.sailors.length)];
    const line = lines[Math.floor(Math.random() * lines.length)];
    music.voice.say(line, s ? s.name : 'vigía'); // lo dice en voz alta
    return s ? `${s.name} grita: «${line}»` : `«${line}»`;
  }

  // ---- avisos de la partida que se miran cada fotograma
  makeWatchers(say) {
    const { state, placement } = this.app;
    return [
      // el rey te mete en prisión (state_royal.js): en el puerto donde estás o, en el mar, en el más
      // cercano (los soldados del rey te llevan allí); hundiéndote, en el del rescate
      watcher(
        () => state.prison && { seq: state.jailSeq },
        () => {
          const c = this.jailCity();
          state.prison.city = c.id;
          say('¡A prisión!', `Los soldados del rey te encierran en ${c.name} ${state.jailLeft()} min: no puedes zarpar ni comerciar.`);
        },
      ),
      // viaje con el capitán: al acabar, el barco aparece atracado en el destino (si es el que
      // manejas, la cámara va con él; si es otro de la flota, solo el aviso)
      watcher(
        () => state.voyageResult,
        r => {
          if (r.ship === undefined || r.ship === state.ship.id) placement.relocate(placement.city(r.to));
          say(r.ok ? 'Misión cumplida por el capitán' : 'El capitán ha vuelto sin cumplir', r.text);
        },
        state.voyageResult ? state.voyageResult.seq : 0,
      ),
      // alguien se va (al llegar a puerto o con la moral a 0 en puerto)
      watcher(
        () => state.crewGone,
        g =>
          say(
            g.names.length === 1 ? 'Un marinero se ha ido' : `${g.names.length} marineros se han ido`,
            `${g.names.join(', ')} ${g.names.length === 1 ? 'se ha ido' : 'se han ido'} con sus armas. Mira la moral de la tripulación en la pestaña Tripulación.`,
          ),
      ),
      // motín: aviso y, si se ha perdido la partida, el barco vuelve a Tiro como al empezar
      watcher(
        () => state.mutinyResult,
        r => {
          if (r.lost) placement.relocate(placement.city('tiro'));
          if (r.shipLost) placement.relocateSelected(); // se han quedado con el barco: manejas otro de la flota
          say(r.lost ? '¡Motín! Lo has perdido todo' : '¡Motín a bordo!', r.text);
        },
      ),
      // una noticia que mueve los precios llega mientras juegas
      watcher(
        () => state.latestNews,
        n => say('Noticias de la costa', `${n.text}. Mira los precios en el Mercado de ${state.cityName(n.city)}.`),
        state.latestNews ? state.latestNews.seq : 0,
      ),
      ...this.siegeWatchers(say),
      ...this.escortWatchers(say),
      // una ciudad crece: se dibuja más grande y se dice qué produce y necesita de nuevo
      watcher(
        () => state.cityGrew,
        g => {
          const c = placement.city(g.city);
          this.app.land.rebuildCity(c);
          say(`${c.name} ya es una ${state.cityInfo(c.id).name.toLowerCase()}`, grewText(c, g.level));
        },
      ),
    ];
  }
  // escoltas (state_escort.js): le salen piratas y cómo acaba
  escortWatchers(say) {
    const { state } = this.app;
    return [
      watcher(
        () => state.escort && state.escort.phase === 'attack' && state.escort,
        g => say('¡Atacan al mercante!', `Los piratas le salen al paso a «${g.name}». Se ha parado: hunde o ahuyenta a los atacantes.`),
      ),
      watcher(
        () => state.escortResult,
        r => say(r.ok ? 'Escolta cumplida' : 'Has perdido al mercante', r.text),
      ),
    ];
  }
  // asedios (state_siege.js): se anuncia, llegan los barcos y cómo acaba (si cae, se dibuja más pequeña)
  siegeWatchers(say) {
    const { state, placement } = this.app;
    const first = state.siege ? state.siege.seq : 0;
    return [
      watcher(
        () => state.siege,
        g => say(`¡${siegeWho(g)} van hacia ${state.cityName(g.city)}!`, siegeNews(g, state)),
        first,
      ),
      watcher(
        () => state.siegeArrived && { ...state.siege },
        g =>
          say(
            `¡${state.cityName(g.city)} está sitiada!`,
            `${siegeThe(g)} ya están frente al puerto. Ve a hundirlos: tienes ${Math.max(1, Math.ceil((g.end - state.t) / 60000))} min antes de que asalten la ciudad.`,
          ),
        state.siegeArrived ? first : 0,
      ),
      watcher(
        () => state.siegeResult,
        r => {
          if (!r.won) this.app.land.rebuildCity(placement.city(r.city));
          say(r.won ? `¡${state.cityName(r.city)} resiste!` : `¡${state.cityName(r.city)} ha caído!`, r.text);
        },
      ),
    ];
  }
  // cada fotograma: los avisos que hayan salido
  step() {
    for (const w of this.watchers) w();
    this.routeNotice();
    this.convoyLost();
  }
  // rutas comerciales: piratas en la ruta o una ruta que se para (state_route.js, routeNews)
  routeNotice() {
    const s = this.app.state,
      n = s.routeNews && s.routeNews.shift();
    if (n) this.app.ui.notice(`Ruta del «${n.ship}»`, n.text);
  }
  // un barco que te seguía se ha hundido (world/convoy.js)
  convoyLost() {
    const l = this.app.convoy.lost.shift();
    if (l)
      this.app.ui.notice(
        `El «${l.name}» se ha hundido`,
        `${l.fire ? 'El fuego' : 'Los piratas'} lo han hundido: se pierden el barco, su tripulación y su carga.`,
      );
  }
}

// lo nuevo que produce y necesita una ciudad al llegar al tamaño level
function grewText(c, level) {
  const fresh = ids => ids.filter(id => Goods.tier(id) === level).map(id => Goods.name(id).toLowerCase());
  const made = fresh(c.trade.produce),
    wants = fresh(c.trade.needs);
  const parts = [made.length && `ahora produce ${made.join(', ')}`, wants.length && `necesita ${wants.join(', ')}`].filter(Boolean);
  return parts.length
    ? `Gracias a lo que le has llevado, ${parts.join(' y ')}.`
    : 'Gracias a lo que le has llevado, su mercado mueve más mercancía.';
}
