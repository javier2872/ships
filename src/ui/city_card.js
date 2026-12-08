// Ficha de una ciudad: lo que produce (con su receta) y lo que necesita, con iconos.
// Se cierra con su ✕ o tocando fuera (el mar o el mapa de fondo); tocar dentro no la cierra.
import { Goods } from '../data/goods.js';

export class CityCard {
  constructor(el) {
    this.el = el;
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();                                   // tocar dentro no llega al mar ni al mapa
      if (e.target.closest('.x')) this.close();
    });
  }
  get isOpen() { return this.el.classList.contains('on'); }
  close() { this.el.classList.remove('on'); }
  open(c) {
    const ic = id => `<img src="${Goods.dataURL(id)}" alt="">`;
    const recipe = id => Goods.inputs(id).length ? ` <small>← ${Goods.inputs(id).map(s => ic(s) + Goods.name(s)).join(' + ')}</small>` : '';
    const row = (ids, withRecipe) => ids.map(id => `<span class="g">${ic(id)}${Goods.name(id)}${withRecipe ? recipe(id) : ''}</span>`).join('');
    this.el.innerHTML = `<button class="x" aria-label="Cerrar">✕</button><b>${c.name}</b>`
      + `<div class="r p"><i>▲ Produce</i>${row(c.produce || [], true)}</div>`
      + `<div class="r n"><i>▼ Necesita</i>${row(c.needs || [], false)}</div>`;
    this.el.dataset.city = c.id;
    this.el.classList.add('on');
  }
}
