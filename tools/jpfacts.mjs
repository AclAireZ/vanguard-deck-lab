// Card facts follow the official JAPANESE list: type, nation(s), trigger, grade, power, shield. Run after mkupd (and before build): node tools/jpfacts.mjs [--check]
// Why: the official English list has misprinted stats (DZ-BT15, D-SS02, some D-PR) and stray triggers (DZ-BT08), and some English D-PR numbers are a different card than the same Japanese number.
// Input data/jp.json (facts of the Japanese list, not in the repo). Changes src/db.json (rows, n2 = second nation) and src/jp.json (wrong pairs are unlinked). Safe to run again.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const U = f => new URL('../' + f, import.meta.url); const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
const TYPE = { 'ノーマルユニット': 'U', 'トリガーユニット': 'U', 'ノーマルオーダー': 'O', 'トリガーオーダー': 'O', 'セットオーダー': 'S', 'ブリッツオーダー': 'B', 'ライドデッキクレスト': 'C' };
const TRIG = { h: 'heal', d: 'draw', c: 'crit', f: 'front', o: 'over' };
const NATION = { 'ドラゴンエンパイア': 'Dragon Empire', 'ダークステイツ': 'Dark States', 'ブラントゲート': 'Brandt Gate', 'ケテルサンクチュアリ': 'Keter Sanctuary', 'ストイケイア': 'Stoicheia', 'リリカルモナステリオ': 'Lyrical Monasterio',
  '刀剣乱舞': 'Touken Ranbu', 'SHAMAN KING': 'SHAMAN KING', 'バディファイト': 'Buddyfight', 'BanG Dream!': 'BanG Dream!', '終末のワルキューレ': 'Record of Ragnarok', 'コロコロ': 'CoroCoro', 'イナズマイレブン': 'Inazuma Eleven', 'モンスターストライク': 'Monster Strike', 'ぶいすぽっ！': 'VSPO!', 'ペルソナシリーズ': 'Persona Series' };
const num = s => { const m = /(\d+)/.exec(s || ''); return m ? +m[1] : null; };
/* data/jp.json plus the pages the owner saved later (tools/jplist.mjs); a card of the game that is in neither by number is read from a printing with the same name */
export function loadList() {
  const a = L('data/jp.json'); if (!fs.existsSync(U('data/jp-list.json'))) return a; const b = L('data/jp-list.json'); const no = new Set(b.rows.map(r => r.no)); const trig = {}; for (const k in TRIG) trig[k] = (a.trig[k] || []).concat(b.trig[k] || []);
  return { rows: a.rows.filter(r => !no.has(r.no)).concat(b.rows), trig };
}
/* cards printed again with a new text (and grade): the game uses the new printing (owner, 2026-12-26). The old Japanese number stays searchable. */
export const NEWER = { 'D-BT03/003': 'DZ-SS23/007', 'D-BT10/036': 'DZ-SS23/044' };
export function jpFacts(db, jp, list) {
  for (const old in NEWER) { const i = jp.link.findIndex(l => l && l[0] === old), x = list.rows.find(r => r.no === NEWER[old]); if (i < 0 || !x) continue; if (!(db.rows[i][12] || []).includes(old)) db.rows[i][12] = (db.rows[i][12] || []).concat(old); jp.link[i] = [x.no, x.name, x.img.replace(/\.png$/, '')]; }
  const rec = new Map(list.rows.map(r => [r.no, r])); const trig = {}; for (const k in list.trig) for (const n of list.trig[k]) trig[n] = TRIG[k];
  const changes = [], unlinked = []; const n2 = {};
  const byJp = new Map(); jp.link.forEach((l, i) => { if (l) byJp.set(l[1], (byJp.get(l[1]) || []).concat(i)); });
  jp.link.forEach((l, i) => {
    const x = l && rec.get(l[0]); if (!x) return; const r = db.rows[i];
    const g = x.st.findIndex(s => /^グレード/.test(s)); const f = k => x.st.find(s => s.startsWith(k));
    const nat = (g > 0 ? x.st.slice(1, g) : []).map(n => NATION[n]).filter(Boolean); const type = TYPE[x.st[0]];
    const J = { grade: num(f('グレード')), power: num(f('パワー')), shield: num(f('シールド')) };
    // same number, other card: an English promo whose number belongs to a Japanese card that already has its own row
    const twin = byJp.get(l[1]).some(k => k !== i && jp.link[k]);
    if (twin && r[0] === l[0] + 'EN' && /^D-PR\//.test(l[0]) && (r[5] !== J.grade || r[2] !== type || (nat.length && !nat.includes(db.nations[r[3]])))) { unlinked.push([l[0], l[1], r[1]]); jp.link[i] = 0; return; }
    const set = (k, name, v) => { if ((r[k] || 0) !== (v || 0) || (r[k] === 0 && v === null)) { changes.push([l[0], r[1], name, r[k], v]); r[k] = v; } };
    if (type) { set(2, 'type', type); set(9, 'trigger', x.st[0].startsWith('トリガー') ? trig[l[0]] || r[9] : 0); }
    if (J.grade !== null) set(5, 'grade', J.grade);
    if (type || J.power !== null) set(6, 'power', J.power); if (type || J.shield !== null) set(7, 'shield', J.shield);
    if (type === 'U' && !/[bi23]/.test(r[8] || '') && J.grade <= 2) { r[8] = (J.grade === 2 ? 'i' : 'b') + (r[8] || ''); changes.push([l[0], r[1], 'icon', '', r[8]]); }
    if (nat.length) { if (!nat.includes(db.nations[r[3]])) set(3, 'nation', db.nations.indexOf(nat[0])); const o = nat.find(n => n !== db.nations[r[3]]); if (o) n2[i] = db.nations.indexOf(o); }
  });
  db.n2 = n2; return { changes, unlinked, two: Object.keys(n2).length };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = L('src/db.json'), jp = L('src/jp.json'); const old = JSON.stringify(db.n2 || {}); const R = jpFacts(db, jp, loadList());
  for (const c of R.changes) console.log(c.join(' | ')); for (const c of R.unlinked) console.log('unlinked', c.join(' | '));
  const dirty = R.changes.length + R.unlinked.length + (old !== JSON.stringify(db.n2) ? 1 : 0);
  console.log({ changes: R.changes.length, cards: new Set(R.changes.map(c => c[0])).size, unlinked: R.unlinked.length, twoNations: R.two });
  if (process.argv.includes('--check')) process.exit(dirty ? 1 : 0);
  fs.writeFileSync(U('src/db.json'), JSON.stringify(db)); fs.writeFileSync(U('src/jp.json'), JSON.stringify(jp));
}
