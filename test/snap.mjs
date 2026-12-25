// Whole fights between the ready decks with a table picture per event, as the game window makes them (the other fight tests run without pictures,
// so a crash while a picture is taken in the middle of a ride went unseen).  node test/snap.mjs [seeds] [first seed]
import { play, mulb } from './sim.mjs';
const VG = globalThis.VG; const start = VG.Game.prototype.start; VG.Game.prototype.start = function () { this.snapOn = true; return start.call(this); };
const ids = Object.keys(VG.DECKS); const N = +process.argv[2] || 120, from = +process.argv[3] || 1; let ok = 0; const errs = {};
for (let s = from; s < from + N; s++) for (const mode of ['bot', 'random']) {
  const a = ids[s % ids.length], b = ids[(s * 3 + 1 + Math.floor(s / ids.length)) % ids.length];
  const cfg = { seed: s * 7919 + (mode === 'bot' ? 0 : 13), players: [{ name: 'A', deck: VG.DECKS[a] }, { name: 'B', deck: VG.DECKS[b] }] };
  try { play(cfg, Object.assign({ noReplay: true, max: 20000 }, mode === 'random' ? { random: true, rng: mulb(s) } : {})); ok++; }
  catch (e) { const k = e.message.slice(0, 90) + ' ' + String(e.stack).split('\n').slice(1, 3).map(l => l.trim()).join(' < '); (errs[k] = errs[k] || []).push(s + ':' + mode + ' ' + a + ' vs ' + b); }
}
const bad = Object.values(errs).flat().length; console.log('fights with pictures ok ' + ok + ' | failed ' + bad);
for (const k in errs) console.log(errs[k].length, '|', k, '|', errs[k].slice(0, 2).join('; ')); if (bad) process.exitCode = 1;
