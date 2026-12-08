// Monta el juego en un solo HTML autocontenido: empaqueta los módulos de src/ (desde main.js)
// con esbuild y mete el código y los estilos en src/index.html.
//   demo/demo_barco_fenicio.html   la demo que se abre directamente en el navegador
//   www/index.html                 la web que Capacitor mete en el APK (con --www)
// Uso: npm run build   (o: node tools/build/build.mjs [--www])
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = p => join(ROOT, 'src', p);

const { outputFiles } = await build({
  entryPoints: [src('main.js')],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'none',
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
swap('<script type="module" src="main.js"></script>', `<script>\n${js}</script>`);

const out = [join(ROOT, 'demo', 'demo_barco_fenicio.html')];
if (process.argv.includes('--www')) out.push(join(ROOT, 'www', 'index.html'));
for (const f of out) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html); console.log('generado:', f.slice(ROOT.length + 1)); }
