// Avisos en la pantalla del mar, debajo de las fichas de la flota (o de la barra del casco): un desplegable con tus misiones y las noticias de la costa. Cerrado, una
// cabecera con cuántas hay de cada (la de misiones en naranja si a alguna le quedan menos de 3 min);
// abierto, una línea por misión y por noticia. Se abre y se cierra tocando la cabecera, se cierra
// al tocar fuera o a los AUTO_CLOSE s, y se recuerda si lo dejaste abierto. Tocar una línea abre
// el mapa de la región en su sección. Sin misiones ni noticias no sale.
import { Goods } from '../data/goods.js';
import { timeLeft, newsTag, siegeLine, escapeHTML } from './format.js';
import { SECTION_ICONS } from './profile_panel.js';
import { PREFS, readFlag, writeFlag } from '../core/prefs.js';

export class NoticeBar {
  static AUTO_CLOSE = 8; // segundos abierto antes de cerrarse solo
  static GAP = 6; // px de separación con la barra del casco, las fichas de la flota y el joystick
  static LIST_MIN = 140; // alto mínimo para la lista abierta: si debajo del casco no cabe, va a su derecha

  /**
   * @param {HTMLElement} el
   * @param {{ state: any, openMap: (section: string) => void }} opts
   */
  constructor(el, { state, openMap }) {
    this.el = el;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.openMap = openMap;
    this.openT = 0;
    this.key = '';
    this.placeKey = '';
    el.innerHTML = '<button class="head" aria-label="Misiones y noticias"></button><div class="list"></div>';
    /** @type {HTMLElement} */
    this.head = el.querySelector('.head');
    /** @type {HTMLElement} */
    this.list = el.querySelector('.list');
    this.setOpen(readFlag(PREFS.notices), false);
    el.addEventListener('pointerdown', e => e.stopPropagation()); // no mueve el timón ni cierra la ficha
    el.addEventListener('click', e => this.click(/** @type {HTMLElement} */ (e.target)));
    document.addEventListener(
      'pointerdown',
      e => {
        if (this.isOpen && !el.contains(/** @type {Node} */ (e.target))) this.setOpen(false, false);
      },
      true,
    );
  }

  get isOpen() {
    return this.el.classList.contains('open');
  }
  setOpen(open, remember = true) {
    this.el.classList.toggle('open', open);
    this.openT = 0;
    this.key = ''; // se vuelve a pintar
    if (remember) writeFlag(PREFS.notices, open);
  }

  click(t) {
    if (t.closest('.head')) return this.setOpen(!this.isOpen);
    const row = /** @type {HTMLElement} */ (t.closest('.list .m'));
    if (row) {
      this.setOpen(false, false);
      this.openMap(row.dataset.sec);
    }
    return undefined;
  }

  // ---------------------------------------------------------------- lo que se enseña
  missionRows() {
    const s = this.state,
      g = s.escort;
    const escort = g
      ? [
          `<div class="m" data-sec="misiones">Escolta «${escapeHTML(g.name)}» → <b>${s.cityName(g.to)}</b><small>${g.phase === 'attack' ? '¡lo atacan!' : `${Math.round(s.escortProgress() * 100)} % del camino`} · ${g.reward} monedas</small></div>`,
        ]
      : [];
    return escort.concat(
      s.active.map(m => {
        const T = timeLeft(s.left(m));
        return (
          `<div class="m" data-sec="misiones">${m.qty} ${Goods.name(m.good)} → <b>${s.cityName(m.to)}</b>` +
          `<small class="${T.late ? 'late' : ''}">${T.text} · ${m.reward} monedas</small></div>`
        );
      }),
    );
  }
  newsRows() {
    const s = this.state;
    const g = siegeLine(s),
      siege = g ? [`<div class="m siege" data-sec="noticias">${g.text}<small>${g.tag}</small></div>`] : [];
    return siege.concat(s.newsList().map(n => `<div class="m" data-sec="noticias">${n.text}<small>${newsTag(n, s.t)}</small></div>`));
  }
  headHTML(nm, nn, late) {
    const count = (icon, n, cls) => (n ? `<span class="c ${cls}">${icon}<b>${n}</b></span>` : '');
    return (
      count(SECTION_ICONS.misiones, nm, late ? 'late' : '') + count(SECTION_ICONS.noticias, nn, '') + `<i>${this.isOpen ? '▲' : '▼'}</i>`
    );
  }
  listHTML() {
    const ms = this.missionRows(),
      ns = this.newsRows();
    return (ms.length ? `<h4>Misiones</h4>${ms.join('')}` : '') + (ns.length ? `<h4>Noticias de la costa</h4>${ns.join('')}` : '');
  }

  update(dt) {
    const s = this.state,
      nm = s.active.length + (s.escort ? 1 : 0),
      nn = s.news.length + (s.siege ? 1 : 0);
    if (this.isOpen && (this.openT += dt) > NoticeBar.AUTO_CLOSE) this.setOpen(false, false);
    this.place();
    const late = s.active.some(m => timeLeft(s.left(m)).late);
    const list = this.isOpen ? this.listHTML() : '';
    const key = [nm, nn, late, this.isOpen, list].join('|');
    if (key === this.key) return; // solo se toca el DOM cuando cambia
    this.key = key;
    this.el.classList.toggle('on', nm + nn > 0);
    this.head.innerHTML = this.headHTML(nm, nn, late);
    this.list.innerHTML = list;
  }

  // ---------------------------------------------------------------- dónde va
  // debajo de las fichas de la flota (o, sin flota, debajo de la barra del casco). Si ahí la lista
  // abierta taparía el joystick, a la derecha de la barra del casco. Solo se recalcula si cambia la pantalla o la flota
  place() {
    const fleet = document.getElementById('fleet'),
      sig = `${innerWidth}x${innerHeight}|${fleet.className}|${fleet.style.left}|${fleet.style.top}|${fleet.childElementCount}`;
    if (sig === this.placeKey) return;
    this.placeKey = sig;
    const G = NoticeBar.GAP,
      R = id => document.getElementById(id).getBoundingClientRect(),
      hull = R('hull'),
      stick = R('stick'),
      over = fleet.classList.contains('on') ? fleet.getBoundingClientRect() : hull; // lo que tiene encima
    const below = over.bottom + G,
      clearOfStick = over.left > stick.right + G, // ya está a la derecha del joystick
      fits = clearOfStick || below + 44 + NoticeBar.LIST_MIN + G <= stick.top,
      top = fits ? below : hull.top,
      left = fits ? over.left : Math.max(hull.right, over.right) + G;
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
    // la lista no baja más que la pantalla (y, encima del joystick, no lo tapa)
    const bottom = fits && !clearOfStick ? stick.top - G : innerHeight - 90;
    this.list.style.maxHeight = `${Math.max(80, bottom - top - 44 - G)}px`;
  }
}
