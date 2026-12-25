// Card skills corrected to the official JAPANESE wording. Run after mkupd and jpfacts (and before build): node tools/jpskills.mjs [--check]
// Each entry replaces whole abilities (by their place in the list) or adds missing parts, so running it again changes nothing. The Japanese text the entries were read from is data/jp-text.json (not in the repo).
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const U = f => new URL('../' + f, import.meta.url); const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
const SUPER = 'Super Beast Deity Festival Pull Target', EXTREME = 'Extreme Beast Deity Festival Pull Target', KIRYU = { gmin: 3, nh: 'Kazuma Kiryu' }, DOJIMA = 'The Dragon of Dojima, Kazuma Kiryu';
const BASTION = { gmin: 3, or: [{ nh: 'Bastion' }, { nh: 'Alden' }] };
const calledFromSoul = (o, plus) => ({ t: 'k', z: 'S', c: [['vg', KIRYU]], k: [['sb', 1, 1]], d: [['cl', 'me', o]].concat(plus ? [['bf', 'me', { power: plus }, 't']] : []) });
const gacha = { t: 'a', on: { e: 'placeVC' }, d: [['pk', ['deck', 'hand'], 1, 1, { pug: 1 }], ['to', 'it', 'order'], ['if', ['whereIs', 'hand'], [['draw', 1]]], ['shuf']] };
const notAstral = [{ t: 'a', z: 'V', on: { e: 'uPlace', s: 'm', k: 'r' }, c: [['evz', 'toPos', 'BC']], d: [['itev', 'iid'], ['itf', { nrc: 'astral deity' }], ['rt', 'it']] },
  { t: 'a', on: { e: 'placeVC' }, d: [['itg', { s: 'm', k: 'r', f: { pos: ['BC'], nrc: 'astral deity' } }], ['rt', 'it']] }];
const gives = (ab, c) => Object.assign({ d: [['ch', { s: 'm', k: 'v', n: 1 }], ['grant', 'it', [ab], 't']] }, c ? { c } : {});
/* number of the Japanese card (or of the row) → { ability index: new ability, add: [abilities at the end], set: { card keys } } */
export const FIX = {
  // also when placed by a [Buddy Call] ability; the critical changes only while the original critical is 1
  'DZ-TB03/002': { 0: { t: 'a', on: { e: 'placeRC', from: ['hand'], alt: { e: 'placeRC', by: 'a', byf: { tag: 'buddy call' } } }, d: [['pk', ['deck'], 1, 1, { rc: 'armorknight' }], ['to', 'it', 'drop'], ['shuf']] },
    2: { t: 'a', z: 'S', on: { e: 'vatk', wf: { nh: 'Rouga' } }, c: [['armw', { rc: 'weapon' }], ['cmp', ['bcr', 'vg'], '==', 1]], d: [['bf', 'vgs', { baseCr: 2 }, 't']] },
    3: { t: 'k', z: 'S', c: [['persona'], ['vg', { nh: 'Rouga' }], ['armw', { rc: 'weapon' }]], k: [['zc', 1, { sn: 1 }, ['soul'], 'bind']], d: [['bf', 'vgs', { baseCr: 3 }, 't']] } },
  // the bonus counts names, not cards, and the second unit must have another name
  'DZ-TB03/016': { 2: { t: 'a', z: 'V', on: { e: 'atk' }, k: [['cb', 1]], d: [['ch', { s: 'm', k: 'r', n: 1, f: { rc: 'disaster' } }], ['st', 'it'], ['keep', 'a'], ['if', ['cmp', ['zd', ['drop', 'rc'], 'n', { rc: 'disaster', nrc: 'buddyfighter' }], '>=', 12], [['itg', { s: 'm', k: 'r', f: { rc: 'disaster' } }], ['itnk', 'a'], ['pk', ['it'], 1, 0, {}], ['st', 'it']]]] } },
  'DZ-TB03/020': { set: { o: [['pk', ['drop'], 1, 0, { ty: 'no' }], ['to', 'it', 'hand'], ['ch', { s: 'm', k: 'v', n: 1 }], ['bf', 'it', { crit: 1 }, 't'], ['ch', { s: 'm', k: 'r', n: 1, f: { bud: 1 } }], ['bf', 'it', { crit: 1 }, 't']] } },
  'DZ-TB03/033': { 0: { t: 'c', z: 'R', c: [['budv', 'Purgatory Knights']], m: { boost: 1 } } },
  'DZ-TB03/024': { set: { race2: 'Disaster' } }, 'DZ-TB03/041': { set: { race2: 'Disaster' } }, 'DZ-TB03/042': { set: { race2: 'Disaster' } },
  'DZ-TB03/043': { set: { dropSave: { or: [{ rch: 'disaster' }, { rch: 'wydar sarkal' }] } } },
  'DZ-TB03/059': { set: { p: { c: [['oz', { nm: 'Great Spell, Fimbulwinter', nogz: 1 }]], k: [['gp', 2], ['td', 1]], d: [['itz', ['o:rc'], {}], ['bf', 'it', { nullAb: 1 }, 't'], ['rt', 'it'], ['pk', ['order'], 99, 0, {}], ['to', 'it', 'drop']] } } },
  'DZ-TB03/074': { 0: { t: 'a', z: 'H', on: { e: 'tend', alt: { e: 'oimp' } }, c: [['noimp'], ['cmp', ['z', 'damage'], '>=', 4], ['cmp', ['zs', ['o:damage'], {}], '<=', 4]], k: [['self', 'drop'], ['gp', 4], ['fin']], d: [['dmg', 1]] } },
  'DZ-TB03/090': { set: { p: { d: [['ch', { s: 'm', k: 'r', n: 1, f: { wd: 'danger world' } }], ['bf', 'it', { power: 4000 }, 't']] } } },
  'DZ-TB03/108': { 1: { t: 'a', z: 'O', on: { e: 'tstart' }, d: [['pk', ['bs'], 1, 0, {}], ['to', 'it', 'drop']] }, 2: { t: 'a', z: 'O', on: { e: 'gzempty', gk: 'bs' }, d: [['draw', 1]] }, 3: { t: 'k', z: 'M', k: [['self', 'drop']], d: [['topTo', 1, 'damage']] } },
  'DZ-TB03/010': { 0: { t: 'a', on: { e: 'placeRC' }, c: [['cmp', ['ev', 'ccp'], '>=', 1]], d: [['pk', ['drop'], 99, 0, { rc: 'abyss' }], ['to', 'it', 'gz:bs:me']] } },
  'DZ-TB03/119': { 0: { t: 'k', z: 'V', l: 1, k: [['gp', 1]], d: [['pk', ['drop'], 1, 0, { nh: 'Purgatory Knight', ty: 'u' }], ['cl', 'it', { free: 1 }]] } },
  'DZ-TB03/123': { 0: { t: 'k', z: 'D', c: [['budv', 'Death Dragon, Deathgaze Dragon'], ['not', ['units', 'r', '>=', 1, { sn: 1 }]]], k: [['sb', 1]], d: [['cl', 'me']] } },
  'DZ-SS16/SR36': { 0: { t: 'a', on: { e: 'placeRC' }, c: [['vg', { or: [{ ico: 'aichi' }, { nh: 'Hound Raiser' }] }]], k: [['cb', 1]], d: [['pk', ['deck'], 1, 1, { g: [0, 1], rc: 'high beast' }], ['cl', 'it', { col: 1 }], ['shuf']] },
    1: { t: 'k', z: 'R', l: 1, k: [['rgc', 1, { rc: 'high beast', ico: 'aichi', npl: 1 }, 'bottom']], d: [['bf', 'vgs', { power: 5000 }, 't']] } },
  'DZ-SS16/SR42': { 0: { t: 'a', z: 'R', on: { e: 'end', b: 1, bof: {}, tg: { ico: 'aichi' } }, k: [['self', 'soul']], d: [['lk', 5], ['pk', ['looked'], 1, 1, { g: [3, 3], reg: 0 }], ['to', 'it', 'hand', 1], ['shuf']] } },
  'D-PR/1049': { 1: { t: 'a', z: 'R', on: { e: 'atk', tg: { k: 'v', g: [3, 99] } }, k: [['zc', 1, { na: 'VSPO!' }, ['soul'], 'drop']], d: [['bf', 'me', { power: 10000 }, 'b']] } },
  'D-PR/1730': { set: { p: { from: ['drop'], c: [['vg', { nh: 'Unmei' }]], k: [['sb', 1]], d: [['to', 'me', 'bind'], ['pk', ['drop'], 2, 1, { ty: 'u', rc: 'story', dist: 1, nrg: 2 }], ['cl', 'it']] } } },
  'D-PR/1224': { 2: { t: 'a', z: 'Rb', l: 1, on: { e: 'uplace', ot: 1, ph: 'b', alt: { e: 'ustood', wf: { col: 1, ot: 1 } } }, c: [['phase', 'b'], ['vg', BASTION]], d: [['st', 'me'], ['if', ['got'], [['later', 't', [['if', ['zone', 'RC'], [['to', 'me', 'soul']]]]]]]] } },
  'D-PR/1768': { 0: { t: 'c', z: 'V', m: { grade: 1, power: 2000 }, per: ['zd', ['soul', 'drop'], 'n', { rc: 'like a dragon', g: [1, 99], rd: 1 }] } },
  // Monster Strike
  'DZ-BT12/SSR01': { 1: { t: 'k', z: 'V', l: 1, k: [['zc', 1, { sn: 1 }, ['soul'], 'drop']], d: [['tfset', 'sshot'], ['grant', 'me', [{ t: 'a', z: 'V', l: 1, on: { e: 'dcheck', k: 'n' }, d: [['bf', 'me', { drive: 1 }, 't']] }], 't'], ['bf', 'me', { power: 5000 }, 't']] } },
  'DZ-BT12/MSR01': { 2: { t: 'k', z: 'V', l: 1, k: [['zc', 1, { g: [3, 99], nh: 'Neo' }, ['soul'], 'drop']], d: [['tfset', 'sshot'], ['bf', 'me', { power: 5000, crit: 1 }, 't'], ['if', ['pdIs', 0, { g: [4, 4] }], [['tfset', 'sshot4'], ['grant', 'me', [{ t: 'a', z: 'V', l: 1, on: { e: 'oGuard' }, c: [['attacking'], ['gfirst']], d: [['ch', { s: 'o', k: 'g', n: 1 }], ['rt', 'it', 'nh']] }], 't']]]] } },
  'DZ-BT12/MSR05': { 1: { t: 'a', on: { e: 'placeRC' }, c: [['vg', { nh: SUPER }]], k: [['alt', [['cb', 1]], [['if', ['vg', { gmin: 3 }], [['eb', 3]]]]]], d: [['draw', 1], ['if', ['vg', { gmin: 3 }], [['bf', 'me', { power: 5000 }, 't']]]] } },
  'DZ-BT12/MSR11': { 0: gacha }, 'DZ-BT12/MSR26': { 0: gacha },
  'DZ-BT12/MSR15': { 0: { t: 'a', on: { e: 'placeRC' }, c: [['vg', { nh: EXTREME }]], k: [['alt', [['cb', 1]], [['if', ['vg', { gmin: 3 }], [['eb', 3]]]]]], d: [['draw', 1], ['if', ['ovg', 3], [['bf', 'me', { power: 5000 }, 't']]]] } },
  'DZ-BT12/MSR17': { 0: { t: 'a', on: { e: 'placeRC' }, k: [['alt', [['cb', 1]], [['if', ['vg', { gmin: 3, nh: EXTREME }], [['sb', 2]]]]]], d: [['pk', ['deck', 'mbox'], 1, 1, { nh: 'Iroha' }], ['cl', 'it', { col: 1 }], ['shuf']] } },
  // "for this turn you get: all your front row units +5000" also reaches units placed later
  'DZ-BT12/021': { 0: { t: 'a', on: { e: 'placeVC' }, d: [['if', ['cmp', ['ev', 'dlegion'], '>=', 1], [['omvf'], ['pget', [{ t: 'c', s: 'front', m: { power: 5000 } }], 't']]], ['if', ['or', ['has', 'ride', 1, { g: [3, 99], nh: 'Big Bang Knuckle' }], ['vg', { gmin: 3, nh: 'Big Bang Knuckle' }]], [['pay', [['sb', 1]]], ['draw', 1]]]] } },
  'DZ-BT12/037': { set: { dbl: { k: 'retire', c: [['zone', 'RC'], ['gb', 2], ['cmp', ['zf', 'drop', { g: [1, 1] }], '>=', 5], ['vg', { gmin: 4, nh: 'Ogma' }]] } } },
  // Like a Dragon: the named circles, "other than this card", cards of the ride deck
  'DZ-BT14/RGGR02': { 0: calledFromSoul({}, 5000), 2: { t: 'a', z: 'R', l: 1, on: { e: 'uStood', s: 'm', k: 'v', wf: { g: [3, 99], nh: 'Kazuma Kiryu' }, ph: 'b' }, c: [['pos', 'FL'], ['cmp', ['zs', ['soul', 'bind'], { nh: 'Reina', rd: 1 }], '>=', 1]], k: [['eb', 3]], d: [['st', 'me'], ['bf', 'me', { power: 5000 }, 't']] } },
  'DZ-BT14/RGGR06': { 0: calledFromSoul({ pos: 'FL' }, 5000), 1: { t: 'a', z: 'R', l: 1, on: { e: 'atk' }, c: [['pos', 'FL'], ['vg', { nh: 'Kazuma Kiryu' }]], d: [['modal', [{ d: [['opt', [['pay', [['eb', 3]]], ['draw', 1]]]] },
    { d: [['if', ['and', ['and', ['ovg', 3], ['cmp', ['zs', ['soul', 'bind'], { nh: 'Jin Goda', rd: 1 }], '>=', 1]], ['tlq', { k: 'stand', zone: 'VC', ph: 'battle', th: 'แวนการ์ดของคุณกลับมาสแตนด์ในแบทเทิลเฟสนี้' }]], [['opt', [['pay', [['disc', 1, {}]]], ['bf', 'me', { rgDrive: 1 }, 'b']]]]]] }]], ['if', ['vg', { gmin: 3 }], [['bf', 'me', { power: 5000 }, 't']]]] } },
  'DZ-BT14/RGGR13': { 0: { t: 'a', z: 'S', on: { e: 'mvd', me: 1, from: ['ride'], to: 'soul', by: 'a', byf: { nm: DOJIMA } }, c: [['cmp', ['zf', 'soul', { nh: 'Yumi Sawamura' }], '>=', 1]], k: [['h2s', 1, {}], ['rride', { nh: 'Reina' }]], d: [['pk', ['deck'], 1, 1, { nh: 'Makoto Date' }], ['to', 'it', 'hand', 1], ['shuf']] } },
  'DZ-BT14/RGGR17': { 0: { t: 'k', z: 'R', l: 1, k: [['cb', 1]], d: [['pk', ['drop'], 1, 0, { rc: 'police' }], ['cl', 'it', { col: 1 }]] } },
  'DZ-BT14/RGGR23': { 0: calledFromSoul({ pos: 'BL' }) },
  'DZ-BT14/RGGR25': { 0: { t: 'a', z: 'S', on: { e: 'mvd', me: 1, from: ['ride'], to: 'soul', by: 'a', byf: { nm: DOJIMA } }, k: [['h2s', 1, {}]], d: [['pk', ['deck'], 1, 1, { nh: 'Kaoru Sayama' }], ['to', 'it', 'hand', 1], ['shuf']] } },
  'DZ-BT14/RGGR26': { 0: { t: 'k', z: 'S', c: [['uis', 'me', { rd: 1 }], ['vg', KIRYU], ['cmp', ['zf', 'soul', { nm: 'Morning Glory: A Precious Place' }], '>=', 1]], k: [['self', 'ridefu'], ['h2s', 1, {}]], d: [['pk', ['deck', 'drop'], 1, 1, { nh: 'Kazuma Kiryu' }], ['to', 'it', 'hand', 1], ['shuf']] } },
  'DZ-BT14/RGGR27': { 0: calledFromSoul({ pos: 'BL' }), 1: { t: 'a', z: 'R', on: { e: 'atk' }, c: [['pos', 'BL'], ['vg', { gmin: 3, rc: 'like a dragon' }]], d: [['if', ['persona'], [['bf', 'me', { power: 15000 }, 'b']]], ['if', ['not', ['persona']], [['bf', 'me', { power: 5000 }, 'b']]]] } },
  'DZ-BT14/EX35': { 0: { t: 'a', z: 'S', on: { e: 'mvd', me: 1, from: ['ride'], to: 'soul', by: 'a', byf: { nm: DOJIMA } }, k: [['rride', { nm: 'Eldest Daughter of Morning Glory, Haruka Sawamura' }]], d: [['pk', ['deck'], 1, 1, { nh: 'Osamu Kashiwagi' }], ['to', 'it', 'soul'], ['shuf']] } },
  // the first step was the whole choice a second time
  'DZ-BT12/Re07EN': { set: { p: { d: [['modal', [{ d: [['lk', 7], ['pk', ['looked'], 1, 1, { ty: 'u', gv: 1 }], ['cl', 'it', {}], ['shuf']] }, { c: ['vg', { nh: 'Nebula Knight' }], k: [['cb', 1]], d: [['lk', 3], ['keep', 'a'], ['pk', ['looked'], 1, 0, {}], ['to', 'it', 'hand'], ['use', 'a'], ['itin', 'deck'], ['pk', ['it'], 1, 0, {}], ['to', 'it', 'top'], ['rs', 'drop'], ['if', ['ovg', 3], [['ch', { s: 'm', k: 'r', n: 2 }], ['bf', 'it', { power: 5000 }, 't']]]] }]]], from: ['drop'], k: [['self', 'bind']] } } },
  // a unit that is not an Astral Deity on an Astral Plane circle is retired (rules 17.3.1.6)
  'DZ-SS16/SR34': { 3: notAstral[0], 5: notAstral[1] },
  'DZ-SS15/FFR14EN': { 3: notAstral[0], 6: notAstral[1] },
  // read from the Japanese card pages (data/jp-list.json)
  // the new printings of DZ-SS23 (owner: use the new text)
  'DZ-SS23/007': { set: { selfAs: { nh: ['Greedon', 'Desire Devil'] }, a: [{ t: 'c', z: 'V', m: { lose7: 1 } },
    { t: 'k', z: 'V', l: 1, k: [['cb', 1]], d: [['lk', 7], ['pk', ['looked'], 2, 1, { ty: 'u', or: [{ nh: 'Desire Devil' }, { nh: 'Dragontree' }] }], ['cl', 'it', {}], ['shuf']] },
    { t: 'a', z: 'VR', on: { e: 'atk' }, k: [['zc', 1, { or: [{ nh: 'Greedon' }, { nh: 'Desire Devil' }] }, ['soul'], 'drop']], d: [['bf', 'me', { power: 1 }, 'b', ['pdpw', 0]]] },
    { t: 'a', z: 'V', l: 1, on: { e: 'end', a: 1 }, c: [['has', 'soul', 3, { or: [{ nh: 'Greedon' }, { nh: 'Desire Devil' }] }]], k: [['rg2s', 3, { st: 's' }]], d: [['st', 'me'], ['bf', 'front', { power: 5000 }, 't']] }] } },
  'DZ-SS23/044': { set: { p: { d: [['lk', 7], ['pk', ['looked'], 1, 1, { or: [{ nh: 'Dragontree' }, { nh: 'Masques' }, { nm: 'Corrosive Smoke Signals' }, { nm: 'Masque of Hydragrum' }] }], ['to', 'it', 'hand', 1], ['shuf'], ['if', ['cmp', ['mkn', 'dragontree'], '<=', 0], [['mk', 'dragontree', { no: 1 }]]]] } },
    1: { t: 'k', z: 'D', c: [['vg', { gmin: 10 }]], k: [['zc', 2, { sn: 1 }, 'drop', 'removed', 'inc']], d: [['if', ['cmp', ['mkn', 'dragontree', 'rc'], '>=', 5], [['draw', 1]], [['mk', 'dragontree', { no: 1 }]]], ['noact', 'sn']] } },
  // orders that shared the stored skill of another order: only the ability they give differs
  'DZ-BT08/066': { set: { p: { d: [['ch', { s: 'm', k: 'r', n: 1 }], ['grant', 'it', [{ t: 'a', z: 'R', on: { e: 'uPlace', s: 'm', k: 'r', ph: 'b' }, d: [['bf', 'me', { power: 5000 }, 't']] }], 't']] } } },
  'DZ-BT08/066EN': { set: { p: { d: [['ch', { s: 'm', k: 'r', n: 1 }], ['grant', 'it', [{ t: 'a', z: 'R', on: { e: 'uPlace', s: 'm', k: 'r', ph: 'b' }, d: [['bf', 'me', { power: 5000 }, 't']] }], 't']] } } },
  'D-BT02/067': { set: { p: gives({ t: 'c', z: 'V', m: { atkBack: 1 }, s: { s: 'm', k: 'u' } }) } },
  'DZ-BT02/076': { set: { p: gives({ t: 'a', z: 'V', l: 1, on: { e: 'stood' }, d: [['bf', 'front', { power: 10000 }, 't']] }) } },
  'D-BT11/101': { set: { p: gives({ t: 'a', z: 'V', on: { e: 'uAtk', s: 'm', k: 'u', tg: { k: 'v' } }, c: [['bno', '>=', 4]], k: [['cb', 1]], d: [['ch', { s: 'o', k: 'r', n: 2 }], ['rt', 'it']] }) } },
  'DZ-BT02/062': { set: { p: gives({ t: 'a', z: 'V', on: { e: 'atk', tg: { k: 'v' } }, k: [['rrg', 1, {}]], d: [['ch', { s: 'o', k: 'r', n: 1 }], ['rt', 'it'], ['bf', 'me', { power: 10000 }, 'b']] }, [['uq', 'm', 'v', '>=', 1, { nh: 'Zorga', tag: 'divine skill' }]]) } },
  'DZ-SS20/009': { 0: { t: 'k', z: 'R', l: 1, c: [['crest', 'Blue Sky Knight, Altmile']], k: [['zc', 1, { g: [2, 2] }, ['hand', 'drop'], 'bottom']], d: [['bf', 'me', { power: 2000 }, 't'], ['if', ['pdz', 0, 'hand'], [['draw', 1]]]] } },
  'DZ-BT07/001': { set: { as: 'Sealed Blaze Maiden, Bavsargra' } },
  // the row had the name and the skill of another card
  'DZ-SS12/008': { set: { a: [{ t: 'a', on: { e: 'disc', ph: 't' }, d: [['may', [['to', 'me', 'soul']]]] }, { t: 'a', z: 'R', l: 1, on: { e: 'atk', tg: { k: 'v' } }, d: [['pk', ['drop'], 1, 1, {}], ['to', 'it', 'soul'], ['if', ['ovg', 3], [['bf', 'me', { power: 5000 }, 't']]]] }] } },
};
/* rows that carried another card's name */
export const NAMES = { 'DZ-SS12/008': 'Phantom Aria Demonic Lady, Flauros' };
/* Worlds named on the cards; only those a skill asks for */
export const WORLDS = { 'danger world': [1, 2, 3, 21, 22, 47, 48, 49, 50, 51].concat([...Array(13)].map((_, i) => 81 + i)).map(n => 'DZ-TB03/' + String(n).padStart(3, '0')).concat(['DZ-TB01/056EN', 'DZ-TB01/096EN', 'DZ-TB01/097EN', 'DZ-TB01/098EN']) };
/* races printed on the Japanese card and missing from the English list */
export const RACES = {
  'Space Dragon/Fantôme': 'DZ-BT17/096',
  'Mugendai Mewtype': 'DZ-BT17/EXS46',
  'Asgard/Hero': 'DZ-TB03/006',
  'Demon Lord/Dragon/God/Disaster': 'DZ-TB03/016',
  'Adventurer/Star': 'DZ-TB03/018',
  'Construct/Disaster': 'DZ-TB03/023',
  'Adventurer': 'DZ-TB03/024',
  'Tyrant/Disaster': 'DZ-TB03/040',
  'Adventurer/Black Knight': 'DZ-TB03/041',
  'Adventurer/Asgard': 'DZ-TB03/042',
  'Olympia/Wydar Sarkal/Disaster': 'DZ-TB03/043',
  'Armorknight': 'DZ-TB03/049',
  'Magic/Battle Aura': 'DZ-TB03/050',
  'D Enemy/Demon Lord': 'DZ-TB03/052',
  'Magic/Defense': 'DZ-TB03/053 DZ-TB03/100',
  'Asgard': 'DZ-TB03/056',
  'Magic/Hero': 'DZ-TB03/060',
  'Black Knight/Abyss': 'DZ-TB03/066 DZ-TB03/068 DZ-TB03/122',
  'Armed Dragon': 'DZ-TB03/069',
  'Item/Demon Slay/Battle Aura/Weapon': 'DZ-TB03/088',
  'Magic/Demon Slay': 'DZ-TB03/092',
  'Naked Dragon': 'DZ-TB03/094',
  'Magic/Trap': 'DZ-TB03/096 DZ-TB03/099',
  'Magic/Firepower': 'DZ-TB03/097',
  'Magic/Draw': 'DZ-TB03/098',
  'Buddyfighter/Disaster': 'DZ-TB03/102',
  'Item/Asgard/Rune/Staff': 'DZ-TB03/110',
  'Magic/Asgard/Rune': 'DZ-TB03/111',
  'Magic/Abyss': 'DZ-TB03/133',
  'Angel': 'DZ-BT15/094 DZ-SS16/SR49',
  'Inazuma National/Chronicle': 'DZ-BT15/IZR27',
  'Raimon Junior High/Chrono Storm/Chronicle': 'DZ-BT15/IZR28',
  'Lunar Prime Academy/Chronicle': 'DZ-BT15/IZR31',
  'Special Move/Keeper': 'DZ-BT15/IZR83 DZ-BT15/IZR84',
  'Gearoid': 'DZ-SS16/SR26 DZ-SS16/SR29',
  'Gear Beast': 'DZ-SS16/SR27',
  'Gear Dragon': 'DZ-SS16/SR28',
  'High Beast': 'DZ-SS16/SR48',
  'Like a Dragon': 'DZ-BT14/EX42',
  'Workeroid': 'DZ-BT12/047',
  'Warbeast': 'DZ-BT12/062',
  'Samurai': 'DZ-BT12/MSR05 DZ-BT12/MSR30',
  'Demon Tribe': 'DZ-BT12/MSR07',
  'Demon Lord': 'DZ-BT12/MSR12',
  'Fairy': 'DZ-BT12/MSR15 DZ-BT12/MSR32 DZ-BT12/MSR34',
  'Robot': 'DZ-BT12/MSR22',
  'Holy Knight': 'DZ-BT12/MSR27',
  'Demi-human': 'DZ-BT12/MSR28 DZ-BT12/MSR33',
  'God': 'DZ-BT12/MSR29 DZ-BT12/MSR31',
  'Fate Rewinder': 'D-PR/1476',
  'Fashionable Magic Card': 'DZ-BT05/EX35b',
  'Flame Dragon': 'D-PR/152',
};
/* names and races in the conditions that no card has (another spelling than on the card itself): [cards, wrong, right], replaced in the stored skills */
export const WORDS = [
  ['*', '"rc":"corocoro"', '"na":"CoroCoro"'], ['*', '"rc":"corocoro comic"', '"na":"CoroCoro"'],   // the nation «CoroCoro»
  ['DZ-BT03/EX02 DZ-BT03/EX04 DZ-BT03/EX06 DZ-BT03/EX08 DZ-BT03/EX09 DZ-BT03/EX12 DZ-BT03/EX16', '"rc":"vspo!"', '"na":"VSPO!"'],   // a nation, not a race
  ['DZ-BT03/EX02', 'Together! Gonzalez', 'Together! Gonzales'],
  ['D-TB06/009 D-TB06/019 D-TB06/022', 'Festival Pull Targets', 'Festival Pull Target'],
  ['D-TB06/026 D-PR/382', '"or":[{"nh":"Extreme Beast Deity Festival Pull Targets"},{"rc":"extreme beast deity festival pull targets"}]', '"nm":"Extreme Beast Deity Festival Pull Target"'],
  ['DZ-TBP01/082EN DZ-TBP01/027EN DZ-TBP01/029EN', "Fallin' →", 'Fallin’ →'],
  ['D-TB02/057EN', '{"nm":"Acquainted with the \\"Strongest\\", Guan Yu"}', '{"nm":"Familiar with the \\"Strongest\\", Guan Yu"},{"nm":"One Who Knows the \\"Strongest\\", Guan Yu Yunchang"}'],
  ['D-PR/1452', 'Wonderous Melodies', 'Wondrous Melodies'],
  ['D-TB05/063', 'Sasaki Kojiro', 'Kojiro Sasaki'],
  ['D-PR/1224', '"Olden"', '"Alden"'],
  ['DZ-BT11/EX10', 'Journey to Aureole, Freiren', 'Journey to the Resting Place of Souls, Frieren'],   // 魂の眠る地 = Aureole
  ['DZ-BT17/016', '"rc":"Fantôme"', '"rc":"fantôme"'],
  // the race of the vanguard was missing from the condition, so any vanguard would do
  ['DZ-BT13/031 DZ-BT13/003 DZ-BT13/009 DZ-BT13/012 DZ-BT13/013 DZ-BT13/019', '["true"]', '["vg",{"rc":"fantôme"}]'],
  ['DZ-BT13/055 DZ-BT13/104', '["uq","m","v",">=",1,{}]', '["vg",{"rc":"fantôme"}]'],
  ['D-PR/1515', '["true"]', '["vg",{"rc":"battleroid"}]'],
  ['DZ-BT13/EX04EN', '["true"]', '["vg",{"rc":"frieren: beyond journey\'s end"}]'],
  ['DZ-BT09/EX42EN', '["true"]', '["vg",{"rc":"mygo!!!!!"}]'],
  ['D-PR/1494', '["sb",1]', '["zc",1,{"nm":"Destined One of Infinity, Levidras"},["soul"],"drop"]'],
  ['DZ-BT16/077', '{"power":5000}', '{"power":2000}'],
  ['DZ-BT17/081', '{"power":5000},"t"', '{"power":5000},"b"'], ['DZ-BT17/081', '{"power":10000},"t"', '{"power":10000},"b"'],
  ['DZ-BT16/055', '"rc":"toy hangar"', '"nm":"Toy Hangar"'],   // the token in the order zone
];
export function jpSkills(db, jp) {
  const at = no => { let i = jp.link.findIndex(l => l && l[0] === no); if (i < 0) i = db.rows.findIndex(r => r[0] === no); if (i < 0) throw new Error('no such card: ' + no); return i; };
  const changed = [];
  for (const no in FIX) {
    const i = at(no); let k = db.rows[i][14]; if (db.rows.some((r, j) => j !== i && r[14] === k)) { k = db.rows[i][14] = db.asts.push(structuredClone(db.asts[k])) - 1; }   // shared with another card: its own copy
    const ast = db.asts[k];
    const before = JSON.stringify(ast);
    for (const key in FIX[no]) { if (key === 'set') Object.assign(ast, structuredClone(FIX[no].set)); else { if (+key > ast.a.length) throw new Error(no + ': ability ' + key + ' leaves a gap'); ast.a[+key] = structuredClone(FIX[no][key]); } }
    if (JSON.stringify(ast) !== before) changed.push(no + ' ' + db.rows[i][1]);
  }
  for (const [list, a, b] of WORDS) for (const no of list === '*' ? db.rows.filter(r => db.asts[r[14]] && JSON.stringify(db.asts[r[14]]).includes(a)).map(r => r[0]) : list.split(' ')) { const k = db.rows[at(no)][14], s = JSON.stringify(db.asts[k]); if (b.includes(a) ? s.split(b).join('').includes(a) : s.includes(a)) { db.asts[k] = JSON.parse(s.split(a).join(b)); changed.push(no + ' ' + b); } }
  for (const race in RACES) for (const no of RACES[race].split(' ')) { const r = db.rows[at(no)]; let i = db.races.indexOf(race); if (i < 0) i = db.races.push(race) - 1; if (r[4] !== i) { r[4] = i; changed.push(no + ' <' + race + '>'); } }
  for (const no in NAMES) { const r = db.rows[at(no)]; if (r[1] !== NAMES[no]) { r[1] = NAMES[no]; r[12] = []; changed.push(no + ' = ' + r[1]); } }
  const w = {}; for (const n in WORLDS) w[n] = WORLDS[n].map(at); if (JSON.stringify(w) !== JSON.stringify(db.worlds || null)) { db.worlds = w; changed.push('worlds'); }
  return changed;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = L('src/db.json'), jp = L('src/jp.json'); const c = jpSkills(db, jp); console.log(c.join('\n')); console.log('cards in the list', Object.keys(FIX).length, 'changed', c.length);
  if (process.argv.includes('--check')) process.exit(c.length ? 1 : 0);
  fs.writeFileSync(U('src/db.json'), JSON.stringify(db));
}
