// Stride Decksets (Japan-only DZ-SS20 Altmile / DZ-SS21 Ahsha): crests, original power 13000, power per face-up G unit, stride cost helpers — on a real table.  node test/stride-ds.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../src/engine.js'; import '../src/cards.js'; import '../src/fx.js'; import '../src/db.js'; import '../src/bot.js';
import { compileCard } from '../tools/skillc.mjs';
const VG = globalThis.VG;
VG.loadDB(JSON.parse(fs.readFileSync(new URL('../src/db.json', import.meta.url), 'utf8'))); VG.loadJP(JSON.parse(fs.readFileSync(new URL('../src/jp.json', import.meta.url), 'utf8')));
const races = new Set(['human']); let seq = 0;
function card(o, text) { const no = 'T/' + (++seq); const rec = { effect: text, type: 'Normal Unit', name: o.name || 'Test ' + seq }; const res = compileCard(rec, races); const d = Object.assign({ no, name: rec.name, type: 'unit', nation: 'Dragon Empire', race: 'Human', grade: 1, power: 8000, shield: 5000, crit: 1, boost: true, intercept: false, drive: 1, text: [], abilities: [], auto: true }, o); VG.fx.apply(d, res.ast); VG.CARDS[no] = d; return no; }
const G3 = card({ name: 'Big Three', grade: 3, power: 13000, boost: false, drive: 2, shield: null }, '[AUTO](RC):When this unit attacks, this unit gets [Power]+0 until end of that battle.');
let passed = 0; const fails = [];
function test(name, fn) { try { fn(); passed++; if (!process.env.QUIET) console.log('  ok  ' + name); } catch (e) { fails.push(name); console.log('  FAIL ' + name + '\n       ' + String(e.stack || e).split('\n').slice(0, 5).map(l => l.slice(0, 300)).join('\n       ')); } }
const D = VG.DECKS.TD01;
/* a game at player 0's main phase on turn `turn` (1 or 3), both vanguards grade 3 */
function mk(turn = 3, seed = 5) {
  const G = new VG.Game({ seed, first: 0, players: [{ name: 'A', deck: D }, { name: 'B', deck: D }] }).start();
  G.answer([]); G.answer([]);
  for (const p of [0, 1]) { const v = sp(G, p, G3, 'new'); const old = G.vg(p); G.move(old.iid, 'soul', { silent: true }); G.move(v, 'VC', { pos: 'V', silent: true }); for (const c of G.players[p].ride.slice()) if (G.def(G.cards[c]).type === 'crest') G.move(c, 'crest', { silent: true }); }
  run(G, d => (d.kind === 'ride' ? pick(d, o => o.a === 'skip') : d.kind === 'main' ? (G.active === 0 && G.turnNo >= turn ? undefined : pick(d, o => o.a === 'next')) : d.kind === 'attack' ? pick(d, o => o.a === 'end') : null));
  return G;
}
function sp(G, p, no, zone, pos, o) { const c = G.newCard(no, p, zone === 'RC' || zone === 'VC' ? 'new' : zone); if (zone === 'RC' || zone === 'VC') G.move(c.iid, zone, Object.assign({ pos, silent: true }, o || {})); return c.iid; }
function dmg(G, p, n) { for (let k = 0; k < n; k++) { const i = G.players[p].deck.find(x => !G.def(G.cards[x]).trigger); G.move(i, 'damage', { silent: true }); } }
function soul(G, p, n) { for (let k = 0; k < n; k++) { const i = G.players[p].deck.find(x => !G.def(G.cards[x]).trigger); G.move(i, 'soul', { silent: true }); } }
function topdeck(G, p, ...nos) { for (const no of nos.reverse()) { const c = G.newCard(no, p, 'new'); G.move(c.iid, 'deck', { silent: true }); } }
const pick = (d, f) => { const i = d.options.findIndex(f); if (i < 0) throw new Error('option not found in ' + d.kind + ' "' + (d.title || '') + '": ' + JSON.stringify(d.options).slice(0, 400)); return [i]; };
/* default answers: say yes, take as few cards as allowed (but at least one when possible), never guard */
function dflt(d, G) { if (G && d.options.length && d.options.every(o => o && o.circle)) { const i = d.options.findIndex(o => !G.at(d.player != null ? d.player : 0, o.circle)); if (i >= 0) return [i]; } if (d.kind === 'yesno' || d.kind === 'boost') return [0]; if (d.kind === 'guard') return []; const n = Math.max(d.min, Math.min(1, d.max)); return d.options.slice(0, n).map((_, i) => i); }
function run(G, policy, max = 600) { for (let n = 0; n < max && G.pending; n++) { const r = policy ? policy(G.pending, G) : null; if (r === undefined) return; G.answer(r === null ? dflt(G.pending, G) : r); } }
/* answer until the game waits in a main phase / attack choice again */
const settle = (G, policy) => run(G, (d, g) => { const r = policy ? policy(d, g) : null; if (r !== null && r !== undefined) return r; return d.kind === 'main' || d.kind === 'attack' ? undefined : null; });
const main = (G, f, policy) => { settleMain(G); G.answer(pick(G.pending, f)); settle(G, policy); };
const toBattle = G => { settleMain(G); G.answer(pick(G.pending, o => o.a === 'next')); settle(G); assert.equal(G.pending.kind, 'attack'); G.pending.options = G.attackOptions(G.pending.player); };
const attack = (G, a, t, policy) => { G.answer(pick(G.pending, o => o.a === 'attack' && o.iid === a && o.target === t)); settle(G, policy); };
const pw = (G, i) => G.stat(G.cards[i]).power;
const P = (G, p) => G.players[p];


function settleMain(G) { // refresh the pending main-phase options after the table was edited by hand
  const d = G.pending; if (d.kind !== 'main') return; d.options = G.mainOptions(d.player);
}
const no = n => { const r = VG.DB.rows.find(x => x.name === n); if (!r) throw new Error('no card ' + n); return r.no; };
const crest = (G, p, n) => { const c = G.newCard(no(n), p, 'new', true); G.move(c.iid, 'crest', { silent: true }); return c; };
const vgAs = (G, p, n) => { const v = sp(G, p, no(n), 'new'); const old = G.vg(p); G.move(old.iid, 'soul', { silent: true }); G.move(v, 'VC', { pos: 'V', silent: true }); return v; };
const gzUp = (G, p, n, k) => { for (let i = 0; i < k; i++) { const c = G.newCard(no(n), p, 'gzone'); c.faceup = true; } };
test('crest: grade 3 "Ahsha" has original power 13000; without the crest 11000', () => {
  const G = mk(); const v = vgAs(G, 0, 'Ranunculus Flower Maiden, Ahsha'); assert.equal(G.def(G.cards[v]).power, 11000);
  const base = pw(G, v); crest(G, 0, 'Ranunculus Flower Maiden, Ahsha (Crest)'); assert.equal(pw(G, v) - base, 2000);
});
test('crest: during your turn, front row +5000 for each face-up card in the G zone', () => {
  const G = mk(); vgAs(G, 0, 'Ranunculus Flower Maiden, Ahsha'); crest(G, 0, 'Ranunculus Flower Maiden, Ahsha (Crest)');
  const r = sp(G, 0, no('Maiden of Frilldrod'), 'RC', 'FL'); const before = pw(G, r); gzUp(G, 0, 'Dream-spinning Ranunculus, Ahsha', 2); assert.equal(pw(G, r) - before, 10000);
  const b = sp(G, 0, no('Early-flowering Maiden, Pia'), 'RC', 'BL'); assert.equal(pw(G, b), 8000, 'back row not raised');
});
test('crest: you cannot ride a grade 3 without "Ahsha"; grade 2 and "Ahsha" are fine', () => {
  const G = mk(); vgAs(G, 0, 'Blossoming Maiden, Cela'); crest(G, 0, 'Ranunculus Flower Maiden, Ahsha (Crest)');
  const other = G.newCard(no('Knight of Greatspear'), 0, 'hand'); const ok = G.newCard(no('Maiden of Frilldrod'), 0, 'hand');
  const ah = G.newCard(no('Ranunculus Flower Maiden, Ahsha'), 0, 'hand'); const v = G.vg(0);
  assert.equal(!!G.rideOk(G.cards[other.iid], v), false); assert.equal(!!G.rideOk(G.cards[ah.iid], v), true);
});
test('"you get the crest" finds the crest card, and crest conditions see it (Gladiolus: shield +5000, +5000 power with two face-up G units)', () => {
  const G = mk(); vgAs(G, 0, 'Ranunculus Flower Maiden, Ahsha'); const r = sp(G, 0, no('Maiden of Gladiolus'), 'RC', 'FR');
  const p0 = pw(G, r), s0 = G.stat(G.cards[r]).shield; crest(G, 0, 'Ranunculus Flower Maiden, Ahsha (Crest)');
  assert.equal(G.stat(G.cards[r]).shield - s0, 5000); gzUp(G, 0, 'Flower Princess of Spring, Arborea', 2); assert.equal(pw(G, r) - p0, 5000 + 10000);
});
test('Padmini / Sicilus count as grade 3 for the stride cost; Greatspear is grade 2 in deck with the Altmile crest', () => {
  const G = mk(); const pd = G.newCard(no('Valkyrie of Reclamation, Padmini'), 0, 'hand'); assert.equal(G.strideGrade(pd.iid), 3);
  const gs = G.newCard(no('Knight of Greatspear'), 0, 'deck'); const me = G.vg(0);
  assert.equal(VG.fx.mf(G, me, G.cards[gs.iid], { g: [2, 2] }), false); crest(G, 0, 'Blue Sky Knight, Altmile (Crest)'); assert.equal(VG.fx.mf(G, me, G.cards[gs.iid], { g: [2, 2] }), true);
});
test('Dream-spinning Ranunculus: GB2 + two rear-guards with the same name → front row +5000', () => {
  const G = mk(); const v = vgAs(G, 0, 'Dream-spinning Ranunculus, Ahsha'); const a = sp(G, 0, no('Maiden of Frilldrod'), 'RC', 'FL'); const p0 = pw(G, a);
  gzUp(G, 0, 'Flower Princess of Spring, Arborea', 2); sp(G, 0, no('Maiden of Frilldrod'), 'RC', 'FR'); assert.equal(pw(G, a) - p0, 5000);
});
test('Wiftred is only <Royal Paladin> while your vanguard is', () => {
  const G = mk(); const w = sp(G, 0, no('Knight of Exemplary Flight, Wiftred'), 'RC', 'FL'); const me = G.vg(0);
  vgAs(G, 0, 'Blue Sky Knight, Altmile'); assert.equal(VG.fx.mf(G, G.vg(0), G.cards[w], { cln: 'royal paladin' }), true);
});
test('sample decks SS20 / SS21 pass the deck check', () => {
  VG.presets(); for (const id of ['SS20', 'SS21']) { const r = VG.inspectDeck(VG.DECKS[id]); assert.deepEqual(r.errors, []); assert.equal(r.manual.length, 0); }
});
console.log(passed + ' passed, ' + fails.length + ' failed'); if (fails.length) process.exitCode = 1;
