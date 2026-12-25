// The card pool is the official Japanese list: rows without a Japanese card (English-only promos, picture cards of the English list) are taken out. Run last, after jpauto. node tools/jpdrop.mjs [--check]
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const U = f => new URL('../' + f, import.meta.url); const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
export function dropRows(db, jp, img, gone) {   // take rows out and move every table that goes by row number
  if (!gone.size) return; const at = []; let n = 0; db.rows.forEach((r, i) => { at[i] = gone.has(i) ? -1 : n++; });
  const keep = (x, i) => !gone.has(i); db.rows = db.rows.filter(keep); jp.link = jp.link.filter(keep); img.splice(0, img.length, ...img.filter(keep));
  for (const k of ['icons', 'clans', 'wt', 'sums', 'n2']) if (db[k]) db[k] = Object.fromEntries(Object.entries(db[k]).filter(([i]) => at[i] >= 0).map(([i, v]) => [at[i], v]));
  if (db.vars) db.vars = db.vars.map(v => v.map(i => at[i])); for (const w in db.worlds || {}) db.worlds[w] = db.worlds[w].map(i => at[i]).filter(i => i >= 0);
}
export function jpDrop(db, jp, img) { const gone = new Set(); db.rows.forEach((r, i) => { if (!jp.link[i]) gone.add(i); }); const out = [...gone].map(i => db.rows[i][0] + ' ' + db.rows[i][1]); dropRows(db, jp, img, gone); return out; }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = L('src/db.json'), jp = L('src/jp.json'), img = L('src/img.json'); const out = jpDrop(db, jp, img); console.log(out.join('\n')); console.log({ taken: out.length, rows: db.rows.length }); if (process.argv.includes('--check')) process.exit(out.length ? 1 : 0);
  fs.writeFileSync(U('src/db.json'), JSON.stringify(db)); fs.writeFileSync(U('src/jp.json'), JSON.stringify(jp)); fs.writeFileSync(U('src/img.json'), JSON.stringify(img));
}
