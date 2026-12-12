// Applies data/renames.json ([old wiki name, official name]) and data/frags.json (name fragments) to the hand-written sources:
// quoted strings, "@Name" whole-card entries and "Name<TAB>" table lines. node tools/applyren.mjs [--dry]
import fs from 'node:fs';
const U = f => new URL(f, import.meta.url);
const R = new Map(JSON.parse(fs.readFileSync(U('../data/renames.json'), 'utf8'))); const F = JSON.parse(fs.readFileSync(U('../data/frags.json'), 'utf8'));
const files = ['../src/db.js', '../src/cards.js', '../tools/hand-ast.txt', '../tools/subtype.txt', '../tools/clan.txt', '../tools/variant.txt', '../tools/rowfix.txt'];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let total = 0;
for (const f of files) {
  if (!fs.existsSync(U(f))) continue; let s = fs.readFileSync(U(f), 'utf8'); const s0 = s; let n = 0;
  for (const [o, nn] of [...R].sort((a, b) => b[0].length - a[0].length)) {
    for (const q of ["'", '"']) { const re = new RegExp(esc(q + o + q), 'g'); s = s.replace(re, m => { n++; return q + nn + q; }); }
    s = s.replace(new RegExp('^@' + esc(o) + '(?=\\t| \\[)', 'gm'), () => { n++; return '@' + nn; });
    s = s.replace(new RegExp('^' + esc(o) + '(?=\\t)', 'gm'), () => { n++; return nn; });
  }
  for (const o in F) for (const q of ['"']) { const re = new RegExp(esc(q + o + q), 'g'); s = s.replace(re, () => { n++; return q + F[o] + q; }); }
  if (s !== s0 && !process.argv.includes('--dry')) fs.writeFileSync(U(f), s);
  console.log(f.replace('../', ''), n); total += n;
}
console.log('total', total);
