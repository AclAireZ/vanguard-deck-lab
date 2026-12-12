// full unreadable lines for writing hand entries: node tools/enfx.mjs <set-re> <from> <count>
import fs from 'node:fs';
const re = new RegExp(process.argv[2] || '.'); const from = +process.argv[3] || 0, cnt = +process.argv[4] || 20;
const L = fs.readFileSync(new URL('../data/enfails.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter(x => re.test(x.set));
const g = new Map(); for (const x of L) { if (!g.has(x.k)) g.set(x.k, { n: 0, x, cards: [] }); const v = g.get(x.k); v.n++; v.cards.push(x.n); }
const arr = [...g].sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1)).slice(from, from + cnt);
for (const [k, v] of arr) { console.log('## ' + k + ' x' + v.n + ' {' + [...new Set(v.cards)].slice(0, 3).join(' | ') + '} [' + v.x.why + ' @ ' + String(v.x.at || '').slice(0, 90) + ']'); console.log('   ' + v.x.l); if (v.x.b && v.x.b.length) console.log('   B: ' + v.x.b.join(' || ')); if (v.x.nm && Object.keys(v.x.nm).length) console.log('   NM: ' + JSON.stringify(v.x.nm)); }
