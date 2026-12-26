// Seguridad de la compilación (.github/): que un cambio futuro no quite estas protecciones
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const workflow = read('.github/workflows/android.yml');
// cada paso, desde su «- » hasta el siguiente
const steps = workflow.split(/^ {6}- /m).slice(1);
const using = action => steps.filter(s => s.startsWith(`uses: ${action}@`));

test('compilación: el código se descarga sin dejar el token de GitHub en el disco', () => {
  const checkouts = using('actions/checkout');
  assert.equal(checkouts.length, 2, 'uno por job');
  for (const s of checkouts) assert.match(s, /^ {10}persist-credentials: false\b/m);
});

test('compilación: las acciones van fijadas por el SHA de su commit', () => {
  const actions = [...workflow.matchAll(/uses: (\S+)/g)].map(m => m[1]);
  assert.ok(actions.length > 0);
  for (const a of actions) assert.match(a, /@[0-9a-f]{40}$/);
});

test('compilación: npm audit va en las pruebas, justo después de instalar', () => {
  const install = steps.findIndex(s => /run: npm ci$/m.test(s));
  assert.match(steps[install + 1], /run: npm audit --audit-level=high$/m);
});

test('compilación: Playwright se instala con la versión exacta de tests/requirements.txt', () => {
  assert.match(workflow, /pip install -r tests\/requirements\.txt/);
  assert.doesNotMatch(workflow, /pip install playwright/);
  const packages = read('tests/requirements.txt')
    .split('\n')
    .filter(l => l && !l.startsWith('#'));
  assert.ok(packages.length > 0);
  for (const p of packages) assert.match(p, /^[\w-]+==\d+(\.\d+)+$/);
});

test('Dependabot vigila npm, las acciones de GitHub y Playwright', () => {
  const ecosystems = [...read('.github/dependabot.yml').matchAll(/package-ecosystem: (\S+)/g)].map(m => m[1]);
  assert.deepEqual(ecosystems.sort(), ['github-actions', 'npm', 'pip']);
});

test('compilación: en un pull request se pasan las pruebas, pero no se publica ni se usa la clave de firma', () => {
  assert.match(workflow, /^ {2}pull_request:$/m);
  const [tests, apk] = workflow.split(/^ {2}apk:$/m);
  assert.match(apk, /^ {4}if: github\.event_name != 'pull_request'/m);
  assert.doesNotMatch(tests, /secrets\.|contents: write/);
});

test('compilación: el APK es de la versión release y se comprueba que no lleva depuración', () => {
  assert.match(workflow, /gradlew assembleRelease/);
  assert.doesNotMatch(workflow, /assembleDebug/);
  assert.match(workflow, /application-debuggable/);
});
