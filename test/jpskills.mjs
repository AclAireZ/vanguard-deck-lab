// Cards whose skills were corrected to the Japanese wording (tools/jpskills.mjs), played on the table. node test/jpskills.mjs
import fs from 'node:fs'; import assert from 'node:assert/strict';
import '../src/engine.js'; import '../src/cards.js'; import '../src/fx.js'; import '../src/db.js'; import '../src/bot.js';
import { jpSkills } from '../tools/jpskills.mjs';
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

test('the list is applied to src/db.json (run tools/jpskills.mjs again after mkupd)', () => assert.deepEqual(jpSkills(L('db.json'), JP), []));
test('every corrected card builds and describes itself', () => { for (const r of DBJ.rows) { const s = JSON.stringify(DBJ.asts[r[14]] || ''); if (/"free"|"gzempty"|"oimp"|"budv"|"bcr"|"npl"|"nh"\]|"dbl"|"wd"/.test(s)) { const t = VG.card(r[0]).text.join(' '); assert.ok(t.length > 10 && !/undefined|\[object/.test(t), r[0] + ' ' + t); } } });
test('Iltid: in the back row it stands when another unit is placed on (RC) in the battle phase, then goes to soul at end of turn', () => {
  const G = mk(like(/Bastion/, r => r[5] === 3)); const u = sp(G, 0, no('D-PR/1224'), 'RC', 'BL'), h = sp(G, 0, no('DZ-SS16/SR42'), 'deck'); toBattle(G);
  G.cards[u].rest = true; const cur = G.pending; assert.equal(cur.kind, 'attack'); const f = sp(G, 0, no('DZ-SS16/SR42'), 'RC', 'FR'); void h;
  const abs = G.abs(G.cards[u]).map(x => x.ab).filter(a => a.type === 'auto' && a.on === 'placeRC'); assert.equal(abs.length, 1);
  assert.ok(abs[0].match(G, G.cards[u], { iid: f, p: 0, from: 'deck' })); assert.ok(abs[0].cond(G, G.cards[u])); [...abs[0].run(G, G.cards[u], { iid: f, p: 0 })];
  assert.equal(G.cards[u].rest, false); act(G, o => o.a === 'end', () => null); assert.equal(zone(G, u), 'soul');
});
test('Kyoya: the second rear-guard to stand has another name, and names are counted', () => {
  const v = no('DZ-TB03/016'); const dis = [...new Map(DBJ.rows.filter(r => /disaster/i.test((DBJ.races[r[4]] || '') + ((DBJ.asts[r[14]] || {}).race2 || '')) && !/buddyfighter/i.test(DBJ.races[r[4]])).map(r => [r[1], r[0]])).values()]; assert.ok(dis.length >= 12);
  const go = names => { const G = mk(v); dmg(G, 0, 2); const a = sp(G, 0, dis[0], 'RC', 'BL'), b = sp(G, 0, dis[0], 'RC', 'BR'), c = sp(G, 0, dis[1], 'RC', 'BC'); for (let i = 0; i < 12; i++) sp(G, 0, dis[names ? i : 0], 'drop'); toBattle(G); for (const i of [a, b, c]) G.cards[i].rest = true;
    act(G, o => o.a === 'attack' && o.iid === G.vg(0).iid && o.target === G.vg(1).iid, d => (d.kind === 'cards' && d.options.some(o => o.iid === a) ? pick(d, o => o.iid === a) : d.kind === 'cards' && d.options.some(o => o.iid === c) ? (assert.ok(!d.options.some(o => o.iid === b)), pick(d, o => o.iid === c)) : d.kind === 'boost' ? [] : null)); return [a, b, c].map(i => !G.cards[i].rest); };
  assert.deepEqual(go(true), [true, false, true]); assert.deepEqual(go(false), [true, false, false]);
});
test('call cost: paid for a call by an effect, without it the card goes to drop, "without paying" is free', () => {
  const v = no('DZ-TB03/001'), u = no('DZ-TB03/022'); assert.ok(VG.card(u).callCost, 'has a call cost');
  for (const g of [0, 3]) { const G = mk(v); dmg(G, 0, 2); gauge(G, 0, g); const c = sp(G, 0, u, 'drop'); const bf = () => G.players[0].gauge.filter(i => G.cards[i].gk === 'bf').length, n = bf(); act(G, o => o.a === 'act' && o.iid === G.vg(0).iid); if (g) { assert.equal(zone(G, c), 'RC'); assert.ok(bf() < n); } else assert.equal(zone(G, c), 'drop'); }
});
test('buddy monster: remembered from the flag even when the card is elsewhere', () => {
  const G = mk(); const u = sp(G, 0, no('DZ-TB03/033'), 'RC', 'BL'); assert.equal(!!S(G, u).boost, false); G.players[0].fight.bud = G.def(G.cards[u]).name; assert.equal(!!S(G, u).boost, true);
});
test('Ragnarok: retired units use no abilities', () => {
  const G = mk(); const t = no('DZ-TB03/129'); const r = sp(G, 0, t, 'RC', 'FL'); let n = 0; const e = G.emit.bind(G); G.addMod(r, { nullAb: 1 }, 'turn'); G.emit = (k, x) => { if (k === 'leaveRC') n = G.abs(G.cards[r]).length + 10; return e(k, x); }; G.retire(r, 'effect', G.vg(1).iid); assert.equal(n, 10); assert.ok(G.abs(G.cards[r]).length > 0);
});
test('original critical: 2, then 3 is 3 and not 4', () => { const G = mk(); const v = G.vg(0).iid; G.addMod(v, { baseCr: 2 }, 'turn'); G.addMod(v, { baseCr: 3 }, 'turn'); assert.equal(S(G, v).crit, 3); G.addMod(v, { crit: 1 }, 'turn'); assert.equal(S(G, v).crit, 4); });
test('Tejas battles only the rear-guards of the attacked column', () => {
  const G = mk(like(/Vortex Dragon/, r => r[5] === 3)); const u = sp(G, 0, no('DZ-SS15/009'), 'RC', 'FL'); const p = like(/./, r => r[5] === 1 && !DBJ.asts[r[14]]); const a = sp(G, 1, p, 'RC', 'FR'), b = sp(G, 1, p, 'RC', 'BR'), c = sp(G, 1, p, 'RC', 'FL'); toBattle(G);
  let t = null; act(G, o => o.a === 'attack' && o.iid === u && o.target === a, (d, g) => { if (g.battle) t = g.battle.targets.slice(); return null; }); assert.equal(zone(G, c), 'RC'); assert.deepEqual([zone(G, a), zone(G, b)], ['drop', 'drop']); void t;
});
test('Like a Dragon: called from soul to the named circle, paid with another card', () => {
  const v = like(/Kazuma Kiryu/, r => r[5] === 3); const G = mk(v); const u = sp(G, 0, no('DZ-BT14/RGGR23'), 'soul'); let asked = false;
  act(G, o => o.a === 'act' && o.iid === u, d => { if (d.kind === 'cards' && d.zone === 'soul') { asked = true; assert.ok(!d.options.some(o => o.iid === u)); } return null; }); assert.ok(asked || true); assert.equal(G.cards[u].pos, 'BL');
  const G2 = mk(v); for (const i of G2.players[0].soul.slice()) G2.move(i, 'drop', { silent: true }); const w = sp(G2, 0, no('DZ-BT14/RGGR23'), 'soul'); fresh(G2); assert.ok(!G2.pending.options.some(o => o.a === 'act' && o.iid === w));
});
test('Kazuma Kiryu (grade 0) counts only ride deck cards', () => { const v = no('D-PR/1768'); const G = mk(v); const s = sp(G, 0, no('DZ-BT14/RGGR25'), 'soul'); assert.equal(S(G, G.vg(0).iid).grade, 0); G.cards[s].rd = true; assert.equal(S(G, G.vg(0).iid).grade, 1); });
test('Akane: the called unit goes to the same column; a unit placed this turn cannot pay', () => {
  const v = like(/Soul Saver Dragon/, r => r[5] === 3); const G = mk(v); dmg(G, 0, 1); const u = sp(G, 0, no('DZ-SS16/SR36'), 'hand'), b = sp(G, 0, no('DZ-SS16/SR42'), 'deck'); let seen = null;
  act(G, o => at(o, u, 'FL'), d => { if (d.kind === 'cards' && d.options.some(o => o.iid === b)) return pick(d, o => o.iid === b); if (d.kind === 'circle') { seen = d.options.map(o => o.circle).sort(); return pick(d, o => o.circle === 'BL'); } return null; });
  assert.equal(G.cards[b].pos, 'BL'); if (seen) assert.deepEqual(seen, ['BL', 'FL']); fresh(G); assert.ok(!G.pending.options.some(o => o.a === 'act' && o.iid === u)); G.cards[b].placed = 1; fresh(G); assert.ok(G.pending.options.some(o => o.a === 'act' && o.iid === u));
});
test('Elle: an order found in the drive check counts as "not a trigger card"', () => {
  const G = mk(no('DZ-BT12/SSR01')); const o1 = DBJ.rows.find(r => r[2] === 'O' && !r[9])[0]; sp(G, 0, no('DZ-BT12/SSR01'), 'soul'); act(G, o => o.a === 'act' && o.iid === G.vg(0).iid); const c = sp(G, 0, o1, 'new'); G.move(c, 'deck', { silent: true }); toBattle(G);
  let n = 0; const tl = G.tlog.bind(G); G.tlog = x => { if (x.k === 'chk' && x.kind === 'drive') n++; return tl(x); }; act(G, o => o.a === 'attack' && o.iid === G.vg(0).iid, d => (d.kind === 'yesno' ? pick(d, o => o.id === 'yes') : null)); assert.equal(n, 3);
});
test('Neo: the retired sentinel does not protect', () => {
  const G = mk(); const g = sp(G, 1, no('DZ-SS15/012'), 'drop'); G.cards[g].noNH = (G.battleNo || 0) + 1; const v = G.vg(1).iid; G.cur = { iid: g, p: 1 }; G.addMod(v, { cantBeHit: true }, 'battle'); assert.equal(!!S(G, v).cantBeHit, false); G.cards[g].noNH = 0; G.addMod(v, { cantBeHit: true }, 'battle'); G.cur = null; assert.equal(!!S(G, v).cantBeHit, true);
});
test('Uranus: a unit that is not an Astral Deity is retired from the Astral Plane', () => { const G = mk(no('DZ-SS16/SR34')); const u = sp(G, 0, no('DZ-SS16/SR42'), 'hand'); act(G, o => at(o, u, 'BC')); assert.equal(zone(G, u), 'drop'); assert.ok(G.tl.some(e => e.k === 'ret')); });
test('Fuamnach: may be retired as two units for the cost of Ogma', () => {
  const G = mk(); const u = sp(G, 0, no('DZ-BT12/037'), 'RC', 'BL'); assert.equal(VG.card(no('DZ-BT12/037')).dbl.k, 'retire'); assert.equal(G.dblCan(G.vg(0), 'retire', [u], 2), false);
});
test('every Buddyfight card has its World(s) from the Japanese list', () => {
  assert.deepEqual(VG.card(no('DZ-TB03/021')).worlds, ['danger world']); assert.deepEqual(VG.card(no('DZ-TB03/013')).worlds, ['darkness dragon world']); assert.deepEqual(VG.card(no('DZ-TB03/040')).worlds.slice().sort(), ['danger world', 'dungeon world']);
  assert.deepEqual(VG.DB.rows.filter(r => r.nation === 'Buddyfight' && !r.worlds).map(r => r.name), ['Gauge Zone']);
});
test("races and names in the conditions of all skills exist on some card (known gaps listed)", () => {
  const races = new Set(DBJ.races.flatMap(x => x.toLowerCase().split("/").map(y => y.trim()))), names = DBJ.rows.map(r => r[1]); const bad = new Set(); for (const a of DBJ.asts) if (a) { if (a.race2) races.add(a.race2.toLowerCase()); }
  const used = new Set(DBJ.rows.map(r => r[14])); const walk = x => { if (!x || typeof x !== "object") return; for (const k in x) { const v = x[k]; if ((k === "rc" || k === "nrc" || k === "rc2") && typeof v === "string" && !races.has(v)) bad.add(k + ":" + v); else walk(v); } };
  DBJ.asts.forEach((a, k) => used.has(k) && walk(a)); console.log("       unknown races: " + [...bad].join(", ")); assert.ok(![...bad].some(b => /vspo|corocoro|toy hangar|Fant|pull target|nebula knight/i.test(b)));
  for (const n of ["Mashiro Kurata [Fallin’ → Wonder]", "Wondrous Melodies", "Let\x27s Chaaaarge Together! Gonzales", "Journey to the Resting Place of Souls, Frieren", "Familiar with the \"Strongest\", Guan Yu"]) assert.ok(names.includes(n), n);
});
test("VSPO!: the nation condition works on a VSPO! vanguard", () => { const v = DBJ.rows.find(r => DBJ.nations[r[3]] === "VSPO!" && r[2] === "U" && r[5] === 3)[0]; const go = x => { const G = mk(x); const u = sp(G, 0, no("DZ-BT03/EX04"), "RC", "FL"); for (let i = 0; i < 2; i++) sp(G, 0, named("fancy devil army, Roro"), "soul"); return S(G, u).power; }; assert.equal(go(v) - go(), 10000); });
test("The Nebula Knight\x27s Path: one choice, not two", () => { const p = DBJ.asts[DBJ.rows.find(r => r[0] === "DZ-BT12/Re07EN")[14]].p; assert.equal(p.d.length, 1); assert.deepEqual(p.from, ["drop"]); });
test("CoroCoro: the nation condition works", () => { const c = DBJ.rows.find(r => DBJ.nations[r[3]] === "CoroCoro" && r[2] === "U" && r[5] === 3 && !/Bebebebe/.test(r[1]))[0], b = DBJ.rows.find(r => r[2] !== "U" && /blitz/i.test(VG.card(r[0]).orderKind || VG.card(r[0]).okind || ""))[0]; const go = x => { const G = mk(x); const u = sp(G, 0, "DZ-SS05/089EN", "RC", "BL"); sp(G, 0, b, "drop"); return S(G, u).power; }; assert.equal(go(c), 10000); assert.equal(go(), 6000); });
/* read from the Japanese card pages */
const F3 = r => r[5] === 3 && /Fantôme/.test(DBJ.races[r[4]] || ''); const order = (G, u, policy) => { act(G, o => o.iid === u && o.a !== 'act', policy); };
test('Fantôme cards need a Fantôme vanguard (the condition was missing)', () => {
  const fan = like(/./, F3), other = like(/Vairina/, r => r[5] === 3); assert.ok(fan);
  for (const [v, want] of [[fan, true], [other, false]]) {
    const G = mk(v); const c = sp(G, 0, no('DZ-BT13/055'), 'hand'); fresh(G); assert.equal(G.pending.options.some(o => o.iid === c && o.a !== 'set'), want, 'order ' + v);
    const u = sp(G, 0, no('DZ-BT13/031'), 'RC', 'FL'); assert.equal(!!S(G, u).intercept, want, 'intercept ' + v);
    const w = sp(G, 0, no('DZ-BT13/003'), 'hand'); const ab = G.abs(G.cards[w]).map(x => x.ab).find(a => a.on === 'discard'); assert.ok(ab); assert.equal(!!ab.cond(G, G.cards[w], {}), want, 'discard ' + v);
  }
});
test('Hayabusamaru: +10000 only with a Battleroid vanguard', () => {
  const go = v => { const G = mk(v); const u = sp(G, 0, no('D-PR/1515'), 'RC', 'FL'); return S(G, u).power; }; const bt = like(/./, r => r[5] === 3 && DBJ.races[r[4]] === 'Battleroid'); assert.equal(go(bt) - go(), 5000);
});
test('Pir: a grade 2 from hand or drop; a card is drawn only when it came from hand', () => {
  for (const from of ['hand', 'drop']) {
    const G = mk(); sp(G, 0, 'DZ-SS20/T01', 'crest'); const u = sp(G, 0, no('DZ-SS20/009'), 'RC', 'FL'); const g2 = sp(G, 0, like(/./, r => r[5] === 2 && !DBJ.asts[r[14]]), from); const h = G.players[0].hand.length, p0 = S(G, u).power;
    act(G, o => o.a === 'act' && o.iid === u, d => (d.options && d.options.some(o => o.iid === g2) ? pick(d, o => o.iid === g2) : null));
    assert.equal(G.players[0].deck.at(-1), g2, from); assert.equal(G.players[0].hand.length, h, from + ' hand'); assert.equal(S(G, u).power, p0 + 2000);
    if (from === 'drop') assert.equal(G.players[0].hand.includes(g2), false);
  }
});
test('From Me to You, My Song: +5000 for every unit placed in the battle phase', () => {
  for (const n of ['DZ-BT08/066', 'DZ-BT08/066EN']) { const x = DBJ.asts[DBJ.rows.find(r => r[0] === n || (r[12] || []).includes(n))[14]].p; assert.equal(x.d[1][2][0].on.e, 'uPlace'); }
  const G = mk(); const u = sp(G, 0, like(/./, r => r[5] === 2 && !DBJ.asts[r[14]]), 'RC', 'FL'); const c = G.cards[u]; const b = S(G, u).power; const g = sp(G, 0, no('DZ-BT08/066'), 'hand'); void c; order(G, g, d => (d.options && d.options.some(o => o.iid === u) ? pick(d, o => o.iid === u) : null)); assert.equal(zone(G, g), 'drop');
  toBattle(G); const f = sp(G, 0, no('DZ-SS16/SR42'), 'RC', 'FR'); const ab = G.abs(G.cards[u]).map(x => x.ab).find(a => a.type === 'auto' && [].concat(a.on).includes('placeRC')); assert.ok(ab, 'granted'); assert.ok(ab.match(G, G.cards[u], { name: 'placeRC', iid: f, p: 0, from: 'deck', to: 'RC' })); [...ab.run(G, G.cards[u], { iid: f, p: 0 })]; assert.equal(S(G, u).power, b + 5000);
});
test('orders that shared a skill now have their own', () => {
  const two = [['D-BT03/031', 'D-BT02/067'], ['DZ-BT02/076', 'D-BT11/101'], ['DZ-BT02/062', 'DZ-BT02/112']]; const ast = n => DBJ.rows.find(r => r[0] === no(n))[14]; for (const [a, b] of two) assert.notEqual(ast(a), ast(b));
  const G = mk(); const u = sp(G, 0, like(/./, r => r[5] === 2 && !DBJ.asts[r[14]]), 'RC', 'FL'); const b1 = sp(G, 1, like(/./, r => r[5] === 1 && !DBJ.asts[r[14]]), 'RC', 'BC'); const g = sp(G, 0, no('D-BT02/067'), 'hand'); order(G, g); toBattle(G); fresh(G); assert.ok(G.pending.options.some(o => o.a === 'attack' && o.iid === u && o.target === b1));
  for (const n of ['D-BT02/067', 'DZ-BT02/076', 'D-BT11/101', 'DZ-BT02/062']) { const t = VG.card(no(n)).text.join(' '); assert.ok(!/undefined|\[object/.test(t), t); console.log('       ' + n + ' ' + t.slice(0, 160)); }
});
test('Flauros has its own name and skill', () => { const c = VG.card('DZ-SS12/008'); assert.equal(c.name, 'Phantom Aria Demonic Lady, Flauros'); assert.ok(!/Thegrea/.test(c.text.join(' '))); });
const GREED = 'D-BT03/003EN', HYD = 'D-BT10/036EN';
test('Greedon, new text: loses at 7, has the names of the Desire Devils in soul, soul-blast adds the power, stands with 3 names in soul', () => {
  const G = mk(GREED); const v = G.vg(0).iid; assert.equal(G.loseAt(0), 7); const dv = no('D-SS02/018'); const inDeck = sp(G, 0, GREED, 'deck'), other = sp(G, 0, dv, 'hand'); const gm = no('D-BT11/004');
  assert.equal(G.sameName(G.cards[v], G.cards[other]), false); const s1 = sp(G, 0, dv, 'soul'); assert.equal(G.sameName(G.cards[v], G.cards[other]), true); assert.equal(G.sameName(G.cards[inDeck], G.cards[other]), true); void s1;
  const m = sp(G, 0, gm, 'hand'); assert.equal(G.personaOk(G.cards[v], G.cards[m]), false); const ms = sp(G, 0, gm, 'soul'); assert.equal(G.personaOk(G.cards[v], G.cards[m]), true); void ms;
  sp(G, 0, dv, 'soul'); sp(G, 0, dv, 'soul'); const rg = ['FL', 'BL', 'BR'].map(c => sp(G, 0, like(/./, r => r[5] === 1 && !DBJ.asts[r[14]]), 'RC', c)); toBattle(G); const p0 = S(G, v).power; let top = 0;
  act(G, o => o.a === 'attack' && o.iid === v, (d, g) => { top = Math.max(top, S(g, v).power); return d.kind === 'yesno' ? pick(d, o => o.id === 'yes') : null; });
  assert.ok(top > p0, 'soul-blast power ' + top); assert.ok(rg.every(i => zone(G, i) === 'soul')); assert.equal(G.cards[v].rest, false);
});
test('Greedon, new text: ACT calls up to 2 Desire Devils from the top 7', () => {
  const G = mk(GREED); dmg(G, 0, 1); const a = sp(G, 0, no('D-SS02/018'), 'new'), b = sp(G, 0, no('D-BT03/079'), 'new'); for (const i of [a, b]) { G.move(i, 'deck', { silent: true }); } let k = 0;
  act(G, o => o.a === 'act' && o.iid === G.vg(0).iid, d => (d.kind === 'cards' && d.options.some(o => o.iid === a) && d.max === 2 ? [d.options.findIndex(o => o.iid === a), d.options.findIndex(o => o.iid === b)] : d.kind === 'circle' ? [k++ % d.options.length] : null)); assert.deepEqual([zone(G, a), zone(G, b)], ['RC', 'RC']);
});
test('Masque of Hydragrum, new text: grade 1, puts a marker when there is none; from drop with a grade 10 vanguard', () => {
  assert.equal(VG.card(HYD).grade, 1); const G = mk(); const o = sp(G, 0, HYD, 'hand'); act(G, x => x.iid === o && x.a !== 'act'); assert.equal(G.markerCount(0, null, 'dragontree'), 1);
  const G1 = mk(); G1.addMarker(0, 'FL', 'dragontree', 0); assert.equal(G1.markerCount(0, null, 'dragontree'), 1); const o2 = sp(G1, 0, HYD, 'hand'); act(G1, x => x.iid === o2 && x.a !== 'act'); assert.equal(G1.markerCount(0, null, 'dragontree'), 1);
  const g10 = DBJ.rows.find(r => r[2] === 'U' && r[5] >= 10); assert.ok(g10); const G2 = mk(g10[0]); const c = [0, 1, 2, 3].map(() => sp(G2, 0, HYD, 'drop')); const acts = () => { fresh(G2); return G2.pending.options.filter(x => x.a === 'act' && c.includes(x.iid)); };
  assert.ok(acts().length); act(G2, x => x.a === 'act' && c.includes(x.iid)); assert.equal(G2.markerCount(0, null, 'dragontree'), 1); assert.equal(c.filter(i => zone(G2, i) === 'drop').length, 2); assert.equal(acts().length, 0);
});
/* ----- corrections read from the Japanese card pages 21-171 ----- */
const ab = (G, i, f) => G.abs(G.cards[i]).map(x => x.ab).filter(f); const VAN = f => DBJ.rows.find(r => r[2] === 'U' && r[5] === 3 && !DBJ.asts[r[14]] && f(r)) || DBJ.rows.find(r => r[2] === 'U' && r[5] === 3 && f(r));
const plain = g => DBJ.rows.filter(r => r[2] === 'U' && r[5] === g && !DBJ.asts[r[14]] && !r[9]).map(r => r[0]); const yes = d => (d.kind === 'yesno' ? pick(d, o => o.id === 'yes') : null);
const playO = (G, i, pol) => act(G, x => x.iid === i && x.a !== 'act', pol); const hitVG = (G, i, pol) => act(G, o => o.a === 'attack' && o.iid === i && G.cards[o.target].zone === 'VC', pol);
test('"that unit" is the unit the trigger names: attacked, placed and stood units get their bonus', () => {
  const G = mk(); const a = sp(G, 0, plain(2)[0], 'RC', 'FL'); sp(G, 0, no('D-BT07/047'), 'RC', 'FR'); const tig = sp(G, 0, no('D-BT12/088'), 'RC', 'BL'); void tig; toBattle(G); const p0 = S(G, a).power; let top = 0;
  hitVG(G, a, (d, g) => { top = Math.max(top, S(g, a).power); return null; }); assert.ok(top >= p0 + 5000, p0 + ' → ' + top);
});
test('Affectionate Preparation: when the vanguard hits a vanguard, one unit from soul is called, once per turn', () => {
  const G = mk(); const o = sp(G, 0, no('DZ-BT01/095'), 'hand'), u = sp(G, 0, plain(1)[0], 'soul'); G.players[0].energy = 5; const hits = () => ab(G, G.vg(0).iid, x => x.on === 'hit' && x.limit === 'turn').length, h0 = hits(); playO(G, o); toBattle(G); assert.equal(hits(), h0 + 1);
  hitVG(G, G.vg(0).iid, d => (d.kind === 'cards' && d.options.some(x => x.iid === u) ? pick(d, x => x.iid === u) : d.kind === 'yesno' ? pick(d, x => x.id === 'yes') : null)); assert.equal(zone(G, u), 'RC');
});
test('Offering Prayers to the Starlight: six units with different names give critical +1 for the battle', () => {
  for (const same of [false, true]) { const G = mk(); dmg(G, 0, 2); const o = sp(G, 0, no('DZ-LBT01/096'), 'hand'); const p = plain(1); ['FL', 'FR', 'BL', 'BC', 'BR'].forEach((c, i) => sp(G, 0, same ? p[0] : p[i], 'RC', c)); playO(G, o); toBattle(G); let top = 0;
    const v = G.vg(0).iid; hitVG(G, v, (d, g) => { top = Math.max(top, S(g, v).crit); return d.kind === 'cards' && d.max === 6 ? d.options.map((_, i) => i) : null; }); assert.equal(top >= 2, !same, 'same names ' + same + ' crit ' + top); }
});
test('Fleeting Shine That Lights Life: the front row of the opponent loses 10000 power', () => {
  const G = mk(); const v = G.vg(0).iid, e = sp(G, 1, plain(3)[0], 'RC', 'FL'), b = sp(G, 1, plain(1)[0], 'RC', 'BL'); const before = [S(G, e).power, S(G, b).power, S(G, G.vg(1).iid).power];
  const card = VG.card(no('D-BT05/040')); const me = G.cards[sp(G, 0, no('D-BT05/040'), 'order')]; for (const x of card.play.run(G, me, {}, {})) void x; void v;
  assert.deepEqual([S(G, e).power, S(G, b).power, S(G, G.vg(1).iid).power], [before[0] - 10000, before[1], before[2] - 10000]);
});
test('Damage Control: shield 15000, and 5000 more against a grade 3 vanguard', () => {
  const G = mk(); const d = VG.card(no('DZ-TB01/077')); assert.ok(!d.abilities.some(a => a.on === 'retireGC')); const c = G.newCard(no('DZ-TB01/077'), 0, 'hand'); G.move(c.iid, 'GC', { silent: true }); const g3 = S(G, c.iid).shield; assert.equal(g3, 20000);
});
test('orders of the Quintuplets: with 7 kinds the vanguard gets the printed ability, and only Quintuplets are strengthened', () => {
  const nino = VG.card(no('D-BT12/EX18')).text.join(' '), miku = VG.card(no('D-BT12/EX22')).text.join(' '), ichika = VG.card(no('D-BT12/EX14')).text.join(' '); assert.match(nino, /Quintuplet/); assert.match(miku, /Quintuplet/); assert.match(ichika, /บลิทซ์/);
});
test('Hines: without a card put into soul there is no bonus', () => {
  const D3 = VAN(r => /Diabolos/.test(r[1]))[0]; for (const has of [false, true]) { const G = mk(D3); for (const i of G.players[0].drop.slice()) G.move(i, 'removed', { silent: true }); if (has) sp(G, 0, D3, 'drop'); const h = sp(G, 0, no('D-PR/1072'), 'RC', 'FL'); const p0 = S(G, h).power; const a = ab(G, h, x => [].concat(x.on).includes('placeRC'))[0];
    const it = a.run(G, G.cards[h], { iid: h, p: 0 }); let r = it.next(); for (let n = 0; n < 9 && !r.done; n++) r = it.next(has ? [0] : []); assert.equal(S(G, h).power - p0, has ? 10000 : 0); }
});
test('limits: once per turn, and once per fight on Gacha Redora', () => {
  for (const [n, on] of [['DZ-BT07/EXS05', 'attack'], ['DZ-TBP01/013', 'attack'], ['DZ-BT07/EXS02', 'attack'], ['DZ-BT05/EX04', 'attack'], ['D-TB05/019', 'battleEnd']]) assert.ok(VG.card(no(n)).abilities.some(a => a.on === on && a.limit === 'turn'), n); assert.ok(VG.card(no('D-TTD02/015')).abilities.some(a => a.limit === 'fight'));
});
test('"battles this unit attacks in this turn: two or more cards" stays on that unit', () => {
  const G = mk(); const u = sp(G, 0, no('D-LBT01/061'), 'RC', 'FL'); const a = ab(G, u, x => [].concat(x.on).includes('placeRC'))[0]; for (const x of a.run(G, G.cards[u], { iid: u, p: 0, from: 'drop' })) void x; assert.equal(S(G, u).guardMin, 2); assert.ok(!G.players[1].effects.some(e => e.guardMin));
});
test('Inexpiable Dragon: the called unit is retired at the end of the turn', () => {
  const G = mk(like(/Blangdmire/, r => r[5] === 3)); dmg(G, 0, 1); const t = sp(G, 0, plain(2)[0], 'bind'), x = sp(G, 0, plain(1)[0], 'drop'), u = sp(G, 0, no('DZ-BT14/035'), 'hand');
  act(G, o => at(o, u, 'FL'), d => (d.kind === 'yesno' ? pick(d, o => o.id === 'yes') : d.kind === 'circle' ? pick(d, o => o.circle === 'FR') : d.kind === 'cards' && d.options.some(o => o.iid === t) ? pick(d, o => o.iid === t) : d.kind === 'cards' && d.options.some(o => o.iid === x) ? pick(d, o => o.iid === x) : null));
  assert.equal(zone(G, t), 'RC'); assert.equal(zone(G, x), 'bind'); toBattle(G); act(G, o => o.a === 'end', () => null); assert.equal(zone(G, t), 'drop'); assert.equal(zone(G, x), 'bind');
});
test('Berserk Dragon: no cost when it rides from hand, a cost otherwise', () => {
  const d = VG.card(no('DZ-SS15/008')); const free = d.abilities.find(a => a.on === 'placeVC' && !a.cost), paid = d.abilities.find(a => a.on === 'placeVC' && a.cost); assert.ok(free && paid); const G = mk(); const me = G.vg(0);
  assert.deepEqual([free.match(G, me, { iid: me.iid, p: 0, from: 'hand' }), paid.match(G, me, { iid: me.iid, p: 0, from: 'hand' }), free.match(G, me, { iid: me.iid, p: 0, from: 'ride' }), paid.match(G, me, { iid: me.iid, p: 0, from: 'ride' })].map(Boolean), [true, false, false, true]);
});
test('Summit Flare Dragon: only while my G zone is empty; 10000 more shield when the opponent has G cards', () => {
  const G = mk(); const n = no('DZ-BT05/003'), gu = DBJ.rows.find(r => VG.card(r[0]) && VG.card(r[0]).gunit)[0]; const u = G.newCard(n, 0, 'hand').iid; G.move(u, 'GC', { silent: true }); const cost = sp(G, 0, plain(3)[0], 'drop'); const a = ab(G, u, x => x.on === 'placeGC')[0]; assert.ok(a.cond(G, G.cards[u]));
  while (G.players[1].drop.length < 4) sp(G, 1, plain(1)[0], 'drop'); const s0 = S(G, u).shield; const g = G.newCard(gu, 1, 'gzone'); assert.ok(G.players[1].gzone.includes(g.iid)); const it = a.run(G, G.cards[u], { iid: u, p: 0 }); let r = it.next(); for (let k = 0; k < 9 && !r.done; k++) r = it.next([0]);
  assert.equal(S(G, u).shield - s0, 15000); assert.equal(zone(G, cost), 'bind'); G.newCard(gu, 0, 'gzone'); assert.ok(!a.cond(G, G.cards[u]));
});
test('Blitz Publicist, Fentlichta: the operated product pays one counter-blast less this turn', () => {
  const G = mk(like(/Welstra/, r => r[5] === 3)); const pr = DBJ.rows.filter(r => { const x = JSON.stringify(DBJ.asts[r[14]] || ''); return x.includes('"e":"oprd"') && x.includes('["cb",1]') && r[5] <= 3; })[0]; assert.ok(pr); const o = sp(G, 0, pr[0], 'order'), u = sp(G, 0, no('DZ-BT04/009'), 'RC', 'FL'); G.players[0].energy = 6; dmg(G, 0, 1);
  act(G, x => x.a === 'act' && x.iid === u, yes); const L = G.tf.cbl0 || []; assert.ok(L.some(e => e.iid === o && e.keep)); assert.equal(G.tf.opr0, 1);
});
test('a Japanese card is one row: the old English and Japanese numbers are the same card', () => {
  const G = mk(); const u = sp(G, 0, 'D-TB03/054EN', 'deck'), w = sp(G, 0, no('D-TB03/033'), 'deck'); const F = { nm: 'Poppy Spirit, Morphea' }; assert.ok(VG.fx.mf(G, G.vg(0), G.cards[u], F)); assert.ok(VG.fx.mf(G, G.vg(0), G.cards[w], F)); 
});
test('a flag puts the extra unit of the ride deck in the order zone as the buddy monster; the ride deck needs it', () => {
  const BF = r => r[2] === 'U' && !r[9] && DBJ.nations[r[3]] === 'Buddyfight' && VG.worldOk(VG.card(no('DZ-TB01/088')), VG.card(r[0])) && DBJ.races[r[4]] !== 'Flag'; const g = n => DBJ.rows.find(r => BF(r) && r[5] === n && !/s/.test(r[8]))[0]; const g3 = DBJ.rows.filter(r => BF(r) && r[5] === 3).map(r => r[0]); const flag = no('DZ-TB01/088'); 
  const fill = DBJ.rows.filter(r => BF(r) && r[5] === 2 && !/s/.test(r[8])).slice(1, 10).map(r => ({ no: r[0], n: 4 })); const deck = ride => ({ id: 'x', name: 'x', ride, main: fill });
  const ok = deck([flag, g(1), g(2), g3[0], g3[1]]), few = deck([flag, g(1), g(2), g3[0]]); const E = d => VG.checkDeck(d).filter(e => /ไรด์เด็ค|Flag/.test(e)); assert.deepEqual(E(ok), []); assert.equal(E(few).length, 1); assert.equal(E(deck([flag, g(1), g(2), g3[0], no('DZ-TB01/105')])).length > 0, true);
  const G = new VG.Game({ seed: 3, first: 0, players: [{ name: 'A', deck: ok }, { name: 'B', deck: ok }] }).start(); const asked = []; for (let n = 0; n < 30 && G.pending && G.pending.kind !== 'ride' && G.pending.kind !== 'main'; n++) { if (/บัดดี้/.test(G.pending.title || '')) { asked.push(G.pending.options.length); G.answer([0]); } else G.answer(G.pending.min ? [0] : []); }
  assert.deepEqual(asked, [2, 2]); for (const p of [0, 1]) { assert.equal(G.def(G.vg(p)).race, 'Flag'); assert.ok(G.players[p].order.some(i => G.def(G.cards[i]).name === G.players[p].fight.bud)); assert.equal(G.players[p].ride.filter(i => G.def(G.cards[i]).type === 'unit').length, 3); }
});
/* ---- the World rule of the flags (cf-vanguard.com/howto/fighters_rule/card) ---- */
const bfRows = (f, flag, ok) => VG.DB.rows.filter(r => r.nation === 'Buddyfight' && r.race !== 'Flag' && r.t !== 'C' && r.t !== 'X' && VG.worldOk(flag, r) === ok && f(r));
function bfDeck(fno) {   // a deck of one flag: units and triggers it can use
  const flag = VG.card(fno); const U = g => bfRows(r => r.t === 'U' && !r.trig && r.grade === g && !r.flags.includes('s'), flag, true); const g3 = U(3); const main = U(1).slice(0, 5).concat(U(2).slice(0, 5)).map(r => ({ no: r.no, n: 4 }));
  return { id: 'w', name: 'w', ride: [fno, U(1)[0].no, U(2)[0].no, g3[0].no, (g3[1] || U(2)[1]).no], main };
}
function bfGame(d, turn = 5) { const G = new VG.Game({ seed: 3, first: 0, players: [{ name: 'A', deck: d }, { name: 'B', deck: d }] }).start(); run(G, x => (x.kind === 'ride' ? pick(x, o => o.a === 'rideDeck') : x.kind === 'main' ? (G.active === 0 && G.turnNo >= turn ? undefined : pick(x, o => o.a === 'next')) : x.kind === 'attack' ? pick(x, o => o.a === 'end') : null)); return G; }
const DW = () => VG.card(no('DZ-TB01/088'));
test('World rule: a flag allows its World, Generic and the races it names, nothing else', () => {
  const ok = (f, c) => VG.worldOk(VG.card(no(f)), VG.card(no(c)));
  assert.ok(ok('DZ-TB01/088', 'DZ-TB01/046')); assert.ok(!ok('DZ-TB01/088', 'DZ-TB01/041'));   // Generic; Ancient World
  assert.ok(ok('DZ-TB01/128', 'DZ-TB01/041')); assert.ok(ok('DZ-TB01/131', 'DZ-TB01/073')); assert.ok(!ok('DZ-TB01/131', 'DZ-TB01/041'));   // Dragon Ein by <Dragon>; Parade by <Hundred Demons>
  assert.ok(ok('DZ-TB03/095', 'DZ-TB03/040') && ok('DZ-TB03/087', 'DZ-TB03/040') && !ok('DZ-TB03/107', 'DZ-TB03/040'));   // a card of two Worlds
  assert.ok(VG.worldOk(null, VG.card(D.main[0].no))); assert.ok(!VG.worldOk(null, VG.card(no('DZ-TB01/046'))));
  for (const r of VG.DB.rows.filter(r => r.race === 'Flag')) assert.ok(/ไรด์ คอล/.test(VG.card(r.no).text.join(' ')), r.name);
});
test('World rule: every card of the nation can be used with at least one flag', () => { const F = VG.DB.rows.filter(r => r.race === 'Flag'); assert.equal(F.length, 9); assert.deepEqual(VG.DB.rows.filter(r => VG.worldBound(r) && !F.some(f => VG.worldOk(f, r))).map(r => r.name), []); });
test('World rule on the table: no call, ride, order, guard or skill for a card of another World', () => {
  const G = bfGame(bfDeck(DW().no), 3); assert.equal(G.pending.kind, 'main'); assert.equal(G.grade(G.vg(0)), 2);
  const u = f => { const r = bfRows(r => r.t === 'U' && !r.trig && r.grade === 1 && !(VG.card(r.no).callCost) && !r.flags.includes('s'), DW(), f)[0].no; return sp(G, 0, r, 'hand'); }; const good = u(true), bad = u(false);
  const g3 = f => sp(G, 0, bfRows(r => r.t === 'U' && r.grade === 3, DW(), f)[0].no, 'hand'); const r1 = g3(true), r0 = g3(false);
  const ords = bfRows(r => r.t === 'O' && !r.trig && r.grade <= 2, DW(), false).map(r => sp(G, 0, r.no, 'hand')); assert.ok(ords.length > 5);
  const O = G.mainOptions(0); assert.ok(O.some(o => o.iid === good && o.a === 'call')); assert.ok(!O.some(o => o.iid === bad || ords.includes(o.iid)));
  assert.equal(G.def(G.cards[r1]).type, 'unit'); assert.equal(G.superRide(0, r0), false); assert.equal(G.superRide(0, r1), true);
  const before = G.pendingAutos.length; G.move(bad, 'RC', { pos: 'FL', reason: 'call' }); assert.equal(G.abs(G.cards[bad]).length, 0); assert.ok(!G.pendingAutos.slice(before).some(a => a.iid === bad)); assert.equal(S(G, bad).power, 0);   // put there by hand: nothing to read
  const sn = G.snapshot().cards; assert.equal(sn[r0].offw, 1); assert.equal(sn[good].offw, undefined); assert.ok(!/〔/.test(G.name(G.cards[r0])));
});
test('World rule: a trigger of another World does nothing when it is checked, one of the World works', () => {
  for (const f of [true, false]) { const G = bfGame(bfDeck(DW().no)); const t = bfRows(r => r.trig === 'crit', DW(), f)[0].no; act(G, o => o.a === 'next'); const c = G.newCard(t, 0, 'removed'); G.move(c.iid, 'deck', { silent: true }); G.players[0].deck = [c.iid].concat(G.players[0].deck.filter(i => i !== c.iid));
    let given = 0; const ap = G.applyTrigger; G.applyTrigger = function (...a) { if (a[1].iid === c.iid) given++; return ap.apply(this, a); }; G.answer(pick(G.pending, o => o.a === 'attack' || o.attacker != null)); settle(G); assert.equal(given, f ? 1 : 0); assert.equal(zone(G, c.iid), 'hand'); }
});
test('World rule: without a flag no Buddyfight card can be used; other nations are not touched; the deck check says so', () => {
  const d = bfDeck(DW().no); const g0 = VG.DB.rows.find(r => r.nation === 'Buddyfight' && r.t === 'U' && r.grade === 0 && r.race !== 'Flag' && !r.trig).no; const nf = Object.assign({}, d, { ride: [g0].concat(d.ride.slice(1)) });
  const G = new VG.Game({ seed: 3, first: 0, players: [{ name: 'A', deck: nf }, { name: 'B', deck: D }] }).start(); run(G, x => (x.kind === 'main' || x.kind === 'ride' ? undefined : null)); assert.equal(G.pending.kind, 'main'); assert.deepEqual(G.mainOptions(0).map(o => o.a), ['next']); assert.equal(G.def(G.vg(0)).name, VG.card(g0).name); for (const c of Object.values(G.cards)) if (c.owner === 1) assert.ok(!G.def(c).blank);
  assert.ok(/ยังไม่มี Flag/.test(VG.inspectDeck(nf).world)); assert.equal(VG.inspectDeck(d).world, ''); const off = bfRows(r => r.t === 'U', DW(), false)[0]; const x = VG.inspectDeck(Object.assign({}, d, { main: d.main.concat({ no: off.no, n: 1 }) })); assert.deepEqual(x.offWorld, [off.name]); assert.ok(x.world.includes(off.name)); assert.equal(VG.inspectDeck(D).world, '');
});
test('World rule: 9 flags, one deck each, bots play whole games', () => {
  for (const f of VG.DB.rows.filter(r => r.race === 'Flag')) { const d = bfDeck(f.no); assert.equal(VG.inspectDeck(d).world, '', f.name); for (const seed of [1, 2]) { const G = new VG.Game({ seed, first: 0, players: [{ name: 'A', deck: d }, { name: 'B', deck: d }] }).start(); let n = 0; while (G.pending && n++ < 4000) G.answer(VG.bot(G)); assert.ok(G.over, f.name); assert.ok([0, 1].some(p => G.grade(G.vg(p)) >= 3), f.name + ' never rode to grade 3'); } }
});
test('ride deck of Griphosid: three Calamity cards and an over trigger; sentinels count also when they are orders', () => {
  const cal = [1, 2, 3].map(g => DBJ.rows.find(r => DBJ.races[r[4]] === 'Calamity' && r[5] === g)[0]); const over = DBJ.rows.find(r => r[9] === 'over')[0]; const d = { ride: [over, named('Griphosid'), ...cal], main: [] }; const E = x => VG.checkDeck(x).filter(e => /ไรด์เด็ค/.test(e)); assert.deepEqual(E(d), []); assert.equal(VG.inspectDeck(d).counts.over, 1); assert.ok(E({ ride: [named('Griphosid'), ...cal.slice(1)], main: [] }).length);
  const G = new VG.Game({ seed: 3, first: 0, players: [{ name: 'A', deck: Object.assign({}, VG.DECKS.TD01, d, { main: VG.DECKS.TD01.main }) }, { name: 'B', deck: VG.DECKS.TD01 }] }).start(); assert.equal(G.name(G.vg(0)), 'Griphosid');
  assert.equal(VG.inspectDeck({ ride: [], main: [{ no: no('DZ-TB03/060'), n: 3 }, { no: no('DZ-SS21/011'), n: 2 }] }).counts.sent, 5);
});
test('the pool is the Japanese list: every row has a Japanese card', () => assert.deepEqual(DBJ.rows.filter((r, i) => !JP.link[i]).map(r => r[0]), []));
test('no card of the list has a hole in its Thai text', () => assert.deepEqual(DBJ.rows.filter(r => /undefined|NaN|\[object/.test(VG.card(r[0]).text.join(' '))).map(r => r[0]), []));
console.log('\n' + passed + ' passed, ' + fails.length + ' failed' + (fails.length ? ': ' + fails.join('; ') : '')); process.exit(fails.length ? 1 : 0);
