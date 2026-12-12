// Stride Deckset (DZ-SS20 Altmile / DZ-SS21 Ahsha) cards from the Japanese list: our English rendering (data/ss-en.json, build-time only) → compiled skills.
// node tools/sscomp.mjs → unreadable lines with their hand-ast keys
import fs from 'node:fs';
import { compileCard } from './skillc.mjs';
const T = JSON.parse(fs.readFileSync(new URL('../data/ss-en.json', import.meta.url), 'utf8'));
const db = JSON.parse(fs.readFileSync(new URL('../src/db.json', import.meta.url), 'utf8'));
const races = new Set(); for (const r of db.races) for (const x of String(r).toLowerCase().split('/')) if (x && x !== '-') races.add(x.trim());
export function ssCompile(no) {
  const [name, effect] = T[no]; if (!effect) return { name, res: { none: 1 } };
  const type = /\/T\d+$/.test(no) ? 'Crest' : /\/01[78]$/.test(no) ? 'G Unit' : 'Normal Unit';
  let res; try { res = compileCard({ name, type, race: '', effect }, races); } catch (x) { res = { fail: [{ why: 'crash', line: String(x.message) }] }; }
  if (res.ast && (res.ast.t || res.ast.on || res.ast.m)) res.ast = { a: [res.ast] }; else if (res.ast && !res.ast.a) res.ast.a = [];
  return { name, res };
}
export const SS = T;
if (process.argv[1] && process.argv[1].endsWith('sscomp.mjs')) {
  let bad = 0;
  for (const no in T) { const { name, res } = ssCompile(no); for (const f of res.fail || []) { bad++; console.log(f.key, no, name, '|', f.why, '|', f.at || '', '|', f.line, f.nm ? JSON.stringify(f.nm) : ''); } if (process.argv[2] === 'ast' && res.ast) console.log(no, JSON.stringify(res.ast)); }
  console.log('unreadable', bad);
}
