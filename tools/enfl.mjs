// lists unreadable lines from data/enfails.jsonl (written by tools/encomp.mjs): node tools/enfl.mjs [set-regexp] [N] [kind]
import fs from 'node:fs';
const [re, N, kind] = [new RegExp(process.argv[2] || '.'), +process.argv[3] || 50, process.argv[4]];
const L = fs.readFileSync(new URL('../data/enfails.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(x => re.test(x.set) && (!kind || x.kind === kind));
const g = new Map(); for (const x of L) { if (!g.has(x.k)) g.set(x.k, { n: 0, x }); g.get(x.k).n++; }
const w = {}; for (const v of g.values()) w[v.x.why] = (w[v.x.why] || 0) + 1;
console.log('lines', L.length, 'distinct', g.size, w);
let i = 0; for (const [k, v] of [...g].sort((a, b) => b[1].n - a[1].n)) { if (i++ >= N) break; console.log(v.n + ' ' + k + ' {' + v.x.n + '} [' + v.x.why + '] ' + v.x.l.slice(0, 260) + (v.x.b && v.x.b.length ? ' || ' + v.x.b.join(' | ').slice(0, 200) : '')); }
