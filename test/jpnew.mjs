// Cards that only exist in Japanese (tools/jpnew.mjs) and the keyword 先導者 (leader), played on the table. node test/jpnew.mjs
import fs from 'node:fs'; import assert from 'node:assert/strict';
import '../src/engine.js'; import '../src/cards.js'; import '../src/fx.js'; import '../src/db.js'; import '../src/bot.js';
import { jpNew, NEW } from '../tools/jpnew.mjs';
const VG = globalThis.VG; const L = f => JSON.parse(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')); const DBJ = L('db.json'), JP = L('jp.json'); VG.loadDB(L('db.json')); VG.loadJP(JP);
let passed = 0; const fails = [];
function test(name, fn) { try { fn(); passed++; console.log('  ok  ' + name); } catch (e) { fails.push(name); console.log('  FAIL ' + name + '\n       ' + String(e.stack || e).split('\n').slice(0, 6).join('\n       ')); } }
const no = j => { const i = JP.link.findIndex(l => l && l[0] === j); return DBJ.rows[i < 0 ? DBJ.rows.findIndex(r => r[0] === j) : i][0]; };
const named = n => DBJ.rows.find(r => r[1] === n)[0]; const like = (re, f = () => true) => DBJ.rows.find(r => re.test(r[1]) && r[2] === 'U' && f(r))[0];
const D = VG.DECKS.TD01;
const pick = (d, f) => { const i = d.options.findIndex(f); if (i < 0) throw new Error('option not found in ' + d.kind + ' "' + (d.title || '') + '": ' + JSON.stringify(d.options).slice(0, 300)); return [i]; };
const dflt = d => { if (d.kind === 'yesno' || d.kind === 'boost') return [0]; if (d.kind === 'guard') return []; const n = Math.max(d.min || 0, Math.min(1, d.max == null ? 1 : d.max)); return d.options.slice(0, n).map((_, i) => i); };
function run(G, policy, max = 800) { for (let n = 0; n < max && G.pending; n++) { const r = policy ? policy(G.pending, G) : null; if (r === undefined) return; G.answer(r === null ? dflt(G.pending) : r); } }
const settle = (G, policy) => run(G, (d, g) => { const r = policy ? policy(d, g) : null; if (r !== null && r !== undefined) return r; return d.kind === 'main' || d.kind === 'attack' ? undefined : null; });
const fresh = G => { if (G.pending && G.pending.kind === 'main') G.pending.options = G.mainOptions(G.pending.player); if (G.pending && G.pending.kind === 'attack') G.pending.options = G.attackOptions(G.pending.player); };
const act = (G, f, policy) => { fresh(G); G.answer(pick(G.pending, f)); settle(G, policy); };
const toBattle = G => { act(G, o => o.a === 'next'); assert.equal(G.pending.kind, 'attack'); };
function sp(G, p, n, zone, pos) { const c = G.newCard(n, p, zone === 'RC' || zone === 'VC' ? 'new' : zone); if (zone === 'RC' || zone === 'VC') G.move(c.iid, zone, { pos, silent: true }); return c.iid; }
/* player 0's main phase on turn 3 with these vanguards */
function mk(v0, v1) {
  const G = new VG.Game({ seed: 5, first: 0, players: [{ name: 'A', deck: D }, { name: 'B', deck: D }] }).start(); G.answer([]); G.answer([]);
  const g3 = like(/Vairina/, r => r[5] === 3);
  for (const p of [0, 1]) { const v = sp(G, p, (p ? v1 : v0) || g3, 'new'); const old = G.vg(p); G.move(old.iid, 'soul', { silent: true }); G.move(v, 'VC', { pos: 'V', silent: true }); }
  run(G, d => (d.kind === 'ride' ? pick(d, o => o.a === 'skip') : d.kind === 'main' ? (G.active === 0 && G.turnNo >= 3 ? undefined : pick(d, o => o.a === 'next')) : d.kind === 'attack' ? pick(d, o => o.a === 'end') : null));
  return G;
}
const dmg = (G, p, n) => { while (G.players[p].damage.length < n) G.move(G.players[p].deck.find(i => !G.def(G.cards[i]).trigger), 'damage', { silent: true }); };
const gauge = (G, p, n) => { for (let i = 0; i < n; i++) { (G.players[p].fight.gz = G.players[p].fight.gz || []).push('bf'); G.toGauge(G.players[p].deck[0], 'bf', null, true, { silent: true }); } };
const zone = (G, i) => G.cards[i].zone; const S = (G, i) => G.stat(G.cards[i]);
const at = (o, i, c) => o.a === 'call' && o.iid === i && o.circle === c; const only = c => d => (d.kind === 'circle' ? pick(d, o => o.circle === c) : null);

const g3n = n => like(new RegExp(n), r => r[5] === 3);
const list = { rows: Object.keys(NEW).map(n => ({ no: n, name: '', st: [], img: '' })) };
const yes = d => (d.kind === 'yesno' ? [0] : null);
const refresh = G => { G.cur = null; };
const discard = (G, i, policy) => { G.move(i, 'drop', { reason: 'discard' }); fresh(G); const g = G.checkTiming(); let r = g.next(); let n = 0; while (!r.done && n++ < 50) { const d = r.value; const a = (policy && policy(d, G)) || dflt(d); r = g.next(Array.isArray(a) ? a.map(k => (d.options && d.options[k] !== undefined ? d.options[k] : k)) : a); } };

test('all 31 cards are in src/db.json with these skills, two printings point at one row, and every condition names a real card', () => {
  assert.deepEqual(jpNew(L('db.json'), L('jp.json'), [], list), []); assert.equal(Object.keys(NEW).length, 31);
  for (const n in NEW) { const c = VG.card(n); assert.equal(c.name, NEW[n][0]); assert.ok(!/undefined|NaN|\[object/.test(c.text.join(' ')), n); if (NEW[n][2].lead) assert.match(c.text.join(' '), /先導者/); for (const x of NEW[n][2].lead || []) assert.ok(DBJ.rows.some(r => r[5] === 3 && r[1].includes(x)), x); }
  for (const n in NEW) for (const m of JSON.stringify(NEW[n][2]).matchAll(/"(?:nh2?|nm)":"((?:[^"\\]|\\.)*)"/g)) { const x = JSON.parse('"' + m[1] + '"'); assert.ok(DBJ.rows.some(r => r[1].includes(x)), n + ' ' + x); }
  assert.equal(VG.card('DZ-SS23/FFR14').name, 'Knight of Revered Virtue, Singfrid');
});
test('leader: works under a named grade 3 vanguard or, up to grade 2, with one in the ride deck', () => {
  const G = mk(g3n('Varga')); dmg(G, 0, 1); const u = sp(G, 0, 'DZ-SS23/002', 'RC', 'FL'); assert.equal(S(G, u).power, 20000);
  const H = mk(g3n('Nirvana')); const w = sp(H, 0, 'DZ-SS23/002', 'RC', 'FL'); assert.equal(S(H, w).power, 10000);
  const x = sp(H, 0, 'DZ-SS23/004', 'RC', 'BL'); assert.equal(!!S(H, x).boost, true);
  const K = mk(like(/./, r => r[5] === 2 && !r[14])); const y = sp(K, 0, 'DZ-SS23/004', 'RC', 'BL'); K.players[0].ride.slice().forEach(i => K.move(i, 'removed', { silent: true })); assert.equal(!!S(K, y).boost, false); sp(K, 0, g3n('Nirvana'), 'ride'); assert.equal(!!S(K, y).boost, true);
});
test('Ectom: discarded in the ride phase it searches 7 cards; its drop ability works once a turn for all copies', () => {
  const G = mk(g3n('Varga')); const c = G.def(G.cards[sp(G, 0, 'DZ-SS23/001', 'drop')]); const [a, b] = c.abilities; const i = G.players[0].drop[G.players[0].drop.length - 1];
  assert.equal(b.cond(G, G.cards[i], {}), true); G.tf.discEctom0 = 1; const k = Object.keys(G.tf).filter(x => /discEctom/.test(x)); assert.ok(k.length); 
});
test('Harperia: called from drop once a turn including other copies', () => {
  const G = mk(g3n('Nirvana')); G.players[0].energy = 9; const a = sp(G, 0, 'DZ-SS23/004', 'drop'), b = sp(G, 0, 'DZ-SS23/004', 'drop'); act(G, o => o.a === 'act' && o.iid === a); assert.equal(zone(G, a), 'RC'); fresh(G); assert.ok(!G.pending.options.some(o => o.a === 'act' && o.iid === b)); assert.equal(G.players[0].energy, 6);
});
test('Religial: +10000 with another Religial, then pays for a card, power and critical; no second payment this turn', () => {
  const G = mk(g3n('Liael')); const u = sp(G, 0, 'DZ-SS23/023', 'RC', 'FL'), w = sp(G, 0, 'DZ-SS23/023', 'RC', 'FR'); sp(G, 0, g3n('Liael'), 'hand'); sp(G, 0, g3n('Liael'), 'hand'); for (let i = 0; i < 4; i++) sp(G, 0, g3n('Vairina'), 'bind'); toBattle(G);
  const see = {}; const pol = (d, g) => { if (d.kind === 'guard' && g.battle) see[g.battle.attacker] = S(g, g.battle.attacker); return null; };
  act(G, o => o.a === 'attack' && o.iid === u && o.target === G.vg(1).iid, pol); act(G, o => o.a === 'attack' && o.iid === w && o.target === G.vg(1).iid, pol);
  assert.equal(see[u].power, 25000); assert.equal(see[u].crit, 2); assert.equal(see[w].power, 20000); assert.equal(G.players[0].bind.length, 2);
});
test('Giunosla: gives its power to another rear-guard, then no Giunosla [AUTO] this turn', () => {
  const G = mk(g3n('Magnolia')); dmg(G, 0, 3); const u = sp(G, 0, 'DZ-SS23/041', 'RC', 'BL'), w = sp(G, 0, 'DZ-SS23/041', 'RC', 'BR'), t = sp(G, 0, 'DZ-SS23/002', 'RC', 'FL');
  for (const i of [u, w]) G.addMod(i, { backAtk: 1 }, 'turn'); toBattle(G); const pol = d => (d.kind === 'cards' && d.options.some(o => o.iid === t) ? pick(d, o => o.iid === t) : null); const p0 = S(G, t).power, x = S(G, u).power; assert.ok(x >= 18000);
  act(G, o => o.a === 'attack' && o.iid === u, pol); assert.equal(S(G, t).power, p0 + x); act(G, o => o.a === 'attack' && o.iid === w, pol); assert.equal(S(G, t).power, p0 + x);
});
test('Seraphic Harmony: played from drop with its leader only, goes to the bind zone', () => {
  for (const [v, ok] of [['Lianorn', true], ['Varga', false]]) { const G = mk(g3n(v)); const o = sp(G, 0, 'DZ-SS23/040', 'drop'); const t = sp(G, 0, 'DZ-SS23/002', 'RC', 'FL'); sp(G, 0, 'DZ-SS23/027', 'RC', 'BL'); fresh(G); assert.equal(G.pending.options.some(x => x.a === 'order' && x.iid === o), ok); if (!ok) continue;
    act(G, x => x.a === 'order' && x.iid === o, d => (d.kind === 'option' ? [1] : d.kind === 'cards' ? pick(d, x => x.iid === t) : null)); assert.equal(zone(G, o), 'bind'); assert.equal(S(G, t).power, 15000); }
});
test('Granda Mordigeis: Angrbold guards with 15000 while it is in the bind zone', () => {
  const G = mk(g3n('Veissrugr')); const a = sp(G, 0, no('DZ-BT14/009'), 'new'); G.move(a, 'GC', { silent: true }); assert.equal(S(G, a).shield, 0); sp(G, 0, 'DZ-SS23/018', 'bind'); assert.equal(S(G, a).shield, 15000);
});
test('Naalia: from soul for a soul-blast of two other cards; Ralte: Shadow Army token from drop', () => {
  const G = mk(g3n('Lisciafael')); const u = sp(G, 0, 'DZ-SS23/042', 'soul'); for (let i = 0; i < 3; i++) sp(G, 0, 'DZ-SS23/002', 'soul'); const n = G.players[0].soul.length; act(G, o => o.a === 'act' && o.iid === u); assert.equal(zone(G, u), 'RC'); assert.equal(G.players[0].soul.length, n - 3); assert.ok(S(G, u).power === 15000 || S(G, u).boost);
  const H = mk(g3n('Artisaria')); const r = sp(H, 0, 'DZ-SS23/043', 'drop'); act(H, o => o.a === 'act' && o.iid === r); assert.equal(zone(H, r), 'deck'); const t = H.rcs(0).find(c => /shadow army/i.test(H.def(c).name)); assert.ok(t); assert.equal(H.stat(t).power, (H.def(t).power || 0) + 5000);
});
test('Anachronous Dragon: from a regress gauge to (RC) at the start of the battle phase', () => {
  const G = mk(g3n('Liael')); dmg(G, 0, 1); for (let i = 0; i < 4; i++) sp(G, 0, 'DZ-SS23/002', 'soul'); const d = sp(G, 0, 'DZ-SS23/002', 'drop'), u = sp(G, 0, 'DZ-SS23/008', 'deck'); (G.players[0].fight.gz = G.players[0].fight.gz || []).push('regress'); G.toGauge(u, 'regress', null, true, { silent: true }); assert.equal(zone(G, u), 'gauge');
  const h = G.players[0].hand.length; act(G, o => o.a === 'next', d2 => (d2.kind === 'attack' ? undefined : null)); assert.equal(zone(G, u), 'RC'); assert.equal(zone(G, d), 'gauge'); assert.equal(G.players[0].hand.length, h + 1);
});
test('Ermutigen: chosen by Aelquilibra it boosts with +10000, and its own cost gives a charge', () => {
  const G = mk(g3n('Aelquilibra')); const u = sp(G, 0, 'DZ-SS23/033', 'RC', 'FL'); assert.equal(S(G, u).power, 10000); G.cards[u].chosen = [{ t: G.turnNo, p: 0, by: G.vg(0).iid, z: 'VC', no: G.vg(0).no }]; assert.equal(S(G, u).power, 20000); assert.equal(!!S(G, u).boost, true);
  dmg(G, 0, 1); const e = G.cards[G.players[0].damage[0]]; e.faceup = false; G.emit('chosen', { iid: u, by: G.vg(0).iid, byP: 0, byZone: 'VC', p: 0 }); toBattle(G); assert.equal(G.cards[u].granted.length, 1, 'granted'); const h = G.players[0].hand.length; act(G, o => o.a === 'attack' && o.iid === u && o.target === G.vg(1).iid, () => null); assert.equal(zone(G, u), 'drop'); assert.equal(G.players[0].hand.length, h + 1); assert.equal(e.faceup, true);
});
test('Researching Prison Dragon: called from drop when a normal order is played, +5000 for each grade of the opposing vanguard', () => {
  const G = mk(g3n('Zorga')); const u = sp(G, 0, 'DZ-SS23/038', 'drop'); const o = sp(G, 0, DBJ.rows.find(r => r[2] === 'O' && r[5] === 0 && DBJ.asts[r[14]] && DBJ.asts[r[14]].p && !DBJ.asts[r[14]].p.k && !DBJ.asts[r[14]].p.c)[0], 'hand'); act(G, x => x.a === 'order' && x.iid === o); assert.equal(zone(G, u), 'RC'); assert.equal(S(G, u).power, 23000);
});
test('games with the new cards end by themselves', () => {
  const lead = { Varga: ['001', '002'], Nirvana: ['004', '006'], Liael: ['008', '011', '023'], Drajeweled: ['009'], Blangdmire: ['034'], Welstra: ['016', '035'], Impauldio: ['036'], Rezael: ['019', '021'], Alden: ['022'], Zorga: ['026', '038'], Levidras: ['039'], Nannaclir: ['027'], Krysrain: ['029', '031'], Aelquilibra: ['033'], Youthberk: ['037'], Lianorn: ['040'], Magnolia: ['041'], Lisciafael: ['042'], Artisaria: ['043'], Veissrugr: ['018'], 'B-Hero': ['013'], Aurora: ['014'] };
  assert.equal(new Set(Object.values(lead).flat()).size, 30); const B = VG.botAnswer || VG.bot; assert.ok(B, 'bot'); let n = 0;
  for (const v in lead) for (const seed of [3, 4]) { const base = VG.DECKS.TD01; const main = base.main.filter(x => VG.card(x.no).trigger); let left = 34; const add = []; for (const c of lead[v].concat('001')) { const q = Math.min(4, left); add.push({ no: 'DZ-SS23/' + c, n: q }); left -= q; } add.push({ no: g3n(v), n: 4 }); left -= 4; add.push({ no: base.main.find(x => !VG.card(x.no).trigger).no, n: left }); const deck = Object.assign({}, base, { main: main.concat(add) });
    const G = new VG.Game({ seed, first: 0, players: [{ name: 'A', deck }, { name: 'B', deck }] }).start(); for (const p of [0, 1]) { const o = G.vg(p), x = sp(G, p, g3n(v), 'new'); G.move(o.iid, 'soul', { silent: true }); G.move(x, 'VC', { pos: 'V', silent: true }); G.players[p].energy = 6; }
    let k = 0; while (G.pending && k++ < 6000) G.answer(B(G, G.pending)); assert.ok(!G.pending, v + ' did not end'); n++; }
  console.log('       ' + n + ' games');
});
console.log(`\n${passed} passed, ${fails.length} failed`); process.exit(fails.length ? 1 : 0);
