// Ride decks with an extra card, through the real page: a Buddyfight deck (flag + buddy monster) built by clicking and played against the bot. node test/buddy-ui.mjs [picture]
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: html }));
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto('http://vg.test/'); await pg.waitForTimeout(300);
await pg.click('#newDeckBtn'); await pg.click('#dkNew'); await pg.fill('#bdName', 'บัดดี้'); await pg.selectOption('#bdNation', 'Buddyfight');
const plan = await pg.evaluate(() => {
  const L = window.VG.DB.rows.filter(r => r.nation === 'Buddyfight' && r.t === 'U' && !r.flags.includes('s')); const g = n => L.filter(r => r.grade === n && !r.trig); const flag = L.find(r => r.name === 'Dragon World').no;
  const g3 = g(3), g2 = g(2), g1 = g(1); const main = []; const T = k => window.VG.DB.rows.filter(r => r.nation === 'Buddyfight' && r.trig === k && r.auto);
  for (const r of T('crit').slice(0, 2).concat(T('draw').slice(0, 1), T('heal').slice(0, 1), T('front').slice(0, 1))) main.push([r.no, 4]);
  let tr = 0; const m2 = []; for (const [no, n] of main) { const k = Math.min(n, 16 - tr); if (k > 0) { m2.push([no, k]); tr += k; } }
  let left = 50 - tr; for (const r of g3.slice(2, 4).concat(g2.slice(1, 6), g1.slice(1, 6))) { const k = Math.min(4, left); if (k > 0) { m2.push([r.no, k]); left -= k; } } return { ride: [flag, g1[0].no, g2[0].no, g3[0].no, g3[1].no], main: m2 };
});
const row = no => '#bdList .crow[data-no="' + no + '"]';
const find = async no => { await pg.fill('#bdQ', no); await pg.waitForFunction(no => { const r = document.querySelector('#bdList .crow'); return r && r.dataset.no === no; }, no, { timeout: 4000 }); };
for (const no of plan.ride) { await find(no); await pg.click(row(no) + ' [data-add="ride"]'); }
for (const [no, n] of plan.main) { await find(no); for (let i = 0; i < n; i++) await pg.click(row(no) + ' [data-add="main"]'); }
const sum = await pg.evaluate(() => { const B = window.VGBuilder.B; const r = window.VG.inspectDeck({ ride: B.ride.slice(), main: [...B.main].map(([no, n]) => ({ no, n })) }); return { errors: r.errors, ride: B.ride.length, slots: [...document.querySelectorAll('#bdRide .rslot')].map(e => e.querySelector('.rl').textContent + (e.classList.contains('empty') ? '-' : '+')).join(' '), over: document.querySelector('#bdRide').scrollWidth > document.querySelector('#bdRide').clientWidth + 1 }; });
console.log(JSON.stringify(sum)); if (process.argv[2]) await pg.screenshot({ path: process.argv[2] });
await pg.click('#bdSave'); await pg.click('#bdBack'); await pg.waitForSelector('#mydecks:not([hidden])'); await pg.click('#dkBack'); await pg.waitForSelector('#lobby:not([hidden])');
const id = await pg.evaluate(() => Object.values(window.VG.DECKS).find(d => d.custom).id);
await pg.click('#modeSeg [data-mode="bot"]'); await pg.selectOption('#deckSel0', id); await pg.evaluate(() => { window.VGUI.S.speed = 6; }); await pg.click('#goBtn');
const res = await pg.evaluate(async () => {
  const U = window.VGUI, S = U.S, VG = window.VG; const t0 = Date.now(); let asked = 0, bud = null;
  while (Date.now() - t0 < 100000) { const g = S.game; if (g.over) return { over: g.over, turn: g.turnNo, asked, bud }; if (g.players[0].fight.bud) bud = g.players[0].fight.bud; const d = g.pending; if (d && d.player === S.seat && !S.running && !S.busy) { if (/บัดดี้มอนสเตอร์/.test(d.title || '')) asked = d.options.length; U.submit(VG.bot(g)); } await new Promise(r => setTimeout(r, 25)); }
  return { stuck: S.game.pending && S.game.pending.kind, asked, bud };
}).catch(e => ({ err: String(e) }));
console.log(JSON.stringify(res)); const ok = !sum.errors.length && !sum.over && /\+1\+/.test(sum.slots) && res.over && res.bud && !errs.length; if (errs.length) console.log(errs.slice(0, 4));
console.log(ok ? 'buddy ride deck ok' : 'BUDDY RIDE DECK FAILED'); if (!ok) process.exitCode = 1; await b.close();
