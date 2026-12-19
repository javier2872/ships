// Qué suena en cada momento (audio/music.js y audio/sfx.js): el ambiente de la música (mar,
// puerto, ciudad, taberna o batalla), el ambiente del sitio, cada palada y cada andanada en vuelo.
// Usa las piezas de `app` (main.js): ship, state, land, wind, ui, pirates y music.
import { MathX } from '../core/math.js';
import { Ship } from '../ship/physics.js';

const BATTLE_MODES = new Set(['chase', 'close', 'board']);

export class SoundDirector {
  /** @param {any} app las piezas del juego que crea main.js */
  constructor(app) {
    this.app = app;
    this.row = { strokeT: 0, phase: 0 }; // la última palada oída
  }

  // ambiente de la música: batalla si un pirata va a por ti; dentro de la ciudad, la del mercado
  // (o la de la taberna en los Bajos fondos); atracado, la del puerto; navegando, la del mar
  mood() {
    const { pirates, ui, ship, state } = this.app;
    if (pirates.list.some(p => BATTLE_MODES.has(p.mode))) return 'battle';
    if (ui.cityWin.isOpen) return ui.cityWin.tabId === 'bajos' ? 'tavern' : 'city';
    return ship.mode === 'sail' && !state.voyage ? 'sea' : 'port';
  }

  step(dt) {
    const fx = this.app.music.fx;
    if (!fx) return;
    fx.scene(dt, this.scene());
    this.rowSound(fx);
    for (const s of this.app.pirates.shots)
      if (!s.heard) {
        s.heard = true; // cada andanada suena una vez, al salir
        fx.volley(s);
      }
  }
  // dónde estás y qué pasa, para el ambiente: cuánto se oye el puerto, el viento, la velocidad, el
  // fuego y la pelea del abordaje
  scene() {
    const { pirates, wind, ship, state, ui } = this.app;
    const board = pirates.boardState;
    return {
      port: this.portNearness(),
      wind: wind.sample(ship.x, ship.y).s,
      speed: Math.abs(ship.v || 0) / Ship.BASE,
      burning: state.burnT > 0 || pirates.list.some(p => p.burnT > 0),
      fight: !!board && board.phase === 'fight',
      city: ui.cityWin.isOpen, // dentro de la ciudad: el bullicio del mercado
      tavern: ui.cityWin.isOpen && ui.cityWin.tabId === 'bajos', // en los Bajos fondos: la taberna
    };
  }
  // atracado o en la ciudad, 1; al acercarte navegando (a menos de ~900 u), poco a poco
  portNearness() {
    const { ship, state, ui, land } = this.app;
    if (ship.mode !== 'sail' || state.voyage || ui.cityWin.isOpen) return 1;
    const c = land.portNear(ship.x, ship.y, 900);
    return c ? MathX.clamp(1 - (Math.hypot(c.port[0] - ship.x, c.port[1] - ship.y) - 150) / 700, 0, 1) : 0;
  }
  // paladas: las tuyas (el botón Remar) y las de las maniobras y los giros a remo
  rowSound(fx) {
    const ship = this.app.ship,
      row = this.row;
    if (ship.stroking && ship.strokeT < row.strokeT) fx.stroke(true, ship.oars);
    else if (!ship.stroking && ship.rowK > 0.4 && ship.rowPhase < row.phase - 0.5) fx.stroke(false, ship.oars);
    row.strokeT = ship.strokeT;
    row.phase = ship.rowPhase;
  }
}
