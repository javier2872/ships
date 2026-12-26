// «Tu partida» en Ajustes (ui/profile_panel.js): exportarla como texto e importarla en otro móvil o
// tras reinstalar el juego. Antes de cargar una, dice qué trae y qué partida sustituye.
import { PREFS, readJSON, writeJSON } from '../core/prefs.js';
import { copyText } from '../core/clipboard.js';
import { exportCode, readCode, summary } from '../game/save_code.js';
import { escapeHTML } from './format.js';

const ERRORS = {
  empty: '',
  format: 'Esto no es una partida exportada de este juego.',
  cut: 'La partida está incompleta: vuelve a copiarla entera.',
};
const coins = n => `${Math.floor(n).toLocaleString('es-ES')} monedas`;
const ships = n => `${n} ${n === 1 ? 'barco' : 'barcos'}`;

export class SavePanel {
  // repaint(): vuelve a pintar Ajustes; reload(): abre el juego de nuevo, con la partida cargada
  constructor(state, { repaint, reload = () => location.reload() }) {
    /** @type {any} GameState con los métodos de sus mixins */
    this.state = state;
    this.repaint = repaint;
    this.reload = reload;
    this.importing = false; // ¿se está importando? (cuadro para pegarla)
    this.note = '';
    this.shown = ''; // la partida en un cuadro de texto, si no se pudo copiar
    /** @type {any} la partida pegada, si vale (readCode) */
    this.read = null;
  }
  // en Ajustes: exportar e importar
  view() {
    return `<h3>Tu partida</h3>
      <p class="none">Guárdala antes de cambiar de móvil o de desinstalar el juego.</p>
      <div class="kv saveBtns"><button class="setBtn" data-act="saveExport">Exportar partida</button> <button class="setBtn" data-act="saveImport">Importar partida</button></div>
      ${this.note ? `<p class="none saveNote">${this.note}</p>` : ''}
      ${this.shown ? `<textarea class="traceBox saveBox" readonly>${escapeHTML(this.shown)}</textarea>` : ''}`;
  }
  // en lugar de Ajustes, mientras se importa. No se repinta: borraría lo pegado (ProfilePanel.update)
  importView() {
    return `<h3>Importar partida</h3>
      <p class="none">Pega aquí la partida que exportaste.</p>
      <textarea class="traceBox importBox" aria-label="Partida exportada" autocomplete="off" spellcheck="false"></textarea>
      <div class="importInfo"></div>
      <div class="kv saveBtns"><button class="setBtn" data-act="saveLoad" disabled>Cargar esta</button> <button class="setBtn" data-act="saveCancel">Cancelar</button></div>`;
  }
  // al pegar o escribir en el cuadro (el: el panel)
  typed(el) {
    const box = el.querySelector('.importBox');
    if (!box) return;
    const r = readCode(box.value);
    this.read = r.error ? null : r;
    el.querySelector('.importInfo').innerHTML = this.info(r);
    el.querySelector('[data-act="saveLoad"]').disabled = !this.read;
  }
  info(r) {
    if (r.error) return ERRORS[r.error] ? `<p class="none importError">${ERRORS[r.error]}</p>` : '';
    const s = this.state,
      its = summary(r.save, s.cities, s.t),
      when = r.when === null ? '' : `Exportada el ${new Date(r.when).toLocaleDateString('es-ES')} · `;
    return `<div class="m"><b>Partida válida</b><small>${when}${coins(its.money)} · ${ships(its.ships)}</small></div>
      <p class="none">Sustituye a la partida de ahora: ${coins(s.money)}, ${ships(s.fleet.length)}.</p>`;
  }
  // un botón de este panel → true si era uno de ellos
  act(t) {
    const b = t.closest('[data-act]'),
      ACTS = {
        saveExport: () => this.export(),
        saveImport: () => this.open(true),
        saveCancel: () => this.open(false),
        saveLoad: () => this.load(),
      };
    if (!b || !Object.hasOwn(ACTS, b.dataset.act)) return false;
    ACTS[b.dataset.act]();
    return true;
  }
  open(importing) {
    this.importing = importing;
    this.read = null;
    this.note = this.shown = '';
    this.repaint();
  }
  async export() {
    const code = exportCode(this.state),
      ok = await copyText(code);
    this.note = ok
      ? 'Copiada. Pégala en una nota o mándatela a ti mismo.'
      : 'No se ha podido copiar: mantén el dedo en el texto de abajo y cópialo entero.';
    this.shown = ok ? '' : code;
    this.repaint();
  }
  load() {
    if (!this.read) return;
    if (!this.state.replaceSave(this.read.save)) {
      this.open(false);
      this.note = 'No se ha podido guardar en este móvil: la partida de ahora sigue igual.';
      this.repaint();
      return;
    }
    // el tutorial a medias era de la partida de antes
    const tut = readJSON(PREFS.tutorial, null);
    if (tut && tut.status === 'run') writeJSON(PREFS.tutorial, { ...tut, status: 'done' });
    this.reload();
  }
}
