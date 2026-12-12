// Persona 30th Anniversary (DZ-TBP02): Arcana, Arcana markers, Persona Gauge, [Skill], awaken / transfigure, tiers, Unique Skill, Ace Unit — on a real table.  node test/persona.mjs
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
const gz = (G, iid) => G.gaugeOf(iid, 'per').map(i => G.def(G.cards[i]).name);
const ozNames = (G, p) => P(G, p).order.map(i => G.def(G.cards[i]).name);
/* player 0: vanguard = vgName, energy e, 3 damage face up, soul 4 */
function setup(vgName, o) {
  o = o || {}; const G = mk(); const v = sp(G, 0, no(vgName), 'new'); const old = G.vg(0); G.move(old.iid, 'soul', { silent: true }); G.move(v, 'VC', { pos: 'V', silent: true });
  dmg(G, 0, o.dmg ?? 3); soul(G, 0, o.soul ?? 4); P(G, 0).energy = o.energy ?? 6; return { G, v: G.vg(0).iid };
}
const putOrder = (G, name) => { const c = G.newCard(no(name), 0, 'new', true); G.move(c.iid, 'order', { silent: true }); return c.iid; };
const giveGauge = (G, host, name) => { const c = G.newCard(no(name), 0, 'new', true); G.toGauge(c.iid, 'per', host, false); return c.iid; };

console.log('ride line + token order + Persona Gauge');
test('riding the P3 grade 1 from "The Start of the Dark Hour": SEES token in the order zone, Orpheus (Male) as its Persona Gauge', () => {
  const { G } = setup('P3 Protagonist: The Start of the Dark Hour');
  const g3 = sp(G, 0, no('P3 Protagonist: One Who Confronts "Death"'), 'ride'); const g1 = sp(G, 0, no('P3 Protagonist: One Who Signed the Contract'), 'hand');
  assert.ok(G.superRide(0, g1)); const f = sp(G, 0, no('Akinari Kamiki: Dying Young Man'), 'hand'); main(G, o => o.a === 'call' && o.iid === f && o.circle === 'BL');   // the next action opens a check timing
  assert.deepEqual(ozNames(G, 0), ['SEES']); assert.deepEqual(gz(G, G.vg(0).iid), ['Orpheus (Male)']);
});
test('the vanguard\'s Persona Gauge stays with the vanguard circle when you ride (rules 17.19.2.4)', () => {
  const { G, v } = setup('P3 Protagonist: One Who Signed the Contract'); giveGauge(G, v, 'Orpheus (Male)');
  const g3 = sp(G, 0, no('P3 Protagonist: One Who Confronts "Death"'), 'hand'); assert.ok(G.superRide(0, g3)); settle(G);
  assert.equal(G.cards[v].zone, 'soul'); assert.deepEqual(gz(G, G.vg(0).iid), ['Orpheus (Male)']);
});
test('a rear-guard\'s Persona Gauge leaves with it', () => {
  const { G } = setup('P3 Protagonist: One Who Confronts "Death"'); const y = sp(G, 0, no('Yukari Takeba: Searching for the Truth of Her Father\'s Death'), 'RC', 'FL'); const t = giveGauge(G, y, 'Io');
  G.move(y, 'drop', { reason: 'retire' }); assert.ok(['drop', 'gone'].includes(G.cards[t].zone)); assert.equal(G.cards[t].gh == null || G.cards[t].zone !== 'gauge', true);
});

console.log('Arcana markers');
test('SEES: a <P3> <Social Link> unit placed on (RC) puts the Arcana marker of its Arcana (Yukari → The Lovers); its Persona ability gives Io', () => {
  const { G } = setup('P3 Protagonist: One Who Confronts "Death"'); putOrder(G, 'SEES'); const y = sp(G, 0, no('Yukari Takeba: Searching for the Truth of Her Father\'s Death'), 'hand');
  main(G, o => o.a === 'call' && o.iid === y && o.circle === 'FL');
  assert.equal(G.arcCount(0, 'the lovers'), 1); assert.deepEqual(gz(G, y), ['Io']);
});
test('without a token order nothing puts markers; with SEES a name stops at three', () => {
  const { G } = setup('P3 Protagonist: One Who Confronts "Death"'); const y = sp(G, 0, no('Yukari Takeba: Searching for the Truth of Her Father\'s Death'), 'hand');
  main(G, o => o.a === 'call' && o.iid === y && o.circle === 'FL'); assert.equal(G.arcCount(0), 0);
  putOrder(G, 'SEES'); for (let k = 0; k < 4; k++) { const y2 = sp(G, 0, no('Yukari Takeba: Searching for the Truth of Her Father\'s Death'), 'hand'); main(G, o => o.a === 'call' && o.iid === y2 && o.circle === 'FR'); }
  assert.equal(G.arcCount(0, 'the lovers'), 3);
});
test('Akinari: tiers by "XIX The Sun" markers — 1: intercept from the back row, 2: shield +5000 on (GC), 3: its [AUTO] costs are lost', () => {
  const { G } = setup('P3 Protagonist: One Who Confronts "Death"'); const a = sp(G, 0, no('Akinari Kamiki: Dying Young Man'), 'RC', 'BL');
  assert.ok(!G.stat(G.cards[a]).intercept); P(G, 0).arc = { 'the sun': 1 }; assert.ok(G.stat(G.cards[a]).intercept && G.stat(G.cards[a]).backInt);
  P(G, 0).arc = { 'the sun': 3 }; assert.ok(G.stat(G.cards[a]).autoFree);
});

console.log('[Skill] and persona changes');
test('Orpheus (Male) on the vanguard: when it attacks, choose a [Skill] and use it (Agi: EB1 → +5000)', () => {
  const { G, v } = setup('P3 Protagonist: One Who Confronts "Death"'); giveGauge(G, v, 'Orpheus (Male)'); const p0 = pw(G, v); const e0 = P(G, 0).energy;
  toBattle(G); let seen = 0; G.answer(pick(G.pending, o => o.a === 'attack' && o.iid === v && o.target === G.vg(1).iid));
  run(G, (d, g) => { if (d.kind === 'option' && /Skill/.test(d.title || '')) { const i = d.options.findIndex(o => /Agi/.test(o.label)); return [i]; } if (d.kind === 'guard') { seen = g.stat(g.cards[v]).power; return []; } return d.kind === 'main' || d.kind === 'attack' ? undefined : null; });
  assert.ok(seen >= p0 + 5000, p0 + ' → ' + seen); assert.ok(P(G, 0).energy <= e0 - 1);
});
test('SEES [ACT]: bind a same-name card from drop → awaken Io into Isis (the unit then has two Persona Gauges)', () => {
  const { G } = setup('P3 Protagonist: One Who Confronts "Death"'); const s = putOrder(G, 'SEES'); const y = sp(G, 0, no('Yukari Takeba: Searching for the Truth of Her Father\'s Death'), 'RC', 'FL'); giveGauge(G, y, 'Io');
  sp(G, 0, no('Yukari Takeba: Searching for the Truth of Her Father\'s Death'), 'drop');
  main(G, o => o.a === 'act' && o.iid === s); assert.deepEqual(gz(G, y).sort(), ['Io', 'Isis']); assert.equal(P(G, 0).bind.length, 1);
});
test('Investigation Team: three markers of the unit\'s Arcana → its Persona transfigures (Jiraiya → Susano-o) when a marker is put', () => {
  const { G } = setup('P4 Protagonist: One Who Pursues the Truth'); putOrder(G, 'Investigation Team'); const y = sp(G, 0, no('Yosuke Hanamura: Irreplaceable Partner'), 'RC', 'FL'); giveGauge(G, y, 'Jiraiya');
  P(G, 0).arc = { 'the magician': 2 }; const y2 = sp(G, 0, no('Yosuke Hanamura: Irreplaceable Partner'), 'hand');
  main(G, o => o.a === 'call' && o.iid === y2 && o.circle === 'FR');
  const names = G.rcs(0).flatMap(u => gz(G, u.iid)); assert.ok(names.length >= 2 && names.some(n => n !== 'Jiraiya'), JSON.stringify(names));
});

console.log('Unique Skill, Ace Unit, trigger guards');
test('P1 Protagonist: [Unique Skill] searches a persona-ride card once per fight', () => {
  const { G } = setup('P3 Protagonist: One Who Confronts "Death"'); topdeck(G, 0, no('P3 Protagonist: One Who Confronts "Death"'));
  const a = sp(G, 0, no('P1 Protagonist: Another Self'), 'hand'); const h0 = P(G, 0).hand.length; main(G, o => o.a === 'call' && o.iid === a && o.circle === 'FL'); assert.ok(P(G, 0).fight.uq, 'unique used');
  const b = sp(G, 0, no('P1 Protagonist: Another Self'), 'hand'); const h1 = P(G, 0).hand.length; main(G, o => o.a === 'call' && o.iid === b && o.circle === 'FR'); assert.equal(P(G, 0).hand.length, h1 - 1, 'second one does not search');
});
test('Ace Unit: a deck may hold only one', () => {
  const d = JSON.parse(JSON.stringify(VG.DECKS.TD01)); d.main = d.main.slice(); d.main.push({ no: no('P1 Protagonist: Another Self'), n: 2 });
  assert.ok(VG.inspectDeck(d).errors.some(e => /Ace Unit/.test(e)));
});
test('"Help me, Io!": can be called to (GC) as a Grade 0/[Shield]5000 guardian (trigger order)', () => {
  const d = VG.card(no('Help me, Io!')); assert.equal(d.orderGuard, 5000); assert.equal(d.trigger, 'draw');
});
console.log(passed + ' passed, ' + fails.length + ' failed'); if (fails.length) process.exitCode = 1;
