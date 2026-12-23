// Registro de lo que pasa en la partida (pedido por Javier, 2026-12-23): los últimos MAX sucesos con
// su hora (botones que tocas, acciones de la partida con lo que pediste y lo que salió, cambios del
// barco…). Se guarda en el móvil (PREFS.trace) y se copia desde Ajustes para pegárselo a Claude
// cuando algo falla. Solo en el navegador: en las pruebas sin navegador (node) no apunta nada.
import { PREFS, readJSON, writeJSON } from './prefs.js';

const MAX = 500; // sucesos que se guardan (los más viejos se van)
const SAVE_MS = 2000; // se guarda como mucho cada 2 s (y al salir del juego)
const ARG_MAX = 120; // letras de cada dato apuntado

// un dato, corto y legible (los objetos grandes, resumidos)
export function brief(v) {
  if (v === undefined) return '';
  if (v === null || typeof v !== 'object') return String(v);
  let s;
  try {
    s = JSON.stringify(v);
  } catch {
    s = '[objeto]';
  }
  return s.length > ARG_MAX ? s.slice(0, ARG_MAX) + '…' : s;
}

export const TRACE = {
  on: typeof window !== 'undefined',
  lines: /** @type {string[]} */ ([]),
  dirty: false,
  savedAt: 0,
  // apunta «hh:mm:ss tipo: texto»
  add(kind, text) {
    if (!this.on) return;
    if (!this.lines.length) this.load();
    const d = new Date();
    const hh = [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
    this.lines.push(`${hh} ${kind}: ${text}`);
    if (this.lines.length > MAX) this.lines.splice(0, this.lines.length - MAX);
    this.dirty = true;
    if (Date.now() - this.savedAt > SAVE_MS) this.save();
  },
  load() {
    const v = readJSON(PREFS.trace, null);
    if (v && Array.isArray(v.lines) && !this.lines.length) this.lines = v.lines.filter(l => typeof l === 'string').slice(-MAX);
  },
  save() {
    if (!this.on || !this.dirty) return;
    writeJSON(PREFS.trace, { lines: this.lines });
    this.dirty = false;
    this.savedAt = Date.now();
  },
  text() {
    if (!this.lines.length) this.load();
    return this.lines.join('\n');
  },
  clear() {
    this.lines = [];
    this.dirty = true;
    this.save();
  },
};

if (TRACE.on) {
  addEventListener('pagehide', () => TRACE.save());
  addEventListener('visibilitychange', () => TRACE.save());
}

// envuelve los métodos names de proto para apuntar cada llamada (solo la de fuera: lo que una
// acción hace por dentro no se repite) con sus datos, lo que devolvió y cómo quedó la partida (ctx)
export function traceMethods(proto, names, ctx) {
  const deep = { n: 0 }; // > 0: dentro de otra acción apuntada
  for (const name of names) {
    const fn = proto[name];
    if (typeof fn === 'function') proto[name] = tracedMethod(name, fn, deep, ctx);
  }
}
function tracedMethod(name, fn, deep, ctx) {
  return function traced(...args) {
    if (!TRACE.on || deep.n) return fn.apply(this, args);
    deep.n++;
    try {
      const r = fn.apply(this, args);
      TRACE.add('partida', `${name}(${args.map(brief).join(', ')}) → ${brief(r)} · ${ctx(this)}`);
      return r;
    } finally {
      deep.n--;
    }
  };
}
