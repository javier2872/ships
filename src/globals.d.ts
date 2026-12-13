// Tipos globales para la comprobación de tipos (npm run typecheck); no forman parte del juego.
// SHIPS_TESTS lo sustituye tools/build/build.mjs: true en la demo, false en el APK (www/).
declare const SHIPS_TESTS: boolean;
// acceso para las pruebas automáticas (tests/), solo en la demo
interface Window {
  __demo?: any;
}
