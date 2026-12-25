// Ventana del hundimiento: cuando tu barco termina de hundirse (main.js), pregunta si pagas el
// rescate. Con rescate salvas a la tripulación (el capitán y los que caben en un gaulo pequeño);
// sin él, empiezas con un gaulo pequeño y 8 marineros nuevos. En los dos casos pierdes el barco y
// todo lo que llevaba. Lo decide game/state_hull.js (rescueCost, canRescue, resolveWreck).
import { BALANCE as B } from '../game/balance.js';
import { coin, escapeHTML } from './format.js';

export class WreckDialog {
  // onChoose(rescue): el jugador ha decidido (true: paga el rescate)
  constructor({ state, press, onChoose }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.press = press;
    this.onChoose = onChoose;
    this.el = document.createElement('div');
    this.el.id = 'wreck';
    this.el.setAttribute('role', 'dialog');
    document.body.append(this.el);
  }
  get isOpen() {
    return this.el.classList.contains('on');
  }
  // name: el barco hundido; city: el nombre del puerto más cercano
  open({ name, city }) {
    const s = this.state,
      w = s.wreck || {},
      cost = s.rescueCost,
      saved = Math.min(s.crew, B.SHIP.LEVELS[0].crew);
    const how = w.fire ? 'se ha hundido entre las llamas' : 'se ha hundido';
    const who = `${s.captain ? 'tu capitán y ' : ''}${saved} marineros`;
    this.el.innerHTML = `<div class="box"><h2>El «${escapeHTML(name)}» ${how}</h2>
      <p>Se pierden el barco y todo lo que llevaba: la carga, las armas, las flechas y las defensas.</p>
      <p>Unos pescadores de ${escapeHTML(city)} pueden rescatar a ${who} por ${cost} monedas.</p>
      <div class="acts"><button data-act="rescue" ${s.canRescue ? '' : 'disabled'}>Pagar el rescate · ${coin()}${cost}
        <small>${s.canRescue ? `sigues con tu tripulación en un gaulo pequeño` : 'no tienes bastantes monedas'}</small></button>
      <button data-act="none">No pagar<small>${s.fleet.length > 1 ? 'se pierden el barco y su tripulación' : '8 marineros nuevos y un gaulo pequeño'}</small></button></div></div>`;
    this.el.querySelectorAll('button').forEach(b => this.press(b, () => this.choose(b), { swap: true })); // cierra la ventana
    this.el.classList.add('on');
  }
  choose(b) {
    if (b.disabled || !this.isOpen) return;
    this.el.classList.remove('on');
    this.onChoose(b.dataset.act === 'rescue');
  }
}
