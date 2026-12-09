// Añade a una clase los métodos (y getters) de varios objetos. Sirve para repartir una clase
// grande en ficheros por temas (Land en world/land/, GameState en game/). A diferencia de
// Object.assign, copia los getters como getters (no su valor en ese momento).
export function mixin(cls, ...parts) {
  for (const p of parts) Object.defineProperties(cls.prototype, Object.getOwnPropertyDescriptors(p));
  return cls;
}
