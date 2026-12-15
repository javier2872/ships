// Punto de entrada del juego: crea el mundo (viento, tierra, barco, mar), la partida (monedas,
// barco, mercados), la cámara, los controles y la interfaz, y ejecuta el bucle principal.
import { MathX } from './core/math.js';
import { Camera } from './core/camera.js';
import { Input } from './core/input.js';
import { Goods } from './data/goods.js';
import { MAP } from './data/maps/fenicia.js';
import { Wind } from './world/wind.js';
import { Sea } from './world/sea.js';
import { Land } from './world/land/land.js';
import { Ship } from './ship/physics.js';
import { ShipModel } from './ship/model3d.js';
import { Hull } from './ship/hull.js';
import { UI, press } from './ui/hud.js';
import { CombatBar } from './ui/combat_bar.js';
import { BoardBar } from './ui/board_bar.js';
import { WreckDialog } from './ui/wreck_dialog.js';
import { FleetBar } from './ui/fleet_bar.js';
import { FleetView } from './world/fleet_view.js';
import { Convoy } from './world/convoy.js';
import { RouteWindow } from './ui/route_window.js';
import { Pirates } from './world/pirates.js';
import { drawPirates } from './world/pirates_draw.js';
import { GameState } from './game/state.js';
import { BALANCE } from './game/balance.js';
import { PIRATE_SHOUTS } from './game/sayings.js';
import { Resolution } from './core/resolution.js';
import { PerfMeter } from './ui/perf_meter.js';
import { Music } from './audio/music.js';
import { nativeSpeaker } from './audio/native_tts.js';
import { Buildings } from './data/buildings.js';

const SE = ShipModel.SE;
const WORLD = { w: MAP.w, h: MAP.h };

// ---- lienzo
const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('c')),
  ctx = cv.getContext('2d');
let DPR = 1,
  VW = 0,
  VH = 0;
// resolución adaptable: si el juego va lento se pinta con menos píxeles (core/resolution.js)
const resolution = new Resolution(window.devicePixelRatio || 1);
const perf = new PerfMeter(); // cronometra cada parte del fotograma (panel: tres toques en la brújula)
function resize() {
  DPR = resolution.dpr;
  perf.dpr = DPR;
  VW = innerWidth;
  VH = innerHeight;
  cv.width = VW * DPR;
  cv.height = VH * DPR;
  cv.style.width = VW + 'px';
  cv.style.height = VH + 'px';
}
addEventListener('resize', resize);
resize();

// ---- mundo
const wind = new Wind();
/** @type {any} Land con los métodos de sus mixins (terrain, cities, labels, collision, routes) */
const land = new Land(MAP);
wind.shelter = (x, y) => land.shelter(x, y); // la costa frena el viento
const ship = new Ship(MAP.start.x, MAP.start.y);
ship.h = ship.desired = MAP.start.heading;
const sea = new Sea(WORLD, wind, land);

// ---- partida: monedas, barco, mercados (se guarda en el móvil)
/** @type {any} GameState con los métodos de sus mixins (state_*.js) */
const state = new GameState(land.cities);

// los demás barcos de tu flota: dónde están y cómo se dibujan (world/fleet_view.js)
const fleetView = new FleetView({ state, land });
// los que te siguen (navegar en grupo): en cuña detrás de ti, atracan y zarpan contigo (world/convoy.js)
const convoy = new Convoy({ state, land, fleetView });

// los muelles y amarraderos de cada puerto según lo que lo hayas ampliado (state_port.js); si
// cambia el puerto donde está atracado tu barco, sigue en el mismo amarradero (el de las mismas
// coordenadas en el muelle nuevo)
function syncPorts() {
  for (const c of land.ports) {
    if (!land.setPortLevel(c, state.portLevel(c.id))) continue;
    if (ship.port === c && ship.berth) {
      const b = ship.berth;
      ship.berth = c.berths.find(B => Math.hypot(B.x - b.x, B.y - b.y) < 1) || b;
    }
  }
}
syncPorts();

// deja el barco atracado (amarrado al muelle) en la ciudad c, en un amarradero libre de la flota; si
// todos tus amarres están ocupados, fondeado junto al puerto
function dockAt(c) {
  ship.mode = 'sail'; // para que los demás barcos de la flota no cuenten su amarradero de antes
  const B = c && c.berths && fleetView.freeBerths(c)[0];
  if (!B) {
    if (c && c.port) anchorAt(fleetView.anchorage(c, 0));
    return false;
  }
  Object.assign(ship, {
    mode: 'docked',
    port: c,
    berth: B,
    x: B.x,
    y: B.y,
    h: B.h,
    desired: B.h,
    v: 0,
    dvx: 0,
    dvy: 0,
    sailUp: false,
    reef: 0,
    stow: 1,
    yard: 1.4,
    strokeT: Infinity,
  });
  return true;
}
// fondea el barco en el mar en pos { x, y, h } (vela arriada, quieto)
function anchorAt(pos) {
  Object.assign(ship, { mode: 'sail', port: null, berth: null, path: null, x: pos.x, y: pos.y, h: pos.h, desired: pos.h });
  Object.assign(ship, { v: 0, dvx: 0, dvy: 0, sailUp: false, reef: 0, stow: 1, strokeT: Infinity });
}
// el barco que manejas, donde lo dejaste: atracado en su ciudad o fondeado en el mar; si su capitán
// está de viaje, en el puerto de salida; en una partida de antes de la flota, en Tiro
const city = id => land.cities.find(c => c.id === id);
function placeSelected() {
  const r = state.ship;
  if (state.voyage) dockAt(city(state.voyage.from));
  else if (r.at) dockAt(city(r.at));
  else if (r.pos) anchorAt(r.pos);
  else dockAt(city('tiro'));
}
placeSelected();

// ---- cámara, interfaz y controles
const cam = new Camera(WORLD, ship.x, ship.y, MathX.clamp(Math.min(VW, VH * 1.6) / 650, 0.7, 1.6));
// música (audio/music.js): suena tras el primer toque y se calla en segundo plano
const music = new Music(GameState.storage());
music.voice.native = nativeSpeaker(); // en el APK, la voz del móvil
window.addEventListener('pointerdown', () => music.unlock(), true); // en captura: el joystick y los botones paran el toque
window.addEventListener('keydown', () => music.unlock(), true);
document.addEventListener('visibilitychange', () => music.pause(document.hidden));
const ui = new UI({ ship, land, wind, cam, world: WORLD, state, music });
perf.attach(document.getElementById('compass')); // tres toques en la brújula: panel de fps
// piratas: aparecen, te persiguen y disparan (world/pirates.js); botones de combate encima de la vela
const pirates = new Pirates(land);
const combat = new CombatBar(document.getElementById('combat'), { state, ship, pirates, press });
const boardBar = new BoardBar({ state, pirates, press, onEvent: e => pirateEvent(e) }); // «Agua», cortar los cabos y órdenes del abordaje
const wreckDialog = new WreckDialog({ state, press, onChoose: rescue => endSink(rescue) }); // ¿pagas el rescate?
const fleetBar = new FleetBar(document.getElementById('fleet'), { state, press, onSelect: id => switchShip(id) }); // tus barcos
ui.freeBerths = c => fleetView.freeBerths(c); // al atracar, un amarradero que no ocupe otro barco tuyo
// en los mapas, los demás barcos de tu flota (con su número); tocar uno es pasar a manejarlo
const fleetMarks = () => fleetView.places().map(p => ({ ...p, n: state.fleet.indexOf(p.rec) + 1 }));
ui.minimap.fleet = fleetMarks;
ui.regionMap.fleetMarks = fleetMarks;
ui.regionMap.onFleetTap = id => switchShip(id);
ui.onManage = id => switchShip(id);
// «Ruta» (Barcos del mapa): la ruta comercial de un barco con capitán (ui/route_window.js)
const routeWin = new RouteWindow({ state, press });
ui.onRoute = id => routeWin.open(id);
// «Seguirme» / «Dejar de seguir» (Barcos del mapa): hace falta capitán y estar cerca
ui.onFollow = (id, on) => {
  const why = on ? convoy.joinBlock(id, ship) : '';
  if (why) ui.notice('No puede seguirte', why);
  else state.setFollow(id, on);
};
ui.minimap.pirates = pirates.list;
const input = new Input({
  canvas: cv,
  stick: document.getElementById('stick'),
  knob: document.getElementById('knob'),
  cam,
  ship,
  onTap: () => ui.tapAt(), // tocar el mar cierra la ficha y el resumen del barco
  onToggleSail: () => ui.toggleSail(),
  onStroke: () => ui.stroke(),
});

// ---- llevar el barco a un puerto (naufragio, motín, fin del viaje, barco destruido): cierra la
// ventana de la ciudad, lo deja atracado y centra la cámara
function relocate(c) {
  if (ui.cityWin.isOpen) ui.cityWin.close();
  convoy.releaseAll();
  dockAt(c);
  cam.x = ship.x;
  cam.y = ship.y;
}
// pasa a manejar el barco seleccionado de la partida (allí donde lo dejaste) y centra la cámara
function relocateSelected() {
  if (ui.cityWin.isOpen) ui.cityWin.close();
  placeSelected();
  cam.x = ship.x;
  cam.y = ship.y;
}
// ---- cambiar de barco (fila de barcos, mapa de la región): no en plena batalla ni maniobrando
function switchBlock() {
  if (sinking.on) return 'Tu barco se está hundiendo.';
  if (ship.mode === 'docking' || ship.mode === 'undocking') return 'Espera a que termine de atracar o de zarpar.';
  if (pirates.list.some(p => ['chase', 'close', 'board'].includes(p.mode))) return 'Hay piratas cerca: no puedes dejar el timón ahora.';
  return '';
}
function switchShip(id) {
  if (id === state.ship.id) return;
  const why = switchBlock() || state.selectBlock(id);
  if (why) {
    ui.notice('No puedes cambiar de barco', why);
    return;
  }
  const prev = state.ship,
    wasGroup = state.followers.length > 0;
  convoy.releaseAll(); // los que te seguían se quedan donde están…
  fleetView.sync(ship); // …y el que dejas, también
  state.selectShip(id);
  pirates.reset();
  relocateSelected();
  convoy.regroup(prev, wasGroup, ship); // el que dejas pasa a seguirte (si tiene capitán) y los lejanos dejan el grupo
  const r = state.ship,
    where = state.voyage
      ? `va de viaje con su capitán hacia ${state.cityName(state.voyage.to)}`
      : r.at
        ? `está atracado en ${state.cityName(r.at)}`
        : 'está fondeado en el mar';
  ui.notice(`Manejas el «${state.shipName}»`, `El ${state.shipInfo.name.toLowerCase()} ${where}.`);
}
// avisos de cosas que pasan en la partida (GameState deja un resultado con un número `seq` que
// cambia cada vez): `get()` lee el resultado y `show(r)` lo enseña una sola vez
function watcher(get, show, seq = 0) {
  return () => {
    const r = get();
    if (!r || r.seq === seq) return;
    seq = r.seq;
    show(r);
  };
}

// ---- hundimiento: con el casco a 0 (costa, rocas, piratas o fuego) el barco se hunde poco a poco
// (ardiendo si era por el fuego) y después la ventana del rescate (ui/wreck_dialog.js)
const sinking = { on: false, t: 0, fire: false, name: '' };
function beginSink(fire = ship.burning) {
  if (sinking.on) return;
  convoy.releaseAll(); // los que te seguían se quedan fondeados donde están
  const c = land.berthNear(ship.x, ship.y);
  Object.assign(sinking, { on: true, t: 0, fire: !!fire, name: state.shipName });
  state.startWreck(c.id, fire);
  pirates.reset(); // los piratas se van con lo suyo
  if (ui.cityWin.isOpen) ui.cityWin.close();
  ship.mode = 'wreck'; // sin control ni física mientras se hunde
  ship.v = 0;
  if (music.fx) music.fx.event({ type: 'sunk' });
}
// el casco ha llegado a 0 navegando y aún no se está hundiendo
const sinkNow = () => state.hull <= 0 && !sinking.on && !state.voyage && ship.mode === 'sail';
// el hundimiento avanza; al acabar, la pregunta del rescate
function stepSink(dt) {
  sinking.t += dt;
  if (sinking.t >= BALANCE.RESCUE.SINK_S && !wreckDialog.isOpen && state.wreck)
    wreckDialog.open({ name: sinking.name, city: city(state.wreck.city).name });
}
function endSink(rescue) {
  const r = state.resolveWreck(rescue);
  sinking.on = false;
  ship.mode = 'sail';
  if (r.removed) {
    // se ha perdido del todo: pasas a manejar otro barco de la flota
    relocateSelected();
    ui.notice('Barco perdido', `El «${sinking.name}» se ha hundido con sus ${r.lost} marineros. Ahora manejas el «${state.shipName}».`);
    return;
  }
  relocate(city(r.city));
  ui.notice(
    r.rescued ? 'Tripulación a salvo' : 'Sin rescate',
    r.rescued
      ? `Has pagado ${r.cost} monedas: tu tripulación sigue contigo en un gaulo pequeño, en ${city(r.city).name}.${r.lost ? ` ${r.lost} marineros no caben y se quedan en tierra.` : ''}`
      : `Empiezas de nuevo en ${city(r.city).name} con un gaulo pequeño y 8 marineros nuevos.`,
  );
}

// ---- piratas: avisos y consecuencias de lo que pasa en el combate (eventos de pirates.update)
const cap = w => w[0].toUpperCase() + w.slice(1);
const PIRATE_EVENTS = {
  seen: (e, T) => ui.notice('¡Piratas!', `${cap(T.un)} ${T.name.toLowerCase()} te ha visto. ${lookoutShout(e.p.arms)}`),
  flee: (e, T) => ui.notice('Los piratas se retiran', `${cap(T.el)} ${T.name.toLowerCase()} no se atreve a seguirte hasta el puerto.`),
  sunk: (e, T) => {
    const loot = state.pirateSunk(e.p.type, e.city && e.city.id);
    ui.notice('¡Pirata hundido!', `Has hundido ${T.un} ${T.name.toLowerCase()}: +${loot} monedas de botín y tus marineros lo celebran.`);
  },
  hit: e => e.killed.length && ui.notice('¡Bajas!', `Las flechas piratas han matado a ${e.killed.join(', ')}.`),
  noArrows: (e, T) => ui.notice('¡Se han quedado sin flechas!', `${cap(T.el)} ${T.name.toLowerCase()} ya no dispara: viene a abordarte.`),
  ramWarn: (e, T) =>
    ui.notice('¡Van a embestir!', `${cap(T.el)} ${T.name.toLowerCase()} carga con el espolón: gira para recibirlo de proa o de popa.`),
  ram: (e, T) =>
    ui.notice(
      e.glance ? '¡Solo te ha rozado!' : '¡Embestida!',
      `${cap(T.el)} ${T.name.toLowerCase()} te ${e.glance ? 'ha rozado' : 'ha embestido de costado'} con el espolón: −${e.dmg} de casco.`,
    ),
  oars: (e, T) =>
    ui.notice(
      '¡Remos partidos!',
      `Has pasado pegado a ${T.el} ${T.name.toLowerCase()} y le has partido los remos: irá muy despacio un rato.`,
    ),
  board: () => ui.notice('¡Abordaje!', 'Los piratas te han enganchado con garfios. ¡Cortad los cabos antes de que salten!'),
  cut: () => ui.notice('¡Cabos cortados!', 'Os habéis soltado. Volverán a intentarlo en unos segundos: aléjate o dispara.'),
  surrendered: () => ui.notice('Te has rendido', 'Les das la mitad de tu carga libre y se van sin luchar. Nadie ha muerto.'),
  boarded: e => ui.notice(e.win ? '¡Abordaje rechazado!' : 'Te han abordado', boardText(e)),
  destroyed: e => beginSink(!e.p || ship.burning), // sin pirata: lo ha hundido el fuego
};
// el vigía grita cómo vienen armados: «Abdmelqart grita: “¡Por Baal! ¡Vienen armados hasta los dientes!”»
function lookoutShout(arms) {
  const lines = PIRATE_SHOUTS[arms] || PIRATE_SHOUTS.armados,
    s = state.sailors[Math.floor(Math.random() * state.sailors.length)];
  const line = lines[Math.floor(Math.random() * lines.length)];
  music.voice.say(line, s ? s.name : 'vigía'); // lo dice en voz alta
  return s ? `${s.name} grita: «${line}»` : `«${line}»`;
}
function pirateEvent(e) {
  if (music.fx) music.fx.event(e); // el espolón, los garfios, cortar los cabos, hundirse…
  const T = e.p && pirates.T[e.p.type];
  if (e.p && e.p.preyId != null) followerEvent(e, T);
  else PIRATE_EVENTS[e.type](e, T);
}
// lo que les pasa a los barcos que te siguen (se defienden solos; si se hunden lo avisa convoyLostNotice)
const FOLLOWER_EVENTS = {
  hit: (e, T, n) => e.killed.length && ui.notice(`¡Bajas en el «${n}»!`, `Las flechas piratas han matado a ${e.killed.join(', ')}.`),
  ram: (e, T, n) =>
    ui.notice(`¡Embisten al «${n}»!`, `${cap(T.el)} ${T.name.toLowerCase()} lo ha embestido con el espolón: −${e.dmg} de casco.`),
  board: (e, T, n) => ui.notice(`¡Abordan al «${n}»!`, 'Los piratas lo han enganchado con garfios. Su capitán defiende la carga.'),
  boarded: (e, T, n) => ui.notice(e.win ? `El «${n}» rechaza el abordaje` : `Han abordado al «${n}»`, boardText(e)),
};
function followerEvent(e, T) {
  const r = state.shipById(e.p.preyId),
    show = FOLLOWER_EVENTS[e.type];
  if (r && show) show(e, T, r.shipName);
  else if (e.type === 'seen' || e.type === 'sunk' || e.type === 'flee' || e.type === 'noArrows') PIRATE_EVENTS[e.type](e, T);
}
function convoyLostNotice() {
  const l = convoy.lost.shift();
  if (l)
    ui.notice(
      `El «${l.name}» se ha hundido`,
      `${l.fire ? 'El fuego' : 'Los piratas'} lo han hundido: se pierden el barco, su tripulación y su carga.`,
    );
}
// resultado del abordaje: fuerzas, bajas y lo que se han llevado (o el botín)
function boardText(e) {
  const fuerzas = `Tu tripulación (${Math.round(e.mine)}) contra los piratas (${Math.round(e.theirs)}).`,
    bajas = e.lost.length ? ` Han caído ${e.lost.length} de los tuyos.` : '';
  if (e.win) return `${fuerzas}${bajas} Huyen y dejan ${e.loot} monedas.`;
  const n = Object.keys(e.stolen).length;
  const what = e.order === 'defend' ? 'la mitad de la carga (la habéis defendido)' : 'toda la carga';
  return `${fuerzas}${bajas} ${n ? `Se han llevado ${what}.` : 'No llevabas carga que robar.'}`;
}

// ---- avisos de la tripulación: alguien se va (al llegar a puerto o con la moral a 0 en puerto)
const crewGoneNotice = watcher(
  () => state.crewGone,
  g =>
    ui.notice(
      g.names.length === 1 ? 'Un marinero se ha ido' : `${g.names.length} marineros se han ido`,
      `${g.names.join(', ')} ${g.names.length === 1 ? 'se ha ido' : 'se han ido'} con sus armas. Mira la moral de la tripulación en la pestaña Tripulación.`,
    ),
);
// motín: aviso y, si se ha perdido la partida, el barco vuelve a Tiro como al empezar
const mutinyNotice = watcher(
  () => state.mutinyResult,
  r => {
    if (r.lost) relocate(city('tiro'));
    if (r.shipLost) relocateSelected(); // se han quedado con el barco: manejas otro de la flota
    ui.notice(r.lost ? '¡Motín! Lo has perdido todo' : '¡Motín a bordo!', r.text);
  },
);
// noticias que mueven los precios: aviso cuando llega una mientras juegas
// rutas comerciales: piratas en la ruta o una ruta que se para (state_route.js, routeNews)
function routeNotice() {
  const n = state.routeNews && state.routeNews.shift();
  if (n) ui.notice(`Ruta del «${n.ship}»`, n.text);
}
const newsNotice = watcher(
  () => state.latestNews,
  n => ui.notice('Noticias de la costa', `${n.text}. Mira los precios en el Mercado de ${state.cityName(n.city)}.`),
  state.latestNews ? state.latestNews.seq : 0,
);
// viaje con el capitán: al acabar, el barco aparece atracado en el destino (si es el que manejas,
// la cámara va con él; si es otro de la flota, solo el aviso)
const voyageEnd = watcher(
  () => state.voyageResult,
  r => {
    if (r.ship === undefined || r.ship === state.ship.id) relocate(city(r.to));
    ui.notice(r.ok ? 'Misión cumplida por el capitán' : 'El capitán ha vuelto sin cumplir', r.text);
  },
  state.voyageResult ? state.voyageResult.seq : 0,
);
if (state.voyageResult) setTimeout(() => ui.notice('Mientras no estabas', state.voyageResult.text), 500);

// durante un viaje con el capitán, dónde va el barco (para el minimapa y el mapa de la región):
// en línea entre el puerto de salida y el de llegada, según lo que lleva de viaje
function voyageMapPos() {
  const v = state.voyage;
  if (!v) return null;
  const a = city(v.from).port,
    b = city(v.to).port,
    k = state.voyageProgress;
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
}

// ---- bucle principal: cada fotograma, la partida, el barco y los piratas avanzan y se dibuja
let last = performance.now();
function frame(t) {
  if (resolution.frame(t - last)) resize(); // va lento (o sobrado): cambia la resolución del lienzo
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  perf.begin(performance.now());
  input.update();
  stepGame();
  perf.mark('partida');
  wind.update(dt);
  stepShip(dt);
  syncPorts();
  fleetView.sync(ship); // dónde queda el barco que manejas (atracado o fondeado)
  convoy.held = pirates.grappledIds; // los que te siguen y están enganchados por los piratas, casi parados
  if (!sinking.on) convoy.update(dt, ship, wind);
  convoyLostNotice();
  fleetView.settle(); // los que no caben en el puerto, fondeados junto a él
  perf.mark('barco');
  for (const e of pirates.update(dt, ship, state, convoy.targets())) pirateEvent(e);
  if (pirates.grappled) ship.speedMul *= BALANCE.PIRATES.GRAPPLED_SPEED; // enganchado por los piratas
  stepSound(dt);
  perf.mark('piratas');
  sea.update(dt, cam, VW, VH, ship);
  cam.follow(ship, dt);
  perf.mark('mar');
  draw(t);
  perf.mark('dibujo: nombres');
  ui.update(dt, VW, VH);
  ui.minimap.pirates = pirates.list;
  combat.update();
  boardBar.update();
  fleetBar.update();
  routeWin.update(dt);
  perf.mark('interfaz');
  perf.end();
  requestAnimationFrame(frame);
}
// la partida en tiempo real (usa el reloj, no dt) y sus avisos
function stepGame() {
  state.setAtSea(ship.mode !== 'docked' || !!state.voyage); // la moral de los marineros baja tras mucho rato en el mar
  state.update();
  voyageEnd();
  crewGoneNotice();
  mutinyNotice();
  newsNotice();
  routeNotice();
  ship.mapPos = voyageMapPos(); // de viaje: el barco se ve en los mapas por su ruta
  music.setMood(musicMood());
}
// ambiente de la música: batalla si un pirata va a por ti; dentro de la ciudad, la del mercado (o la
// de la taberna en los Bajos fondos); atracado, la del puerto; navegando, la del mar
const BATTLE_MODES = new Set(['chase', 'close', 'board']);
function musicMood() {
  if (pirates.list.some(p => BATTLE_MODES.has(p.mode))) return 'battle';
  if (ui.cityWin.isOpen) return ui.cityWin.tabId === 'bajos' ? 'tavern' : 'city';
  return ship.mode === 'sail' && !state.voyage ? 'sea' : 'port';
}
// ---- sonido (audio/sfx.js): el ambiente del sitio, cada palada y cada andanada en vuelo
const row = { strokeT: 0, phase: 0 };
function stepSound(dt) {
  const fx = music.fx;
  if (!fx) return;
  fx.scene(dt, soundScene());
  rowSound(fx);
  for (const s of pirates.shots)
    if (!s.heard) {
      s.heard = true; // cada andanada suena una vez, al salir
      fx.volley(s);
    }
}
// dónde estás y qué pasa, para el ambiente: cuánto se oye el puerto (atracado o en la ciudad, 1; al
// acercarte navegando, poco a poco), el viento, la velocidad, el fuego y la pelea del abordaje
function soundScene() {
  const board = pirates.boardState;
  return {
    port: portNearness(),
    wind: wind.sample(ship.x, ship.y).s,
    speed: Math.abs(ship.v || 0) / Ship.BASE,
    burning: state.burnT > 0 || pirates.list.some(p => p.burnT > 0),
    fight: !!board && board.phase === 'fight',
    city: ui.cityWin.isOpen, // dentro de la ciudad: el bullicio del mercado
    tavern: ui.cityWin.isOpen && ui.cityWin.tabId === 'bajos', // en los Bajos fondos: la taberna
  };
}
function portNearness() {
  if (ship.mode !== 'sail' || state.voyage || ui.cityWin.isOpen) return 1;
  const c = land.portNear(ship.x, ship.y, 900);
  return c ? MathX.clamp(1 - (Math.hypot(c.port[0] - ship.x, c.port[1] - ship.y) - 150) / 700, 0, 1) : 0;
}
// paladas: las tuyas (el botón Remar) y las de las maniobras y los giros a remo
function rowSound(fx) {
  if (ship.stroking && ship.strokeT < row.strokeT) fx.stroke(true, ship.oars);
  else if (!ship.stroking && ship.rowK > 0.4 && ship.rowPhase < row.phase - 0.5) fx.stroke(false, ship.oars);
  row.strokeT = ship.strokeT;
  row.phase = ship.rowPhase;
}
// el barco: lo que pone la partida (remos, largo, defensas, moral), la física, la llegada a
// puerto y el casco (choques, roces, arrecifes y bajos; el sitio y un casco dañado lo frenan)
function stepShip(dt) {
  ship.hullPct = state.hull; // cuanto más dañado, más roto se ve
  if (sinkNow()) beginSink(); // por si lo hundió otra cosa (los piratas, el fuego…)
  if (sinking.on) {
    stepSink(dt);
    return;
  }
  const px = ship.x,
    py = ship.y;
  ship.oars = 2 * Math.floor(state.crew / 2); // un remo por marinero, siempre par
  ship.len = state.shipLen; // largo según el nivel del barco
  ship.gear = state.defenses;
  ship.crewMul = state.rowMorale * state.waterRowK; // con la moral baja (o con los cubos de agua en la mano) se rema más despacio
  const mode0 = ship.mode,
    tired0 = ship.exhausted;
  ship.update(dt, wind);
  state.setRowing(ship.mode === 'sail' && ship.stroking, ship.pace); // remar mucho seguido baja la moral
  if (ship.exhausted && !tired0) state.rowersExhausted();
  // al atracar se acaba el tiempo seguido en el mar; los de moral 0 se van y los muy descontentos
  // pueden desertar (el aviso lo pone crewGoneNotice)
  if (mode0 === 'docking' && ship.mode === 'docked') state.arrive();
  const v0 = Math.abs(ship.v),
    hit = ship.mode === 'sail' && land.collide(ship, px, py);
  const hz = Hull.step(dt, ship, land, hit, v0);
  ship.hazard = hz;
  if (state.damageHull(hz.damage)) beginSink();
  ship.burning = state.burnT > 0;
  ship.speedMul = hz.slow * Hull.speedFactor(state.hull) * state.shipSpeedK; // + forro de plomo
}
// hundiéndose: baja, escora y se desvanece; si fue por el fuego, arde y se ennegrece
function sinkState(st) {
  if (!sinking.on) return st;
  const k = Math.min(1, sinking.t / BALANCE.RESCUE.SINK_S);
  return Object.assign(st, {
    sink: Math.max(0.001, k),
    char: sinking.fire ? Math.min(1, sinking.t / 2) : 0,
    fire: sinking.fire && k < 0.8 ? 3 : 0,
  });
}
// el mar, la tierra, tu barco (no está si va de viaje con el capitán), los piratas y los nombres
function draw(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sea.draw(ctx, cam, VW, VH);
  perf.mark('dibujo: mar');
  land.draw(ctx, cam, VW, VH, t);
  perf.mark('dibujo: tierra');
  const z = cam.z,
    sx = (ship.x - cam.x) * z + VW / 2,
    sy = (ship.y - cam.y) * SE * z + VH / 2;
  fleetView.draw(ctx, { cam, VW, VH }); // los demás barcos de tu flota
  if (!state.voyage) ShipModel.render(ctx, sx, sy, z, sinkState(ship.renderState()));
  drawPirates(ctx, { cam, VW, VH, t, ship }, pirates);
  perf.mark('dibujo: barcos');
  land.drawLabels(ctx, cam, VW, VH, { hidePortOf: ship.mode === 'sail' ? null : ship.port, safe: ui.safeRect(VW, VH) });
}
// se cerró el juego con el barco hundido y sin decidir el rescate: la pregunta sale al volver
if (state.wreck) {
  relocate(city(state.wreck.city));
  Object.assign(sinking, { on: true, t: BALANCE.RESCUE.SINK_S, fire: state.wreck.fire, name: state.shipName });
  ship.mode = 'wreck';
}
requestAnimationFrame(frame);

// acceso para las pruebas automáticas (tests/): solo en la demo, no en el APK (SHIPS_TESTS lo
// pone tools/build/build.mjs)
if (SHIPS_TESTS)
  window.__demo = {
    wind,
    ship,
    cam,
    sea,
    land,
    ui,
    input,
    perf,
    resolution,
    state,
    regionMap: ui.regionMap,
    cityWin: ui.cityWin,
    pirates,
    fleetView,
    convoy,
    switchShip,
    MAP,
    Goods,
    Buildings,
    ShipModel,
    GameState,
    PIRATE_SHOUTS,
    music,
  };
