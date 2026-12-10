// ESLint (revisión automática del código): avisa de variables no usadas o no definidas, comparaciones
// con == y otros descuidos. `npm run lint`; en GitHub se ejecuta antes de las pruebas.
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
];
