// Skills of the cards whose abilities still had manual parts (Persona DZ-TBP02, Lyrical Monasterio DZ-LBT03 and some promos), written from the JAPANESE text. Run after jpskills and before build: node tools/jpauto.mjs [--check]
// number of the Japanese card (or of the row) → { ability index: new ability, set: {card keys}, all: whole skill, copy: 'number' (same text as that card) }. Everything listed is automatic afterwards, so `miss` / `asst` go away. Safe to run again.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const U = f => new URL('../' + f, import.meta.url); const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
const vg = f => ['uq', 'm', 'v', '>=', 1, f], G3 = ['vg', { gmin: 3 }], both = (a, b) => ['and', a, b];
const all = (...c) => c.reduceRight((b, a) => ['and', a, b]);
const drawn = { rc: 'demon' }, MYDEMON = { or: [{ rc: 'demon' }, { rc: 'succubus' }] };
const RG = (n, f, o) => ['ch', Object.assign({ s: 'm', k: 'r', n }, f ? { f } : {}, o || {})];
const PG = (n, f, o) => ['ch', Object.assign({ s: 'o', k: 'r', n }, f ? { f } : {}, o || {})];
const VG1 = ['ch', { s: 'm', k: 'v', n: 1 }];
const top = (n, F, m) => [['lk', n], ['pk', ['looked'], m || 1, 1, F], ['to', 'it', 'hand', 1], ['shuf']];
const discard = [['pk', ['hand'], 1, 0, {}], ['to', 'it', 'drop']], handSoul = [['pk', ['hand'], 1, 0, {}], ['to', 'it', 'soul']];
const backHand = { t: 'a', z: 'R', on: { e: 'tend' }, d: [['may', [['to', 'me', 'hand']]]] };
const orPay = k => ['modal', [{ k: [k], d: [['say', 'ไม่ต้องนำการ์ดจากมือเข้าโซล']] }, { d: handSoul }]];
/* "from your ride deck you may reveal a grade 3 with …; if you did, or your vanguard is …" */
const rideShow = (F, or, then) => [['pk', ['ride'], 1, 1, F], ['reveal'], ['if', ['or', ['got'], or], then]];
/* "when your … is attacked: bind this card from drop, +10000 for that battle; no more cards of this name this turn" */
const dropGuard = (key, k, wf) => ({ t: 'a', z: 'D', on: { e: 'uAtked', s: 'm', k, wf }, c: [['once', key]], k: [['self', 'bind']], d: [['tfset', key], ['itu', 'tgt'], ['bf', 'it', { power: 10000 }, 'b']] });
const inSoul = { t: 'a', on: { e: 'disc', ph: 't', alt: { e: 'retGC' } }, d: [['may', [['to', 'me', 'soul']]]] };
/* ----- DZ-TBP02 ----- */
const P = n => ['vg', { rc: n, nh: 'Protagonist' }], P3 = ['vg', { nh: 'P3 Protagonist' }];
const arc = n => ['arcc', n, '>=', 3];
const place = (cond, k, d) => Object.assign({ t: 'a', on: { e: 'placeRC' }, c: [cond, ['snab']] }, k ? { k } : {}, { d });
const guardOrder = rc => ({ all: { og: 10000, a: [{ t: 'a', z: 'G', on: { e: 'placeGC' }, c: [['vg', { rc }], ['cmp', ['atkn', 'atk'], '>=', 2]], d: [['bf', 'me', { shield: 15000 }, 'b']] }] } });
/* ----- DZ-LBT03 ----- */
const COLLAB = { cob: 1 }, MOFU = { nh: 'Mofu Friends!' }, CP = ['vg', { nh: 'Colorful Pastorale' }], MEL = { tag: 'colorful melody' }, CLANV = f => vg(Object.assign({ cln: 1 }, f || {}));
const aileinaDisc = { t: 'a', on: { e: 'disc', ph: 't' }, c: [vg({ nh: 'Aileina' })], d: [['to', 'me', 'order']] };
const aileinaBack = { t: 'k', z: 'O', c: [vg({ g: [3, 99], nh: 'Aileina' }), ['once', 'aileinaBack']], k: [['self', 'ohand']], d: [['tfset', 'aileinaBack'], ['pk', ['drop'], 1, 0, { ty: 'nu', ns: 1, g: [0, 2] }], ['cl', 'it', {}]] };
const aileina7 = by => ({ t: 'a', on: { e: 'rode', by }, d: [['lk', 7], ['pk', ['looked'], 3, 1, { nh: 'Aileina' }], ['set', 'n', ['it'], '-'], ['to', 'it', 'order'], ['shuf'], ['if', ['cmp', ['var', 'n'], '<=', 1, 'วางไม่เกิน 1 ใบ'], [['draw', 1]]]] });
const demonGuard = { t: 'a', z: 'V', on: { e: 'uPlace', s: 'm', k: 'g', wf: MYDEMON }, d: [['ch', { s: 'o', k: 'u', n: 1, f: { atg: 1 } }], ['bf', 'it', { power: -5000 }, 'b']] };
const vgMinus = [['ch', { s: 'o', k: 'v', n: 1 }], ['bf', 'it', { power: -2000 }, 't']];
/* look at seven: up to one Demon and up to one Succubus into soul; n = how many went, tr = triggers among them */
const demons7 = [['lk', 7], ['pk', ['looked'], 1, 1, { rc: 'demon' }], ['set', 'n', ['it'], '-'], ['set', 'tr', ['it', { tru: 1 }], '-'], ['to', 'it', 'soul'], ['pk', ['looked'], 1, 1, { rc: 'succubus' }], ['set', 'n', ['add', ['var', 'n'], ['it']], '-'], ['set', 'tr', ['add', ['var', 'tr'], ['it', { tru: 1 }]], '-'], ['to', 'it', 'soul'], ['shuf']];
const backCol = nh => ({ t: 'a', z: 'D', on: { e: 'uPlace', s: 'm', wf: { nh } }, k: [['eb', 3]], d: [['cl', 'me', { colevt: 1, row: 'b' }]] });
const noStandYet = f => ['not', ['tlq', { k: 'stand', s: 'm', zone: 'RC', ph: 'battle', f, th: (f.sn ? 'เรียร์การ์ดของคุณชื่อเดียวกับยูนิทนี้' : 'เรียร์การ์ดของคุณ') + 'กลับมาสแตนด์ในแบทเทิลเฟสนี้' }]];
const mermaidTop = { rc: 'mermaid', ns: 1 };
const GRIM = { ty: 'so', rc: "frieren: beyond journey's end", nn: 'A Silly But Fun Journey' }, grimoire = [['sr', ['deck', 'drop'], 1, 1, GRIM], ['to', 'it', 'order'], ['shuf']];
const crimson = [['sr', ['deck'], 1, 1, { rc: 'crimson moon' }], ['to', 'it', 'hand', 1], ['shuf']], HANGAR = { nh: 'Battle Beast Machine', nh2: 'Overdrive' };
const ZERITH = 'Great Magick Caster of the Crimson Moon, Zerith "Mirazh"';
export const AUTO = {
  'DZ-TBP02/016': { 3: { t: 'k', z: 'R', c: [P('p4'), arc('aeon'), ['vgpn', '>=', 2], ['cmp', ['zf', 'bind', { sn: 1 }], '==', 0]], k: [['self', 'bind']], d: [['persona']] } },
  'DZ-TBP02/022': { 3: { t: 'c', z: 'R', c: [P('p5'), arc('the star'), ['placedNow']], s: { s: 'm', k: 'r', f: { pbyf: { nm: 'Hifumi Togo: Strategic Shogi Pro' } } }, m: { power: 5000 } } },
  'DZ-TBP02/032': { 2: { t: 'a', on: { e: 'placeRC', ph: 'm' }, k: [['cb', 1]], d: [['pk', ['drop'], 1, 0, { nh: 'Akihiko Sanada', nh2: 'Koromaru', ty: 'u', nrg: 1 }], ['cl', 'it', {}]] } },
  'DZ-TBP02/038': guardOrder('p3'), 'DZ-TBP02/047': guardOrder('p4'), 'DZ-TBP02/057': guardOrder('p5'),
  'DZ-TBP02/042': { 0: place(P('p4'), null, [...top(7, { rc: 'p4', nh: 'Protagonist' }), ['if', ['got'], [['if', arc('the moon'), [['pk', ['hand', 'drop'], 1, 0, {}]], [['pk', ['hand'], 1, 0, {}]]], ['to', 'it', 'soul'], ['if', both(['got'], ['arcc', 'the moon', '<=', 2]), [['ffset', 'noArc:the moon']]]]]]) },
  'DZ-TBP02/052': { 1: dropGuard('bindKasumi', 'v', { g: [3, 99], rc: 'p5', nh: 'Protagonist' }) },
  'DZ-TBP02/053': { 0: place(P('p5'), [['sb', 1]], [VG1, ['cbless', 1, 'act']]) },
  'DZ-TBP02/058': { 1: { t: 'a', on: { e: 'trigz' }, c: [['evz', 'kind', 'damage'], ['not', ['ff', 'ฮีลด้วยสกิลการ์ดชื่อนี้']]], d: [['if', ['cmp', ['z', 'damage'], '==', 5], [['rvt', 1], ['if', ['itIs', { snv: 1 }], [['heal', 1], ['ffset', 'ฮีลด้วยสกิลการ์ดชื่อนี้']]]]]] } },
  'DZ-TBP02/059': { 0: place(P('p5'), [['eb', 1]], [['if', arc('strength'), [['ch', { s: 'm', k: 'u', n: 2, up: 1, f: { hgz: 'per' } }]], [['ch', { s: 'm', k: 'u', n: 1, f: { hgz: 'per' } }]]], ['bf', 'it', { power: 5000 }, 't']]) },
  'DZ-TBP02/061': { 1: place(P3, null, [RG(1), ['grant', 'it', [{ t: 'c', z: 'R', m: { resist: 1 } }], 'o'], ['if', arc('the magician'), [['grant', 'it', [{ t: 'c', z: 'R', m: { immune: 1 } }], 'o']]]]) },
  'DZ-TBP02/063': { 1: place(P3, [['h2s', 1, {}]], [['if', both(arc('justice'), G3), [['bf', 'vgs', { driveMin: 3 }, 't']], [['draw', 1]]]]) },
  'DZ-TBP02/068': { 3: { t: 'k', z: 'R', c: [P('p4'), arc('the jester'), ['placedNow'], ['placedByF', { nm: 'Tohru Adachi: Young Detective' }], ['not', ['ff', 'ใช้ ACT ของการ์ดชื่อนี้']]], d: [['ffset', 'ใช้ ACT ของการ์ดชื่อนี้'], ['orand', 1]] } },
  'DZ-TBP02/070': { 0: place(P('p4'), null, [['draw', 1], ['if', both(arc('death'), ['cmp', ['zf', 'bind', { sn: 1 }], '==', 0]), [['to', 'me', 'bind']], discard]]) },
  'DZ-TBP02/071': { 0: place(P('p4'), null, [...top(5, { nh: 'Nanako Dojima' }), ['if', both(['got'], ['not', arc('the hierophant')]), [['to', 'me', 'bottom']]]]) },
  'DZ-TBP02/075': { 0: place(P('p5'), null, [['ec', 1], ['if', arc('the hierophant'), [['pk', ['drop'], 1, 0, {}], ['to', 'it', 'soul']]]]) },
  'DZ-TBP02/076': { 0: place(P('p5'), [['cb', 1]], [['if', arc('judgement'), [['sr', ['deck'], 1, 1, { or: [{ nh: 'Goro Akechi' }, { rc: 'p5', nh: 'Protagonist', ty: 'u' }] }]], [['sr', ['deck'], 1, 1, { nh: 'Goro Akechi' }]]], ['to', 'it', 'hand', 1], ['shuf']]) },
  'DZ-TBP02/077': { 0: place(P('p5'), null, [VG1, ['if', arc('the councillor'), [['grant', 'it', [{ t: 'c', z: 'V', m: { resist: 1 } }], 'f']], [['grant', 'it', [{ t: 'c', z: 'V', m: { resist: 1 } }], 'o']]]]) },
  'DZ-TBP02/078': { 0: place(P('p5'), null, [...top(7, { nm: 'P5 Protagonist (Joker): Take Your Heart' }), ['if', ['got'], [['if', arc('the moon'), [orPay(['eb', 3])], handSoul]]]]) },
  'DZ-TBP02/079': { 0: place(P('p5'), null, [['if', arc('fortune'), [['lk', 2], ['pk', ['looked'], 2, 1, {}], ['to', 'it', 'soul'], ['rs', 'top']], [['lk', 1], ['or', [['to', 'it', 'top']], [['to', 'it', 'soul']]]]]]) },
  'DZ-TBP02/082': { set: { rcSave: { nh: 'Elizabeth', nh2: 'Margaret' }, rcSaveOpp: 1 } },
  'DZ-TBP02/083': { 0: place(P('p4'), null, [['draw', 1], ...handSoul, ['if', both(['got'], arc('the empress')), [['bf', 'vgs', { power: 5000 }, 't']]]]) },
  'DZ-TBP02/084': { 0: { t: 'k', z: 'R', k: [['cb', 1], ['self', 'soul']], d: [RG(1, { hgz: 'per' }), ['srcl'], ['to', 'it', 'hand', 1], ['shuf']] } },
  'DZ-TBP02/092': { 0: place(P('p3'), [['cb', 1]], [['grant', 'me', { t: 'a', z: 'R', on: { e: 'tend' }, d: [['to', 'me', 'hand']] }, 't'], ['if', arc('the hanged man'), [['itu', 'vg'], ['statto', 'it', { crit: 2 }, 't']]]]) },
  'DZ-TBP02/098': { 1: place(P3, null, [VG1, ['grant', 'it', [{ t: 'c', z: 'V', m: { resist: 1 } }], 'o'], ['if', arc('the star'), [['grant', 'it', [{ t: 'a', z: 'V', on: { e: 'end', a: 1 }, d: [['sc', 1], ['ec', 1]] }], 't']]]]) },
  'DZ-TBP02/113': { 0: place(P('p4'), null, [['ec', 1], ['if', arc('the hanged man'), [['bf', 'vgs', { power: 5000 }, 't']]]]) },
  'DZ-TBP02/114': { 0: place(P('p4'), null, [['if', arc('the tower'), [['opp', [['itz', ['hand'], {}], ['reveal']]]], [['opp', [['pk', ['hand'], 1, 0, {}], ['reveal']]]]]]) },
  'DZ-TBP02/125': { 0: place(P('p5'), null, [['lk', 1, 'o'], ['if', arc('the devil'), [['may', [['pk', ['looked'], 1, 0, {}], ['to', 'it', 'bottom']]]]]]) },
  'DZ-TBP02/126': { 0: place(P('p5'), [['sb', 1]], [VG1, ['grant', 'it', [{ t: 'a', z: 'V', l: 1, on: { e: 'oGuard' }, c: [['attacking'], ['gfirst']], d: [['ch', { s: 'o', k: 'g', n: 1 }], ['rt', 'it']] }], 't']]) },
  'DZ-TBP02/127': { 0: place(P('p5'), null, [['draw', 1], ['if', arc('the sun'), [orPay(['cb', 1])], handSoul]]) },
  'DZ-TBP02/T43': { set: { sk: [{ n: 'freila', k: [['eb', 2]], d: [['bf', 'me', { power: 10000 }, 'b'], PG(1, { chby: { sk: 1 } }), ['rt', 'it']] }, { n: 'vajra blast', d: [PG(1, { colt: 1, natkd: 1 }), ['if', ['got'], [['retgt', 'add']]], ['later', 't', [['rt', 'me']]]] }] } },
  'DZ-TBP02/T45': { set: { sk: [{ n: 'psio', k: [['eb', 1]], d: [['bf', 'me', { power: 5000 }, 'b'], ['if', ['pwby', 'tgt'], [['bf', 'me', { power: 10000 }, 'b']]]] }, { n: 'one-shot kill', k: [['sb', 2]], d: [['bf', 'me', { power: 10000 }, 'b'], PG(1, { natkd: 1 }), ['rt', 'it']] }] } },
  'DZ-TBP02/T46': { set: { sk: [{ n: 'wall of life', k: [['eb', 3]], d: [['grant', 'rgs', [{ t: 'c', z: 'R', m: { stayOnce: 1 } }], 'o']] }] } },
  'DZ-TBP02/T50': { set: { sk: [{ n: 'masquerade', k: [['sb', 1]], d: [['bf', 'me', { power: 10000 }, 'b'], ['if', ['not', ['atkVG']], [['later', 'b', [['st', 'me']]]]]] }] } },

  'DZ-LBT03/001': { 0: { t: 'a', z: 'O', on: { e: 'phase', ph: 'r' }, c: [vg({ sn: 1 })], k: [['disc', 1, {}]], d: [['ride', 'me'], ['if', ['got'], [['persona'], ['noride']]]] },
    2: { t: 'k', z: 'V', l: 1, k: [['cb', 1]], d: [RG(['zf', 'order', { nh: 'Aileina' }]), ['collab'], ['set', 'n', ['paid'], '-'],
      ['if', ['cmp', ['var', 'n'], '>=', 1, 'คอลแลบ 1 ใบขึ้นไป'], [['grant', 'me', [{ t: 'c', z: 'V', s: { s: 'm', k: 'r', f: { row: 'f', cob: 1 } }, m: { power: 1 }, per: ['trpw'] }], 't']]], ['if', ['cmp', ['var', 'n'], '>=', 3, 'คอลแลบ 3 ใบขึ้นไป'], [['bf', 'me', { drive: 1 }, 't']]],
      ['if', ['cmp', ['var', 'n'], '>=', 5, 'คอลแลบ 5 ใบขึ้นไป'], [['grant', 'me', [{ t: 'a', z: 'V', l: 1, on: { e: 'atk' }, d: [RG(1), ['st', 'it']] }], 't']]]] },
    3: { t: 'c', z: 'V', c: [['my']], s: { s: 'm', k: 'r', f: COLLAB }, m: { power: 5000 } } },
  'DZ-LBT03/002': { 2: { t: 'a', z: 'R', l: 1, on: { e: 'pwup', by: 'v', act: 1, byf: { g: [3, 99], nh: 'Krysrain' } }, d: [['grant', 'me', [{ t: 'a', z: 'R', on: { e: 'end', a: 1 }, k: [['self', 'soul']], d: [['draw', 1]] }], 't']] } },
  'DZ-LBT03/005': { 0: { t: 'c', z: 'RG', c: [CP], s: { s: 'm', k: 'r', f: MEL }, m: { intercept: 1, backInt: 1 } }, 1: { t: 'a', on: { e: 'placeRC' }, c: [CP], k: [['alt', [['cb', 1]], [['h2s', 1, {}]]]], d: [['draw', 1]] } },
  'DZ-LBT03/006': { 3: { t: 'k', z: 'V', l: 1, k: [['cb', 1]], d: [['if', ['ovg', 3], [RG(2, MEL)], [RG(1, MEL)]], ['grant', 'it', [{ t: 'c', z: 'Rb', m: { backAtk: 1 } }, { t: 'c', z: 'Rb', c: [['persona']], m: { power: 10000 } }], 't']] }, 4: { t: 'a', on: { e: 'placeVC' }, d: top(7, MEL) } },
  'DZ-LBT03/007': { 0: { t: 'c', z: 'RG', c: [CP, ['ovg', 3]], s: { s: 'm', k: 'g', f: MEL }, m: { shield: 5000, u1: 'cpFi' } }, 1: { t: 'a', on: { e: 'placeGC' }, c: [CP], d: [['bf', 'me', { shield: 5000 }, 'b']] } },
  'DZ-LBT03/008': { 1: { t: 'k', z: 'V', l: 1, k: [['zc', 1, {}, 'soul', 'drop']], d: [['itpd', 0], ['keep', 'c'], ['pk', ['drop'], 1, 0, { ty: 'nu', ns: 1, rsv: 'c' }], ['cl', 'it', { pos: 'BC' }]] },
    2: { t: 'k', z: 'V', l: 1, k: [['cb', 1]], d: [['ch', { s: 'm', k: 'u', n: 99, up: 1 }], ['set', 'n', 1, '-'], ['if', ['itDiff', 4], [['set', 'n', 2, '-']]], ['if', ['itDiff', 5], [['set', 'n', 3, '-']]], ['say', 'ทำ 1 อย่าง (เลือก 4 ใบชื่อต่างกันทั้งหมด: ทำ 2 อย่าง · 5 ใบขึ้นไปชื่อต่างกันทั้งหมด: ทำทุกอย่าง)'],
      ['modal', [{ d: [RG(1), ['bf', 'it', { power: 10000 }, 't']] }, { d: [RG(1), ['grant', 'it', [{ t: 'c', z: 'R', m: { backAtkC: 1 } }], 't'], ['if', ['ovg', 3], [['bf', 'it', { power: 10000 }, 't']]]] }, { d: [RG(1), ['grant', 'it', [backHand], 't']] }], 0, ['var', 'n']]] } },
  'DZ-LBT03/009': { 1: { t: 'a', z: 'V', on: { e: 'tend' }, c: [['cmp', ['tl', { k: 'mv', s: 'm', from: 'soul', to: 'RC', th: 'ยูนิทของคุณที่ลง RC จากโซลในเทิร์นนี้' }], '>=', 2]], d: [['draw', 1]] },
    3: { t: 'a', z: 'V', on: { e: 'uPlace', s: 'm', k: 'r', ph: 't', wf: MYDEMON }, d: vgMinus }, 4: { t: 'a', z: 'V', on: { e: 'dcheck', k: 'a', f: MYDEMON }, d: vgMinus }, 5: demonGuard },
  'DZ-LBT03/010': { 1: { t: 'k', z: 'V', l: 1, k: [['alt', [['sb', 2]], [['rg2s', 1, { nh: 'Earnescorrect Follower', nh2: 'Earnescorrect Supporter' }]]]], d: [['sr', ['deck', 'drop'], 1, 1, { nm: 'Aim to be the Strongest Idol!' }], ['to', 'it', 'hand', 1], ['shuf']] },
    2: { t: 'a', z: 'V', l: 1, on: { e: 'hit' }, d: [['modal', [{ d: [['draw', 2]] }, { d: [['draw', 1]] }, { d: [['say', 'ไม่จั่วการ์ด']] }]], ['bf', { s: 'm', k: 'r', f: { nh: 'Earnescorrect' } }, { power: 5000 }, 't']] } },
  'DZ-LBT03/011': { 0: { t: 'k', z: 'D', c: [vg({ g: [3, 99], nh: 'Aileina' }), ['noSame']], k: [['alt', [['eb', 3]], [['disc', 1, {}]]]], d: [['cl', 'me', {}]] },
    1: { t: 'a', z: 'R', on: { e: 'uAtk', s: 'm', k: 'v', wf: { g: [3, 99] } }, c: [['ovg', 3], ['uis', 'me', COLLAB], noStandYet({ sn: 1 })], k: [['cb', 1]], d: [['st', 'me']] }, 2: { t: 'a', z: 'R', on: { e: 'tend' }, c: [['cmp', ['atkn', 'me'], '>=', 2]], k: [['self', 'bind']], d: [['draw', 1]] } },
  'DZ-LBT03/012': { 0: { t: 'k', z: 'V', l: 1, k: [['cb', 1]], d: [['rep', 3, [['grant', 'me', [{ t: 'a', z: 'V', l: 1, on: { e: 'dcheck', k: 'a', f: { or: [{ rc: 'ghost', ty: 'nu' }, { nh: 'Feltyrosa', g: [3, 3] }] } }, c: [['cmp', ['open'], '>=', 1], ['not', ['evf', { inz: ['RC'] }]]],
        d: [['itev', 'iid'], ['may', [['cl', 'it', { open: 1 }], ['if', ['got'], [['bf', 'it', { power: 5000 }, 't'], ['if', ['cmp', ['tl', { k: 'mv', s: 'm', to: 'RC', by: 'me', th: 'ยูนิทที่ถูกคอลด้วยสกิลของยูนิทนี้ในเทิร์นนี้' }], '<=', 2], [['bf', 'me', { drive: 1 }, 't']]]]]]]] }], 't']]]] },
    2: { t: 'c', z: 'V', c: [['my']], s: { s: 'm', k: 'u', f: { row: 'f', or: [{ rc: 'vampire' }, { rc: 'ghost' }] } }, m: { power: 5000 } } },
  'DZ-LBT03/013': { 0: { t: 'k', z: 'V', l: 1, k: [['eb', 3]], d: [['draw', 1], RG(['gr', 'ovg'], null, { up: 1 }), ['bf', 'it', { power: 5000 }, 't']] },
    1: { t: 'a', z: 'V', on: { e: 'end', a: 1 }, k: [['cb', 1]], d: [['pk', ['hand'], 1, 1, { nh: 'Riviere' }], ['ride', 'it', 'stand', 'carry'], ['if', ['got'], [['statto', 'it', { drive: 1 }, 't'], ['noride']]]] },
    2: { t: 'a', z: 'V', on: { e: 'phase', ph: 'm' }, c: [['noRide']], d: [['pget', [{ t: 'c', s: 'front', m: { power: 5000 }, per: ['zf', 'soul', { nm: 'Top Idol, Riviere' }] }], 't']] } },
  'DZ-LBT03/014': { 1: { t: 'k', z: 'V', k: [['eb', 3]], c: [['cmp', ['zs', ['farm'], Object.assign({ ty: 'u' }, MOFU)], '>=', 1]], d: [['pk', ['farm'], 1, 0, Object.assign({ ty: 'u' }, MOFU)], ['cl', 'it', {}]] },
    3: { t: 'a', z: 'V', on: { e: 'uPlace', s: 'm', k: 'g', wf: MOFU }, k: [['eb', 2]], d: [['pk', ['rc', 'farm'], 1, 1, Object.assign({ ty: 'nu' }, MOFU)], ['if', ['itIs', { inz: 'RC' }], [['togc']], [['cl', 'it', { gc: 1 }]]], ['bf', 'it', { gcBottom: 1 }, 'b']] } },
  'DZ-LBT03/015': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Riviere' })], k: [['alt', [['cb', 1]], [['eb', 3]]]], d: [...top(7, { nh: 'Riviere' }), ['if', ['none'], [['or', [['draw', 1]], [['pk', ['soul', 'drop'], 1, 0, { nh: 'Riviere' }], ['to', 'it', 'hand']]]]], ['if', G3, [['bf', 'me', { power: 5000 }, 't']]]] } },
  'DZ-LBT03/016': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Feltyrosa' })], k: [['alt', [['cb', 1]], [['if', G3, [['eb', 3]]]]]], d: [['lk', 1], ['or', [['to', 'it', 'hand']], [['to', 'it', 'top'], ['grant', 'me', [{ t: 'a', z: 'R', on: { e: 'end', a: 1 }, d: [['to', 'me', 'bottom'], ['later', 't', [['draw', 1]]]] }], 't']]]] },
    1: { t: 'a', z: 'R', on: { e: 'atk' }, d: [['may', [['if', both(['placedNow'], ['placedFrom', 'deck']), [['bf', 'me', { power: 10000 }, 'b']], [['bf', 'me', { power: 5000 }, 'b']]], ['later', 'b', [['to', 'me', 'bottom']]]]]] } },
  'DZ-LBT03/017': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Clarissa' })], d: [...top(7, { or: [{ rc: 'dragoroid', ns: 1 }, { ty: 'no', reg: 0 }] }), ['if', ['got'], [orPay(['eb', 3])]]] },
    1: { t: 'a', z: 'R', l: 1, on: { e: 'uAtk', s: 'm', k: 'v', wf: { g: [3, 99], nh: 'Clarissa' } }, c: [noStandYet({})], k: [['cb', 1]], d: [['st', 'me']] } },
  'DZ-LBT03/018': { 1: { t: 'c', z: 'RG', c: [vg({ rc: 'ghost' })], m: { shield: 5000 } }, 2: { t: 'c', z: 'RG', c: [vg({ rc: 'ghost' }), G3], m: { boost: 1 } }, set: { asZ: 'deck' } },
  'DZ-LBT03/019': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Titania' })], k: [['cb', 1]], d: [['modal', [{ d: [['draw', 1]] }, { d: [['pk', ['soul'], 1, 0, { ty: 'nu', ns: 1, gv: 1, or: MYDEMON.or }], ['cl', 'it', { row: 'b' }]] }]]] },
    1: { t: 'a', z: 'R', l: 1, on: { e: 'end', a: 1, tg: { g: [3, 99] } }, c: [['placedNow'], ['placedBy', 'v'], ['placedByF', { g: [3, 99], nh: 'Titania' }]], k: [['sb', 2]], d: [['st', 'me'], ['bf', 'me', { power: 5000 }, 't'], ['statto', 'me', { crit: 1 }, 't']] }, 2: { t: 'c', z: 'G', c: [['pwby', 'any', 'v']], m: { shield: 5000 } } },
  'DZ-LBT03/021': { 1: { t: 'c', z: 'R', c: [['my'], ['cmp', ['zs', ['farm'], MOFU], '>=', 10]], m: { power: 10000 } } },
  'DZ-LBT03/023': { 1: { t: 'a', z: 'R', on: { e: 'end', a: 1 }, k: [['self', 'retire']], d: [...demons7, ['if', ['cmp', ['var', 'n'], '>=', 2, 'วางเข้าโซล 2 ใบ'], [['may', [RG(1), ['to', 'it', 'hand']]]]]] }, 2: inSoul },
  'DZ-LBT03/025': { set: { cb: { c: [['not', ['vg', { nh: 'Feltyrosa' }]]] } } },
  'DZ-LBT03/026': { 1: { t: 'a', on: { e: 'placeRC' }, c: [['orgs', '==', 0]], k: [['eb', 3]], d: [['opp', [['pk', ['drop'], 1, 0, { ty: 'u' }], ['cl', 'it', { na: 'p' }]]]] } },
  'DZ-LBT03/027': { 1: { t: 'c', z: 'RG', c: [vg({ rc: 'mermaid' })], m: { shield: 5000 } }, 2: { t: 'c', z: 'RG', c: [vg({ rc: 'mermaid' }), G3], m: { power: 5000 } } },
  'DZ-LBT03/028': { 0: { t: 'a', on: { e: 'placeRC' }, d: rideShow({ g: [3, 3], nh: 'Krysrain' }, vg({ g: [3, 99], nh: 'Krysrain' }), [['pay', [['cb', 1]]], ['lk', 7], ['pk', ['looked'], 1, 1, { ty: 'u', ns: 1, gv: 1 }], ['reveal'], ['set', 'c', 0, '-'], ['if', ['itIs', { nrg: 1 }], [['cl', 'it', {}], ['if', ['got'], [['set', 'c', 1, '-']]]]], ['shuf'], ['if', ['cmp', ['var', 'c'], '==', 0, 'ไม่ได้คอล'], [['cc', 1]]]]) } },
  'DZ-LBT03/029': { 0: { t: 'k', z: 'R', c: [['persona']], k: [['self', 'soul']], d: [RG(2), ['grant', 'it', [backHand], 't'], ['noact', 'sn']] } },
  'DZ-LBT03/030': { all: { a: [{ t: 'a', on: { e: 'placeRC', from: ['hand'] }, c: [vg({ rc: 'mermaid' })], k: [['cb', 1], ['sb', 1]], d: [['modal', [{ d: [['draw', 2], ['pk', ['hand'], 2, 0, {}], ['to', 'it', 'drop']] }, { c: ['or', CLANV(), G3], d: [['draw', 2], ...discard] }]]] },
    { t: 'a', z: 'R', on: { e: 'atk' }, c: [['or', ['ovg', 3], both(CLANV(), ['ovg', 2])]], d: [['bf', 'me', { power: 5000 }, 'b']] }] } },
  'DZ-LBT03/031': { all: { a: [{ t: 'a', z: 'R', on: { e: 'ustate', n: 'คอลแลบ' }, k: [['alt', [['cb', 1]], [['disc', 1, {}]]]], d: [['draw', 1]] }, { t: 'c', z: 'RG', c: [['uis', 'me', COLLAB]], m: { resist: 1, power: 5000, shield: 5000 } }] } },
  'DZ-LBT03/034': { 1: { t: 'k', z: 'D', c: [vg({ nh: 'Clarissa' }), ['ovg', 3], ['once', 'bindEsseno']], k: [['cb', 1], ['self', 'bind']], d: [['tfset', 'bindEsseno'], VG1, ['grant', 'it', [{ t: 'a', z: 'V', on: { e: 'atk' }, c: [['tlq', { k: 'ord', s: 'm', f: { nm: 'Aim to be the Strongest Idol!' }, th: 'เพลย์ "Aim to be the Strongest Idol!" ในเทิร์นนี้' }]], d: [RG(1, { nh: 'Earnescorrect Member' }), ['st', 'it']] }], 't']] } },
  'DZ-LBT03/036': { 0: { t: 'a', z: 'R', on: { e: 'atk', ob: 1 }, d: rideShow({ g: [3, 3], nh: 'Krysrain' }, vg({ g: [3, 99], nh: 'Krysrain' }), [['ch', { s: 'm', k: 'u', n: 99, up: 1 }], ['if', ['itDiff', 4], [['later', 't', [['pay', [['self', 'soul']]], RG(1, null, { up: 1 }), ['to', 'it', 'hand']]]]]]) }, 1: dropGuard('bindAngelle', 'v', { g: [3, 99], nh: 'Krysrain' }) },
  'DZ-LBT03/037': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Aileina' })], d: [['sr', ['deck'], 1, 1, { snv: 1 }], ['to', 'it', 'order'], ['shuf']] }, 1: { t: 'a', z: 'R', on: { e: 'uatk', ot: 1, col: 1, bo: 0, wf: { k: 'r', cob: 1 } }, d: [['itev', 'iid'], ['bf', 'it', { power: 5000 }, 'b']] } },
  'DZ-LBT03/038': { 0: { t: 'a', z: ['R', 'H', 'D'], on: { e: 'phase', ph: 'r' }, c: [G3, ['ovg', 3], ['noCB'], ['not', ['tlq', { k: 'atk', s: 'o', prev: 1, tz: 'VC', pwmin: 13000, th: 'เทิร์นที่แล้วแวนการ์ดของคุณถูกโจมตีด้วยพลัง 13000 ขึ้นไป' }]]], k: [['self', 'bind']], d: [['topTo', 1, 'damage'], ['if', ['tlq', { k: 'mv', s: 'm', me: 1, from: 'hand', to: 'bind', by: 'c', th: 'ไบนด์การ์ดนี้จากมือ' }], [['draw', 1]]]] },
    1: { t: 'c', z: 'G', c: [['or', ['cmp', ['u', 'm', 'r'], '==', 0], ['cmp', ['u', 'm', 'r'], '>=', 4]]], m: { shield: 5000 } } },
  'DZ-LBT03/039': { 0: { t: 'a', on: { e: 'placeRC' }, c: [CLANV()], d: [['lk', 5], ['pk', ['looked'], 1, 1, {}], ['reveal'], ['if', ['got'], [['if', ['itIs', { or: [{ snv: 1 }, { ty: 'o', reg: 0 }] }], [['to', 'it', 'hand']], [['keep', 'x'], ['pk', ['ride'], 1, 0, { g: [3, 3] }], ['reveal'], ['itnk', 'x', 'same'], ['if', ['got'], [['use', 'x'], ['to', 'it', 'hand']]]]]]], ['shuf']] },
    1: { t: 'c', z: 'R', c: [CLANV({ g: [3, 99] })], m: { power: 2000 } } },
  'DZ-LBT03/040': { 0: { t: 'a', z: 'R', on: { e: 'boost', tg: { g: [3, 99], nh: 'Colorful Pastorale', k: 'v' } }, c: [['ovg', 3]], d: [['may', [VG1, ['bf', 'it', { driveMin: 3 }, 'b'], ['later', 'b', [['to', 'me', 'soul']]]]]] }, set: { tagdeck: 'colorful melody' } },
  'DZ-LBT03/041': { 1: { t: 'k', z: 'H', k: [['sb', 1], ['self', 'reveal'], ['self', 'bottom']], d: [['pget', [{ t: 'c', s: { s: 'm', k: 'r', f: MOFU }, m: { resist: 1 } }], 'o']] } },
  'DZ-LBT03/042': { all: { a: [{ t: 'a', on: { e: 'placeRC' }, c: [vg({ rc: 'mermaid' })], d: [['pk', ['drop'], 1, 1, { rc: 'mermaid', ty: 'nu', ns: 1 }], ['to', 'it', 'bottom']] },
    { t: 'a', z: 'R', on: { e: 'end', b: 1 }, c: [vg({ rc: 'mermaid' })], d: rideShow({ g: [3, 3], rc: 'mermaid' }, G3, [['pay', [['cb', 1], ['self', 'soul']]], ['sr', ['deck'], 1, 1, { snv: 1 }], ['to', 'it', 'hand', 1], ['shuf']]) }] } },
  'DZ-LBT03/043': { copy: 'DZ-BT15/023' },
  'DZ-LBT03/044': { 0: { t: 'a', on: { e: 'revealed' }, c: [vg({ g: [3, 99], nh: 'Feltyrosa' })], d: [RG(1, { row: 'f', g: [0, 1], rc: 'ghost' }, { up: 1 }), ['mv', 'it', { col: 1 }]] } },
  'DZ-LBT03/045': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Lubna', nh2: 'Santhi' })], d: [['sc', 1], ['if', ['dleg'], [['bf', 'me', { power: 10000 }, 't']], [['bf', 'me', { power: 5000 }, 't']]]] } },
  'DZ-LBT03/046': { all: { a: [{ t: 'a', z: 'R', l: 1, on: { e: 'pwup', by: 'v', act: 1, byf: { g: [3, 99], nh: 'Krysrain' } }, d: [['grant', 'me', [{ t: 'c', z: 'R', c: [['pos', 'BC'], ['attacking']], m: { power: 5000, noIntercept: 1 } }], 't']] }] } },
  'DZ-LBT03/047': { 1: dropGuard('bindGualta', 'u', { nh: 'Earnescorrect' }) },
  'DZ-LBT03/048': { 1: { t: 'c', z: 'R', c: [['uis', 'me', COLLAB]], m: { power: 5000 } } },
  'DZ-LBT03/050': { all: { a: [{ t: 'a', z: 'R', on: { e: 'vatk', wf: { cln: 1 } }, d: [['bf', 'me', { power: 5000 }, 't']] }, { t: 'c', z: 'G', c: [CLANV()], m: { shield: 5000 } }] } },
  'DZ-LBT03/051': { 0: { t: 'a', on: { e: 'placeRC' }, c: [['once', 'muneseLook']], d: [['tfset', 'muneseLook'], ['sr', ['deck'], 1, 1, MOFU], ['to', 'it', 'farm'], ['shuf']] } },
  'DZ-LBT03/053': { 0: inSoul },
  'DZ-LBT03/054': { 0: { t: 'a', on: { e: 'disc', ph: 't' }, c: [vg({ nh: 'Lubna', nh2: 'Santhi' })], d: [['modal', [{ d: [['to', 'me', 'soul']] }, { d: [['pk', ['damage'], 1, 1, { nh: 'Lubna', nh2: 'Santhi', faceup: 1 }], ['to', 'it', 'dropnr'], ['if', ['got'], [['topTo', 1, 'damage']]]] }]]] } },
  'DZ-LBT03/055': { 0: { t: 'a', z: 'S', on: { e: 'uPlace', s: 'm', k: 'v', wf: { g: [3, 99], nh: 'Titania' } }, c: [['not', ['tlq', { k: 'mv', s: 'm', to: 'RC', by: 'sn', th: 'คอลเรียร์การ์ดด้วยสกิลของการ์ดชื่อเดียวกับการ์ดนี้ในเทิร์นนี้' }]]], d: [['may', [['cl', 'me', { pos: 'BC' }]]]] } },
  'DZ-LBT03/056': { 1: { t: 'a', z: 'R', on: { e: 'atk', ob: 1 }, c: [['uis', 'me', COLLAB]], d: [['pk', ['drop'], 1, 1, {}], ['if', ['got'], [['if', ['itIs', { nh: 'Aileina' }], [['or', [['to', 'it', 'order']], [['to', 'it', 'soul']]]], [['to', 'it', 'soul']]]]]] } },
  'DZ-LBT03/058': { 0: { t: 'k', z: 'D', c: [vg({ g: [3, 99], nh: 'Feltyrosa' }), ['once', 'bindDaniella']], k: [['self', 'bind']], d: [['tfset', 'bindDaniella'], ['pksum', ['drop'], 2, { g: [1, 99], nh: 'Feltyrosa' }, 3, { any: 1 }], ['to', 'it', 'soul'], ['if', ['ovg', 3], [['bf', 'vgs', { power: 5000 }, 't']]]] } },
  'DZ-LBT03/059': { 0: { t: 'a', on: { e: 'placeRC' }, c: [CLANV({ g: [3, 99] }), ['once', 'amur']], d: [['tfset', 'amur'], ['or', [['cc', 1]], [['ec', 3]]]] } },
  'DZ-LBT03/060': { 1: { t: 'a', z: 'R', on: { e: 'uPlace', s: 'm', k: 'g', wf: MOFU }, k: [['sb', 1]], d: [['itu', 'me'], ['togc']] } },
  'DZ-LBT03/062': { all: { a: [{ t: 'a', on: { e: 'placeGC' }, c: [['vgLt']], d: [['bf', 'me', { shield: 10000 }, 'b']] }] } },
  'DZ-LBT03/063': { all: { tg: ['colorful melody'], cag: MEL, a: [{ t: 'a', on: { e: 'rideFrom', f: { nm: 'Surprising & Exciting Screening, ～Colorful Pastorale～' } }, d: [['lk', 7], ['pk', ['looked'], 1, 1, MEL], ['set', 'c', 0, '-'], ['if', ['got'], [['cl', 'it', {}], ['if', ['got'], [['set', 'c', 1, '-']]]]], ['shuf'], ['if', ['cmp', ['var', 'c'], '==', 0, 'ไม่ได้คอล'], [['draw', 1]]]] },
    { t: 'c', z: 'V', c: [['opp']], s: { s: 'm', k: 'u', f: MEL }, m: { shield: 5000 } }, { t: 'c', z: 'V', c: [['opp']], s: { s: 'm', k: 'g', f: MEL }, m: { shield: 5000 } }] } },
  'DZ-LBT03/064': { 0: { t: 'a', on: { e: 'rideFrom', f: { nm: 'A Bold Invitation, Clarissa' } }, k: [['rride', { nm: 'Dragon Princess of Cerulean Blaze, Clarissa Fervid' }]], d: [['lk', 7], ['pk', ['looked'], 2, 1, { nh: 'Earnescorrect' }], ['reveal'], ['keep', 'a'], ['if', ['got'], [['pk', ['$a'], 1, 0, {}], ['to', 'it', 'hand'], ['use', 'a'], ['itin', 'deck'], ['to', 'it', 'drop']]], ['shuf']] } },
  'DZ-LBT03/065': { 0: { t: 'k', z: 'V', l: 1, k: [['sb', 1]], d: [RG(1), ['collab']] }, 1: aileina7({ nh: 'Aileina', g: [3, 3] }), 2: aileinaDisc, 3: aileinaBack },
  'DZ-LBT03/066': { 0: { t: 'a', on: { e: 'rode', by: { nh: 'Riviere', g: [3, 3] } }, d: [['sr', ['soul', 'drop'], 1, 1, { nm: 'Super Idol, Riviere' }], ['cl', 'it', {}], ['sr', ['soul', 'drop'], 1, 1, { nm: 'Mermaid Idol, Riviere' }], ['cl', 'it', {}]] }, 2: { t: 'c', z: 'G', c: [vg({ nh: 'Riviere' })], m: { shield: 5000 }, per: ['gr', 'vg'] } },
  'DZ-LBT03/068': { 1: demonGuard },
  'DZ-LBT03/069': { 0: { t: 'a', on: { e: 'rideFrom', f: { nm: 'Mofu Friends! Restless Cielle' } }, d: [['pk', ['farm'], 1, 0, { ty: 'u' }], ['cl', 'it', {}]] }, 1: { t: 'a', on: { e: 'placeRC', alt: { e: 'placeGC' } }, c: [vg(MOFU)], d: [['bf', 'me', { power: 5000, shield: 5000 }, 'o']] } },
  'DZ-LBT03/070': { 0: { t: 'a', on: { e: 'rideFrom', f: { nm: 'Invitation to the Evening Party, Feltyrosa' } }, k: [['rride', { nm: 'Rondo of Moonlit Night Shadow, Feltyrosa' }]], d: [['pk', ['drop'], 1, 1, { ty: 'u', ns: 1, g: [0, 2], rc: 'ghost' }], ['cl', 'it', {}]] } },
  'DZ-LBT03/071': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ g: [3, 99], nh: 'Clarissa' })], d: [PG(1), ['bf', 'it', { noAuto: 1 }, 't']] } },
  'DZ-LBT03/072': { 0: { t: 'a', on: { e: 'rideFrom', f: { nm: 'Flap of the Morning Dancing Butterflies, Titania' } }, k: [['rride', { g: [3, 3], nh: 'Titania' }]], d: [...demons7, ['if', ['or', ['cmp', ['var', 'n'], '>=', 2, 'วางเข้าโซล 2 ใบ'], ['cmp', ['var', 'tr'], '>=', 1, 'วางทริกเกอร์เข้าโซล 1 ใบขึ้นไป']], [['draw', 1]]]] }, 1: demonGuard },
  'DZ-LBT03/074': { 0: { t: 'a', on: { e: 'disc', ph: 'r' }, c: [vg({ rc: 'mermaid' })], d: [['if', vg({ g: [3, 99], nh: 'Krysrain' }), [['may', [['cl', 'me', {}]]]], [['may', [['cl', 'me', { rest: 1 }]]]]]] } },
  'DZ-LBT03/075': { 1: backCol('Santhi') }, 'DZ-LBT03/085': { 1: backCol('Lubna') },
  'DZ-LBT03/077': { 0: aileina7({ nm: 'Overcoming the Boundary, Aileina' }), 1: aileinaDisc, 2: aileinaBack },
  'DZ-LBT03/078': { all: { a: [{ t: 'a', z: 'R', on: { e: 'gstart', w: 'v' }, c: [['uis', 'me', COLLAB]], k: [['self', 'bind']], d: [['ch', { s: 'm', k: 'atkd', n: 1 }], ['bf', 'it', { power: 15000 }, 'b']] }] } },
  'DZ-LBT03/079': { 1: { t: 'a', on: { e: 'rideFrom', f: { nm: 'Fated Encounter, ～Colorful Pastorale～' } }, d: [['itrd'], ['itf', { cln: 1 }], ['if', ['got'], [['to', 'it', 'soul'], ['draw', 1]]]] }, 2: { t: 'c', z: 'V', c: [['opp']], s: { s: 'm', k: 'g', f: MEL }, m: { shield: 5000 } } },
  'DZ-LBT03/081': { 1: { t: 'a', on: { e: 'rode', by: { nm: 'Super Idol, Riviere' } }, k: [['sb', 1]], d: top(7, mermaidTop) } },
  'DZ-LBT03/082': { 0: { t: 'a', on: { e: 'rideFrom', f: { nm: 'Mofu Friends! Cielle' } }, d: [...top(7, MOFU), ['ffset', 'farm'], ['rideonly', { nh: 'Mofu Friends!' }]] } },

  'D-PR/632': { 0: { t: 'a', z: 'R', on: { e: 'atk', tg: { g: [3, 99] } }, d: [['pk', ['drop'], 1, 1, { na: 'Dark States' }], ['if', ['got'], [['bf', 'me', { power: 5000 }, 'b', ['gr', 'it']], ['to', 'it', 'soul']]]] } },
  'D-TB05/038': { 0: { t: 'a', z: 'R', on: { e: 'end', b: 1 }, k: [['self', 'soul']], d: [['ch', { s: 'm', k: 'u', n: 1, f: { or: [{ rc: 'human' }, { rc: 'valkyrie' }] } }], ['bf', 'it', { power: 2000 }, 't']] } },
  'DZ-BT13/EX35EN': { 0: { t: 'a', z: 'O', l: 1, on: { e: 'toOrder', alt: { e: 'vplace', wf: { nh: 'Frieren' } } }, d: grimoire }, 1: { t: 'a', z: 'O', l: 1, on: { e: 'uPlace', s: 'm', k: 'r', ph: 't', wf: { ty: 'nu', rc: GRIM.rc } }, c: [['not', ['phase', 'b']]], d: grimoire }, set: { ozSetF: { or: [{ rc: GRIM.rc }] } } },
  'DZ-BT16/T01': { 0: { t: 'k', z: 'O', l: 1, lk: 'cel', c: [vg({ nh: 'Almajestar' })], k: [['zc', 1, { tr: ['crit'] }, ['hand'], 'order']], d: [['or', [['draw', 2]], crimson]] }, 1: { t: 'k', z: 'O', l: 1, lk: 'cel', c: [vg({ nh: 'Almajestar' })], k: [['zc', 1, { tr: ['crit'] }, ['rc'], 'order']], d: [['or', [['draw', 1]], crimson]] } },
  'DZ-BT16/T02': { 0: { t: 'a', z: 'O', on: { e: 'phase', ph: 'm' }, c: [vg({ nh: 'Tokkoumaru' })], d: [['modal', [{ k: [['gzc', 1, HANGAR, ['hand'], 'station']], d: [['draw', 1]] }, { d: [['lk', 7], ['pk', ['looked'], 1, 1, HANGAR], ['to', 'it', 'gz:station'], ['shuf']] }]]] } },
  'DZ-BT17/T02': { all: { roo: { nh: ZERITH, gmin: 3 }, a: [{ t: 'c', z: 'O', s: { s: 'm', k: 'r', f: { rc: 'fantôme', ty: 'nu', nn: ZERITH } }, m: { intercept: 1, boost: 1, backInt: 1 } }, { t: 'c', z: 'O', s: { s: 'm', k: 'u', f: { g: [3, 99], rc: 'fantôme', nh: 'Fantôme' } }, m: { shield: 10000 } },
    { t: 'c', z: 'O', s: { s: 'm', k: 'g', f: { g: [3, 99], rc: 'fantôme', nh: 'Fantôme' } }, m: { shield: 10000 } }, { t: 'c', z: 'O', s: { s: 'm', k: 'r', f: { g: [3, 3], nh: 'Fantôme', mk: 'crimson moon' } }, m: { immune: 1, power: 5000 } }] } },
  /* every <Flag>: becoming a Buddyfighter puts the buddy monster of the ride deck in the order zone (rule 17.17.4.1) */
  ...Object.fromEntries(['DZ-TB01/088', 'DZ-TB01/105', 'DZ-TB01/116', 'DZ-TB01/128', 'DZ-TB01/131', 'DZ-TB03/087', 'DZ-TB03/095', 'DZ-TB03/107', 'DZ-TB03/130'].map(n => [n, { 0: { t: 'a', z: 'V', on: { e: 'stup' }, d: [['gzok', 'bf'], ['budmon']] } }])),
  /* 魔導書 = the eight set orders of the Frieren set; the token くだらなくて楽しい旅 is a set order but not one of them */
  'DZ-BT13/EX02EN': { 0: { t: 'k', z: 'V', l: 1, k: [['cb', 1]], d: [['if', ['cmp', ['zf', 'order', GRIM], '>=', 3], [['draw', 1]]], ['if', ['cmp', ['zf', 'order', GRIM], '>=', 5], [['grant', 'me', [{ t: 'c', z: 'V', s: { s: 'm', k: 'u', f: { row: 'f' } }, m: { power: 5000 } }], 't']]], ['if', ['cmp', ['zf', 'order', GRIM], '>=', 7], [['bf', 'me', { drive: 1 }, 't']]]] },
    1: { t: 'k', z: 'V', l: 1, k: [['ebx', 1]], d: [['pk', ['order'], ['pd', 0], 0, GRIM], ['if', ['itDiff', 1], [['actauto']]]] } },
  'D-TB02/014EN': { 0: { t: 'a', on: { e: 'placeRC', from: ['hand'] }, c: [vg({ g: [3, 99], or: [{ nh: 'Lü Bu' }, { rc: 'valkyrie' }] })], k: [['cb', 1]], d: [['rvt', 1], ['cl', 'it', { open: 1 }], ['opp', [['rvt', 1], ['cl', 'it', { open: 1, na: 'p' }]]]] } },
  'DZ-SS15/Re41EN': { 0: { t: 'k', z: 'VR', l: 1, c: [['uis', 'vg', { g: [3, 99], na: 'CoroCoro', nh: 'Black' }], ['not', ['uq', 'm', 'u', '>=', 1, { stt: 'zombie' }]]], k: [['disc', 1, {}]], d: [['pk', ['drop'], 2, 1, { ty: 'u', g: [0, 3], dist: 1 }], ['cl', 'it', { na: 'p' }], ['each', [['stu', 'zombie', 'it']]], ['later', 't', [['itin', 'RC'], ['rt', 'it']]]] } },
  'D-PR/1858': { all: { a: [], udeck: 'Venatiol', c2h: 'Venatiol', p: { c: [vg({ nh: 'Venatiol' })], k: [['eb', 3]], d: [['modal', [{ d: [['draw', 2]] }, { d: [['pk', ['drop'], 2, 1, { nh: 'Venatiol', ty: 'u', dist: 1 }], ['cl', 'it', {}]] }]]] } } },
  'D-PR/1860': { set: { soulAs: { vg: { nh: 'Kheios' }, as: 'Zealot of Kheios' } } },
  'D-PR/1862': { 1: { t: 'k', z: 'D', c: [vg({ g: [3, 99], nh: 'Star-vader' }), ['cmp', ['lockn', 'o'], '<=', 1]], k: [['self', 'bind']], d: [['pk', ['o:drop'], 1, 1, { ty: 'u' }], ['opp', [['cl', 'it', { na: 'p' }]]]] } },
  'D-PR/1870': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'Divine Sister' })], k: [['alt', [['cb', 1]], [['if', ['placedBy', 'v'], [['eb', 3]]]]]], d: [['draw', 1]] } },
  'D-PR/1874': { 0: { t: 'a', on: { e: 'placeRC' }, c: [vg({ nh: 'SweetLinker' })], d: [['if', ['uis', 'me', { swl: 1 }], [['lk', 5]], [['lk', 3]]], ['pk', ['looked'], 1, 1, {}], ['to', 'it', 'drop'], ['shuf']] } },
};
export function jpAuto(db, jp) {
  const at = no => { let i = jp.link.findIndex(l => l && l[0] === no); if (i < 0) i = db.rows.findIndex(r => r[0] === no || (r[12] || []).includes(no) || r[0] === no + 'EN'); if (i < 0) throw new Error('no such card: ' + no); return i; };
  const uses = new Map(); for (const r of db.rows) if (r[14] != null) uses.set(r[14], (uses.get(r[14]) || 0) + 1);
  const changed = [];
  for (const no in AUTO) {
    const e = AUTO[no], r = db.rows[at(no)]; const before = JSON.stringify(r[14] == null ? null : db.asts[r[14]]);
    let ast; if (e.all) ast = structuredClone(e.all); else if (e.copy) ast = structuredClone(db.asts[db.rows[at(e.copy)][14]]); else ast = structuredClone(db.asts[r[14]]);
    for (const key in e) { if (key === 'all' || key === 'copy') continue; if (key === 'set') Object.assign(ast, structuredClone(e.set)); else { if (+key > ast.a.length) throw new Error(no + ': ability ' + key + ' leaves a gap'); ast.a[+key] = structuredClone(e[key]); } }
    delete ast.miss; delete ast.asst;
    if (/"man"/.test(JSON.stringify(ast)) && !e.copy) throw new Error(no + ' still has a manual step');
    if (JSON.stringify(ast) === before) continue;
    if (r[14] == null || uses.get(r[14]) > 1) { if (r[14] != null) uses.set(r[14], uses.get(r[14]) - 1); while (r.length < 14) r.push(0); r[14] = db.asts.push(ast) - 1; } else db.asts[r[14]] = ast;
    changed.push(no + ' ' + r[1]);
  }
  return changed;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = L('src/db.json'), jp = L('src/jp.json'); const c = jpAuto(db, jp); console.log(c.join('\n')); console.log('cards in the list', Object.keys(AUTO).length, 'changed', c.length);
  if (process.argv.includes('--check')) process.exit(c.length ? 1 : 0);
  fs.writeFileSync(U('src/db.json'), JSON.stringify(db));
}
