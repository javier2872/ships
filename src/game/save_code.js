// La partida como texto, para llevarla a otro móvil o reinstalar el juego sin perderla (Ajustes:
// ui/save_panel.js). Formato: SHIPS1.<datos>.<suma>, con los datos en base64 (letras, números, - y _:
// ninguna aplicación de mensajes lo cambia) y una suma para notar si se ha copiado a medias. La suma no
// protege de quien quiera cambiarla: al abrirla, save.js la comprueba campo a campo, como siempre.
import { serialize, sanitize } from './save.js';

const PREFIX = 'SHIPS1';
const MAX = 2e6; // más largo no es una partida (una normal ocupa unos 10.000 caracteres)

// UTF-8 ↔ base64 sin signos raros
function toBase64(text) {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
function fromBase64(code) {
  const bin = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
}
// suma de comprobación (FNV-1a de 32 bits)
function checksum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

// la partida de ahora → texto (when: hora real, para enseñar cuándo se exportó)
export function exportCode(state, when = Date.now()) {
  const data = toBase64(JSON.stringify({ when, save: serialize(state) }));
  return `${PREFIX}.${data}.${checksum(data)}`;
}

const isSave = s => !!s && typeof s === 'object' && Array.isArray(s.fleet) && s.fleet.length > 0 && Number.isFinite(s.last);

// texto pegado → { when, save } o { error }: 'empty', 'format' (no es una partida) o 'cut' (incompleta)
export function readCode(text) {
  const code = String(text).replace(/\s+/g, ''); // algunas aplicaciones parten las líneas largas
  if (!code) return { error: 'empty' };
  if (!code.startsWith(`${PREFIX}.`) || code.length > MAX) return { error: 'format' };
  const [, data, sum] = code.split('.');
  if (!sum || checksum(data) !== sum) return { error: 'cut' };
  try {
    const { when, save } = JSON.parse(fromBase64(data));
    return isSave(save) ? { when: Number.isFinite(when) ? when : null, save } : { error: 'format' };
  } catch {
    return { error: 'format' };
  }
}

// lo que se enseña antes de cargarla, ya comprobada como al abrir el juego (con una copia: sanitize
// cambia algunos datos de las partidas de antes)
export function summary(save, cities, now) {
  const s = sanitize(JSON.parse(JSON.stringify(save)), cities, now);
  return { money: s.money, ships: s.fleet.length };
}
