// Music: each page has the right piece, changing pages never starts the tune again, the loops are seamless buffers, two volumes are remembered, leaving the window stops the music: node test/music.mjs
import { chromium } from './pw.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const errs = [];
await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: html })); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e)));
const st = () => pg.evaluate(() => { const M = window.VGUI.Music, L = M.loops || {}; const g = {}; for (const k in L) g[k] = +L[k].g.gain.value.toFixed(2); return { cur: M.cur, g, state: M.ctx && M.ctx.state, one: !!M.one }; });
const is = async (want, why) => { await pg.waitForFunction(w => window.VGUI.Music.cur === w, want, { timeout: 15000 }).catch(() => {}); const s = await st(); assert.equal(s.cur, want, why); return s; };
await pg.goto('http://vg.test/'); await pg.waitForTimeout(300); assert.equal(await pg.evaluate(() => window.VGUI.Music.ctx), null, 'silent until the first click or key');
await pg.keyboard.press('ArrowDown'); await is('menu', 'home page');
await pg.evaluate(() => { const L = window.VGUI.Music.loops; window.__pair = [L.menu.n, L.calm.n]; }); assert.equal(await pg.evaluate(() => window.__pair.every(n => n.loop && Math.abs(n.buffer.duration - window.__pair[0].buffer.duration) < .02)), true, 'both arrangements loop and have the same length');
assert.deepEqual(await pg.evaluate(async () => { const out = []; for (const n of ['menu', 'calm', 'battle']) { const d = (await window.VGUI.Music.buf(n)).getChannelData(0); let step = 0; for (let i = 1; i < 2000; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1])); if (Math.abs(d[0] - d[d.length - 1]) > Math.max(.05, step * 2)) out.push(n); } return out; }), [], 'no jump where a loop starts again');
const pages = [['#navOpt', 'calm', 'settings'], ['#navHelp', 'calm', 'how to play'], ['#modeSeg [data-mode="solo"]', 'menu', 'both sides'], ['#modeSeg [data-mode="bot"]', 'menu', 'against the bot'], ['#modeSeg [data-mode="online"]', 'menu', 'with a friend'], ['#newDeckBtn', 'calm', 'my decks']];
for (const [sel, want, name] of pages) { await pg.click(sel); await pg.waitForTimeout(1000); const s = await is(want, name); assert.ok(s.g[want] > .95 && s.g[want === 'calm' ? 'menu' : 'calm'] < .05, name + ': only one arrangement is heard ' + JSON.stringify(s.g)); await pg.keyboard.press('Escape'); await pg.waitForTimeout(400); }
await pg.evaluate(() => window.VGBuilder.open('1MCW2', 0, 'decks')); await is('calm', 'deck builder'); await pg.evaluate(() => { document.querySelector('#builder').hidden = true; document.querySelector('#mydecks').hidden = true; document.querySelector('#lobby').hidden = false; });
await is('menu', 'back home'); await pg.evaluate(() => window.VGUI.openCard('DZ-BT07/016')); await is('calm', 'reading a card outside a fight'); await pg.evaluate(() => window.VGUI.closeCard()); await is('menu', 'home again');
assert.equal(await pg.evaluate(() => { const L = window.VGUI.Music.loops; return L.menu.n === window.__pair[0] && L.calm.n === window.__pair[1]; }), true, 'the tune was never started again');
// volumes
await pg.click('#navOpt'); await pg.click('[data-st="snd"]'); assert.match(await pg.textContent('[data-sp="snd"]'), /tonejs-instruments \(CC BY 3\.0\), modified/, 'credits are in the settings');
const V = '#drawer [data-vol="music"]'; assert.equal(await pg.inputValue(V), '60'); assert.equal(await pg.inputValue('#drawer [data-vol="sfx"]'), '90'); await pg.focus(V); await pg.keyboard.press('ArrowLeft'); await pg.waitForTimeout(400);
assert.equal(await pg.evaluate(() => +window.VGUI.Music.vol.gain.value.toFixed(2)), .55); assert.equal(await pg.evaluate(() => window.VGUI.store.get('vg.vol.music')), 55); assert.equal(await pg.inputValue('#pause [data-vol="music"]'), '55', 'the pause menu shows the same value');
await pg.keyboard.press('Escape'); assert.equal(await pg.isHidden('#drawer'), true);
// fight, end, and the way back
await pg.click('#modeSeg [data-mode="solo"]'); await pg.click('#goBtn'); let s = await is('battle', 'fight'); assert.deepEqual(Object.keys(s.g), ['battle']);
await pg.evaluate(() => window.VGUI.openCard('DZ-BT07/016')); await pg.waitForTimeout(200); await is('battle', 'reading a card in a fight keeps the battle music'); await pg.evaluate(() => window.VGUI.closeCard());
await pg.evaluate(() => window.dispatchEvent(new Event('blur'))); await pg.waitForFunction(() => window.VGUI.Music.ctx.state === 'suspended'); await pg.evaluate(() => window.dispatchEvent(new Event('focus'))); await pg.waitForFunction(() => window.VGUI.Music.ctx.state === 'running');
await pg.evaluate(() => { window.VGUI.S.game.over = { winner: 0, reason: 'damage' }; document.querySelector('#endov').hidden = false; }); s = await is('win', 'the winner tune'); assert.ok(s.one && !Object.keys(s.g).length);
await pg.evaluate(() => { const o = window.VGUI.Music.one; o.n.stop(); }); await is('menu', 'after the winner tune the menu tune');
// effects: at most three of one kind, hover not more often than every 60 ms, big ones push the music down
const fx = await pg.evaluate(async () => { const X = window.VGUI.Sfx, M = window.VGUI.Music; for (let i = 0; i < 100 && !(X.smp.ride && X.smp.hover); i++) await new Promise(r => setTimeout(r, 50)); for (let i = 0; i < 6; i++) X.sample('ride'); const n = X.act.ride; await new Promise(r => setTimeout(r, 200)); const d = M.duckG.gain.value; let h = 0; const sm = X.sample; X.sample = () => { h++; }; X.last = {}; const t0 = performance.now(); while (performance.now() - t0 < 290) X.hover(); X.sample = sm; return { n, d, h, missing: Object.keys(X.smp).filter(k => !X.smp[k]) }; });
assert.equal(fx.n, 3); assert.ok(fx.d < .7, 'ducked ' + fx.d); assert.ok(fx.h >= 4 && fx.h <= 5, 'hover ' + fx.h); assert.deepEqual(fx.missing, []);
await pg.evaluate(() => window.VGUI.Sfx.setOn(false)); await pg.waitForFunction(() => window.VGUI.Music.ctx.state === 'suspended');
await pg.reload(); assert.equal(await pg.inputValue('#pause [data-vol="music"]'), '55', 'remembered'); await pg.keyboard.press('ArrowDown'); assert.equal(await pg.evaluate(() => window.VGUI.Music.ctx), null, 'everything off stays off');
assert.deepEqual(errs, []); await b.close(); console.log('music ok');
