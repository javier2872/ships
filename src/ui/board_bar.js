// Botones de las batallas con decisiones: «Agua» cuando tu barco arde (los marineros echan cubos)
// y, durante un abordaje, primero «¡Cortad los cabos!» con el tiempo que queda y después las tres
// órdenes (defender la carga, al ataque o rendirse). Lo que pasa lo deciden world/pirates.js
// (cutLines, giveOrder) y game/state_combat.js (douse, board, surrender); aquí solo se pinta y se
// toca. Solo cambia el DOM cuando cambia algo.
import { BALANCE as B } from '../game/balance.js';

const P = B.PIRATES;
const BUCKET =
  '<svg class="ci" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 10 H25 L22.5 28 H9.5 Z" fill="#a8713c" stroke="#3b2412" stroke-width="2"/><path d="M8 15 H24 M8.6 21 H23.4" stroke="#3b2412" stroke-width="1.4"/><path d="M7 10 Q16 2 25 10" fill="none" stroke="#3b2412" stroke-width="1.8"/><path d="M13 13 Q14 9 16 6 Q18 9 19 13 Q16 15 13 13 Z" fill="#5fb3d9" stroke="#2f6f8f" stroke-width="1"/></svg>';

export class BoardBar {
  // onEvent(e): eventos de lo que hace el jugador ('cut', 'surrendered'), para sus avisos (main.js)
  constructor({ state, pirates, press, onEvent }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.pirates = pirates;
    this.onEvent = onEvent;
    this.water = document.createElement('button');
    this.water.id = 'water';
    this.water.setAttribute('aria-label', 'Agua: apagar el fuego');
    this.water.innerHTML = `${BUCKET}<span>Agua</span>`;
    press(this.water, () => this.state.douse());
    this.panel = document.createElement('div');
    this.panel.id = 'boardBar';
    this.panel.addEventListener('pointerdown', e => this.tap(e));
    document.body.append(this.water, this.panel);
    /** @type {string | null} */
    this.key = ''; // lo pintado ('' = sin abordaje; null = repintar)
    this.waterKey = '';
  }
  tap(e) {
    const b = e.target.closest('button');
    if (!b) return;
    e.preventDefault();
    const ev = b.dataset.act === 'cut' ? this.pirates.cutLines() : this.pirates.giveOrder(b.dataset.order, this.state);
    if (ev) this.onEvent(ev);
    this.key = null; // repinta (la orden elegida se marca). No '', que es «sin abordaje»: tras cortar los
    // cabos, update() lo veía igual y no escondía el panel (fallo visto por Javier, 2027-01-01)
  }
  update() {
    this.syncWater();
    const b = this.pirates.boardState,
      key = b ? `${b.phase}|${Math.ceil(b.left * 2)}|${b.order}` : '';
    if (key === this.key) return;
    this.key = key;
    this.panel.classList.toggle('on', !!b);
    if (!b) return;
    this.panel.innerHTML = b.phase === 'cut' ? this.cutView(b) : this.ordersView(b);
  }
  // «Agua»: solo con tu barco ardiendo; apagado mientras los marineros vuelven a llenar los cubos
  syncWater() {
    const s = this.state,
      key = s.burnT > 0 ? `on|${s.waterCool > 0}` : '';
    if (key === this.waterKey) return;
    this.waterKey = key;
    this.water.classList.toggle('on', !!key);
    this.water.classList.toggle('off', s.waterCool > 0);
  }
  cutView(b) {
    const pct = Math.round((b.left / P.CUT_S) * 100);
    return `<button data-act="cut" class="cut" style="--p:${pct}%">¡Cortad los cabos!<small>${b.left.toFixed(1).replace('.', ',')} s</small></button>`;
  }
  ordersView(b) {
    const O = P.ORDERS;
    const btn = (k, sub) =>
      `<button data-order="${k}" class="${b.order === k ? 'on' : ''}${k === 'surrender' ? ' give' : ''}">${O[k].name}<small>${sub}</small></button>`;
    return `<p>¡Lucha en cubierta! ${Math.ceil(b.left)} s · tu orden:</p>
      ${btn('defend', 'si perdéis, solo la mitad de la carga')}${btn('attack', 'más fuerza y todo el botín, más bajas')}${btn('surrender', 'les das la mitad y nadie muere')}`;
  }
}
