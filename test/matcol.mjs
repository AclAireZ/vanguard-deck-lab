// Field colour: chosen in the settings or in the pause menu of a fight, changes at once, is remembered, and can follow the nation of the deck: node test/matcol.mjs
import { chromium } from './pw.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const errs = [];
await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: html })); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e)));
const mat = () => pg.evaluate(() => document.body.dataset.mat); const pic = () => pg.evaluate(() => document.querySelector('#zones .fieldpic').src);
await pg.goto('http://vg.test/'); assert.equal(await mat(), 'green', 'green is the first colour');
await pg.click('#navOpt'); await pg.click('#drawer [data-matc="blue"]'); assert.equal(await mat(), 'blue'); assert.equal(await pg.getAttribute('#drawer [data-matc="blue"]', 'aria-pressed'), 'true');
await pg.reload(); assert.equal(await mat(), 'blue', 'remembered after a reload'); assert.equal(await pg.evaluate(() => window.VGUI.store.get('vg.matc')), 'blue');
await pg.click('#modeSeg [data-mode="solo"]'); await pg.click('#goBtn'); await pg.waitForSelector('#zones .fieldpic', { state: 'attached' }); await pg.waitForTimeout(1200); const seen = new Set([await pic()]);
const n0 = await pg.evaluate(() => document.querySelectorAll('#cards .card[data-iid]').length); await pg.click('#mMenu');
for (const c of ['green', 'red', 'gold', 'purple', 'orange', 'white', 'pink']) { await pg.click('#pzMat [data-matc="' + c + '"]'); assert.equal(await mat(), c); seen.add(await pic()); }
assert.equal(seen.size, 8, 'eight different pictures'); assert.equal(await pg.evaluate(() => document.querySelectorAll('#cards .card[data-iid]').length), n0, 'the cards stay where they are');
await pg.keyboard.press('Escape'); assert.equal(await pg.isHidden('#pause'), true);
await pg.reload(); assert.equal(await mat(), 'pink');
await pg.click('#navOpt'); await pg.check('#matNat'); assert.equal(await pg.evaluate(() => { const S = window.VGUI.S, n = window.VG.inspectDeck(window.VG.DECKS[S.decks[0]]).nation; return window.VGKit.NATION_FIELD[n] === document.body.dataset.mat; }), true, 'the colour of the nation');
await pg.uncheck('#matNat'); assert.equal(await mat(), 'pink', 'back to the chosen colour'); assert.deepEqual(errs, []);
await b.close(); console.log('field colours ok');
