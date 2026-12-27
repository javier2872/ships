// Rutas comerciales de los capitanes (métodos de GameState, se añaden en state.js con mixin).
// Un barco de tu flota con capitán (que no sea el que manejas) recorre en bucle de 2 a 4 ciudades.
// En cada una cumple tus órdenes, por este orden: descargar a tu almacén, vender, cargar de tu
// almacén y comprar (sin bajar tus monedas de la reserva mínima ni gastar más del límite por
// parada). Cada trayecto dura y sale bien como un viaje con el capitán (state_voyage.js); si sale
// mal, daños en el casco y los piratas se llevan parte de la carga. Todo pasa también con el juego
// cerrado (desde housekeeping). Números en balance.js (ROUTE, VOYAGE).
import { BALANCE as B } from './balance.js';
import { Goods } from '../data/goods.js';

const R = B.ROUTE,
  V = B.VOYAGE;
export const ROUTE_KINDS = ['unload', 'sell', 'load', 'buy']; // el orden en que se cumplen
const ORDER_DONE = { unload: 'descargadas', sell: 'vendidas', load: 'cargadas', buy: 'compradas' };
const int = (v, min, max) => (Number.isFinite(+v) ? Math.max(min, Math.min(max, Math.floor(+v))) : min);

// una ruta con datos raros, arreglada (o null si no vale): paradas en ciudades que existen, sin
// la misma ciudad dos veces seguidas, y órdenes válidas → { stops, reserve, cap }
export function cleanRoute(r, cityIds) {
  if (!r || !Array.isArray(r.stops)) return null;
  const stops = [];
  const okStop = s => s && cityIds.has(s.city) && (!stops.length || stops[stops.length - 1].city !== s.city);
  for (const s of r.stops.slice(0, R.MAX_STOPS)) if (okStop(s)) stops.push({ city: s.city, orders: cleanOrders(s.orders) });
  if (stops.length > 1 && stops[0].city === stops[stops.length - 1].city) stops.pop(); // el bucle ya vuelve
  if (stops.length < R.MIN_STOPS) return null;
  return { stops, reserve: int(r.reserve ?? R.RESERVE, 0, 1e6), cap: int(r.cap ?? R.CAP, 0, 1e6) };
}
function cleanOrders(orders) {
  return (Array.isArray(orders) ? orders : [])
    .filter(o => o && ROUTE_KINDS.includes(o.kind) && Goods.has(o.good))
    .slice(0, R.MAX_ORDERS)
    .map(o => ({ kind: o.kind, good: o.good, n: int(o.n, 0, 999) }));
}

export const RouteMethods = {
  // ¿por qué no puede empezar (o cambiar) la ruta el barco id? ('' si puede)
  routeBlock(id, draft) {
    const r = this.shipById(id);
    if (!r) return 'Ese barco ya no está.';
    if (r === this.ship) return 'Es el barco que manejas: pasa a manejar otro y dale la ruta a este.';
    if (!r.captain) return 'Necesita un capitán.';
    if (r.voyage) return 'Está de viaje con su capitán.';
    if (r.wreck) return 'Se ha hundido.';
    if (!r.route && !r.at) return 'Tiene que estar atracado en una ciudad para empezar.';
    if (this.active.some(m => m.type === 'transport' && m.ship === id)) return 'Lleva la carga de un transporte: entrégalo antes.';
    if (!cleanRoute(draft, new Set(this.cities.map(c => c.id)))) return `La ruta necesita de ${R.MIN_STOPS} a ${R.MAX_STOPS} ciudades.`;
    return '';
  },
  // empieza la ruta (o la cambia si ya va en ruta) → true si puede
  startRoute(id, draft) {
    if (this.routeBlock(id, draft)) return false;
    const r = this.shipById(id),
      clean = cleanRoute(draft, new Set(this.cities.map(c => c.id)));
    if (r.route) {
      Object.assign(r.route, clean, { stopAfter: false });
      r.route.i %= clean.stops.length;
      this.changed();
      return true;
    }
    r.route = {
      ...clean,
      i: 0,
      phase: 'port',
      from: r.at,
      start: this.t,
      end: this.t,
      ok: true,
      dmg: 0,
      stopAfter: false,
      earned: 0,
      log: [],
    };
    const first = clean.stops[0].city;
    if (r.at !== first) this.withShipId(id, () => this.routeSail(r.route, r.at, first, this.t)); // va a la primera parada
    Object.assign(r, { at: null, pos: null, follow: false });
    this.note(`El capitán del «${r.shipName}» empieza su ruta: ${clean.stops.map(s => this.cityName(s.city)).join(' → ')}.`);
    this.changed();
    return true;
  },
  // detén la ruta: en puerto, se queda allí; navegando, al llegar a la siguiente ciudad
  stopRoute(id) {
    const r = this.shipById(id);
    if (!r || !r.route) return false;
    if (r.route.phase === 'port') this.endRoute(r, r.route.stops[r.route.i].city, '');
    else r.route.stopAfter = true;
    this.changed();
    return true;
  },
  endRoute(r, cityId, why) {
    Object.assign(r, { route: null, at: cityId, pos: null });
    if (why) this.routeNote(r, `${why} El «${r.shipName}» se queda en ${this.cityName(cityId)}.`);
  },
  // avisos para main.js (no se guardan): [{ ship, text }]
  routeNote(r, text) {
    (this.routeNews || (this.routeNews = [])).push({ ship: r.shipName, text });
    this.note(text);
  },

  // ---------------------------------------------------------------- con el tiempo
  // desde housekeeping: cada barco en ruta llega, comercia y vuelve a zarpar (también lo que pasó
  // con el juego cerrado, en orden)
  routeStep() {
    for (const r of this.fleet.filter(x => x.route)) {
      for (let k = 0; k < 200 && r.route && this.t >= r.route.end; k++) this.withShipId(r.id, () => this.routeEvent(r));
    }
  },
  routeEvent(r) {
    const rt = r.route;
    if (rt.phase === 'sail') this.routeArrive(r, rt);
    else this.routeLeave(r, rt);
  },
  // llega a la parada i: daños (y piratas, si salió mal) y empieza a comerciar
  routeArrive(r, rt) {
    const city = rt.stops[rt.i].city;
    this.damageHull(rt.dmg);
    this.hull = Math.max(1, this.hull);
    if (!rt.ok) {
      const stolen = this.takeFromHold(id => Math.floor(this.have(id) * R.STEAL_K), R.STEAL_K);
      const what = Object.keys(stolen).length ? ' y se han llevado la mitad de la carga' : '';
      this.routeNote(r, `Piratas en la ruta del «${r.shipName}» hacia ${this.cityName(city)}: daños en el casco${what}.`);
    }
    if (rt.stopAfter) return this.endRoute(r, city, 'Ruta detenida.');
    Object.assign(rt, { phase: 'port', start: rt.end, end: rt.end + R.PORT_MIN * 60000 });
    return null;
  },
  // ha comerciado en la parada i: cumple las órdenes y zarpa hacia la siguiente
  routeLeave(r, rt) {
    const city = rt.stops[rt.i].city;
    const text = this.tradeAt(rt, rt.stops[rt.i]);
    rt.log.unshift({ t: rt.end, city, text });
    rt.log.length = Math.min(rt.log.length, R.LOG);
    if (this.hull < R.MIN_HULL) return this.endRoute(r, city, `El capitán no zarpa con el casco tan dañado (${Math.ceil(this.hull)}).`);
    const next = (rt.i + 1) % rt.stops.length;
    rt.i = next;
    this.routeSail(rt, city, rt.stops[next].city, rt.end);
    return null;
  },
  // zarpa de from a to a la hora t: cuánto tarda y si sale bien, ya decidido (como un viaje)
  routeSail(rt, from, to, t) {
    const lvl = this.captainLevel || 1,
      ok = this.rand() < V.CHANCE[lvl];
    const dmg = ok ? V.OK_DAMAGE[0] + this.rand() * (V.OK_DAMAGE[1] - V.OK_DAMAGE[0]) : V.FAIL_DAMAGE;
    Object.assign(rt, { phase: 'sail', from, start: t, end: t + this.voyageMinutes(from, to) * 60000, ok, dmg: Math.round(dmg) });
  },

  // ---------------------------------------------------------------- comerciar
  // cumple las órdenes de la parada (descargar, vender, cargar, comprar) → texto de lo que ha hecho
  tradeAt(rt, stop) {
    const ctx = { rt, c: stop.city, spent: 0, done: [] };
    this.captainTrading = true; // comercia el capitán: aunque tú estés en prisión (state_royal.js)
    try {
      for (const kind of ROUTE_KINDS) for (const o of stop.orders.filter(x => x.kind === kind)) this.routeOrder(ctx, o);
    } finally {
      this.captainTrading = false;
    }
    return ctx.done.length ? ctx.done.join(', ') : 'nada que hacer';
  },
  // una orden: o = { kind, good, n } (n = 0: todo lo que se pueda)
  routeOrder(ctx, o) {
    const { rt, c } = ctx,
      want = o.n || Infinity,
      name = Goods.name(o.good).toLowerCase(),
      m0 = this.money;
    let n;
    if (o.kind === 'unload') n = this.toWarehouse(c, o.good, Math.min(want, this.free(o.good)));
    else if (o.kind === 'load') n = this.toShip(c, o.good, Math.min(want, 999));
    else if (o.kind === 'sell') n = this.sell(c, o.good, Math.min(want, this.free(o.good)));
    else n = this.buy(c, o.good, this.routeAffordable(c, o.good, want, Math.min(rt.cap - ctx.spent, this.money - rt.reserve)));
    const coins = Math.round(this.money - m0),
      why = this.orderBlock(c, o);
    if (why) this.uselessOrder(ctx, why);
    rt.earned += coins;
    if (coins < 0) ctx.spent -= coins;
    if (n > 0) ctx.done.push(`${ORDER_DONE[o.kind]} ${n} ${name}${coins ? ` por ${Math.abs(coins)}` : ''}`);
  },
  // ¿por qué no se puede cumplir nunca esta orden aquí? ('' si se puede): la ciudad ya no compra o no
  // vende eso (cambió el mapa o su tamaño)
  orderBlock(cityId, o) {
    const c = this.cityById(cityId),
      name = Goods.name(o.good).toLowerCase();
    if (o.kind === 'sell' && !c.needs.includes(o.good)) return `${c.name} no compra ${name}`;
    if (o.kind === 'buy' && !c.produce.includes(o.good)) return `${c.name} no vende ${name}`;
    return '';
  },
  // lo apunta en el registro de la ruta y avisa una vez (cada vez que se abre el juego)
  uselessOrder({ rt, done }, why) {
    done.push(why);
    rt.told = rt.told || [];
    if (rt.told.includes(why)) return;
    rt.told.push(why);
    this.routeNote(this.ship, `${why}: el «${this.ship.shipName}» no puede cumplir esa orden de su ruta, cámbiala en Barcos.`);
  },
  // cuántas de id puede comprar sin pasar de `room` monedas (y hasta `want`)
  routeAffordable(c, id, want, room) {
    let n = Math.min(want, this.maxBuy(c, id));
    while (n > 0 && this.costToBuy(c, id, n) > room) n = Math.floor(n * 0.8) - (n < 5 ? 1 : 0);
    return Math.max(0, n);
  },

  // ---------------------------------------------------------------- para los mapas y la interfaz
  // dónde está el barco en ruta: { x, y, h } entre las dos ciudades (o en el puerto donde comercia)
  routePos(r, cityPos) {
    const rt = r.route,
      b = cityPos(rt.stops[rt.i].city);
    if (rt.phase === 'port') return { x: b[0], y: b[1], h: 0 };
    const a = cityPos(rt.from),
      k = Math.min(1, Math.max(0, (this.t - rt.start) / Math.max(1, rt.end - rt.start)));
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  },
  // «Hacia Sidón (3 min)» o «Comerciando en Sidón»
  routeWhere(r) {
    const rt = r.route,
      city = this.cityName(rt.stops[rt.i].city),
      left = Math.max(0, Math.ceil((rt.end - this.t) / 60000));
    return rt.phase === 'port' ? `comerciando en ${city}` : `hacia ${city} (${left} min)${rt.stopAfter ? ', se detendrá allí' : ''}`;
  },
};
