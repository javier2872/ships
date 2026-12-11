// Ventana de la ciudad: se abre cuando el barco está atracado (botón «Entrar en …» o tocando el
// nombre de la ciudad). Tiene pestañas: Puerto (tu barco: bodega y armamento), Dársena (casco,
// reparación y tripulación),
// Ciudad (comprar almacén y construir edificios), Mercado (comprar lo que produce y vender lo
// que necesita), Misiones (encargos e influencia) y Almacén (solo si tienes almacén en esa ciudad).
import { Icons } from '../icons.js';
import { money, holdText } from '../format.js';
import { PortTab } from './port_tab.js';
import { DockTab } from './dock_tab.js';
import { MarketTab } from './market_tab.js';
import { BuildTab } from './build_tab.js';
import { WarehouseTab } from './warehouse_tab.js';
import { UnderworldTab } from './underworld_tab.js';
import { MissionsTab } from './missions_tab.js';

export class CityWindow {
  static TABS = [
    { id: 'puerto', name: 'Puerto', tab: PortTab },
    { id: 'darsena', name: 'Dársena', tab: DockTab },
    { id: 'ciudad', name: 'Ciudad', tab: BuildTab },
    { id: 'mercado', name: 'Mercado', tab: MarketTab },
    { id: 'misiones', name: 'Misiones', tab: MissionsTab },
    { id: 'bajos', name: 'Bajos fondos', tab: UnderworldTab, dark: true },
    { id: 'almacen', name: 'Almacén', tab: WarehouseTab, visible: w => w.state.hasWarehouse(w.city.id) },
  ];

  constructor(el, { state, getShip }) {
    Object.assign(this, { el, state, getShip });
    this.city = null;
    this.tabId = 'puerto';
    this.note = '';
    el.innerHTML = `<div class="head"><b class="title"></b><span class="info"></span><button class="x" aria-label="Cerrar">✕</button></div>
      <div class="tabs"></div>
      <div class="body"></div>`;
    this.$ = sel => el.querySelector(sel);
    el.addEventListener('pointerdown', e => e.stopPropagation()); // no llega al mar
    el.addEventListener('click', e => {
      if (e.target.closest('.x')) return this.close();
      const t = e.target.closest('[data-tab]');
      if (t) return this.show(t.dataset.tab);
      const a = e.target.closest('[data-act]');
      if (a && !a.disabled) {
        this.note = this.tab.act(a.dataset.act, a.dataset, this) || '';
        this.render();
      }
    });
    state.onChange(() => {
      if (this.isOpen) this.renderHead();
    });
  }

  get isOpen() {
    return this.el.classList.contains('on');
  }
  get tabs() {
    return CityWindow.TABS.filter(t => !t.visible || t.visible(this));
  }
  get tab() {
    return (this.tabs.find(t => t.id === this.tabId) || this.tabs[0]).tab;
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
    this.tabId = this.city && this.tabs.some(t => t.id === tabId) ? tabId : 'puerto';
    this.note = '';
    this.captainPick = false; // Dársena: ventana para elegir capitán
    this.sailorSel = null; // Dársena: marinero elegido (null = el más descontento)
    this.render();
    this.$('.body').scrollTop = 0;
  }

  renderHead() {
    const s = this.state;
    this.$('.title').textContent = this.city.name;
    this.$('.info').innerHTML =
      `<span class="money"><img src="${Icons.dataURL('moneda')}" alt="">${money(s.money)}</span> · ${holdText(s, s.constructor.CAPACITY)} · Influencia ${Math.floor(s.influenceAt(this.city.id))}`;
  }
  render() {
    if (!this.city) return;
    this.renderHead();
    this.$('.tabs').innerHTML = this.tabs
      .map(t => `<button data-tab="${t.id}" class="${t.id === this.tabId ? 'on' : ''}${t.dark ? ' dark' : ''}">${t.name}</button>`)
      .join('');
    const body = this.$('.body'),
      top = body.scrollTop;
    body.innerHTML = this.tab.render(this) + (this.note ? `<div class="note">${this.note}</div>` : '');
    body.scrollTop = top;
    if (this.tab.after) this.tab.after(body, this);
  }
}
