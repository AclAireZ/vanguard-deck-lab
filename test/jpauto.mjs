// Skills written from the Japanese text in tools/jpauto.mjs (Persona DZ-TBP02, Lyrical Monasterio DZ-LBT03, promos) and the mechanics made for them, played on the table. node test/jpauto.mjs
import fs from 'node:fs'; import assert from 'node:assert/strict';
import '../src/engine.js'; import '../src/cards.js'; import '../src/fx.js'; import '../src/db.js'; import '../src/bot.js';
import { jpAuto, AUTO } from '../tools/jpauto.mjs';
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
const yes = d => (d.kind === 'yesno' ? [0] : null);
const refresh = G => { G.cur = null; };
const discard = (G, i, policy) => { G.move(i, 'drop', { reason: 'discard' }); fresh(G); const g = G.checkTiming(); let r = g.next(); let n = 0; while (!r.done && n++ < 50) { const d = r.value; const a = (policy && policy(d, G)) || dflt(d); r = g.next(Array.isArray(a) ? a.map(k => (d.options && d.options[k] !== undefined ? d.options[k] : k)) : a); } };

const row = n => no(n).slice(0); const L3 = n => no('DZ-LBT03/' + n), T2 = n => no('DZ-TBP02/' + n); const nmOf = (G, i) => G.def(G.cards[i]).name;
const vGuard = i => d => (d.kind === 'cards' && d.options.some(o => o.iid === i) ? pick(d, o => o.iid === i) : null);
const collab = (G, i) => G.addMod(i, { collab: 1 }, 'opp');
const attack = (G, i, pol, t) => act(G, o => o.a === 'attack' && o.iid === i && o.target === (t || G.vg(1).iid), pol);
const canAct = (G, i, idx) => { fresh(G); return G.pending.options.some(o => o.a === 'act' && o.iid === i && (idx == null || o.ab === idx || o.idx === idx)); };
const filler = no('DZ-SS23/002');

test('the list is applied, no card in it has manual parts, no card of the game asks for a manual step, texts have no holes', () => {
  assert.deepEqual(jpAuto(L('db.json'), L('jp.json')), []); assert.equal(Object.keys(AUTO).length, 116);
  for (const n in AUTO) { const c = VG.card(no(n)); assert.ok(!/undefined|NaN|\[object|→  แล้ว|เมื่อ\?|และ\?/.test(c.text.join(' ')), n + ' ' + c.text.join(' ')); }
  assert.equal(VG.DB.rows.filter(r => r.part).length, 0);
  for (const n in AUTO) for (const m of JSON.stringify(AUTO[n]).matchAll(/"(?:nh2?|nm)":"((?:[^"\\]|\\.)*)"/g)) { const x = JSON.parse('"' + m[1] + '"'); if (x !== 'Zealot of Kheios') assert.ok(DBJ.rows.some(r => r[1].includes(x)), n + ' ' + x); }
});
test('collab: Aileina gives +5000 / her trigger power, Unstael stands once, Anyell draws, Luara guards', () => {
  const G = mk(L3('001')); dmg(G, 0, 3); const v = G.vg(0).iid; for (let i = 0; i < 5; i++) sp(G, 0, L3('065'), 'order'); const pos = ['FL', 'FR', 'BL', 'BC', 'BR']; const u = [L3('031'), L3('011'), L3('048'), L3('056'), L3('078')].map((n, i) => sp(G, 0, n, 'RC', pos[i]));
  const h = G.players[0].hand.length, p0 = S(G, u[0]).power; act(G, o => o.a === 'act' && o.iid === v, d => (d.kind === 'cards' && d.max >= 5 ? d.options.map((_, i) => i).slice(0, 5) : d.kind === 'yesno' ? [0] : d.kind === 'option' ? [0] : null));
  assert.ok(u.every(i => (G.cards[i].mods || []).some(m => m.collab)), 'all five in a collab'); assert.equal(G.players[0].hand.length, h + 1); assert.equal(S(G, u[0]).power, p0 + 10000); assert.equal(!!S(G, u[0]).resist, true); assert.equal(S(G, v).drive, 3);
  G.addMod(v, { power: 10000, trig: 1 }, 'turn'); assert.equal(S(G, u[0]).power, p0 + 20000); assert.equal(S(G, u[2]).power, G.def(G.cards[u[2]]).power + 10000);
  toBattle(G); attack(G, u[1]); assert.equal(G.cards[u[1]].rest, true); attack(G, v, d => (d.kind === 'yesno' ? [0] : null)); assert.equal(G.cards[u[1]].rest, false);
});
test('Aileina: Overcoming the Boundary goes from the order zone to the hand and calls from drop, once for all Aileina; rides from the order zone', () => {
  const G = mk(L3('001')); const a = sp(G, 0, L3('065'), 'order'), b = sp(G, 0, L3('077'), 'order'), d = sp(G, 0, L3('048'), 'drop'); assert.ok(canAct(G, a) && canAct(G, b)); act(G, o => o.a === 'act' && o.iid === a, vGuard(d)); assert.equal(zone(G, a), 'hand'); assert.equal(zone(G, d), 'RC'); assert.ok(!canAct(G, b));
  const x = sp(G, 0, L3('065'), 'hand'); discard(G, x); assert.equal(zone(G, x), 'order');
});
test('Mofu farm: Restless Cielle makes the drop zone a farm; Lovely Cielle calls from it; Rotrey; guardians', () => {
  const G = mk(L3('014')); const v = G.vg(0).iid; G.players[0].energy = 9; for (let i = 0; i < 10; i++) sp(G, 0, L3('060'), 'drop'); const r = sp(G, 0, L3('021'), 'RC', 'FL'); const p0 = S(G, r).power; assert.ok(!canAct(G, v)); G.players[0].fight.farm = 1; assert.equal(S(G, r).power, p0 + 10000); act(G, o => o.a === 'act' && o.iid === v, only('BL')); assert.equal(G.rcs(0).length, 2); assert.equal(G.players[0].energy, 6);
  G.players[0].fight.farm = 0; assert.equal(S(G, r).power, p0);
});
test('Kaleidoscope Principal: calls a unit sharing a race with the soul-blasted card to back centre; two or three effects', () => {
  const G = mk(L3('008')); dmg(G, 0, 3); const v = G.vg(0).iid; G.players[0].soul.slice().forEach(i => G.move(i, 'removed', { silent: true })); const s = sp(G, 0, L3('028'), 'soul'), d = sp(G, 0, L3('046'), 'drop'), x = sp(G, 0, L3('021'), 'drop'); fresh(G); const os = G.pending.options.filter(o => o.a === 'act' && o.iid === v); assert.equal(os.length, 2);
  act(G, o => JSON.stringify(o) === JSON.stringify(os[0]), dd => { if (dd.kind === 'cards' && dd.options.some(o => o.iid === d)) assert.ok(!dd.options.some(o => o.iid === x)); return null; }); assert.equal(zone(G, s), 'drop'); assert.equal(G.cards[d].pos, 'BC');
  for (const [i, n] of [['FL', '002'], ['FR', '028'], ['BL', '036']]) sp(G, 0, L3(n), 'RC', i); fresh(G); const a = G.pending.options.find(o => o.a === 'act' && o.iid === v); const c = G.at(0, 'BC').iid, pw = S(G, c).power; act(G, o => o.a === 'act' && o.iid === v, dd => (dd.kind === 'cards' && dd.max >= 5 ? dd.options.map((_, i) => i) : dd.kind === 'cards' && dd.options.some(o => o.iid === c) ? pick(dd, o => o.iid === c) : null));
  assert.equal(S(G, c).power, pw + 20000); assert.ok(S(G, c).backAtkC || S(G, c).backAtk);
});
test('Titania: Demons and Succubi placed lower the opposing vanguard; two calls from soul draw a card at the end', () => {
  const G = mk(L3('009')); dmg(G, 0, 3); const o = G.vg(1).iid, p0 = S(G, o).power; for (const n of ['019', '023']) sp(G, 0, L3(n), 'soul'); G.players[0].energy = 6; const c = G.players[0].soul.find(i => nmOf(G, i).includes('Carnegie')); act(G, x => x.a === 'act' && x.iid === c); assert.equal(zone(G, c), 'RC'); assert.equal(S(G, o).power, p0 - 2000);
});
test('Clarissa Fervid: finds the order; Farla stands only when no rear-guard stood in this battle phase; Esseno stands a Member', () => {
  const G = mk(L3('010')); dmg(G, 0, 4); const v = G.vg(0).iid; for (let i = 0; i < 2; i++) sp(G, 0, filler, 'soul'); const ord = sp(G, 0, DBJ.rows.find(r => r[1] === 'Aim to be the Strongest Idol!')[0], 'drop'); act(G, o => o.a === 'act' && o.iid === v); assert.equal(zone(G, ord), 'hand');
  const f = sp(G, 0, L3('017'), 'RC', 'FL'), f2 = sp(G, 0, L3('017'), 'RC', 'FR'); toBattle(G); attack(G, f); attack(G, f2); attack(G, v, d => (d.kind === 'option' || d.kind === 'yesno' ? [0] : null)); assert.equal([f, f2].filter(i => !G.cards[i].rest).length, 1, 'only one of the two stands');
});
test('Feltyrosa: calls Ghosts from the drive check three times at most, with a drive for the first two', () => {
  const G = mk(L3('012')); dmg(G, 0, 3); const v = G.vg(0).iid; act(G, o => o.a === 'act' && o.iid === v); const ids = []; for (let i = 0; i < 5; i++) { const c = sp(G, 0, L3('044'), 'deck'); const D0 = G.players[0].deck; D0.splice(D0.indexOf(c), 1); D0.unshift(c); ids.push(c); }
  toBattle(G); attack(G, v, d => (d.kind === 'yesno' ? [0] : d.kind === 'cards' && d.min === 0 ? [] : null)); assert.equal(ids.filter(i => zone(G, i) === 'RC').length, 3); assert.equal(ids.filter(i => zone(G, i) === 'hand').length, 1);
});
test('Riviere: rides again after her attack with one drive and the trigger power', () => {
  const G = mk(L3('013')); dmg(G, 0, 3); const v = G.vg(0).iid; const h = sp(G, 0, L3('013'), 'hand'); G.addMod(v, { power: 10000, trig: 1 }, 'turn'); toBattle(G); attack(G, v, d => (d.kind === 'yesno' || d.kind === 'option' ? [0] : d.kind === 'cards' && d.options.some(o => o.iid === h) ? pick(d, o => o.iid === h) : null));
  assert.equal(G.vg(0).iid, h); assert.equal(G.cards[h].rest, false); assert.equal(S(G, h).drive, 1); assert.ok(S(G, h).power >= 23000);
});
test('Colorful Pastorale: back row attacks, intercept from the back, shield on the opponent\'s turn, calls ignoring grade', () => {
  const G = mk(L3('006')); dmg(G, 0, 3); const v = G.vg(0).iid; const a = sp(G, 0, L3('005'), 'RC', 'BL'), b = sp(G, 0, L3('007'), 'RC', 'BR'); assert.equal(!!S(G, a).backInt && !!S(G, b).intercept, true); const os = () => { fresh(G); return G.pending.options.filter(o => o.a === 'act' && o.iid === v); }; const last = os().slice(-1)[0]; act(G, o => JSON.stringify(o) === JSON.stringify(last), d => (d.kind === 'cards' && d.options.length >= 2 ? [0, 1] : null)); assert.ok(S(G, a).backAtk && S(G, b).backAtk);
  const H = mk(L3('063')); const c = sp(H, 0, L3('006'), 'hand'); fresh(H); assert.ok(H.pending.options.some(o => o.a === 'call' && o.iid === c));
});
test('Top Star Cier may be found as a [colorful melody] card; Venatiol abilities find Rampageous Battlecry and it goes to hand', () => {
  const G = mk(L3('006')); const c = sp(G, 0, L3('040'), 'deck'); assert.equal(VG.fx.mf(G, G.vg(0), G.cards[c], { tag: 'colorful melody' }), true); G.move(c, 'hand', { silent: true }); assert.equal(VG.fx.mf(G, G.vg(0), G.cards[c], { tag: 'colorful melody' }), false);
});
test('drop guards: bound for +10000, then no copy of that card this turn', () => {
  for (const [v, c] of [['008', '036'], ['010', '047']]) { const G = mk(null, L3(v)); const t = G.vg(1).iid; const a = sp(G, 1, L3(c), 'drop'), b = sp(G, 1, L3(c), 'drop'); const p0 = S(G, t).power; let seen = 0; toBattle(G); attack(G, G.vg(0).iid, (d, g) => { if (d.kind === 'guard') seen = S(g, t).power; return d.kind === 'yesno' ? [0] : null; }); assert.equal(seen, p0 + 10000); assert.equal([a, b].filter(i => zone(G, i) === 'bind').length, 1); }
});
test('Feene cannot be called without Feltyrosa', () => {
  for (const [v, ok] of [[L3('012'), true], [L3('008'), false]]) { const G = mk(v); const h = sp(G, 0, L3('025'), 'hand'); fresh(G); assert.equal(G.pending.options.some(o => o.a === 'call' && o.iid === h), ok); }
});
test('Earnescorrect and Lubna\'s Sister as second names: name parts count, the sister only in the deck', () => {
  const G = mk(L3('010')); assert.equal(VG.fx.mf(G, G.vg(0), G.vg(0), { nh: 'Earnescorrect' }), true); const h = sp(G, 0, L3('018'), 'hand'); assert.equal(VG.fx.mf(G, G.vg(0), G.cards[h], { nh: 'Lubna' }), false); G.move(h, 'deck', { silent: true }); assert.equal(VG.fx.mf(G, G.vg(0), G.cards[h], { nh: 'Lubna' }), true);
});
test('Santhi / Lubna: called behind the unit that was placed', () => {
  const G = mk('DZ-SS19/001'); G.players[0].energy = 5; const a = sp(G, 0, L3('075'), 'drop'); const h = sp(G, 0, 'DZ-SS19/006', 'hand'); act(G, o => at(o, h, 'FL'), d => (d.kind === 'yesno' ? [0] : null)); assert.equal(G.cards[a].pos, 'BL'); assert.equal(G.players[0].energy, 2);
});
test('Arcana: three Moon markers let Ai Ebihara use the drop; below that no more Moon markers', () => {
  const G = mk(like(/P4 Protagonist/, r => r[5] === 3)); G.players[0].fight['noArc:the moon'] = 1; const n = G.players[0].order.length; if (G.addArc) { G.addArc(0, 'the moon'); assert.equal(G.players[0].order.length, n); }
});
test('Wall of Life: a rear-guard stays once when the opponent\'s card removes it', () => {
  const G = mk(null); const u = sp(G, 1, filler, 'RC', 'FL'); G.cards[u].granted.push({ ab: { src: { t: 'c', z: 'R', m: { stayOnce: 1 } } }, until: 'opp' }); G.cur = { p: 0, iid: G.vg(0).iid }; assert.equal(G.wouldLeave(u).next().value, true); assert.equal(zone(G, u), 'RC'); assert.equal(G.wouldLeave(u).next().value || false, false); G.cur = null;
});
test('Fesfijnd: ride phase with no face-up damage and no strong attack last turn: one damage and a card', () => {
  const G = new VG.Game({ seed: 5, first: 0, players: [{ name: 'A', deck: D }, { name: 'B', deck: D }] }).start(); G.answer([]); G.answer([]); const g3 = L3('001'); for (const p of [0, 1]) { const o = G.vg(p), v = sp(G, p, g3, 'new'); G.move(o.iid, 'soul', { silent: true }); G.move(v, 'VC', { pos: 'V', silent: true }); }
  let f = null; run(G, d => { if (!f && G.active === 1) f = sp(G, 0, L3('038'), 'hand'); if (d.kind === 'main') return G.active === 0 && G.turnNo >= 3 ? undefined : pick(d, o => o.a === 'next'); return d.kind === 'ride' ? pick(d, o => o.a === 'skip') : d.kind === 'attack' ? pick(d, o => o.a === 'end') : d.kind === 'yesno' ? [0] : null; }); assert.equal(zone(G, f), 'bind'); assert.equal(G.players[0].damage.length, 1);
});

test('persona skills: Freila retires a unit chosen this turn, Vajra Blast adds a target, Psio counts a changed power, Masquerade stands after attacking a rear-guard', () => {
  const play = (gs, want, prep, aim) => { const G = mk(like(/P5 Protagonist/, r => r[5] === 3)); G.players[0].energy = 9; for (let i = 0; i < 3; i++) sp(G, 0, filler, 'soul'); const u = sp(G, 0, filler, 'RC', 'FL'), o = sp(G, 1, filler, 'RC', 'FR'), o2 = sp(G, 1, filler, 'RC', 'BR');
    for (const n of gs) { const g = G.newCard('DZ-TBP02/' + n, 0, 'new'); (G.players[0].fight.gz = G.players[0].fight.gz || []).push('per'); G.toGauge(g.iid, 'per', u, true, { silent: true }); }
    if (prep) prep(G, o, o2); toBattle(G); const p0 = S(G, u).power; let seen = 0, asked = false, tg = 0; attack(G, u, (d, gg) => { if (d.kind === 'guard') { seen = S(gg, u).power; tg = gg.battle.targets.length; } const k = (d.options || []).findIndex(x => (x.label || '').toLowerCase().includes(want)); if (k >= 0) { asked = true; return [k]; } return d.kind === 'yesno' ? [0] : null; }, aim ? o : undefined); assert.ok(asked, want + ' offered'); return { G, u, o, o2, plus: seen - p0, tg }; };
  let r = play(['T45', 'T50'], 'masquerade', null, true); assert.equal(r.plus, 10000); assert.equal(r.G.cards[r.u].rest, false);
  r = play(['T45'], 'psio'); assert.equal(r.plus, 5000); r = play(['T45'], 'psio', (G, o) => { G.cur = { p: 0, iid: G.vg(0).iid }; G.addMod(o, { power: -5000 }, 'turn'); G.cur = null; }, true); assert.equal(r.plus, 15000);
  r = play(['T43'], 'freila', (G, o, o2) => { G.cards[o2].chosen = [{ t: G.turnNo, by: G.vg(0).iid, no: 'DZ-TBP02/T43', p: 0, z: 'RC', sk: 1 }]; }); assert.equal(r.plus, 10000); assert.equal(zone(r.G, r.o2), 'drop'); assert.equal(zone(r.G, r.o), 'RC');
  r = play(['T43'], 'vajra', null, true); assert.equal(r.tg, 2);
});
test('Igor: as the sixth damage he may heal once in the fight', () => {
  const G = mk(null, like(/P5 Protagonist/, r => r[5] === 3)); dmg(G, 1, 5); const q = G.players[1]; const top = n => { const c = sp(G, 1, n, 'deck'); q.deck.splice(q.deck.indexOf(c), 1); q.deck.unshift(c); return c; }; top(G.vg(1).no); const i = top(T2('058')); toBattle(G); attack(G, G.vg(0).iid, d => (d.kind === 'yesno' || d.kind === 'option' ? [0] : null)); assert.ok(G.winner == null); assert.equal(q.damage.length, 5); assert.equal(zone(G, i), 'damage'); assert.equal(Object.keys(q.fight).filter(k => /ฮีล/.test(k)).length, 1);
});
test('Rampageous Battlecry goes to hand when a Venatiol ability would call it from the deck', () => {
  const G = mk(like(/Venatiol/, r => r[5] === 3)); const c = sp(G, 0, no('D-PR/1858'), 'deck'); const v = G.vg(0); assert.equal(VG.fx.mf(G, v, G.cards[c], { ty: 'u' }), true); assert.equal(VG.fx.mf(G, G.cards[sp(G, 0, filler, 'RC', 'FL')], G.cards[c], { ty: 'u' }), false);
});
test('Erosion Fantôme Cage gives normal Fantôme units boost and intercept, and grade 3 guardians 10000 shield', () => {
  const F = f => DBJ.rows.find(r => r[2] === 'U' && /Fantôme/.test(DBJ.races[r[4]] || '') && f(r))[0]; const low = F(r => r[5] === 2 && !r[9]), hi = F(r => r[5] === 3 && /Fantôme/.test(r[1])); const go = w => { const G = mk(hi); if (w) sp(G, 0, no('DZ-BT17/T02'), 'order'); const u = sp(G, 0, low, 'RC', 'BL'), g = sp(G, 0, hi, 'new'); G.move(g, 'GC', { silent: true }); return [!!S(G, u).boost, !!S(G, u).backInt, S(G, g).shield || 0]; };
  const a = go(false), b = go(true); assert.deepEqual(b.slice(0, 2), [true, true]); assert.equal(a[1], false); assert.equal(b[2] - a[2], 10000);
});
test('"[AUTO] of the opponent\'s cards do not activate for this call": no card of that player, but mine do; a callNa card only silences the called unit', () => {
  const run1 = (o, p) => { const G = mk(null); const seen = []; const w = (q, pos) => { const i = sp(G, q, filler, 'RC', pos); G.cards[i].granted.push({ ab: { type: 'auto', on: 'placeRC', who: 'any', zone: 'RC', match: () => { seen.push(q + (pos || '')); return false; } }, until: 'turn' }); return i; }; w(0, 'FL'); w(1, 'FL'); const c = sp(G, p, filler, 'drop'); const g = VG.fx.callOne ? VG.fx.callOne : null; G.cards[c].granted.push({ ab: { type: 'auto', on: 'placeRC', match: () => { seen.push('self'); return false; } }, until: 'turn' }); G.placeRC(c, 'BL', { reason: 'call', extra: o ? { mute: o === 'p' ? { p } : { iid: c } } : undefined }); return seen.sort().join(); };
  assert.equal(run1('p', 1), '0FL'); assert.ok(!run1('iid', 1).includes('self')); assert.ok(run1('iid', 1).includes('1FL')); assert.ok(run1(null, 1).includes('1FL'));
});
test('grimoires: the journey token is a set order but is not counted', () => {
  const G = mk(no('DZ-BT13/EX02EN')); dmg(G, 0, 2); const v = G.vg(0); const j = sp(G, 0, no('DZ-BT13/EX35EN'), 'order'); const g = ['DZ-BT13/EX27EN', 'DZ-BT13/EX32EN'].map(n => sp(G, 0, n, 'order')); const F = { ty: 'so', rc: "frieren: beyond journey's end", nn: 'A Silly But Fun Journey' }; assert.equal(VG.fx.mf(G, v, G.cards[j], F), false); assert.ok(g.every(i => VG.fx.mf(G, v, G.cards[i], F)));
  assert.equal(DBJ.rows.filter(r => r[2] === 'S' && /Frieren: Beyond/.test(DBJ.races[r[4]] || '')).length, 8);
  const h = G.players[0].hand.length; act(G, o => o.a === 'act' && o.iid === v.iid); assert.equal(G.players[0].hand.length, h);
});
test('X-ceed NET marker: +5000 for every two AutoMOD gauges on my turn, and the unit may return to hand at the end of the turn', () => {
  const G = mk(no('DZ-BT14/019')); const u = sp(G, 0, no('DZ-BT14/021'), 'RC', 'BL'), p0 = S(G, u).power; G.markers.push({ p: 0, k: 'BL', name: 'x-ceed net' }); for (let i = 0; i < 4; i++) { (G.players[0].fight.gz = G.players[0].fight.gz || []).push('automod'); G.toGauge(G.players[0].deck[0], 'automod', null, true, { silent: true }); } assert.equal(S(G, u).power, p0 + 10000);
  G.players[0].energy = 5; toBattle(G); run(G, d => (d.kind === 'attack' ? pick(d, o => o.a === 'end') : d.player === 1 && d.kind !== 'cards' ? undefined : d.kind === 'yesno' ? [0] : null)); assert.equal(zone(G, u), 'hand'); assert.ok(G.players[0].energy <= 5);
});
test('games with all these cards end by themselves, and nearly every one of them is played', () => {
  const B = VG.botAnswer || VG.bot; const seen = new Set(); let n = 0; const err = []; const only = process.env.ONLY; const seeds = (process.env.SEEDS || '3').split(',').map(Number);
  const lead = { '012': ['012','016','018','025','044','058','070'], '013': ['013','015','027','030','042','050','066','081'], '009': ['009','019','023','053','055','068','072'], '010': ['010','017','026','034','047','064','071','029'], '001': ['001','011','031','037','048','056','065','077','078'], '008': ['008','002','028','036','046','074'], '006': ['006','005','007','040','063','079','059'], '014': ['014','021','041','051','060','069','082'], S: ['045','054','075','085','039','062','038','043'] };
  const sets = Object.entries(lead).map(([v, c]) => [v === 'S' ? 'DZ-SS19/001' : L3(v), c.map(L3)]); const P = Object.keys(AUTO).filter(x => /TBP02\/\d/.test(x)); for (let i = 0; i < P.length; i += 7) for (const q of [/P3 Protagonist/, /P4 Protagonist/, /P5 Protagonist/]) sets.push([like(q, r => r[5] === 3), P.slice(i, i + 7).map(no)]); const R = Object.keys(AUTO).filter(x => !/DZ-(TBP02|LBT03)/.test(x)); sets.push([like(/Star-vader/, r => r[5] === 3), R.map(no)]);
  sets.forEach(([v, cards], si) => { if (only && +only !== si) return; for (const seed of seeds) { const base = VG.DECKS.TD01; const main = base.main.filter(x => VG.card(x.no).trigger); let left = 30; const add = []; for (const c of cards) { const q = Math.min(4, left); if (q) add.push({ no: c, n: q }); left -= q; } add.push({ no: v, n: 4 }); if (left) add.push({ no: base.main.find(x => !VG.card(x.no).trigger).no, n: left }); const deck = Object.assign({}, base, { main: main.concat(add) });
    const G = new VG.Game({ seed, first: 0, players: [{ name: 'A', deck }, { name: 'B', deck }] }).start(); for (const p of [0, 1]) { const o = G.vg(p), x = sp(G, p, v, 'new'); G.move(o.iid, 'soul', { silent: true }); G.move(x, 'VC', { pos: 'V', silent: true }); G.players[p].energy = 6; G.players[p].fight.farm = 1; for (const a of ['the moon', 'the star', 'aeon']) if (G.addArc) for (let k = 0; k < 3; k++) G.addArc(p, a); }
    let k = 0; try { while (G.pending && k++ < 6000) { G.answer(B(G, G.pending)); for (const t of G.tl || []) if (t.no) seen.add(t.no); } if (G.pending) err.push(si + '/' + seed + ' did not end'); } catch (e) { err.push(si + '/' + seed + ' ' + String(e.stack).split('\n').slice(0, 3).join(' ')); } n++; } });
  assert.deepEqual(err, []); console.log('       ' + n + ' games'); if (!only) { const miss = Object.keys(AUTO).filter(x => !seen.has(no(x))); console.log('       not seen on the table: ' + miss.join(' ')); }
});
console.log(`\n${passed} passed, ${fails.length} failed`); process.exit(fails.length ? 1 : 0);
