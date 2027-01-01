// Pestaña Astillero: el barco. A la izquierda, «Tu barco» (nombre, nivel y ampliarlo con monedas y
// madera), el estado del casco y las defensas (escudos en la borda, pieles mojadas, forro de plomo);
// a la derecha, la reparación, el armamento de los marineros y las flechas de fuego. La madera, el
// cuero y el aceite salen primero de tu bodega, después de tu almacén en esta ciudad y, si falta,
// del mercado (solo si la ciudad los produce). La lógica está en game/state_ship.js,
// game/state_hull.js y game/state_crew.js (armas).
import { BALANCE as B } from '../../game/balance.js';
import { Goods } from '../../data/goods.js';
import { WEAPONS } from '../../game/state.js';
import { iconImg as ic, goodImg, strengthColor, escapeHTML, decimal, fireArrowIcon } from '../format.js';
import { PortTab } from './port_tab.js';
import { Hull } from '../../ship/hull.js';

const SH = B.SHIP;
const PIR = B.PIRATES;
const coinBtn = (act, label, p, extra = '') =>
  `<button data-act="${act}" ${extra} ${p.ok ? '' : 'disabled'}>${label}${p.ok ? ` ${ic('moneda')}${p.cost}` : ''}</button>`;
const lower = id => Goods.name(id).toLowerCase();

// de dónde salen los materiales: «10 madera (4 de la bodega, 6 comprada)»
export function matsText(plan) {
  return plan.mats
    .map(p => {
      const from = [p.cargo && `${p.cargo} de la bodega`, p.warehouse && `${p.warehouse} del almacén`, p.buy && `${p.buy} comprada`];
      const f = from.filter(Boolean);
      return `${p.need} ${lower(p.id)}${f.length ? ` (${f.join(', ')})` : ''}`;
    })
    .join(' + ');
}
// «600 monedas + 10 madera»
export const priceText = (coins, goods) =>
  [
    `${coins} monedas`,
    ...Object.entries(goods || {})
      .filter(([, n]) => n)
      .map(([g, n]) => `${n} ${lower(g)}`),
  ].join(' + ');

// iconos SVG de las defensas y de las flechas de fuego
const svg = body => `<svg class="uw" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const ICON = {
  escudos: svg(
    '<circle cx="10" cy="16" r="7" fill="#d9b44a" stroke="#3a2410" stroke-width="1.3"/><circle cx="10" cy="16" r="2" fill="#3a2410"/><circle cx="22" cy="16" r="7" fill="#2f5f8a" stroke="#3a2410" stroke-width="1.3"/><circle cx="22" cy="16" r="2" fill="#3a2410"/><path d="M2 25 H30" stroke="#7a4a22" stroke-width="3"/>',
  ),
  pieles: svg(
    '<path d="M6 6 Q16 3 26 6 L28 14 Q30 20 25 27 Q16 30 7 27 Q2 20 4 14 Z" fill="#70482a" stroke="#3a2410" stroke-width="1.3"/><path d="M11 12 Q16 16 21 12 M11 19 Q16 23 21 19" stroke="#9bc4d6" stroke-width="1.6" fill="none"/>',
  ),
  plomo: svg(
    '<path d="M3 10 H29 L25 24 H7 Z" fill="#8a5a2c" stroke="#3a2410" stroke-width="1.3"/><path d="M5 17 H27 L25 24 H7 Z" fill="#7d8790" stroke="#3a3f44" stroke-width="1.2"/><g fill="#3a3f44"><circle cx="10" cy="20" r="0.9"/><circle cx="16" cy="20" r="0.9"/><circle cx="22" cy="20" r="0.9"/></g><path d="M1 17 H31" stroke="#2f7fa6" stroke-width="1.2"/>',
  ),
  fuego: fireArrowIcon,
  barco: svg(
    '<path d="M3 19 H29 L24 27 H8 Z" fill="#8a5a2c" stroke="#3a2410" stroke-width="1.3"/><path d="M16 4 V19" stroke="#3a2410" stroke-width="1.6"/><path d="M16 5 L25 16 H16 Z" fill="#e9dcc0" stroke="#3a2410" stroke-width="1.1"/><path d="M1 23 H31" stroke="#2f7fa6" stroke-width="1.2"/>',
  ),
};

// «Tu barco»: nombre (se puede cambiar), nivel y ampliarlo
function shipCard(w) {
  const s = w.state,
    I = s.shipInfo,
    up = s.upgradePlan(w.city.id);
  const name = w.renaming
    ? `<div class="row rename"><input class="shipNameInput" maxlength="${SH.NAME_MAX}" value="${escapeHTML(s.shipName)}" aria-label="Nombre del barco">
        <button data-act="renameOk">Guardar</button><button data-act="renameCancel" aria-label="Cancelar">✕</button></div>`
    : `<div class="row" data-shipname><span class="nm"><b class="shipName">«${escapeHTML(s.shipName)}»</b><small>${I.name} · nivel ${s.shipLevel} de ${SH.LEVELS.length} · hasta ${I.crew} marineros · bodega ${I.capacity}</small></span>
        <button data-act="rename">Cambiar nombre</button></div>`;
  if (!up) return `<h3>Tu barco</h3>${name}<p class="hint">Es el barco más grande que se construye en estos astilleros.</p>`;
  const how = up.ok ? `${up.next.cost} monedas + ${matsText(up)}` : `${priceText(up.next.cost, { madera: up.next.wood })} · ${up.why}`;
  return `<h3>Tu barco</h3>${name}
    <div class="row" data-upgrade>${goodImg('madera')}<span class="nm">Ampliar a ${up.next.name.toLowerCase()}<small>hasta ${up.next.crew} marineros · bodega ${up.next.capacity} · casco más largo<br>${how}</small></span>
      ${coinBtn('upgrade', 'Ampliar', up)}</div>`;
}

// comprar un barco nuevo para tu flota: los cuatro tamaños, con sus 8 marineros
function buyShipView(w) {
  const s = w.state,
    full = s.fleet.length >= SH.FLEET_MAX,
    p = s.buyShipPlan(w.city.id),
    P = p.price,
    L = p.info;
  const how = p.ok
    ? `${P.coins} monedas + ${matsText(p)} + ${P.hire} por sus ${B.CREW_MIN} marineros`
    : `${priceText(P.coins + P.hire, P.goods)} · ${p.why}`;
  const row = `<div class="row" data-buyship="1">${ICON.barco}<span class="nm">${L.name}<small>hasta ${L.crew} marineros · bodega ${L.capacity} · luego se amplía como el tuyo<br>${how}</small></span>
      ${coinBtn('buyShip', 'Construir', p)}</div>`;
  return `<h3>Construir un barco</h3><p class="hint">Tu flota: ${s.fleet.length} de ${SH.FLEET_MAX} barcos${full ? ' (no caben más)' : ''}. Se construye un gaulo pequeño, que queda atracado aquí con ${B.CREW_MIN} marineros y sin capitán; lo manejas tocándolo en la fila de barcos, bajo la barra del casco.</p>${full ? '' : row}`;
}

// defensas: escudos en la borda, pieles mojadas y forro de plomo
function defensesView(w) {
  const s = w.state;
  return Object.entries(SH.DEFENSES)
    .map(([id, D]) => {
      const have = s.defenses[id],
        p = have ? null : s.defensePlan(w.city.id, id);
      const how = have
        ? ''
        : `<br>${p.ok ? `${D.price} monedas${p.mats.length ? ' + ' + matsText(p) : ''}` : `${priceText(D.price, D.goods)} · ${p.why}`}`;
      const btn = have ? '<span class="have">Instalada</span>' : coinBtn('defense', 'Comprar', p, `data-id="${id}"`);
      return `<div class="row" data-defense="${id}">${ICON[id]}<span class="nm">${D.name}<small>${D.what}${how}</small></span>${btn}</div>`;
    })
    .join('');
}

// flechas normales (por haces): se gastan una por arco en cada andanada
function bundlesRow(w) {
  const s = w.state,
    A = SH.ARROWS,
    p = s.bundlePlan(w.city.id, 1);
  return `<div class="row" data-bundles>${ic('arcos')}<span class="nm">Flechas · ${s.arrows}<small>la munición de los arcos: cada andanada gasta una por arco (${Math.min(s.weapons.arcos, s.crew)} a la vez) · haz de ${A.per}: ${A.price} monedas · cada haz ocupa ${decimal(A.space)}${p.ok ? '' : `<br>${p.why}`}</small></span>
    ${coinBtn('bundles', 'Comprar haz', p)}</div>`;
}

// flechas de fuego (por cajas)
function arrowsRow(w) {
  const s = w.state,
    F = SH.FIRE_ARROWS,
    p = s.arrowPlan(w.city.id, 1);
  return `<div class="row" data-arrows>${ICON.fuego}<span class="nm">Flechas de fuego · ${s.fireArrows}<small>se disparan con tus arcos (sin arcos no se pueden lanzar: ${Math.min(s.weapons.arcos, s.crew)} a la vez) · caja de ${F.per}: ${F.price} monedas + 1 aceite · daño ${F.damage} (las normales, ${F.normal}) · incendian el barco enemigo un ${Math.round(F.ignite * 100)} % de las veces · cada caja ocupa ${decimal(F.space)}${p.ok ? '' : `<br>${p.why}`}</small></span>
    ${coinBtn('arrows', 'Comprar caja', p)}</div>`;
}

// frase con los daños según la vida del casco y cuánto frena (Hull.speedFactor: poco a poco)
function damageText(h) {
  if (h >= 100) return 'El casco está perfecto.';
  const slow = `el barco va un ${Math.round((1 - Hull.speedFactor(h)) * 100)} % más lento`;
  if (h >= 75) return `Algunos arañazos y tablas rozadas: ${slow}.`;
  if (h >= 50) return `Tablas sueltas en la amura y una vía de agua pequeña: ${slow}.`;
  if (h >= 25) return `Vía de agua: ${slow}.`;
  return `Vía de agua grande: ${slow} y puede hundirse.`;
}

// reparar: 10 puntos y todo, y de dónde sale la madera
function repairView(w) {
  const s = w.state,
    cid = w.city.id,
    src = s.woodSources(cid);
  const plan10 = s.repairPlan(cid, B.REPAIR_PER_WOOD),
    planAll = s.repairPlan(cid);
  const costText = p => {
    const wood = p.wood.cargo + p.wood.warehouse + p.wood.buy;
    return `${wood} madera${p.wood.buy ? ` (${p.wood.buy} comprada, ${p.buyCost} monedas)` : ''} + ${p.labor} monedas de mano de obra`;
  };
  const row = (p, label, n) =>
    `<div class="row" data-repair="${n}">${goodImg('madera')}<span class="nm">${label}<small>${p.points ? costText(p) : p.why}</small></span>
      <button data-act="repair" data-pts="${p.points}" ${p.ok ? '' : 'disabled'}>Reparar ${p.ok ? `${ic('moneda')}${p.cost}` : ''}</button></div>`;
  const h = Math.ceil(s.hull);
  return `<h3>Casco y reparación</h3>
    <div class="hullBar"><div class="track"><div class="fill" style="width:${h}%;background:${strengthColor(h / 100)}"></div></div><b>${h}/100</b></div>
    <p class="hint">${damageText(h)}</p>
    ${row(plan10, `Reparar ${Math.min(B.REPAIR_PER_WOOD, s.hullMissing)} puntos`, 10)}
    ${row(planAll, `Reparar todo (${s.hullMissing} puntos)`, 'all')}
    <p class="hint">Madera: ${src.cargo} en tu bodega (se usa primero), ${src.warehouse} en tu almacén de ${w.city.name}${src.sells ? ` y ${src.market} en el mercado (si falta, se compra)` : `; el mercado no vende madera (${woodSellers(s)})`}. Cada madera repara ${B.REPAIR_PER_WOOD} puntos; la mano de obra cuesta ${B.REPAIR_COINS * 10} monedas por cada ${B.REPAIR_PER_WOOD}.</p>`;
}

// dónde se vende madera ahora (según el tamaño de cada ciudad): «se compra en Sarepta, Aczib y Biblos»
function woodSellers(s) {
  const names = s.cities.filter(c => c.produce.includes('madera')).map(c => c.name);
  if (!names.length) return 'ninguna ciudad la vende ahora';
  return `se compra en ${names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0]}`;
}

// acciones de la pestaña (data-act): cada una devuelve el texto que se enseña, o ''
const ACTIONS = {
  repair(s, d, w) {
    const n = s.repair(w.city.id, +d.pts);
    return n ? `Casco reparado: +${n} puntos.` : 'No se ha podido reparar.';
  },
  buyWeapon: (s, d) => (s.buyWeapon(d.id) ? 'Has comprado ' + WEAPONS[d.id].one + '.' : 'No puedes comprar más.'),
  sellWeapon: (s, d) => (s.sellWeapon(d.id) ? 'Has vendido ' + WEAPONS[d.id].one + '.' : ''),
  upgrade: (s, d, w) =>
    s.upgradeShip(w.city.id) ? `¡Barco ampliado! Ahora es un ${s.shipInfo.name.toLowerCase()}.` : 'No se ha podido ampliar.',
  defense: (s, d, w) => (s.buyDefense(w.city.id, d.id) ? `${SH.DEFENSES[d.id].name}: instalada.` : 'No se ha podido comprar.'),
  buyShip(s, d, w) {
    const r = s.buyShip(w.city.id);
    return r ? `Te han construido el «${escapeHTML(r.shipName)}». Está atracado en ${w.city.name}.` : 'No se ha podido construir.';
  },
  bundles: (s, d, w) => (s.buyBundles(w.city.id, 1) ? `Has comprado un haz de ${SH.ARROWS.per} flechas.` : 'No se han podido comprar.'),
  arrows: (s, d, w) =>
    s.buyArrows(w.city.id, 1) ? `Has comprado una caja de ${SH.FIRE_ARROWS.per} flechas de fuego.` : 'No se han podido comprar.',
  rename(s, d, w) {
    w.renaming = true;
  },
  renameCancel(s, d, w) {
    w.renaming = false;
  },
  renameOk(s, d, w) {
    const input = w.el.querySelector('.shipNameInput');
    const n = s.renameShip(input ? input.value : '');
    w.renaming = !n;
    return n ? `Tu barco se llama ahora «${escapeHTML(n)}».` : 'Escribe un nombre.';
  },
};

// una fila de armamento: comprar o vender (una de cada por marinero)
const weaponRow = (
  s,
  [k, W],
) => `<div class="row" data-weapon="${k}">${ic(k)}<span class="nm">${W.name}<small>${s.weapons[k]} de ${s.crew} marineros · ${W.what}</small></span>
  <button data-act="buyWeapon" data-id="${k}" ${s.weapons[k] < s.crew && s.money >= W.price ? '' : 'disabled'}>Comprar ${ic('moneda')}${W.price}</button>
  <button data-act="sellWeapon" data-id="${k}" ${s.weapons[k] > 0 ? '' : 'disabled'}>Vender</button></div>`;

export const DockTab = {
  render(w) {
    const s = w.state;
    return `<div class="port dock">
      <section class="ship"><canvas class="shipPic"></canvas>
        ${shipCard(w)}
        <h3>Defensas</h3>${defensesView(w)}
        ${buyShipView(w)}</section>
      <section class="crewArms">
        ${repairView(w)}
        <h3>Armamento</h3>${Object.entries(WEAPONS)
          .map(e => weaponRow(s, e))
          .join('')}
        ${bundlesRow(w)}
        ${arrowsRow(w)}
        <p class="hint">Una de cada arma por marinero; se revenden a mitad de precio. En un abordaje suman a tu fuerza: cada espada +${PIR.STRENGTH.espadas}, cada lanza y escudo +${PIR.STRENGTH.lanzas}.</p>
      </section></div>`;
  },
  after(body, w) {
    PortTab.after(body, w);
    const input = body.querySelector('.shipNameInput'); // cambiando el nombre: Intro guarda
    if (!input) return;
    input.focus();
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') body.querySelector('[data-act=renameOk]').click();
    });
  },
  act(act, d, w) {
    const fn = ACTIONS[act];
    return fn ? fn(w.state, d, w) || '' : '';
  },
};
