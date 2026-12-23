// Ventana de la ciudad: se abre cuando el barco está atracado (botón «Entrar en …»). Cada pestaña
// responde a una pregunta y lo dice en su primera línea (intro): Muelle (cargar y descargar: bodega
// y tu almacén), Astillero (el barco: casco, reparación y armamento), Tripulación (marineros,
// capitán y paga), Mercado (comprar y vender con la ciudad), Ciudad (almacén y edificios),
// Defensa (armero, granero y murallas), Misiones, Palacio (el rey y sus cartas) (encargos e influencia) y Bajos fondos (prestamista, perista, piratas y ronda).
import { Icons } from '../icons.js';
import { money, holdText } from '../format.js';
import { TRACE, brief } from '../../core/trace.js';
import { PortTab } from './port_tab.js';
import { DockTab } from './dock_tab.js';
import { MarketTab } from './market_tab.js';
import { BuildTab } from './build_tab.js';
import { CrewTab } from './crew_tab.js';
import { UnderworldTab } from './underworld_tab.js';
import { MissionsTab } from './missions_tab.js';
import { DefenseTab } from './defense_tab.js';
import { PalaceTab } from './palace_tab.js';

export class CityWindow {
  // botones de aceptar algo: tras uno, los demás no responden ONE_SHOT_MS (act)
  static ONE_SHOT = new Set(['accept', 'escort', 'letter', 'captain', 'smuggle', 'loan', 'bribe']);
  static ONE_SHOT_MS = 700;
  static TABS = [
    { id: 'muelle', name: 'Muelle', tab: PortTab, intro: 'carga y descarga tu barco' },
    { id: 'astillero', name: 'Astillero', tab: DockTab, intro: 'construye, repara y arma tus barcos' },
    { id: 'tripulacion', name: 'Tripulación', tab: CrewTab, intro: 'tu capitán y tus marineros' },
    { id: 'mercado', name: 'Mercado', tab: MarketTab, intro: w => `compra lo que produce ${w.city.name} y vende lo que necesita` },
    { id: 'ciudad', name: 'Ciudad', tab: BuildTab, intro: w => `tu almacén y tus edificios en ${w.city.name}` },
    { id: 'defensa', name: 'Defensa', tab: DefenseTab, intro: w => `arma a ${w.city.name} y llena su granero para que aguante un asedio` },
    { id: 'misiones', name: 'Misiones', tab: MissionsTab, intro: 'encargos de la ciudad e influencia' },
    { id: 'palacio', name: 'Palacio', tab: PalaceTab, intro: w => `el rey ${w.state.kingName(w.city.id)} y sus cartas selladas` },
    { id: 'bajos', name: 'Bajos fondos', tab: UnderworldTab, dark: true, intro: 'préstamos, perista, piratas y ronda para la tripulación' },
  ];

  constructor(el, { state, getShip }) {
    /** @type {HTMLElement} */
    this.el = el;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.getShip = getShip;
    this.city = null;
    this.tabId = 'muelle';
    // lo pone UI: dice en voz alta las frases entre «» de las respuestas (audio/voice.js)
    /** @type {((text: string, who?: string) => void) | null} */
    this.say = null;
    this.note = '';
    this.oneShotAt = -1e9; // cuándo se aceptó algo por última vez (act)
    el.innerHTML = `<div class="head"><b class="title"></b><span class="info"></span><button class="x" aria-label="Cerrar">✕</button></div>
      <div class="tabs"></div>
      <div class="body"></div>`;
    this.$ = sel => el.querySelector(sel);
    el.addEventListener('pointerdown', e => e.stopPropagation()); // no llega al mar
    el.addEventListener('click', e => {
      if (e.target.closest('.x')) {
        this.close();
        return;
      }
      const t = e.target.closest('[data-tab]');
      if (t) {
        TRACE.add('toque', `${this.city.id}: pestaña ${t.dataset.tab}`);
        this.show(t.dataset.tab);
        return;
      }
      const a = e.target.closest('[data-act]');
      if (a && !a.disabled) this.act(a);
    });
    state.onChange(() => {
      if (this.isOpen) this.renderHead();
    });
  }

  // un botón de la pestaña: hace lo suyo, apunta el toque y vuelve a pintar. Los de aceptar algo no
  // responden ONE_SHOT_MS después de otro (un doble toque aceptaba también la fila que subía al
  // quitarse la aceptada: fallo visto por Javier el 2026-12-23)
  act(a) {
    const { act, ...data } = a.dataset,
      now = performance.now();
    const twice = CityWindow.ONE_SHOT.has(act) && now - this.oneShotAt < CityWindow.ONE_SHOT_MS;
    TRACE.add('toque', `${this.city.id}/${this.tabId}: ${act} ${brief(data)}${twice ? ' (doble toque: no cuenta)' : ''}`);
    if (twice) return;
    if (CityWindow.ONE_SHOT.has(act)) this.oneShotAt = now;
    this.note = this.tab.act(act, a.dataset, this) || '';
    if (this.note) TRACE.add('ciudad', this.note);
    if (this.say && this.note) this.say(this.note, this.city.id + this.tabId); // la voz del que habla
    this.render();
  }

  get isOpen() {
    return this.el.classList.contains('on');
  }
  get tabs() {
    return CityWindow.TABS.filter(t => !t.visible || t.visible(this));
  }
  get tabInfo() {
    return this.tabs.find(t => t.id === this.tabId) || this.tabs[0];
  }
  get tab() {
    return this.tabInfo.tab;
  }

  open(city, tabId = this.tabId) {
    this.city = city;
    this.note = '';
    this.el.classList.add('on');
    this.show(tabId);
  }
  close() {
    this.el.classList.remove('on');
  }
  show(tabId) {
    this.tabId = this.city && this.tabs.some(t => t.id === tabId) ? tabId : 'muelle';
    this.note = '';
    this.captainPick = false; // Tripulación: ventana para elegir capitán
    this.sailorSel = null;
    this.renaming = false; // Astillero: cambiando el nombre del barco // Tripulación: marinero elegido (null = el más descontento)
    this.render();
    this.$('.body').scrollTop = 0;
  }

  renderHead() {
    const s = this.state;
    this.$('.title').textContent = this.city.name;
    this.$('.info').innerHTML =
      `<span class="money"><img src="${Icons.dataURL('moneda')}" alt="">${money(s.money)}</span> · ${holdText(s, s.capacity)} · Influencia ${Math.floor(s.influenceAt(this.city.id))}`;
  }
  // en pantallas estrechas las pestañas se deslizan: que se vea entera la elegida
  showTab(tabs) {
    const on = tabs.querySelector('.on');
    if (!on) return;
    if (on.offsetLeft < tabs.scrollLeft) tabs.scrollLeft = on.offsetLeft - 4;
    else if (on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth)
      tabs.scrollLeft = on.offsetLeft + on.offsetWidth - tabs.clientWidth + 4;
  }
  render() {
    if (!this.city) return;
    this.renderHead();
    const tabs = this.$('.tabs'),
      left = tabs.scrollLeft;
    tabs.innerHTML = this.tabs
      .map(t => `<button data-tab="${t.id}" class="${t.id === this.tabId ? 'on' : ''}${t.dark ? ' dark' : ''}">${t.name}</button>`)
      .join('');
    tabs.scrollLeft = left;
    this.showTab(tabs);
    const body = this.$('.body'),
      top = body.scrollTop;
    const T = this.tabInfo,
      intro = typeof T.intro === 'function' ? T.intro(this) : T.intro;
    const s = this.state,
      jail = s.jailed ? `<p class="hint warn jail">Estás en prisión ${s.jailLeft()} min más: no puedes zarpar ni comerciar.</p>` : '';
    body.innerHTML =
      `<p class="intro"><b>${T.name}</b>: ${intro}</p>` +
      jail +
      this.tab.render(this) +
      (this.note ? `<div class="note">${this.note}</div>` : '');
    body.scrollTop = top;
    if (this.tab.after) this.tab.after(body, this);
  }
}
