// ESLint (revisión automática del código): avisa de variables no usadas o no definidas, comparaciones
// con == y otros descuidos, y vigila las normas de tamaño del código (docs/arquitectura.md):
// funciones de ≤ 12 caminos, ≤ 80 líneas y ≤ 5 parámetros, más claridad: nombres que no tapan a otro,
// funciones que devuelven siempre o nunca, `if` en vez de `a && b()` y funciones creadas en un bucle. `npm run lint`; en GitHub se ejecuta
// antes de las pruebas.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['demo/**', 'www/**', 'android/**', 'node_modules/**', 'src/data/maps/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'tools/**/*.mjs', 'tests/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node, SHIPS_TESTS: 'readonly', SHIPS_BUILT: 'readonly' },
    },
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
    },
  },
  {
    files: ['src/**/*.js'],
    rules: {
      complexity: ['error', 10],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 5],
      'max-depth': ['error', 4],
      'no-shadow': 'error', // un nombre que tapa a otro de fuera (B, i, c…) confunde al leer
      'consistent-return': 'error', // devolver un valor siempre o nunca
      'no-unused-expressions': 'error', // `a && b()` como orden: mejor un if
      'no-loop-func': 'error', // funciones creadas en un bucle que usan variables que cambian
    },
  },
];
