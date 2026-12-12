// Dry run: compiles the official English text of (a) wiki rows that now have an English card and (b) new cards, with the current reader + hand entries.
// node tools/encomp.mjs [show N] → counts; writes data/enfails.jsonl (one line per unreadable ability line: key, card, line)
import fs from 'node:fs';
import { compileCard } from './skillc.mjs';
const it = JSON.parse(fs.readFileSync(new URL('../data/en-api.json', import.meta.url), 'utf8'));
const db = JSON.parse(fs.readFileSync(new URL('../src/db.json', import.meta.url), 'utf8'));
const m = JSON.parse(fs.readFileSync(new URL('../data/enmatch.json', import.meta.url), 'utf8'));
export const KIND = { 0: 'Normal Unit', 1: 'Normal Unit', 2: 'Trigger Unit', 3: 'G Unit', 4: 'Token', 5: 'Normal Order', 6: 'Blitz Order', 7: 'Set Order', 8: 'Trigger Unit', 9: 'Crest' };
export const recOf = e => ({ name: e.card_name.trim(), type: KIND[e.card_kind] || 'Normal Unit', race: e.tribe && e.tribe !== '-' ? e.tribe : '', effect: (e.text || '').replace(/\r/g, '') });
const races = new Set(); for (const r of db.races) for (const x of String(r).toLowerCase().split('/')) if (x && x !== '-') races.add(x.trim());
for (const e of it) for (const x of String(e.tribe || '').toLowerCase().split('/')) if (x && x !== '-') races.add(x.trim());
const byNo = new Map(it.map(e => [e.card_number.replace(/EN$/, ''), e])), byName = new Map(); for (const e of it) { const n = e.card_name.trim(); const c = byName.get(n); if (!c || (e.text || '').length > (c.text || '').length) byName.set(n, e); }
const st = { wiki: { full: 0, part: 0, fail: 0, none: 0 }, new: { full: 0, part: 0, fail: 0, none: 0 } }; const FL = [];
function run(kind, e) {
  const rec = recOf(e); if (!rec.effect.trim() || rec.effect.trim() === '-') { st[kind].none++; return 'none'; }
  let res; try { res = compileCard(rec, races); } catch (x) { res = { fail: [{ why: 'crash', line: String(x.message) }] }; }
  const r = res.fail && res.fail.length ? (res.part ? 'part' : 'fail') : 'full'; st[kind][r]++;
  for (const f of res.fail || []) FL.push({ k: f.key, n: rec.name, set: e.card_number.split('/')[0], kind, l: f.line, b: f.bullets, why: f.why, at: f.at, nm: f.nm });
  return r;
}
const res = {};
for (const [i, no, nm, eno, enm] of m.wikiMatched) res[i] = run('wiki', byName.get(enm.trim()) || byNo.get(eno.replace(/EN$/, '')));
for (const [eno, enm] of m.newCards) run('new', byName.get(enm.trim()));
fs.writeFileSync(new URL('../data/enfails.jsonl', import.meta.url), FL.map(x => JSON.stringify(x)).join('\n'));
const keys = new Set(FL.map(f => f.k)); console.log(st, 'unreadable lines', FL.length, 'distinct', keys.size);
const bs = {}; for (const f of FL) bs[f.set + ' ' + f.kind] = (bs[f.set + ' ' + f.kind] || 0) + 1; console.log(bs);
