// Ventana de la ciudad: se abre cuando el barco está atracado (botón «Entrar en …» o tocando el
// nombre de la ciudad). Tiene pestañas: Puerto (tu barco: bodega, marineros y armamento),
// Ciudad (edificios, próximamente), Mercado (comprar lo que produce y vender lo que necesita)
// y Misiones (próximamente). La pestaña Almacén aparecerá cuando se pueda comprar uno.
import { Icons } from '../icons.js';
import { PortTab } from './port_tab.js';
import { MarketTab } from './market_tab.js';

const soon = (title, text) => ({
  render: () => `<div class="soon"><h3>${title}</h3><p>${text}</p><p class="tag">Próximamente</p></div>`,
});

export class CityWindow {
  static TABS = [
    { id: 'puerto', name: 'Puerto', tab: PortTab },
    { id: 'ciudad', name: 'Ciudad', tab: soon('Construir en la ciudad', 'Aquí podrás construir tus propios edificios (granjas, talleres, salinas, aserraderos…) para producir las materias de esta ciudad. Lo que produzcan irá a tu almacén.') },
    { id: 'mercado', name: 'Mercado', tab: MarketTab },
    { id: 'misiones', name: 'Misiones', tab: soon('Misiones', 'Encargos de la ciudad: llevar mercancías, escoltar barcos… Al cumplirlos ganarás monedas e influencia en la ciudad.') },
  ];

  constructor(el, { state, getShip }) {
    Object.assign(this, { el, state, getShip });
    this.city = null; this.tabId = 'puerto'; this.note = '';
    el.innerHTML = `<div class="head"><b class="title"></b><span class="info"></span><button class="x" aria-label="Cerrar">✕</button></div>
      <div class="tabs">${CityWindow.TABS.map(t => `<button data-tab="${t.id}">${t.name}</button>`).join('')}</div>
      <div class="body"></div>`;
    this.$ = sel => el.querySelector(sel);
    el.addEventListener('pointerdown', e => e.stopPropagation());       // no llega al mar
    el.addEventListener('click', e => {
      if (e.target.closest('.x')) return this.close();
      const t = e.target.closest('[data-tab]'); if (t) return this.show(t.dataset.tab);
      const a = e.target.closest('[data-act]');
      if (a && !a.disabled) { this.note = this.tab.act(a.dataset.act, a.dataset, this) || ''; this.render(); }
    });
    state.onChange(() => { if (this.isOpen) this.renderHead(); });
  }

  get isOpen() { return this.el.classList.contains('on'); }
  get tab() { return CityWindow.TABS.find(t => t.id === this.tabId).tab; }

  open(city, tabId = this.tabId) {
    this.city = city; this.note = '';
    this.el.classList.add('on');
    this.show(tabId);
  }
  close() { this.el.classList.remove('on'); }
  show(tabId) { this.tabId = tabId; this.note = ''; this.render(); this.$('.body').scrollTop = 0; }

  renderHead() {
    const s = this.state;
    this.$('.title').textContent = this.city.name;
    this.$('.info').innerHTML = `Día ${s.day} · <span class="money"><img src="${Icons.dataURL('moneda')}" alt="">${s.money}</span> · Bodega ${s.cargoUsed}/${s.constructor.CAPACITY}`;
  }
  render() {
    if (!this.city) return;
    this.renderHead();
    for (const b of this.el.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.tabId);
    const body = this.$('.body'), top = body.scrollTop;
    body.innerHTML = this.tab.render(this) + (this.note ? `<div class="note">${this.note}</div>` : '');
    body.scrollTop = top;
    if (this.tab.after) this.tab.after(body, this);
  }
}
