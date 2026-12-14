// Iconos dibujados (SVG) de los botones grandes (remar, vela izada / arriada, atracar y zarpar) y
// del aviso del puerto (ancla clásica).
// Sin emojis, para que se vean igual en todos los Android. Usan currentColor (el color del texto).
// Los usa ui/hud.js.
const C = 'currentColor',
  D = '#2a3a48';
const svg = body => `<svg class="bi" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
// noray (bolardo del muelle) y el suelo del muelle, para atracar y zarpar
const POST = `<rect x="10" y="13" width="12" height="13" rx="2" fill="${C}"/><rect x="7" y="9" width="18" height="5" rx="2.5" fill="${C}"/>`;
const GROUND = `<line x1="4" y1="29" x2="28" y2="29" stroke="${C}" stroke-width="2"/>`;

export const BUTTON_ICONS = {
  // lira (música encendida) y lira tachada (apagada)
  lira: svg(
    `<path d="M9 6 Q6 14 10 22 L22 22 Q26 14 23 6" fill="none" stroke="${C}" stroke-width="2.4" stroke-linecap="round"/><line x1="8" y1="10" x2="24" y2="10" stroke="${C}" stroke-width="2.2"/><path d="M12 10 V22 M16 10 V22 M20 10 V22" stroke="${C}" stroke-width="1.2"/><rect x="9" y="22" width="14" height="4" rx="1.5" fill="${C}"/>`,
  ),
  liraOff: svg(
    `<path d="M9 6 Q6 14 10 22 L22 22 Q26 14 23 6" fill="none" stroke="${C}" stroke-width="2.4" stroke-linecap="round" opacity=".55"/><line x1="8" y1="10" x2="24" y2="10" stroke="${C}" stroke-width="2.2" opacity=".55"/><rect x="9" y="22" width="14" height="4" rx="1.5" fill="${C}" opacity=".55"/><line x1="5" y1="27" x2="27" y2="5" stroke="#e0705a" stroke-width="3" stroke-linecap="round"/>`,
  ),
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
  // A2: noray (bolardo del muelle) con el cabo enrollado: atracar
  atracar: svg(
    `<g stroke-linecap="round">${POST}<path d="M9.5 17 Q16 21 22.5 17 M9.5 21 Q16 25 22.5 21" fill="none" stroke="${D}" stroke-width="1.6"/><path d="M10 19 Q4 18 1.5 12" fill="none" stroke="${C}" stroke-width="2"/>${GROUND}</g>`,
  ),
  // Z-B: el cabo se desenrolla del noray hacia fuera: zarpar
  zarpar: svg(
    `<g stroke-linecap="round" stroke-linejoin="round">${POST}<path d="M9.5 21 Q16 25 22.5 21" fill="none" stroke="${D}" stroke-width="1.6"/><path d="M22.5 17 Q27 15 28 10 Q29 5 31 3" fill="none" stroke="${C}" stroke-width="2" stroke-dasharray="3 2"/><path d="M27 2.5 L31 3 L30.5 7" fill="none" stroke="${C}" stroke-width="1.8"/>${GROUND}</g>`,
  ),
  // A1: ancla clásica con cepo (aviso «Puerto de …»)
  // casco con grietas (barra de vida del barco)
  casco: svg(
    `<path d="M3 15 Q16 21 29 15 L27 21 Q16 26 5 21 Z" fill="${C}"/><path d="M8 17 L12 21 M15 18 L13 23 M21 17 L23 22" stroke="#7e3b28" stroke-width="1.6" stroke-linecap="round" fill="none"/><line x1="16" y1="4" x2="16" y2="17" stroke="${C}" stroke-width="2"/>`,
  ),
  puerto: svg(
    `<g fill="none" stroke="${C}" stroke-linecap="round" stroke-width="2.4"><circle cx="16" cy="4.2" r="2.3" stroke-width="1.8"/><line x1="16" y1="6.5" x2="16" y2="27.5"/><line x1="8" y1="10" x2="24" y2="10" stroke-width="3"/><path d="M5.5 18.5 Q6.5 27.5 16 27.5 Q25.5 27.5 26.5 18.5"/></g><path d="M5.5 15.5 L2.5 21 L8.5 20 Z M26.5 15.5 L29.5 21 L23.5 20 Z" fill="${C}"/>`,
  ),
};

// botón con icono y texto: el texto va en <span> (en pantallas estrechas el de Remar se oculta)
export const iconLabel = (icon, text) => `${BUTTON_ICONS[icon]}<span>${text}</span>`;
