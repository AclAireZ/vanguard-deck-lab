// A deck of our own with G units: saved, the page reloaded, then a fight in which we stride with it. Also: G zone windows (ours opens, the bot's face-down cards stay unknown), the builder's G zone column and filter,
// the "G zone is empty" note, no card shadows in the fight, and the loading page (there before the scripts, gone afterwards).
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
let cut = false; await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: cut ? html.slice(0, html.lastIndexOf('<script>')) : html }));
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); const out = {};
cut = true; await pg.goto('http://vg.test/'); await pg.waitForTimeout(200); out.loadCovers = await pg.evaluate(() => { const r = document.getElementById('load').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight && getComputedStyle(document.getElementById('load')).opacity === '1'; }); cut = false;
await pg.goto('http://vg.test/'); await pg.waitForFunction(() => !document.getElementById('load'), null, { timeout: 8000 }); out.loadGone = true;
await pg.evaluate(() => { const U = window.VGUI, d = window.VG.DECKS.SS20; const c = (id, name, g) => U.My.save({ id, name, ride: d.ride.slice(), main: d.main.map(e => ({ ...e })), g }); c('myg', 'With G', d.g.map(e => ({ ...e }))); c('myn', 'No G', []); });
await pg.reload(); await pg.waitForFunction(() => !document.getElementById('load'));
out.saved = await pg.evaluate(() => { const D = window.VG.DECKS; return JSON.stringify(D.myg.g) === JSON.stringify(D.SS20.g) && D.myn.g.length === 0; });
out.junk = await pg.evaluate(() => { const V = window.VG, p = V.packDeck(V.DECKS.SS20); p.g = ['4|' + V.DECKS.SS20.main[0].no, 'x', '4|nope']; const old = V.packDeck(V.DECKS.SS20); delete old.g; return V.unpackDeck('a', p).g.length === 0 && V.unpackDeck('b', old).g.length === 0; });   // only G units get in; decks saved by older versions still open
await pg.click('#modeSeg [data-mode="solo"]'); await pg.waitForTimeout(200); await pg.selectOption('#deckSel0', 'myn'); await pg.waitForTimeout(200); out.warnEmpty = await pg.evaluate(() => /G โซนว่าง/.test(document.querySelector('#slots .dk.p0').textContent)); await pg.selectOption('#deckSel0', 'myg'); await pg.waitForTimeout(200); out.warnNone = await pg.evaluate(() => !/G โซนว่าง/.test(document.querySelector('#slots .dk.p0').textContent));
await pg.evaluate(() => { window.VGUI.newLocal({ mode: 'bot', decks: ['myg', 'SS21'], names: ['A', 'B'], first: 0, seed: 4 }); window.VGUI.S.speed = 20; });
const at = p => pg.evaluate(p => { const id = window.VGUI.S.snap.players[p].gzone.slice(-1)[0]; const r = document.querySelector('#cards .card[data-iid="' + id + '"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, p);
const end = Date.now() + 60000;
while (Date.now() < end && !out.strode) {
  const r = await pg.evaluate(() => { const U = window.VGUI, S = U.S, g = S.game, d = g.pending; if (g.over) return 'over'; if (!d || S.busy || S.running || d.player !== S.seat) return ''; if (g.turnNo >= 3 && d.kind === 'main' && !window.__m) { window.__m = 1; return 'main'; } const v = g.vg(0); if (v && v.heart != null) return 'strode'; let a = window.VG.bot(g); if (/สไตรด์\?/.test(d.title || '')) { window.__asked = 1; a = [0]; } U.submit(a); return ''; });
  if (r === 'over') break; if (r === 'strode') out.strode = true;
  if (r === 'main') {
    await pg.waitForTimeout(400); await pg.mouse.click(...await at(1)); await pg.waitForTimeout(200); out.gOpp = await pg.evaluate(() => document.querySelector('#picker').hidden);
    await pg.mouse.click(...await at(0)); await pg.waitForTimeout(200); out.gOwn = await pg.evaluate(() => /^G โซน/.test(document.querySelector('#picker h2').textContent) && document.querySelectorAll('#picker .mcard').length === 8); await pg.click('#picker [data-close]');
    out.flat = await pg.evaluate(() => [...document.querySelectorAll('#cards .card:not(.can):not(.sel):not(.hl)')].every(e => getComputedStyle(e.querySelector('.in')).boxShadow === 'none'));
  }
  await pg.waitForTimeout(12);
}
await pg.waitForTimeout(300); await pg.screenshot({ path: 'shots/stride.png' });
await pg.reload(); await pg.waitForFunction(() => !document.getElementById('load')); await pg.evaluate(() => window.VGBuilder.open('myn', 0)); await pg.waitForTimeout(500);
out.col = await pg.evaluate(() => !!document.querySelector('#bdMain .dch[data-col="g"]')); await pg.click('#bdMain .dch[data-col="g"]'); await pg.waitForTimeout(300);
out.filter = await pg.evaluate(() => { const L = [...document.querySelectorAll('#bdList .crow')].map(e => window.VG.card(e.dataset.no)); const all = window.VG.DB.rows.map(r => window.VG.card(r.no)).filter(c => c.gunit && (!c.nation || c.nation === 'Keter Sanctuary')).map(c => c.no); return all.length > 0 && L.every(c => c.gunit || c.special) && all.every(no => L.some(c => c.no === no)); }); await pg.screenshot({ path: 'shots/stride-builder.png' });
const ok = ['loadCovers', 'loadGone', 'saved', 'junk', 'warnEmpty', 'warnNone', 'gOpp', 'gOwn', 'flat', 'strode', 'col', 'filter'].every(k => out[k]) && !errs.length;
console.log(JSON.stringify({ ...out, errs })); console.log(ok ? 'stride with a saved deck ok' : 'STRIDE UI FAILED'); if (!ok) process.exitCode = 1; await b.close();
