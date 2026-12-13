// Perfil del jugador («Tu casa comercial»), a la izquierda del mapa de la región: monedas, lo que
// producen tus edificios y lo que cuestan por hora, tus barcos, tus almacenes y edificios por ciudad
// (con su estado) y tus misiones. Se desliza con el dedo si no cabe. Tocar una ciudad abre su ficha.
import { Goods } from '../data/goods.js';
import { Buildings } from '../data/buildings.js';
import { Missions } from '../game/missions.js';
import { WEAPONS } from '../game/state.js';
import { goodImg, timeLeft, stopReason, money, decimal, escapeHTML } from './format.js';

export class ProfilePanel {
  constructor(el, { state, land, getShip, onCity, onBlank }) {
    /** @type {HTMLElement} */
    this.el = el;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.getShip = getShip;
    this.onCity = onCity;
    this.onBlank = onBlank;
    this.html = '';
    this.t = 1;
    el.addEventListener('pointerdown', e => e.stopPropagation());
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-city]');
      if (!b) {
        if (this.onBlank) this.onBlank();
        return;
      } // como tocar el mapa: cierra la ficha
      const c = land.cities.find(c => c.id === b.dataset.city);
      if (c) onCity(c);
    });
  }

  // tamaño y posición (los pone el mapa de la región al colocarse)
  place(w, I) {
    Object.assign(this.el.style, { width: w + 'px', left: 8 + I.left + 'px', top: 8 + I.top + 'px', bottom: 8 + I.bottom + 'px' });
  }

  // dónde está el barco: «Atracado en Tiro», «Navegando cerca de Sidón»…
  where() {
    const s = this.getShip(),
      p = s.port;
    const v = this.state.voyage;
    if (v) return `De viaje con el capitán hacia ${this.state.cityName(v.to)}`;
    if (s.mode === 'docked') return `Atracado en ${p.name}`;
    if (s.mode === 'docking') return `Atracando en ${p.name}`;
    if (s.mode === 'undocking') return `Zarpando de ${p.name}`;
    let best = null,
      bd = Infinity;
    for (const c of this.land.cities) {
      const d = Math.hypot(c.port[0] - s.x, c.port[1] - s.y);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best ? `Navegando cerca de ${best.name}` : 'Navegando';
  }

  render() {
    const s = this.state,
      gi = id => goodImg(id);
    let prod = 0;
    for (const [cid, bs] of Object.entries(s.buildings))
      for (const [id, n] of Object.entries(bs)) prod += n * s.perHourAt(cid, id) * Goods.price(id);
    const wages = s.wagePerHour; // marineros (según la paga) y capitán
    const arms = Object.entries(WEAPONS)
      .map(([k, W]) => `${s.weapons[k]} ${W.name.toLowerCase()}`)
      .join(', ');
    const ship = `<div class="m"><b>«${escapeHTML(s.shipName)}»</b><small>${s.shipInfo.name} · ${this.where()} · bodega ${decimal(s.cargoUsed)}/${s.capacity}<br>${s.crew} marineros${s.captain ? ' y capitán' : ''} · ${arms}</small></div>`;
    const why = (cid, id) => stopReason((s.lastReport[cid] || {})[id]);
    const props =
      this.land.cities
        .filter(c => s.hasWarehouse(c.id))
        .map(c => {
          const bs = Object.entries(s.buildings[c.id] || {});
          return (
            `<div class="city" data-city="${c.id}">${c.name}</div><div class="sub">Almacén ${s.storedUsed(c.id)}/${Buildings.WAREHOUSE.capacity}` +
            bs
              .map(([id, n]) => {
                const w = why(c.id, id);
                return `<br>${gi(id)} ${Buildings.forGood(id).name}${n > 1 ? ' ×' + n : ''}${w ? ` <i>· ${w}</i>` : ''}`;
              })
              .join('') +
            '</div>'
          );
        })
        .join('') || '<p class="none">Aún no tienes almacenes: cómpralos en la pestaña Ciudad de cada puerto.</p>';
    const ms =
      s.active
        .map(m => {
          const T = timeLeft(s.left(m));
          return (
            `<div class="m">${gi(m.good)} ${m.qty} ${Goods.name(m.good)} → <b data-city="${m.to}">${s.cityName(m.to)}</b>` +
            `<small class="${T.late ? 'late' : ''}">${T.text} · ${m.reward} monedas</small></div>`
          );
        })
        .join('') || '<p class="none">Ninguna: acéptalas en la pestaña Misiones de cada puerto.</p>';
    return `<h2>Tu casa comercial</h2>
      <div class="kv">Monedas <b>${money(s.money)}</b></div>
      <div class="kv">Producción <span>+${Math.round(prod)} /hora</span></div>
      <div class="kv">Mantenimiento <span>−${s.upkeep()} /hora</span></div>
      <div class="kv">Sueldos <span>−${wages} /hora</span></div>
      <h3>Tus barcos (1)</h3>${ship}
      <h3>Almacenes y edificios</h3>${props}
      <h3>Misiones (${s.active.length}/${Missions.MAX_ACTIVE})</h3>${ms}`;
  }

  // cada fotograma con el mapa abierto: se repinta (como mucho 4 veces por segundo) si algo cambió
  update(dt) {
    if ((this.t += dt) < 0.25) return;
    this.t = 0;
    const h = this.render();
    if (h !== this.html) {
      this.html = h;
      this.el.innerHTML = h;
    }
  }
}
