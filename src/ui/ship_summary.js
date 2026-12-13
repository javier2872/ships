// Resumen de tu barco: se abre tocando la barra de vida del casco (#hull), en el mar o en puerto.
// Cabecera (nombre, tipo, casco, marineros y moral), la bodega con cuánto llevas de cada cosa
// (con candado la carga de las misiones), el armamento (cuántas de cuántos marineros) con las flechas
// de fuego, y las defensas. Solo lee la partida; se repinta si algo cambia y se cierra con la ✕ o
// con un toque en el mar (UI.tapAt).
import { Goods } from '../data/goods.js';
import { BALANCE as B } from '../game/balance.js';
import { goodImg, iconImg, lock, decimal, escapeHTML, fireArrowIcon } from './format.js';

export class ShipSummary {
  constructor(el, state) {
    this.el = el;
    this.state = state;
    this.isOpen = false;
    this.key = '';
    el.addEventListener('click', e => {
      if (e.target.closest('.x')) this.close();
    });
  }
  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }
  open() {
    this.isOpen = true;
    this.key = '';
    this.update();
    this.el.classList.add('on');
  }
  close() {
    this.isOpen = false;
    this.el.classList.remove('on');
  }
  // cada fotograma: solo repinta si ha cambiado algo de lo que enseña
  update() {
    if (!this.isOpen) return;
    const s = this.state,
      key = JSON.stringify([
        s.cargo,
        s.weapons,
        s.defenses,
        s.fireArrows,
        Math.ceil(s.hull),
        s.crew,
        Math.round(s.moraleAvg),
        s.shipName,
        s.shipLevel,
        s.active.length,
        !!s.voyage,
      ]);
    if (key === this.key) return;
    this.key = key;
    this.el.innerHTML = this.render();
  }
  render() {
    const s = this.state;
    const away = s.voyage ? `<p class="away">Navega con el capitán hacia ${escapeHTML(s.cityName(s.voyage.to))}.</p>` : '';
    return `<div class="hd"><div><b>«${escapeHTML(s.shipName)}»</b>
        <small>${s.shipInfo.name} · casco ${Math.ceil(s.hull)}/100 · ${s.crew} marineros · moral ${Math.round(s.moraleAvg)}</small></div>
        <button class="x" aria-label="Cerrar">✕</button></div>${away}
      <h4>Bodega ${decimal(s.cargoUsed)}/${s.capacity}</h4>${this.hold()}
      <h4>Armamento</h4>${this.arms()}
      <h4>Defensas</h4>${this.defenses()}`;
  }
  // lo que llevas en la bodega: cantidad de cada cosa y, con candado, la de las misiones (las flechas
  // de fuego, que también ocupan bodega, van con el armamento)
  hold() {
    const s = this.state;
    const items = Object.entries(s.cargo).map(([id, n]) => {
      const k = Math.min(n, s.locked(id));
      return `<span class="it">${goodImg(id)}${Goods.name(id)} <b>${n}</b>${k ? ` <small class="lk">${lock}${k}</small>` : ''}</span>`;
    });
    return items.length ? `<div class="g">${items.join('')}</div>` : '<p class="empty">La bodega está vacía.</p>';
  }
  // armas: cuántas de cuántos marineros, y las flechas de fuego (se disparan con las Flechas)
  arms() {
    const s = this.state;
    const items = Object.entries(B.WEAPONS).map(
      ([k, W]) => `<span class="it">${iconImg(k)}${W.name} <b>${s.weapons[k]}</b><small>/${s.crew}</small></span>`,
    );
    items.push(`<span class="it">${fireArrowIcon}Flechas de fuego <b>${s.fireArrows}</b></span>`);
    return `<div class="g">${items.join('')}</div>`;
  }
  defenses() {
    const s = this.state;
    return `<div class="g">${Object.entries(B.SHIP.DEFENSES)
      .map(([id, D]) => `<span class="it ${s.defenses[id] ? 'have' : 'no'}">${s.defenses[id] ? '✓' : '·'} ${D.name}</span>`)
      .join('')}</div>`;
  }
}
