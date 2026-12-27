// Ventana de la ruta comercial de un barco (se abre con «Ruta» en Barcos del mapa de la región).
// Se eligen de 2 a 4 ciudades (en bucle) y, en cada una, hasta 4 órdenes: descargar a tu almacén,
// vender, cargar de tu almacén o comprar, con una cantidad (vacía = todo lo que se pueda). Arriba,
// la reserva mínima de monedas y el gasto máximo por parada. Con la ruta en marcha enseña por dónde
// va, lo ganado y lo que hizo en sus últimas paradas. La lógica está en game/state_route.js.
import { BALANCE as B } from '../game/balance.js';
import { Goods } from '../data/goods.js';
import { coin, escapeHTML, goodImg, money } from './format.js';

const R = B.ROUTE;
const KIND = { unload: 'Descargar al almacén', sell: 'Vender', load: 'Cargar del almacén', buy: 'Comprar' };

export class RouteWindow {
  constructor({ state, press, onClose = null }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.press = press;
    this.onClose = onClose;
    this.id = 0; // el barco
    /** @type {any} la ruta que se está editando */
    this.draft = null;
    this.msg = '';
    this.el = document.createElement('div');
    this.el.id = 'routeWin';
    this.el.setAttribute('role', 'dialog');
    document.body.append(this.el);
    this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('change', e => this.change(e));
  }
  get isOpen() {
    return this.el.classList.contains('on');
  }
  open(id) {
    const s = this.state,
      r = s.shipById(id);
    if (!r) return;
    this.id = id;
    this.msg = '';
    this.draft = r.route ? structuredClone({ stops: r.route.stops, reserve: r.route.reserve, cap: r.route.cap }) : this.newDraft(r);
    this.render();
    this.el.classList.add('on');
  }
  close() {
    this.el.classList.remove('on');
    if (this.onClose) this.onClose();
  }
  // ruta nueva: desde donde está atracado hasta la ciudad más cercana que no sea esa
  newDraft(r) {
    const cs = this.state.cities,
      here = r.at || cs[0].id,
      c0 = cs.find(c => c.id === here);
    const next = cs.filter(c => c.id !== here).sort((a, b) => Math.hypot(a.x - c0.x, a.y - c0.y) - Math.hypot(b.x - c0.x, b.y - c0.y))[0];
    return {
      stops: [
        { city: here, orders: [] },
        { city: next.id, orders: [] },
      ],
      reserve: R.RESERVE,
      cap: R.CAP,
    };
  }

  // ---------------------------------------------------------------- pintar
  render() {
    const s = this.state,
      r = s.shipById(this.id);
    if (!r) return this.close();
    const d = this.draft,
      running = !!r.route;
    this.el.innerHTML = `<div class="box">
      <div class="top"><h2>Ruta del «${escapeHTML(r.shipName)}»</h2><button class="x" data-act="close" aria-label="Cerrar">✕</button></div>
      <p class="intro">${r.captain ? `El capitán ${escapeHTML(r.captain.name)} recorre estas ciudades en bucle y cumple tus órdenes en cada una (primero descarga y vende, luego carga y compra).` : 'Este barco necesita un capitán para hacer rutas.'}</p>
      <div class="live">${running ? this.statusView(r) : ''}</div>
      <div class="limits">
        <label>No bajar de ${coin()}<input type="number" min="0" step="50" data-f="reserve" value="${d.reserve}"></label>
        <label>Gastar como mucho ${coin()}<input type="number" min="0" step="50" data-f="cap" value="${d.cap}"> por parada</label>
      </div>
      <div class="stops">${d.stops.map((st, i) => this.stopView(st, i)).join('')}
        ${d.stops.length < R.MAX_STOPS ? '<button class="add" data-act="addStop">+ Añadir ciudad</button>' : ''}</div>
      <p class="loop">Una vuelta completa: unos ${this.loopMinutes()} min.</p>
      ${this.msg ? `<p class="why">${escapeHTML(this.msg)}</p>` : ''}
      <div class="acts">${running ? '<button data-act="save">Guardar cambios</button><button class="stop" data-act="stop">Detener ruta</button>' : '<button data-act="start">Empezar ruta</button>'}</div>
    </div>`;
    this.el
      .querySelectorAll('[data-act]')
      .forEach(b => this.press(b, () => this.act(/** @type {HTMLElement} */ (b).dataset), { swap: true })); // puede cerrar la ventana
    return null;
  }
  // cada fotograma (main.js): con la ventana abierta, el estado de la ruta se repinta cada segundo
  update(dt) {
    if (!this.isOpen || (this.liveT = (this.liveT || 0) + dt) < 1) return;
    this.liveT = 0;
    const r = this.state.shipById(this.id),
      live = this.el.querySelector('.live');
    if (r && live) live.innerHTML = r.route ? this.statusView(r) : '';
  }
  // por dónde va, lo ganado y sus últimas paradas
  statusView(r) {
    const rt = r.route,
      log = rt.log.map(e => `<li><b>${escapeHTML(this.state.cityName(e.city))}</b>: ${escapeHTML(e.text)}</li>`).join('');
    return `<div class="status"><b>En ruta</b>: ${escapeHTML(this.state.routeWhere(r))} · ganado ${money(Math.round(rt.earned))}
      ${log ? `<ul>${log}</ul>` : ''}</div>`;
  }
  stopView(st, i) {
    const s = this.state,
      c = s.cityById(st.city),
      icons = ids => ids.map(g => goodImg(g)).join('');
    const opts = s.cities.map(x => `<option value="${x.id}" ${x.id === st.city ? 'selected' : ''}>${escapeHTML(x.name)}</option>`).join('');
    const orders = st.orders.map((o, k) => this.orderView(c, o, i, k)).join('');
    return `<div class="stop"><div class="head"><b>${i + 1}.</b><select data-f="city" data-i="${i}">${opts}</select>
        <span class="res">▲${icons(c.produce)} ▼${icons(c.needs)}</span>
        ${this.draft.stops.length > R.MIN_STOPS ? `<button class="del" data-act="delStop" data-i="${i}" aria-label="Quitar ciudad">✕</button>` : ''}</div>
      ${orders || '<p class="none">Sin órdenes: solo pasa por aquí.</p>'}
      ${st.orders.length < R.MAX_ORDERS ? `<button class="add" data-act="addOrder" data-i="${i}">+ Orden</button>` : ''}</div>`;
  }
  // una orden: qué hacer, con qué mercancía y cuántas (vacío = todo)
  orderView(c, o, i, k) {
    const kinds = Object.entries(KIND)
      .map(([v, t]) => `<option value="${v}" ${v === o.kind ? 'selected' : ''}>${t}</option>`)
      .join('');
    // lo que la ciudad ya no compra o no vende se enseña igual, para que se vea qué hay que cambiar
    const why = this.state.orderBlock(c.id, o),
      ids = goodsFor(c, o.kind);
    const goods = (why ? [o.good, ...ids] : ids)
      .map(g => `<option value="${g}" ${g === o.good ? 'selected' : ''}>${escapeHTML(Goods.name(g))}</option>`)
      .join('');
    return `<div class="order">${goodImg(o.good)}<select data-f="kind" data-i="${i}" data-k="${k}">${kinds}</select>
      <select data-f="good" data-i="${i}" data-k="${k}">${goods}</select>
      <input type="number" min="0" max="999" placeholder="todo" data-f="n" data-i="${i}" data-k="${k}" value="${o.n || ''}">
      <button class="del" data-act="delOrder" data-i="${i}" data-k="${k}" aria-label="Quitar orden">✕</button></div>${why ? `<p class="why">${escapeHTML(why)}: elige otra mercancía.</p>` : ''}`;
  }
  // minutos de una vuelta (trayectos con el capitán de este barco + el rato en cada puerto)
  loopMinutes() {
    const s = this.state,
      st = this.draft.stops;
    return (
      s.withShipId(this.id, () =>
        st.reduce(
          (a, x, i) =>
            a + R.PORT_MIN + (x.city === st[(i + 1) % st.length].city ? 0 : s.voyageMinutes(x.city, st[(i + 1) % st.length].city)),
          0,
        ),
      ) ?? 0 // el barco ya no está (hundido)
    );
  }

  // ---------------------------------------------------------------- tocar y cambiar
  click(e) {
    if (e.target === this.el) this.close(); // tocar fuera de la caja
  }
  act(ds) {
    const d = this.draft,
      i = +ds.i,
      k = +ds.k;
    const ACTS = {
      close: () => this.close(),
      addStop: () => d.stops.push({ city: this.state.cities.find(c => c.id !== d.stops[d.stops.length - 1].city).id, orders: [] }),
      delStop: () => d.stops.splice(i, 1),
      addOrder: () => d.stops[i].orders.push(this.defaultOrder(d.stops[i].city)),
      delOrder: () => d.stops[i].orders.splice(k, 1),
      start: () => this.commit(),
      save: () => this.commit(),
      stop: () => {
        this.state.stopRoute(this.id);
        this.msg = 'Ruta detenida: se queda en la ciudad a la que llegue.';
      },
    };
    if (!ACTS[ds.act]) return;
    if (ds.act !== 'close') this.msg = '';
    ACTS[ds.act]();
    if (ds.act !== 'close') this.render();
  }
  commit() {
    const s = this.state,
      why = s.routeBlock(this.id, this.draft);
    if (why) this.msg = why;
    else if (s.startRoute(this.id, this.draft)) this.msg = 'Ruta en marcha.';
  }
  defaultOrder(cityId) {
    const c = this.state.cityById(cityId);
    return { kind: 'buy', good: c.produce[0] || Goods.ids[0], n: 0 };
  }
  change(e) {
    const t = /** @type {HTMLInputElement} */ (e.target),
      f = t.dataset.f,
      d = this.draft;
    if (!f) return;
    const numeric = f === 'n' || f === 'reserve' || f === 'cap'; // los números no repintan (se seguiría escribiendo)
    if (f === 'reserve' || f === 'cap') d[f] = Math.max(0, Math.floor(+t.value || 0));
    else if (f === 'city') this.setCity(d.stops[+t.dataset.i], t.value);
    else this.changeOrder(d.stops[+t.dataset.i], +t.dataset.k, f, t.value);
    if (!numeric) this.render();
  }
  // una orden de una parada: cantidad, acción o mercancía
  changeOrder(st, k, f, value) {
    const o = st.orders[k];
    if (f === 'n') o.n = Math.max(0, Math.min(999, Math.floor(+value || 0)));
    else o[f] = value;
    if (f === 'kind') this.fixGood(st.city, o);
  }
  // otra ciudad: las órdenes de comprar y vender se ajustan a lo que allí se produce y necesita
  setCity(st, cityId) {
    st.city = cityId;
    for (const o of st.orders) this.fixGood(cityId, o);
  }
  fixGood(cityId, o) {
    const ok = goodsFor(this.state.cityById(cityId), o.kind);
    if (!ok.includes(o.good)) o.good = ok[0] || o.good;
  }
}

// qué mercancías tienen sentido en la orden: comprar lo que la ciudad produce, vender lo que
// necesita; cargar y descargar, cualquiera
function goodsFor(c, kind) {
  if (kind === 'buy') return c.produce;
  if (kind === 'sell') return c.needs;
  return Goods.ids;
}
