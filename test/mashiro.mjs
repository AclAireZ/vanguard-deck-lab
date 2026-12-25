// Dissonance of a Hollow World "forte" Mashiro Kurata (DZ-BT08/EX01EN) against her official wording: battle-phase skill (condition, attacks from the back row,
// +5000 against grade 3, persona ride also for the back row), abilities taken from "Incomplete Metamorphosis" in the soul, and the other way to pay the ACT cost.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../src/engine.js'; import '../src/cards.js'; import '../src/fx.js'; import '../src/db.js'; import '../src/bot.js';
const VG = globalThis.VG; VG.loadDB(JSON.parse(fs.readFileSync(new URL('../src/db.json', import.meta.url), 'utf8')));
const no = name => { const r = VG.DB.byName[name]; if (!r) throw new Error('card not in the list: ' + name); return r.no; };
const M = no('Dissonance of a Hollow World "forte" Mashiro Kurata'), INC = no('Incomplete Metamorphosis, Mashiro Kurata'), SONG = no("Today's Merry go rounD");
const TOKO = no('Footprints of One "forte" Toko Kirigaya'), RUI = no('A Butterfly\'s Dream "forte" Rui Yashio');
let passed = 0; const fails = [];
function test(name, fn) { try { fn(); passed++; if (!process.env.QUIET) console.log('  ok  ' + name); } catch (e) { fails.push(name); console.log('  FAIL ' + name + '\n       ' + String(e.stack || e).split('\n').slice(0, 6).map(l => l.slice(0, 300)).join('\n       ')); } }
const D = VG.DECKS.TD01;
const pick = (d, f) => { const i = d.options.findIndex(f); if (i < 0) throw new Error('option not found in ' + d.kind + ' "' + (d.title || '') + '": ' + JSON.stringify(d.options).slice(0, 300)); return [i]; };
function dflt(d) { if (d.kind === 'yesno' || d.kind === 'boost') return [0]; if (d.kind === 'guard') return []; const n = Math.max(d.min, Math.min(1, d.max)); return d.options.slice(0, n).map((_, i) => i); }
function run(G, policy, max = 800) { for (let n = 0; n < max && G.pending; n++) { const r = policy ? policy(G.pending, G) : null; if (r === undefined) return; G.answer(r === null ? dflt(G.pending) : r); } }
const settle = (G, policy) => run(G, (d, g) => { const r = policy ? policy(d, g) : null; if (r !== null && r !== undefined) return r; return d.kind === 'main' || d.kind === 'attack' ? undefined : null; });
function sp(G, p, cardNo, zone, pos, o) { const c = G.newCard(cardNo, p, zone === 'RC' || zone === 'VC' ? 'new' : zone); if (zone === 'RC' || zone === 'VC') G.move(c.iid, zone, Object.assign({ pos, silent: true }, o || {})); return c.iid; }
function dmg(G, p, n) { for (let k = 0; k < n; k++) { const i = G.players[p].deck.find(x => !G.def(G.cards[x]).trigger); G.move(i, 'damage', { silent: true }); } }
const plain = G => G.players[0].deck.concat(G.players[1].deck).map(i => G.cards[i]).filter(c => !G.def(c).trigger);
/* a fight at player 0's main phase, turn 3; player 0's vanguard is `vgNo`, the opponent's a plain grade 3; the decks hold no triggers on top (checks stay quiet) */
function mk(vgNo, seed = 7) {
  const G = new VG.Game({ seed, first: 0, players: [{ name: 'A', deck: D }, { name: 'B', deck: D }] }).start();
  G.answer([]); G.answer([]);
  for (const p of [0, 1]) { const g3 = G.players[p].ride.map(i => G.cards[i]).find(c => G.grade(c) === 3) || G.players[p].deck.map(i => G.cards[i]).find(c => G.grade(c) === 3); const old = G.vg(p); G.move(old.iid, 'soul', { silent: true }); if (p === 0 && vgNo) sp(G, 0, vgNo, 'VC', 'V'); else G.move(g3.iid, 'VC', { pos: 'V', silent: true }); for (const c of G.players[p].ride.slice()) if (G.def(G.cards[c]).type === 'crest') G.move(c, 'crest', { silent: true }); }
  run(G, d => (d.kind === 'ride' ? pick(d, o => o.a === 'skip') : d.kind === 'main' ? (G.active === 0 && G.turnNo >= 3 ? undefined : pick(d, o => o.a === 'next')) : d.kind === 'attack' ? pick(d, o => o.a === 'end') : null));
  for (const p of [0, 1]) { const P = G.players[p]; P.deck.sort((a, b) => (G.def(G.cards[a]).trigger ? 1 : 0) - (G.def(G.cards[b]).trigger ? 1 : 0)); }   // triggers to the bottom
  return G;
}
/* skills that wait after the table was changed by hand resolve at the next action: a harmless manual action (look at the top card) lets them run */
const flush = (G, policy) => { G.answer([-1, VG.MAN.op.look, 1]); settle(G, policy); refresh(G); };
const refresh = G => { const d = G.pending; if (d.kind === 'main') d.options = G.mainOptions(d.player); else if (d.kind === 'attack') d.options = G.attackOptions(d.player); };
const toBattle = G => { refresh(G); G.answer(pick(G.pending, o => o.a === 'next')); settle(G); assert.equal(G.pending.kind, 'attack'); refresh(G); };
const attack = (G, a, policy) => { refresh(G); G.answer(pick(G.pending, o => o.a === 'attack' && o.iid === a && o.target === G.vg(1).iid)); settle(G, policy); refresh(G); };
const pw = (G, i) => G.stat(G.cards[i]).power; const P = (G, p) => G.players[p];
const plainRG = (G, p, pos) => { const c = plain(G).find(c => c.owner === p && c.zone === 'deck' && G.grade(c) <= 2); G.move(c.iid, 'RC', { pos, silent: true }); return c.iid; };

const song = G => { const i = sp(G, 0, SONG, 'RC', 'BC'); if (G.cards[i].zone !== 'music') { G.move(i, 'music', { silent: true, pos: 'BC' }); } return i; };
const back = (G, i) => !!G.stat(G.cards[i]).backAtk;

test('all units "forte" with different names + the song: back row attacks, +5000 against grade 3', () => {
  const G = mk(M); const v = G.vg(0).iid; song(G); const f = sp(G, 0, TOKO, 'RC', 'FL'), b = sp(G, 0, RUI, 'RC', 'BR'); const p0 = pw(G, b), v0 = pw(G, v);
  toBattle(G); assert.ok(back(G, b) && back(G, f) && back(G, v)); assert.equal(pw(G, b), p0 + 5000); assert.equal(pw(G, v), v0 + 5000);
  assert.ok(G.pending.options.some(o => o.a === 'attack' && o.iid === b), 'the back row unit is offered as an attacker');
});
test('vanguard alone with the song: the condition holds', () => { const G = mk(M); song(G); toBattle(G); assert.ok(back(G, G.vg(0).iid)); });
test('two units with the same name: nothing', () => { const G = mk(M); song(G); const a = sp(G, 0, TOKO, 'RC', 'FL'); sp(G, 0, TOKO, 'RC', 'BR'); toBattle(G); assert.ok(!back(G, a)); });
test('a rear-guard with the vanguard\'s name: nothing', () => { const G = mk(M); song(G); const a = sp(G, 0, M, 'RC', 'FL'); toBattle(G); assert.ok(!back(G, a)); });
test('a unit without "forte": nothing', () => { const G = mk(M); song(G); const a = sp(G, 0, TOKO, 'RC', 'FL'); plainRG(G, 0, 'BR'); toBattle(G); assert.ok(!back(G, a)); });
test('without the song: nothing', () => { const G = mk(M); const a = sp(G, 0, TOKO, 'RC', 'FL'); toBattle(G); assert.ok(!back(G, a)); });
test('opponent vanguard below grade 3: back row attacks, no +5000', () => {
  const G = mk(M); song(G); const b = sp(G, 0, RUI, 'RC', 'BR'); const g2 = G.players[1].deck.concat(G.players[1].soul).map(i => G.cards[i]).find(c => G.grade(c) === 2 && G.def(c).type === 'unit'); G.move(G.vg(1).iid, 'soul', { silent: true }); G.move(g2.iid, 'VC', { pos: 'V', silent: true });
  const p0 = pw(G, b); toBattle(G); assert.ok(back(G, b)); assert.equal(pw(G, b), p0);
});
test('persona ride this turn: the back row gets its +10000 too', () => {
  const G = mk(M); song(G); const f = sp(G, 0, TOKO, 'RC', 'FL'), b = sp(G, 0, RUI, 'RC', 'BR'); const b0 = pw(G, b), f0 = pw(G, f); G.activatePersona(0);
  assert.equal(pw(G, f), f0 + 10000); assert.equal(pw(G, b), b0, 'back row not before the skill'); toBattle(G); assert.equal(pw(G, b), b0 + 15000); assert.equal(pw(G, f), f0 + 15000);
});
test('ACT of "Incomplete Metamorphosis" only with that card in the soul; paid with a trigger unit from hand instead of the counter-blast', () => {
  const act = G => { refresh(G); return G.pending.options.findIndex(o => o.a === 'act' && o.iid === G.vg(0).iid); };
  const G = mk(M); const trig = G.players[0].deck.map(i => G.cards[i]).find(c => G.def(c).trigger).iid;
  for (const i of G.players[0].hand.slice()) G.move(i, 'deck', { silent: true });
  G.players[0].damage.forEach(i => { G.cards[i].faceup = false; });
  G.move(trig, 'hand', { silent: true }); assert.equal(act(G), -1, 'no card in the soul'); sp(G, 0, INC, 'soul'); const n = act(G); assert.ok(n >= 0, 'offered: payable with the trigger unit');
  G.answer([n]); settle(G); assert.equal(G.cards[trig].zone, 'soul');
  const H = mk(M); sp(H, 0, INC, 'soul'); for (const i of H.players[0].hand.slice()) H.move(i, 'deck', { silent: true }); H.players[0].damage.forEach(i => { H.cards[i].faceup = false; }); assert.equal(act(H), -1, 'nothing to pay with');
});
console.log('\n' + passed + ' passed, ' + fails.length + ' failed'); if (fails.length) process.exitCode = 1;
