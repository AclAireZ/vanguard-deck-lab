// Cards whose skill is one of the shared standard patterns (triggers, sentinels, starters, over triggers …: rows without a stored skill), every one compared with its Japanese text. Needs data/jp-list.json. node test/jpstd.mjs
import fs from 'node:fs';
import '../src/engine.js'; import '../src/cards.js'; import '../src/fx.js'; import '../src/db.js';
const VG = globalThis.VG; const U = f => new URL('../' + f, import.meta.url); const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
if (!fs.existsSync(U('data/jp-list.json'))) { console.log('data/jp-list.json is not here: skipped'); process.exit(0); }
const db = L('src/db.json'), jp = L('src/jp.json'); const by = new Map(L('data/jp-list.json').rows.map(r => [r.no, r])); VG.loadDB(L('src/db.json')); VG.loadJP(jp);
const prints = new Map(); for (const r of by.values()) { if (!prints.has(r.name)) prints.set(r.name, []); prints.get(r.name).push(String(r.effect || '').replace(/\s+/g, '')); } const flat = s => s.replace(/\s+/g, '');
const GUARD = '【永】：守護者', G5 = '【永】【(G)】：相手のヴァンガードがグレード３以上なら、このユニットのシールド＋5000。', ON = '【自】：このユニットが(G)に置かれた時、', S15 = 'そのバトル中、このユニットのシールド＋15000。';
export const TEXT = {   // family code → the Japanese wording(s) it stands for (white space, reminders in brackets and "also regarded as" lines removed)
  v: [''], '1': [GUARD + ON + '【コスト】[手札から１枚捨てる]ことで、あなたのユニットを１枚選び、そのバトル中、ヒットされない。'], '2': [GUARD + ON + 'あなたのユニットを１枚選び、そのバトル中、ヒットされない。あなたの手札が２枚以上なら、手札から１枚選び、捨てる。'],
  a: [G5], c: ['【自】【(R)】：このユニットがブーストしたバトル終了時、【コスト】[このユニットをソウルに置く]ことで、あなたのユニットを１枚選び、そのターン中、パワー＋2000。'],
  d: [ON + 'アタックしている相手のユニットが、このターン２回以上アタックしているなら、' + S15], e: [ON + 'あなたのヴァンガードのグレードが、相手のヴァンガードのグレードより低いなら、そのバトル中、このユニットのシールド＋10000。'],
  f: ['【自】【(R)】：このユニットがブーストした時、そのターン中、このユニットのパワー＋2000。'], g: ['【自】：このユニットがライドされた時、あなたが後攻なら、１枚引く。', '【自】：このユニットがライドされた時、あなたが後攻なら１枚引く。'],
  j: ['【永】【(R)】：あなたのターン中、相手のヴァンガードがグレード３以上なら、このユニットのパワー＋5000。'], k: ['【自】：このユニットが(G)から退却した時、このカードをソウルに置いてよい。'],
  m: [ON + 'アタックしているユニットのクリティカルが２以上で、トリガー効果以外の能力でクリティカルが増加しているか元々のクリティカルが２以上なら、' + S15, ON + 'アタックしているユニットがクリティカル２以上で、そのクリティカルがトリガー効果以外で増加しているか元々のクリティカルが２以上なら、' + S15],
  n: [ON + 'このターン３回目のバトルなら、そのバトル中、このユニットのシールド＋10000。'], q: ['【永】【(R)/(G)】：あなたのダメージゾーンが４枚以上なら、このユニットのパワー＋10000/シールド＋10000。'],
  r: ['【永】【(R)/(G)】：あなたのヴァンガードのグレードが、相手のヴァンガードのグレードより低いか、あなたのダメージゾーンが４枚以上なら、このユニットのパワー＋5000/シールド＋5000。'],
  u: ['【起】【(R)】【ターン1回】：【コスト】[【エネルギーブラスト】(3)]することで、そのターン中、このユニットは『ブースト』を得て、パワー＋5000。'],
  w: ['【自】【(R)】：このユニットがグレード３以上をブーストした時、相手のヴァンガードがグレード３以上なら、【コスト】[【ソウルブラスト】(1)]することで、そのバトル中、このユニットのパワー＋10000。'],
  x: [ON + '【コスト】[【エネルギーブラスト】(3)]することで、アタックしているユニットのグレード１につき、' + 'そのバトル中、このユニットのシールド＋5000。'],
  s: ['【自】：あなたのライドフェイズにこのカードが手札から捨てられた時、このカードを(R)に【レスト】でコールしてよい。'], t: ['【自】：あなたのライドフェイズにこのカードが手札から捨てられた時、【コスト】[【ソウルブラスト】(2)]することで、１枚引く。'],
  o0: ['追加効果－あなたのユニットを１枚選び、そのターン中、パワー＋１億！'],
  o1: ['追加効果－【スタンド】しているあなたのリアガードを１枚選び、そのターン中、『【自】【(R)】【ターン1回】：このユニットがアタックしたバトル終了時、このユニットを【スタンド】させる。』を与える。選ばなかったら、１枚引き、あなたの手札からユニットカードを１枚まで選び、(R)にコールする。'],
  o2: ['追加効果－あなたのドロップから１枚選び、手札に加え、あなたのユニットを１枚選び、そのターン中、クリティカル＋１。'], o3: ['追加効果－そのターン中、あなたの前列のユニットすべてのパワーとクリティカルを２倍にする！'],
  o4: ['追加効果－このファイト中、あなたは『あなたのターン中、あなたのヴァンガードすべてのパワー＋10000/クリティカル＋１』を得る！'], o5: ['追加効果－あなたのヴァンガードを１枚選び、【スタンド】させる！'],
  o6: ['追加効果－そのターン中、あなたはリアガードがアタックしたバトルでもドライブチェックを行う！'], o7: ['追加効果－１枚引く！あなたのユニットを１枚選び、そのターン中、クリティカル＋１！あなたの前列のユニットすべてのパワー＋10000！あなたのダメージゾーンの枚数が相手以上なら、あなたのダメージゾーンから１枚選び、回復する！'],
  o8: ['追加効果－このファイト中、あなたは『あなたのターン中、あなたのリアガードすべてのパワー＋10000』を得る！'],
};
const ICON = { アイチ: 'aichi', 櫂: 'kai', レン: 'ren', クロノ: 'chrono', 新右衛門: 'shinemon' }; const OWN = new Set(['Persona Shield']);   // written by hand
const bad = []; let n = 0;
db.rows.forEach((r, i) => {
  if (!jp.link[i] || r[14] != null) return; n++; const x = by.get(jp.link[i][0]); const say = (w, a) => bad.push(r[0] + ' ' + r[1] + ' [' + (r[10] || '-') + ']: ' + w + (a ? ' — ' + a : '')); if (!x) return say('not in the Japanese list');
  if (OWN.has(r[1])) return; const R = VG.DB.byNo[r[0]], d = VG.card(r[0]);
  let t = String(x.effect || '').replace(/\s+/g, ''); if (t === '-') t = ''; if (!t) t = (prints.get(x.name) || []).find(e => e.length > 1 && !/アイコン】$/.test(e)) || '';   // another printing has the text
 
  const ic = /【(アイチ|櫂|レン|クロノ|新右衛門)アイコン】/.exec(t); if (ic) t = t.replace(ic[0], ''); { const all = (prints.get(x.name) || []).map(e => (/【(アイチ|櫂|レン|クロノ|新右衛門)アイコン】/.exec(e) || [])[1]).map(q => ICON[q] || null); if (!all.includes(R.icon || null) || (ic && R.icon !== ICON[ic[1]])) say('character icon', (ic ? ic[1] : 'none') + ' / ' + R.icon); }
  const w = /〈([^〉]*ワールド)〉/.exec(t); if (w) t = t.replace(w[0], '');   // the World only matters for skills that ask for one (tools/jpskills.mjs WORLDS)
  const lim = /「([^」]+)」はデッキに([０-９0-9]+)枚まで入れられる。/.exec(t); if (lim) { t = t.replace('【永】：' + lim[0], ''); if (lim[1] !== flat(x.name)) say('limit of another card', lim[1]); } const max = lim ? +lim[2].normalize('NFKC') : r[9] === 'over' ? 1 : 4; if (R.lim !== max) say('copies in a deck', max + ' / ' + R.lim);
  const as = /【永】：このカードは「([^」]+)」として(も?)扱う。/.exec(t); if (as) t = t.replace(as[0], '');
  if (as) { const e = VG.DB.rows.filter(q => flat(q.jname || '') === as[1]); if (!e.length) say('regarded as a card that is not in the game', as[1]); else if (!e.some(q => q.name === d.as)) say('regarded as', as[1] + ' = ' + e[0].name + ' / ' + d.as); } else if (d.as) say('second name not in the Japanese text', d.as);
  const k = r[10] || (r[2] === 'X' ? 'v' : ''); const core = t.replace(/（[^）]*）/g, ''); if (!TEXT[k]) return say('no pattern', t); if (!TEXT[k].includes(core)) say('wording', t);
  if (/守護者/.test(t) !== !!d.sentinel) say('sentinel'); if (r[2] === 'U' && !d.auto) say('counted as not automatic');
});
for (const b of bad) console.log('  ' + b); console.log('checked ' + n + ' bad ' + bad.length); process.exit(bad.length ? 1 : 0);
