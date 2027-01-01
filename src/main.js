// Punto de entrada del juego: crea el mundo (viento, tierra, barco, mar), la partida (monedas,
// barco, mercados), la cámara, los controles y la interfaz, las une y ejecuta el bucle principal.
// Lo que antes vivía aquí está ahora en src/app/: dónde está tu barco y cambiar de barco
// (placement.js), el hundimiento (sinking.js), los avisos (notices.js) y el sonido
// (sound_director.js). Todas las piezas se reúnen en `app`, que esas clases reciben.
import { TRACE } from './core/trace.js';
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
import { UI } from './ui/hud.js';
import { press } from './ui/press.js';
import { CombatBar } from './ui/combat_bar.js';
import { BoardBar } from './ui/board_bar.js';
import { WreckDialog } from './ui/wreck_dialog.js';
import { FleetBar } from './ui/fleet_bar.js';
import { FleetView } from './world/fleet_view.js';
import { Convoy } from './world/convoy.js';
import { Escort } from './world/escort.js';
import { RouteWindow } from './ui/route_window.js';
import { Pirates } from './world/pirates.js';
import { drawPirates } from './world/pirates_draw.js';
import { Storms } from './world/storms.js';
import { Whirlpools } from './world/whirlpools.js';
import { Currents } from './world/currents.js';
import { GameState } from './game/state.js';
import { BALANCE } from './game/balance.js';
import { PIRATE_SHOUTS } from './game/sayings.js';
import { Resolution } from './core/resolution.js';
import { PerfMeter } from './ui/perf_meter.js';
import { Tutorial } from './ui/tutorial.js';
import { Intro } from './ui/intro.js';
import { Music } from './audio/music.js';
import { nativeSpeaker } from './audio/native_tts.js';
import { Buildings } from './data/buildings.js';
import { Placement } from './app/placement.js';
import { Sinking } from './app/sinking.js';
import { Notices } from './app/notices.js';
import { SoundDirector } from './app/sound_director.js';
import { screenOf } from './core/view.js';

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

// ---- mundo y partida
const wind = new Wind();
/** @type {any} Land con los métodos de sus mixins (terrain, cities, labels, collision, routes) */
const land = new Land(MAP);
wind.shelter = (x, y) => land.shelter(x, y); // la costa frena el viento
const ship = new Ship(MAP.start.x, MAP.start.y);
ship.h = ship.desired = MAP.start.heading;
const sea = new Sea(WORLD, wind, land);
/** @type {any} GameState con los métodos de sus mixins (state_*.js); se guarda en el móvil */
const state = new GameState(land.cities);
const fleetView = new FleetView({ state, land }); // los demás barcos de tu flota (world/fleet_view.js)
const convoy = new Convoy({ state, land, fleetView }); // los que te siguen (world/convoy.js)
const escort = new Escort({ state, land }); // el mercante que escoltas (world/escort.js)

// todas las piezas, para las clases de src/app/ (se van añadiendo abajo)
/** @type {any} */
const app = { wind, land, ship, sea, state, fleetView, convoy, escort };
const placement = (app.placement = new Placement(app));
for (const c of land.cities) land.rebuildCity(c); // las ciudades, del tamaño que tienen en la partida
placement.syncPorts();
placement.placeSelected();

// ---- cámara, sonido, interfaz y controles
const cam = (app.cam = new Camera(WORLD, ship.x, ship.y, MathX.clamp(Math.min(VW, VH * 1.6) / 650, 0.7, 1.6)));
// música (audio/music.js): suena tras el primer toque y se calla en segundo plano
const music = (app.music = new Music(GameState.storage()));
music.voice.native = nativeSpeaker(); // en el APK, la voz del móvil
window.addEventListener('pointerdown', () => music.unlock(), true); // en captura: el joystick y los botones paran el toque
window.addEventListener('keydown', () => music.unlock(), true);
document.addEventListener('visibilitychange', () => music.pause(document.hidden));
const ui = (app.ui = new UI({ ship, land, wind, cam, world: WORLD, state, music }));
perf.attach(document.getElementById('compass')); // tres toques en la brújula: panel de fps
const pirates = (app.pirates = new Pirates(land)); // aparecen, te persiguen y disparan (world/pirates.js)
// tormentas que pasan con el viento (world/storms.js): soplan más fuerte, llueve, caen rayos y dañan
// el casco (mucho con la vela izada)
const storms = (app.storms = new Storms(land));
wind.storm = (x, y) => storms.at(x, y);
pirates.storms = convoy.storms = escort.storms = storms; // los demás barcos las notan y las esquivan
pirates.wind = wind; // navegan a vela o a remo según sople (mejora 5, 2027-01-01)
wind.STORM_WIND = BALANCE.STORM.WIND;
storms.onThunder = k => {
  if (music.fx) music.fx.thunder(k);
};
storms.onNear = () => ui.notice('Se acerca una tormenta', 'Si te alcanza, arría la vela: con la vela izada el casco sufre mucho.');
const sinking = (app.sinking = new Sinking(app));
const notices = (app.notices = new Notices(app));
const sound = new SoundDirector(app);
const switchShip = id => placement.switchShip(id);
// botones de combate encima de la vela; «Agua», cortar los cabos y órdenes del abordaje; ¿pagas
// el rescate?; fichas de tus barcos
const combat = new CombatBar(document.getElementById('combat'), { state, ship, pirates, press, onEvent: e => notices.pirateEvent(e) });
const boardBar = new BoardBar({ state, pirates, press, onEvent: e => notices.pirateEvent(e) });
app.wreckDialog = new WreckDialog({ state, press, onChoose: rescue => sinking.end(rescue) });
const fleetBar = new FleetBar(document.getElementById('fleet'), { state, press, onSelect: switchShip });
const routeWin = new RouteWindow({ state, press }); // «Ruta» (Barcos del mapa): ui/route_window.js
// tutorial de la primera partida y consejos sueltos (ui/tutorial.js); se repite en Ajustes del mapa
const tutorial = new Tutorial({ ui, state, ship, pirates });
// primera partida: nombre del mercader y facción (ui/intro.js); el tutorial espera a que se elija
const intro = new Intro({ state, press, onDone: () => tutorial.render() });
wireUI();
const input = new Input({
  canvas: cv,
  stick: document.getElementById('stick'),
  knob: document.getElementById('knob'),
  cam,
  ship,
  onTap: () => ui.tapAt(), // tocar el mar cierra la ficha
  onToggleSail: () => ui.toggleSail(),
  onStroke: () => ui.stroke(),
});

// los ganchos de la interfaz que necesitan otras piezas (flota, rutas, grupo, piratas)
function wireUI() {
  ui.freeBerths = c => fleetView.freeBerths(c); // al atracar, un amarradero que no ocupe otro barco tuyo
  // en los mapas, los demás barcos de tu flota (con su número); tocar uno es pasar a manejarlo
  const fleetMarks = () => fleetView.places().map(p => ({ ...p, n: state.fleet.indexOf(p.rec) + 1 }));
  ui.minimap.fleet = fleetMarks;
  ui.regionMap.fleetMarks = fleetMarks;
  ui.minimap.escort = () => escort.mark(); // el mercante que escoltas
  ui.minimap.storms = storms;
  ui.regionMap.escortMark = () => escort.mark();
  ui.regionMap.onFleetTap = switchShip;
  ui.onManage = switchShip;
  ui.onRoute = id => routeWin.open(id);
  // «Seguirme» / «Dejar de seguir» (Barcos del mapa): hace falta capitán y estar cerca
  ui.onFollow = (id, on) => {
    const why = on ? convoy.joinBlock(id, ship) : '';
    if (why) ui.notice('No puede seguirte', why);
    else state.setFollow(id, on);
  };
  ui.minimap.pirates = pirates.list;
  ui.profile.onTutorial = () => {
    ui.regionMap.close();
    tutorial.restart();
  };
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
  storms.update(dt, ship, wind);
  stepShip(dt);
  stepFleet(dt);
  perf.mark('barco');
  for (const e of pirates.update(dt, ship, state, [...convoy.targets(), ...escort.targets()])) notices.pirateEvent(e);
  if (pirates.grappled) ship.speedMul *= BALANCE.PIRATES.GRAPPLED_SPEED; // enganchado por los piratas
  sound.step(dt);
  perf.mark('piratas');
  sea.update(dt, cam, VW, VH, ship);
  cam.follow(ship, dt);
  perf.mark('mar');
  draw(t);
  perf.mark('dibujo: nombres');
  stepUI(dt);
  perf.mark('interfaz');
  perf.end();
  requestAnimationFrame(frame);
}
// la partida en tiempo real (usa el reloj, no dt) y sus avisos
function stepGame() {
  state.setAtSea(ship.mode !== 'docked' || !!state.voyage); // la moral de los marineros baja tras mucho rato en el mar
  state.update();
  notices.step();
  ship.mapPos = placement.voyageMapPos(); // de viaje: el barco se ve en los mapas por su ruta
  music.setMood(sound.mood());
}
// el barco: lo que pone la partida (remos, largo, defensas, moral), la física, la llegada a
// puerto y el casco (choques, roces, arrecifes y bajos; el sitio y un casco dañado lo frenan)
// registro (core/trace.js): cada vez que tu barco pasa a navegar, atracar, quedar atracado o zarpar
let lastMode = '';
function traceMode() {
  if (ship.mode === lastMode) return;
  TRACE.add(
    'barco',
    `${lastMode || 'inicio'} → ${ship.mode}${ship.port ? ' · ' + ship.port.id : ''} · «${state.shipName}» · ${Math.round(state.money)} monedas`,
  );
  lastMode = ship.mode;
}
function stepShip(dt) {
  ship.hullPct = state.hull; // cuanto más dañado, más roto se ve
  if (sinking.due) sinking.begin(); // por si lo hundió otra cosa (los piratas, el fuego…)
  if (sinking.on) {
    sinking.step(dt);
    return;
  }
  traceMode();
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
  // pueden desertar (el aviso lo pone notices.js)
  if (mode0 === 'docking' && ship.mode === 'docked') state.arrive();
  const v0 = Math.abs(ship.v),
    hit = ship.mode === 'sail' && land.collide(ship, px, py);
  const hz = Hull.step(dt, ship, land, hit, v0);
  ship.hazard = hz;
  const perils = seaPerils(dt);
  if (state.damageHull(hz.damage + perils.damage)) sinking.begin();
  ship.burning = state.burnT > 0;
  ship.speedMul = hz.slow * perils.flow * Hull.speedFactor(state.hull) * state.shipSpeedK; // + forro de plomo
}
// remolinos (te arrastran y, en el ojo, dañan), tormentas (con la vela izada, mucho) y corrientes
// traicioneras (te llevan hacia su islote y te frenan) → { damage, flow (lo que queda de velocidad) }
function seaPerils(dt) {
  const damage = Whirlpools.step(dt, ship, land.hazards.whirls) + storms.damage(dt, ship);
  ship.storm = storms.here;
  const was = ship.current,
    flow = Currents.step(dt, ship, land.hazards.currents, s => land.hullHits(s));
  if (!was && ship.current > 0)
    ui.notice('Corrientes traicioneras', 'El agua te arrastra hacia el islote: gira y navega en dirección contraria.');
  return { damage, flow };
}
// los puertos y los demás barcos de la flota (los que te siguen se mueven con el tuyo)
function stepFleet(dt) {
  placement.syncPorts();
  fleetView.sync(ship); // dónde queda el barco que manejas (atracado o fondeado)
  convoy.held = pirates.grappledIds; // los que te siguen y están enganchados por los piratas, casi parados
  if (!sinking.on) convoy.update(dt, ship, wind);
  fleetView.settle(); // los que no caben en el puerto, fondeados junto a él
  if (!sinking.on) escort.update(dt, ship, pirates); // el mercante que escoltas
}
// el mar, la tierra, tu barco (no está si va de viaje con el capitán), los piratas y los nombres
function draw(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sea.draw(ctx, cam, VW, VH);
  perf.mark('dibujo: mar');
  land.draw(ctx, cam, VW, VH, t);
  perf.mark('dibujo: tierra');
  const z = cam.z,
    [sx, sy] = screenOf(cam, VW, VH)(ship.x, ship.y);
  fleetView.draw(ctx, { cam, VW, VH }); // los demás barcos de tu flota
  escort.draw(ctx, { cam, VW, VH }); // el mercante que escoltas
  if (!state.voyage) ShipModel.render(ctx, sx, sy, z, sinking.renderState(ship.renderState()));
  drawPirates(ctx, { cam, VW, VH, t, ship }, pirates);
  escort.drawTag(ctx, { cam, VW, VH }); // su cartel, encima de todos los barcos
  storms.draw(ctx, cam, VW, VH, t); // la sombra de las tormentas, la lluvia y los rayos
  perf.mark('dibujo: barcos');
  land.drawLabels(ctx, cam, VW, VH, { hidePortOf: ship.mode === 'sail' ? null : ship.port, safe: ui.safeRect(VW, VH) });
}
// la interfaz: botones, avisos, mapa, fichas
function stepUI(dt) {
  ui.update(dt, VW, VH);
  ui.minimap.pirates = pirates.list;
  combat.update();
  boardBar.update();
  fleetBar.update();
  routeWin.update(dt);
  intro.update();
  tutorial.update(dt);
}

sinking.resume(); // se cerró el juego hundiéndose: la pregunta del rescate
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
    storms,
    fleetView,
    convoy,
    escort,
    switchShip,
    MAP,
    Goods,
    Buildings,
    ShipModel,
    GameState,
    PIRATE_SHOUTS,
    music,
    tutorial,
    intro,
    drawFrame: draw, // dibuja un fotograma sin mover nada: tools/qa/pixels.py compara el dibujo píxel a píxel
  };
