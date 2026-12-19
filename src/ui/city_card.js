// Ficha de una ciudad (al tocarla en el mapa de la región, en el perfil o en el panel de recursos
// bajo el aviso del puerto), en dos columnas:
//  - Mercancías: «▲ Produce» y debajo cada mercancía (con su receta), y «▼ Necesita» y las suyas.
//  - La ciudad: tamaño (pueblo, villa, ciudad o metrópolis) y cuánto le falta para crecer, tu influencia, tus edificios
//    y, si tienes almacén allí, un botón que abre una ventana con lo que guardas.
// Se cierra con su ✕ o tocando fuera (el mar o el mapa de fondo); tocar dentro no la cierra.
import { Goods } from '../data/goods.js';
import { Buildings } from '../data/buildings.js';
import { Missions } from '../game/missions.js';
import { Icons, FACTION_EMBLEM } from './icons.js';

// lo que aún no tiene y tendrá al crecer (de c.trade, lo que tendrá como metrópolis)
const later = (all, now) => all.filter(id => !now.includes(id));

// el tamaño de la ciudad, lo que tendrá al crecer y el texto de una lista vacía
function growthBits(c, s, ic) {
  const g = s ? s.cityInfo(c.id) : { name: 'Pueblo', points: 0, next: null, part: 0 };
  return {
    g,
    size: g.next ? `${g.name} · ${g.points}/${g.next.at}` : g.name,
    soon: (ids, mark) => (ids.length ? `<div class="later">${mark} al crecer: ${ids.map(ic).join('')}</div>` : ''),
    none: '<div class="none">Todavía nada</div>',
  };
}

export class CityCard {
  constructor(el, state) {
    this.el = el;
    this.state = state;
    el.addEventListener('pointerdown', e => {
      e.stopPropagation(); // tocar dentro no llega al mar ni al mapa
      if (e.target.closest('.whpop .x')) {
        e.preventDefault();
        this.showWarehouse(false);
        return;
      }
      if (e.target.closest('.x')) {
        this.close();
        return;
      }
      if (e.target.closest('[data-act=almacen]')) this.showWarehouse(true);
    });
  }
  get isOpen() {
    return this.el.classList.contains('on');
  }
  close() {
    this.el.classList.remove('on');
    this.showWarehouse(false);
  }
  showWarehouse(on) {
    const p = this.el.querySelector('.whpop');
    if (p) p.classList.toggle('on', on);
  }

  // tu presencia en la ciudad: tus edificios y tu almacén (con lo que guardas)
  presence(c, ic) {
    const s = this.state;
    const bs = s ? Object.entries(s.buildings[c.id] || {}).filter(([, n]) => n > 0) : [];
    const builds = bs.length
      ? bs.map(([id, n]) => `<div class="it">${ic(id)}<span>${Buildings.forGood(id).name}${n > 1 ? ' ×' + n : ''}</span></div>`).join('')
      : '<div class="none">Ninguno</div>';
    const has = !!s && s.hasWarehouse(c.id),
      cap = Buildings.WAREHOUSE.capacity;
    const wh = has
      ? `<button data-act="almacen">Ver almacén (${s.storedUsed(c.id)}/${cap})</button>`
      : '<div class="none">No tienes almacén aquí</div>';
    const stored = has
      ? Object.entries(s.warehouses[c.id])
          .map(([id, n]) => `<div class="it">${ic(id)}<span>${Goods.name(id)}</span><em>${n}</em></div>`)
          .join('') || '<div class="none">Está vacío</div>'
      : '';
    return { builds, has, cap, wh, stored };
  }
  open(c) {
    const s = this.state,
      ic = id => `<img src="${Goods.dataURL(id)}" alt="">`;
    const recipe = id =>
      Goods.inputs(id).length
        ? `<small>← ${Goods.inputs(id)
            .map(x => ic(x))
            .join(' + ')}</small>`
        : '';
    const goods = (ids, withRecipe) =>
      ids
        .map(id => `<div class="it" data-good="${id}">${ic(id)}<span>${Goods.name(id)}</span>${withRecipe ? recipe(id) : ''}</div>`)
        .join('');
    const { g, size, soon, none } = growthBits(c, s, ic);
    const inf = s ? s.influenceAt(c.id) : 0;
    const { builds, has, cap, wh, stored } = this.presence(c, ic);
    const em = FACTION_EMBLEM[c.faction];
    this.el.innerHTML = `<button class="x" aria-label="Cerrar">✕</button>
      <div class="t">${em ? `<img class="em" src="${Icons.dataURL(em)}" alt="">` : ''}${c.name}</div>
      <div class="cols">
        <div class="col">
          <div class="h p">▲ Produce</div>${goods(c.produce || [], true) || none}${soon(later(c.trade.produce, c.produce), '▲')}
          <div class="h n">▼ Necesita</div>${goods(c.needs || [], false) || none}${soon(later(c.trade.needs, c.needs), '▼')}
        </div>
        <div class="col city">
          <div class="h">La ciudad</div>
          <div class="kv"><span>Tamaño</span><strong>${size}</strong><i class="bar grow"><i style="width:${(g.part * 100).toFixed(0)}%"></i></i></div>
          ${g.next ? `<div class="none">Crece con lo que le vendes de lo que necesita: será una ${g.next.name.toLowerCase()}</div>` : ''}
          <div class="kv"><span>Tu influencia</span><strong>${Math.floor(inf)} · ${Missions.level(inf)}</strong><i class="bar"><i style="width:${inf}%"></i></i></div>
          <div class="kv"><span>Tus edificios</span></div>${builds}
          <div class="kv"><span>Almacén</span></div>${wh}
        </div>
      </div>
      ${has ? `<div class="whpop"><button class="x" aria-label="Cerrar">✕</button><div class="h">Tu almacén en ${c.name} · ${s.storedUsed(c.id)}/${cap}</div>${stored}</div>` : ''}`;
    this.el.dataset.city = c.id;
    this.el.classList.add('on');
  }
}
