// While a boosted unit attacks, the number under it is its power plus the booster's (the same number the battle uses); after the battle it is its own power again.
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../dist/test.html', import.meta.url), 'utf8');
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
await ctx.route('http://vg.test/**', r => r.fulfill({ contentType: 'text/html', body: html }));
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); await pg.goto('http://vg.test/'); await pg.waitForFunction(() => !document.getElementById('load'));
await pg.evaluate(() => { window.VGUI.newLocal({ mode: 'solo', decks: ['TD01', 'VARGA'], names: ['A', 'B'], first: 0, seed: 7 }); window.VGUI.S.speed = 20; });
const during = [], after = []; let last = null; const end = Date.now() + 60000;
while (Date.now() < end && (during.length < 6 || after.length < 4)) {
  const r = await pg.evaluate(() => {
    const U = window.VGUI, S = U.S, g = S.game, d = g.pending; if (g.over) return { over: 1 }; if (!d || S.busy || S.running) return null; const sn = S.snap, B = sn.battle; const num = i => { const t = S.tags['c' + i]; return t ? [...t.querySelectorAll('text')].map(x => +x.textContent).filter(x => x >= 1000) : null; };
    const o = B && B.booster ? { att: B.attacker, own: sn.cards[B.attacker].power, boost: sn.cards[B.booster].power, atk: B.atk, shown: num(B.attacker) } : { plain: Object.entries(sn.cards).filter(([i, c]) => (c.zone === 'RC' || c.zone === 'VC') && !c.locked && !(B && B.attacker === +i)).map(([i, c]) => [+i, c.power, num(i)]) };
    if (!(o.att && window.__held !== g.history.length)) U.submit(window.VG.bot(g)); else window.__held = g.history.length; return o;
  });
  if (r && r.over) break;
  if (r && r.att) { if (r.shown) { during.push(r); if (during.length === 1) await pg.screenshot({ path: 'shots/boost.png' }); } last = r.att; }
  else if (r && last) { const x = r.plain.find(q => q[0] === last); if (x && x[2]) after.push(x); last = null; }
  await pg.waitForTimeout(15);
}
const ok = during.length >= 3 && during.every(x => x.shown.includes(x.atk) && x.atk >= x.own + x.boost) && after.length >= 2 && after.every(x => x[2].includes(x[1])) && !errs.length;
console.log(JSON.stringify({ during: during.slice(0, 3), after: after.slice(0, 3), n: [during.length, after.length], errs })); console.log(ok ? 'boost number ok' : 'BOOST UI FAILED'); if (!ok) process.exitCode = 1; await b.close();
