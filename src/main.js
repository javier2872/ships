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
import { UI } from './ui/hud.js';
import { GameState } from './game/state.js';
import { Buildings } from './data/buildings.js';

const SE = ShipModel.SE;
const WORLD = { w: MAP.w, h: MAP.h };

// ---- lienzo
const cv = document.getElementById('c'),
  ctx = cv.getContext('2d');
let DPR = 1,
  VW = 0,
  VH = 0;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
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
const land = new Land(MAP);
wind.shelter = (x, y) => land.shelter(x, y); // la costa frena el viento
const ship = new Ship(MAP.start.x, MAP.start.y);
ship.h = ship.desired = MAP.start.heading;
{
  // la partida empieza con el barco atracado en el puerto de Tiro (amarrado al muelle)
  const tiro = land.cities.find(c => c.id === 'tiro'),
    B = tiro && tiro.berths && tiro.berths[0];
  if (B)
    Object.assign(ship, {
      mode: 'docked',
      port: tiro,
      berth: B,
      x: B.x,
      y: B.y,
      h: B.h,
      desired: B.h,
      v: 0,
      sailUp: false,
      reef: 0,
      stow: 1,
      yard: 1.4,
    });
}
const sea = new Sea(WORLD, wind, land);

// ---- partida: monedas, barco, mercados (se guarda en el móvil)
const state = new GameState(land.cities);

// ---- cámara, interfaz y controles
const cam = new Camera(WORLD, ship.x, ship.y, MathX.clamp(Math.min(VW, VH * 1.6) / 650, 0.7, 1.6));
const ui = new UI({ ship, land, wind, cam, world: WORLD, zoomBy: f => cam.zoomBy(f), state });
const input = new Input({
  canvas: cv,
  stick: document.getElementById('stick'),
  knob: document.getElementById('knob'),
  cam,
  ship,
  onTap: (x, y) => ui.tapAt(x, y),
  onToggleSail: () => ui.toggleSail(),
  onStroke: () => ui.stroke(),
});

// ---- bucle principal
let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  input.update();

  state.update(); // tiempo real: usa el reloj, no dt
  wind.update(dt);
  const px = ship.x,
    py = ship.y;
  ship.oars = 2 * Math.floor(state.crew / 2); // un remo por marinero, siempre par
  ship.update(dt, wind);
  if (ship.mode === 'sail') land.collide(ship, px, py);
  sea.update(dt, cam, VW, VH, ship);
  cam.follow(ship, dt);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sea.draw(ctx, cam, VW, VH);
  land.draw(ctx, cam, VW, VH, t);
  const z = cam.z,
    sx = (ship.x - cam.x) * z + VW / 2,
    sy = (ship.y - cam.y) * SE * z + VH / 2;
  ShipModel.render(ctx, sx, sy, z, ship.renderState());
  land.drawLabels(ctx, cam, VW, VH, { hidePortOf: ship.mode === 'sail' ? null : ship.port, safe: ui.safeRect(VW, VH) });
  ui.update(dt, VW, VH);
  requestAnimationFrame(frame);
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
    state,
    regionMap: ui.regionMap,
    cityWin: ui.cityWin,
    MAP,
    Goods,
    Buildings,
    ShipModel,
    GameState,
  };
