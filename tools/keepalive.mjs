// Asks the account server one small question, so that the free Supabase plan does not pause it for lack of use: node tools/keepalive.mjs
// Uses only the public key that is already in the game (app.config.json).
// A visitor who is not signed in may not read the tables, so the database itself answers "permission denied" (42501): that is the healthy answer, and it is still a question to the database.
import fs from 'node:fs';
const { url, key } = JSON.parse(fs.readFileSync(new URL('../app.config.json', import.meta.url), 'utf8')).supabase;
const ask = async path => { const r = await fetch(url.replace(/\/+$/, '') + path, { headers: { apikey: key, Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000) }); const t = await r.text(); return r.ok || /"42501"/.test(t) ? 'ok' : 'error ' + r.status; };
let ok = false;
for (let i = 1; i <= 3 && !ok; i++) {
  if (i > 1) await new Promise(r => setTimeout(r, 10000));
  try { const a = await ask('/auth/v1/health'), d = await ask('/rest/v1/decks?select=id&limit=1'); ok = a === 'ok' && d === 'ok'; console.log('try ' + i + ': accounts ' + a + ', database ' + d); }
  catch (e) { console.log('try ' + i + ': no answer (' + (e.cause && e.cause.code || e.name) + ')'); }
}
console.log(ok ? 'account server is awake' : 'ACCOUNT SERVER DOES NOT ANSWER: open the project on supabase.com and press "Restore project"'); if (!ok) process.exitCode = 1;
