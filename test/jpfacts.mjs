// The cards as the game makes them against the official Japanese list (type, trigger, grade, power, shield, nations). Needs data/jp.json (not in the repo): node test/jpfacts.mjs
import fs from 'node:fs'; import { loadList } from '../tools/jpfacts.mjs';
const U = f => new URL('../' + f, import.meta.url); if (!fs.existsSync(U('data/jp.json'))) { console.log('skipped: data/jp.json is not on this computer'); process.exit(0); }
const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8')); const src = ['engine', 'cards', 'fx', 'db', 'bot'].map(f => fs.readFileSync(U('src/' + f + '.js'), 'utf8')).join('\n;');
(0, eval)(src); const VG = globalThis.VG; VG.loadDB(L('src/db.json')); VG.loadJP(L('src/jp.json'));
const list = loadList(), rec = new Map(list.rows.map(r => [r.no, r])), trig = new Set(Object.values(list.trig).flat()); const num = s => { const m = /(\d+)/.exec(s || ''); return m ? +m[1] : 0; };
let n = 0; const bad = [];
for (const r of VG.DB.rows) { const x = r.jno && rec.get(r.jno); if (!x) continue; const d = VG.card(r.no); if (!d) { bad.push(r.jno + ' missing'); continue; } n++;
  const f = k => num(x.st.find(s => s.startsWith(k))); const unit = /ユニット$/.test(x.st[0]), order = /オーダー$/.test(x.st[0]);
  const e = []; if (f('グレード') !== (d.grade || 0)) e.push('grade ' + d.grade); if ((unit || order) && f('パワー') !== (d.power || 0)) e.push('power ' + d.power); if ((unit || order) && f('シールド') !== (d.shield || 0)) e.push('shield ' + d.shield);
  if (unit !== (d.type === 'unit') && (unit || order)) e.push('type ' + d.type); if (order !== (d.type === 'order') && (unit || order)) e.push('type ' + d.type); if ((unit || order) && /^トリガー/.test(x.st[0]) !== !!d.trigger) e.push('trigger ' + d.trigger);
  if (e.length) bad.push(r.jno + ' ' + d.name + ': ' + e.join(', ') + ' | JP ' + x.st.join(' ')); }
console.log(bad.join('\n')); console.log('checked', n, 'bad', bad.length); process.exit(bad.length ? 1 : 0);
