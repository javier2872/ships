// La voz de los personajes: lee en voz alta, en español, lo que dicen los marineros, el viejo de la
// taberna, el vigía, el prestamista… (las frases entre «»). Usa la voz que trae el navegador o el
// móvil (Web Speech, speechSynthesis), grave y algo lenta para que suene a marinero, con un tono un
// poco distinto para cada personaje. Se calla con el botón de la lira (Music.enabled) y con el juego
// en segundo plano. Si no hay voz en ese navegador, no pasa nada.
const PITCH = [0.5, 0.82]; // de grave a menos grave (1 = normal)
const RATE = [0.86, 0.98]; // algo lenta
const REPEAT_MS = 8000; // la misma frase no se repite antes de este tiempo
const MALE = /jorge|pablo|diego|carlos|juan|enrique|alvaro|raul|miguel|male|hombre/i;

// un número 0..1 fijo para cada personaje (su tono y su ritmo)
const hash01 = s => ([...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 100003, 7) % 1000) / 1000;
// las frases entre «» de un texto (sin las comillas); si no hay, nada
export function quotesOf(text) {
  return (String(text).match(/«([^«»]+)»/g) || []).map(q => q.slice(1, -1).trim()).filter(Boolean);
}

export class Voice {
  constructor(music) {
    this.music = music; // para saber si el sonido está encendido
    this.spoken = []; // lo último que se ha dicho (para las pruebas)
    this.last = { text: '', t: 0 };
    /** @type {any} */
    this.voice = null;
  }
  get synth() {
    try {
      return typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null;
    } catch {
      return null;
    }
  }
  // la voz en español (mejor de hombre, si el nombre lo dice)
  pickVoice() {
    const all = this.synth ? this.synth.getVoices() : [];
    const es = all.filter(v => /^es/i.test(v.lang));
    return es.find(v => MALE.test(v.name)) || es.find(v => /es-ES/i.test(v.lang)) || es[0] || null;
  }
  // dice un texto con la voz del personaje `who` (su nombre: cada uno con su tono)
  say(text, who = '') {
    const clean = String(text)
      .replace(/<[^>]*>/g, '')
      .replace(/[«»]/g, '')
      .trim();
    const synth = this.synth;
    if (!clean || !this.music.enabled || this.music.hidden) return false;
    if (clean === this.last.text && Date.now() - this.last.t < REPEAT_MS) return false;
    this.last = { text: clean, t: Date.now() };
    this.spoken.push({ text: clean, who });
    if (this.spoken.length > 20) this.spoken.shift();
    if (!synth) return false;
    const u = new SpeechSynthesisUtterance(clean),
      k = hash01(who);
    u.lang = 'es-ES';
    this.voice = this.voice || this.pickVoice();
    if (this.voice) u.voice = this.voice;
    u.pitch = PITCH[0] + (PITCH[1] - PITCH[0]) * k;
    u.rate = RATE[0] + (RATE[1] - RATE[0]) * (1 - k);
    synth.cancel(); // lo nuevo corta lo anterior
    synth.speak(u);
    return true;
  }
  // dice las frases entre «» de un texto (los avisos y las respuestas de los personajes)
  sayQuotes(text, who = '') {
    const q = quotesOf(text);
    return q.length ? this.say(q.join(' … '), who) : false;
  }
  stop() {
    if (this.synth) this.synth.cancel();
  }
}
