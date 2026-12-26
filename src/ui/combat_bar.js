// Botones de combate (opción B que eligió Javier): cuatro botones redondos encima de la vela —
// Flechas, Fuego (flechas de fuego), Lanzas y, desde el 2026-12-26, Abordar (garfio; la pastilla dice
// cuántos marineros saltan)—, cada uno con cuántos te quedan en una pastilla y un anillo que se va
// llenando mientras recarga. Salen cuando un pirata te persigue o lo tienes a tiro de flecha; se
// apagan si no tienes con qué, si está lejos o mientras recargan. Van al pirata más cercano
// (world/pirates.js `attack` y `boardNow`).
const SVG = body => `<svg class="ci" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const ICONS = {
  flechas: SVG(
    '<path d="M8 3 Q26 16 8 29" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M8 3 L8 29" stroke="currentColor" stroke-width="1"/><path d="M4 16 H28 M24 12 L29 16 L24 20" fill="none" stroke="currentColor" stroke-width="2"/>',
  ),
  fuego: SVG(
    '<path d="M8 3 Q26 16 8 29" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M4 16 H24" stroke="currentColor" stroke-width="2"/><path d="M22 16 Q27 6 30 13 Q31 18 26 19 Q23 19 22 16 Z" fill="#e0722a"/><path d="M24 15 Q27 10 28.5 13.5 Q29 16 26.5 16.5 Z" fill="#f6c24a"/>',
  ),
  lanzas: SVG(
    '<path d="M4 28 L24 8" stroke="currentColor" stroke-width="2.6"/><path d="M24 8 L30 2 L27.5 10.5 Z M24 8 L21.5 4.5 L30 2 Z" fill="currentColor"/><path d="M6 26 L9 29 M8 24 L11 27" stroke="currentColor" stroke-width="1.4"/>',
  ),
};
ICONS.abordar = SVG(
  '<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3v19"/><path d="M16 22c-4 0-8-2-9-7l3 1"/><path d="M16 22c4 0 8-2 9-7l-3 1"/><path d="M16 22v5"/><path d="M12 7h8"/><path d="M16 3c3 0 5 2 5 4"/></g>',
);
const NAMES = { flechas: 'Flechas', fuego: 'Flechas de fuego', lanzas: 'Lanzas', abordar: 'Abordar' };

export class CombatBar {
  // onEvent(e): lo que hace el jugador (abordar), para sus avisos (main.js)
  constructor(el, { state, ship, pirates, press, onEvent }) {
    /** @type {HTMLElement} */
    this.el = el;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.ship = ship;
    this.pirates = pirates;
    this.kinds = Object.keys(ICONS);
    el.innerHTML = this.kinds.map(k => `<button data-k="${k}" class="${k}" aria-label="${NAMES[k]}">${ICONS[k]}<b></b></button>`).join('');
    this.btn = {};
    for (const k of this.kinds) {
      this.btn[k] = el.querySelector(`[data-k=${k}]`);
      press(this.btn[k], () => this.act(k));
    }
    this.onEvent = onEvent;
    this.shown = '';
  }
  act(k) {
    if (k === 'abordar') this.board();
    else this.pirates.attack(k, this.ship, this.state);
  }
  board() {
    const ev = this.pirates.boardNow(this.ship, this.state);
    if (ev) this.onEvent(ev);
  }
  // cuántos quedan de cada uno (flechas, flechas de fuego, lanzas) y cuántos marineros saltan
  count(k) {
    const s = this.state;
    return { flechas: s.arrows, fuego: s.fireArrows, lanzas: s.weapons.lanzas, abordar: s.crew }[k];
  }
  // ¿se puede ahora? (abordar no recarga)
  can(k) {
    if (k === 'abordar') return { ...this.pirates.canBoard(this.ship, this.state), cool: 0 };
    return this.pirates.canAttack(k, this.ship, this.state);
  }
  // cada fotograma: solo toca el DOM cuando algo cambia
  update() {
    const on = this.pirates.engaged(this.ship) && this.ship.mode === 'sail';
    this.el.classList.toggle('on', on);
    if (!on) return;
    for (const k of this.kinds) {
      const c = this.can(k),
        key = `${c.ok}|${this.count(k)}|${Math.round(c.cool * 20)}|${c.why}`;
      if (this.btn[k].dataset.key === key) continue;
      this.btn[k].dataset.key = key;
      this.btn[k].classList.toggle('off', !c.ok && c.why !== 'recargando'); // recargando: se ve el anillo
      this.btn[k].style.setProperty('--p', `${Math.round((1 - c.cool) * 100)}%`);
      this.btn[k].querySelector('b').textContent = this.count(k);
      this.btn[k].title = c.ok ? NAMES[k] : `${NAMES[k]}: ${c.why}`;
    }
  }
}
