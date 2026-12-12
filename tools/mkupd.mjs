// Card list update from the official sites (2026-12): writes src/db.json, src/jp.json, src/img.json from a fixed base.
//   base: data/db-base.json, data/jp-base.json, data/img-base.json (= the files of commit 6aac076, before this update)
//   data/en-api.json  every D printing of the English official list (en.cf-vanguard.com/manage/en-api/cards?regulation=D)
//   data/jp-api.json  every D printing of the Japanese official list (cf-vanguard.com/manage/card-list-user/list?regulation=D)
// What it does:
//   1. rows whose skills came from the wiki (Japanese cards the English list did not have yet) and that now have an English card:
//      official name (+ the old name is kept as a rename for other files), English printing numbers added, skills compiled from the
//      official English text — used when fully readable, else the working wiki skills stay (row keeps its wiki mark).
//   2. English cards with no row yet (Persona 30th Anniversary etc.): new rows (facts + compiled skills), linked to their Japanese card.
//   3. Japanese cards with no row and no English card yet (DZ-LBT03, DZ-SS20/21 …): stats-only cards (jp.extra), played with the manual tools.
// node tools/mkupd.mjs  → prints the numbers; data/renames.json = [old, new] names; data/upd-fails.jsonl = unreadable lines of the new / switched cards
import fs from 'node:fs';
import { compileCard } from './skillc.mjs';
import { wikiToPlain, makeStd } from './wikitext.mjs';
import { SS, ssCompile } from './sscomp.mjs';
const U = f => new URL(f, import.meta.url); const J = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
const db = J('../data/db-base.json'), jp = J('../data/jp-base.json'), img = J('../data/img-base.json');
const en = J('../data/en-api.json'), ja = J('../data/jp-api.json');
const base = n => String(n).replace(/EN$/, '');
const int = v => { const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10); return Number.isFinite(n) ? n : null; };
const KIND = { 0: 'Normal Unit', 1: 'Normal Unit', 2: 'Trigger Unit', 3: 'G Unit', 4: 'Token', 5: 'Normal Order', 6: 'Blitz Order', 7: 'Set Order', 8: 'Trigger Order', 9: 'Crest' };
const recOf = e => ({ name: e.card_name.trim(), type: KIND[e.card_kind] || 'Normal Unit', race: e.tribe && e.tribe !== '-' ? e.tribe : '', effect: String(e.text || '').replace(/\r/g, '').replace(/<br\s*\/?>/gi, '\n') });
const NATJ = { 'ドラゴンエンパイア': 'Dragon Empire', 'ダークステイツ': 'Dark States', 'ブラントゲート': 'Brandt Gate', 'ケテルサンクチュアリ': 'Keter Sanctuary', 'ストイケイア': 'Stoicheia', 'リリカルモナステリオ': 'Lyrical Monasterio', 'ペルソナシリーズ': 'Persona Series', '刀剣乱舞': 'Touken Ranbu', '終末のワルキューレ': 'Record of Ragnarok', 'バディファイト': 'Buddyfight', 'コロコロ': 'CoroCoro', 'SHAMAN KING': 'SHAMAN KING', 'BanG Dream!': 'BanG Dream!' };
const races = new Set(); for (const r of db.races) for (const x of String(r).toLowerCase().split('/')) if (x && x !== '-') races.add(x.trim());
for (const e of en) for (const x of String(e.tribe || '').toLowerCase().split('/')) if (x && x !== '-') races.add(x.trim());
const enByNo = new Map(en.map(e => [base(e.card_number), e]));
const enByName = new Map(); for (const e of en) { const n = e.card_name.trim(); const c = enByName.get(n); const plain = x => /\/\d+EN$/.test(x.card_number); if (!c || (plain(e) && !plain(c)) || (plain(e) === plain(c) && (e.text || '').length > (c.text || '').length)) enByName.set(n, e); }
const enNos = new Map(); for (const e of en) { const n = e.card_name.trim(); if (!enNos.has(n)) enNos.set(n, []); enNos.get(n).push(e.card_number); }
const jaByNo = new Map(ja.map(j => [j.card_number, j]));
const asts = db.asts; const astIdx = new Map(asts.map((a, i) => [JSON.stringify(a), i]));
const addAst = a => { const k = JSON.stringify(a); let i = astIdx.get(k); if (i === undefined) { i = asts.length; asts.push(a); astIdx.set(k, i); } return i; };
const FL = []; const st = { switched: 0, keptWiki: 0, renamed: 0, newRows: 0, newFull: 0, newPart: 0, newNone: 0, newFail: 0, jpExtra: 0, ssRows: 0, ssFull: 0, ssFail: 0, wikiRows: 0, wikiFull: 0, wikiPart: 0, wikiFail: 0, noJp: [] };
function compile(e) {
  const rec = recOf(e); if (!rec.effect.trim() || rec.effect.trim() === '-') return { none: 1 };
  let res; try { res = compileCard(rec, races); } catch (x) { res = { fail: [{ why: 'crash', line: String(x.message) }] }; }
  for (const f of res.fail || []) FL.push({ k: f.key, n: rec.name, set: e.card_number.split('/')[0], l: f.line, why: f.why, at: f.at, nm: f.nm });
  if (res.ast && (res.ast.t || res.ast.on || res.ast.m)) res.ast = { a: [res.ast] }; else if (res.ast && !res.ast.a) res.ast.a = [];
  return res;
}
// ---------- 1. wiki rows that now have an English card ----------
const renames = new Map(); const rowNames = new Set(db.rows.map(r => r[1]));
const baseNos = new Set(); for (const r of db.rows) { baseNos.add(r[0]); for (const n of r[12] || []) baseNos.add(n); }
// the same number can be a different card in the two languages (older sets): an English card may only join a wiki row when no row owns its printing yet and the facts agree
const freeE = e => !(enNos.get(e.card_name.trim()) || [e.card_number]).some(n => baseNos.has(n));
const factsOk = (r, e) => { const g = int(e.grade), pw = int(e.power); if (g != null && r[5] != null && g !== r[5]) return false; if (pw != null && r[6] != null && pw !== r[6]) return false; const k = String(e.card_kind); const ord = ['5', '6', '7', '8'].includes(k); return ord === ['O', 'S', 'B'].includes(r[2]); };
// English printings whose Japanese card sits under another number (Like a Dragon: English DZ-BT16/EXnn = Japanese DZ-BT14/EXnn)
const JSHIFT = [[/^DZ-BT16\/EX/, 'DZ-BT14/EX']];
const jaOfEn = e => { const b = base(e.card_number); if (jaByNo.has(b)) return jaByNo.get(b); for (const [re, to] of JSHIFT) if (re.test(b)) { const x = b.replace(re, to); if (jaByNo.has(x)) return jaByNo.get(x); } return null; };
const sp = x => String(x || '').replace(/[\u3000\s]+/g, ' ').trim();
const rowByJname = new Map(); jp.link.forEach((l, i) => { if (l && !rowByJname.has(sp(l[1]))) rowByJname.set(sp(l[1]), i); });
const extraE = new Map();   // row index → English card found through the Japanese list
for (const e of en) { const j = jaOfEn(e); if (!j || !rowByJname.has(sp(j.card_name))) continue; const i = rowByJname.get(sp(j.card_name)); const r = db.rows[i]; if (!(r[15] === 1 || r[15] === 2)) continue; if (!freeE(e) || !factsOk(r, e)) continue; if (!extraE.has(i)) extraE.set(i, enByName.get(e.card_name.trim()) || e); }
const lc = new Map(db.rows.map((r, i) => [r[1].toLowerCase(), i]));
for (const [nn, e] of enByName) { const i = lc.get(nn.toLowerCase()); if (i != null && db.rows[i][1] !== nn && (db.rows[i][15] === 1 || db.rows[i][15] === 2) && !extraE.has(i)) extraE.set(i, e); }   // same name, other capitals
const claimedE = new Set();
db.rows.forEach((r, i) => {
  if (!(r[15] === 1 || r[15] === 2)) return;
  let e = null; for (const n of [r[0], ...(r[12] || [])].map(base)) if (enByNo.has(n)) { const c = enByNo.get(n); if (freeE(c) && factsOk(r, c)) { e = c; break; } }
  if (!e) e = extraE.get(i) || null;
  if (!e) return;
  const nn = e.card_name.trim(); e = enByName.get(nn) || e;
  if (claimedE.has(nn)) return; claimedE.add(nn);
  if (nn !== r[1] && !rowNames.has(nn)) { renames.set(r[1], nn); r[1] = nn; st.renamed++; }
  while (r.length < 13) r.push(r.length === 12 ? [] : 0); const nos = new Set([r[0], ...(r[12] || [])]); r[12] = (r[12] || []).slice(); for (const n of enNos.get(nn) || []) if (!nos.has(n) && !baseNos.has(n)) { nos.add(n); r[12].push(n); }
  const res = compile(e);
  if (res.ast && !res.fail) { while (r.length < 15) r.push(r.length === 13 ? 0 : null); r[14] = addAst(res.ast); r[15] = 0; st.switched++; } else st.keptWiki++;
});
// name fragments that only the wiki spelling had (a skill looking for "Sofia" in a card name must now look for "Sophia")
export const FRAG = { 'Combat Beast Machine': 'Battle Beast Machine', Sido: 'Shido', Sofia: 'Sophia', 'Demon Lord of the End': 'Demon Lord of Demise' };
for (const k in FRAG) renames.set(k, FRAG[k]);
// names used in skills / tables: the renamed rows' old wiki names become the official ones
if (renames.size) {
  const re = new RegExp('"(' + [...renames.keys()].sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')"', 'g');
  for (let i = 0; i < asts.length; i++) { const js = JSON.stringify(asts[i]); const out = js.replace(/"((?:[^"\\]|\\.)*)"/g, (m, inner) => { const v = JSON.parse('"' + inner + '"'); return renames.has(v) ? JSON.stringify(renames.get(v)) : m; }); if (out !== js) asts[i] = JSON.parse(out); }
  for (const r of db.rows) if (typeof r[13] === 'string' && renames.has(r[13])) r[13] = renames.get(r[13]);
}
// ---------- 2. English cards without a row ----------
const have = new Set(db.rows.map(r => r[1].toLowerCase())); const haveNo = new Set(); for (const r of db.rows) { haveNo.add(base(r[0])); for (const n of r[12] || []) haveNo.add(base(n)); }
const natIdx = n => { if (!n || n === '-') return -1; let i = db.nations.indexOf(n); if (i < 0) i = db.nations.push(n) - 1; return i; };
const raceIdx = t => { if (!t || t === '-') return -1; let i = db.races.indexOf(t); if (i < 0) i = db.races.push(t) - 1; return i; };
const trigOf = t => { const m = /^(critical|heal|draw|front|over)/i.exec(String(t || '')); return m ? (m[1].toLowerCase() === 'critical' ? 'crit' : m[1].toLowerCase()) : 0; };
function rowFor(e) {
  const k = String(e.card_kind); const tribe = e.tribe && e.tribe !== '-' ? e.tribe : '';
  let t = { 0: 'U', 1: 'U', 2: 'U', 3: 'X', 5: 'O', 6: 'B', 7: 'S', 8: 'O', 9: 'C' }[k];
  let power = int(e.power), grade = int(e.grade);
  if (k === '4') { if (/^persona$/i.test(tribe)) { t = 'X'; power = 0; grade = 0; } else if (/order zone/i.test(e.text || '') && int(e.grade) != null) { t = 'S'; power = null; } else return null; }   // persona tokens; token set orders (SEES …); markers / energy are not rows
  if (!t) return null;
  const ic = String(e.skill_icon || '').toLowerCase(); let fl = '';
  if (/boost/.test(ic)) fl += 'b'; if (/intercept/.test(ic)) fl += 'i'; if (/triple/.test(ic)) fl += '3'; else if (/twin/.test(ic)) fl += '2'; if (/persona ride/.test(ic)) fl += 'p';
  if (/\[CONT\]\s*:\s*Sentinel/i.test(e.text || '')) fl += 's';
  if (t === 'U' && String(e.critical) === '2') fl += 'C'; if (t === 'U' && String(e.critical) === '0') fl += 'Z';
  const trig = trigOf(e.card_trigger);
  return [e.card_number, e.card_name.trim(), t, natIdx(e.country), raceIdx(tribe), grade == null ? (t === 'U' ? 0 : null) : grade, t === 'U' || t === 'X' ? power : null, int(e.shield), fl, trig, '', trig === 'over' ? 1 : 0, [], 0];
}
const newRows = [];
for (const [nn, e] of enByName) {
  if (have.has(nn.toLowerCase())) continue; if ((enNos.get(nn) || []).some(n => haveNo.has(base(n)))) continue;
  const r = rowFor(e); if (!r) continue;
  r[12] = (enNos.get(nn) || []).filter(n => n !== r[0]);
  const res = compile(e);
  if (res.ast) { r[14] = addAst(res.ast); st.newFull++; if (res.fail) st.newPart++; } else if (res.part) { r[14] = addAst(Object.assign(res.part, {})); st.newPart++; } else if (res.none) st.newNone++; else st.newFail++;
  if (res.part && !res.ast) { /* counted above */ }
  db.rows.push(trimRow(r)); have.add(nn.toLowerCase()); newRows.push({ r, e }); st.newRows++;
}
function trimRow(r) { while (r.length > 12 && (r[r.length - 1] === 0 || r[r.length - 1] == null || (Array.isArray(r[r.length - 1]) && !r[r.length - 1].length)) && r.length > 12) { if (r.length === 15) break; r.pop(); } return r; }
// links to the Japanese list (pool + Japanese name + picture) and the English picture
const jaPic = j => String(j.picture || '').replace(/\.png$/i, '');
while (jp.link.length < db.rows.length) jp.link.push(0); while (img.length < db.rows.length) img.push(0);
for (const { r, e } of newRows) {
  const i = db.rows.indexOf(r); let j = null; for (const n of [r[0], ...(r[12] || [])]) { const b = base(n); if (jaByNo.has(b)) { j = jaByNo.get(b); break; } }
  if (j) jp.link[i] = [j.card_number, j.card_name, jaPic(j)]; else st.noJp.push(r[0] + ' ' + r[1]);
  img[i] = String(e.picture || '').replace(/\.png$/i, '') || 0;
}
// English wording of Japan-only cards from the wiki (data/wiki-new-raw.json: set pages + card pages, fetched by the wiki API; build-time only)
const WK = fs.existsSync(U('../data/wiki-new-raw.json')) ? J('../data/wiki-new-raw.json') : { cards: {}, wt: {} };
const effOf = n => { const e = enByName.get(n); return e ? String(e.text || '').replace(/\r/g, '') : ''; };
const STD = makeStd(effOf);
function dfield(w, f) { const m = new RegExp('\\n\\|\\s*' + f + '\\s*=([\\s\\S]*?)(?=\\n\\|\\s*[a-z0-9]+\\s*=|\\n\\}\\})', 'i').exec(w); return m ? m[1].trim() : ''; }
function wikiCard(no) {
  const title = WK.cards[no]; if (!title) return null; const w = WK.wt[title]; if (!w || !/\{\{(DTable|CardTable)/.test(w)) return null;
  const nm0 = dfield(w, 'name').trim(); const name = nm0 || title.replace(/\s*\((?:card|D Series|V Series)\)\s*$/i, '').trim();
  const race = dfield(w, 'race').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<br\s*\/?>/g, '/').trim();
  const nation = dfield(w, 'nation').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').trim();
  let eff = dfield(w, 'effect'); let scost = null;
  const sm = /\{\{Stride\|D2\|([^}|]+)\}\}/.exec(eff); if (sm) scost = { g: [3, 3], nh: sm[1].trim() };   // G unit: "discard a grade 3 with X in its card name" stride cost (D-format Stride Decksets)
  eff = eff.replace(/\{\{Stride\|[^}]*\}\}(?:<br\s*\/?>)?/g, '');
  return { name, race, nation, scost, effect: wikiToPlain(eff, name, STD) };
}
// ---------- 3. Japanese cards with no row (no English card yet) ----------
const linked = new Set(); for (const l of jp.link) if (l) linked.add(l[0]); const linkedNames = new Set(jp.link.filter(Boolean).map(l => sp(l[1])));
const jaNos = new Map(); for (const j of ja) { if (!jaNos.has(j.card_name)) jaNos.set(j.card_name, []); jaNos.get(j.card_name).push(j.card_number); }
const extraSeen = new Set(); jp.extra = jp.extra || [];
for (const j of ja) {
  const crestT = String(j.card_kind) === '4' && !!SS[j.card_number];   // a Stride Deckset crest: same Japanese name as its grade 3
  if (!crestT && (linked.has(j.card_number) || linkedNames.has(sp(j.card_name)) || extraSeen.has(sp(j.card_name)))) continue;
  if (enByNo.has(j.card_number)) continue;   // an English card exists (row added above or a token / marker)
  const k = String(j.card_kind); const t = { 0: 'U', 1: 'U', 2: 'U', 5: 'O', 6: 'B', 7: 'S', 8: 'O', 9: 'C' }[k] || (k === '3' && WK.cards[j.card_number] ? 'X' : null) || (k === '4' && SS[j.card_number] ? 'C' : null); if (!t) continue;   // G units: only the new ones the wiki has (older ones are rows already)   // G units stay outside the pool (they are rows already)
  const nos = (jaNos.get(j.card_name) || []).filter(n => n !== j.card_number && (crestT ? n.startsWith(j.card_number) : !/\/T\d+/.test(n)));
  if (!crestT && nos.some(n => linked.has(n))) continue;   // a reprint of a card already in the pool
  const ic = String(j.skill_icon || ''); let fl = ''; if (/ブースト/.test(ic)) fl += 'b'; if (/インターセプト/.test(ic)) fl += 'i'; if (/トリプル/.test(ic)) fl += '3'; else if (/ツイン/.test(ic)) fl += '2'; if (/ペルソナライド/.test(ic)) fl += 'p'; if (/【永】：センチネル/.test(j.text || '')) fl += 's';
  const trig = { 'クリティカルトリガー': 'crit', 'ヒールトリガー': 'heal', 'ドロートリガー': 'draw', 'フロントトリガー': 'front', 'オーバートリガー': 'over' }[String(j.card_trigger || '').replace(/[＋+].*$/, '').trim()] || (/^クリティカル/.test(j.card_trigger) ? 'crit' : /^ヒール/.test(j.card_trigger) ? 'heal' : /^ドロー/.test(j.card_trigger) ? 'draw' : /^フロント/.test(j.card_trigger) ? 'front' : /^オーバー/.test(j.card_trigger) ? 'over' : 0);
  const nat = NATJ[j.country] || j.country || null;
  if (!crestT) extraSeen.add(sp(j.card_name));
  if (SS[j.card_number]) {   // Stride Decksets (DZ-SS20 Altmile / DZ-SS21 Ahsha): skills from the Japanese wording (our rendering, tools/sscomp.mjs)
    const { name, res } = ssCompile(j.card_number); const w = wikiCard(j.card_number);
    const race = t === 'C' ? '' : (w && w.race) || (/SS21/.test(j.card_number) ? 'Bioroid' : 'Human');
    const r = [j.card_number, name, t, natIdx(nat), raceIdx(race), t === 'C' ? null : int(j.grade), t === 'U' || t === 'X' ? int(j.power) : null, int(j.shield), fl, trig || 0, '', 0, nos, 0];
    if (res.ast) { if (t === 'X') res.ast.scost = res.ast.scost || (w && w.scost) || undefined; r[14] = addAst(res.ast); st.ssFull++; } else st.ssFail++;
    for (const f of res.fail || []) FL.push({ k: f.key, n: name, set: j.card_number.split('/')[0], l: f.line, why: f.why, at: f.at, nm: f.nm });
    while (r.length < 15) r.push(null); r[15] = 1;
    const i = db.rows.push(r) - 1; have.add(name.toLowerCase()); jp.link.push([j.card_number, j.card_name, jaPic(j)]); img.push(0); st.ssRows++;
    const CL = { 'ロイヤルパラディン': 'Royal Paladin', 'ネオネクタール': 'Neo Nectar' }; const cl = CL[j.clan]; if (cl && t !== 'C') db.clans[i] = cl;
    const ci = /《([^》]+)》のみに属するなら、このカードは《\1》のみに属する/.exec(j.text || ''); if (ci && CL[ci[1]]) db.clans[i] = '~' + CL[ci[1]];   // "if your vanguard is only X, this card is only X" 
    continue;
  }
  const w = wikiCard(j.card_number);
  if (w && !have.has(w.name.toLowerCase())) {   // the wiki has an English translation: a full row (skills compiled from the wiki wording, marked as wiki)
    const r = [j.card_number, w.name, t, natIdx(w.nation || nat), raceIdx(w.race), int(j.grade), t === 'U' || t === 'X' ? int(j.power) : null, int(j.shield), fl, trig || 0, '', trig === 'over' ? 1 : 0, nos, 0];
    const rec = { name: w.name, type: KIND[k] || 'Normal Unit', race: w.race, effect: w.effect };
    let res = { none: 1 }; if (w.effect.trim()) { try { res = compileCard(rec, races); } catch (x) { res = { fail: [{ why: 'crash', line: String(x.message) }] }; } for (const f of res.fail || []) FL.push({ k: f.key, n: w.name, set: j.card_number.split('/')[0], l: f.line, why: f.why, at: f.at, nm: f.nm }); if (res.ast && (res.ast.t || res.ast.on || res.ast.m)) res.ast = { a: [res.ast] }; else if (res.ast && !res.ast.a) res.ast.a = []; }
    if (w.scost) { if (res.ast) res.ast.scost = w.scost; else if (res.part) res.part.scost = w.scost; else res = { ast: { a: [], scost: w.scost } }; }
    if (res.ast) { r[14] = addAst(res.ast); st.wikiFull++; if (res.fail) st.wikiPart++; } else if (res.part) { r[14] = addAst(res.part); st.wikiPart++; } else if (!res.none) st.wikiFail++;
    while (r.length < 15) r.push(null); r[15] = 1;
    db.rows.push(r); have.add(w.name.toLowerCase()); jp.link.push([j.card_number, j.card_name, jaPic(j)]); img.push(0); st.wikiRows++;
    continue;
  }
  jp.extra.push([j.card_number, j.card_name, t, nat, int(j.grade), t === 'U' || t === 'X' ? int(j.power) : null, int(j.shield), fl, trig || 0, jaPic(j), nos]);
  st.jpExtra++;
}
fs.writeFileSync(U('../src/db.json'), JSON.stringify(db)); fs.writeFileSync(U('../src/jp.json'), JSON.stringify(jp)); fs.writeFileSync(U('../src/img.json'), JSON.stringify(img));
fs.writeFileSync(U('../data/renames.json'), JSON.stringify([...renames].filter(([o]) => !FRAG[o])));
fs.writeFileSync(U('../data/frags.json'), JSON.stringify(FRAG));
fs.writeFileSync(U('../data/upd-fails.jsonl'), FL.map(x => JSON.stringify(x)).join('\n'));
const ex = {}; for (const x of jp.extra) { const s = x[0].split('/')[0]; ex[s] = (ex[s] || 0) + 1; }
console.log(Object.assign({}, st, { noJp: st.noJp.length, rows: db.rows.length, asts: asts.length, unreadable: FL.length }), 'jp-only by set', ex);
if (process.argv[2] === 'nojp') console.log(st.noJp.join('\n'));
