// El mercante que escoltas (game/state_escort.js): su barco y su camino por el mar. Navega solo,
// del puerto de salida al de llegada por un camino que rodea la costa (A*, como el de atraque); su
// sitio en cada momento sale de lo que lleva de camino (state.escortProgress), así sigue igual con
// el juego cerrado. Cada fotograma dice a la partida si estás cerca (escortNear) y, cuando le salen
// los piratas, los pone en el mar (Pirates.spawnEscort) y avisa cuando ya no queda ninguno.
import { BALANCE as B } from '../game/balance.js';
import { Ship } from '../ship/physics.js';
import { ShipModel } from '../ship/model3d.js';
import { screenOf } from '../core/view.js';

const E = B.ESCORT,
  STORM = B.STORM;

export class Escort {
  /** @param {{ state: any, land: any }} deps */
  constructor({ state, land }) {
    this.state = state;
    this.land = land;
    this.seq = null; // la escolta del camino calculado
    /** @type {{ x: number, y: number }[]} */
    this.path = []; // el camino del mercante
    /** @type {number[]} */
    this.dist = []; // distancia recorrida hasta cada punto del camino
    /** @type {Ship | null} */
    this.sh = null; // su barco
    this.spawnedSeq = null; // la escolta cuyos piratas ya están en el mar
    /** @type {any} las tormentas (world/storms.js; las pone main.js) */
    this.storms = null;
  }
  // el punto de aproximación del primer amarradero de la ciudad (fuera del muelle, en el mar)
  approach(cityId) {
    const c = this.land.city(cityId),
      b = c.berths[0];
    return b ? { x: b.ax, y: b.ay } : { x: c.port[0], y: c.port[1] };
  }
  // el camino de la escolta e (una vez por escolta)
  route(e) {
    if (this.seq === e.seq) return;
    const a = this.approach(e.from),
      b = this.approach(e.to);
    const way = this.land.searchSea([a.x, a.y], [b.x, b.y]);
    this.path = way ? this.land.shortcut(way, [a.x, a.y]).map(([x, y]) => ({ x, y })) : [a, b];
    this.dist = [0];
    for (let i = 1; i < this.path.length; i++)
      this.dist.push(this.dist[i - 1] + Math.hypot(this.path[i].x - this.path[i - 1].x, this.path[i].y - this.path[i - 1].y));
    this.seq = e.seq;
    this.sh = new Ship(a.x, a.y);
    this.spawnedSeq = null;
  }
  // el sitio y el rumbo a k (0..1) del camino
  at(k) {
    const total = this.dist[this.dist.length - 1] || 1,
      d = k * total;
    let i = 1;
    while (i < this.path.length - 1 && this.dist[i] < d) i++;
    const p0 = this.path[i - 1],
      p1 = this.path[i] || p0;
    const seg = this.dist[i] - this.dist[i - 1] || 1,
      f = Math.min(1, Math.max(0, (d - this.dist[i - 1]) / seg));
    return { x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f, h: Math.atan2(-(p1.y - p0.y), p1.x - p0.x) };
  }

  // ---------------------------------------------------------------- cada fotograma
  update(dt, ship, pirates) {
    const s = this.state,
      e = s.escort;
    if (!e) {
      this.seq = null;
      this.sh = null;
      s.escortNear = false;
      return;
    }
    this.route(e);
    if (e.phase === 'wait' && ship.mode === 'sail' && !s.voyage) s.escortGo(); // zarpa contigo
    this.place(e, ship, dt);
    if (e.phase === 'attack') this.attack(e, pirates);
  }
  // pone su barco donde va y dice si estás cerca
  place(e, ship, dt) {
    const s = this.state,
      sh = this.sh,
      p = this.at(s.escortProgress(e));
    sh.x = p.x;
    sh.y = p.y;
    if (e.phase !== 'wait') sh.h = p.h;
    sh.v = e.phase === 'sail' ? E.SPEED : 0;
    sh.hullPct = (100 * e.hull) / E.HULL;
    const storm = this.storms && e.phase === 'sail' ? this.storms.at(sh.x, sh.y) : 0; // su camino ya rodea los remolinos
    if (storm > 0) s.escortWeather(storm * STORM.FURLED_DPS * dt); // en la tormenta arría la vela: poco daño
    this.look(sh, ship, dt, storm > STORM.FURL);
    s.escortNear = ship.mode === 'sail' && !s.voyage && Math.hypot(ship.x - sh.x, ship.y - sh.y) < E.NEAR_R;
  }
  // con la vela izada (o arriada, si espera, lo atacan o está en una tormenta) y el balanceo de tu barco
  look(sh, ship, dt, furl = false) {
    const going = this.state.escort.phase === 'sail' && !furl;
    Object.assign(sh, {
      sailUp: going,
      reef: going ? 1 : 0,
      fill: going ? 0.7 : 0,
      yard: 0,
      luff: 0,
      flap: 0,
      bsign: 1,
      heel: 0,
      rollOsc: ship.rollOsc,
      pitchOsc: ship.pitchOsc,
      bobZ: ship.bobZ,
      stow: 1,
      rowK: 0,
      oars: 10,
    });
    sh.t = (sh.t || 0) + dt;
  }
  // le atacan: pone los piratas (una vez) y, cuando ya no queda ninguno a por él, sigue su camino
  attack(e, pirates) {
    if (this.spawnedSeq !== e.seq) {
      pirates.spawnEscort(this.sh, e.ambush);
      this.spawnedSeq = e.seq;
      return;
    }
    if (!pirates.list.some(p => p.escort && p.mode !== 'sinking' && p.mode !== 'flee')) this.state.escortClear();
  }
  // para los piratas: el mercante, si navega o lo atacan
  targets() {
    const e = this.state.escort;
    return e && this.sh && e.phase !== 'wait' ? [{ id: 'escort', ship: this.sh }] : [];
  }
  // en los mapas: dónde está { x, y } o null
  mark() {
    return this.state.escort && this.sh ? { x: this.sh.x, y: this.sh.y } : null;
  }

  // dónde se ve en la pantalla → { sx, sy, z } o null si no está o cae fuera
  onScreen({ cam, VW, VH }) {
    if (!this.state.escort || !this.sh) return null;
    const z = cam.z,
      [sx, sy] = screenOf(cam, VW, VH)(this.sh.x, this.sh.y),
      pad = 140 * z;
    return sx < -pad || sx > VW + pad || sy < -pad || sy > VH + pad ? null : { sx, sy, z };
  }
  draw(ctx, view) {
    const at = this.onScreen(view);
    if (at) ShipModel.render(ctx, at.sx, at.sy, at.z, this.sh.renderState());
  }
  // su cartel, después de todos los barcos (main.js), para que tu barco no lo tape al pasar por encima
  // (mejora 3 de Javier, 2027-01-01)
  drawTag(ctx, view) {
    const at = this.onScreen(view);
    if (at) this.drawLabel(ctx, at.sx, at.sy - 70 * at.z - 18);
  }
  // rótulo verde con su nombre y su casco, encima del barco
  drawLabel(ctx, x, y) {
    const e = this.state.escort,
      text = `Mercante «${e.name}»`;
    ctx.save();
    ctx.font = 'bold 13px Georgia';
    const w = Math.max(ctx.measureText(text).width + 16, 110);
    ctx.fillStyle = 'rgba(30, 74, 44, 0.88)';
    ctx.strokeStyle = '#7fd4a0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 14, w, 30, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f3e6c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y - 3);
    ctx.fillStyle = '#5a1e14';
    ctx.fillRect(x - w / 2 + 8, y + 8, w - 16, 4);
    ctx.fillStyle = '#7fd4a0';
    ctx.fillRect(x - w / 2 + 8, y + 8, ((w - 16) * e.hull) / E.HULL, 4);
    ctx.restore();
  }
}
