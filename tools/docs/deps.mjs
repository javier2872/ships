// Genera la tabla «quién usa a quién» de docs/arquitectura.md a partir de los import de src/.
// `npm run deps`. Sustituye lo que hay entre las marcas <!-- deps --> y <!-- /deps -->.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '../..'), SRC = join(ROOT, 'src');
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(SRC);

const uses = {}, usedBy = {};
for (const f of files) {
  const me = relative(SRC, f); uses[me] = []; usedBy[me] = usedBy[me] || [];
  for (const [, spec] of readFileSync(f, 'utf8').matchAll(/^import .* from '(\.[^']+)';/gm)) {
    const dep = relative(SRC, resolve(dirname(f), spec));
    uses[me].push(dep); (usedBy[dep] = usedBy[dep] || []).push(me);
  }
}
const rows = Object.keys(uses).sort().map(f => `| \`${f}\` | ${uses[f].map(d => `\`${d}\``).join(', ') || '—'} | ${(usedBy[f] || []).sort().map(d => `\`${d}\``).join(', ') || '—'} |`);
const table = ['| Módulo | Usa | Lo usan |', '|---|---|---|', ...rows].join('\n');
const doc = join(ROOT, 'docs', 'arquitectura.md'), s = readFileSync(doc, 'utf8');
const out = s.replace(/<!-- deps -->[\s\S]*<!-- \/deps -->/, `<!-- deps -->\n${table}\n<!-- /deps -->`);
writeFileSync(doc, out);
console.log(`docs/arquitectura.md: ${rows.length} módulos`);
