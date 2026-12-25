// Monta el juego en un solo HTML autocontenido: empaqueta los módulos de src/ (desde main.js)
// con esbuild y mete el código y los estilos en src/index.html.
//   demo/demo_barco_fenicio.html   la demo que se abre directamente en el navegador
//   www/index.html                 la web que Capacitor mete en el APK (con --www)
// Uso: npm run build   (o: node tools/build/build.mjs [--www])
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = p => join(ROOT, 'src', p);

// fecha y hora del montaje (hora de España), para ver en Ajustes qué versión tienes instalada
const BUILT = new Date().toLocaleString('es-ES', {
  timeZone: 'Europe/Madrid',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

// tests: la demo lleva window.__demo para las pruebas; el APK no (SHIPS_TESTS = false)
async function page(tests) {
  const { outputFiles } = await build({
    entryPoints: [src('main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    legalComments: 'none',
    define: { SHIPS_TESTS: String(tests), SHIPS_BUILT: JSON.stringify(BUILT) },
    write: false,
  });
  const js = outputFiles[0].text;
  const css = readFileSync(src('styles.css'), 'utf8');
  let html = readFileSync(src('index.html'), 'utf8');
  const swap = (from, to) => {
    if (!html.includes(from)) throw new Error(`No se encuentra «${from}» en src/index.html`);
    html = html.replace(from, () => to);
  };
  swap('<link rel="stylesheet" href="styles.css">', `<style>\n${css}</style>`);
  const code = `\n${js}`;
  swap('<script type="module" src="main.js"></script>', `<script>${code}</script>`);
  // CSP: el navegador solo ejecuta el script con esta huella (la de todo lo que va entre las etiquetas)
  swap("script-src 'self';", `script-src 'sha256-${createHash('sha256').update(code).digest('base64')}';`);
  return html;
}

const write = (f, html) => {
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
  console.log('generado:', f.slice(ROOT.length + 1));
};
write(join(ROOT, 'demo', 'demo_barco_fenicio.html'), await page(true));
if (process.argv.includes('--www')) write(join(ROOT, 'www', 'index.html'), await page(false));
