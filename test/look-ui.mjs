// "Look at the top N cards": the window shows all of them in deck order, only the choosable ones can be picked, the rest are grey and readable; nothing choosable → all grey with a go-on button;
// the bot's looks are never shown to us; undo keeps the list. Also: the window can be hidden and brought back, and our own ride deck (not the opponent's) opens with a click.
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: html }));
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.goto('http://vg.test/'); await pg.waitForTimeout(400);
const start = (seed, first) => pg.evaluate(([seed, first]) => { window.VGUI.newLocal({ mode: 'bot', decks: ['VARGA', 'VARGA'], names: ['A', 'B'], first, seed }); window.VGUI.S.speed = 20; window.__leak = window.__leak || 0; window.__botLooks = window.__botLooks || 0; }, [seed, first]);
/* one step: answers our questions like the bot would, and says when one of the two windows is open */
const step = () => pg.evaluate(() => {
  const U = window.VGUI, S = U.S, g = S.game; if (!g.__w) { g.__w = 1; const ev = g.ev; g.ev = function (t, d) { if (t === 'look' && d.p !== S.seat) { window.__botLooks++; window.__bl = d.iids.slice(); } return ev.call(this, t, d); }; }
  if (window.__bl && S.look && S.look.some(i => g.cards[i].owner !== S.seat)) window.__leak++;
  const bar = document.querySelector('#revealBar'); if (bar && !bar.hidden && /ดูการ์ดบนสุด/.test(bar.textContent) && /\bB\b/.test(bar.querySelector('.rv-h span').textContent)) window.__leak++;
  const m = document.querySelector('#picker'); if (!m.hidden && m.querySelector('.looks')) return S.picker.view ? 'none' : 'pick';
  if (g.over) return 'over'; const d = g.pending; if (d && !S.busy && !S.running && d.player === S.seat) U.submit(window.VG.bot(g)); return '';
});
const cards = () => pg.evaluate(() => ({ sub: document.querySelector('#pkSub').textContent, look: window.VGUI.S.look && window.VGUI.S.look.length, c: [...document.querySelectorAll('#picker .mcard')].map(x => ({ off: x.classList.contains('off'), pk: x.dataset.pk })), opts: window.VGUI.S.picker.d ? window.VGUI.S.picker.d.options.length : 0, left: Math.min(...[...document.querySelectorAll('#picker .mcard')].map(x => x.getBoundingClientRect().left)) }));
const out = {}; const end = Date.now() + 75000; let seed = 5; await start(seed, 0);
while (Date.now() < end && !(out.pick && out.none && await pg.evaluate(() => window.__botLooks > 0))) {
  const r = await step(); if (r === 'over') { await start(++seed, seed % 2); continue; }
  if (r === 'none') { if (!out.none) out.none = await cards(); await pg.click('#picker [data-close]').catch(() => {}); }
  if (r === 'pick') {
    const c = await cards();
    if (!out.pick && c.c.some(x => x.off)) {
      out.pick = c; await pg.waitForTimeout(250); await pg.screenshot({ path: 'shots/look-pick.png' });
      const h = await pg.evaluate(() => window.VGUI.S.game.history.length); await pg.click('#picker .mcard.off'); await pg.waitForTimeout(150);
      out.greyReads = await pg.evaluate(h => !document.querySelector('#cardwin').hidden && window.VGUI.S.picks.size === 0 && window.VGUI.S.game.history.length === h, h); await pg.keyboard.press('Escape'); await pg.waitForTimeout(100);
      await pg.click('#picker .peekbtn'); await pg.waitForTimeout(250); await pg.screenshot({ path: 'shots/look-peek.png' });
      out.hidden = await pg.evaluate(() => getComputedStyle(document.querySelector('#picker .mbox')).visibility === 'hidden' && getComputedStyle(document.querySelector('#picker .peekbtn')).visibility === 'visible');
      await pg.click('#picker .peekbtn', { timeout: 3000 }); out.back = await pg.evaluate(() => getComputedStyle(document.querySelector('#picker .mbox')).visibility === 'visible');
      await pg.evaluate(() => { const U = window.VGUI; U.submit(window.VG.bot(U.S.game)); });
      for (let i = 0; i < 200 && await pg.evaluate(() => { const S = window.VGUI.S; return S.busy || S.running || !S.game.pending || S.game.pending.player !== S.seat; }); i++) await pg.waitForTimeout(25);
      await pg.evaluate(() => { window.VGUI.S.picks = new Set(); }); await pg.click('#mUndo'); await pg.waitForTimeout(300); out.undo = await pg.evaluate(() => document.querySelectorAll('#picker .looks .mcard').length) === c.c.length;
    }
    await pg.evaluate(() => { const U = window.VGUI; U.submit(window.VG.bot(U.S.game)); });
  }
  await pg.waitForTimeout(10);
}
Object.assign(out, await pg.evaluate(() => ({ leak: window.__leak, botLooks: window.__botLooks })));
await start(5, 0); for (let i = 0; i < 500; i++) { const r = await pg.evaluate(() => { const U = window.VGUI, S = U.S, d = S.game.pending; if (!d || S.busy || S.running || d.player !== S.seat) return 0; if (d.kind === 'main') return 1; U.submit(window.VG.bot(S.game)); return 0; }); if (r) break; await pg.waitForTimeout(20); } await pg.waitForTimeout(500);
const at = p => pg.evaluate(p => { const id = window.VGUI.S.snap.players[p].ride[0]; const r = document.querySelector('#cards .card[data-iid="' + id + '"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, p);
await pg.mouse.click(...await at(1)); await pg.waitForTimeout(200); out.rideOpp = await pg.evaluate(() => document.querySelector('#picker').hidden && document.querySelector('#cardwin').hidden);
await pg.mouse.click(...await at(0)); await pg.waitForTimeout(200); out.rideOwn = await pg.evaluate(() => !document.querySelector('#picker').hidden && document.querySelectorAll('#picker .mcard').length === window.VGUI.S.snap.players[0].ride.length);
const p = out.pick, n = out.none;
const ok = p && p.c.length === p.look && p.c.filter(x => !x.off).length === p.opts && p.c.every(x => x.off === (x.pk === '')) && n && n.c.length > 0 && n.c.every(x => x.off) && /ไม่มีใบที่เลือกได้/.test(n.sub)
  && out.greyReads && out.hidden && out.back && out.undo && out.botLooks > 0 && !out.leak && out.rideOwn && out.rideOpp && !errs.length;
console.log(JSON.stringify({ pick: p && p.c.length + '/' + p.opts, none: n && n.c.length, ...out, pick_: undefined, c: undefined, errs }).slice(0, 900)); console.log(ok ? 'look window ok' : 'LOOK UI FAILED'); if (!ok) process.exitCode = 1; await b.close();
