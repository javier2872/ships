// ESLint (revisión automática del código): avisa de variables no usadas o no definidas, comparaciones
// con == y otros descuidos, y vigila las normas de tamaño del código (docs/arquitectura.md):
// funciones de ≤ 15 caminos, ≤ 80 líneas y ≤ 5 parámetros. `npm run lint`; en GitHub se ejecuta
// antes de las pruebas.
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['demo/**', 'www/**', 'android/**', 'node_modules/**', 'src/data/maps/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'tools/**/*.mjs', 'tests/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser, ...globals.node, SHIPS_TESTS: 'readonly' } },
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
      complexity: ['error', 15],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 5],
      'max-depth': ['error', 4],
    },
  },
];
