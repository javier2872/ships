// Ajustes pequeños que se recuerdan en el móvil (localStorage): sonido, panel de fps, sección del
// mapa, desplegable de avisos… Todo pasa por aquí para que un móvil sin almacenamiento (modo
// privado, almacenamiento lleno) no rompa el juego: si no se puede leer, se usa el valor por
// defecto; si no se puede guardar, simplemente no se recuerda. La partida va aparte (game/save.js).
export const PREFS = {
  sound: 'ships.musica', // '0' = sonido apagado
  fps: 'ships.fps', // '1' = panel de fps visible
  mapPanel: 'ships.mapa.panel', // { section, open }
  notices: 'ships.avisos.abierto', // '1' = desplegable de avisos abierto
  trace: 'ships.registro', // { lines }: registro de lo que pasa (core/trace.js)
  tutorial: 'ships.tutorial', // { status, step, goal, tips }: tutorial y consejos (ui/tutorial.js)
};

function store() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // algunos navegadores lanzan un error solo por mirarlo
  }
}

// texto guardado (o null)
export function readPref(key) {
  try {
    const s = store();
    return s ? s.getItem(key) : null;
  } catch {
    return null;
  }
}
export function writePref(key, value) {
  try {
    const s = store();
    if (s) s.setItem(key, value);
  } catch {
    // sin almacenamiento: no se recuerda
  }
}
// sí / no (se guarda '1' / '0')
export const readFlag = (key, dflt = false) => {
  const v = readPref(key);
  return v === null ? dflt : v === '1';
};
export const writeFlag = (key, on) => writePref(key, on ? '1' : '0');
// un objeto en JSON (o el de por defecto si no hay o está dañado)
export function readJSON(key, dflt) {
  try {
    const v = JSON.parse(readPref(key) || 'null');
    return v && typeof v === 'object' ? v : dflt;
  } catch {
    return dflt;
  }
}
export const writeJSON = (key, value) => writePref(key, JSON.stringify(value));
