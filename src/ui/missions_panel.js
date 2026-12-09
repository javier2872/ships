// Panel desplegable con tus misiones aceptadas, bajo el zoom (a la derecha). Cerrado muestra
// «📜 Misiones» y cuántas tienes (en naranja si a alguna le quedan menos de 3 min); abierto, una misión por línea
// («6 Trigo → Sidón», tiempo que queda y premio). Se cierra al tocar la cabecera, al tocar fuera o
// a los 8 s; tocar una misión abre el mapa de la región. Si no tienes misiones no aparece.
// Se recuerda si lo dejaste abierto.
import { Goods } from '../data/goods.js';
import { Missions } from '../game/missions.js';

export class MissionsPanel {
  static KEY = 'ships.misiones.abierto';
  static AUTO_CLOSE = 8;            // segundos abierto antes de cerrarse solo

  constructor(el, state, openMap) {
    Object.assign(this, { el, state, openMap });
    this.head = el.querySelector('.head'); this.list = el.querySelector('.list');
    this.key = ''; this.openT = 0;
    let open = false; try { open = localStorage.getItem(MissionsPanel.KEY) === '1'; } catch (e) { /* sin almacenamiento */ }
    this.setOpen(open, false);
    this.head.onclick = () => this.setOpen(!this.isOpen);
    this.list.onclick = e => { if (e.target.closest('.m')) { this.setOpen(false); this.openMap(); } };
    el.addEventListener('pointerdown', e => e.stopPropagation());          // no mueve el timón ni cierra la ficha
    document.addEventListener('pointerdown', e => { if (this.isOpen && !el.contains(e.target)) this.setOpen(false); }, true);
  }

  get isOpen() { return this.el.classList.contains('open'); }
  setOpen(open, remember = true) {
    this.el.classList.toggle('open', open);
    this.head.querySelector('i').textContent = open ? '▲' : '▼';
    this.openT = 0;
    if (remember) try { localStorage.setItem(MissionsPanel.KEY, open ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
  }

  static LATE_MS = 3 * 60000;       // con menos de 3 min sale en naranja

  update(dt) {
    const s = this.state, act = s.active;
    if (this.isOpen && act.length && (this.openT += dt) > MissionsPanel.AUTO_CLOSE) this.setOpen(false, false);
    const key = act.map(m => m.id + ':' + Missions.timeText(s.left(m)) + (s.left(m) < MissionsPanel.LATE_MS)).join(',');
    if (key === this.key) return;                                          // solo se toca el DOM cuando cambia
    this.key = key;
    this.el.classList.toggle('on', act.length > 0);
    const late = act.some(m => s.left(m) < MissionsPanel.LATE_MS);
    const b = this.head.querySelector('b'); b.textContent = act.length; b.classList.toggle('late', late);
    this.list.innerHTML = act.map(m => {
      const d = s.left(m), lt = d < MissionsPanel.LATE_MS;
      return `<div class="m" data-id="${m.id}">${m.qty} ${Goods.name(m.good)} → <b>${s.cityName(m.to)}</b>` +
             `<small class="${lt ? 'late' : ''}">${lt ? '¡' : ''}${Missions.timeText(d)}${lt ? '!' : ''} · ${m.reward} monedas</small></div>`;
    }).join('');
  }
}
