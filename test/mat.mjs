// The owner's own play mat picture: chosen in the settings → lies under both halves, survives a reload, and can be taken away again: node test/mat.mjs
import { chromium } from './pw.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); const errs = [];
await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: html })); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e)));
const has = () => pg.evaluate(() => document.body.classList.contains('has-mat') && getComputedStyle(document.documentElement).getPropertyValue('--matimg').includes('blob:'));
await pg.goto('http://vg.test/'); await pg.waitForTimeout(400); assert.equal(await has(), false);
const png = await pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 350; const x = c.getContext('2d'); x.fillStyle = '#245'; x.fillRect(0, 0, 600, 350); x.fillStyle = '#fc6'; x.font = '80px sans-serif'; x.fillText('MY MAT', 140, 200); return c.toDataURL('image/png').split(',')[1]; });
await pg.setInputFiles('#matIn', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await pg.waitForFunction(() => document.body.classList.contains('has-mat'));
await pg.reload(); await pg.waitForFunction(() => document.body.classList.contains('has-mat'), null, { timeout: 8000 }); assert.equal(await has(), true);
await pg.click('#modeSeg [data-mode="solo"]'); await pg.click('#goBtn'); await pg.waitForSelector('.mown.near'); await pg.waitForTimeout(900);
assert.equal(await pg.evaluate(() => getComputedStyle(document.querySelector('.mown.near')).display), 'block'); await pg.screenshot({ path: 'shots/mat-own.png' });
await pg.evaluate(() => document.querySelector('#matReset').click()); await pg.waitForFunction(() => !document.body.classList.contains('has-mat')); assert.deepEqual(errs, []);
await b.close(); console.log('own mat picture ok');
