// Tutorial de la primera partida (sale solo en una partida nueva) y consejos sueltos (la primera
// vez que pasa algo: piratas, abordaje, fuego, bajíos, noticias, bajos fondos). Los pasos y los
// textos están en ui/tutorial_steps.js. Cada paso es una tarjeta de pergamino; lo que se explica se
// ilumina con un marco dorado y el resto de la pantalla se oscurece, pero todo se puede seguir
// tocando (la capa no recoge los toques, solo la tarjeta). Los pasos con «Siguiente» se leen; los
// demás avanzan solos cuando haces lo que piden. «Saltar tutorial» (dos toques) lo quita, también
// los consejos; «Repetir tutorial» (Ajustes del mapa) lo vuelve a empezar. Se recuerda en
// PREFS.tutorial el paso, el primer encargo y los consejos vistos; si no hay nada guardado y la
// partida es nueva, empieza.
// El tutorial solo lee la partida; lo único que pone es su primer encargo (state.tutorialOffer):
// llevar a la ciudad de salida algo que necesita y produce la ciudad más cercana (en Tiro, frutas
// de Sarepta).
import { PREFS, readJSON, writeJSON } from '../core/prefs.js';
import { TRACE } from '../core/trace.js';
import { Goods } from '../data/goods.js';
import { Missions } from '../game/missions.js';
import { escapeHTML } from './format.js';
import { STEPS, TIPS } from './tutorial_steps.js';

const shownEl = el => (el && el.getClientRects().length && el.getBoundingClientRect().width > 0 ? el : null);
const valueOf = (v, T) => (typeof v === 'function' ? v(T) : v);

export class Tutorial {
  static STEPS = STEPS;
  static TIPS = TIPS;
  static TICK = 0.1; // s entre comprobaciones (lee el DOM: no en cada fotograma)
  static GAP = 12; // px entre la tarjeta y lo iluminado
  static SKIP_MS = 3000; // «¿Seguro?»: tiempo para el segundo toque de «Saltar tutorial»
  static QTY = 5; // unidades del primer encargo

  /** @param {{ ui: any, state: any, ship: any, pirates: any }} opts */
  constructor({ ui, state, ship, pirates }) {
    this.ui = ui;
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.ship = ship;
    this.pirates = pirates;
    this.t = 0;
    this.key = '';
    this.tip = null; // el consejo que se ve
    this.skipAsk = -1e9; // hora del primer toque de «Saltar tutorial»
    /** @type {{ status: string, step: number, goal: any, tips: string[] }} */
    this.data = this.load();
    this.el = document.createElement('div');
    this.el.id = 'tut';
    this.el.innerHTML = '<div class="hole"></div><div class="card"></div>';
    document.body.append(this.el);
    /** @type {HTMLElement} */
    this.hole = this.el.querySelector('.hole');
    /** @type {HTMLElement} */
    this.card = this.el.querySelector('.card');
    // los botones responden al apoyar el dedo (con otro dedo en el joystick, Android no da «click»);
    // el «click» que viene detrás no cuenta (sí uno solo, del teclado o de las pruebas)
    let downT = -1e9;
    this.card.addEventListener('pointerdown', e => {
      e.stopPropagation(); // no mueve el timón ni cierra nada
      if (!(/** @type {HTMLElement} */ (e.target).closest('[data-act]'))) return;
      e.preventDefault();
      downT = performance.now();
      this.click(/** @type {HTMLElement} */ (e.target));
    });
    this.card.addEventListener('click', e => {
      if (performance.now() - downT > 700) this.click(/** @type {HTMLElement} */ (e.target));
    });
    if (this.data.status === 'run') this.enterStep();
    this.render();
  }

  // ---------------------------------------------------------------- guardado (PREFS.tutorial)
  load() {
    const d = readJSON(PREFS.tutorial, null);
    if (!d) return { status: this.state.isNew ? 'run' : 'off', step: 0, goal: null, tips: [] };
    return {
      status: ['run', 'done', 'skip'].includes(d.status) ? d.status : 'done',
      step: Math.max(0, Math.min(STEPS.length - 1, d.step | 0)),
      goal: d.goal && typeof d.goal === 'object' ? d.goal : null,
      tips: Array.isArray(d.tips) ? d.tips.filter(x => typeof x === 'string') : [],
    };
  }
  save() {
    writeJSON(PREFS.tutorial, this.data);
  }
  get running() {
    return this.data.status === 'run';
  }
  get step() {
    return STEPS[this.data.step];
  }
  // «Repetir tutorial» (Ajustes): desde el principio, con los consejos otra vez
  restart() {
    this.data = { status: 'run', step: 0, goal: null, tips: [] };
    this.tip = null;
    TRACE.add('tutorial', 'repetir');
    this.enterStep();
  }
  skip() {
    this.data.status = 'skip';
    this.tip = null;
    TRACE.add('tutorial', `saltado en el paso ${this.step.id}`);
    this.save();
    this.render();
  }
  finish() {
    this.data.status = 'done';
    TRACE.add('tutorial', 'terminado');
    this.save();
  }

  // ---------------------------------------------------------------- avanzar
  goTo(id) {
    this.data.step = Math.max(
      0,
      STEPS.findIndex(s => s.id === id),
    );
    this.enterStep();
  }
  next() {
    if (this.data.step >= STEPS.length - 1) {
      this.finish();
      return;
    }
    this.data.step++;
    this.enterStep();
  }
  // al llegar a un paso: lo que prepara, y se salta si es del encargo y no lo hay
  enterStep() {
    const s = this.step;
    if (s.enter) s.enter(this);
    if (s.goal && !this.goal) {
      this.next();
      return;
    }
    TRACE.add('tutorial', `paso ${s.id}`);
    this.save();
    this.key = '';
  }
  // cada fotograma (comprueba cada TICK s)
  update(dt) {
    this.t += Math.max(0, dt); // el primer fotograma puede traer un dt negativo
    if (this.t < Tutorial.TICK) return;
    this.t = 0;
    if (this.data.status === 'run' || this.data.status === 'done') this.checkTips();
    if (this.running && !this.tip && this.state.merchant) this.checkStep();
    this.render();
  }
  checkStep() {
    const s = this.step;
    if (s.inCity && !this.win.isOpen) this.goTo('entrar');
    else if (s.goal && this.data.step > this.stepIndex('aceptar') && !this.goalActive() && s.id !== 'entregar') this.goTo('fin');
    else if (s.done && s.done(this)) this.next();
    else if (s.id === 'aceptar') this.makeGoal(); // por si el encargo caducó
  }
  stepIndex(id) {
    return STEPS.findIndex(s => s.id === id);
  }
  checkTips() {
    if (this.tip) return;
    const tip = TIPS.find(x => !this.data.tips.includes(x.id) && x.when(this));
    if (!tip) return;
    this.tip = tip;
    this.data.tips.push(tip.id);
    TRACE.add('tutorial', `consejo ${tip.id}`);
    this.save();
  }
  click(t) {
    const b = t.closest('[data-act]');
    if (!b) return;
    const act = /** @type {HTMLElement} */ (b).dataset.act;
    if (act === 'skip') this.askSkip();
    else if (act === 'tip') this.tip = null;
    else if (act === 'next') this.next();
    this.key = '';
    this.render();
  }
  // «Saltar tutorial»: el primer toque pregunta «¿Seguro?», el segundo lo quita
  askSkip() {
    const now = performance.now();
    if (now - this.skipAsk < Tutorial.SKIP_MS) this.skip();
    else this.skipAsk = now;
  }

  // ---------------------------------------------------------------- ayudas para los pasos
  get win() {
    return this.ui.cityWin;
  }
  get coins() {
    return Math.round(this.state.money).toLocaleString('es-ES');
  }
  get goal() {
    return this.data.goal;
  }
  get goodName() {
    return Goods.name(this.goal.good).toLowerCase();
  }
  get portName() {
    return this.ship.port ? this.ship.port.name : '';
  }
  cityName(id) {
    return this.state.cityName(id);
  }
  goodNames(ids) {
    return ids.map(id => Goods.name(id).toLowerCase());
  }
  docked(cityId = null) {
    return this.ship.mode === 'docked' && !!this.ship.port && (!cityId || this.ship.port.id === cityId);
  }
  // navegando cerca del puerto de esa ciudad (donde sale «Atracar»)
  near(cityId) {
    const c = this.ship.mode === 'sail' ? this.ui.land.portNear(this.ship.x, this.ship.y) : null;
    return !!c && c.id === cityId;
  }
  shown(sel) {
    return shownEl(document.querySelector(sel));
  }
  // el primer encargo: lo que necesita la ciudad donde estás (o Tiro) y produce la más cercana
  makeGoal() {
    if (this.goal && this.goal.accepted) return;
    const s = this.state,
      here = s.cityById((this.ship.port && this.ship.port.id) || 'tiro');
    const best = here ? this.nearestSource(here) : null;
    if (!best) {
      this.data.goal = null;
      return;
    }
    const id = s.tutorialOffer(here.id, best.good, Tutorial.QTY);
    const m = { id, type: 'deliver', good: best.good, qty: Tutorial.QTY, to: here.id };
    this.data.goal = {
      id,
      good: best.good,
      qty: Tutorial.QTY,
      from: best.city.id,
      to: here.id,
      km: Math.round(best.km),
      dir: best.city.port[1] < here.port[1] ? 'norte' : 'sur',
      text: Missions.text(m, x => s.cityName(x)),
      accepted: false,
    };
    this.save();
  }
  nearestSource(here) {
    let best = null;
    for (const good of here.needs)
      for (const c of this.state.cities) {
        const km = c !== here && c.port && c.produce.includes(good) ? Missions.km(here, c) : Infinity;
        if (km < (best ? best.km : Infinity)) best = { good, city: c, km };
      }
    return best;
  }
  goalActive() {
    return !!this.goal && this.state.active.some(m => m.id === this.goal.id);
  }
  goalAccepted() {
    if (!this.goalActive()) return false;
    this.goal.accepted = true;
    return true;
  }
  goalDone() {
    return !!this.goal && this.state.log.some(l => l.text.startsWith('Misión cumplida: ' + this.goal.text));
  }
  get goalMissing() {
    const m = this.state.active.find(x => x.id === this.goal.id);
    return m ? this.state.missing(m) : 0;
  }
  // el encargo en la pestaña Misiones (o la pestaña, si estás en otra)
  offerRow() {
    if (this.win.tabId !== 'misiones') return '#cityWin .tabs [data-tab="misiones"]';
    const b = document.querySelector(`#cityWin [data-act="accept"][data-id="${this.goal.id}"]`);
    return b ? b.closest('.row') || b : null;
  }
  // dónde comprar: «Entrar», la pestaña Mercado o la fila de la mercancía
  buySel() {
    if (!this.docked(this.goal.from)) return null;
    if (!this.win.isOpen) return '#enterCity';
    if (this.win.tabId !== 'mercado') return '#cityWin .tabs [data-tab="mercado"]';
    return `#cityWin .row[data-good="${this.goal.good}"]`;
  }
  deliverSel() {
    if (!this.win.isOpen) return '#enterCity';
    if (this.win.tabId !== 'misiones') return '#cityWin .tabs [data-tab="misiones"]';
    const b = document.querySelector(`#cityWin [data-act="deliver"][data-id="${this.goal.id}"]`);
    return b ? b.closest('.row') || b : null;
  }

  // ---------------------------------------------------------------- dibujo
  // lo que se ve ahora: un consejo, un paso del tutorial o nada
  current() {
    if (!this.state.merchant) return null; // antes, la pantalla de inicio (ui/intro.js)
    if (this.tip) return { item: this.tip, tip: true };
    return this.running ? { item: this.step, tip: false } : null;
  }
  render() {
    const cur = this.current();
    this.el.classList.toggle('on', !!cur);
    if (!cur) return;
    const { item, tip } = cur;
    const target = this.target(item);
    const hint = tip || !!valueOf(item.hint, this), // sin oscurecer (navegando)
      dim = item.dim && !target;
    this.el.className = `on${dim ? ' dim' : ''}${hint ? ' hint' : ''}`;
    this.fillCard(item, tip);
    this.placeHole(target);
    this.placeCard(target, { center: dim, hint });
  }
  target(item) {
    const sel = valueOf(item.sel, this);
    if (!sel) return null;
    return shownEl(typeof sel === 'string' ? document.querySelector(sel) : sel);
  }
  fillCard(item, tip) {
    const title = valueOf(item.title, this),
      text = valueOf(item.text, this);
    const asking = performance.now() - this.skipAsk < Tutorial.SKIP_MS;
    const key = [item.id, tip, title, text, asking].join('|');
    if (key === this.key) return;
    this.key = key;
    const last = !tip && this.data.step === STEPS.length - 1, // al final no hay nada que saltar
      skip = last ? '' : `<button class="skip" data-act="skip">${asking ? '¿Seguro? Toca otra vez' : 'Saltar tutorial'}</button>`;
    let main;
    if (tip) main = '<button class="next" data-act="tip">Entendido</button>';
    else if (item.next) main = `<button class="next" data-act="next">${item.next === true ? 'Siguiente' : item.next}</button>`;
    else main = '<span class="wait">Hazlo para seguir</span>';
    // sin encargo posible (ya decidido), sus pasos no cuentan
    const counts = s => !s.goal || !!this.goal || this.data.step < this.stepIndex('aceptar');
    const n = STEPS.filter(counts).length,
      i = STEPS.slice(0, this.data.step + 1).filter(counts).length;
    this.card.innerHTML =
      `<small>${tip ? 'Consejo' : `Paso ${i} de ${n}`}</small><h3>${escapeHTML(title)}</h3><p>${escapeHTML(text)}</p>` +
      `<div class="bt">${skip}${main}</div>`;
  }
  placeHole(target) {
    if (!target) {
      this.hole.style.display = 'none';
      return;
    }
    const r = target.getBoundingClientRect(),
      m = 5;
    Object.assign(this.hole.style, {
      display: 'block',
      left: r.left - m + 'px',
      top: r.top - m + 'px',
      width: r.width + 2 * m + 'px',
      height: r.height + 2 * m + 'px',
    });
  }
  // la tarjeta, donde no tape lo iluminado: debajo, encima, a la derecha o a la izquierda;
  // navegando (hint), pequeña y lejos del barco (que va en el centro de la pantalla)
  placeCard(target, { center, hint }) {
    const W = innerWidth,
      H = innerHeight,
      c = this.card,
      w = c.offsetWidth,
      h = c.offsetHeight;
    let x = (W - w) / 2,
      y = (H - h) / 2;
    if (hint) y = this.hintY(target, h);
    else if (target) [x, y] = this.besideOf(target.getBoundingClientRect(), w, h);
    else if (!center) y = H - h - 78; // encima de los botones de abajo
    c.style.left = Math.round(Math.max(8, Math.min(W - w - 8, x))) + 'px';
    c.style.top = Math.round(Math.max(8, Math.min(H - h - 8, y))) + 'px';
  }
  // navegando: arriba en el centro, entre la brújula y el minimapa; si ahí está el aviso del
  // puerto, abajo, encima de los botones (o de lo iluminado, que es «Atracar»)
  hintY(target, h) {
    const toast = document.getElementById('toast');
    if (!toast || !toast.classList.contains('on')) return 8;
    const bottom = target ? target.getBoundingClientRect().top : innerHeight - 70;
    return bottom - h - 8;
  }
  besideOf(r, w, h) {
    const G = Tutorial.GAP,
      W = innerWidth,
      H = innerHeight,
      cx = r.left + r.width / 2 - w / 2,
      cy = r.top + r.height / 2 - h / 2;
    const tries = [
      [cx, r.bottom + G],
      [cx, r.top - G - h],
      [r.right + G, cy],
      [r.left - G - w, cy],
    ];
    const fits = ([x, y]) => {
      const X = Math.max(8, Math.min(W - w - 8, x)),
        Y = Math.max(8, Math.min(H - h - 8, y));
      const free = X + w <= r.left || X >= r.right || Y + h <= r.top || Y >= r.bottom;
      return y >= 8 && y + h <= H - 8 && x + w >= 8 && x <= W - 8 && free;
    };
    // si no cabe al lado, en la mitad de la pantalla más lejos de lo iluminado
    return tries.find(fits) || [(W - w) / 2, r.top + r.height / 2 > H / 2 ? 8 : H - h - 8];
  }
}
