// Interfaz del juego (todo lo que va encima del mar): brújula, minimapa (tocarlo abre el mapa de
// la región), botones (vela y remar; el zoom se hace pellizcando), aviso de puerto con los botones Atracar / Zarpar y «Entrar en …», ficha de ciudad,
// ventana de la ciudad (cuando estás atracado) y mapa de la región.
// main.js la crea y la llama en cada fotograma con ui.update().
import { TRACE } from '../core/trace.js';
import { Compass } from './compass.js';
import { CityCard } from './city_card.js';
import { Minimap } from './minimap.js';
import { NoticeBar } from './notice_bar.js';
import { RegionMap } from './region_map.js';
import { CityWindow } from './city_window/city_window.js';
import { Goods } from '../data/goods.js';
import { ShipCard } from './ship_card.js';
import { ProfilePanel } from './profile_panel.js';
import { iconLabel, BUTTON_ICONS } from './button_icons.js';
import { escapeHTML, strengthColor } from './format.js';
import { BALANCE } from '../game/balance.js';

// botón que responde al apretar (pointerdown), no al soltar: así funciona aunque otro dedo esté en
// el joystick (con dos dedos en la pantalla, Android no genera «click»). Un click sin pointerdown
// (teclado, pruebas) también vale; el click que sigue a un pointerdown se ignora.
// Un botón que responde al apoyar el dedo (press) puede abrir una ventana (la ciudad, el mapa…)
// debajo del dedo; al levantarlo, el móvil manda un «click» a lo que haya ahora ahí, y se pulsaba
// el botón de la ventana que caía en el mismo sitio (fallo visto por Javier el 2026-12-24). Ese
// «click» de después se tira (GHOST_MS) si no es del mismo botón.
const GHOST_MS = 700;
let ghost = { until: 0, el: null };
if (typeof window !== 'undefined')
  window.addEventListener(
    'click',
    e => {
      if (performance.now() > ghost.until || (ghost.el && ghost.el.contains(/** @type {Node} */ (e.target)))) return;
      e.stopPropagation();
      e.preventDefault();
      ghost = { until: 0, el: null };
    },
    true,
  );

export function press(el, raw) {
  let downT = -1e9;
  const fn = () => {
    if (el.id !== 'row') TRACE.add('toque', `botón ${el.id || el.className} «${(el.textContent || '').trim().slice(0, 30)}»`); // remar no: serían cientos
    raw();
  };
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    downT = performance.now();
    ghost = { until: downT + GHOST_MS, el };
    fn();
  });
  el.addEventListener('click', () => {
    if (performance.now() - downT > 700) fn();
  });
}

export class UI {
  constructor({ ship, land, wind, cam, world, state, music = null }) {
    this.ship = ship;
    this.freeBerths = null; // amarraderos que no ocupan los demás barcos de tu flota (main.js)
    this.onManage = null; // pasar a manejar otro barco de la flota (main.js)
    this.onFollow = null; // un barco se une a tu grupo o lo deja (main.js)
    this.onRoute = null; // abrir la ruta comercial de un barco (main.js)
    /** @type {any} la música (audio/music.js) */
    this.music = music;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.wind = wind;
    this.cam = cam;
    this.world = world;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    const $ = id => document.getElementById(id);
    /** @type {Object<string, HTMLElement>} */
    this.el = {
      toast: $('toast'),
      res: /** @type {HTMLElement} */ ($('toast').querySelector('.res')),
      dock: $('dock'),
      enter: $('enterCity'),
      sail: $('sail'),
      row: $('row'),
      hull: $('hull'),
    };
    this.el.hull.querySelector('.ico').innerHTML = BUTTON_ICONS.casco;
    this.compass = new Compass($('compass'));
    this.card = new CityCard($('cityCard'), state);
    this.initMap($, { land, ship, state });
    this.cityWin = new CityWindow($('cityWin'), { state, getShip: () => ship });
    this.cityWin.say = (text, who) => this.music && this.music.voice.sayQuotes(text, who);
    this.minimap = new Minimap($('minimap'), { world, wind, land, cam, ship, onTap: () => this.openMap() });
    this.notes = new NoticeBar($('notes'), { state, openMap: sec => this.openMap(sec) }); // misiones y noticias, bajo el minimapa
    this.awayEl = $('away'); // avisos de arriba (notice)
    this.initButtons($);
    this.portKey = '';
  }

  // ---------------------------------------------------------------- ficha de ciudad
  get cardOpen() {
    return this.card.isOpen;
  }
  openCard(c) {
    this.shipCard.close();
    this.card.open(c);
  }
  closeCard() {
    this.card.close();
    this.shipCard.close();
  }
  // toque corto en el mar: el nombre de la ciudad es solo un nombre (no hace nada); cierra la ficha
  // si estaba abierta. La ficha se abre desde el mapa de la región o el panel de recursos y la
  // ciudad solo con el botón «Entrar en …».
  tapAt() {
    this.closeCard();
  }
  openCity(tab) {
    if (this.ship.mode === 'docked') this.cityWin.open(this.ship.port, tab);
  }

  // ---------------------------------------------------------------- botones
  initButtons($) {
    press(this.el.sail, () => this.toggleSail());
    // Remar: una palada por toque (al apretar, sin esperar a soltar, para que siga el ritmo del dedo)
    this.el.row.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      this.stroke();
    });
    // sin botones de zoom ni de sonido en el mar: el zoom, pellizcando (o con la rueda); el sonido,
    // en Ajustes del mapa de la región
    press(this.el.enter, () => this.openCity());
    // panel de recursos bajo el aviso del puerto: abre la ficha de la ciudad (también atracado)
    press(this.el.res, () => {
      const s = this.ship,
        c = s.mode === 'sail' ? this.land.portNear(s.x, s.y) : s.port;
      if (c) this.openCard(c);
    });
    press(this.el.dock, () => {
      const s = this.ship;
      if (s.mode === 'sail') {
        const c = this.land.portNear(s.x, s.y);
        if (c && this.portFull(c)) this.notice('Puerto lleno', this.fullText(c));
        else if (c) s.dock(c, (x, y, h, B) => this.land.dockRoute(x, y, h, B), this.freeBerths ? this.freeBerths(c) : c.berths);
      } // bordeando la costa
      else if (s.mode === 'docked' && !this.state.voyage) {
        // de viaje con el capitán no hay barco; con menos de CREW_MIN marineros no se puede zarpar
        if (this.state.canSail) s.undock();
        else this.notice(this.state.jailed ? 'En prisión' : 'Faltan marineros', this.state.sailBlock);
      }
    });
  }
  // el mapa de la región con el perfil del jugador a la izquierda (columna de iconos y panel) y la
  // ficha del barco encima
  initMap($, { land, ship, state }) {
    this.regionMap = new RegionMap(
      $('regionMap'),
      land,
      () => ship,
      c => this.openCard(c),
    );
    // con la ficha de una ciudad o la del barco abierta, tocar el mapa la cierra
    this.regionMap.isBlocked = () => this.cardOpen || this.shipCard.isOpen;
    this.regionMap.onBlockedTap = () => this.closeCard();
    this.regionMap.onClose = () => this.closeCard();
    // ficha del barco, encima del mapa: se abre con «Ver barco» del perfil
    this.shipCard = new ShipCard($('shipCard'), {
      state,
      land,
      getShip: () => ship,
      onEnter: () => {
        this.regionMap.close();
        this.openCity('muelle');
      },
    });
    // perfil del jugador a la izquierda del mapa
    this.profile = new ProfilePanel($('regionMap').querySelector('.profile'), {
      state,
      land,
      getShip: () => ship,
      onCity: c => this.openCard(c),
      onBlank: () => this.closeCard(),
      onShip: () => {
        this.card.close();
        this.shipCard.open();
      },
      onResize: () => {
        this.regionMap.layout();
        this.regionMap.draw(0, true);
      },
      sound: { on: () => !!this.music && this.music.enabled, toggle: () => this.toggleSound() },
      onManage: id => this.onManage && this.onManage(id), // «Manejar» otro barco de la flota (main.js)
      onFollow: (id, on) => this.onFollow && this.onFollow(id, on), // «Seguirme» (main.js)
      onRoute: id => this.onRoute && this.onRoute(id), // «Ruta» (main.js)
    });
    this.regionMap.hasPanel = true;
    this.regionMap.panelWidth = VW => this.profile.width(VW);
    // tocar tu barco en el mapa: atracado, entras en esa ciudad; navegando o de viaje, su ficha
    this.regionMap.onShipTap = () => {
      if (this.ship.mode === 'docked' && !state.voyage) {
        this.regionMap.close();
        this.openCity('muelle');
      } else {
        this.card.close();
        this.shipCard.open();
      }
    };
    this.regionMap.onLayout = (w, I) => {
      this.profile.place(w, I);
      this.shipCard.place(w, I);
    };
    this.mapMarks(state);
  }
  // lo que se marca en el mapa de la región: tus almacenes, la ciudad sitiada y la zona del rumor
  mapMarks(state) {
    this.regionMap.owned = () => Object.keys(state.warehouses);
    this.regionMap.siegeCity = () => (state.siege ? { city: state.siege.city, arrived: state.siegeArrived } : null);
    this.regionMap.rumorZone = () => {
      const r = state.heardRumor,
        c = r && this.land.city(r.city);
      return c ? { x: c.port[0], y: c.port[1], r: BALANCE.RUMORS.R } : null;
    };
  }
  // encender / apagar todo el sonido (Ajustes del mapa de la región; se recuerda)
  toggleSound() {
    if (this.music) this.music.toggle();
  }
  // abre el mapa de la región (con la sección del perfil que se pida: 'misiones', 'noticias'…)
  openMap(section = null) {
    this.closeCard();
    if (section) {
      this.profile.section = section;
      this.profile.open = true;
    }
    this.profile.t = 1;
    this.regionMap.open();
    this.profile.update(0);
  }
  toggleSail() {
    if (this.ship.mode !== 'sail') return;
    this.ship.sailUp = !this.ship.sailUp;
    this.syncSailBtn();
  }
  // el icono muestra cómo quedará la vela al pulsar
  syncSailBtn() {
    const up = this.ship.sailUp,
      key = up + '|' + this.ship.mode;
    if (key === this.sailKey) return;
    this.sailKey = key;
    this.el.sail.innerHTML = up ? iconLabel('velaArriada', 'Arriar vela') : iconLabel('velaIzada', 'Izar vela');
    this.el.sail.style.opacity = this.ship.mode === 'sail' ? '1' : '0.4';
  }
  // una palada (solo navegando con la vela arriada)
  stroke() {
    if (this.ship.stroke()) this.syncRowBtn();
  }
  // botón Remar: oculto si no navegas, apagado con la vela izada o con los remeros agotados,
  // iluminado durante la palada
  syncRowBtn() {
    const s = this.ship,
      st = s.mode !== 'sail' ? 'hide' : s.sailUp ? 'off' : s.exhausted ? 'tired' : s.stroking ? 'stroke' : 'ready';
    const b = this.el.row,
      e = Math.round(s.energy * 50) / 50; // fuerza de los remeros: barra verde (descansados) -> roja (agotados)
    if (e !== this.rowE) {
      this.rowE = e;
      b.style.setProperty('--e', String(e));
      b.style.setProperty('--c', strengthColor(e));
    }
    if (st === this.rowSt) return;
    this.rowSt = st;
    if (!b.innerHTML) b.innerHTML = iconLabel('remar', 'Remar');
    b.classList.toggle('hide', st === 'hide');
    b.classList.toggle('off', st === 'off');
    b.classList.toggle('stroke', st === 'stroke');
    b.classList.toggle('tired', st === 'tired'); // agotados: apagado mientras se recuperan
  }

  // ---------------------------------------------------------------- aviso de puerto + Atracar / Zarpar
  // qué se ve según el modo del barco: aviso (msg), botón grande (btn) y «Entrar en …» (enter)
  // icon: icono del aviso (ancla clásica en el puerto, noray al atracar, cabo suelto al zarpar)
  static portState(mode, c) {
    const none = { msg: '', icon: '', btn: '', enter: '' };
    if (!c) return none;
    switch (mode) {
      case 'sail':
        return { msg: 'Puerto de ' + c.name, icon: 'puerto', btn: c.berths && c.berths.length ? 'atracar' : '', enter: '' };
      case 'docking':
        return { msg: 'Atracando en ' + c.name + '…', icon: 'atracar', btn: '', enter: '' };
      case 'docked':
        return { msg: 'Atracado en ' + c.name, icon: 'atracar', btn: 'zarpar', enter: 'Entrar en ' + c.name };
      case 'undocking':
        return { msg: 'Zarpando de ' + c.name + '…', icon: 'zarpar', btn: '', enter: '' };
      default:
        return none;
    }
  }
  updatePort() {
    const s = this.ship;
    const c = s.mode === 'sail' ? this.land.portNear(s.x, s.y) : s.port;
    const v = this.state.voyage;
    // de viaje con el capitán: no se puede zarpar; sí entrar en la ciudad
    const { msg, icon, btn, enter } = v
      ? {
          ...UI.portState(s.mode, c),
          msg: `El «${this.state.shipName}» navega hacia ${this.state.cityName(v.to)}`,
          icon: 'zarpar',
          btn: '',
        }
      : UI.portState(s.mode, c);
    this.showVoyage(v);
    if (s.mode !== 'docked' && this.cityWin.isOpen) this.cityWin.close();
    const { full, short } = this.portBlocks(btn, c);
    const key = msg + '|' + btn + '|' + enter + '|' + (msg && c ? c.id + c.level : '') + '|' + short; // al crecer cambian sus recursos
    if (key === this.portKey) return; // solo se toca el DOM cuando cambia
    this.portKey = key;
    this.showPort({ msg, icon, btn, enter, short, full }, c);
  }
  // el botón de abajo, apagado: Atracar con todos tus amarres ocupados (full) o Zarpar sin
  // marineros suficientes (short también vale para full)
  portBlocks(btn, c) {
    const full = btn === 'atracar' && this.portFull(c),
      short = (btn === 'zarpar' && !this.state.canSail) || full;
    return { full, short };
  }
  // ¿están ocupados todos tus amarres del puerto c (por los demás barcos de tu flota)?
  portFull(c) {
    return !!(this.freeBerths && c && c.berths.length && !this.freeBerths(c).length);
  }
  fullText(c) {
    const n = this.state.portBerths(c.id);
    return `Tus ${n} amarres de ${c.name} están ocupados por tus barcos. Amplía el puerto en la pestaña Ciudad o fondea en el mar.`;
  }
  // pinta el aviso del puerto, sus recursos y los botones Atracar / Zarpar y «Entrar en …»
  showPort({ msg, icon, btn, enter, short, full }, c) {
    this._safe = null; // el aviso cambia de tamaño: la zona libre también
    this.el.toast.querySelector('b').innerHTML = msg ? BUTTON_ICONS[icon] + escapeHTML(msg) : '';
    this.el.toast.classList.toggle('on', !!msg);
    this.showResources(msg ? c : null);
    const label = full ? 'Puerto lleno' : { atracar: 'Atracar', zarpar: 'Zarpar' }[btn];
    this.el.dock.innerHTML = label ? iconLabel(btn, label) : '';
    this.el.dock.classList.toggle('on', !!btn);
    this.el.dock.classList.toggle('off', short);
    this.el.dock.title = full ? this.fullText(c) : short ? this.state.sailBlock : '';
    this.el.enter.textContent = enter;
    this.el.enter.classList.toggle('on', !!enter);
    this.syncSailBtn();
  }
  // panel del viaje con el capitán: adónde va, cuánto le queda y una barra (se repinta cada segundo)
  showVoyage(v) {
    if (!this.voyageEl) {
      this.voyageEl = document.createElement('div');
      this.voyageEl.id = 'voyage';
      document.body.appendChild(this.voyageEl);
    }
    const st = this.state,
      left = v ? Math.max(0, Math.ceil((v.end - st.t) / 60000)) : 0;
    const key = v ? `${v.id}|${left}|${Math.round(st.voyageProgress * 50)}` : '';
    if (key === this.voyageKey) return;
    this.voyageKey = key;
    this.voyageEl.classList.toggle('on', !!v);
    if (!v) return;
    const m = st.active.find(a => a.id === v.id),
      cap = st.captain ? st.captain.name : 'el capitán';
    const what = m ? `${m.qty} ${Goods.name(m.good)} a ${st.cityName(v.to)}` : st.cityName(v.to);
    this.voyageEl.innerHTML = `<b>El «${escapeHTML(st.shipName)}» navega con el capitán ${escapeHTML(cap)}</b>
      <span>Lleva ${escapeHTML(what)} · llega en ${left} min</span>
      <i><em style="width:${(st.voyageProgress * 100).toFixed(1)}%"></em></i>
      <small>Mientras tanto estás en ${escapeHTML(st.cityName(v.from))}: puedes entrar en la ciudad. Al llegar, tu barco quedará atracado en ${escapeHTML(st.cityName(v.to))}.</small>`;
  }
  // debajo del aviso: lo que la ciudad produce (▲) y necesita (▼), mientras dura el aviso
  showResources(c) {
    const ic = ids => ids.map(id => `<img src="${Goods.dataURL(id)}" alt="${Goods.name(id)}">`).join('');
    this.el.res.innerHTML = c
      ? `${c.produce.length ? `<span class="p"><i>▲</i>${ic(c.produce)}</span>` : ''}${c.needs.length ? `<span class="n"><i>▼</i>${ic(c.needs)}</span>` : ''}`
      : '';
    this.el.res.dataset.city = c ? c.id : '';
    this.el.res.classList.toggle('on', !!c);
  }

  // zona libre de la pantalla para la etiqueta del puerto: sin brújula, minimapa ni botones de la
  // derecha, por debajo del aviso de arriba y por encima de los botones de abajo
  // Se calcula solo cuando cambian el aviso o la pantalla (leer posiciones del DOM en cada fotograma
  // obliga al navegador a recalcular el diseño).
  safeRect(VW, VH) {
    if (this._safe && this._safe.VW === VW && this._safe.VH === VH) return this._safe;
    const t = this.el.toast,
      top = t.classList.contains('on') ? t.offsetTop + t.offsetHeight + 8 : 64; // debajo del aviso (y sus recursos)
    const R = id => document.getElementById(id).getBoundingClientRect();
    const right = R('minimap').left;
    this._safe = { VW, VH, x0: Math.max(R('compass').right, R('hull').right) + 8, x1: right - 8, y0: top, y1: VH - 92 };
    return this._safe;
  }

  // ---------------------------------------------------------------- barra de vida del casco
  // bajo la brújula: oliva -> bronce -> óxido según baja; parpadea por debajo de 25. Solo toca el
  // DOM cuando cambia el número
  syncHull() {
    const h = Math.ceil(this.state.hull),
      name = this.state.shipName;
    if (h === this.hullShown && name === this.nameShown) return;
    this.hullShown = h;
    this.nameShown = name;
    const b = this.el.hull,
      e = h / 100;
    /** @type {HTMLElement} */
    const fill = b.querySelector('.fill');
    b.querySelector('.nm').textContent = name; // el nombre del barco, bajo su icono
    fill.style.width = h + '%';
    fill.style.background = strengthColor(e);
    b.querySelector('.num').textContent = `${h}/100`;
    b.classList.toggle('low', h < 25);
  }

  // ---------------------------------------------------------------- avisos de arriba
  // si la partida no se puede guardar (móvil sin espacio), se avisa una vez
  showSaveError() {
    if (!this.state.saveError || this.saveWarned) return;
    this.saveWarned = true;
    this.notice('No se puede guardar la partida', 'El móvil no deja guardar (¿sin espacio?). Libera espacio para no perder lo último.');
  }
  // aviso de arriba (#away) con un título y un texto; se cierra al tocarlo o a los 7 s
  notice(title, text) {
    TRACE.add('aviso', `${title} ${String(text).replace(/<[^>]*>/g, '')}`); // registro (core/trace.js)
    this.awayEl.innerHTML = `<b>${escapeHTML(title)}</b>${escapeHTML(text)}`;
    this.awayEl.classList.add('on');
    const hide = () => this.awayEl.classList.remove('on');
    this.awayEl.onclick = hide;
    clearTimeout(this.awayT);
    this.awayT = setTimeout(hide, 7000);
  }

  // ---------------------------------------------------------------- cada fotograma
  update(dt, VW, VH) {
    this.showSaveError();
    this.syncSailBtn();
    this.syncRowBtn();
    this.syncHull();
    this.updatePort();
    this.compass.draw(this.ship);
    this.minimap.draw(dt, VW, VH);
    this.notes.update(dt);
    this.regionMap.draw(dt);
    if (this.regionMap.isOpen) {
      this.profile.update(dt);
      this.shipCard.update(dt);
    }
  }
}
