// El compositor de la música: decide qué notas suenan en cada compás según el ambiente (mar,
// puerto o batalla). No hace ruido: devuelve una lista de notas que audio/music.js toca con Web
// Audio. Instrumentos de la época: aulós (flauta doble de lengüeta), lira y tof (pandero); y una lira
// grave para el bajo. Música alegre: escalas mayores y pentatónicas, acordes de tónica, cuarta y
// quinta, y melodías que se repiten (A A B A) para que se peguen.
import { Noise } from '../core/noise.js';

const MAJOR = [0, 2, 4, 5, 7, 9, 11],
  PENTA = [0, 2, 4, 7, 9],
  MIXO = [0, 2, 4, 5, 7, 9, 10],
  DORIAN = [0, 2, 3, 5, 7, 9, 10],
  MINOR = [0, 2, 3, 5, 7, 8, 10];

// las piezas de cada ambiente (se van turnando): tempo, escala de los acordes (chords) y de la
// melodía (melody), tónica (MIDI: 62 = re), acordes de cada compás de la frase (en semitonos: 0
// tónica, 5 cuarta, 7 quinta, 9 sexta, 10 séptima del modo), patrón del pandero (D = «dum» grave, t =
// «tek» agudo, . = nada; 8 corcheas por compás), y cuánto tocan la lira (rasgueo), el bajo y el
// aulós (0..1). Cada una tiene su nombre (para las pruebas y para saber qué suena)
export const PIECES = {
  sea: [
    {
      name: 'Viento a favor',
      bpm: 92,
      chords: MAJOR,
      melody: PENTA,
      root: 62,
      prog: [0, 5, 7, 0],
      drum: 'D...D.t.',
      lyre: 0.9,
      bass: 0.8,
      aulos: 0.7,
    },
    {
      name: 'Barcarola de Tiro',
      bpm: 84,
      chords: MAJOR,
      melody: PENTA,
      root: 67,
      prog: [0, 9, 5, 7],
      drum: 'D..tD..t',
      lyre: 0.7,
      bass: 0.7,
      aulos: 0.8,
    },
    {
      name: 'Canción de los remeros',
      bpm: 100,
      chords: MIXO,
      melody: MIXO,
      root: 62,
      prog: [0, 10, 5, 0],
      drum: 'D.t.D.t.',
      lyre: 0.8,
      bass: 1,
      aulos: 0.6,
    },
  ],
  port: [
    {
      name: 'Llegada al puerto',
      bpm: 116,
      chords: MAJOR,
      melody: MAJOR,
      root: 64,
      prog: [0, 5, 7, 0],
      drum: 'D.tDt.tt',
      lyre: 1,
      bass: 1,
      aulos: 0.9,
    },
    {
      name: 'Danza del muelle',
      bpm: 108,
      chords: MAJOR,
      melody: PENTA,
      root: 69,
      prog: [0, 7, 9, 5],
      drum: 'D.tD.tt.',
      lyre: 1,
      bass: 0.9,
      aulos: 0.8,
    },
  ],
  city: [
    {
      name: 'El mercado',
      bpm: 104,
      chords: MAJOR,
      melody: MAJOR,
      root: 65,
      prog: [0, 5, 0, 7],
      drum: 'D.t.D.tt',
      lyre: 1,
      bass: 0.9,
      aulos: 0.8,
    },
    {
      name: 'Calles de la ciudad',
      bpm: 112,
      chords: MIXO,
      melody: MIXO,
      root: 62,
      prog: [0, 10, 0, 7],
      drum: 'D.tDt.t.',
      lyre: 0.9,
      bass: 1,
      aulos: 0.9,
    },
  ],
  tavern: [
    {
      name: 'Canción de taberna',
      bpm: 132,
      chords: MAJOR,
      melody: MAJOR,
      root: 67,
      prog: [0, 7, 0, 7, 5, 0, 7, 0],
      drum: 'Dt.tDt.t',
      lyre: 1,
      bass: 1,
      aulos: 1,
    },
    {
      name: 'Los dados',
      bpm: 124,
      chords: DORIAN,
      melody: DORIAN,
      root: 64,
      prog: [0, 10, 0, 7],
      drum: 'D.tDD.tt',
      lyre: 1,
      bass: 1,
      aulos: 0.9,
    },
  ],
  battle: [
    {
      name: '¡A las armas!',
      bpm: 144,
      chords: DORIAN,
      melody: DORIAN,
      root: 62,
      prog: [0, 10, 5, 7],
      drum: 'DtDtD.tt',
      lyre: 0.7,
      bass: 1,
      aulos: 1,
    },
    {
      name: 'Al abordaje',
      bpm: 152,
      chords: MINOR,
      melody: MINOR,
      root: 69,
      prog: [0, 8, 10, 0],
      drum: 'DDtDDtDt',
      lyre: 0.6,
      bass: 1,
      aulos: 1,
    },
  ],
};
// la primera pieza de cada ambiente
export const MOODS = Object.fromEntries(Object.entries(PIECES).map(([k, v]) => [k, v[0]]));
// una pieza (ambiente y número; si no existe, la primera)
export const pieceOf = (mood, piece = 0) => {
  const list = PIECES[mood] || PIECES.sea;
  return list[((piece % list.length) + list.length) % list.length];
};
export const BEATS = 4; // tiempos por compás
const STEPS = 8; // corcheas por compás

// frecuencia de una nota MIDI
export const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
// nota MIDI del grado deg de una escala (grados negativos o mayores que su largo cambian de octava)
export function degreeOf(scale, root, deg) {
  const oct = Math.floor(deg / scale.length),
    i = ((deg % scale.length) + scale.length) % scale.length;
  return root + 12 * oct + scale[i];
}
// grado de la melodía (lo usan las pruebas)
export const degree = (mood, deg, piece = 0) => degreeOf(pieceOf(mood, piece).melody, pieceOf(mood, piece).root, deg);

// las tres notas del acorde del compás n (tríada dentro de la escala de los acordes)
export const chord = (mood, n, piece = 0) => chordOf(pieceOf(mood, piece), n);
function chordOf(M, n) {
  const off = M.prog[n % M.prog.length],
    i = Math.max(0, M.chords.indexOf(off % 12));
  return [0, 2, 4].map(k => degreeOf(M.chords, M.root, i + k));
}

// las notas del compás n en el ambiente mood: [{ inst: 'lyre'|'bass'|'aulos'|'dum'|'tek', step
// (0..7), len (en corcheas), midi, vel (0..1) }]. Con la misma semilla, la misma música
export function bar(mood, n, seed = 1, piece = 0) {
  const M = pieceOf(mood, piece),
    key = mood + piece, // cada pieza, su melodía
    r = Noise.rng(seed * 7919 + n * 104729 + key.length * 31 + piece),
    notes = [];
  drums(M, r, notes);
  strum(M, n, r, notes, mood);
  melody(key, M, n, seed, notes);
  return notes;
}
function drums(M, r, notes) {
  for (let i = 0; i < STEPS; i++) {
    const c = M.drum[i];
    if (c === 'D') notes.push({ inst: 'dum', step: i, len: 1, midi: 0, vel: i === 0 ? 1 : 0.8 });
    else if (c === 't') notes.push({ inst: 'tek', step: i, len: 1, midi: 0, vel: 0.55 + 0.3 * r() });
  }
}
// la lira rasguea el acorde en los tiempos fuertes y puntea en los débiles; el bajo, la nota del
// acorde en el 1 y el 3 (y saltando a la quinta en el puerto y la batalla)
function strum(M, n, r, notes, mood) {
  const [a, b, c] = chordOf(M, n);
  for (let i = 0; i < STEPS; i += 2) {
    if (i % 4 === 0) [a, b, c].forEach((m, k) => notes.push({ inst: 'lyre', step: i, len: 3, midi: m, vel: 0.55 + 0.1 * k, k }));
    else if (r() < M.lyre)
      notes.push({ inst: 'lyre', step: i + (r() < 0.5 ? 0 : 1), len: 2, midi: [b, c][Math.floor(r() * 2)] + 12, vel: 0.45 });
  }
  if (r() < M.bass) {
    notes.push({ inst: 'bass', step: 0, len: 3, midi: a - 12, vel: 0.9 });
    notes.push({ inst: 'bass', step: 4, len: 3, midi: (mood === 'sea' ? a : c) - 12, vel: 0.75 });
  }
}
// el motivo de una frase: 8 corcheas de grados de la melodía (null = silencio), con semilla. Empieza
// y acaba en notas del acorde y se mueve por pasos (como una canción)
export function motif(key, phrase, seed = 1) {
  const r = Noise.rng(seed * 31 + phrase * 977 + ([...key].reduce((h, c) => h * 7 + c.charCodeAt(0), 3) % 100003)),
    out = [];
  let deg = [2, 4, 0][Math.floor(r() * 3)];
  for (let i = 0; i < STEPS; i++) {
    if (i > 0 && r() < 0.22) {
      out.push(null); // un silencio (o la nota anterior que se alarga)
      continue;
    }
    out.push(deg);
    deg = Math.max(0, Math.min(9, deg + [-1, -1, 1, 1, 2, -2, 0][Math.floor(r() * 7)]));
  }
  return out;
}
// la melodía del aulós: frases de 4 compases A A B A (B, el mismo motivo un poco más agudo) que
// acaban en la tónica. En el mar descansa la mitad de las frases
function melody(key, M, n, seed, notes) {
  const phrase = Math.floor(n / 4),
    pos = n % 4;
  if (Noise.rng(seed + phrase * 7)() > M.aulos) return;
  const m = motif(key, phrase, seed),
    shift = pos === 2 ? 2 : 0;
  for (let i = 0; i < STEPS; i++) {
    if (m[i] === null) continue;
    let len = 1;
    while (i + len < STEPS && m[i + len] === null) len++;
    const last = pos === 3 && i + len >= STEPS; // la última nota de la frase: la tónica
    notes.push({ inst: 'aulos', step: i, len, midi: degreeOf(M.melody, M.root + 12, last ? 0 : m[i] + shift), vel: i % 2 ? 0.7 : 0.85 });
  }
}
// segundos que dura un compás
export const barSeconds = (mood, piece = 0) => (BEATS * 60) / pieceOf(mood, piece).bpm;
// segundos que dura una corchea
export const stepSeconds = (mood, piece = 0) => barSeconds(mood, piece) / STEPS;
