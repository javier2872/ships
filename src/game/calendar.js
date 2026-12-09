// Calendario de la partida: el día 1 es el 1 de enero del 900 a.C. (época de Hiram I de Tiro).
// Meses normales y años de 365 días; como son años antes de Cristo, el año baja: después del
// 31 de diciembre del 900 a.C. viene el 1 de enero del 899 a.C.
export const Calendar = {
  START_YEAR: 900,
  MONTHS: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  LENGTH: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],

  // día de la partida (1, 2, …) → { d, month, year }
  parts(day) {
    let n = Math.max(1, Math.floor(day)) - 1;
    const year = Calendar.START_YEAR - Math.floor(n / 365);
    n %= 365;
    let m = 0;
    while (n >= Calendar.LENGTH[m]) n -= Calendar.LENGTH[m++];
    return { d: n + 1, month: Calendar.MONTHS[m], year };
  },
  // «5 de enero de 900 a.C.» (sin el año: «5 de enero»)
  text(day, withYear = true) {
    const p = Calendar.parts(day);
    return `${p.d} de ${p.month}` + (withYear ? ` de ${p.year} a.C.` : '');
  },
};
