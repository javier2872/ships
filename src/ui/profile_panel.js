// Perfil del jugador («Tu casa comercial»), a la izquierda del mapa de la región. Dos piezas:
//   columna de iconos  Casa, Barcos, Ciudades, Misiones y Noticias (con cuántos hay) y, abajo,
//                      Ajustes (sonido; más adelante, el idioma)
//   panel              la sección elegida, con las monedas y lo que ganas y gastas por hora siempre
//                      arriba. Tocar el icono de la sección abierta pliega el panel y el mapa crece
// Se desliza con el dedo si no cabe. Tocar una ciudad abre su ficha y «Ver barco», la ficha del barco
// (ui/ship_card.js). La sección elegida y si está plegado se recuerdan en el móvil.
import { Goods } from '../data/goods.js';
import { Buildings } from '../data/buildings.js';
import { Missions } from '../game/missions.js';
import { WEAPONS } from '../game/state.js';
import { MathX } from '../core/math.js';
import { BALANCE } from '../game/balance.js';
import { goodImg, timeLeft, stopReason, money, decimal, escapeHTML, newsTag, NEWS_ICON, siegeLine } from './format.js';
import { shipWhere } from './ship_card.js';
import { PREFS, readJSON, writeJSON } from '../core/prefs.js';
import { TRACE } from '../core/trace.js';
import { copyText } from '../core/clipboard.js';
import { SavePanel } from './save_panel.js';
import { Icons, FACTION_EMBLEM } from './icons.js';

const RAIL = 62; // ancho de la columna de iconos (px)
const GAP = 6;

// iconos de la columna (SVG, sin emojis)
const svg = body => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const S = 'stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  casa: svg(`<path d="M5 15 L16 6 L27 15" ${S}/><path d="M8 14 V26 H24 V14" ${S}/><circle cx="16" cy="19" r="3" ${S}/>`),
  barcos: svg(`<path d="M4 20 H28 L24 26 H8 Z" ${S}/><path d="M16 4 V20 M16 6 L25 17 H16" ${S}/>`),
  ciudades: svg(`<path d="M5 26 V13 L11 9 L17 13 V26 M17 26 V8 H27 V26 M3 26 H29" ${S}/><path d="M20 12 H24 M20 17 H24" ${S}/>`),
  misiones: svg(`<path d="M8 5 H22 L25 8 V27 H8 Z" ${S}/><path d="M12 12 H21 M12 17 H21 M12 22 H18" ${S}/>`),
  noticias: svg(
    `<rect x="7" y="7" width="18" height="18" ${S}/><path d="M7 7 C3 7 3 25 7 25 M25 7 C29 7 29 25 25 25" ${S}/><path d="M11 12 H21 M11 16 H21 M11 20 H17" ${S}/>`,
  ),
  ajustes: svg(
    `<circle cx="16" cy="16" r="4" ${S}/><path d="M16 4 V8 M16 24 V28 M4 16 H8 M24 16 H28 M7.5 7.5 L10.3 10.3 M21.7 21.7 L24.5 24.5 M7.5 24.5 L10.3 21.7 M21.7 10.3 L24.5 7.5" ${S}/>`,
  ),
};
export const SECTION_ICONS = ICONS; // también para los avisos de la pantalla del mar
const SECTIONS = [
  { id: 'casa', name: 'Casa' },
  { id: 'barcos', name: 'Barcos' },
  { id: 'ciudades', name: 'Ciudades' },
  { id: 'misiones', name: 'Misiones' },
  { id: 'noticias', name: 'Noticias' },
];

// las noticias que mueven los precios, con su etiqueta (▲ sube / ▼ baja) y lo que les queda
function newsView(s) {
  const list = s.newsList(),
    g = siegeLine(s);
  const siege = g ? `<div class="m news siege" data-city="${g.city}">${g.text}<small>${g.tag}</small></div>` : '';
  return (
    siege +
      list.map(n => `<div class="m news" data-city="${n.city}">${NEWS_ICON} ${n.text}<small>${newsTag(n, s.t)}</small></div>`).join('') ||
    '<p class="none">Ninguna por ahora: llegan cada cuarto de hora más o menos.</p>'
  );
}
// el rumor de piratas que oíste en una taberna (si es de este turno)
function rumorView(s) {
  const r = s.heardRumor;
  return r
    ? `<div class="m rumor" data-city="${r.city}"><b>Rumor:</b> ${r.text}<small>Lo oíste en una taberna. Quizá no sea verdad.</small></div>`
    : '';
}
// el símbolo de tu facción, delante del nombre de tu casa
function emblem(s) {
  const em = s.merchant && FACTION_EMBLEM[s.merchant.faction];
  return em ? `<img class="em" src="${Icons.dataURL(em)}" alt="">` : '';
}
// lo que producen tus edificios por hora (a precio base)
function production(s) {
  let prod = 0;
  for (const [cid, bs] of Object.entries(s.buildings))
    for (const [id, n] of Object.entries(bs)) prod += n * s.perHourAt(cid, id) * Goods.price(id);
  return Math.round(prod);
}

// el préstamo del prestamista (si tienes): cuánto debes, dónde se devuelve y cuánto te queda
function loanLine(s) {
  const L = s.loan;
  if (!L) return '';
  const left = L.due - s.t,
    when = left > 0 ? `quedan ${timeLeft(left).text}` : `¡vencido! sube cada ${BALANCE.UNDERWORLD.LATE_MIN} min`;
  return `<div class="kv loan${left > 0 ? '' : ' late'}">Préstamo <b>−${L.owe}</b></div><small class="loanAt">se devuelve en ${s.cityName(L.city)} · ${when}</small>`;
}

export class ProfilePanel {
  constructor(el, { state, land, getShip, onCity, onBlank, onShip, onResize, sound, onManage = null, onFollow = null, onRoute = null }) {
    /** @type {HTMLElement} el panel */
    this.el = el;
    /** @type {HTMLElement} la columna de iconos */
    this.rail = /** @type {HTMLElement} */ (el.parentElement.querySelector('.rail'));
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    /** @type {any} Land con los métodos de sus mixins */
    this.land = land;
    this.getShip = getShip;
    this.onCity = onCity;
    this.onBlank = onBlank;
    this.onShip = onShip; // «Ver barco»: abre la ficha del barco
    this.onManage = onManage; // «Manejar»: pasa a manejar otro barco de la flota (id)
    this.onRoute = onRoute; // «Ruta»: abre la ruta comercial del barco (id)
    this.onFollow = onFollow; // «Seguirme» / «Dejar de seguir»: navegar en grupo (id, sí o no)
    this.sel0 = 0; // el barco que manejas mientras se pinta la lista
    this.onResize = onResize; // al plegar o desplegar el panel, el mapa se recoloca
    this.sound = sound; // { on(): boolean, toggle() } (Ajustes)
    const saved = this.load();
    this.section = saved.section;
    this.open = saved.open;
    this.html = '';
    this.railHtml = '';
    this.t = 1;
    this.traceNote = ''; // «Copiado…» en Ajustes
    /** @type {(() => void) | null} «Repetir tutorial» (Ajustes; lo pone main.js) */
    this.onTutorial = null;
    this.traceShown = ''; // el registro en un cuadro de texto, si no se pudo copiar
    this.saves = new SavePanel(state, { repaint: () => this.repaint() }); // exportar e importar la partida
    el.addEventListener('input', () => this.saves.typed(el));
    for (const e of [el, this.rail]) e.addEventListener('pointerdown', ev => ev.stopPropagation());
    el.addEventListener('click', e => this.click(e));
    this.rail.addEventListener('click', e => {
      const b = /** @type {HTMLElement} */ (e.target).closest('[data-sec]');
      if (b) this.select(/** @type {HTMLElement} */ (b).dataset.sec);
    });
  }
  load() {
    const v = readJSON(PREFS.mapPanel, {});
    const ok = SECTIONS.some(x => x.id === v.section) || v.section === 'ajustes';
    return { section: ok ? v.section : 'barcos', open: v.open !== false };
  }
  remember() {
    writeJSON(PREFS.mapPanel, { section: this.section, open: this.open });
  }
  // tocar un icono: abre esa sección; si ya estaba abierta, pliega el panel
  select(sec) {
    if (sec === this.section && this.open) this.open = false;
    else {
      this.section = sec;
      this.open = true;
    }
    this.saves.importing = false;
    this.remember();
    this.repaint();
    if (this.onResize) this.onResize();
  }
  // botones de los barcos: «Ver barco», «Ruta», «Seguirme» y «Manejar» → true si era uno
  shipAct(t) {
    const b = /** @type {HTMLElement} */ (t.closest('[data-act]'));
    const ACTS = {
      ship: () => this.onShip && this.onShip(),
      route: () => this.onRoute && this.onRoute(+b.dataset.id),
      follow: () => {
        if (this.onFollow) this.onFollow(+b.dataset.id, b.dataset.on === '1');
        this.repaint();
      },
      manage: () => this.onManage && this.onManage(+b.dataset.id),
    };
    if (!b || !ACTS[b.dataset.act]) return false;
    ACTS[b.dataset.act]();
    return true;
  }
  click(e) {
    const t = /** @type {HTMLElement} */ (e.target);
    if (this.shipAct(t)) return;
    if (this.traceAct(t) || this.saves.act(t)) return;
    if (t.closest('[data-act="sound"]')) {
      if (this.sound) this.sound.toggle();
      this.repaint();
      return;
    }
    const b = /** @type {HTMLElement} */ (t.closest('[data-city]'));
    if (!b) {
      // como tocar el mapa: cierra la ficha
      if (this.onBlank) this.onBlank();
      return;
    }
    const c = this.land.city(b.dataset.city);
    if (c) this.onCity(c);
  }

  // ancho que ocupan la columna y el panel (lo pide el mapa de la región para colocarse)
  width(VW) {
    return RAIL + (this.open ? GAP + this.drawerW(VW) : 0);
  }
  drawerW(VW) {
    return Math.round(MathX.clamp(VW * 0.27, 190, 270));
  }
  // tamaño y posición (los pone el mapa de la región al colocarse)
  place(w, I) {
    const top = 8 + I.top + 'px',
      bottom = 8 + I.bottom + 'px',
      left = 8 + I.left;
    Object.assign(this.rail.style, { width: RAIL + 'px', left: left + 'px', top, bottom });
    Object.assign(this.el.style, {
      width: w - RAIL - GAP + 'px',
      left: left + RAIL + GAP + 'px',
      top,
      bottom,
      display: this.open ? '' : 'none',
    });
  }

  // dónde está el barco: «Atracado en Tiro», «Navegando cerca de Sidón»…
  where() {
    return shipWhere(this.state, this.land, this.getShip());
  }

  // ---------------------------------------------------------------- lo que se pinta
  // cuántos hay de cada sección (la pastilla de su icono; Barcos no lleva, que parecía un aviso)
  counts() {
    const s = this.state;
    return {
      ciudades: Object.keys(s.warehouses).length,
      misiones: s.active.length,
      noticias: s.news.length + (s.heardRumor ? 1 : 0) + (s.siege ? 1 : 0),
    };
  }
  renderRail() {
    const n = this.counts(),
      coins = Math.round(this.state.money), // Casa enseña tus monedas (también con el panel plegado)
      label = (id, name) => (id === 'casa' ? `<span class="coins${coins < 0 ? ' neg' : ''}">${coins}</span>` : `<span>${name}</span>`),
      btn = (id, name) =>
        `<button data-sec="${id}" class="${id === this.section && this.open ? 'on' : ''}" aria-label="${name}">${ICONS[id]}${label(id, name)}${n[id] ? `<b class="n">${n[id]}</b>` : ''}</button>`;
    return SECTIONS.map(x => btn(x.id, x.name)).join('') + `<i class="sp"></i>${btn('ajustes', 'Ajustes')}`;
  }
  // arriba siempre: monedas y lo que ganas y gastas por hora
  head() {
    const s = this.state,
      out = s.upkeep() + s.fleetWagePerHour;
    return `<div class="head"><div class="kv">Monedas <b>${money(s.money)}</b></div>
      <div class="kv bal"><span class="up">+${production(s)}</span><span class="down">−${out}</span><small>por hora</small></div>${loanLine(s)}</div>`;
  }
  render() {
    this.sel0 = this.state.sel; // el que manejas (shipRow selecciona cada barco un momento)
    const view = {
      casa: this.casa,
      barcos: this.barcos,
      ciudades: this.ciudades,
      misiones: this.misiones,
      noticias: this.noticias,
      ajustes: this.ajustes,
    }[this.section];
    return this.head() + view.call(this, this.state);
  }
  casa(s) {
    return `<h3 class="house">${emblem(s)}Casa de ${escapeHTML(s.merchantName())}</h3>
      <div class="kv">Producción <span>+${production(s)} /hora</span></div>
      <div class="kv">Mantenimiento <span>−${s.upkeep()} /hora</span></div>
      <div class="kv">Sueldos <span>−${s.fleetWagePerHour} /hora</span></div>
      <div class="kv">Barcos <span>${s.fleet.length}</span></div>
      <div class="kv">Almacenes <span>${Object.keys(s.warehouses).length}</span></div>
      <div class="kv">Misiones <span>${s.active.length}/${Missions.MAX_ACTIVE}</span></div>
      <div class="kv">Préstamo <span>${s.loan ? `${s.loan.owe} monedas` : 'ninguno'}</span></div>`;
  }
  // tu flota: el que manejas (con «Ver barco») y los demás (con «Manejar»)
  barcos(s) {
    const rows = s.fleet.map((r, i) => s.withShip(i, () => this.shipRow(s, i))).join('');
    return `<h3>Tus barcos (${s.fleet.length})</h3>${rows}
      <p class="none">Toca un barco en el mapa para ir a él${s.fleet.length > 1 ? ' o para manejarlo' : ''}. Se compran en el astillero.</p>`;
  }
  // un barco de la flota (con él seleccionado un momento: state.cargo… son los suyos)
  shipRow(s, i) {
    const mine = i === this.sel0,
      arms = Object.entries(WEAPONS)
        .map(([k, W]) => `${s.weapons[k]} ${W.name.toLowerCase()}`)
        .join(', ');
    const btn = mine
      ? '<button class="shipBtn" data-act="ship">Ver barco</button>'
      : `<span class="shipBtns">${shipButtons(s.ship)}</span>`;
    return `<div class="m ship${mine ? ' sel' : ''}"><div class="shipRow"><b>${i + 1}. «${escapeHTML(s.shipName)}»</b>${btn}</div><small>${s.shipInfo.name} · ${mine ? this.where() : this.whereOther(s.ship)} · casco ${Math.ceil(s.hull)} · bodega ${decimal(s.cargoUsed)}/${s.capacity}<br>${s.crew} marineros${s.captain ? ' y capitán' : ' sin capitán'} · ${arms}</small></div>`;
  }
  // dónde está un barco que no manejas
  whereOther(r) {
    const s = this.state;
    if (r.voyage) return `de viaje hacia ${s.cityName(r.voyage.to)}`;
    if (r.route) return `en ruta: ${s.routeWhere(r)} · ganado ${Math.round(r.route.earned)}`;
    if (r.follow) return r.at ? `te sigue · atracado en ${s.cityName(r.at)}` : 'te sigue';
    if (r.at) return `atracado en ${s.cityName(r.at)}`;
    const c = r.pos ? this.land.berthNear(r.pos.x, r.pos.y) : null;
    return c ? `fondeado cerca de ${c.name}` : 'fondeado';
  }
  ciudades(s) {
    const why = (cid, id) => stopReason((s.lastReport[cid] || {})[id]);
    const rows = this.land.cities
      .filter(c => s.hasWarehouse(c.id))
      .map(c => {
        const bs = Object.entries(s.buildings[c.id] || {});
        return (
          `<div class="city" data-city="${c.id}">${c.name}</div><div class="sub">Almacén ${s.storedUsed(c.id)}/${Buildings.WAREHOUSE.capacity}` +
          bs
            .map(([id, n]) => {
              const w = why(c.id, id);
              return `<br>${goodImg(id)} ${Buildings.forGood(id).name}${n > 1 ? ' ×' + n : ''}${w ? ` <i>· ${w}</i>` : ''}`;
            })
            .join('') +
          '</div>'
        );
      })
      .join('');
    return `<h3>Almacenes y edificios</h3>${rows || '<p class="none">Aún no tienes almacenes: cómpralos en la pestaña Ciudad de cada puerto.</p>'}`;
  }
  misiones(s) {
    const rows = s.active
      .map(m => {
        const T = timeLeft(s.left(m));
        return (
          `<div class="m">${goodImg(m.good)} ${m.qty} ${Goods.name(m.good)} → <b data-city="${m.to}">${s.cityName(m.to)}</b>` +
          `<small class="${T.late ? 'late' : ''}">${T.text} · ${m.reward} monedas</small></div>`
        );
      })
      .join('');
    return `<h3>Misiones (${s.active.length}/${Missions.MAX_ACTIVE})</h3>${rows || '<p class="none">Ninguna: acéptalas en la pestaña Misiones de cada puerto.</p>'}`;
  }
  noticias(s) {
    return `<h3>Noticias de la costa</h3>${newsView(s)}${rumorView(s)}`;
  }
  ajustes() {
    if (this.saves.importing) return this.saves.importView();
    const on = this.sound ? this.sound.on() : false;
    return `<h3>Ajustes</h3>
      <div class="kv">Sonido, música y voces <button class="setBtn" data-act="sound">${on ? 'Apagar' : 'Encender'}</button></div>
      <div class="kv">Tutorial <button class="setBtn" data-act="tutorial">Repetir tutorial</button></div>
      <div class="kv">Idioma <span>Español</span></div>
      <p class="none">Más idiomas, próximamente.</p>
      <div class="kv">Versión <span>${typeof SHIPS_BUILT === 'string' ? SHIPS_BUILT.replace(',', '') : '—'}</span></div>
      ${this.saves.view()}
      <h3>Registro</h3>
      <p class="none">Lo último que ha pasado en la partida (${TRACE.text() ? TRACE.lines.length : 0} líneas). Si algo falla, cópialo y pégaselo a Claude.</p>
      <div class="kv"><button class="setBtn" data-act="traceCopy">Copiar registro</button> <button class="setBtn" data-act="traceClear">Borrar</button></div>
      ${this.traceNote ? `<p class="none">${this.traceNote}</p>` : ''}
      ${this.traceShown ? `<textarea class="traceBox" readonly>${escapeHTML(this.traceShown)}</textarea>` : ''}`;
  }
  // botones del tutorial y del registro en Ajustes → true si era uno de ellos
  traceAct(t) {
    if (t.closest('[data-act="tutorial"]')) {
      if (this.onTutorial) this.onTutorial();
    } else if (t.closest('[data-act="traceCopy"]')) this.copyTrace();
    else if (t.closest('[data-act="traceClear"]')) {
      TRACE.clear();
      this.traceNote = 'Registro borrado.';
      this.traceShown = '';
      this.repaint();
    } else return false;
    return true;
  }
  // «Copiar registro»: al portapapeles; si el móvil no deja, en un cuadro de texto para copiarlo a mano
  async copyTrace() {
    const text = TRACE.text() || '(registro vacío)',
      ok = await copyText(text);
    this.traceNote = ok
      ? `Copiado (${TRACE.lines.length} líneas). Pégalo en el chat.`
      : 'No se ha podido copiar: mantén el dedo en el texto de abajo y cópialo.';
    if (!ok) this.showTrace(text);
    this.repaint();
  }
  showTrace(text) {
    this.traceShown = text; // ajustes() lo pinta en un cuadro de texto
    setTimeout(() => {
      const box = /** @type {HTMLTextAreaElement | null} */ (this.el.querySelector('.traceBox'));
      if (box) box.select();
    }, 50);
  }

  // ya mismo, sin esperar al cuarto de segundo
  repaint() {
    this.t = 1;
    this.update(0);
  }
  // cada fotograma con el mapa abierto: se repinta (como mucho 4 veces por segundo) si algo cambió
  update(dt) {
    if ((this.t += dt) < 0.25) return;
    this.t = 0;
    const r = this.renderRail();
    if (r !== this.railHtml) {
      this.railHtml = r;
      this.rail.innerHTML = r;
    }
    if (!this.open) return;
    if (this.saves.importing && this.el.querySelector('.importBox')) return; // pegando una partida: repintar la borraría
    const h = this.render();
    if (h !== this.html) {
      this.html = h;
      this.el.innerHTML = h;
    }
  }
}

// botones de un barco que no manejas: «Seguirme» / «Dejar de seguir» (con capitán y sin ruta),
// «Ruta» (con capitán) y «Manejar» (si no está en ruta)
function shipButtons(r) {
  const free = r.captain && !r.voyage && !r.route,
    btn = (act, label, extra = '') => `<button class="shipBtn" data-act="${act}" data-id="${r.id}"${extra}>${label}</button>`;
  return [
    free ? btn('follow', r.follow ? 'Dejar de seguir' : 'Seguirme', ` data-on="${r.follow ? 0 : 1}"`) : '',
    r.captain && !r.voyage ? btn('route', 'Ruta') : '',
    r.route ? '' : btn('manage', 'Manejar'),
  ].join('');
}
