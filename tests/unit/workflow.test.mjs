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

// icono del juego (2026-12-26): GitHub lo copia encima del de Capacitor, con todos sus tamaños
test('compilación: el icono del juego se copia al proyecto Android, en todas sus densidades', () => {
  const step = steps.find(s => s.includes('npx cap sync android'));
  assert.match(step, /cp -r mobile\/res\/\. android\/app\/src\/main\/res\/\n[\s\S]*npx cap sync android/);
  const px = path => {
    const png = readFileSync(new URL(`../../mobile/res/${path}`, import.meta.url));
    assert.equal(png.toString('latin1', 1, 4), 'PNG', path);
    return [png.readUInt32BE(16), png.readUInt32BE(20)];
  };
  for (const [dpi, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    for (const f of ['ic_launcher', 'ic_launcher_round']) assert.deepEqual(px(`mipmap-${dpi}/${f}.png`), [48 * k, 48 * k]);
    for (const f of ['ic_launcher_background', 'ic_launcher_foreground'])
      assert.deepEqual(px(`mipmap-${dpi}/${f}.png`), [108 * k, 108 * k]);
  }
  for (const f of ['ic_launcher', 'ic_launcher_round']) {
    const xml = read(`mobile/res/mipmap-anydpi-v26/${f}.xml`);
    assert.match(xml, /<background android:drawable="@mipmap\/ic_launcher_background"\/>/);
    assert.match(xml, /<foreground android:drawable="@mipmap\/ic_launcher_foreground"\/>/);
  }
});
