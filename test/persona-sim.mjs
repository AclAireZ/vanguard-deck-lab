// Persona fuzz: the P3 sample deck (SEES line) against the ready decks and itself, bot and random answers; also counts Persona events.
// node test/persona-sim.mjs [games per pairing]
const { play, mulb } = await import('./sim.mjs');
const VG = globalThis.VG;
const d = VG.DECKS.P3; if (!d) throw new Error('no P3 deck'); { const e = VG.inspectDeck(d).errors; if (e.length) throw new Error('P3 deck: ' + e.join('; ')); }
const N = +process.argv[2] || 30; let bad = 0, n = 0; const seen = { arc: 0, skill: 0, persona: 0, gauge: 0, wins: 0 };
for (let s = 1; s <= N; s++) for (const opp of ['TD01', '1MCW2', 'P3']) for (const mode of ['bot', 'random']) {
  n++; const cfg = { seed: s * 7919 + (mode === 'bot' ? 0 : 13), players: [{ name: 'A', deck: d }, { name: 'B', deck: VG.DECKS[opp] }] };
  try { const { G } = play(cfg, mode === 'random' ? { random: true, rng: mulb(s) } : {}); if (G.over.winner === 0) seen.wins++;
    for (const r of G.fl || []) {} for (const r of (G.allTl || [])) {}
    seen.arc += Object.values(G.players[0].arc || {}).reduce((a, b) => a + b, 0) > 0 ? 1 : 0; seen.persona += G.players[0].fight.prf ? 1 : 0; seen.gauge += G.players[0].fight.awk ? 1 : 0;
  } catch (e) { bad++; if (bad < 6) console.log('FAIL', mode, 'vs', opp, 'seed', cfg.seed, String(e.stack || e).split('\n').slice(0, 4).join(' | ')); }
}
console.log('games', n, 'failed', bad, '| P3 games with Arcana markers', seen.arc, '| with a persona ride', seen.persona, '| with an awaken', seen.gauge, '| P3 wins', seen.wins);
if (bad) process.exitCode = 1;
