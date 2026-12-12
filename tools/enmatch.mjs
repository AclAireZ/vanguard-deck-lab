// Matches the English official API dump (data/en-api.json, every D printing) with src/db.json rows.
// Prints: wiki rows that now have an official English card (by number), their name changes, and English cards with no row (new).
import fs from 'node:fs';
const it = JSON.parse(fs.readFileSync(new URL('../data/en-api.json', import.meta.url), 'utf8'));
const db = JSON.parse(fs.readFileSync(new URL('../src/db.json', import.meta.url), 'utf8'));
const base = n => String(n).replace(/EN$/, '');
const byNo = new Map(); for (const r of it) byNo.set(base(r.card_number), r);
const rowByName = new Map(); db.rows.forEach((r, i) => { if (!rowByName.has(r[1])) rowByName.set(r[1], i); });
const out = { wikiMatched: [], wikiNoEn: [], renamed: [], newCards: [] };
const claimed = new Set();
db.rows.forEach((r, i) => {
  if (!(r[15] === 1 || r[15] === 2)) return;
  const nos = [r[0], ...(r[12] || [])].map(base); let e = null; for (const n of nos) if (byNo.has(n)) { e = byNo.get(n); break; }
  if (!e) { out.wikiNoEn.push([i, r[0], r[1]]); return; }
  claimed.add(e.card_name); out.wikiMatched.push([i, r[0], r[1], e.card_number, e.card_name]); if (e.card_name !== r[1]) out.renamed.push([r[1], e.card_name]);
});
const seen = new Set();
for (const e of it) { if (rowByName.has(e.card_name) || claimed.has(e.card_name) || seen.has(e.card_name)) continue; seen.add(e.card_name); out.newCards.push([e.card_number, e.card_name]); }
{ fs.writeFileSync(new URL('../data/enmatch.json', import.meta.url), JSON.stringify(out)); }
console.log({ wikiMatched: out.wikiMatched.length, wikiNoEn: out.wikiNoEn.length, renamed: out.renamed.length, newCards: out.newCards.length });
const bs = {}; for (const [n] of out.newCards) { const s = n.split('/')[0]; bs[s] = (bs[s] || 0) + 1; } console.log('new by set', bs);
const ws = {}; for (const [, n] of out.wikiNoEn) { const s = n.split('/')[0]; ws[s] = (ws[s] || 0) + 1; } console.log('wiki rows still without English', ws);
if (process.argv[2] === 'show') { console.log(out.renamed.slice(0, 40)); console.log(out.newCards.filter(x => !/TBP02/.test(x[0])).slice(0, 60)); }
