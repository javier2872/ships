// Fila de barcos de tu flota (solo con más de uno), bajo la barra del casco: un botón por barco con
// su número, su silueta y la vida del casco; el que manejas va marcado y los que van de viaje con
// su capitán llevan una vela, y los que te siguen, un cabo que los une (.follow). Tocar uno lo selecciona (onSelect; main.js lo cambia de verdad).
// Debajo van los avisos (NoticeBar): si bajo la barra del casco no caben las fichas y los avisos
// abiertos sin pisar el joystick, las fichas van a la derecha de la barra.
import { strengthColor } from './format.js';
import { NoticeBar } from './notice_bar.js';

const HULL_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 13h20l-3 6H6z" fill="currentColor"/><path d="M12 3v10M12 4l6 7h-6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';

export class FleetBar {
  constructor(el, { state, press, onSelect }) {
    this.el = el;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.press = press;
    this.onSelect = onSelect;
    this.sig = '';
  }
  // cada fotograma: se repinta solo si algo cambia (barcos, cuál manejas, viajes, casco)
  update() {
    const s = this.state,
      sig =
        s.fleet.length > 1
          ? `${s.sel}|` +
            s.fleet.map(r => `${r.id}:${r.voyage ? 1 : 0}:${r.follow ? 1 : 0}:${Math.ceil(r.hull / 10)}:${r.shipName}`).join(',')
          : '';
    if (sig !== this.sig) {
      this.sig = sig;
      this.render();
    }
    if (sig) this.place();
  }
  render() {
    const s = this.state;
    this.el.classList.toggle('on', s.fleet.length > 1);
    if (s.fleet.length < 2) {
      this.el.innerHTML = '';
      return;
    }
    this.el.innerHTML = s.fleet
      .map((r, i) => {
        const k = r.hull / 100,
          tip = `${r.shipName}${r.voyage ? ' (de viaje con el capitán)' : r.follow ? ' (te sigue)' : ''}`;
        return `<button data-id="${r.id}" class="${i === s.sel ? 'sel' : ''}${r.voyage ? ' away' : ''}${r.follow ? ' follow' : ''}" aria-label="${tip}" title="${tip}">
          ${HULL_ICON}<b>${i + 1}</b><i style="width:${Math.round(k * 100)}%;background:${strengthColor(k)}"></i></button>`;
      })
      .join('');
    this.el.querySelectorAll('button').forEach(b => this.press(b, () => this.onSelect(+b.dataset.id)));
  }
  // bajo la barra del casco o, si ahí con los avisos debajo pisaría el joystick, a su derecha
  place() {
    const hull = document.getElementById('hull').getBoundingClientRect(),
      stick = document.getElementById('stick').getBoundingClientRect(),
      h = this.el.offsetHeight,
      G = NoticeBar.GAP,
      notes = G + 44 + NoticeBar.LIST_MIN; // los avisos con su lista abierta
    const below = hull.bottom + G + h + notes + G <= stick.top;
    this.el.style.left = `${below ? hull.left : hull.right + 6}px`;
    this.el.style.top = `${below ? hull.bottom + 6 : hull.top}px`;
  }
}
