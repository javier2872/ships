// Iconos dibujados (SVG) de los botones grandes: remar, vela izada / arriada, atracar y zarpar.
// Sin emojis, para que se vean igual en todos los Android. Usan currentColor (el color del texto).
// Los usa ui/hud.js.
const C = 'currentColor',
  D = '#2a3a48';
const svg = body => `<svg class="bi" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
// casco del hippos: casco curvo con la cabeza de caballo en la roda
const HULL = `<path d="M4 15 Q16 21 28 15 L26.5 19 Q16 23.5 5.5 19 Z" fill="${C}"/><path d="M4 15 q-1.2 -4 1 -6" fill="none" stroke="${C}" stroke-width="1.8" stroke-linecap="round"/><circle cx="5.2" cy="8.4" r="1.6" fill="${C}"/>`;

export const BUTTON_ICONS = {
  // R3: casco de hippos con los remos en el agua
  remar: svg(
    `<g fill="${C}" stroke="${C}" stroke-linecap="round"><path d="M3 13 Q16 19 29 13 L27 17 Q16 22 5 17 Z" stroke-width="1"/><path d="M3 13 q-1 -4 1 -6" fill="none" stroke-width="1.8"/><circle cx="4.6" cy="6.4" r="1.6"/><line x1="9" y1="18" x2="6" y2="27" stroke-width="1.6"/><line x1="14" y1="19" x2="11" y2="28" stroke-width="1.6"/><line x1="19" y1="19" x2="16" y2="28" stroke-width="1.6"/><line x1="24" y1="18" x2="21" y2="27" stroke-width="1.6"/><path d="M2 30 q3 -1.6 6 0 t6 0 t6 0 t6 0 t6 0" fill="none" stroke-width="1.3"/></g>`,
  ),
  // V1: vela cuadra fenicia izada (botón «Izar vela»)
  velaIzada: svg(
    `<g fill="${C}" stroke="${C}" stroke-linecap="round"><line x1="16" y1="2" x2="16" y2="27" stroke-width="2"/><line x1="4" y1="6" x2="28" y2="6" stroke-width="2.2"/><path d="M5.5 7 L26.5 7 Q28 15 25 21 L7 21 Q4 15 5.5 7 Z" stroke-width="0.8"/><path d="M9 8 V20 M13 8 V21 M19 8 V21 M23 8 V20" stroke="${D}" stroke-width="0.7" opacity=".5"/><path d="M5 27 Q16 31 27 27 L25 29.5 Q16 32 7 29.5 Z" stroke-width="0.8"/></g>`,
  ),
  // V2: vela recogida en la verga (botón «Arriar vela»)
  velaArriada: svg(
    `<g fill="${C}" stroke="${C}" stroke-linecap="round"><line x1="16" y1="2" x2="16" y2="27" stroke-width="2"/><rect x="4" y="5" width="24" height="4.5" rx="2.2" stroke-width="0.8"/><path d="M8 7.2 h0.01 M12 7.2 h0.01 M20 7.2 h0.01 M24 7.2 h0.01" stroke="${D}" stroke-width="1.6"/><path d="M5 27 Q16 31 27 27 L25 29.5 Q16 32 7 29.5 Z" stroke-width="0.8"/></g>`,
  ),
  // A2: ancla de piedra fenicia (piedra con agujero para el cabo)
  atracar: svg(
    `<g stroke-linecap="round"><path d="M16 1 C17 4 15 6 16 9" fill="none" stroke="${C}" stroke-width="1.8"/><path d="M11 9 L21 9 L26 29 L6 29 Z" fill="${C}" stroke="${C}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="16" cy="13" r="2.4" fill="${D}"/><circle cx="12" cy="24.5" r="1.7" fill="${D}"/><circle cx="20" cy="24.5" r="1.7" fill="${D}"/></g>`,
  ),
  // Z1: el casco con una flecha de salida
  zarpar: svg(
    `<g stroke-linecap="round" stroke-linejoin="round"><g transform="translate(-2,4)">${HULL}</g><path d="M17 7 H29 M24.5 2.5 L29 7 L24.5 11.5" fill="none" stroke="${C}" stroke-width="2.2"/><path d="M2 29 q3 -1.6 6 0 t6 0 t6 0 t6 0" fill="none" stroke="${C}" stroke-width="1.3"/></g>`,
  ),
};

// botón con icono y texto: el texto va en <span> (en pantallas estrechas el de Remar se oculta)
export const iconLabel = (icon, text) => `${BUTTON_ICONS[icon]}<span>${text}</span>`;
