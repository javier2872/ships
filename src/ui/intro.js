// Pantalla de inicio de la primera partida: el nombre del mercader y la facción (game/state_merchant.js).
// Sale mientras la partida no tenga mercader (partida nueva, o cerrada antes de elegir); el tutorial
// (ui/tutorial.js) espera a que se cierre. Solo se juega con los fenicios: las demás facciones se ven
// en gris («Próximamente»). Lo elegido ya no se cambia. Sale también una vez en las partidas de antes.
import { BALANCE as B } from '../game/balance.js';
import { randomMerchantName } from '../game/state_merchant.js';
import { escapeHTML, lock } from './format.js';
import { Icons, FACTION_EMBLEM } from './icons.js';

const M = B.MERCHANT;
const LINE = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
// símbolos de las facciones que aún no están (la fenicia usa el alef de las ciudades, icons.js)
const EMBLEMS = {
  griegos: `<svg viewBox="0 0 32 32"><path d="M9 25 L16 7 L23 25 M11.5 19 H20.5" ${LINE}/></svg>`, // alfa
  egipcios: `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="9.5" rx="4.5" ry="5.5" ${LINE}/><path d="M16 15 V27 M9 16.5 H23" ${LINE}/></svg>`, // anj
};
const DICE = `<svg viewBox="0 0 32 32"><rect x="5" y="5" width="22" height="22" rx="5" fill="#fffaf0" stroke="#5a3518" stroke-width="2"/>
  ${[
    [11, 11],
    [21, 11],
    [16, 16],
    [11, 21],
    [21, 21],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#7b2d8e"/>`)
    .join('')}</svg>`;

export class Intro {
  // onDone(): ya hay mercader (main.js vuelve a pintar el tutorial)
  constructor({ state, press, onDone }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.onDone = onDone;
    this.faction = M.FACTIONS[0].id;
    this.el = document.createElement('div');
    this.el.id = 'intro';
    this.el.setAttribute('role', 'dialog');
    this.el.innerHTML = this.html(randomMerchantName());
    document.body.append(this.el);
    /** @type {HTMLInputElement} */
    this.input = this.el.querySelector('.name');
    /** @type {HTMLElement} */
    this.warn = this.el.querySelector('.warn');
    this.el.addEventListener('pointerdown', e => e.stopPropagation()); // ni el timón ni el mapa
    press(this.el.querySelector('.dice'), () => this.roll());
    press(this.el.querySelector('.go'), () => this.start(), { swap: true }); // cierra la ventana
    this.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') this.start();
    });
    this.input.addEventListener('input', () => this.warn.classList.remove('on'));
    this.el.classList.toggle('on', !state.merchant);
  }
  get isOpen() {
    return this.el.classList.contains('on');
  }
  html(name) {
    const cards = M.FACTIONS.map(f => {
      const em = FACTION_EMBLEM[f.id] ? `<img src="${Icons.dataURL(FACTION_EMBLEM[f.id])}" alt="">` : EMBLEMS[f.id] || '';
      const what = f.open ? f.what : `${lock} ${f.what}`;
      return `<button class="fac${f.id === this.faction ? ' on' : ''}" data-fac="${f.id}" ${f.open ? '' : 'disabled'}>
        <span class="em">${em}</span><b>${f.name}</b><small>${what}</small></button>`;
    }).join('');
    return `<div class="box"><h2>Tu casa comercial</h2><p class="sub">Costa de Fenicia, hacia el 340 a.C.</p>
      <label for="introName">Nombre del mercader</label>
      <div class="row"><input id="introName" class="name" maxlength="${M.NAME_MAX}" value="${escapeHTML(name)}" autocomplete="off">
        <button class="dice" aria-label="Otro nombre al azar">${DICE}</button></div>
      <p class="warn">Escribe un nombre.</p>
      <label class="flabel">Facción</label><div class="facs">${cards}</div>
      <button class="go">Empezar</button></div>`;
  }
  roll() {
    this.input.value = randomMerchantName(this.input.value);
    this.warn.classList.remove('on');
  }
  start() {
    if (!this.isOpen) return;
    if (!this.state.setMerchant(this.input.value, this.faction)) {
      this.warn.classList.add('on');
      return;
    }
    this.close();
  }
  close() {
    this.input.blur();
    this.el.classList.remove('on');
    if (this.onDone) this.onDone();
  }
  // cada fotograma: si la partida ya tiene mercader (otra pieza o las pruebas lo han puesto), se cierra
  update() {
    if (this.isOpen && this.state.merchant) this.close();
  }
}
