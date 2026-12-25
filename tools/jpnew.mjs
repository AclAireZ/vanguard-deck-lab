// Cards of the official JAPANESE list that have no English printing yet (DZ-SS23 and one promo). Run after jpmerge and before jpfacts: node tools/jpnew.mjs [--check]
// Names and races are unofficial (r[15] = 2); a race that no source gives is left out (-1). Grade, power, shield and nations come from the Japanese list (jpfacts fills them). Safe to run again: a card already in the game only gets its skill and name refreshed.
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const U = f => new URL('../' + f, import.meta.url); const L = f => JSON.parse(fs.readFileSync(U(f), 'utf8'));
const V3 = ['vg', { gmin: 3 }], CB_EB = [['alt', [['cb', 1]], [['eb', 3]]]], SB_EB = [['alt', [['sb', 1]], [['eb', 3]]]], SAFE = { resist: 1, noRetOpp: 1 };
const XCEED = ['has', 'order', 1, { nm: 'SYSTEM CODE: X-ceed' }], ANGRBOLD = 'Mythisch Machine Deity, "Mondgestirn" Angrbold';
const discT = (d, o) => Object.assign({ t: 'a', on: { e: 'disc', ph: 't' } }, o || {}, { d });   // when this card is discarded from hand during your turn
const top7 = f => [['lk', 7], ['pk', ['looked'], 1, 1, f], ['to', 'it', 'hand', 1], ['shuf']];
const own = (mod, dur, c) => Object.assign({ t: 'a', z: 'R', on: { e: 'atk' } }, c ? { c } : {}, { d: [['bf', 'me', mod, dur]] });
const shield = (n, c) => Object.assign({ t: 'c', z: 'G' }, c ? { c } : {}, { m: { shield: n } });
/* the six <Sylph> "Disciples" have one text with other leaders */
const disciple = (key, ...lead) => ({ lead, a: [
  { t: 'a', on: { e: 'disc', ph: 'r' }, d: top7({ or: [{ g: [3, 99], reg: 0 }, { nh: 'Mythisch' }] }) },
  { t: 'a', z: 'D', on: { e: 'atked', w: 'v', wf: { g: [3, 99] } }, c: [['once', key]], k: [['self', 'bind']], d: [['tfset', key], ['itu', 'tgt'], ['bf', 'it', { power: 10000 }, 'b']] }] });
const callOrHand = nh => [['if', ['got'], [['reveal'], ['if', ['itIs', { nh }], [['to', 'it', 'hand']], [['if', ['itIs', { ty: 'u', gv: 1 }], [['cl', 'it', {}]]]]]]], ['shuf']];
/* number: [name, race, skills, also regarded as] */
export const NEW = {
  'DZ-SS23/001': ['Disciple of Quaking Thunder, Ectom', 'Sylph', disciple('discEctom', 'Varga', 'Aelquilibra')],
  'DZ-SS23/002': ['Spartan Axe Dragon', 'Wind Dragon', { lead: ['Varga'], a: [
    { t: 'a', on: { e: 'placeRC', ph: 'nb' }, k: CB_EB, d: [['lk', 7], ['pk', ['looked'], 1, 1, { ty: 'nu', ns: 1, dn: 1 }], ...callOrHand('Varga')] },
    { t: 'c', z: 'Rf', c: [V3], m: { power: 5000, noRetOwn: 1 } }, { t: 'c', z: 'Rf', c: [V3, ['ovg', 3]], m: { power: 5000 } }] }],
  'DZ-SS23/004': ['Scythe Equip Dragon, Harperia', 'Prayer Dragon', { lead: ['Nirvana'], a: [
    { t: 'k', z: 'D', k: [['eb', 3]], d: [['noact', 'sn'], ['cl', 'me', {}]] },
    { t: 'a', on: { e: 'dress' }, k: [['zc', 1, { nh: 'Nirvana' }, ['soul'], 'drop']], d: [['cc', 1], ['hostsel'], ['bf', 'it', { resist: 1 }, 'o']] },
    { t: 'c', z: 'RG', m: { boost: 1, shield: 5000 } }] }],
  'DZ-SS23/006': ['Bonds Beyond Despair, Trickmoon', 'Talisman', { a: [
    { t: 'a', on: { e: 'placeRC', from: ['drop'] }, d: [['modal', [{ d: [['may', [['draw', 1], ['pk', ['hand'], 1, 0, {}], ['or', [['to', 'it', 'soul']], [['to', 'it', 'drop']]]]]] }, { d: [['sr', ['deck'], 1, 1, { nm: 'Vairlord' }], ['to', 'it', 'drop'], ['shuf']] }]], ['if', ['pos', 'BC'], [['ec', 2]]]] },
    { t: 'a', z: 'R', on: { e: 'atk', alt: { e: 'boost' } }, c: [['vg', { nm: 'Sealed Blaze Maiden, Bavsargra' }]], d: [['bf', 'me', { power: 5000 }, 'b', ['z', 'arms']]] },
    shield(5000, [['vg', { nh: 'Sealed Blaze' }]])], tg: ['dressboost'] }, 'Trickmoon'],
  'DZ-SS23/008': ['Time Quaking Dragon, Anachronous Dragon', 'Gear Dragon', { lead: ['Liael'], a: [
    { t: 'a', z: 'Z', on: { e: 'phase', ph: 'b' }, c: [['gzIs', 'regress']], k: [['cb', 1]], d: [['pk', ['drop'], 1, 0, {}], ['to', 'it', 'gz:regress'], ['if', ['got'], [['cl', 'me']]], ['if', ['ovg', 2], [['opt', [['pay', [['sb', 2]]], ['draw', 1], ['if', ['ovg', 3], [['bf', 'me', { power: 5000 }, 't']]]]]]]] },
    { t: 'a', z: 'R', on: { e: 'atk', tg: { k: 'v' } }, c: [V3], d: [['bf', 'me', { power: 5000 }, 'b'], ['if', ['or', ['cmp', ['gz', 'regress'], '>=', 3], ['ovg', 3]], [['opt', [['pay', [['eb', 2]]], ['ch', { s: 'o', k: 'r', n: 1 }], ['rt', 'it']]]]]] },
    shield(10000)] }],
  'DZ-SS23/009': ['Demonic Jewel Dragon, Greganate', 'Abyss Dragon', { lead: ['Drajeweled'], a: [
    discT([['to', 'me', 'soul'], ...top7({ or: [{ nh: 'Demonic Jewel Dragon', dn: 1 }, { nh: 'Demonic Stone Dragon' }, { ty: 'o', reg: 0 }] })]),
    { t: 'a', z: 'R', l: 1, on: { e: 'atk', tg: { g: [3, 99] } }, c: [['cntD', 'soul', 'g', 4]], d: [['bf', 'me', { power: 10000 }, 't']] },
    { t: 'a', z: 'R', on: { e: 'sbcost', n: 4, by: 'v', byf: { nh: 'Drajeweled' } }, c: [['ovg', 3]], k: [['cb', 1]], d: [['st', 'me']] },
    { t: 'a', on: { e: 'placeGC' }, d: [['bf', 'me', { shield: 10000 }, 'b'], ['opt', [['pay', [['zc', 1, { nh: 'Demonic Jewel Dragon', nh2: 'Demonic Stone Dragon' }, ['soul'], 'drop']]], ['bf', 'me', { shield: 10000 }, 'b']]]] }] }],
  'DZ-SS23/011': ['Disciple of Gracefulness, Leigra', 'Sylph', disciple('discLeigra', 'Blangdmire', 'Liael')],
  'DZ-SS23/013': ['Galactic B-Hero, Binary Keraid', 'Human', { a: [
    discT([['draw', 1]], { c: [['vg', { nh: 'B-Hero' }]], k: SB_EB }),
    { t: 'a', on: { e: 'placeRC' }, d: [['pk', ['drop'], 1, 1, { nh: 'B-Hero' }], ['if', ['got'], [['if', ['has', 'order', 1, { rc: 'base' }], [['or', [['to', 'it', 'soul']], [['to', 'it', 'gz:scout']]]], [['to', 'it', 'soul']]]]]] },
    { t: 'c', z: 'RG', c: [['has', 'order', 1, { rc: 'base' }]], m: { power: 5000, shield: 5000 } }, { t: 'c', z: 'RG', c: [['has', 'order', 3, { rc: 'base' }], V3], m: { power: 5000, shield: 5000 } }] }],
  'DZ-SS23/014': ['Aurora Battle Princess, Shooting Libre', 'Human', { a: [
    { t: 'k', z: 'D', k: [['self', 'bind']], d: [['noact', 'sn'], ['if', ['jail', '<=', 0], [['opp', [['pk', ['drop'], 2, 0, {}], ['to', 'it', 'prison']]]], [['opp', [['pk', ['drop'], 1, 0, {}], ['to', 'it', 'prison']]]]]] },
    { t: 'a', z: 'R', on: { e: 'atk' }, d: [['bf', 'me', { power: 5000 }, 'b'], ['later', 'b', [['if', ['jail', '>=', 3], [['pay', [['self', 'soul']]], ['draw', 1]]]]]] },
    Object.assign(shield(5000, [['vg', { nh: 'Aurora' }]]), { per: ['gr', 'vg'] })] }],
  'DZ-SS23/016': ['Disciple of Stern, Croodelio', 'Sylph', disciple('discCroodelio', 'Welstra', 'Impauldio')],
  'DZ-SS23/018': ['Granda Mordigeis', null, { a: [
    { t: 'k', z: ['H', 'D'], c: [['has', 'order', 1, { nm: 'Moon Gate' }]], k: [['self', 'bind']], d: [['noact', 'sn'], ['sr', ['deck'], 1, 1, { nh: 'Mythisch' }], ['to', 'it', 'order'], ['shuf']] },
    { t: 'c', z: 'B', s: { s: 'm', k: 'g', f: { nm: ANGRBOLD } }, m: { baseSh: 15000 } }],
  p: { from: ['drop'], c: [['vg', { nh: 'Veissrugr' }], ['ovg', 3], ['has', 'order', 1, { nm: ANGRBOLD }]], d: [['to', 'me', 'bind'], ['ch', { s: 'm', k: 'v', n: 1 }], ['grant', 'it', [
    { t: 'c', z: 'V', s: { s: 'm', k: 'r', f: { nh: 'Mythisch' } }, m: { power: 5000 } }, { t: 'c', z: 'V', c: [['units', 'r', '>=', 1, { nm: ANGRBOLD }]], m: { driveMin: 3 } }], 't']] } }],
  'DZ-SS23/019': ['Disciple of Loyalty, Vent', 'Sylph', disciple('discVent', 'Rezael', 'Liael', 'Alden')],
  'DZ-SS23/021': ['Knight of Revered Virtue, Singfrid', 'Elf', { lead: ['Rezael'], a: [
    { t: 'a', on: { e: 'placeRC' }, k: [['cb', 1]], d: [...top7({ g: [3, 99], nh: 'Rezael' }), ['if', ['none'], [['draw', 1]]], ['bf', 'me', SAFE, 'o']] },
    own({ power: 5000 }, 'b', [V3]),
    { t: 'a', z: 'D', on: { e: 'uPlace', s: 'm', k: 'r', wf: { nh: 'Mythisch' }, ph: 'b' }, k: [['self', 'removed']], d: [['itev', 'iid'], ['itin', 'RC'], ['bf', 'it', { immune: 1 }, 'o']] }] }],
  'DZ-SS23/022': ['Knight of Military Merit, Brandgrith', 'Human', { lead: ['Alden'], a: [
    { t: 'a', on: { e: 'placeRC' }, k: [['cb', 1]], d: [['draw', 1], ['bf', 'me', SAFE, 'o']] }, own({ power: 5000 }, 't', [V3]),
    { t: 'a', on: { e: 'placeGC' }, d: [['bf', 'me', { shield: 5000 }, 'b'], ['opt', [['pay', [['zc', 1, { g: [3, 99] }, ['drop'], 'bind']]], ['bf', 'me', { shield: 5000 }, 'b']]]] }] }],
  'DZ-SS23/023': ['Bright Blade to Open the Future, Religial', 'Elf', { lead: ['Liael'], a: [
    discT([['draw', 1]], { c: [['once', 'autoReligial']], k: CB_EB }),
    { t: 'a', z: 'R', on: { e: 'atk' }, c: [V3], d: [['if', ['cmp', ['zs', ['rc', 'bind'], { or: [{ nm: 'Blest Dragon, Gabwelius' }, { nm: 'Knight of Bright Blade, Religial' }] }], '>=', 1],
      [['bf', 'me', { power: 10000 }, 'b'], ['if', ['once', 'autoReligial'], [['opt', [['pay', [['disc', 1, { nh: 'Liael' }], ['zc', 2, {}, ['bind'], 'bottom']]], ['tfset', 'autoReligial'], ['draw', 1], ['bf', 'me', { power: 5000, crit: 1 }, 'b']]]]]],
      [['bf', 'me', { power: 5000 }, 'b']]]] }] }, 'Knight of Bright Blade, Religial'],
  'DZ-SS23/026': ['Disciple of Forests, Weeve', 'Sylph', disciple('discWeeve', 'Zorga', 'Levidras')],
  'DZ-SS23/027': ['One Who Arrived at Paradise, Sothis', 'Sylph', { lead: ['Nannaclir'], a: [
    { t: 'a', on: { e: 'placeRC', from: ['hand'] }, d: [['lk', 7], ['pk', ['looked'], 1, 0, {}], ['to', 'it', 'drop'], ['shuf']] },
    { t: 'a', z: 'D', on: { e: 'vplace', wf: { g: [3, 99] } }, k: [['sb', 1]], d: [['cl', 'me', {}]] },
    { t: 'a', z: 'R', on: { e: 'boost' }, c: [['pos', 'BC'], ['bstIs', { g: [3, 99] }]], k: [['cb', 1]], d: [['modal', [{ d: [['draw', 1]] }, { c: ['persona'], k: [['zc', 1, { sn: 1 }, ['drop'], 'bind']], d: [['ch', { s: 'm', k: 'v', n: 1 }], ['bf', 'it', { drive: 1 }, 'b'], ['later', 'b', [['if', ['zone', 'RC'], [['to', 'me', 'bind']]]]]] }]], ['bf', 'me', { power: 5000 }, 'b']] },
    { t: 'c', z: 'RG', m: { intercept: 1, backInt: 1, shield: 5000 } }] }],
  'DZ-SS23/029': ['Disciple of Light Songs, Fascina', 'Sylph', disciple('discFascina', 'Krysrain', 'Lisciafael')],
  'DZ-SS23/031': ['Hyped-Up Rhyme, Armelle', 'Mermaid', { lead: ['Krysrain'], a: [
    { t: 'a', on: { e: 'placeRC' }, k: [['alt', [['cb', 1]], [['h2s', 1, {}]]]], d: [['draw', 1], ['if', V3, [['bf', 'vgs', { power: 5000 }, 't']]]] },
    { t: 'k', z: 'R', l: 1, c: [V3], k: [['eb', 3]], d: [['pk', ['drop'], 1, 0, { g: [0, 2], ty: 'nu', ns: 1, dn: 1, nrg: 1 }], ['cl', 'it', {}]] },
    { t: 'a', z: 'R', l: 1, on: { e: 'atk' }, d: [['bf', 'me', { power: 2000 }, 't', ['zd', ['rc'], 'n', {}]]] }, shield(5000)] }],
  'DZ-SS23/033': ['Ermutigen Dragon', 'Flame Dragon/Fantôme', { lead: ['Aelquilibra'], rc2: 'product', tg: ['overcharge'], a: [
    { t: 'a', z: 'R', on: { e: 'end', a: 1, b: 1 }, k: [['self', 'retire']], d: [['or', [['draw', 1]], [['pk', ['drop'], 1, 0, { ty: 'o', reg: 0 }], ['to', 'it', 'hand']]]] },
    { t: 'c', z: 'R', c: [['chosen', { k: 'v', nh: 'Aelquilibra' }]], m: { boost: 1, power: 10000 } },
    { t: 'a', z: 'R', l: 1, on: { e: 'chosen', by: { k: 'v', nh: 'Aelquilibra' } }, d: [['grant', 'me', [{ t: 'a', on: { e: 'retRC', by: 'c', byf: { me: 1 } }, d: [['or', [['cc', 1]], [['ec', 3]]]] }], 't']] }] }],
  'DZ-SS23/034': ['Steam Paladin, Zamuug', 'Gearoid/Fantôme', { lead: ['Blangdmire'], a: [
    discT([['to', 'me', 'soul'], ['draw', 1]]), { t: 'k', z: ['S', 'D'], k: [['rg2s', 1, { nh: 'Zamuug', g: [2, 2] }]], d: [['cl', 'me', {}]] },
    { t: 'a', z: 'R', on: { e: 'atk' }, c: [V3], d: [['bf', 'me', { power: 5000 }, 'b'], ['if', ['cmp', ['cr', 'me'], '<=', 1], [['opt', [['pay', [['eb', 3]]], ['bf', 'me', { power: 5000, crit: 1 }, 'b'], ['later', 't', [['if', ['zone', 'RC'], [['pay', [['self', 'bindfd']]], ['draw', 1]]]]]]]]]] }] }],
  'DZ-SS23/035': ['Blitz Security Chief, Phylac', 'Aquaroid/Fantôme', { lead: ['Fated One of Guiding Star', 'Blitz Fleet'], tg: ['unmoor'], a: [
    { t: 'a', on: { e: 'placeRC' }, d: [['sr', ['deck'], 1, 1, { or: [{ snv: 1 }, { rc: 'product' }, { rc: 'tear dragon' }, { rc: 'aquaroid', dn: 1 }] }], ['to', 'it', 'hand', 1], ['shuf'], ['if', ['got'], [['pk', ['hand'], 1, 0, {}], ['or', [['to', 'it', 'soul']], [['to', 'it', 'drop']]]]],
      ['if', ['vg', { nh: 'Welstra' }], [['pk', ['hand'], 1, 1, { rc: 'product' }], ['to', 'it', 'order']]]] },
    { t: 'a', z: 'R', on: { e: 'atk', tg: { k: 'v' } }, c: [['vg', { nh: 'Blitz' }]], d: [['bf', 'me', { power: 5000 }, 't'], ['opt', [['pay', [['sb', 1]]], ['pk', ['order'], 1, 0, { rc: 'product' }], ['opr']]]] },
    { t: 'a', z: 'R', on: { e: 'unmoor' }, d: [['ch', { s: 'm', k: 'v', n: 1 }], ['bf', 'it', { driveMin: 3 }, 't'], ['bf', 'me', { power: 5000 }, 't']] }] }],
  'DZ-SS23/036': ['X-CeeDaNCe, Brec Zault', 'Battleroid/Fantôme', { a: [
    discT([['draw', 1], ['may', [['sc', 1]]]], { c: [XCEED], k: [['mill', 1]] }),
    { t: 'k', z: ['D', 'Z'], c: [XCEED, ['or', ['zone', 'drop'], ['gzIs', 'automod']]], k: [['self', 'removed']], d: [['noact', 'sn'], ['ch', { s: 'm', k: 'v', n: 1 }], ['cbless', 1]] }] }],
  'DZ-SS23/037': ['Break Blade Dragon, Hopeless Dragon', 'Abyss Dragon/Fantôme', { a: [
    discT([['to', 'me', 'soul'], ...top7({ or: [{ nh: 'Youth' }, { ty: 'o', reg: 0 }] })], { c: [['vg', { nh: 'Youth' }]] }),
    { t: 'c', z: 'R', c: [['vg', { nh: 'Youthberk' }]], m: { boost: 1, backInt: 1 } }] }],
  'DZ-SS23/038': ['Researching Prison Dragon', 'Zombie/Genomegel/Fantôme', { lead: ['Zorga'], a: [
    { t: 'a', z: 'D', on: { e: 'order', k: 'n' }, d: [['may', [['cl', 'me', {}], ['if', ['got'], [['bf', 'me', { power: 5000 }, 't', ['gr', 'ovg']], ['if', ['evz', 'alc', true], [['bf', 'me', { crit: 1 }, 't']]]]]]]] },
    { t: 'a', z: 'D', on: { e: 'ualcx' }, c: [['units', 'r', '>=', 1, { nm: 'Demonic Beast Alchemix Body, Ubermensch', row: 'f' }], ['not', ['units', 'r', '>=', 1, { sn: 1 }]]], d: [['may', [['cl', 'me', {}], ['if', ['got'], [['bf', 'me', { power: 15000 }, 't']]]]]] },
    { t: 'a', z: 'R', on: { e: 'tend' }, c: [V3], k: [['rrg', 1, { ot: 1 }], ['self', 'bind']], d: [['pk', ['drop'], 1, 1, { or: [{ ty: 'no' }, { nh: 'Regrain Researcher' }] }], ['to', 'it', 'hand']] },
    Object.assign(shield(5000), { per: ['gr', 'vg'] })] }],
  'DZ-SS23/039': ['Sagacity Lycapilio', 'High Beast/Fantôme', { lead: ['Levidras'], a: [
    { t: 'k', z: 'D', c: [V3], k: [['self', 'removed']], d: [['lk', 7], ['pk', ['looked'], 1, 1, {}], ['to', 'it', 'drop'], ['modal', [
      { c: ['and', ['once', 'lycaA'], ['itIs', { nh: 'Levidras' }]], d: [['tfset', 'lycaA'], ['to', 'it', 'hand']] },
      { c: ['once', 'lycaB'], d: [['tfset', 'lycaB'], ['grant', 'vgs', [{ t: 'a', z: 'V', on: { e: 'atk' }, k: [['alt', [['mkx', 'infinity eyes']], [['mkx', 'infinity lens']]]], d: [['bf', 'me', { driveMin: 3 }, 'b']] }], 't']] }]], ['shuf']] },
    { t: 'c', z: 'RG', m: { intercept: 1, shield: 5000 } }] }],
  'DZ-SS23/040': ['Seraphic Harmony', null, { lead: ['Lianorn'], a: [], p: { from: ['drop'], d: [['to', 'me', 'bind'], ['modal', [
    { d: [['lk', 7], ['pk', ['looked'], 1, 1, {}], ...callOrHand('Lianorn')] },
    { c: V3, d: [['ch', { s: 'm', k: 'r', n: 1 }], ['bf', 'it', { power: 5000 }, 't', ['zs', ['rc'], { g: [0, 1] }]]] },
    { c: V3, d: [['ch', { s: 'm', k: 'r', n: 1 }], ['bf', 'it', { power: 5000 }, 't', ['zd', ['rc'], 'n', { nh: 'Seraphic Notes' }]]] }]]] } }],
  'DZ-SS23/041': ['Sylvan Horned Beast of Remembrance, Giunosla', 'High Beast/Fantôme', { lead: ['Magnolia'], a: [
    discT([['draw', 1]], { k: SB_EB }),
    { t: 'a', z: 'Rb', on: { e: 'atk' }, k: [['alt', [['cb', 1]], [['zc', 1, { g: [3, 3], nh: 'Magnolia' }, ['soul'], 'drop']]]], d: [['ch', { s: 'm', k: 'r', n: 1, f: { ot: 1 } }], ['bf', 'it', { power: 1 }, 't', ['pw', 'me']], ['noauto', 'Giunosla']] },
    { t: 'c', z: 'RG', m: { shield: 10000 } }, { t: 'c', z: 'RG', c: [['ovg', 3]], m: { basePw: 18000 } }] }, 'LettiaMateS, Giunosla'],
  'DZ-SS23/042': ['Moonflower Extravagance, Naalia', 'Warbeast/Fantôme', { lead: ['Lisciafael'], a: [
    discT([['to', 'me', 'soul'], ...top7({ ty: 'no' })]),
    { t: 'a', on: { e: 'placeGC', from: ['hand'] }, d: [['grant', 'me', [{ t: 'a', on: { e: 'retGC' }, d: [['to', 'me', 'soul']] }], 'b'], ['bf', 'me', { shield: 5000 }, 'b']] },
    { t: 'k', z: 'S', c: [['ovg', 2], ['not', ['units', 'r', '>=', 1, { sn: 1 }]]], k: [['sb', 2, 1]], d: [['cl', 'me', {}], ['if', ['and', ['got'], V3], [['or', [['bf', 'me', { power: 5000 }, 't']], [['bf', 'me', { boost: 1 }, 't']]]]]] }] }],
  'DZ-SS23/043': ['AlternativePhaser, Ralte', 'Elf/Fantôme', { lead: ['Artisaria'], a: [
    { t: 'a', on: { e: 'placeRC' }, k: [['alt', [['cb', 1]], [['if', V3, [['rrg', 1, { dn: 1 }]]]]]], d: [['draw', 1], ['if', V3, [['bf', 'me', { power: 5000 }, 't']]]] },
    { t: 'k', z: 'D', k: [['self', 'bottom']], d: [['noact', 'sn'], ['tk', 'shadow army', 1, 0, 0, null, { it: 1 }], ['if', ['and', ['got'], ['ovg', 3]], [['bf', 'it', { power: 5000 }, 't']]]] }, shield(5000)] }],
  'D-PR/1901': ['Grudgeace Dragon', 'Cyber Dragon', { a: [
    { t: 'a', z: 'R', on: { e: 'boost' }, c: [['or', ['tlq', { k: 'mv', to: 'order', th: 'มีการ์ดถูกวางในออเดอร์โซนของคุณในเทิร์นนี้' }], ['tlq', { k: 'ord', th: 'คุณเพลย์ออเดอร์ในเทิร์นนี้' }]]], d: [['bf', 'me', { power: 5000 }, 'b'], ['later', 'b', [['pay', [['self', 'soul']]], ['draw', 1]]]] }] }],
};
export function jpNew(db, jp, img, list) {
  const by = new Map(list.rows.map(r => [r.no, r])); const done = [];
  for (const no in NEW) {
    const [name, race, ast, as] = NEW[no]; const x = by.get(no); if (!x) throw new Error('not in the Japanese list: ' + no); const id = db.nations && race ? db.races.indexOf(race) : -1;
    let ri = id; if (race && ri < 0) ri = db.races.push(race) - 1;
    let i = db.rows.findIndex(r => r[0] === no);
    if (i < 0) {
      const g = +(/グレード\s*(\d+)/.exec(x.st.join(' ')) || [])[1]; const unit = /ユニット/.test(x.st[0]);
      i = db.rows.push([no, name, unit ? 'U' : 'O', 0, ri, g, null, null, unit ? (g >= 3 ? '2' : g === 2 ? 'i' : 'b') : '', 0, '', 0, list.rows.filter(r => r.name === x.name && r.no !== no).map(r => r.no), as || 0, db.asts.push(structuredClone(ast)) - 1, 2]) - 1;
      jp.link[i] = [x.no, x.name, x.img.replace(/\.png$/, '')]; img[i] = 0; done.push(no + ' ' + name); continue;
    }
    const r = db.rows[i]; const was = JSON.stringify([r[1], r[4], r[13], db.asts[r[14]]]); r[1] = name; r[4] = ri; r[13] = as || 0; db.asts[r[14]] = structuredClone(ast); if (JSON.stringify([r[1], r[4], r[13], db.asts[r[14]]]) !== was) done.push(no + ' changed');
  }
  return done;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = L('src/db.json'), jp = L('src/jp.json'), img = L('src/img.json'); const { loadList } = await import('./jpfacts.mjs'); const R = jpNew(db, jp, img, loadList());
  console.log({ changed: R.length, rows: db.rows.length }); if (process.argv.includes('--check')) process.exit(R.length ? 1 : 0);
  fs.writeFileSync(U('src/db.json'), JSON.stringify(db)); fs.writeFileSync(U('src/jp.json'), JSON.stringify(jp)); fs.writeFileSync(U('src/img.json'), JSON.stringify(img));
}
