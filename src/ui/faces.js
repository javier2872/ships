// Caras de los marineros y capitanes (SVG pequeño): cada uno con su piel, pelo y barba,
// sacados de su número `look` (los capitanes, con gorro púrpura), y el gesto y el color del aro según su ánimo (game/crew.js).
// Las usa la pestaña Tripulación (ui/city_window/crew_tab.js).

export const MOOD_COLOR = {
  contento: 'rgb(95,112,52)', // oliva
  tranquilo: 'rgb(128,128,70)',
  triste: 'rgb(154,122,62)', // bronce
  furioso: 'rgb(154,51,36)', // óxido rojizo
};
const MOUTH = {
  contento: 'M10 19 Q16 25 22 19',
  tranquilo: 'M11 21 L21 21',
  triste: 'M10 23 Q16 18 22 23',
  furioso: 'M10 24 Q16 18 22 24',
};
const SKIN = ['#e0b386', '#d9a877', '#c18a5a', '#a87148'];
const HAIR = ['#3a2416', '#1f140c', '#5a3a1e', '#6b5a48'];

// look (entero) → rasgos
function traits(look) {
  const pick = (n, k) => Math.floor(look / k) % n;
  return { skin: SKIN[pick(4, 1)], hair: HAIR[pick(4, 4)], top: 2 + pick(4, 16) * 1.5, beard: pick(3, 64) };
}

// cara en SVG de `size` px. mood: contento, tranquilo, triste o furioso; hat: gorro púrpura (capitanes)
export function faceSVG(look, mood, size = 30, hat = false) {
  const t = traits(look);
  const brows =
    mood === 'furioso'
      ? '<path d="M8 10 L14 13 M24 10 L18 13" stroke="#2a1a10" stroke-width="2.2" stroke-linecap="round"/>'
      : mood === 'triste'
        ? '<path d="M9 12 L14 10 M23 12 L18 10" stroke="#2a1a10" stroke-width="1.8" stroke-linecap="round"/>'
        : '';
  const tear = mood === 'triste' ? '<path d="M22 16 q1.5 3 0 4 q-1.5 -1 0 -4" fill="#7fb7d6"/>' : '';
  const beard = [
    '',
    `<path d="M8 20 Q16 32 24 20 Q16 26 8 20" fill="${t.hair}"/>`,
    `<path d="M7 18 Q16 36 25 18 Q16 27 7 18" fill="${t.hair}"/>`,
  ][t.beard];
  const hair = hat
    ? '<path d="M6 14 Q16 -4 26 14 Q16 10 6 14" fill="#7b2d8e"/><path d="M6 14 Q16 10 26 14" stroke="#e9c46a" stroke-width="1.4" fill="none"/>'
    : `<path d="M5.5 14 Q16 ${t.top} 26.5 14 Q16 8 5.5 14" fill="${t.hair}"/>`;
  return `<svg class="face" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true"><circle cx="16" cy="16" r="14.5" fill="${MOOD_COLOR[mood]}"/><circle cx="16" cy="17" r="11" fill="${t.skin}"/>${hair}${beard}${brows}<circle cx="12" cy="15" r="1.6" fill="#2a1a10"/><circle cx="20" cy="15" r="1.6" fill="#2a1a10"/>${tear}<path d="${MOUTH[mood]}" stroke="#2a1a10" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
}
