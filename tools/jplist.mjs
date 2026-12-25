// Pages of the official Japanese card list, saved by the owner from the browser (data/vgjp-<page>.json, not in the repo) → one list with facts and skill wording. node tools/jplist.mjs
// Writes data/jp-list.json: { rows, trig } in the shape of data/jp.json plus `effect` (Japanese wording) in every row. tools/jpfacts.mjs reads both files. The pages carry no race.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const D = new URL('../data/', import.meta.url); const TR = { '治': 'h', 'ヒール': 'h', '引': 'd', 'ドロー': 'd', 'クリティカル': 'c', '☆': 'c', 'フロント': 'f', '前': 'f', 'オーバー': 'o', '超': 'o' };
export function readPages() {
  const by = new Map(), pages = new Set(); let total = 0;
  for (const f of fs.readdirSync(D).filter(f => /^(vgjp-|list).*\.json$/.test(f))) { const j = JSON.parse(fs.readFileSync(new URL(f, D), 'utf8')); if (!j.items) continue; if (j.perPage === 100) pages.add(j.page); total = j.total; for (const c of j.items) by.set(c.card_number, c); }
  const trig = { h: [], d: [], c: [], f: [], o: [] }, odd = new Set(); const rows = [...by.values()].map(c => {
    if (c.card_trigger && c.card_trigger !== '-') { const k = Object.keys(TR).find(t => c.card_trigger.includes(t)); if (k) trig[TR[k]].push(c.card_number); else odd.add(c.card_trigger); }
    return { no: c.card_number, img: c.picture, name: c.card_name, kana: c.card_name_kana, st: [c.card_kind_name, ...(c.nation_clan_values || []), 'グレード ' + c.grade, 'パワー ' + c.power, 'シールド ' + c.shield], par: c.parallel_param || '', effect: (c.text || '').replace(/<br\s*\/?>/g, '\n') };
  });
  return { rows, trig, odd: [...odd], pages: [...pages].sort((a, b) => a - b), total };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const R = readPages(); fs.writeFileSync(new URL('jp-list.json', D), JSON.stringify({ rows: R.rows, trig: R.trig }));
  console.log({ rows: R.rows.length, withText: R.rows.filter(r => r.effect).length, pages: R.pages.length, of: Math.ceil(R.total / 100), triggers: Object.values(R.trig).flat().length, unknownTriggers: R.odd });
}
