/* Table UI: renders engine snapshots, maps clicks to decision answers, plays events back with pacing. */
(function () {
'use strict';
const VG = window.VG; const VGKit = window.VGKit;
const C = new Proxy({}, { get: (_, no) => VG.card(no) });
/* the name and number a card is shown with: Japanese when the card is in the Japanese pool */
const dn = d => (d ? (VG.showJp && d.jname) || d.name : '');                                               // shown name: English first; a card without an English name carries its Japanese name
const dj = d => (d && d.jname && d.jname !== d.name ? (VG.showJp ? d.name : d.jname) : '');               // the Japanese name, as a second line
const dno = d => (d ? d.jno || d.official || d.no : '');
const dshort = d => (VG.showJp && d.jname ? d.jname.split(/[ \u3000]/).pop() : d.jonly ? d.name.split(/[ \u3000]/).pop() : d.name.split(',').pop().trim());
const OFFICIAL = 'https://en.cf-vanguard.com/cardlist/?cardno=';
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } },
};
const NAT = { 'Lyrical Monasterio': 'lm', 'Dragon Empire': 'de', 'Dark States': 'ds', 'Brandt Gate': 'bg', 'Keter Sanctuary': 'ks', 'Stoicheia': 'st' };
const TRIG = { crit: 'CRITICAL', draw: 'DRAW', front: 'FRONT', heal: 'HEAL', over: 'OVER' };
const PHASES = [['stand', 'สแตนด์'], ['draw', 'ดรอว์'], ['ride', 'ไรด์'], ['main', 'เมน'], ['battle', 'แบทเทิล'], ['end', 'เอนด์']];

/* Table geometry. The field is a flat board (board units, origin top-left of the board) tilted away from the viewer around its near edge;
   hand, trigger check and HUD stay in screen space. cx/hy: where the middle of the near edge sits on the stage, th: tilt, D/oy: camera distance and eye height. */
const LAY = {
  /* the field picture (src/art/field) is drawn on a board of 1360 × 1068; every number here is that board × 1.13529 */
  land: {
    W: 1600, H: 900, cx: 800, hy: 846, th: 40, D: 1267.15, oy: 97.9, BW: 1544, BH: 1212.5, cs: 1.067, vs: 1.113, cd: 172, cdv: 204, bk: 1.13529,
    circles: { V: [772, 802], FL: [504, 802], FR: [1040, 802], BL: [504, 1047], BC: [772, 1047], BR: [1040, 1047], V2: [842, 745] },
    deck: [1240, 802, 0.84], drop: [1240, 1047, 0.84], ride: [1392, 802, 0.84], bind: [1392, 1047, 0.84],
    order: { x: 214, y: 758, s: 0.7, step: 25, box: [263, 758, 188, 118] }, damage: { x: 263, y: 972, step: 52, s: 0.908, box: [263, 999, 139, 179] }, crest: [1356, 602, 1.04], crestBox: [1360, 606, 127, 77],
    gc: { y: 606, s: 0.908, step: 109, w: 520, h: 140 },
    hand: { s: 1.1, y: 873, up: 818 }, trigger: [1330, 480, 1.5], plate: [108, 790], oppPlate: [1240, 130],
  },
  port: {
    W: 720, H: 1280, cx: 360, hy: 966, th: 24, D: 2100, oy: 250, BW: 700, BH: 830, cs: 0.9, cd: 124,
    circles: { V: [350, 546], FL: [216, 546], FR: [484, 546], BL: [216, 706], BC: [350, 706], BR: [484, 706], V2: [398, 506] },
    deck: [628, 546, 0.66], drop: [628, 690, 0.62], ride: [652, 792, 0.5], removed: [590, 796, 0.36], bind: [544, 796, 0.36], gauge: [498, 796, 0.36], prison: [452, 796, 0.36], gzone: [406, 796, 0.36], memory: [360, 796, 0.36], mbox: [314, 796, 0.36],
    order: { x: 38, y: 476, s: 0.36, step: 17 }, damage: { x: 72, y: 566, step: 30, s: 0.5 }, crest: [72, 796, 0.36],
    gc: { y: 415, s: 0.7, step: 80, w: 420, h: 104 },
    hand: { x: 372, y: 1084, w: 590, s: 0.96, arc: 36 }, oppHand: { x: 530, y: 190, w: 280, s: 0.4 }, trigger: [360, 560, 1.5],
    side: [8, 8, 704, 92], prompt: [8, 1160, 704, 114], log: null, phase: [8, 164, 'l'], menu: [712, 106],
    plate: [8, 968], oppPlate: [8, 106], cta: null, cut: 600,
  },
};

const S = { level: 'normal',
  mode: 'solo', decks: ['1MCW2', 'TD01'], first: 'rand', speed: 1, lay: 'land', viewer: 0, seat: 0,
  game: null, cfg: null, meta: null, snap: null, pl: {}, busy: false, running: false, again: false,
  src: null, picks: new Set(), picker: null, sending: false, view: 'auto', els: {}, tags: {},
};
const IMG = {}; let IMGN = 0;

/* ================= card faces (original artwork: a colour field and an emblem per card; the owner's own image files replace it) ================= */
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const SIGIL = {
  wing: 'M50 88C36 72 14 62 6 32c14 8 24 8 32 2-5-10-5-20 0-30 5 18 13 26 12 46 1-20 7-28 12-46 5 10 5 20 0 30 8 6 18 6 32-2-8 30-30 40-44 56z',
  flame: 'M50 94C30 94 18 80 18 64c0-15 11-23 16-36 3 11 7 15 13 17-2-15 3-28 13-39 0 17 22 28 22 55 0 19-13 33-32 33zm1-12c8 0 13-6 13-13 0-9-6-13-10-21-2 7-6 9-10 13-4 4-7 6-7 10 0 6 6 11 14 11z',
  gear: 'M43 4h14l3 13 8 4 12-7 9 9-7 12 4 8 13 3v14l-13 3-4 8 7 12-9 9-12-7-8 4-3 13H43l-3-13-8-4-12 7-9-9 7-12-4-8L1 57V43l13-3 4-8-7-12 9-9 12 7 8-4zm7 30a16 16 0 100 32 16 16 0 000-32z',
  leaf: 'M50 96C20 82 8 54 20 26 28 9 43 4 50 4s22 5 30 22c12 28 0 56-30 70zm-3-18h6V44l14-12-4-4-10 9V22h-6v22L36 34l-4 4 15 13z',
  star: 'M50 3l13 31 33 4-25 22 8 33-29-18-29 18 8-33L4 38l33-4z',
  blade: 'M50 2l11 56-11 15-11-15zM28 68h44v9H56v19H44V77H28z',
  crown: 'M10 72L5 28l25 21L50 12l20 37 25-21-5 44zM12 80h76v10H12z',
  eye: 'M2 50c15-23 31-34 48-34s33 11 48 34c-15 23-31 34-48 34S17 73 2 50zm48-19a19 19 0 100 38 19 19 0 000-38zm0 11a8 8 0 110 16 8 8 0 010-16z',
  note: 'M36 14l48-9v54a15 13 0 11-9-12V24l-30 6v40a15 13 0 11-9-12z',
  hex: 'M50 3l41 24v46L50 97 9 73V27zm0 17L24 35v30l26 15 26-15V35z',
  scroll: 'M22 8h52a12 12 0 0112 12v10H72v48a12 12 0 01-12 12H18A12 12 0 016 78v-8h16zm10 20v8h28v-8zm0 18v8h28v-8zm0 18v8h20v-8z',
  paw: 'M50 46c15 0 27 14 27 27 0 10-11 15-27 15s-27-5-27-15c0-13 12-27 27-27zM19 30a9 12 0 110 24 9 12 0 010-24zm62 0a9 12 0 110 24 9 12 0 010-24zM36 7a9 12 0 110 24 9 12 0 010-24zm28 0a9 12 0 110 24 9 12 0 010-24z',
};
function sigilOf(d) {
  if (d.type === 'order') return 'scroll'; if (d.type === 'crest') return 'crown'; if (d.type === 'token') return 'hex';
  const r = (d.race || '').toLowerCase();
  if (/dragon|dino|wyvern|drake/.test(r)) return 'flame'; if (/angel|sylph|bird|fairy|valkyrie|pegasus/.test(r)) return 'wing';
  if (/machine|battleroid|cyber|workeroid|robo|golem|android|alien/.test(r)) return 'gear'; if (/plant|bioroid|forest|dryad|insect|elf/.test(r)) return 'leaf';
  if (/beast|animal|cat|wolf|chimera|hyuman/.test(r)) return 'paw'; if (/ghost|demon|vampire|zombie|skeleton|shadow|succubus|abyss|gargoyle/.test(r)) return 'eye';
  if (/mermaid|idol|music|sound|talent/.test(r)) return 'note'; if (/knight|human|warrior|ninja|samurai|giant|gnome|ogre|rogue|man$/.test(r)) return 'blade';
  if (/noble|god|deity|royal|king/.test(r)) return 'crown';
  return ['star', 'hex', 'blade', 'wing'][hash(d.name) % 4];
}
function imgKey(s) { return String(s).toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]/g, ''); }
/* the owner's image for a card: matched by card number (any printing of the same card) or by card name */
function imgKeys(d) {
  const r = VG.DB.byNo[d.official || d.no] || VG.DB.byName[d.name]; const nos = [d.no]; if (d.official) nos.push(d.official); if (r) nos.push(r.no, ...r.nos);
  const out = []; if (d.jimg) out.push(imgKey(d.jimg.split('/').pop())); if (d.jno) out.push(imgKey(d.jno)); for (const n of nos) { const k = imgKey(n); out.push(k, k.replace(/en$/, '')); } out.push(imgKey(d.name));
  return [...new Set(out)];
}
function imgFor(d) { if (IMGN) for (const k of imgKeys(d)) if (IMG[k]) return IMG[k]; return autoImg(d); }
/* Local copy only (window.VG_LOCAL): a card's picture is looked for in the "cards" folder beside the game file, then on the official card list site.
   The game file itself holds no pictures; whatever is found is shown straight from where it lives. */
const LOCAL = window.VG_LOCAL || null; const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());   // the phone app: no "cards" folder beside it, no desktop picture cache
 const AUTO = {}; const AQ = []; let aBusy = 0, aTimer = 0; const ASTAT = { folder: 0, jp: 0, web: 0, none: 0 };
function imgBase() { const b = store.get('vg.imgBase'); return typeof b === 'string' ? b : LOCAL.base; }
function webOn() { return store.get('vg.imgWeb') !== false; }
function jpOn() { return store.get('vg.imgJp') !== false; }
/* The Japanese card list keeps a picture at <SET CODE>/<file>.png, e.g. D-BT01/dbt01_001.png. The file name is the one the English list uses for the same card number.
   Only plain numbered cards of regular sets are mapped: promo numbers differ between the two lists, and a wrong picture is worse than none. */
/* Checked against the Japanese list on 2026-10-11 (one card per set, name and numbers compared): the main boosters (BT, LBT) and the sets named below use the same card numbers and file names on both lists.
   Others do NOT and are left to the English list: D-TB02 / D-TB03 / D-TB04 and the D-TTD decks carry different cards under the same number, and D-TD01 / DZ-SS02 name their picture files differently. */
const JP_OK = /^(?:dz?bt\d+|dz?lbt\d+|dss0[125]|dzss01|dsd01|dtb01|dztb0[12]|dztbp01)$/;
function jpPath(path) { const f = path.split('/').pop(); const m = /^((dz|d)(bt|lbt|tb|tbp|ss|sd)(\d+))_(\d+)$/.exec(f); return m && JP_OK.test(m[1]) ? m[2].toUpperCase() + '-' + m[3].toUpperCase() + m[4] + '/' + f : ''; }
function autoPath(d) {
  if (!LOCAL.byName) { LOCAL.byName = {}; LOCAL.byNo = {}; VG.DB.rows.forEach((r, i) => { if (!LOCAL.img[i]) return; if (!LOCAL.byName[r.name]) LOCAL.byName[r.name] = LOCAL.img[i]; LOCAL.byNo[r.no] = LOCAL.img[i]; }); }
  return LOCAL.byNo[d.official || d.no] || LOCAL.byName[d.name] || '';
}
/* Addresses that worked are remembered (this browser only), so the next visit shows pictures at once instead of asking the sites again card by card. */
let AMAP = null, aSave = 0; const AKEEP = {}; const ANO = {}; const AKEYS = new Set();
function amap() { if (!AMAP) { const m = store.get('vg.imgMap'); AMAP = m && typeof m === 'object' ? m : {}; } return AMAP; }
const autoKey = d => d.name + (d.jimg ? '|' + d.jimg : d.official ? '|' + d.official : '');   // a same-name remake (icon card) has its own picture
/* token cards: the picture file of the Japanese list for each token the game can make (only the address; the picture stays on the official site) */
const TOKIMG = { 'Shadow Army': 'D-SS08/dss08_024', Plant: 'DZ-BT10/dzbt10_347', Blast: 'DZ-SS08/dzss08_043', 'Almajest Celestage': 'DZ-BT16/dzbt16_246', 'Demon Wolf, Fenrir': 'DZ-TB03/dztb03_280', 'Great Magick Caster of Transitory, Zerith "Fantôme"': 'D-PR/dpr_1673', 'Moon Gate': 'DZ-BT17/dzbt17_352', 'Erosion Fantôme Cage': 'DZ-BT17/dzbt17_351' };
function autoImg(d) {
  if (LOCAL && !d.jimg && TOKIMG[d.name]) d.jimg = TOKIMG[d.name];
  if (!LOCAL || (d.type === 'token' && !d.jimg)) return null;
  const key = autoKey(d); if (AUTO[key] !== undefined) return AUTO[key] || null;
  ANO[key] = d.no;
  const path = autoPath(d); const safe = d.name.replace(/[\\/:*?"<>|]/g, '').trim(); const tries = [];
  // the official card lists come first; the "cards" folder is only a spare for cards the sites do not give
  if (d.jimg && jpOn() && LOCAL.jp) tries.push(['jp', LOCAL.jp + d.jimg + '.png']);   // the picture file named by the Japanese list for this very card
  else if (!VG.DB.jp && path && jpOn() && LOCAL.jp && jpPath(path)) tries.push(['jp', LOCAL.jp + jpPath(path) + '.png']);
  if (path && webOn() && imgBase()) tries.push(['web', imgBase() + path + '.png']);
  if (!NATIVE) { if (d.jimg) tries.push(['folder', 'cards/' + d.jimg.split('/').pop() + '.png']);
  if (path) tries.push(['folder', 'cards/' + path.split('/').pop() + '.png']);
  for (const e of ['png', 'jpg', 'webp']) tries.push(['folder', 'cards/' + encodeURIComponent(safe) + '.' + e]); }
  const known = amap()[key];
  if (known && tries.some(t => t[1] === known)) {   // remembered from an earlier visit: use it now, and check quietly that it still loads
    AUTO[key] = known; const im = new Image(); im.referrerPolicy = 'no-referrer'; im.decoding = 'async'; AKEEP[key] = im;
    im.onerror = () => { delete amap()[key]; delete AUTO[key]; store.set('vg.imgMap', amap()); };
    im.src = known; return known;
  }
  AUTO[key] = '';
  AQ.push({ key, tries, all: tries.filter(t => t[0] !== 'folder') }); pumpSoon();
  return null;
}
/* The queue. A card that is on the screen now goes first, however late it was asked for; the rest (preloading, cards scrolled past) follows in order and never takes every place.
   A site that is slow to answer gives its place away after 6 s (the picture is still used when it comes); a card for which nothing came is asked from the sites once more later, as the line may only have dropped for a moment. */
const A_MAX = 12, A_BACK = 6; let aSoon = 0, aSeenAt = 0, aSeen = new Set();
function pumpSoon() { if (!aSoon) aSoon = setTimeout(() => { aSoon = 0; aSeenAt = 0; pumpAuto(); }, 0); }   // after the page has been drawn, so it is known which cards are in sight
function onScreen() {
  const now = performance.now(); if (now - aSeenAt < 120) return aSeen; aSeenAt = now; aSeen = new Set();
  for (const el of document.querySelectorAll('.cf[data-ck]')) { const r = el.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth) aSeen.add(el.dataset.ck); }
  return aSeen;
}
function pumpAuto() {
  while (aBusy < A_MAX && AQ.length) {
    const see = onScreen(); let n = AQ.findIndex(q => see.has(q.key)); if (n < 0) { if (aBusy >= A_BACK) return; n = 0; }
    startAuto(AQ.splice(n, 1)[0]);
  }
}
function startAuto(job) {
  let held = true; aBusy++; const free = () => { if (held) { held = false; clearTimeout(slow); aBusy--; } }; const slow = setTimeout(() => { free(); pumpAuto(); }, 6000);
  const next = () => {
    const t = job.tries.shift();
    if (!t) { free(); if (!job.again) { ASTAT.none++; if (job.all.length) setTimeout(() => { if (AUTO[job.key] === '') { AQ.push({ key: job.key, tries: job.all.slice(), all: job.all, again: true }); pumpSoon(); } }, 20000); } autoDone(null); return; }
    const im = new Image(); im.referrerPolicy = 'no-referrer'; im.decoding = 'async';
    im.onload = () => {
      const fin = () => { AUTO[job.key] = t[1]; AKEEP[job.key] = im; ASTAT[t[0]]++; if (job.again) ASTAT.none--; amap()[job.key] = t[1]; free(); autoDone(job.key); };
      if (im.decode) im.decode().then(fin, fin); else fin();   // decoded before it is shown, so putting it on a card does not stall a frame
    };
    im.onerror = next; im.src = t[1];
  };
  next();
}
/* scrolling a list changes which cards are in sight */
document.addEventListener('scroll', () => { if (AQ.length) pumpSoon(); }, true);
/* a picture that has arrived replaces the drawn face of exactly the cards that show that card — nothing else is redrawn */
function autoDone(key) {
  pumpAuto(); if (key) AKEYS.add(key);
  if (aTimer) return;   // not started over by each arrival: with a steady stream nothing would be shown until the very end
  aTimer = setTimeout(() => { aTimer = 0;
    for (const el of document.querySelectorAll('.cf[data-ck]')) { const k = el.dataset.ck; if (AKEYS.has(k) && AUTO[k] && ANO[k]) el.outerHTML = faceHTML(C[ANO[k]]); }
    AKEYS.clear(); imgStatus();
    clearTimeout(aSave); aSave = setTimeout(() => store.set('vg.imgMap', amap()), 1500);
  }, 90);
}
function autoReset() { for (const k in AUTO) delete AUTO[k]; AMAP = {}; store.set('vg.imgMap', {}); ASTAT.folder = ASTAT.jp = ASTAT.web = ASTAT.none = 0; refreshFaces(); imgStatus(); }
/* every card of both decks is asked for when a fight opens, so pictures are ready before the cards are first turned face up */
function autoWarm(g) { if (!LOCAL) return; const seen = new Set(); for (const k in g.cards) { const no = g.cards[k].no; if (!seen.has(no)) { seen.add(no); imgFor(C[no]); } } }

/* the decks chosen for the next fight are asked for while the player is still on the home and set-up pages */
function deckWarm(id) { const d = LOCAL && VG.DECKS[id]; if (!d) return; for (const L of Object.values(d)) if (Array.isArray(L)) for (const e of L) { const c = C[VG.canon(e && e.no || e)]; if (c) imgFor(c); } }

/* only once the page itself has finished loading: pictures asked for before that would hold its loading up */
let warmT = 0; function warmSoon() { clearTimeout(warmT); if (document.readyState !== 'complete') return window.addEventListener('load', warmSoon, { once: true }); warmT = setTimeout(warmNow, 600, 0); }
/* and only when a card site has given at least one picture: without a line, hundreds of useless questions would get in the way of everything else */
function warmNow(n) { if (Object.values(AUTO).some(u => /^http/.test(u))) S.decks.forEach(deckWarm); else if (n < 6) warmT = setTimeout(warmNow, 2000, n + 1); }

/* ---- card back ----
   The drawn back is the game's own. The owner can use a picture of their own instead: an imported file named "back", a file cards/back.png|jpg|webp beside the local copy,
   or (local copy) an image address typed into the settings. */
/* the default card back (owner's decision 2026-12-26): the official design as shown on the Cardfight!! Vanguard Wiki, loaded live on each computer and kept only in its picture cache, never in the game files;
   face-down G units use the G-unit back. Without a connection, or in the published page, the game's own drawing (src/art/bg/card-back.webp) is used */
const DEF_BACK = 'https://static.wikia.nocookie.net/cardfight/images/1/1c/Sleeve133.png/revision/latest?cb=20160712170330';
const DEF_GBACK = 'https://static.wikia.nocookie.net/cardfight/images/9/9b/Sleeve134.png/revision/latest?cb=20141006100704';
function setGBack(url) { if (!url) return document.documentElement.style.removeProperty('--cbimgG'); const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => document.documentElement.style.setProperty('--cbimgG', 'url("' + url + '")'); im.src = url; }
function setBack(url) { url = url || VGKit.art('bg/card-back'); document.documentElement.style.setProperty('--cbimg', url ? 'url("' + String(url).replace(/["\\\n]/g, '') + '")' : 'none'); document.body.classList.toggle('has-back', !!url); const pv = document.getElementById('backPrev'); if (pv) pv.classList.toggle('img', !!url); }
function findBack() {
  if (IMG.back || IMG.cardback) { setGBack(''); return setBack(IMG.back || IMG.cardback); }
  if (!LOCAL) return setBack('');
  const u = store.get('vg.backUrl'); const tries = (typeof u === 'string' && /^https?:\/\//.test(u) ? [u] : []).concat(NATIVE ? [DEF_BACK] : ['cards/back.png', 'cards/back.jpg', 'cards/back.webp', DEF_BACK]);
  const next = () => { const t = tries.shift(); if (!t) return setBack(''); const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => { setBack(t); setGBack(t === DEF_BACK ? DEF_GBACK : ''); }; im.onerror = next; im.src = t; };
  next();
}

/* ---- play mat picture ---- the owner's own picture (chosen in the settings, an imported file named "mat", or cards/mat.png|jpg|webp beside the local copy) lies under the circles of each half; it stays on this computer */
function setMat(url) { document.documentElement.style.setProperty('--matimg', url ? 'url("' + url + '")' : 'none'); document.body.classList.toggle('has-mat', !!url); }
function findMat() {
  if (IMG.mat) return setMat(IMG.mat);
  if (!LOCAL || NATIVE) return setMat('');
  const tries = ['cards/mat.png', 'cards/mat.jpg', 'cards/mat.webp'];
  const next = () => { const t = tries.shift(); if (!t) return setMat(''); const im = new Image(); im.onload = () => setMat(im.src); im.onerror = next; im.src = t; };
  next();
}
async function matBlob(f) { const bm = await createImageBitmap(f); const k = Math.min(1, 2400 / Math.max(bm.width, bm.height)); const cv = document.createElement('canvas'); cv.width = Math.round(bm.width * k); cv.height = Math.round(bm.height * k); cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height); return new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.9)); }

function fmtK(n) { return n >= 100000000 ? Math.round(n / 1000000) + 'M' : String(n); }
function faceHTML(d) {
  const nk = NAT[d.nation] || 'none'; const url = imgFor(d);
  const hs = hash(d.name); const hue = hs % 360; const ang = (hs >>> 9) % 360; const px = 28 + (hs >>> 18) % 44;
  const unit = d.type === 'unit' || d.type === 'token';
  const kw = unit ? (d.drive === 3 ? 'TRIPLE' : d.drive === 2 ? 'TWIN' : d.intercept ? 'INTERCEPT' : d.boost ? 'BOOST' : '') : d.type === 'order' ? (d.orderKind === 'set' ? 'SET ORDER' : d.orderKind === 'blitz' ? 'BLITZ' : 'ORDER') : d.type === 'crest' ? 'CREST' : '';
  const stats = unit ? '<b class="cf-p">' + fmtK(d.power) + '</b>' + (d.shield != null ? '<b class="cf-s">' + fmtK(d.shield) + '</b>' : '') : '';
  if (url) return '<div class="cf has-img n-' + nk + '"><img class="cf-img" src="' + url + '" alt="" draggable="false" decoding="async" referrerpolicy="no-referrer"></div>';
  return '<div class="cf n-' + nk + (d.trigger ? ' trg t-' + d.trigger : '') + (d.type === 'order' ? ' ord' : '') + '"' + (LOCAL ? ' data-ck="' + esc(autoKey(d)) + '"' : '') + ' style="--h:' + hue + ';--a:' + ang + 'deg;--px:' + px + '%">'
    + '<div class="cf-art"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + SIGIL[sigilOf(d)] + '"/></svg></div>'
    + '<span class="cf-g">' + (d.grade == null ? '◆' : d.grade) + '</span>'
    + '<span class="cf-ks">' + (kw ? '<i>' + kw + '</i>' : '') + (d.persona ? '<i class="pr">PERSONA</i>' : '') + (d.sentinel ? '<i class="sn">SENTINEL</i>' : '') + '</span>'
    + (d.trigger ? '<b class="cf-t">' + TRIG[d.trigger] + '</b>' : '')
    + '<div class="cf-b"><span class="cf-n' + (dn(d).split(/\s/).some(w => w.length > 16) ? ' lw' : '') + '">' + esc(dn(d)) + '</span><span class="cf-st">' + (stats || '<em>' + esc(kw) + '</em>') + '</span></div></div>';
}
/* is the picture lying or standing? (crest cards are printed sideways) */
document.addEventListener('load', e => { const i = e.target; if (i.classList && i.classList.contains('cf-img') && i.naturalWidth) { i.classList.toggle('wide', i.naturalWidth > i.naturalHeight); i.classList.toggle('tall', i.naturalWidth <= i.naturalHeight); } }, true);
const lying = no => !!C[no] && C[no].type === 'crest';
/* a locked card: a black hoop with a red glow floats above it, one thin orbit tumbles round a steel lock (in front of it and behind it);
   it stands up towards the player whichever way the card lies (--lr, --ly) */
function lockHTML() {
  const im = (k, c, f) => '<img alt="" class="' + c + '" src="' + VGKit.simg(k, '-88 -88 176 176', f) + '">';
  const blur = (id, n) => '<filter id="' + id + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="' + n + '"/></filter>';
  const hoop = (R, w) => '<defs>' + blur('f', 3.6) + blur('g', 1.1) + '</defs><g fill="none"><circle r="' + R + '" stroke="#ff1238" stroke-width="' + (w + 7) + '" filter="url(#f)"/><circle r="' + R + '" stroke="#ff2a4c" stroke-width="' + (w + 3) + '" filter="url(#g)"/><circle r="' + R + '" stroke="#050304" stroke-width="' + w + '"/></g>';
  return '<div class="lq">' + im('lkg', 'lg', () => '<defs><radialGradient id="a"><stop offset=".3" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle r="30" fill="url(#a)"/>')
    + im('lkh', 'lh', () => hoop(59, 5)) + im('lko', 'lo', () => hoop(60, 3.4))
    + im('lkd', 'ld', () => '<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d7d7d"/><stop offset="1" stop-color="#4b4b4b"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d2d2d2"/><stop offset="1" stop-color="#9a9a9a"/></linearGradient></defs><circle r="14.2" fill="url(#a)" stroke="#070607" stroke-width="2.4"/><path d="M-3.2 -7.6L3.2 -10.4V7.6L-3.2 10.4Z" fill="url(#b)"/>') + '</div>';
}
/* how much taller something lying on the board has to be at this spot to look round on the screen */
const roundAt = (L, p) => { const q = (x, y) => prj(L, b3(L, p.bx + x, p.by + y, p.h || 0)); return ((q(60, 0)[0] - q(-60, 0)[0]) / (q(0, 60)[1] - q(0, -60)[1])).toFixed(3); };
/* locking: the ring closes on the card; unlocking: it flies open */
function lockFx(el, on, p, quiet) {
  let k = el.querySelector('.lk'); const M = VGKit.M;
  if (on) { if (!k) { k = document.createElement('div'); k.className = 'lk'; k.innerHTML = lockHTML(); el.firstChild.appendChild(k); } if (quiet) return; if (!lowMotion()) k.animate(M.frames(.62, 24, t => ({ transform: 'rotate(' + (-150 * (1 - M.easeOut(t / .5))).toFixed(1) + 'deg) scale(' + (1 + 1.5 * (1 - M.spring(t, .62, 13))).toFixed(3) + ')', opacity: VGKit.clamp(t / .1) })), { duration: 620 / S.speed }); wave(p.x, p.y, '#ff3347', .8 * (p.k || 1), { delay: .3, soft: true }); return; }
  if (!k) return; if (quiet || lowMotion()) return k.remove(); k.animate(M.frames(.5, 20, t => ({ transform: 'rotate(' + (110 * M.easeOut(t / .5)).toFixed(1) + 'deg) scale(' + (1 + 1.1 * M.easeOut(t / .5)).toFixed(3) + ')', opacity: 1 - VGKit.clamp(t / .45) })), { duration: 500 / S.speed, fill: 'forwards' }).onfinish = () => k.remove(); wave(p.x, p.y, '#ffe34d', .9 * (p.k || 1));
}
function staticCard(no, up, cls) { return '<div class="card nomove ' + (up === false ? '' : 'up ') + (lying(no) ? 'ls ' : '') + (cls || '') + '"><div class="in"><div class="cb"></div>' + faceHTML(C[no]) + '</div></div>'; }

/* ================= home: the wheel carries the menu ================= */
const PAGE_BG = { home: 'bg/lobby', bot: 'bg/bot', solo: 'bg/solo', online: 'bg/online' }; const PAGE_T = { bot: 'สู้กับบอท', solo: 'คุมเองสองฝั่ง', online: 'เล่นกับเพื่อน' };
const Home = {
  cur: 2, sel: 2, raf: 0, busy: 0, page: 'home',
  Y: [-470, -382, -292, -164, 0, 164, 282, 382, 470],   // heights for the places −4 … +4 round the wheel, as in the approved picture
  y(p) { const q = VGKit.clamp(p + 4, 0, 8); const i = Math.min(7, Math.floor(q)); return this.Y[i] + (this.Y[i + 1] - this.Y[i]) * (q - i); },
  items() { return [...document.querySelectorAll('#lobby .wi')]; },
  build() {
    const pg = $('#homePg'); pg.insertAdjacentHTML('afterbegin', '');
    $('#hmL').innerHTML = VGKit.wheel('sky', 440); $('#hmR').insertAdjacentHTML('afterbegin', VGKit.wheel('gold', 292));
    $('#hmLogo').insertAdjacentHTML('beforeend', '<svg class="sv" width="10" height="10" aria-hidden="true"><text x="0" y="46" text-anchor="middle" font-family="PH, MT" font-size="50" font-weight="800" font-style="italic" letter-spacing="-1" fill="url(#sil)" stroke="#000" stroke-width="10" stroke-linejoin="round" paint-order="stroke">VANGUARD D <tspan dx="6" fill="url(#yel)">DECK LAB</tspan></text></svg>');
    const nav = $('#hmNav'); nav.addEventListener('click', e => { const b = e.target.closest('.wi'); if (b) this.pick(this.items().indexOf(b)); }, true);
    $('#homePg').addEventListener('wheel', e => { if (this.page !== 'home' || !$('#drawer').hidden || !e.deltaY) return; const now = Date.now(); if (now - this.busy < 170) return; this.busy = now; this.go(this.sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
    $('#hmCard').addEventListener('click', e => { const c = e.target.closest('.card'); if (c && $('#hmCard').dataset.no) openCard($('#hmCard').dataset.no); });
    $('#suBack').addEventListener('click', () => this.open('home'));
    this.place(this.cur);
  },
  place(c) {
    this.cur = c; const L = this.items(), n = L.length; $('#hmL').style.transform = 'rotate(' + (-c * 24).toFixed(2) + 'deg)';
    L.forEach((b, i) => { let p = ((i - c + 2.5) % n + n) % n - 2.5; const y = this.y(p), a = Math.min(1, Math.abs(p)); const x = 130 + Math.sqrt(Math.max(0, 466 * 466 - y * y)) + 30 + 32 * a; const o = p < -2 ? 1 - (-2 - p) * 2 : p > 3 ? 1 - (p - 3) * 2 : 1; b.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (y - 34).toFixed(1) + 'px) scale(' + (1 - Math.max(0, Math.abs(p) - 1) * .06 - (b.classList.contains('on') ? 0.3 * a : 0)).toFixed(3) + ')'; b.style.opacity = o >= .999 ? '' : Math.max(0, o).toFixed(2); });
  },
  go(i, focus) {
    const L = this.items(), n = L.length; i = (i % n + n) % n; const was = this.sel; this.sel = i; L.forEach((b, k) => { b.classList.toggle('on', k === i); if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); if (focus) L[i].focus({ preventScroll: true });
    if (was !== i) Sfx.hover(); const from = this.cur; let d = ((i - from) % n + n) % n; if (d > n / 2) d -= n; cancelAnimationFrame(this.raf); if (lowMotion() || !d) return this.place(i);
    const t0 = performance.now(); const step = () => { const t = (performance.now() - t0) / 1000; if (t > 0.9) return this.place(i); this.place(from + d * VGKit.M.spring(t, .72, 10)); this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step);
  },
  /* a click turns the wheel to the item first, then its page opens; the mode itself is set at once */
  pick(i) { const b = this.items()[i]; if (!b) return; const same = i === this.sel; this.go(i); const w = b.dataset.go; clearTimeout(this.t); if (w === 'opt' || w === 'help') return this.open(w); if (PAGE_T[w]) { S.mode = w; S.lbSwap = true; Sfx.pick(); renderLobby(); this.drawn = w; } this.t = setTimeout(() => { if (!$('#lobby').hidden) this.open(w); }, same || lowMotion() ? 60 : 240); },
  open(w) {
    if (w === 'opt' || w === 'help') return Lobby.drawer(w);
    if (w === 'decks') { Sfx.open(); return window.VGBuilder.Decks.open({}); }
    clearTimeout(this.t); if (w === 'home' && S.mode === 'online') S.mode = this.lastLocal();
    const drawn = w !== 'home' && S.mode === w && this.drawn === w; this.drawn = ''; if (PAGE_T[w]) S.mode = w; this.show(w); if (drawn) this.render(null); else renderLobby(); if (w === 'home') { Sfx.close(); const b = this.items()[this.sel]; if (b) b.focus({ preventScroll: true }); } else (this.page === 'online' ? (LOCAL ? $('#qlHost') : $('#createBtn')) : $('#goBtn')).focus({ preventScroll: true });
  },
  /* change the deck of a side: the deck list opens and comes back here */
  choose(i) { Sfx.open(); window.VGBuilder.Decks.open({ side: i, title: S.mode === 'bot' ? (i ? 'เด็คของบอท' : 'เด็คของคุณ') : S.mode === 'solo' ? 'เด็คฝั่ง ' + (i + 1) : 'เด็คของคุณ' }); },
  swap() { S.decks = [S.decks[1], S.decks[0]]; store.set('vg.decks', S.decks); S.lbSwap = true; Sfx.pick(); renderLobby(); },
  lastLocal() { const l = store.get('vg.last'); return l && (l.mode === 'bot' || l.mode === 'solo') ? l.mode : 'bot'; },
  show(w) { this.page = w; const l = $('#lobby'); l.dataset.page = w; $('#homePg').style.backgroundImage = 'url("' + VGKit.art(PAGE_BG[w] || PAGE_BG.home) + '")'; $('#suHead').innerHTML = PAGE_T[w] ? headSVG(PAGE_T[w], w === 'online' ? '#7a35dc' : '#1f6fe0') : ''; fitNames(); },
  key(e) {   // keys of the home and set-up pages
    if (!$('#drawer').hidden || !$('#acct').hidden || !$('#cardwin').hidden || !$('#picker').hidden) return; const t = document.activeElement; const typing = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
    if (e.key === 'Escape' && this.page !== 'home') { e.preventDefault(); if (typing) t.blur(); const m = document.querySelector('.qlman'); if (this.page === 'online' && m && m.open) { m.open = false; return; } if (typing) return; return this.open('home'); }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.page === 'home') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); return this.go(this.sel + (e.key === 'ArrowDown' ? 1 : -1), true); } if (e.key === 'Enter' && (!t || t === document.body)) { e.preventDefault(); return this.pick(this.sel); } if (e.code === 'KeyP' && !$('#acctBtn').hidden) return $('#acctBtn').click(); }
    if (this.page !== 'home') {
      if (e.code === 'KeyQ') return this.choose(0); if (this.page === 'online' && LOCAL) { const b = e.code === 'KeyN' && $('#qlWait').hidden ? $('#qlHost') : e.code === 'KeyC' && !$('#qlWait').hidden ? $('#qlCopy') : null; if (b) { e.preventDefault(); return b.click(); } } if (e.code === 'KeyE' && this.page !== 'online') return this.choose(1); if (e.code === 'KeyX' && this.page === 'solo') return this.swap();
      if (e.key === 'Enter' && this.page !== 'online') { if (t && t !== document.body && t.tagName === 'BUTTON' && t !== $('#goBtn')) return; e.preventDefault(); if (!$('#goBtn').disabled) $('#goBtn').click(); return; }
      return;
    }
    if (e.code === 'KeyR' && !$('#goRow').hidden) { const b = this.page === 'home' && !$('#resumeBtn').hidden ? $('#resumeBtn') : $('#goBtn'); if (!b.disabled) b.click(); }
  },
  render(sv) {
    const no = topVanguard(S.decks[0]); const c = $('#hmCard'); const had = c.dataset.no; if (had !== String(no || '')) { c.dataset.no = no || ''; c.innerHTML = no ? staticCard(no, true) : ''; if (had && no && !lowMotion()) c.animate(VGKit.M.frames(.6, 24, t => ({ transform: 'translateX(' + ((1 - VGKit.M.spring(t, .7, 10)) * 260).toFixed(1) + 'px)', opacity: VGKit.clamp(t / .12) })), { duration: 600 }); }
    const home = this.page === 'home'; const res = home && sv; const go = $('#goBtn'), rs = $('#resumeBtn'); rs.hidden = !res; if (res) rs.innerHTML = '<span>เล่นต่อ' + (sv.turn ? ' เทิร์น ' + sv.turn : '') + '</span>' + VGKit.key('R');
    go.classList.toggle('second', !!res); go.classList.toggle('yel', !res); go.innerHTML = '<span>' + (home && store.get('vg.last') ? 'เล่นอีกครั้ง' : 'เริ่มไฟท์') + '</span>' + (res ? '' : VGKit.key(home ? 'R' : 'Enter'));
    go.title = home ? PAGE_T[S.mode] + ': ' + VG.DECKS[S.decks[0]].name + ' พบ ' + VG.DECKS[S.decks[1]].name : '';
  },
};
/* the highest-grade ride card of a deck: the face shown on the home page and in the profile plate */
function topVanguard(id) { const d = VG.DECKS[id]; return d ? topOf(d) : null; }
function topOf(d) { const r = d.ride.filter(no => C[no] && C[no].type !== 'crest'); const l = r.length ? r : d.main.map(e => e.no); return l.slice().sort((a, b) => (Math.min(3, (C[b] || {}).grade || 0)) - (Math.min(3, (C[a] || {}).grade || 0)))[0] || null; }
/* a long name gets smaller letters instead of being cut */
function fitText(el, max, min) { if (!el || !el.clientWidth) return; el.style.fontSize = max + 'px'; if (el.scrollWidth > el.clientWidth) el.style.fontSize = Math.max(min, Math.floor(max * el.clientWidth / el.scrollWidth) - 1) + 'px'; }
function fitNames() { if (S.mode === 'online') { const n = $('#qlName'); if (n && n.offsetWidth) $('#slots').style.setProperty('--nw', n.offsetWidth + 'px'); for (const b of document.querySelectorAll('#slots .dk-pl b')) b.style.fontSize = ''; return; } const solo = S.mode === 'solo'; for (const b of document.querySelectorAll('#slots .dk-pl b')) fitText(b, solo ? 41 : 33, 20); }
/* page title, top left */
function headSVG(t, col) { return VGKit.sv('<g transform="rotate(-3 0 90)"><path d="M-40 22H570L534 108H-40Z" fill="#040507"/><path d="M-40 98H556L550 112H-40Z" fill="' + col + '"/><path d="M-40 119H430" stroke="#fff" stroke-width="3"/><circle cx="434" cy="119" r="5" fill="#fff"/><path d="M-40 14H340" stroke="' + col + '" stroke-width="3"/><circle cx="344" cy="14" r="5" fill="' + col + '"/>' + VGKit.TT(46, 80, 56, t, { f: 'm', b: 600, w: 10, c: 'url(#sil)' }) + '</g>'); }
/* ================= set-up pages ================= */
/* one line about a deck that cannot be played as it is, or breaks a rule; nothing when all is well */
function deckWarn(id) {
  const d = VG.DECKS[id]; const r = VG.inspectDeck(d);
  return !r.errors.length && !(d.g || []).length && VG.wantsG(d) ? 'G โซนว่าง จะสไตรด์ไม่ได้' : r.errors.length ? r.errors[0] + (r.errors.length > 1 ? ' และอีก ' + (r.errors.length - 1) + ' ข้อ' : '') : r.world ? (VG.deckFlag(d) ? 'มีการ์ดต่าง World ' + r.offWorld.length + ' ชนิด' : 'เด็คนี้ยังไม่มี Flag') : '';
}
/* the ride deck laid out: one card for each grade 0–2, the vanguard on top, and whatever else belongs to it (crest, extra ride cards) */
function rideParts(id) {
  const top = topVanguard(id); const step = {}, more = []; let seen = false;
  for (const no of VG.DECKS[id].ride.map(VG.canon)) { const c = VG.card(no); if (!c) continue; if (no === top && !seen) { seen = true; continue; } if (c.type === 'unit' && c.grade <= 2 && !c.trigger && step[c.grade] == null) step[c.grade] = no; else more.push(no); }
  return { top, step, more };
}
/* the cards shown for a side on the set-up pages: its vanguard on a wheel, or (both sides yourself) the whole ride deck */
function deckFan(id, i) {
  const P = rideParts(id); const col = S.mode === 'online' ? 'lav' : i ? 'coral' : 'sky'; const fc = (no, st, cls) => '<button type="button" class="fc ' + (cls || '') + '" data-view="' + i + '" data-th="' + esc(no) + '" style="' + st + '" aria-label="ดูการ์ดในเด็ค ' + esc(VG.DECKS[id].name) + '">' + staticCard(no, true) + '</button>';
  if (S.mode !== 'solo') return VGKit.wheel(col, S.mode === 'online' ? 270 : 320) + (P.top ? fc(P.top, '', 'mid') : '');
  return [0, 1, 2, 3].map(g => VGKit.wheel(col, 148, { st: 'left:' + (g * 218 - 157) + 'px' })).join('') + [0, 1, 2, 3].map(g => { const no = g === 3 ? P.top : P.step[g]; return no ? fc(no, 'left:' + g * 218 + 'px') : ''; }).join('')
    + P.more.map((no, k) => fc(no, 'left:' + (836 + (k >> 1) * 96) + 'px;top:' + (P.more.length > 1 ? (k % 2 ? 66 : -66) : 0) + 'px', 'xt' + (lying(no) ? ' ls' : ''))).join('');
}
function deckOptions(sel) {
  const ids = Object.keys(VG.DECKS); const mine = ids.filter(id => VG.DECKS[id].custom).sort((a, b) => (VG.DECKS[b].t || 0) - (VG.DECKS[a].t || 0)); const built = ids.filter(id => !VG.DECKS[id].custom);
  const opt = id => '<option value="' + esc(id) + '"' + (sel === id ? ' selected' : '') + '>' + esc(VG.DECKS[id].name) + '</option>';
  return (mine.length ? '<optgroup label="เด็คของฉัน">' + mine.map(opt).join('') + '</optgroup>' : '') + '<optgroup label="เด็คพร้อมเล่น">' + built.map(opt).join('') + '</optgroup>';
}
const LVL_NAME = { easy: 'ง่าย', normal: 'ปกติ', hard: 'ยาก' };
const LVL_NOTE = { easy: 'เล่นหลวม ๆ เหมาะฝึก', normal: 'เล่นตามหลักทั่วไป', hard: 'เผื่อทริกเกอร์ เก็บมือ' };
function renderLobby() {
  const online = S.mode === 'online';
  for (let i = 0; i < 2; i++) if (!VG.DECKS[S.decks[i]]) S.decks[i] = i ? 'TD01' : '1MCW2';
  warmSoon();
  document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
  document.querySelectorAll('#firstChips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.first === String(S.first))));
  const labels = online ? ['เด็คของคุณ'] : S.mode === 'bot' ? ['เด็คของคุณ', 'เด็คของบอท'] : ['เด็คฝั่ง 1', 'เด็คฝั่ง 2'];
  const tags = online ? ['คุณ'] : S.mode === 'bot' ? ['คุณ', 'บอท · ' + LVL_NAME[S.level]] : ['ฝั่ง 1', 'ฝั่ง 2'];
  $('#slots').className = labels.length === 1 ? 'one' : '';
  $('#slots').innerHTML = labels.map((lb, i) => { const id = S.decks[i], w = deckWarn(id); return '<div class="dk p' + i + '"><div class="dk-tag"><span>' + tags[i] + '</span></div><div class="dk-fan">' + deckFan(id, i) + '</div>'
    + '<select id="deckSel' + i + '" class="vh" tabindex="-1" aria-hidden="true">' + deckOptions(id) + '</select>'
    + '<button type="button" class="pl6 dk-pl" data-pick="' + i + '" aria-label="' + lb + ': ' + esc(VG.DECKS[id].name) + ' กดเพื่อเปลี่ยน">' + (S.mode === 'solo' ? '<small>' + tags[i] + '</small>' : '') + '<b>' + esc(VG.DECKS[id].name) + '</b><span>เปลี่ยนเด็ค' + VGKit.key(i ? 'E' : 'Q') + '</span></button>'
    + (w ? '<p class="dk-warn">' + esc(w) + '</p>' : '') + '</div>'; }).join('') + (S.mode === 'bot' ? '<div class="vs" aria-hidden="true">' + VGKit.wheel('amber', 196) + '<b>VS</b></div>' : '') + (S.mode === 'solo' ? '<button type="button" class="pl6" id="swapBtn">สลับเด็ค' + VGKit.key('X') + '</button>' : '');
  fitNames(); if (S.lbSwap) { const w = S.lbSwap; S.lbSwap = 0; document.querySelectorAll('#slots .dk').forEach((el, i) => { if (w === true || w === i + 1) el.classList.add('sw'); }); }
  $('#stageMode').textContent = { solo: 'คุมเองสองฝั่ง', bot: 'สู้กับบอท', online: 'เล่นกับเพื่อน' }[S.mode] || '';
  { const l = store.get('vg.lastRoom'); const ok = online && l && l.code && Date.now() - (l.t || 0) < 12 * 3600e3; $('#rejoinBtn').hidden = !ok; if (ok) $('#rejoinBtn').textContent = 'กลับเข้าห้องล่าสุด ' + l.code.toUpperCase(); }
  if (LOCAL) { if (online) Rooms.start(); else Rooms.stop(); const l = store.get('vg.qlLast'); const ok = online && l && /^[A-Z2-9]{6}$/.test(l.code || '') && Date.now() - (l.t || 0) < 12 * 3600e3; $('#qlBack').hidden = !ok; if (ok) $('#qlBack').textContent = 'กลับเข้าห้องล่าสุด ' + l.code; const nm = $('#qlName'), acc = !!(typeof Acct !== 'undefined' && Acct.me && Acct.me.name); if (acc) nm.value = Acct.me.name; nm.readOnly = acc; nm.title = acc ? 'เปลี่ยนชื่อได้ที่หน้าโปรไฟล์' : ''; }
  { const st = document.querySelector('.lb-stage'); if (st) st.classList.toggle('is-online', online); }
  $('#lvlSec').hidden = S.mode !== 'bot'; document.querySelectorAll('#lvlChips button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lvl === S.level))); $('#viewSec').hidden = S.mode !== 'solo'; document.querySelectorAll('#viewChips button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.vw === 'auto') === (setView() === 'auto')))); { const f = S.mode === 'bot' ? ['สุ่ม', 'เรา', 'บอท'] : ['สุ่ม', 'ฝั่ง 1', 'ฝั่ง 2']; document.querySelectorAll('#firstChips button').forEach((b, i) => { if (b.textContent !== f[i]) b.textContent = f[i]; }); }
  $('#firstSec').hidden = online; $('#onlineSec').hidden = !online; $('#p2pSec').hidden = !online; $('#goRow').hidden = online; if (typeof Acct !== 'undefined') acctPlate(); $('#lbBar').hidden = online;
  const sv = store.get('vg.save');
  Home.render(sv && VG.DECKS[sv.decks[0]] && VG.DECKS[sv.decks[1]] && sv.history && sv.history.length ? sv : null);
  const bad = labels.map((_, i) => VG.inspectDeck(VG.DECKS[S.decks[i]])).some(r => !r.playable);
  $('#goBtn').disabled = bad; $('#createBtn').disabled = bad; $('#joinBtn').disabled = bad;
  $('#goNote').textContent = bad ? 'เด็คที่เลือกยังเล่นไม่ได้: ต้องมีเกรด 0 ในไรด์เด็ค และเมนเด็คอย่างน้อย 20 ใบ' : '';
  { const R = VG.DB.jp ? VG.DB.rows.filter(r => r.jno) : VG.DB.rows; const full = R.filter(r => r.auto && !r.part).length, semi = R.filter(r => r.semi).length, part = R.filter(r => r.part && !r.semi).length; const n = x => x.toLocaleString('en-US'); const pc = x => ' (' + Math.round(x / VG.DB.count * 100) + '%)'; $('#dbStat').textContent = VG.DB.count ? (VG.DB.jp ? 'การ์ดชุดญี่ปุ่น ' : 'การ์ด ') + n(VG.DB.count) + ' ใบ ออโต้ครบ ' + n(full) + pc(full) + ' กึ่งออโต้ ' + n(semi) + pc(semi) + ' ออโต้บางส่วน ' + n(part) + pc(part) : ''; }
  if (online && !LOCAL) Net.init().then(ok => { if (!ok) setStatus('โหมดออนไลน์ใช้ได้เมื่อเปิดหน้านี้ใน Claude ขณะลงชื่อเข้าใช้ และมีสิทธิ์แก้ไขหน้านี้', true); });
}
function myName() { if (typeof Acct !== 'undefined' && Acct.me && Acct.me.name) return Acct.me.name; const n = store.get('vg.name'); return typeof n === 'string' ? n.trim().slice(0, 16) : ''; }
/* both sides yourself: the field turns to whoever plays, or side 1 stays at the bottom */
function setView() { return store.get('vg.view') === 0 ? 0 : 'auto'; }
function setStatus(t, err) { const el = $('#onStatus'); el.textContent = t || ''; el.classList.toggle('err', !!err); }
function officialLink(c, label) { return '<a href="' + (c.jno ? 'https://cf-vanguard.com/cardlist/?cardno=' + encodeURIComponent(c.jno).replace(/%2F/g, '/') : OFFICIAL + encodeURIComponent(c.official || c.no).replace(/%2F/g, '/')) + '" target="_blank" rel="noopener">' + label + ' ↗</a>'; }
function cardNote(c) { return (c.text || []).map(x => '<p>' + fmtText(x) + '</p>').join('') + cardExtra(c); }
/* what the game knows about a card beside its text: how far its skills run by themselves, links, the wiki text */
function cardExtra(c) {
  const t = '';
  // a short summary written by hand for cards the game cannot run by itself yet, and a note when the English name is our own translation
  const sum = c.sum && (!c.auto || c.partial) ? '<div class="sumbox"><b>สรุปสกิล (สรุปความเอง ไม่ใช่ข้อความทางการ)</b>' + c.sum.map(x => '<p>' + fmtText(x) + '</p>').join('') + '</div>' : '';
  const un = c.unofficial ? '<p class="betan">ชื่ออังกฤษของใบนี้เป็นคำแปลไม่เป็นทางการ (ยังไม่มีชื่อทางการ)</p>' : '';
  const src = cardLinks(c); const wb = wikiBox(c); if (wb) pumpWiki();
  if (!c.auto) return t + sum + wb + '<p class="manual">สกิลของใบนี้ยังไม่ทำงานอัตโนมัติ (ค่าพลัง ชิลด์ และไอคอนบนการ์ดใช้ได้ตามปกติ) — ระหว่างเล่นให้กดปุ่ม <b>ทำเอง</b> แล้วทำตามข้อความการ์ดด้วยมือ · ' + src + '</p>' + un;
  if (c.semi) return t + sum + wb + '<p class="manual semi">กึ่งออโต้ — สกิล ' + c.miss + ' ข้อของใบนี้ เกมรู้จังหวะ ตรวจเงื่อนไขที่อ่านออก และหักคอสต์ให้ แล้วจะหยุดรอให้คุณทำ<b>เอฟเฟกต์</b>เองด้วยปุ่ม <b>ทำเอง</b> ตามข้อความการ์ด (กด "เสร็จแล้ว" เมื่อทำครบ) · ' + src + '</p>' + un;
  if (c.partial) return t + sum + wb + '<p class="manual">ออโต้บางส่วน — ยังมีสกิลของใบนี้อีก ' + c.miss + ' ข้อที่ไม่ทำงานอัตโนมัติเต็มรูปแบบ' + (c.asst ? ' (ในนั้น ' + c.asst + ' ข้อเป็นกึ่งออโต้: เกมเตือนจังหวะและหักคอสต์ให้ เอฟเฟกต์ทำเอง)' : '') + ' ข้อที่เหลือทำเองได้ด้วยปุ่ม <b>ทำเอง</b> · ' + src + '</p>' + un;
  if (c.beta && c.wiki) return t + wb + '<p class="betan">ออโต้ β (จาก wiki) — ใบนี้ไม่มีในรายการภาษาอังกฤษทางการ ระบบอ่านสกิลจากคำแปลใน wiki จึงมีโอกาสคลาดเคลื่อนมากกว่าใบอื่น ถ้าทำงานไม่ตรงกับการ์ดจริง ใช้ ทำเอง แก้ได้ · ' + src + '</p>' + un;
  if (c.beta) return t + wb + '<p class="betan">ออโต้ β — ระบบอ่านสกิลใบนี้จากข้อความการ์ดเอง ยังไม่ได้ตรวจด้วยมือ ถ้าทำงานไม่ตรงกับการ์ดจริง ใช้ ทำเอง แก้ได้ · ' + src + '</p>' + un;
  return t + wb + un;
}
/* where the card's real wording can be read: the official card page (Japanese list for this pool) and the wiki page (English) */
function wikiTitle(c) { return c.wt || (c.jonly || c.unofficial || c.type === 'token' || (c.ticket && !c.official) ? '' : c.name); }
function wikiLink(c) { const w = wikiTitle(c); return w ? '<a href="https://cardfight.fandom.com/wiki/' + encodeURIComponent(w.replace(/ /g, '_')).replace(/%2C/g, ',').replace(/%3A/g, ':') + '" target="_blank" rel="noopener">wiki (อังกฤษ) ↗</a>' : ''; }
function cardLinks(c) { if (c.ticket && !c.official) return 'ทิกเก็ตการ์ด — ได้มาจากสกิลของการ์ดใบอื่น ไม่มีหน้าการ์ดของตัวเอง'; const w = wikiLink(c); return 'อ่านข้อความการ์ด: ' + officialLink(c, 'เว็บทางการ') + (w ? ' · ' + w : ''); }
/* Local copy only: the card's wording is shown straight from the wiki page (English), fetched when the card is looked at — like the pictures, it is never stored in the game.
   Anything the page needs is read through the wiki's public API; a failed lookup simply leaves the box out. */
const WTXT = {}; let wTimer = 0;
function wikiOn() { return !!LOCAL && store.get('vg.wikiText') !== false; }
function wikiBox(c) { const w = wikiTitle(c); return wikiOn() && w ? '<div class="wtext" data-wt="' + esc(w) + '"></div>' : ''; }
function wikiPlain(src, title) {
  let s = String(src || '');
  s = s.replace(/<tabber>([\s\S]*?)<\/tabber>/gi, (m, body) => { const tabs = body.split('|-|').map(t => { const e = /^\s*([^=\n]{1,30})=([\s\S]*)$/.exec(t); return e ? [e[1].trim().toLowerCase(), e[2]] : ['', t]; }); return (tabs.find(t => /^(japanese|jp|ja)/.test(t[0])) || tabs[0])[1]; });
  s = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[\s\S]*?(?:<\/ref>|\/>)/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/'''?/g, '').replace(/^-{4,}\s*$/gm, '');
  for (let g = 0; g < 80; g++) { const m = /\{\{([^{}]*)\}\}/.exec(s); if (!m) break; const parts = m[1].split('|'); const n = parts[0].trim().toLowerCase(); const a = parts.slice(1).filter(x => !/^\s*[A-Za-z0-9]+\s*=/.test(x)); const k = {}; for (const x of parts.slice(1)) { const e = /^\s*([A-Za-z0-9]+)\s*=([\s\S]*)$/.exec(x); if (e) k[e[1]] = e[2]; }
    const r = n === 'pagename' ? title : n === 'once' ? '[1/Turn]' : n === 'cost' ? '[COST][' + (a[0] || '').trim() + ']' : /^(redtext|dlink|addedability)$/.test(n) ? (a[a.length - 1] || '') : /^(divineskill|uniqueskill)$/.test(n) ? '[' + parts[0].trim() + '] ' + (k.ab || '') : n === 'reskin' ? 'Regarded as "' + (a.filter(x => !/^(NoAlso|Also)$/i.test(x.trim()))[0] || '').trim() + '".' : /^(od|xod|du|glitter)$/.test(n) ? '[' + parts[0].trim() + '] ' + (k.N || '') : '[' + parts[0].trim() + (a.length ? ': ' + a.join(', ') : '') + ']';
    s = s.slice(0, m.index) + r + s.slice(m.index + m[0].length); }
  return s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').split('\n').map(x => x.trim()).filter(Boolean);
}
function pumpWiki() {
  clearTimeout(wTimer); wTimer = setTimeout(async () => {
    const els = [...document.querySelectorAll('.wtext[data-wt]:not([data-done])')]; if (!els.length) return;
    const fill = () => { for (const el of els) { const v = WTXT[el.dataset.wt]; if (v === undefined) continue; el.dataset.done = '1'; el.innerHTML = v && v.length ? '<b>ข้อความการ์ด (อังกฤษ) — โหลดสดจาก Cardfight!! Vanguard Wiki</b>' + v.map(x => '<p>' + esc(x) + '</p>').join('') : ''; } };
    const need = [...new Set(els.map(e => e.dataset.wt).filter(t => WTXT[t] === undefined))].slice(0, 20);
    if (need.length) {
      try {
        const r = await fetch('https://cardfight.fandom.com/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&origin=*&titles=' + encodeURIComponent(need.join('|')), { credentials: 'omit' });
        const j = await r.json(); const back = {}; for (const x of ((j.query || {}).normalized || []).concat((j.query || {}).redirects || [])) back[x.to] = back[x.to] || x.from;
        for (const p of Object.values((j.query || {}).pages || {})) { const t = p.revisions ? p.revisions[0].slots.main['*'] : ''; const m = /\n\|\s*effect\s*=[ \t]*([^\n]*(?:\n(?!\||\}\})[^\n]*)*)/i.exec(t); const lines = m ? wikiPlain(m[1], p.title) : []; WTXT[p.title] = lines; let k = p.title; for (let g = 0; g < 3 && back[k]; g++) { k = back[k]; WTXT[k] = lines; } }
      } catch (e) { /* offline or blocked: no box */ }
      for (const t of need) if (WTXT[t] === undefined) WTXT[t] = [];
    }
    fill(); if (document.querySelector('.wtext[data-wt]:not([data-done])')) pumpWiki();
  }, 120);
}

function tagOf(c) { return c.auto ? (c.semi ? ' <span class="tags">กึ่งออโต้</span>' : c.partial ? ' <span class="tagp">ออโต้บางส่วน</span>' : c.beta ? ' <span class="tagb">ออโต้ β</span>' : '') : ' <span class="tagm">ยังไม่ออโต้</span>'; }
/* file name the official site uses for a card's picture, e.g. D-BT04/048EN → dbt04_048 */
function fileHint(c) { if (c.jimg) return c.jimg.split('/').pop(); return String(c.official || c.no).toLowerCase().replace(/-/g, '').replace(/\//g, '_').replace(/en(-[a-z0-9]+)?$/, '$1'); }
function deckViewer(id, tab) {
  const d = VG.DECKS[id]; if (!d) return; const errs = VG.checkDeck(d); S.viewDeck = { id, tab: tab || 'cards' };
  const all = d.ride.map(no => [no, 1]).concat(d.main.map(e => [e.no, e.n]), (d.g || []).map(e => [e.no, e.n || 1]));
  const uniq = []; const seen = {}; for (const [no] of all) { const k = C[no].name; if (!seen[k]) { seen[k] = 1; uniq.push(no); } }
  const have = uniq.filter(no => imgFor(C[no])).length;
  let body;
  if (tab === 'img') {
    body = '<p class="note">เกมไม่ได้ฝังรูปการ์ดจริงไว้ แต่ใช้รูปที่คุณมีในเครื่องได้ เปิดหน้าการ์ดทางการจากลิงก์ด้านล่าง บันทึกรูปลงเครื่อง แล้วเลือกไฟล์หรือทั้งโฟลเดอร์ เกมจับคู่จาก<b>ชื่อไฟล์</b> รูปเก็บในเครื่องนี้เท่านั้น</p>'
      + '<div class="row"><label class="btn pri" for="imgIn">เลือกไฟล์รูป…</label><label class="btn" for="imgDir">เลือกทั้งโฟลเดอร์…</label><span class="note">มีรูปแล้ว <b>' + have + '</b> / ' + uniq.length + ' ชนิดในเด็คนี้</span></div>'
      + '<div class="ilist">' + uniq.map(no => { const c = C[no]; const ok = !!imgFor(c); return '<div class="irow' + (ok ? ' ok' : '') + '"><div class="ith">' + staticCard(no, true) + '</div><div><div class="nm">' + esc(dn(c)) + '</div><div class="mt">' + (ok ? 'มีรูปแล้ว' : 'ยังไม่มีรูป ตั้งชื่อไฟล์ว่า <b>' + esc(fileHint(c)) + '</b> (.png .jpg .webp)') + '</div><div class="mt">' + officialLink(c, 'เปิดหน้าการ์ดทางการเพื่อบันทึกรูป') + '</div></div></div>'; }).join('') + '</div>';
  } else {
    const row = (no, n) => { const c = C[no]; return '<div class="drow"><span class="q">' + n + '×</span><div><div class="nm">' + esc(dn(c)) + tagOf(c) + '</div><div class="mt">' + (dj(c) ? [esc(dj(c))] : []).concat(statLine(c).split(' · '), esc(dno(c))).map(x => '<span>' + x + '</span>').join('') + '</div>' + cardNote(c) + '</div></div>'; };
    const groups = [['ไรด์เด็ค', d.ride.map(no => [no, 1])]];
    const main = d.main.map(e => [e.no, e.n]);
    for (const g of [4, 3, 2, 1, 0]) groups.push(['เกรด ' + g, main.filter(([no]) => C[no].type === 'unit' && !C[no].trigger && C[no].grade === g)]);
    groups.push(['ทริกเกอร์', main.filter(([no]) => C[no].trigger)]);
    groups.push(['ออเดอร์', main.filter(([no]) => C[no].type === 'order')]);
    if ((d.g || []).length) groups.push(['G โซน', d.g.map(e => [e.no, e.n || 1])]);
    body = '<div class="dlist">' + groups.filter(g => g[1].length).map(g => '<h3>' + g[0] + '</h3>' + g[1].map(([no, n]) => row(no, n)).join('')).join('') + '</div>';
  }
  const m = $('#picker');
  m.innerHTML = '<div class="mbox"><h2>' + esc(d.name) + '</h2><p class="msub">' + (errs.length ? '<b>' + esc(errs.join(' / ')) + '</b>' : 'ผ่านกฎสร้างเด็ค D Standard') + '</p>'
    + '<div class="mtabs"><button type="button" data-dv="cards" aria-pressed="' + (tab !== 'img') + '">การ์ดและสกิล</button><button type="button" data-dv="img" aria-pressed="' + (tab === 'img') + '">รูปการ์ด ' + have + '/' + uniq.length + '</button></div>'
    + '<div class="mscroll">' + body + '</div><div class="mfoot"><button type="button" class="btn pri" data-close="1">ปิด</button></div></div>';
  m.hidden = false; peek(false);
}
function statLine(c) {
  const a = [];
  if (c.type === 'order') a.push((c.orderKind === 'set' ? 'เซ็ตออเดอร์' : 'ออเดอร์') + ' เกรด ' + c.grade);
  else if (c.type === 'crest') a.push('ไรด์เด็คเครสต์');
  else { a.push('เกรด ' + c.grade, 'พลัง ' + c.power); if (c.shield != null) a.push('ชิลด์ ' + c.shield); }
  if (c.race) a.push(c.race); if (c.worlds) a.push(c.worlds.map(VG.worldName).join(' / '));
  if (c.trigger) a.push(VG.TRIG_TH[c.trigger]);
  return esc(a.join(' · '));
}
function fmtText(t) { return esc(t).replace(/^((?:AUTO|ACT|CONT)[^:]*:|[^:]{2,26}:)/, '<b>$1</b>'); }

/* ================= layout ================= */
const rad = d => d * Math.PI / 180;
/* board point (bx, by) lifted `h` above the board → position in stage space (x, y, z) */
function b3(L, bx, by, h) { const t = L.BH - by; const c = Math.cos(rad(L.th)), s = Math.sin(rad(L.th)); h = h || 0; return [L.cx - L.BW / 2 + bx, L.hy - t * c - h * s, -t * s + h * c]; }
/* where a stage-space point lands on the screen, and how much the camera shrinks it there */
function prj(L, q) { const k = L.D / (L.D - q[2]); return [L.cx + (q[0] - L.cx) * k, L.oy + (q[1] - L.oy) * k, k]; }
function bscr(bx, by, h) { const L = LAY[S.lay]; return prj(L, b3(L, bx, by, h)); }
/* the far player's side is the point mirror of the near player's through the middle of the board */
function mirB(p, xy) { const L = LAY[S.lay]; return p === S.viewer ? [xy[0], xy[1]] : [L.BW - xy[0], L.BH - xy[1]]; }
function scrOf(p, xy, h) { const b = mirB(p, xy); return bscr(b[0], b[1], h); }
/* zones the approved field has no slot for: small frames at the left edge, given out in the order they are first used, so nothing empty is ever shown */
const SMALL = ['gauge', 'gzone', 'removed', 'prison', 'memory', 'mbox']; const SMALL_AT = [[96, 1085], [36, 1085], [96, 1010], [36, 1010], [96, 935], [36, 935]];
const SMALL_NAME = { gauge: 'GAUGE', gzone: 'G ZONE', removed: 'REMOVED', prison: 'PRISON', memory: 'MEMORY', mbox: 'M. BOX' };
function zoneAt(L, p, z) { if (L[z]) return L[z]; const i = (S.slot[p] || {})[z]; const a = SMALL_AT[i == null ? 0 : i]; return [a[0], a[1], 0.42]; }
function smallSlots(sn) { let nw = false; for (const p of [0, 1]) for (const z of SMALL) if ((sn.players[p][z] || []).length && S.slot[p][z] == null) { S.slot[p][z] = Object.keys(S.slot[p]).length; nw = true; } return nw; }
/* pages are drawn on 1600 × 900 and scaled as a whole; a tall narrow window keeps the read page readable instead */
function pageFit() {
  const w = innerWidth, h = innerHeight; const k = Math.min(w / 1600, h / 900); const d = document.documentElement; d.style.setProperty('--pk', k.toFixed(4)); d.classList.toggle('tall', w / h < 0.92);
  if (w / h < 0.92) { const c = document.getElementById('cardwin'); if (c) c.style.setProperty('--pk', 1); } else { const c = document.getElementById('cardwin'); if (c) c.style.removeProperty('--pk'); }
}
function fit() {
  const w = $('#wrap'); if (!w.clientWidth) return;
  const lay = w.clientWidth / w.clientHeight < 0.92 ? 'port' : 'land';
  const L = LAY[lay]; const k = Math.min(w.clientWidth / L.W, w.clientHeight / L.H); const st = $('#stage');
  // the stage keeps its shape in the middle of the window; --ex / --ey say how far the window goes on beyond it, so the field and the corner panels reach the real edges
  S.k = k; S.ex = Math.max(0, (w.clientWidth / k - L.W) / 2); S.ey = Math.max(0, (w.clientHeight / k - L.H) / 2);
  st.style.width = L.W + 'px'; st.style.height = L.H + 'px'; st.style.setProperty('--ex', S.ex.toFixed(1) + 'px'); st.style.setProperty('--ey', S.ey.toFixed(1) + 'px');
  st.style.transform = 'translate(' + (S.ex * k).toFixed(1) + 'px,' + (S.ey * k).toFixed(1) + 'px) scale(' + k.toFixed(5) + ')'; st.className = 'stage-' + lay;
  const changed = S.lay !== lay; S.lay = lay;
  const sc = $('#scene'); sc.style.perspective = L.D + 'px'; sc.style.perspectiveOrigin = L.cx + 'px ' + L.oy + 'px';
  const pn = $('#plane'); pn.style.left = (L.cx - L.BW / 2) + 'px'; pn.style.top = (L.hy - L.BH) + 'px'; pn.style.width = L.BW + 'px'; pn.style.height = L.BH + 'px'; pn.style.transform = 'rotateX(' + L.th + 'deg)';
  FXC.size(L);
  if (S.snap) { buildZones(); S.jump = true; render(); S.jump = false; }
}
/* ---- the field: one picture per colour, plus the loose outer pieces of the circles, which turn very slowly ---- */
function matColor() { const c = document.body.dataset.mat; return VGKit.FIELD[c] ? c : 'green'; }
function wantMat() {
  if (store.get('vg.matnat') === true) { const d = VG.DECKS[S.meta ? S.meta.decks[S.seat || 0] : S.decks[0]]; const n = d && VG.inspectDeck(d).nation; const k = Object.keys(VGKit.NATION_FIELD).find(x => n && String(n).includes(x)); if (k) return VGKit.NATION_FIELD[k]; }
  const c = store.get('vg.matc'); return VGKit.FIELD[c] ? c : 'green';
}
function applyMat() { const c = wantMat(); if (document.body.dataset.mat !== c) { document.body.dataset.mat = c; if (S.game && S.snap && S.lay) { buildZones(); render(); } } matButtons(); }
function setMatColor(c) { if (!VGKit.FIELD[c]) return; store.set('vg.matc', c); store.set('vg.matnat', false); applyMat(); }
function matButtons() {
  for (const box of document.querySelectorAll('.mats')) {
    if (!box.children.length) box.innerHTML = Object.entries(VGKit.FIELD).map(([k, f]) => '<button type="button" data-matc="' + k + '" aria-pressed="false"><span>' + f.n + '</span></button>').join('');
    for (const b of box.children) { b.setAttribute('aria-pressed', String(b.dataset.matc === matColor())); if (box.offsetParent !== null && !b.style.backgroundImage) { b.style.backgroundImage = 'url("' + VGKit.art('field/' + b.dataset.matc) + '")'; } }
  }
  const n = $('#matNat'); if (n) n.checked = store.get('vg.matnat') === true; Opts.view();
}
/* The living field: the hexagons of the field picture light up in turn, a soft wave from the middle outwards. The light is drawn once per colour on a few small pictures;
   about 30 times a second they are mixed into one small canvas that lies over the field, so the screen has a single extra layer.
   The places are those of the picture itself (hexagons of 62, first one at -820, -420, picture 2320 x 1440 from -480, -180). */
const Glow = {
  N: 6, SEC: 6.5, Q: 0.4, made: {}, cv: null, raf: 0, last: 0, hit: 0,
  layers(c) {
    if (this.made[c]) return this.made[c]; const q = this.Q, r = 62, dx = r * Math.sqrt(3), rnd = VGKit.rnd(23), col = VGKit.FIELD_LIGHT[c];
    const L = Array.from({ length: this.N }, () => { const v = document.createElement('canvas'); v.width = 2320 * q; v.height = 1440 * q; const x = v.getContext('2d'); x.scale(q, q); x.fillStyle = x.strokeStyle = x.shadowColor = col; return x; });
    for (let j = 0, y = -420; y < 1482; j++, y += r * 1.5) for (let x = -820 + (j % 2 ? dx / 2 : 0); x < 2287; x += dx) {
      const a = rnd(), far = rnd(); if (a < .3) continue; const d = Math.hypot(x - 680, (y - 534) * 1.25) + far * 90; const k = L[Math.floor(d / 110) % this.N]; const p = new Path2D(VGKit.hex(x + 480, y + 180, r * .86));
      k.globalAlpha = .1 + .22 * a; k.shadowBlur = 0; k.fill(p); k.globalAlpha = .35 + .5 * a; k.lineWidth = 3; k.shadowBlur = 14 * q; k.stroke(p);
    }
    return this.made[c] = L.map(x => x.canvas);
  },
  still() { return lowMotion() || document.body.classList.contains('still-field'); },
  put(pic) { const v = this.cv || (this.cv = document.createElement('canvas')); v.className = 'hexl'; v.setAttribute('aria-hidden', 'true'); if (!v.width || v.width !== 2320 * this.Q) { v.width = 2320 * this.Q; v.height = 1440 * this.Q; } v.style.cssText = pic.style.cssText; pic.after(v); this.draw(performance.now()); this.wake(); },
  wake() { if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); },
  tick(t) { this.raf = 0; if (!this.cv.isConnected || $('#table').hidden) return; if (t - this.last > 30) { this.last = t; this.draw(performance.now()); } this.wake(); },
  draw(now) {
    const c = this.cv.getContext('2d'); c.clearRect(0, 0, this.cv.width, this.cv.height); if (this.still()) return; const T = now / 1000 / this.SEC, h = (now - this.hit) * S.speed / 1000;
    this.layers(matColor()).forEach((v, i) => { const u = (T - i / this.N + 1) % 1; let a = u < .56 ? .85 * Math.sin(u / .56 * Math.PI) ** 2 : 0; const w = (h - i * .09) / .7; if (w > 0 && w < 1) a = Math.max(a, Math.sin(Math.sqrt(w) * Math.PI)); if (a > .01) { c.globalAlpha = a; c.drawImage(v, 0, 0); } });
  },
  /* one quick bright wave: a new turn, a hit */
  surge() { if (S.speed < 6) this.hit = performance.now(); },
};
function buildZones() {
  const L = LAY[S.lay]; const K = L.bk; let h = '';
  const F = VGKit.FIELD[matColor()]; h += '<img class="fieldpic" alt="" src="' + VGKit.art('field/' + matColor()) + '" style="' + (K ? 'left:-545px;top:-204px;width:2634px;height:1635px' : 'left:' + (-L.BW * 0.9) + 'px;top:' + (-L.BH * 0.3) + 'px;width:' + L.BW * 2.8 + 'px;height:' + L.BH * 1.6 + 'px') + '">';
  // the owner's own picture: one per half
  h += '<i class="mown far" style="left:0;top:0;width:' + L.BW + 'px;height:' + L.BH / 2 + 'px"></i><i class="mown near" style="left:0;top:' + L.BH / 2 + 'px;width:' + L.BW + 'px;height:' + L.BH / 2 + 'px"></i>';
  if (K) {
    const ring = (x, y, R, c, i) => { const w = R * 2 * K; return '<img class="cring' + (i % 2 ? ' r' : '') + (R > 80 ? ' v' : '') + '" alt="" src="' + VGKit.circleRing(c, R) + '" style="left:' + (x - w / 2).toFixed(1) + 'px;top:' + (y - w / 2).toFixed(1) + 'px;width:' + w.toFixed(1) + 'px">'; };
    for (const near of [false, true]) Object.entries(L.circles).forEach(([k, xy], i) => { if (k === 'V2') return; const q = near ? xy : [L.BW - xy[0], L.BH - xy[1]]; h += ring(q[0], q[1], k === 'V' ? 90 : 76, near ? F.r : F.far, i); });
    h += ring(L.BW / 2, L.gc.y, 62, '#7f86ff', 0);
  }
  const box = (cls, x, y, w, hh, attr, inner) => '<div class="zone ' + cls + '" style="left:' + (x - w / 2) + 'px;top:' + (y - hh / 2) + 'px;width:' + w + 'px;height:' + hh + 'px" ' + (attr || '') + '>' + (inner || '') + '</div>';
  h += box('gcband', L.BW / 2, L.gc.y, L.gc.w, L.gc.h, '', '');
  for (const p of [0, 1]) {
    const o = p === S.viewer ? '' : ' opp'; const at = 'data-p="' + p + '"';
    for (const k in L.circles) { if (k === 'V2') continue; const [x, y] = mirB(p, L.circles[k]); const d = k === 'V' && L.cdv ? L.cdv : L.cd; h += box('circle' + (k === 'V' ? ' vc' : '') + o, x, y, d, d, at + ' data-k="' + k + '"', ''); }
    for (const [z, lb] of [['deck', 'เด็ค'], ['drop', 'ดรอปโซน'], ['ride', 'ไรด์เด็ค'], ['bind', 'ไบนด์โซน']].concat(SMALL.map(z => [z, SMALL_NAME[z]]))) {
      const sm = SMALL.includes(z); if (sm && K && S.slot[p][z] == null) continue;
      const Z = zoneAt(L, p, z); const [x, y] = mirB(p, Z); const s = Z[2]; const m = sm ? 10 : 13;
      h += box('pile' + (sm ? ' sm' : '') + o, x, y, 100 * s + m, 145.7 * s + m, at + ' data-z="' + z + '" id="zn-' + p + '-' + z + '" title="' + lb + '"', '');
    }
    { const O = L.order; const B = O.box || [O.x + O.step * 2, O.y, 100 * O.s + O.step * 4 + 12, 145.7 * O.s + 12]; const [x, y] = mirB(p, B); h += box('pile' + o, x, y, B[2], B[3], at + ' data-z="order" id="zn-' + p + '-order" title="ออเดอร์โซน"', ''); }
    { const D = L.damage; const B = D.box || [D.x, D.y + D.step * 2.5, 145.7 * D.s + 14, D.step * 5 + 100 * D.s + 14]; const [x, y] = mirB(p, B); h += box('pile dmg' + o, x, y, B[2], B[3], at + ' data-z="damage" title="ดาเมจโซน"', ''); }
  }
  $('#zones').innerHTML = h; if (K) Glow.put($('#zones .fieldpic'));
  $('#plates').innerHTML = [0, 1].map(p => '<div class="plate co ' + (p === S.viewer ? 'bl me' : 'tr opp') + '" id="pl-' + p + '"></div>').join('');
  for (const k in S.tags) { S.tags[k].remove(); delete S.tags[k]; }
  $('#tags').innerHTML = ''; S.atkKey = null;
}
function placements(sn) {
  const L = LAY[S.lay]; const land = !!L.bk; const out = {};
  const B = (p, xy, o) => { const b = mirB(p, xy); const r = (o.r || 0) + (land && p !== S.viewer ? 180 : 0); return Object.assign({ flat: true, bx: b[0], by: b[1], h: 1 }, o, { r }); };
  const vs = L.vs || L.cs;
  for (const p of [0, 1]) {
    const P = sn.players[p]; const mine = p === S.viewer;
    for (const k in P.circles) { const iid = P.circles[k]; if (!iid) continue; out[iid] = B(p, L.circles[k], { s: k === 'V' ? vs : L.cs, h: 3, z: 110 }); }
    P.soul.forEach((iid, i) => { out[iid] = B(p, [L.circles.V[0], L.circles.V[1]], { s: vs, h: 1, z: 60 + i, soul: true, under: true }); });
    const n = P.hand.length;
    if (land) {   // our hand: bottom centre, sunk by half until it is time to choose from it; the opponent's cards wait beyond the far edge (their number is on the plate)
      if (mine) { const H = L.hand; const x0 = S.plateR || 668, x1 = 1134 + S.ex; const room = x1 - x0 - 110; const step = n > 1 ? Math.min(92, room / (n - 1)) : 0; const c = (x0 + x1) / 2; const sx = n > 1 && step * (n - 1) < 368 ? c - step * (n - 1) / 2 : x0 + 55; const y = (S.handUp ? H.up : H.y) + S.ey;
        P.hand.forEach((iid, i) => { out[iid] = { x: sx + step * i, y, s: H.s, r: 0, z: 300 + i }; }); }
      else P.hand.forEach((iid, i) => { out[iid] = { x: 800 + (i - (n - 1) / 2) * 60, y: -130 - S.ey, s: 0.8, r: 180, z: 300 + i }; });
    } else {
      const H = mine ? L.hand : L.oppHand; const cw = 100 * H.s; const sg = mine ? 1 : -1; const step = n > 1 ? Math.min(cw * 0.86, (H.w - cw) / (n - 1)) : 0; const x0 = H.x - step * (n - 1) / 2;
      P.hand.forEach((iid, i) => { const u = n > 1 ? (i - (n - 1) / 2) / Math.max(n - 1, 5) : 0; out[iid] = { x: x0 + step * i, y: H.y + sg * u * u * (H.arc || 60) * H.s, s: H.s, r: sg * u * 18, z: 300 + i }; });
    }
    P.deck.forEach((iid, i) => { const k = Math.min(i, 3); out[iid] = B(p, [L.deck[0] + (mine ? 1 : -1) * k * 1.6, L.deck[1] + (mine ? 1 : -1) * k * 2.2], { s: L.deck[2], h: 4 - k, z: 90 - Math.min(i, 60), under: i > 3, edge: i > 0 && i < 4, pile: 'deck' }); });
    (P.heart || []).forEach((iid, i) => { const V = L.circles.V; out[iid] = B(p, [V[0] + 26 + i * 8, V[1] - 22], { s: 0.9, h: 0.5, z: 1 }); });   // the heart lies under the strode G unit
    for (const z of ['drop', 'bind'].concat(SMALL)) { const Z = P[z] || []; Z.forEach((iid, i) => { const top = Z.length - 1 - i; out[iid] = B(p, zoneAt(L, p, z), { s: zoneAt(L, p, z)[2], h: top ? 1 : 2, z: 10 + Math.min(i, 80), under: top > 1, pile: z }); }); }
    { const m = P.ride.length; P.ride.forEach((iid, i) => { out[iid] = B(p, [L.ride[0], L.ride[1]], { s: L.ride[2], h: 1 + (m - 1 - i) * 0.4, z: 40 - i, under: i > 1 && i < m - 1, pile: 'ride' }); }); }
    P.crest.forEach((iid, i) => { out[iid] = B(p, [L.crest[0] + i * 6, L.crest[1]], { s: L.crest[2], h: 1 + i * 0.4, z: 5 }); });
    (P.music || []).forEach((iid, i) => { const C0 = L.circles.BC; out[iid] = B(p, [C0[0] + 40 + i * 30, C0[1] - 34], { s: 0.46, h: 5, z: 62 + i }); });   // a played Music lies on the back row center circle
    (P.arms || []).forEach((iid, i) => { const V = L.circles.V; out[iid] = B(p, [V[0] - 66 + i * 132, V[1] + 52], { s: 0.4, h: 5, z: 60 + i }); });   // armed cards lie at the foot of the vanguard circle
    { const O = L.order; const m = P.order.length; const st = Math.min(O.step, 100 / Math.max(1, m - 1)); P.order.forEach((iid, i) => { out[iid] = B(p, [O.x + st * i, O.y], { s: O.s, h: 1 + i * 0.4, z: 20 + i }); }); }
    { const D = L.damage; const m = P.damage.length; const st = land ? Math.min(D.step, 66 / Math.max(1, m - 1)) : D.step; P.damage.forEach((iid, i) => { out[iid] = B(p, [D.x, D.y + st * (land ? i : Math.min(i, 5))], { s: D.s, r: 90, h: 1 + i * 0.4, z: 20 + i }); }); }
    { const G = L.gc; const m = P.GC.length; P.GC.forEach((iid, i) => { out[iid] = { flat: true, bx: L.BW / 2 + (i - (m - 1) / 2) * Math.min(G.step, G.w / Math.max(m, 1)), by: G.y, h: 6 + i * 0.4, s: G.s, z: 400 + i, r: land && !mine ? 180 : 0 }; }); }
    P.trigger.forEach(iid => { out[iid] = land ? B(p, TZONE, { s: TZONE[2], r: 90, h: 4, z: 450 }) : { x: L.trigger[0], y: L.trigger[1], s: L.trigger[2], z: 800 }; });
    // originalDress cards lie under their unit, fanned out a little so they can be seen and clicked
    { const seen = {}; (P.dress || []).forEach(iid => { const h = sn.cards[iid] && sn.cards[iid].host; const hp = out[h]; if (!hp) return; const k = seen[h] = (seen[h] || 0) + 1; out[iid] = hp.flat ? Object.assign({}, hp, { bx: hp.bx + 6 * k, by: hp.by + 5 * k, h: Math.max(0.6, hp.h - 0.5 * k), z: hp.z - k, host: h }) : Object.assign({}, hp, { x: hp.x + 6 * k, y: hp.y + 5 * k, z: hp.z - k, host: h }); }); }
  }
  for (const k in out) { const p = out[k]; if (p.flat) { const q = b3(L, p.bx, p.by, p.h); const s = prj(L, q); p.q = q; p.x = s[0]; p.y = s[1]; p.k = s[2]; } else p.k = 1; }
  return out;
}
/* ---- cards in motion ----
   A pose is a place in stage space plus tilt, turn and size. Every pose writes the same list of transform functions, so a card can travel from the hand (upright) to the board (lying flat) without a jump. */
const poseOf = (L, p) => (p.flat ? { x: p.q[0], y: p.q[1], z: p.q[2], rx: L.th, r: p.r || 0, s: p.s } : { x: p.x, y: p.y, z: 0, rx: 0, r: p.r || 0, s: p.s });
const tfOf = q => 'translate3d(' + q.x.toFixed(2) + 'px,' + q.y.toFixed(2) + 'px,' + q.z.toFixed(2) + 'px) rotateX(' + q.rx.toFixed(2) + 'deg) rotateZ(' + q.r.toFixed(2) + 'deg) scale(' + q.s.toFixed(4) + ')';
const mix = (a, b, k) => a + (b - a) * k; const lowMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.body.classList.contains('fx-off');
function poseNow(el) { const j = el._j; if (!j) return el._q; const u = (performance.now() - j.t0) / j.ms; return u >= 1 ? el._q : j.at(Math.max(0, u)); }
/* how: 0 = at once, 1 = a short slide, 2 = a journey in an arc; ghost = leaves four fading traces */
function glide(el, to, how, ghost) {
  const key = tfOf(to); if (el._k === key) return 0;
  const from = how ? poseNow(el) : null; if (el._j) { el._j.an.cancel(); el._j = null; }
  el._q = to; el._k = key; el.style.transform = key; if (!from) return 0;
  const M = VGKit.M; const d = Math.hypot(from.x - to.x, from.y - to.y); let at, ms, fr;
  if (how === 3) {   // the checked card: up towards the camera with its back to us, over, and down into the check zone
    ms = Check.FLY / S.speed; at = u => { const k = M.easeInOut(u), w = Math.sin(Math.PI * Math.min(1, u * 1.08)); return { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) - 26 * w, z: mix(from.z, to.z, k) + 150 * w, rx: mix(from.rx, to.rx, k) - 26 * w, r: mix(from.r, to.r, k), s: mix(from.s, to.s, k) * (1 + .22 * w) }; };
    el._j = { at, ms, t0: performance.now(), an: el.animate(M.frames(1, 24, u => ({ transform: tfOf(at(u)) })), { duration: ms }) };
    if (!lowMotion()) { el.dataset.fb = 1; setTimeout(() => { delete el.dataset.fb; }, ms * .55); el.firstChild.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: .25 }, { transform: 'rotateY(90deg)', offset: .55 }, { transform: 'rotateY(0deg)', offset: .9 }, { transform: 'rotateY(0deg)' }], { duration: ms }); }
  } else if (how === 2 && d > 60) {
    ms = (ghost ? 650 : 460) / S.speed; const P = [from.x, from.y], Q = [to.x, to.y];
    at = u => { const f = M.fly(P, Q, u); return { x: f.x, y: f.y, z: mix(from.z, to.z, f.k), rx: mix(from.rx, to.rx, f.k), r: mix(from.r, to.r, f.k) + f.rot, s: mix(from.s, to.s, f.k) * f.scale }; };
    fr = M.frames(1, 24, u => ({ transform: tfOf(at(u)) }));
    if (ghost && !lowMotion()) for (let i = 4; i >= 1; i--) { const g = el.cloneNode(true); g.removeAttribute('data-iid'); g.className = 'card ghost' + (el.classList.contains('up') ? ' up' : ''); g.style.zIndex = ''; el.parentNode.insertBefore(g, el); g.animate(M.frames(1, 24, u => ({ transform: tfOf(at(u)), opacity: u > 0.96 ? 0 : 0.16 * (5 - i) / 4 })), { duration: ms, delay: i * 0.055 * ms, fill: 'backwards' }).onfinish = () => g.remove(); }
    el._j = { at, ms, t0: performance.now(), an: el.animate(fr, { duration: ms }) };
  } else {
    ms = 260 / Math.min(S.speed, 2.5); at = u => { const k = M.easeOut(u, 3); return { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), z: mix(from.z, to.z, k), rx: mix(from.rx, to.rx, k), r: mix(from.r, to.r, k), s: mix(from.s, to.s, k) }; };
    el._j = { at, ms, t0: performance.now(), an: el.animate([{ transform: tfOf(from) }, { transform: key }], { duration: ms, easing: 'cubic-bezier(.2, .8, .2, 1)' }) };
  }
  const j = el._j; j.an.onfinish = () => { if (el._j === j) el._j = null; }; return ms;
}
function faceVisible(c) {
  const all = S.mode === 'solo';
  switch (c.zone) {
    case 'deck': return false;
    case 'hand': return all || c.owner === S.seat;
    case 'ride': return all || c.owner === S.seat;
    case 'damage': return c.faceup;
    case 'gauge': return c.faceup;
    case 'gzone': return c.faceup; case 'heart': return true; case 'memory': return true; case 'mbox': return c.faceup;
    case 'RC': return !c.locked;
    default: return true;
  }
}

/* ================= rendering ================= */
function canAnswer(d) {
  if (!d || S.busy) return false;
  if (S.mode === 'solo') return true;
  if (S.mode === 'online' && S.sending) return false;
  return d.player === S.seat;
}
function pendingForMe() { const d = S.game && S.game.pending; return d && canAnswer(d) ? d : null; }
function needsPicker(d) {
  if (!['cards', 'mulligan', 'guard'].includes(d.kind)) return false;
  return d.options.some(o => { const c = S.snap.cards[o.iid]; if (!c) return true; if (c.zone === 'hand') return c.owner !== S.viewer; return !(c.zone === 'VC' || c.zone === 'RC' || c.zone === 'GC'); });
}
/* what the open decision lets you do with cards lying in a zone (drop, soul, bind …): ACT skills, orders played from there, calls */
function pileActs(p, z) {
  const d = pendingForMe(); const out = {}; if (!d || !S.snap || (d.kind !== 'main' && d.kind !== 'attack')) return out;
  d.options.forEach((o, i) => { if (o.iid == null || !(o.a === 'act' || o.a === 'order' || o.a === 'call' || o.a === 'varm')) return; const c = S.snap.cards[o.iid]; if (!c || c.zone !== z || c.owner !== p) return;
    const lb = o.a === 'act' ? 'ใช้สกิล: ' + (o.label || 'ACT') : o.a === 'order' ? 'เพลย์ออเดอร์นี้' : o.a === 'varm' ? 'อาร์มให้แวนการ์ด' : 'คอลลง ' + (CIRC_TH[o.circle] || o.circle);
    (out[o.iid] = out[o.iid] || []).push({ i, lb }); });
  return out;
}
function marks() {
  const m = { cards: {}, circles: {}, energy: {} };
  const d = pendingForMe(); if (!d || S.picker) return m;
  const o = d.options;
  if (d.kind === 'main') {
    for (const x of o) {
      if (x.a === 'call' || x.a === 'order' || x.a === 'varm') m.cards[x.iid] = 'can';
      else if (x.a === 'act' && x.iid != null && !m.cards[x.iid]) m.cards[x.iid] = 'can act';
    }
    if (S.src) { m.cards[S.src] = 'can sel'; for (const x of o) if (x.a === 'call' && x.iid === S.src) m.circles[d.player + ':' + x.circle] = true; }
  } else if (d.kind === 'attack') {
    for (const x of o) if (x.a === 'attack') m.cards[x.iid] = 'can';
    if (S.src) { m.cards[S.src] = 'can sel'; for (const x of o) if (x.a === 'attack' && x.iid === S.src) m.cards[x.target] = 'can tgt'; }
  } else if (d.kind === 'ride') { for (const x of o) if (x.iid) m.cards[x.iid] = 'can'; }
  else if (d.kind === 'cards' || d.kind === 'mulligan' || d.kind === 'guard') { o.forEach((x, i) => { m.cards[x.iid] = 'can' + (S.picks.has(i) ? ' sel' : ''); }); }
  else if (d.kind === 'circle') { for (const x of o) m.circles[d.player + ':' + x.circle] = true; }
  if (d.iid && !m.cards[d.iid]) m.cards[d.iid] = 'hl';
  return m;
}
/* is the open question about cards in our hand? then the hand comes up */
function handWanted(sn) {
  const d = pendingForMe(); if (!d || S.picker) return false; if (S.src != null && sn.cards[S.src] && sn.cards[S.src].zone === 'hand') return true;
  return ['mulligan', 'guard', 'cards', 'ride'].includes(d.kind) && d.options.some(o => o.iid != null && sn.cards[o.iid] && sn.cards[o.iid].zone === 'hand' && sn.cards[o.iid].owner === S.viewer);
}
const FIELDZ = { VC: 1, RC: 1, GC: 1 };
function render() {
  const sn = S.snap; if (!sn) return;
  if (LAY[S.lay].bk && smallSlots(sn)) buildZones();
  S.handUp = handWanted(sn); S.plateR = plateRight(sn);
  const L = LAY[S.lay]; const pl = S.pl = placements(sn); const mk = marks(); const cf = $('#cfield'), ch = $('#chand'); const b = sn.battle; const src = S.src;
  $('#cards').classList.toggle('pick', S.handUp); $('#cards').style.setProperty('--lift', S.handUp ? '-16px' : '-55px');
  $('#stage').classList.toggle('fighting', sn.phase === 'battle' || !!b);
  for (const iid in sn.cards) {
    const c = sn.cards[iid]; const p = pl[iid]; if (!p) continue;
    let el = S.els[iid]; const born = !el;
    if (born) { el = document.createElement('div'); el.dataset.iid = iid; el.innerHTML = '<div class="in"><div class="cb"></div>' + faceHTML(C[c.no]) + '</div>'; S.els[iid] = el; }   // new cards (tokens) appear on the spot
    const home = p.flat ? cf : ch; if (el.parentNode !== home) home.appendChild(el);
    const up = faceVisible(c); const onfield = !!FIELDZ[c.zone];
    const moved = el._z !== c.zone || (c.zone === 'RC' && el._pos !== c.pos); const toField = onfield && moved && !born;
    const ms = glide(el, poseOf(L, p), S.jump || born || (p.pile && !moved) ? 0 : moved ? (c.zone === 'trigger' && L.bk ? 3 : 2) : 1, toField && el._z !== 'VC' && L.bk);
    if (toField && ms && c.zone !== 'GC') landing(p, c.owner, ms, c.zone);
    el._z = c.zone; el._pos = c.pos; el.style.zIndex = p.z + (c.locked ? 60 : 0);
    // a unit lies down the moment its attack is ordered: already while "boost?" is being asked, before the engine has turned it
    const q = S.game && S.game.pending; const lies = i => { const u = sn.cards[i]; if (!u || u.locked) return false; return !!u.rest || !!(q && q.kind === 'boost' && q.attacker === +i && !S.game.stat(S.game.cards[i]).atk3); };
    const rest = lies(p.soul ? sn.players[c.owner].circles.V : p.host ? p.host : iid);
    if (!!rest !== !!el._rest) { el._rest = rest; if (onfield && !S.jump && !born) { const back = /^B/.test(c.pos || ''); const M = VGKit.M; el.firstChild.animate(M.frames(0.95, 24, t => { const k = M.rest(t, back); return { transform: 'rotate(' + (rest ? 90 * (1 - k) : 90 * k).toFixed(2) + 'deg)' }; }), { duration: 950 / S.speed }); } }
    let cls = 'card' + (p.flat ? ' flat' : '') + (up ? ' up' : '') + (rest ? ' rest' : '') + (c.locked ? ' locked' : '') + (lying(c.no) ? ' ls' : '') + (c.offw && up ? ' offw' : '') + (onfield && up ? ' onfield' : '') + (c.zone === 'hand' ? ' inhand' : '') + (c.zone === 'gzone' ? ' gz' : '') + (c.zone === 'VC' ? ' vg' : '') + (c.zone === 'trigger' ? ' checking' : '') + (c.owner === S.viewer ? ' mine' : '') + (p.under ? ' under' : '') + (p.edge ? ' edge' : '');
    if (b) cls += b.attacker === +iid ? ' at-f' : b.booster === +iid ? ' at-b' : b.target === +iid ? ' at-t' : '';
    if (mk.cards[iid]) cls += ' ' + mk.cards[iid];
    if (S.asking === +iid) cls += ' asking';
    if (el.className !== cls) el.className = cls;
    if (c.locked) { el.style.setProperty('--ld', -(iid % 7) * 1.3 + 's'); el.style.setProperty('--lr', -((p.r || 0) + (rest ? 90 : 0)) + 'deg'); el.style.setProperty('--ly', p.flat ? roundAt(L, p) : 1); }
    if (!!c.locked !== !!el._lk) { el._lk = !!c.locked; lockFx(el, el._lk, p, S.jump || born); }
  }
  for (const iid in S.els) if (!sn.cards[iid]) { const el = S.els[iid]; el.classList.add('gone'); delete S.els[iid]; setTimeout(() => el.remove(), 320); }
  renderTags(sn, pl); renderPlates(sn); renderSoulBtn(sn);
  document.querySelectorAll('#zones .circle').forEach(e => e.classList.toggle('can', !!mk.circles[e.dataset.p + ':' + e.dataset.k]));
  document.querySelectorAll('#zones .pile[data-z]').forEach(e => e.classList.toggle('can', Object.keys(pileActs(+e.dataset.p, e.dataset.z)).length > 0));
  renderBattle(sn, pl); renderPhase(sn); renderSwaps(); renderPrompt(); renderClash(sn);
}
function fmtP(n) { return n >= 100000000 ? '100M+' : String(n); }
/* power, critical, grade and counters are drawn upright over the tilted board, in the game's own numerals */
/* energy: burning orbs along the edge of the crest box, five to a row, the next row further in; g = 1 our side, -1 the opponent's */
const orbAt = (i, g) => [g * (i % 5 - 2) * 31, g * Math.floor(i / 5) * 30];
const orbImg = (i, g) => { const [x, y] = orbAt(i, g); return '<img alt="" class="eo" style="left:' + (x - 22) + 'px;top:' + (y - 22) + 'px" src="' + VGKit.simg('eorb', '-24 -24 48 48', () => '<defs><radialGradient id="h"><stop offset=".5" stop-color="#ff8a2c" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a18" stop-opacity="0"/></radialGradient><radialGradient id="b"><stop offset="0" stop-color="#ffdca0"/><stop offset=".4" stop-color="#d9732c"/><stop offset=".78" stop-color="#b9561f"/><stop offset="1" stop-color="#ffb35c"/></radialGradient><radialGradient id="c"><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#ffe2b0" stop-opacity="0"/></radialGradient><clipPath id="k"><circle r="14"/></clipPath>'
  + '<filter id="t" x="0" y="0" width="1" height="1"><feTurbulence type="turbulence" baseFrequency=".13" numOctaves="3" seed="21"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .84  0 0 0 0 .55  -7 0 0 0 1.05"/></filter><filter id="d" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".17" numOctaves="3" seed="5"/><feColorMatrix values="0 0 0 0 .32  0 0 0 0 .13  0 0 0 0 .05  0 5 0 0 -2.2"/></filter><filter id="s" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="1.1"/></filter></defs>'
  + '<circle r="23.500" fill="url(#h)"/><circle r="14" fill="url(#b)"/><g clip-path="url(#k)"><rect x="-14" y="-14" width="28" height="28" filter="url(#d)"/><rect x="-14" y="-14" width="28" height="28" filter="url(#t)"/></g><circle r="14" fill="none" stroke="#ffc46a" stroke-width="3" filter="url(#s)"/><circle r="14" fill="none" stroke="#fff3d2" stroke-width="1.200"/><circle r="5.500" fill="url(#c)"/><circle cy="-5.500" r="1.800" fill="url(#c)"/><circle cy="5.500" r="1.800" fill="url(#c)"/>') + '">'; };
function energyHTML(n, g) {
  if (!n) return ''; const m = Math.min(n, 5), w = m * 31 + 44; const x0 = g > 0 ? -2 * 31 - 37 : 2 * 31 + 37 - w;
  const sparks = k => '<img alt="" class="es es' + k + '" style="left:' + x0 + 'px;top:-38px;width:' + w + 'px" src="' + VGKit.simg('esp' + k + m, '0 0 ' + w + ' 76', () => { let a = 11 + k * 7919, h = ''; const q = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < m * 7; i++) { const x = (6 + q() * (w - 12)).toFixed(1), y = (4 + q() * 68).toFixed(1), z = .5 + q() * .8; h += '<circle cx="' + x + '" cy="' + y + '" r="' + (z * 2.4).toFixed(1) + '" fill="#ff9a3c" fill-opacity=".35"/><circle cx="' + x + '" cy="' + y + '" r="' + z.toFixed(1) + '" fill="#fff0c8"/>'; } return h; }) + '">';
  let h = ''; for (let i = 0; i < n; i++) h += orbImg(i, g); return '<div role="img" aria-label="พลังงาน ' + n + '">' + sparks(0) + h + sparks(1) + '</div>';
}
/* gained orbs flare up one after another, spent ones burst */
function energyFx(e, n, g) {
  if (!e) return; const old = e._en; e._en = n; if (old == null || old === n || S.jump || lowMotion()) return; const D = 460 / S.speed;
  if (n > old) e.querySelectorAll('.eo').forEach((o, i) => { if (i >= old) o.animate([{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: D, delay: (i - old) * 80 / S.speed, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  else for (let i = n; i < old; i++) { const t = document.createElement('div'); t.innerHTML = orbImg(i, g); const o = t.firstChild; e.appendChild(o); o.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: D, fill: 'forwards', easing: 'ease-out' }).onfinish = () => o.remove(); }
}
function renderTags(sn, pl) {
  const L = LAY[S.lay]; const box = $('#tags'); const live = {}; const T = VGKit.TT, I = VGKit.I; const K = (L.bk || 0.82) * 0.86;
  const set = (key, x, y, k, html, cls) => {
    let e = S.tags[key]; if (!e) { e = document.createElement('div'); e.dataset.h = ''; box.appendChild(e); S.tags[key] = e; e._n = 1; }
    live[key] = 1; if (e.className !== cls) e.className = cls; const tf = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
    if (e._tf !== tf) { const old = e._tf; e._tf = tf; e.style.transform = tf; if (old && !S.jump) e.animate([{ transform: old }, { transform: tf }], { duration: 260 / Math.min(S.speed, 2.5), easing: 'cubic-bezier(.2,.8,.2,1)' }); else if (e._n && !S.jump) e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: 760 / S.speed }); e._n = 0; }
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; }
  };
  const svg = h => '<svg class="sv" width="10" height="10" aria-hidden="true">' + h + '</svg>'; const b = sn.battle;
  const power = (txt, crit, s, col) => { const w = String(txt).length * s * 0.47; const x0 = -(w - s * 1.5) / 2; return svg('<g transform="translate(' + x0.toFixed(1) + ' ' + (-s * 0.5).toFixed(1) + ')">' + I.crit(-s * 1.62, s * 0.44, s * 0.62) + T(-s * 1.26, s * 0.76, s * 0.72, crit, { f: 'p', i: 0, c: '#ffc81e', w: 7 }) + I.sword(-s * 0.98, s * 0.16, s * 0.56) + T(-s * 0.36, s * 0.8, s, txt, { f: 'p', i: 0, c: col || '#ffe838', w: 8, sp: 0.5 }) + '</g>'); };
  for (const iid in sn.cards) {
    const c = sn.cards[iid]; const p = pl[iid]; if (!p || !p.flat || !FIELDZ[c.zone] || !faceVisible(c)) continue;
    const d = C[c.no]; const me = c.owner === S.viewer; const sg = me ? 1 : -1; const V = c.zone === 'VC';
    if (c.zone === 'GC') { const s = bscr(p.bx, p.by + 62, p.h); set('c' + iid, s[0], s[1], K * s[2], svg(I.shield(-52, -17, 30) + T(-16, 15, 36, fmtP(c.shield), { f: 'p', i: 0, c: '#dff0ff', w: 8 })), 'tg'); continue; }
    let f = ''; if (c.cantAttack) f += '<b class="w">โจมตีไม่ได้</b>'; if (c.cantBeHit) f += '<b class="g">ไม่ถูกโจมตีโดน</b>';
    const pw = b && b.attacker === +iid && b.atk ? b.atk : c.power;   // the attacker shows what it fights with, the booster's power included
    const s = bscr(p.bx, p.by + sg * (V ? 78 : 73), p.h); set('c' + iid, s[0], s[1], K * s[2], power(fmtP(pw), c.crit, V ? 42 : 38, pw < d.power ? '#ff9d8a' : '') + (f ? '<span class="fl">' + f + '</span>' : ''), 'tg');
    const g = bscr(p.bx - sg * 54, p.by + sg * 5, p.h); set('g' + iid, g[0], g[1], K * g[2], svg(I.grade(0, 0, d.grade == null ? '' : c.grade != null ? c.grade : d.grade, me ? '#b01822' : '#1c5fc0', 0.9)), 'tg');
    if (b && b.booster === +iid) { const q = bscr(p.bx, p.by - sg * 92, p.h); set('b' + iid, q[0], q[1], K * q[2], svg(me ? I.boost(0, 0, 1.05) : '<g transform="rotate(180)">' + I.boost(0, 0, 1.05) + '</g>'), 'tg'); }
  }
  /* names and counts of the piles, beside their slot */
  for (const p of [0, 1]) {
    const P = sn.players[p]; const me = p === S.viewer; const num = (key, xy, dx, dy, lb, n, low) => { const q = mirB(p, xy); const s = bscr(q[0] + dx, q[1] + dy, 5); set('n' + p + key, s[0], s[1], K * 1.06 * s[2], svg(T(0, -10, 21, lb, { a: 'middle', w: 5 }) + T(2, 24, 40, n, { a: 'middle', w: 7, c: low ? '#ff8a7a' : '#fff' })), 'tg'); };
    num('deck', L.deck, 42, 44, 'DECK', P.deck.length, P.deck.length <= 5);
    if (!L.bk) { if (P.drop.length) num('drop', L.drop, 30, 30, 'DROP', P.drop.length); continue; }
    if (P.drop.length) num('drop', L.drop, 42, 44, 'DROP', P.drop.length); if (P.bind.length) num('bind', L.bind, 42, 44, 'BIND', P.bind.length); if (P.ride.length) num('ride', L.ride, 42, 44, 'RIDE', P.ride.length);
    const wide = (key, x, y, lb, n) => { const s = bscr(x, y, 5); set('n' + p + key, s[0], s[1], K * 1.06 * s[2], svg(T(-20, 6, 23, lb, { a: 'end', w: 5 }) + T(0, 12, 40, n, { a: 'middle', w: 6 })), 'tg'); };
    if (P.damage.length) { if (me) wide('dmg', 188, 952, 'DAMAGE', P.damage.length); else num('dmg', [L.damage.box[0], L.damage.box[1]], 82, 6, 'DAMAGE', P.damage.length); }
    if (P.order.length) { if (me) wide('ord', 160, 698, 'ORDER', P.order.length); else num('ord', [L.order.box[0], L.order.box[1]], 112, 10, 'ORDER', P.order.length); }
    for (const z of SMALL) { const n = (P[z] || []).length; if (n) num(z, zoneAt(L, p, z), 10, 24, SMALL_NAME[z], n); }
    if (P.crest.length) { const g = me ? 1 : -1, n = P.energy; const q = mirB(p, [L.crestBox[0], L.crestBox[1]]); const s = bscr(q[0], q[1] - g * 40, 5); const key = 'en' + p; set(key, s[0], s[1], K * 1.1 * s[2], energyHTML(n, g), 'tg en'); energyFx(S.tags[key], n, g); }
  }
  // markers lying on circles (Dragontree, Infinity Eyes…): a small plate at the corner of the circle
  if (sn.markers && sn.markers.length) {
    const by = {}; for (const m of sn.markers) { const key = m.p + m.k; (by[key] = by[key] || { p: m.p, k: m.k, n: {} }).n[m.name] = (by[key].n[m.name] || 0) + 1; }
    for (const key in by) { const e = by[key]; const xy = L.circles[e.k]; if (!xy) continue; const q = scrOf(e.p, [xy[0], xy[1] - 78], 6); set('m' + key, q[0], q[1] - 26, Math.max(0.8, q[2]), '<span class="fl">' + Object.entries(e.n).map(([nm, n]) => '<b class="g">' + esc(nm) + (n > 1 ? ' ×' + n : '') + '</b>').join('') + '</span>', 'tg'); }
  }
  for (const k in S.tags) if (!live[k]) { S.tags[k].remove(); delete S.tags[k]; }
}
/* fighter plates in the corners: vanguard picture, deck name, and one bar with damage, deck, hand, soul and whatever else this deck really uses */
function plateCells(sn, p) {
  const P = sn.players[p]; const c = [['DAMAGE', P.damage.length + ' / 6', 192], ['deck', P.deck.length, 112], ['hand', P.hand.length, 112]]; if (p === S.viewer) c.push(['SOUL', P.soul.length, 120]);
  if ((P.gauge || []).length) c.push(['GAUGE', P.gauge.length, 130]); if ((P.gzone || []).length) c.push(['G', P.gzone.length, 90]); return c;
}
function plateRight(sn) { const w = plateCells(sn, S.viewer).reduce((s, c) => s + c[2] + 8, 0); return Math.max(668, 104 + w * 0.92 + 30); }
function plateName(P, p) { const n = String(P.deckName || '').replace(/\s*\(.*\)\s*$/, ''); return S.mode === 'online' ? P.name : S.mode === 'solo' ? P.name + '  ' + n : n || P.name; }
function renderPlates(sn) {
  const T = VGKit.TT, I = VGKit.I;
  for (const p of [0, 1]) {
    const P = sn.players[p]; const e = document.getElementById('pl-' + p); if (!e) continue; const me = p === S.viewer; const c = me ? '#c2183a' : '#565d69', bx = me ? '#6d1a24' : '#2c3036'; const hot = P.damage.length >= 5;
    const cells = plateCells(sn, p); let x = 0, row = '', hits = ''; const total = cells.reduce((s, q) => s + q[2] + 8, -8); const k = me ? 0.92 : 1; const ox = me ? 104 : 1494 - total, oy = me ? 847 : 15;
    for (const [lb, v, w] of cells) {
      row += '<g transform="translate(' + x + ' 0)"><path d="M0 0h' + w + 'v40h' + -w + 'Z" fill="' + bx + '" fill-opacity=".9"/><path d="M0 0h' + w + 'v17h' + -w + 'Z" fill="#fff" fill-opacity=".07"/>'
        + (lb === 'deck' ? '<g transform="translate(26 20) scale(1.15)">' + I.deck() + '</g>' : lb === 'hand' ? '<g transform="translate(28 20) scale(1.1)">' + I.hand() + '</g>' : T(10, 28, 23, lb, { i: 0, w: 4 })) + (lb === 'DAMAGE' ? T(118, 32, 35, v, { w: 4, c: hot ? '#ffb0a4' : '#fff' }) : T(w - 18, 32, 35, v, { w: 4, a: 'end', c: lb === 'deck' && v <= 5 ? '#ffb0a4' : '#fff' })) + '</g>';
      const z = { DAMAGE: 'damage', SOUL: 'soul', GAUGE: 'gauge', G: 'gzone' }[lb]; if (z) hits += '<button type="button" class="hit" data-p="' + p + '" data-z="' + z + '" title="ดูการ์ดในช่องนี้" aria-label="' + ({ damage: 'ดูดาเมจโซน', soul: 'ดูโซล', gauge: 'ดูเกจ', gzone: 'ดู G โซน' }[z]) + '" style="left:' + (ox + x * k).toFixed(0) + 'px;top:' + oy + 'px;width:' + (w * k).toFixed(0) + 'px;height:' + 44 * k + 'px"></button>';
      x += w + 8;
    }
    const vg = sn.cards[P.circles.V]; const end = ox + total * k; const nm = esc(plateName(P, p));
    const art = me ? '<path d="M60 824H480L512 846H60Z" fill="' + c + '"/><path d="M60 838H' + (end + 28) + 'L' + end + ' 890H60Z" fill="#060709" fill-opacity=".92"/><path d="M' + (end - 38) + ' 838l22 8" stroke="#8a919c" stroke-width="2" fill="none"/><path d="M60 892H' + end + '" stroke="' + c + '" stroke-width="5"/>' + T(108, 814, 23, nm, { f: 'm', i: 0, w: 5 })
      : '<path d="M' + (ox - 32) + ' 8H1560V60H' + (ox - 6) + 'Z" fill="#060709" fill-opacity=".9"/><path d="M' + (ox - 32) + ' 6H1560" stroke="#8a919c" stroke-width="5"/><path d="M' + (ox + 18) + ' 64H1560" stroke="' + c + '" stroke-width="8"/>' + T(1494, 94, 23, nm, { f: 'm', i: 0, w: 5, a: 'end' });
    const at = me ? 'left:14px;top:806px' : 'left:1508px;top:14px';
    const h = '<svg class="sv" width="10" height="10" role="img" aria-label="' + nm + ' ดาเมจ ' + P.damage.length + ' จาก 6 เด็ค ' + P.deck.length + ' มือ ' + P.hand.length + ' โซล ' + P.soul.length + '">' + art + '<g transform="translate(' + ox + ' ' + oy + ') scale(' + k + ')">' + row + '</g></svg>'
      + '<div class="ring" style="' + at + '"></div><div class="pic" style="' + at + '">' + (vg ? staticCard(vg.no, faceVisible(vg)) : '') + '</div>' + hits
      + (P.effects.length ? '<p class="pfx">' + P.effects.map(x => '<span>' + esc(x) + '</span>').join('') + '</p>' : '');
    if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; e.style.setProperty('--pc', c); }
  }
}
/* the two numbers of this attack, large, at the right; the last line says what is still missing */
function renderClash(sn) {
  const el = $('#clash'); let b = sn.battle; if (!b && S.src != null) { const q = pendingForMe(); const t = q && q.kind === 'attack' ? aimed(sn, q) : null; if (t && sn.cards[S.src]) b = { attacker: S.src, target: t, atk: sn.cards[S.src].power, dfn: sn.cards[t].power }; } const a = b && sn.cards[b.attacker], t = b && sn.cards[b.target]; const T = VGKit.TT, I = VGKit.I;
  if (!b || !a || !t) { if (el.dataset.h) { el.innerHTML = ''; el.dataset.h = ''; } return; }
  const d = pendingForMe(); let add = 0; if (d && d.kind === 'guard') for (const i of S.picks) add += shieldOf(d.options[i].iid) || 0;
  const dfn = b.dfn + add; const gs = sn.players[0].GC.length + sn.players[1].GC.length + (add ? 1 : 0); const res = S.result && S.result.k === b.attacker + ':' + S.game.battleNo ? S.result : null;
  const need = Math.ceil((b.atk - dfn + 1) / 5000) * 5000; const line = res ? (res.hit ? (gs ? 'การ์ดไม่พอ' : 'ไม่การ์ด') : gs ? 'การ์ดสำเร็จ' : 'โจมตีไม่โดน') : need > 0 ? 'ต้องใช้โล่ ' + fmtP(need) : gs ? 'การ์ดสำเร็จ' : 'พลังไม่ถึง';
  const h = VGKit.sv('<g transform="translate(1306 112) scale(.735)"><path d="M40 0H400V96H0Z" fill="#07080b" fill-opacity=".9"/><path d="M42 0H400V9H36L30 22H22Z" fill="#e0222c"/><path d="M-4 96H400V88H60L50 96Z" fill="#e0222c"/>' + I.shield(48, 20, 54) + T(372, 78, 66, fmtP(dfn), { f: 'p', a: 'end', w: 9, c: 'url(#sil)' })
    + '<path d="M8 150H400V250H60L20 218H8Z" fill="#07080b" fill-opacity=".9"/><path d="M8 144H400v7H8ZM60 246H400v7H66Z" fill="#dfe2e7"/>' + I.sword(52, 176, 50) + T(372, 230, 66, fmtP(b.atk), { f: 'p', a: 'end', w: 9, c: 'url(#yel)' })
    + '<path d="M190 146v-26l58 -32 58 32v26Z" fill="#ff7a14" fill-opacity=".92"/><path d="M206 134l42 -22 42 22M206 146l42 -22 42 22" stroke="#ffd23c" stroke-width="6" fill="none"/>'
    + '<path d="M70 258H400V304H92Z" fill="#07080b" fill-opacity=".88"/>' + T(100, 290, 24, line, { f: 'm', i: 0, w: 4 }) + I.crit(326, 281, 30) + T(352, 295, 40, a.crit, { f: 'p', i: 0, w: 7, c: '#ffe838' }) + '</g>');
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'โจมตี ' + b.atk + ' รับ ' + dfn + ' ' + line); }
}
/* the target an attack would go to right now: the one pointed at, else the vanguard */
function aimed(sn, d) { const o = d.options.filter(x => x.a === 'attack' && x.iid === S.src); const x = o.find(q => q.target === S.aim) || o.find(q => (sn.cards[q.target] || {}).zone === 'VC') || o[0]; return x ? x.target : null; }
/* rings round attacker, booster and target, and the lines and arrows from one to the other, lying on the board */
function renderBattle(sn, pl) {
  const el = $('#atk'); const L = LAY[S.lay]; const b = sn.battle; const d = pendingForMe(); let at = null;
  if (b && pl[b.attacker] && pl[b.target]) at = { f: b.attacker, b: b.booster, t: b.target, g: sn.players[0].GC.length + sn.players[1].GC.length > 0 };
  else if (d && d.kind === 'attack' && S.src && pl[S.src]) at = { f: S.src, b: null, t: aimed(sn, d) };
  const key = at ? [at.f, at.b, at.t, at.g, S.viewer, S.lay, pl[at.f].bx].join() : ''; if (S.atkKey === key) return; S.atkKey = key; el.classList.remove('off');
  if (!at || !pl[at.f].flat) { el.innerHTML = ''; return; }
  const K = L.bk || 0.85; const F = VGKit.FX; let h = '';
  const ring = (p, R, c, sd, rev) => { const w = R * 1.1 * 2 * K; return '<img class="sp' + (rev ? ' r' : '') + '" alt="" src="' + VGKit.simg('fr' + R + c, [-R * 1.1, -R * 1.1, R * 2.2, R * 2.2].join(' '), () => F.ring(R, c, sd, 20)) + '" style="left:' + (p.bx - w / 2) + 'px;top:' + (p.by - w / 2) + 'px;width:' + w + 'px">'; };
  const spike = (p, c) => { const R = 135, w = R * 2 * K; return '<img alt="" src="' + VGKit.simg('sp' + c, [-R, -R, R * 2, R * 2].join(' '), () => F.spike(88, c)) + '" style="left:' + (p.bx - w / 2) + 'px;top:' + (p.by - w / 2) + 'px;width:' + w + 'px">'; };
  const f = pl[at.f], t = at.t && pl[at.t], bo = at.b && pl[at.b];
  h += spike(f, '#ff9ad6') + ring(f, 130, '#ff8ad0', 2, 1); if (bo) h += ring(bo, 96, '#ffe34d', 6); if (t) h += spike(t, '#ff3b30') + ring(t, 130, '#ff4a3a', 4);
  if (t) {
    const dx = t.bx - f.bx, dy = t.by - f.by, len = Math.hypot(dx, dy), ang = Math.atan2(dx, -dy) * 180 / Math.PI; const lw = 150 * K;
    h += '<div class="aim" style="left:' + f.bx + 'px;top:' + f.by + 'px;transform:rotate(' + ang.toFixed(2) + 'deg)"><img alt="" src="' + VGKit.simg('bd' + Math.round(len), '-75 ' + -len / K + ' 150 ' + len / K, () => F.bundle(len / K)) + '" style="left:' + -lw / 2 + 'px;top:' + -len + 'px;width:' + lw + 'px;height:' + len + 'px">';
    if (!at.g) [[0.36, 40, 0.75], [0.495, 38, 0.38], [0.62, 36, 0]].forEach(([u, w, dl], i) => { const s = w * 2.3 * K; h += '<img class="ch" alt="" style="animation-delay:' + (-dl) + 's;left:' + -s / 2 + 'px;top:' + (-len * u - s * 0.45) + 'px;width:' + s + 'px" src="' + VGKit.simg('ch' + w, [-w * 1.15, -w * 0.25, w * 2.3, w * 1.4].join(' '), () => '<defs><linearGradient id="or2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb52a"/><stop offset="1" stop-color="#ff7a0a"/></linearGradient></defs>' + F.chev(0, w, 1)) + '">'; });
    h += '</div>';
  }
  el.innerHTML = h; el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 / S.speed, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
const PH_BIG = { mulligan: 'READY', stand: 'STAND', draw: 'DRAW', ride: 'RIDE', main: 'MAIN', battle: 'BATTLE', end: 'END' };
function renderPhase(sn) {
  const T = VGKit.TT; const mine = sn.active === S.viewer || !sn.turnNo; const word = PH_BIG[sn.phase] || String(sn.phase || '').toUpperCase(); const c = mine ? '#ff1478' : '#5a7396', dk = mine ? '#4a1c50' : '#222a38', ln = mine ? '#b064b8' : '#7f92b0'; const wd = Math.max(372, 52 + word.length * 55 - 10);
  const h = VGKit.sv('<defs><filter id="phb" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="16"/></filter><filter id="phb2" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="6"/></filter></defs><path d="M-30 18H372L348 74H-30Z" fill="' + dk + '" fill-opacity=".86"/><path d="M-30 34H60l14 14H180M380 30H240l-12 12M-30 62H30" stroke="' + ln + '" stroke-width="2" fill="none" opacity=".6"/><path d="M-30 84H' + (wd - 72) + 'L' + (wd - 12) + ' 100V150L' + (wd - 122) + ' 176H-30Z" fill="' + c + '" filter="url(#phb)"/><path d="M-30 172H30l14 -14H190l12 -11H' + (wd + 52) + '" stroke="' + c + '" stroke-width="13" fill="none" filter="url(#phb2)"/><path d="M-30 172H30l14 -14H190l12 -11H' + (wd + 52) + 'M-30 160H18l8 -9" stroke="#fff" stroke-width="4.5" fill="none"/><circle cx="' + (wd + 54) + '" cy="147" r="7" fill="#fff"/>'
    + (sn.turnNo ? (mine ? T(96, 46, 25, 'YOUR', { i: 0, w: 4 }) + T(128, 68, 25, 'TURN', { i: 0, w: 4 }) : T(46, 46, 25, 'OPPONENT', { i: 0, w: 4 }) + T(128, 68, 25, 'TURN', { i: 0, w: 4 })) + T(206, 67, 58, sn.turnNo, { f: 't', i: 0, w: 8, c: 'url(#sil)' }) : T(96, 60, 27, 'STAND BY', { i: 0, w: 4 })) + T(52, 142, 82, word, { f: 'h', w: 12, c: 'url(#sil)', sp: -1 }));
  const e = $('#phase'); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
  const no = sn.phase === 'battle' && S.game && S.game.battleNo ? S.game.battleNo : 0; const n = no ? VGKit.sv('<path d="M-30 0H262l-20 40H-30Z" fill="#6a7078" fill-opacity=".62"/>' + T(30, 27, 24, 'โจมตีครั้งที่', { f: 'm', w: 6 }) + T(196, 37, 48, no, { f: 't', i: 0, w: 8, c: 'url(#sil)' })) : '';
  const q = $('#atkno'); if (q.dataset.h !== n) { q.innerHTML = n; q.dataset.h = n; }
}
/* the soul lies under the vanguard where it cannot be clicked: the flame at the corner of the vanguard shows how many and opens it */
function renderSoulBtn(sn) {
  const L = LAY[S.lay]; let h = ''; const K = (L.bk || 0.82) * 0.86;
  for (const p of [0, 1]) { const n = sn.players[p].soul.length; if (!n) continue; const v = L.circles.V; const me = p === S.viewer; const q = scrOf(p, me ? [v[0] + 60, v[1] - 66] : [v[0] + 60, v[1] - 64], 5); h += '<button type="button" data-z="soul" data-p="' + p + '" title="ดูการ์ดในโซล" aria-label="ดูการ์ดในโซล ' + n + ' ใบ" style="left:' + q[0].toFixed(0) + 'px;top:' + q[1].toFixed(0) + 'px">' + VGKit.sv(VGKit.I.soul(0, 0, n, (K * q[2]).toFixed(3))) + '</button>'; }
  const e = $('#soulb'); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
}
function renderSwaps() {
  const d = pendingForMe(); const L = LAY[S.lay]; let h = '';
  if (d && d.kind === 'main' && !S.picker) d.options.forEach((o, i) => {
    if (o.a !== 'move') return;
    if (o.row) { const a = L.circles[o.row[0]], b = L.circles[o.row[1]]; const q = scrOf(d.player, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (o.row[0] === 'FL' ? L.cd / 2 + 14 : 0)], 4); h += '<button type="button" data-i="' + i + '" title="สลับตำแหน่งในแถวเดียวกัน" aria-label="สลับตำแหน่งในแถวเดียวกัน" style="left:' + q[0].toFixed(0) + 'px;top:' + q[1].toFixed(0) + 'px">' + VGKit.li('swapx', 22) + '</button>'; return; }
    const f = L.circles[o.col === 'L' ? 'FL' : 'FR'], bk = L.circles[o.col === 'L' ? 'BL' : 'BR'];
    const q = scrOf(d.player, [f[0] + (o.col === 'L' ? -1 : 1) * (L.cd / 2 + 16), (f[1] + bk[1]) / 2], 4);
    h += '<button type="button" data-i="' + i + '" title="สลับแถวหน้ากับแถวหลัง" aria-label="สลับแถวหน้ากับแถวหลัง" style="left:' + q[0].toFixed(0) + 'px;top:' + q[1].toFixed(0) + 'px">' + VGKit.li('swap', 22) + '</button>';
  });
  const e = $('#swaps'); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
}
function shieldOf(iid) { return S.game.guardShield(S.game.cards[iid]); }
function guardBad(d) { return !!S.game.guardBadSel(d, [...S.picks]); }
/* rules that limit this guard; the numbers themselves are in the panel at the right */
function guardRule(d) { return d.handMin > 1 ? 'จากมือต้องคอล' + (d.handNs ? 'การ์ดที่ไม่ใช่เซนทิเนล' : '') + 'ครั้งละ ' + d.handMin + ' ใบขึ้นไป' + (d.handDg ? ' เกรดไม่ซ้ำกัน' : '') : ''; }
function guardInfo(d) {
  let add = 0; for (const i of S.picks) add += shieldOf(d.options[i].iid);
  const total = d.dfn + add; const hit = d.atk >= total; const lim = guardRule(d);
  return (lim ? '<b>' + lim + '</b> ' : '') + 'โจมตี <b>' + fmtP(d.atk) + '</b> ป้องกัน <b>' + fmtP(total) + '</b>' + (add ? ' (โล่ที่เลือก +' + add + ')' : '') + ' ' + (hit ? 'ยังโดน ต้องใช้โล่อีก <b>' + (d.atk - total + 5000 - ((d.atk - total) % 5000)) + '</b>' : '<b>การ์ดสำเร็จ</b>');
}
function renderPrompt() {
  const el = $('#prompt'); const g = S.game; if (!g) return;
  const d = g.pending; let t = '', s = '', btn = [], key = 'Space', man = '';
  const B = (label, attr, cls) => '<button type="button" class="btn ' + (cls || '') + '" ' + attr + '>' + esc(label) + '</button>';
  if (g.over) { t = 'จบไฟท์'; }
  else if (S.busy || !d) { t = ''; }
  else if (!canAnswer(d)) { t = S.mode === 'online' ? (S.sending ? 'กำลังส่ง' : 'รอ ' + g.players[d.player].name) : 'บอทกำลังคิด'; }
  else if (S.picker) { t = d.title || ''; s = 'เลือกในหน้าต่างที่เปิดอยู่'; btn.push(B('เปิดหน้าต่างเลือกการ์ด', 'data-do="reopen"', 'pri')); }
  else {
    const n = S.picks.size;
    switch (d.kind) {
      case 'main': {
        const c = S.src != null && S.snap.cards[S.src]; t = c ? (d.options.some(o => o.a === 'call' && o.iid === S.src) ? 'เลือกช่องที่จะคอล' : 'ใช้การ์ดใบนี้') : 'เลือกการ์ดที่จะใช้';
        d.options.forEach((o, i) => {
          if (o.a === 'act') btn.push(B(dshort(C[S.snap.cards[o.iid].no]) + ': ' + o.label, 'data-i="' + i + '"', 'act sm'));
          if (o.a === 'order' && o.iid === S.src) btn.push(B('เพลย์ออเดอร์นี้', 'data-i="' + i + '"', 'act'));
          if (o.a === 'varm' && o.iid === S.src) btn.push(B('อาร์มให้แวนการ์ด (Völundr)', 'data-i="' + i + '"', 'act'));
          if (o.a === 'next') btn.push(B(g.turnNo === 1 ? 'จบเทิร์น' : 'เข้าแบทเทิล', 'data-i="' + i + '"', 'pri'));
        });
        break;
      }
      case 'attack': {   // with an attacker chosen the main button attacks the vanguard; ending the turn is then a choice of its own, so Space can never end it by accident
        t = S.src ? 'เลือกเป้าหมาย' : d.options.some(o => o.a === 'attack') ? 'เลือกยูนิทที่จะโจมตี' : 'ไม่มียูนิทที่โจมตีได้'; const vt = S.src ? d.options.findIndex(o => o.a === 'attack' && o.iid === S.src && (S.snap.cards[o.target] || {}).zone === 'VC') : -1;
        if (vt >= 0) btn.push(B('โจมตี', 'data-i="' + vt + '"', 'pri'));
        d.options.forEach((o, i) => { if (o.a === 'end') btn.push(B('จบเทิร์น', 'data-i="' + i + '" data-end="1"', vt >= 0 ? '' : 'pri')); }); break;
      }
      case 'ride': t = 'เลือกการ์ดที่จะไรด์'; d.options.forEach((o, i) => { if (o.a === 'skip') btn.push(B('ข้ามไรด์', 'data-i="' + i + '"')); else if (o.a === 'rideDeck') btn.push(B('ไรด์จากไรด์เด็ค', 'data-i="' + i + '" title="' + esc(dn(C[S.snap.cards[o.iid].no])) + '"', 'pri')); }); if (!btn.some(x => x.includes(' pri"'))) btn = btn.map(x => x.replace('class="btn "', 'class="btn pri"')); break;
      case 'guard': t = 'เลือกการ์ดที่จะกัน'; s = guardRule(d); btn.push(B(n ? 'การ์ด ' + n + ' ใบ' : 'ไม่การ์ด', 'data-do="confirm"' + (guardBad(d) ? ' disabled' : ''), 'pri')); break;
      case 'mulligan': t = 'เลือกการ์ดที่จะเปลี่ยน'; btn.push(B(n ? 'เปลี่ยน ' + n + ' ใบ' : 'ไม่เปลี่ยน', 'data-do="confirm"', 'pri')); break;
      case 'cards': t = d.min === d.max ? 'เลือก ' + d.min + ' ใบ' : 'เลือก ' + d.min + ' ถึง ' + d.max + ' ใบ'; s = d.title || ''; if (!(d.min === 1 && d.max === 1)) btn.push(B(n ? 'ยืนยัน ' + n + ' ใบ' : (d.min === 0 ? 'ไม่เลือก' : 'ยืนยัน'), 'data-do="confirm"' + (n < d.min || n > d.max ? ' disabled' : ''), 'pri')); break;
      case 'circle': t = 'เลือกช่องที่จะคอล'; s = d.title || ''; if (d.min === 0) btn.push(B('ข้าม', 'data-do="skip"')); break;
      default: t = d.title || ''; s = d.sub || ''; { const pi = d.prefer ? Math.max(0, d.options.findIndex(o => o.id === d.prefer)) : 0; d.options.forEach((o, i) => btn.push(B(o.label, 'data-i="' + i + '"', i === pi ? 'pri' : ''))); }   // d.prefer: the recommended answer is the highlighted one
    }
    if (S.mode === 'solo' && t) t = g.players[d.player].name + ' ' + t;
  }
  if (d && d.man && !g.over && !S.busy && canAnswer(d) && !S.picker) man = '<button type="button" class="btn sm man" data-do="manual" title="ทำตามข้อความการ์ดด้วยมือ สำหรับสกิลที่ยังไม่ออโต้">' + VGKit.key('M') + 'ทำเอง</button>';
  const live = !!pendingForMe();
  // a decision about a skill (use it? which option?) is asked in a panel over the board; the card it belongs to glows
  const ask = live && !S.picker && !!d && !['main', 'attack', 'ride', 'guard', 'mulligan', 'cards', 'circle'].includes(d.kind);
  el.className = (live ? 'live' : '') + (ask ? ' ask' : ''); $('#cards').classList.toggle('asked', ask);
  S.asking = ask && d.iid != null ? d.iid : null; for (const k in S.els) S.els[k].classList.toggle('asking', +k === S.asking);
  t = shownText(t); s = shownText(s);
  const h = '<div class="pc"><p class="pt">' + esc(t) + '</p>' + (s ? '<p class="ps">' + esc(s) + '</p>' : '') + (btn.length ? '<div class="pb">' + btn.join('') + '</div>' : '') + '</div>' + man;
  if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
  const pri = live && !S.picker ? el.querySelector('.btn.pri') : null; const cta = $('#cta');
  cta.hidden = !pri || ask; if (pri) { const x = VGKit.key(key) + '<span>' + esc(pri.textContent) + '</span>'; if (cta.dataset.h !== x) { cta.innerHTML = x; cta.dataset.h = x; } cta.disabled = pri.disabled; }
  const m = el.querySelector('.man'); if (m) m.style.right = ($('#mUndo').hidden ? 0 : $('#mUndo').offsetWidth + 4) + 'px';
}

/* ================= detail panel ================= */
function detailParts(no, iid) {
  const d = C[no]; if (!d) return null;
  const c = iid && S.snap ? S.snap.cards[iid] : null;
  let now = '';
  if (c && c.power !== undefined && (c.zone === 'VC' || c.zone === 'RC')) now = '<b class="now">ตอนนี้ ' + fmtP(c.power) + (c.crit > 1 ? ' ★' + c.crit : '') + '</b>';
  if (c && c.zone === 'GC') now = '<b class="now">ชิลด์ตอนนี้ ' + c.shield + '</b>';
  // overDress: what lies under this unit / which unit this card lies under
  let dress = '';
  if (c && c.dress && c.dress.length) dress = '<p class="betan">' + (c.xod ? 'สถานะ X-overDress' : 'สถานะ overDress') + ' · originalDress ' + c.dress.length + ' ใบ: ' + c.dress.map(i => esc(dn(C[S.snap.cards[i].no]))).join(', ') + '</p>';
  if (c && c.st && c.st.length) dress += '<p class="betan">อยู่ในสถานะ ' + c.st.map(x => esc(x.charAt(0).toUpperCase() + x.slice(1))).join(', ') + ' (จนกว่าจะออกจากสนาม)</p>';
  if (c && c.offw) dress += '<p class="betan">ต่าง World กับ Flag: ไรด์ คอล ใช้สกิล หรือเปิดทริกเกอร์ไม่ได้</p>';
  if (c && c.cbLess) dress += '<p class="betan">คอสต์เคาน์เตอร์บลาสต์ครั้งถัดไปของสกิล AUTO ที่เลือกไว้ลดลง 1 (เทิร์นนี้)</p>';
  if (c && c.zone === 'dress' && S.snap.cards[c.host]) dress = '<p class="betan">เป็น originalDress ของ ' + esc(dn(C[S.snap.cards[c.host].no])) + ' (ไม่นับเป็นยูนิท ไปไหนไปด้วยกันเมื่อยูนิทนั้นออกจากสนาม)</p>';
  if (c && c.zone === 'gauge') dress = '<p class="betan">เป็นเกจ' + (c.gk && !['bf', 'g'].includes(c.gk) ? ' ' + esc(c.gk.charAt(0).toUpperCase() + c.gk.slice(1)) : '') + (c.host != null && S.snap.cards[c.host] ? ' ของ ' + esc(dn(C[S.snap.cards[c.host].no])) : '') + (c.faceup ? '' : ' (คว่ำหน้า)') + '</p>';
  const chips = [];
  if (d.type === 'unit' || d.type === 'token') { chips.push('G' + d.grade, 'พลัง ' + d.power); if (d.shield != null) chips.push('ชิลด์ ' + d.shield); }
  if (d.ticket) chips.push('ทิกเก็ตการ์ด', 'เพลย์แบบบลิตซ์ออเดอร์', 'G' + d.grade);
  else if (d.type === 'order') chips.push(d.orderKind === 'set' ? 'เซ็ตออเดอร์' : d.orderKind === 'blitz' ? 'บลิตซ์ออเดอร์' : 'ออเดอร์', 'G' + d.grade);
  if (d.trigger) chips.push(VG.TRIG_TH[d.trigger]);
  if (d.drive === 2) chips.push('ทวินไดรฟ์'); if (d.drive === 3) chips.push('ทริปเปิลไดรฟ์'); if (d.persona) chips.push('เพอร์โซน่าไรด์'); if (d.boost) chips.push('บูสต์'); if (d.intercept) chips.push('อินเตอร์เซปต์'); if (d.sentinel) chips.push('เซนทิเนล');
  const sub = [d.nation, d.nation2, d.race, d.worlds && d.worlds.map(VG.worldName).join(' / '), d.no.startsWith('TOKEN') ? 'โทเคน' : dno(d)].filter(Boolean).join(' · ');
  return { d, c, now, dress, chips, sub, text: dress + (d.auto && !(d.text || []).length ? '<p class="empty">ไม่มีสกิล</p>' : cardNote(d)) };
}
/* the small preview at the side of the table (pointer over a card); the full text is in the card window */
function showDetail(no, iid) {
  const q = detailParts(no, iid); if (!q) return; const d = q.d;
  const head = '<div class="dn">' + esc(dn(d)) + tagOf(d) + '</div>' + (dj(d) ? '<div class="dm">' + esc(dj(d)) + '</div>' : '') + '<div class="dm">' + esc(q.sub) + '</div>'
    + '<div class="ds">' + q.chips.map(x => '<b>' + esc(x) + '</b>').join('') + q.now + '</div>';
  const text = '<div class="dt">' + q.text + '</div>';
  const more = '<button type="button" class="dmore" data-open-card="1">🔍 เปิดหน้าต่างอ่านการ์ด</button>';
  $('#detail').innerHTML = S.lay === 'port' ? '<div class="dcol">' + head + text + more + '</div>' : '<div class="dtop"><div class="dprev">' + staticCard(no, true) + '</div><div class="dinfo">' + head + '</div></div>' + text + more;
  $('#detail').dataset.no = no; $('#detail').dataset.iid = iid || '';
}
/* ================= reading a card: a page of its own, the same one in a fight and while building a deck ================= */
const CW = { no: null, iid: null, foot: null };
const ZONE_TH = { VC: 'แวนการ์ด', RC: 'เรียร์การ์ด', GC: 'การ์เดี้ยน', hand: 'ในมือ', drop: 'ดรอปโซน', soul: 'โซล', damage: 'ดาเมจโซน', bind: 'ไบนด์โซน', order: 'ออเดอร์โซน', deck: 'เด็ค', ride: 'ไรด์เด็ค', crest: 'เครสต์', removed: 'นอกเกม', dress: 'originalDress', gauge: 'เกจ', prison: 'ถูกขังในพริซัน', gzone: 'G โซน', memory: 'เมมโมรี่', mbox: 'Monster BOX', heart: 'ฮาร์ท (ใต้ G ยูนิท)', arms: 'อาร์มอยู่บน VC', music: 'มิวสิกบน RC แถวหลังกลาง', trigger: 'กำลังเช็ค' };
/* where a skill works, in words */
function whereTH(z) {
  if (!z) return ''; const one = x => { x = x.trim(); const m = /^(VC|RC|GC)\b\s*(.*)$/.exec(x); return m ? ({ VC: 'แวนการ์ด', RC: 'เรียร์การ์ด', GC: 'การ์เดี้ยน' }[m[1]] + (m[2] ? ' ' + m[2] : '')) : { 'ดรอป': 'ดรอปโซน', 'มือ': 'ในมือ' }[x] || x; };
  return z.split('/').map(one).join(' หรือ ');
}
/* results worth seeing first: numbers added, cards drawn, token names. Only marks words that are there; never changes them */
function boldText(t) {
  return esc(t).replace(/(?:พลัง|คริติคอล|ไดรฟ์|ชิลด์)(?:\/(?:พลัง|คริติคอล|ไดรฟ์|ชิลด์))*\s?[+\u2212-]\s?\d[\d,]*M?/g, '<b>$&</b>').replace(/จั่ว(?:การ์ด)?\s?\d+\s?ใบ/g, '<b>$&</b>').replace(/([A-Z][\w'’-]*(?: [A-Z][\w'’-]*)*)(?= โทเคน)/g, '<b>$1</b>');
}
const COSTS = [[/^เคาน์เตอร์บลาสต์ (\d+)$/, 'CB'], [/^โซลบลาสต์ (\d+)$/, 'SB'], [/^เอเนอร์จีบลาสต์ (\d+)$/, 'EB'], [/^ทิ้งการ์ด (\d+) ใบ จากมือ$/, 'DISC'], [/^เรสต์ยูนิทนี้$/, 'REST']];
function costHTML(t) {
  const parts = t.split(/ \+ | · /).map(x => x.trim()); let known = false;
  const h = parts.map(x => { for (const [re, k] of COSTS) { const m = re.exec(x); if (m) { known = true; const n = +(m[1] || 1); return VGKit.COST[k].repeat(k === 'REST' ? 1 : n > 5 ? 1 : n) + '<span>' + esc(x) + '</span>'; } } return '<span>' + esc(x) + '</span>'; });
  return { h: h.join('<i class="pl">+</i>'), known };
}
/* one line of card text → its kind, place, limit, moment, cost and effect; whatever cannot be told apart for certain stays together in the effect */
function skillParts(t) {
  const m = /^(AUTO|ACT|CONT)\s*(?:\(([^)]*)\))?\s*([^:]*):\s*([\s\S]*)$/.exec(t); if (!m) return null;
  const once = /^1\/(เทิร์น|ไฟท์)$/;   // "ACT (1/เทิร์น)": the bracket holds the limit, not a place
  const o = { kind: m[1], where: once.test(m[2] || '') ? '' : whereTH(m[2]), limit: (once.test(m[2] || '') ? m[2] : m[3]).trim().replace(/^1\/เทิร์น$/, 'เทิร์นละ 1 ครั้ง').replace(/^1\/ไฟท์$/, 'ไฟท์ละ 1 ครั้ง'), when: '', cost: '', body: m[4].trim() };
  let c = /^([\s\S]*?)\[([^\[\]]+)\]\s*→\s*([\s\S]+)$/.exec(o.body); let pre = null;
  if (c && !/→/.test(c[1])) { pre = c[1].trim(); if (/^เมื่อ/.test(pre) && !/[,;]/.test(pre) && pre.length < 110 && !/ (จ่าย|จะ)/.test(pre)) o.when = pre; else if (pre) return o; o.cost = c[2]; o.body = c[3]; return o; }
  c = /^(เมื่อ[^→\[\],;]{3,100}?)\s+((?:เคาน์เตอร์บลาสต์|โซลบลาสต์|เอเนอร์จีบลาสต์) \d+(?: \+ (?:เคาน์เตอร์บลาสต์|โซลบลาสต์|เอเนอร์จีบลาสต์) \d+)*)\s*→\s*([\s\S]+)$/.exec(o.body); if (c && !/ (จ่าย|จะ)/.test(c[1])) { o.when = c[1]; o.cost = c[2]; o.body = c[3]; return o; }
  c = /^([^→\[\]]{3,80}?)\s*→\s*([\s\S]+)$/.exec(o.body); if (c && costHTML(c[1]).h && c[1].split(/ \+ | · /).every(x => COSTS.some(([re]) => re.test(x.trim())))) { o.cost = c[1]; o.body = c[2]; }
  return o;
}
/* names are two lines at most: the first in silver, the part after the comma in gold; the size follows the longer line */
let measure = null;
function nameSVG(n) {
  const i = n.indexOf(', '); let a = i > 0 ? n.slice(0, i) : n, b = i > 0 ? n.slice(i + 2) : ''; const M = measure || (measure = document.createElement('canvas').getContext('2d')); M.font = 'italic 800 60px PH, MT, "Yu Gothic UI", Meiryo, sans-serif'; const w = x => M.measureText(x).width - 1.2 * x.length;
  if (!b && w(a) > 700) { const sp = a.split(/([ \u3000])/); let best = null; for (let k = 1; k < sp.length; k += 2) { const l = sp.slice(0, k).join(''), r = sp.slice(k + 1).join(''); const mx = Math.max(w(l), w(r)); if (r && (!best || mx < best[0])) best = [mx, l, r]; } if (best) { a = best[1]; b = best[2]; } }
  const s = Math.min(60, 60 * 604 / Math.max(w(a), b ? w(b) : 0)); const T = (y, t, c) => VGKit.TT(0, y, s.toFixed(1), esc(t), { f: 'h', w: s / 6, c: 'url(#' + c + ')', sp: -1 });
  return VGKit.sv(b ? T(58, a, 'sil') + T(58 + Math.max(46, s * 1.07), b, 'yel') : T(84, a, 'sil'));
}
function skillPanels(d, iid) {
  const g = S.game; const pd = pendingForMe(); const lines = d.text || []; const gc = iid && g ? g.cards[iid] : null; const inFight = !!(gc && S.snap && S.snap.cards[iid]);
  // the skill that is being asked about, and the ACT skills that can be used right now; lines and skills are matched only when their numbers agree
  const abs = d.ab || d.abilities || []; const nth = {}; const count = k => lines.filter(t => t.startsWith(k)).length; const lineOf = idx => { const ab = gc && idx != null && typeof idx === 'number' ? abs[idx] : null; if (!ab) return null; const K = String(ab.type).toUpperCase(); const same = abs.filter(x => x.type === ab.type); return same.length === count(K) ? K + same.indexOf(ab) : null; };
  const live = pd && pd.iid === iid && pd.idx != null ? lineOf(pd.idx) : null; const use = {}; if (pd && pd.kind === 'main' && !S.picker) pd.options.forEach((o, i) => { if (o.a === 'act' && o.iid === iid) { const l = lineOf(o.idx); if (l) use[l] = i; else (use.rest = use.rest || []).push([i, o.label]); } });
  let h = lines.map(t => {
    const p = skillParts(t); if (!p) { const m = /^([^:]{2,30}):\s*([\s\S]+)$/.exec(t); return '<div class="bx6 sk6 oth">' + VGKit.frame() + '<div class="kd" aria-hidden="true"></div><div class="wh big">' + esc(m ? m[1] : 'ข้อความ') + '</div><p>' + boldText(m ? m[2] : t) + '</p></div>'; }
    const key = p.kind + (nth[p.kind] = nth[p.kind] == null ? 0 : nth[p.kind] + 1); const on = key === live || use[key] != null; const cost = p.cost ? costHTML(p.cost).h : '';
    const late = p.kind === 'ACT' && inFight && use[key] == null && S.snap.phase !== 'main' ? '<span class="st">ใช้ได้เฉพาะเมนเฟส</span>' : '';
    return '<div class="bx6 sk6 ' + p.kind.toLowerCase() + (on ? ' on' : '') + '">' + VGKit.frame() + '<div class="kd">' + VGKit.sv(VGKit.TT(0, on ? 46 : 36, on ? 50 : 40, p.kind, { f: 'h', w: 8, c: on ? 'url(#yel)' : 'url(#sil)', sp: -1 })) + '<span class="vh">' + p.kind + '</span></div>'
      + '<div class="wh">' + esc(p.where) + (p.limit ? (p.where ? '<br>' : '') + esc(p.limit) : '') + '</div>'
      + (p.when ? '<div class="tm">' + esc(p.when) + '</div>' : '') + (cost || late ? '<div class="cost">' + cost + late + '</div>' : '') + '<p>' + boldText(p.body) + '</p>'
      + (key === live ? '<div class="now">กำลังรอคำตอบของสกิลนี้</div>' : '') + (use[key] != null ? '<button type="button" class="pl6 yel use" data-cwuse="' + use[key] + '">ใช้สกิลนี้</button>' : '') + '</div>';
  }).join('');
  if (use.rest) h += '<div class="bx6 sk6 act on">' + VGKit.frame() + '<div class="wh big">ใช้ได้ตอนนี้</div>' + use.rest.map(([i, l]) => '<button type="button" class="pl6 yel use" data-cwuse="' + i + '">' + esc(l || 'ใช้สกิลนี้') + '</button>').join(' ') + '</div>';
  return h || '<div class="bx6 sk6 oth">' + VGKit.frame() + '<div class="wh big">ข้อความ</div><p>ไม่มีสกิล</p></div>';
}
/* units on both fields in reading order, for "previous" and "next" */
function fieldUnits() { const sn = S.snap; if (!sn || !S.game) return []; const out = []; for (const p of [S.viewer, 1 - S.viewer]) for (const k of ['V', 'V2', 'FL', 'FR', 'BL', 'BC', 'BR']) { const i = sn.players[p].circles[k]; if (i && sn.cards[i] && faceVisible(sn.cards[i])) out.push(i); } return out; }
function cwStep(n) { const L = fieldUnits(); if (!L.length) return; const i = L.indexOf(CW.iid); const j = L[(i < 0 ? (n > 0 ? 0 : L.length - 1) : (i + n + L.length) % L.length)]; Sfx.play('flick'); openCard(S.snap.cards[j].no, j); }
function openCard(no, iid, o) {
  const q = detailParts(no, iid); if (!q) return; const d = q.d; const m = $('#cardwin'); const was = !m.hidden; const T = VGKit.TT, I = VGKit.I;
  CW.no = no; CW.iid = iid || null; CW.foot = (o && o.foot) || null; CW.act = (o && o.act) || null; CW.back = was ? CW.back : document.activeElement;
  const c = q.c; const onF = c && FIELDZ[c.zone]; const unit = d.type === 'unit' || d.type === 'token'; const pw = c && c.zone === 'GC' ? null : onF && c.power !== undefined ? c.power : unit ? d.power : null; const cr = onF && c.crit != null ? c.crit : unit ? (d.crit == null ? 1 : d.crit) : null;
  const where = c ? (ZONE_TH[c.zone] || '') + (c.owner != null && S.snap && S.snap.players[c.owner] ? 'ของ' + (S.snap.players[c.owner].name === 'คุณ' ? '' : ' ') + S.snap.players[c.owner].name : '') : '';
  let now = ''; if (c && c.zone === 'GC') now = I.shield(96, 22, 74) + T(196, 96, 104, fmtP(c.shield), { f: 'p', i: 0, w: 14, c: '#dff0ff' }); else if (pw != null) { const w = String(fmtP(pw)).length * 51; const x = 300 - (150 + w) / 2; now = '<g transform="translate(' + x.toFixed(0) + ' 14)">' + I.crit(0, 58, 58) + T(34, 86, 64, cr, { f: 'p', i: 0, c: '#ffc81e', w: 10 }) + I.sword(74, 24, 60) + T(150, 96, 112, fmtP(pw), { f: 'p', i: 0, c: onF && c.power < d.power ? '#ff9d8a' : '#ffe838', w: 15, sp: 1 }) + '</g>'; }
  const stats = []; if (d.grade != null) stats.push(['เกรด', c && c.grade != null && onF ? c.grade : d.grade]); if (unit) { stats.push(['คริติคอล', cr]); if (d.shield != null && !(d.drive >= 2)) stats.push(['ชิลด์', d.shield, 1]); if (d.drive) stats.push(['ไดรฟ์', c && onF && c.drive != null ? c.drive : d.drive]); }
  const units = c && onF ? fieldUnits() : []; const soul = c && c.zone === 'VC' && S.snap ? S.snap.players[c.owner].soul.length : -1; const kk = (label, key, attr, off) => '<button type="button" class="kk" ' + attr + (off ? ' disabled' : '') + '>' + label + VGKit.key(key) + '</button>';
  const chips = q.chips.filter(x => !/^(G\d|พลัง|ชิลด์|ทวินไดรฟ์|ทริปเปิลไดรฟ์)/.test(x)); const note = q.dress + (d.auto && !(d.text || []).length ? '' : cardExtra(d));
  m.innerHTML = '<div class="pg cw" tabindex="-1" role="dialog" aria-modal="true" aria-label="' + esc(dn(d)) + '" style="background-image:url(&quot;' + VGKit.art('bg/read') + '&quot;)">'
    + '<div class="cw-face">' + VGKit.wheel('gold', 338) + staticCard(no, true) + '</div><div class="cw-now">' + VGKit.sv(now) + '</div>' + (where ? '<div class="cw-where">' + esc(where) + '</div>' : '')
    + '<header class="cw-head"><h2>' + esc(dn(d)) + '</h2><div class="cw-name" aria-hidden="true">' + nameSVG(dn(d)) + '</div>'
    + '<div class="cw-stats">' + stats.map(([l, v, sm]) => '<span>' + VGKit.sv(T(40, 56, sm ? 38 : 62, v, { f: 'p', i: 0, a: 'middle', w: 9, c: '#ffe838' })) + '<i>' + l + '</i></span>').join('') + '</div>'
    + '<div class="cw-sub">' + [d.nation, d.nation2, d.race, d.worlds && d.worlds.map(VG.worldName).join(' / ')].filter(Boolean).map(x => '<span>' + esc(x) + '</span>').join('') + chips.map(x => '<b>' + esc(x) + '</b>').join('') + tagOf(d) + '</div></header>'
    + '<div class="cw-text" tabindex="0">' + skillPanels(d, iid) + '<div class="cw-notes">' + note + '<p>' + (dj(d) ? esc(dj(d)) + ' ' : '') + '<span class="no">' + esc(d.no.startsWith('TOKEN') ? 'โทเคน' : dno(d)) + '</span>' + (d.no.startsWith('TOKEN') ? '' : ' ' + cardLinks(d)) + '</p></div></div>'
    + '<div class="cw-foot">' + (units.length > 1 ? kk('ก่อนหน้า', 'A', 'data-cwstep="-1"') + kk('ถัดไป', 'D', 'data-cwstep="1"') : '')
    + (soul >= 0 ? kk('ดูโซล ' + soul + ' ใบ', 'S', 'data-cwzone="soul" data-p="' + c.owner + '"', !soul) : '')
    + (c && c.dress && c.dress.length ? '<button type="button" class="kk" data-cwzone="dress">ดู originalDress ' + c.dress.length + ' ใบ</button>' : '') + (CW.foot ? CW.foot(no) : '')
    + '<span class="sp"></span><button type="button" class="pl6 cw-x" data-cwclose="1">' + (S.game ? 'กลับสนาม' : 'กลับ') + VGKit.key('Esc') + '</button></div></div>';
  m.hidden = false; pageFit(); if (!was) { Sfx.open(); if (!lowMotion()) { const M = VGKit.M; const mv = (sel, x, d0) => { const e = m.querySelector(sel); if (e) e.animate(M.frames(0.7, 24, t => ({ translate: ((1 - M.spring(t - d0, .85, 9)) * x).toFixed(1) + 'px 0', opacity: VGKit.clamp((t - d0) / .15) })), { duration: 700, fill: 'backwards' }); }; mv('.cw-face', -260, 0); mv('.cw-head', 300, 0.04); mv('.cw-text', 300, 0.1); } }
  m.querySelector('.cw').focus({ preventScroll: true });
}
function closeCard() { const m = $('#cardwin'); if (m.hidden) return; m.hidden = true; m.innerHTML = ''; Sfx.close(); const b = CW.back; CW.back = null; CW.foot = null; CW.act = null; if (b && b.focus && document.contains(b)) b.focus({ preventScroll: true }); }
/* ================= effects =================
   Rings, circuit lines and bits are painted on one canvas over the field; it runs only while something is on it. Card, camera and lettering movements are element animations (transform and opacity only). Nothing here is waited for by the rules, the bot or an online room. */
const FXC = {
  on: [], cv: null, raf: 0, q: 1, x: 0, y: 0,
  size(L) { const c = this.cv = $('#fxc'); this.x = S.ex; this.y = S.ey; const w = L.W + 2 * S.ex, h = L.H + 2 * S.ey; this.q = Math.min(1, S.k * Math.min(1.25, window.devicePixelRatio || 1)); c.style.left = -S.ex + 'px'; c.style.top = -S.ey + 'px'; c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * this.q); c.height = Math.round(h * this.q); },
  clear() { this.on = []; },
  add(o) { o.t0 = performance.now() + (o.delay || 0) * 1000 / S.speed; this.on.push(o); if (this.on.length > 14) this.on.shift(); if (!this.raf) this.raf = requestAnimationFrame(() => this.tick()); },
  tick() {
    const c = this.cv.getContext('2d'); const now = performance.now(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); this.on = this.on.filter(o => (now - o.t0) * S.speed / 1000 < o.sec);
    for (const o of this.on) { const t = (now - o.t0) * S.speed / 1000; if (t < 0) continue; c.setTransform(this.q, 0, 0, this.q * (o.sy || 1), (o.x + this.x) * this.q, (o.y + this.y) * this.q); o.draw(c, t); }
    this.raf = this.on.length ? requestAnimationFrame(() => this.tick()) : 0;
  },
  P: {},
  ring(c, R, col, sd, a) {   // six layers turning against each other; shapes are made once at radius 100
    const L = this.P[sd] || (this.P[sd] = (() => { const r = VGKit.rnd(sd * 31 + 5); return [[1, .93, 9, 1], [.905, .885, 60, -1], [.86, .76, 6, -.6], [.735, .715, 90, 1.4], [.68, .62, 4, 1.8], [.59, .575, 36, -2]].map(([p, q, n, v]) => { const w = 360 / n, g = n > 20 ? w * .28 : 2.4; let d = ''; for (let i = 0; i < n; i++) { if (n < 20 && r() < .16) continue; const j = n < 20 && r() < .5 ? .03 : 0; d += VGKit.seg(100 * (p - j), 100 * q, i * w + g, (i + 1) * w - g); } return { p: new Path2D(d), n, v }; }); })());
    const A = c.globalAlpha, k = R / 100; L.forEach((l, i) => { c.save(); c.rotate((a * l.v + i * 17) * Math.PI / 180); c.scale(k, k); c.globalAlpha = A * (i === 0 || i === 4 ? .9 : i === 2 ? .42 : .8); c.fillStyle = i % 2 ? '#fff' : col; c.fill(l.p); if (l.n < 20) { c.globalAlpha = A * .8; c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, R / 160) / k; c.stroke(l.p); } c.restore(); }); c.globalAlpha = A;
  },
  lines(r0, r1, sd, n) {
    const r = VGKit.rnd(sd * 17 + 3); const out = [];
    for (let i = 0; i < n; i++) { const A = (360 / n * i + r() * 8) * Math.PI / 180, m = 3 + Math.floor(r() * 3), L = (r1 - r0) * (.45 + .55 * r()), s = r() < .5 ? -1 : 1, b = L * (.3 + .3 * r()), kk = 20 + r() * 46;
      for (let j = 0; j < m; j++) { const y = (j - (m - 1) / 2) * 8, e = L - j % 2 * 18; const x1 = r0 + b - y * .41 * s; out.push({ A, w: j % 2, pt: [[r0, y], [x1, y], [x1 + kk, y + kk * s], [r0 + e, y + kk * s]], len: b + kk * 1.41 + (e - b - kk) }); } }
    return out;
  },
  burst(c, L, col, k) { c.lineWidth = 3; for (const l of L) { const u = l.len * .62; c.save(); c.rotate(l.A); c.strokeStyle = l.w ? '#fff' : col; c.setLineDash([u, 9999]); c.lineDashOffset = -k * u; c.beginPath(); l.pt.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); if (k > .55) { const e = l.pt[3]; c.setLineDash([]); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.beginPath(); c.arc(e[0] + 5, e[1], 5, 0, 7); c.stroke(); c.lineWidth = 3; } c.restore(); } },
  bits(c, R, col, sd, k, n) { const r = VGKit.rnd(sd * 7 + 2); const A = c.globalAlpha; for (let i = 0; i < n; i++) { const a = r() * 6.28, d = R * (.35 + .75 * r()) * k, w = 4 + r() * 12, h = w * (r() < .5 ? .35 : 1); c.fillStyle = r() < .4 ? '#fff' : col; c.globalAlpha = A * (1 - .7 * k * r()); c.fillRect(Math.cos(a) * d - w / 2, Math.sin(a) * d - w / 2, w, h); } c.globalAlpha = A; },
};
const smooth = x => { x = VGKit.clamp(x); return x * x * (3 - 2 * x); };
/* a ring with circuit lines running out of it: a card has landed, a skill works, something changed in this place. k = size */
function wave(x, y, col, k, o) {
  o = o || {}; k = k || 1; const E = VGKit.M.easeOut; const L = o.soft || lowMotion() ? null : FXC.lines(50 * k, 420 * k, 31, 16);
  FXC.add({ x, y, sy: o.flat === false ? 1 : 0.77, sec: 0.9, delay: o.delay, draw(c, t) { c.globalAlpha = 1 - smooth((t - .3) / .58); if (L) { FXC.burst(c, L, col, -.95 + 1.75 * E(t / .85, 2.6)); FXC.bits(c, 260 * k, col, 8, E(t / .8), 30); } FXC.ring(c, (60 + 150 * E(t / .6)) * k, col, 5, t * 80); c.globalAlpha = 1; } });
}
function landing(p, owner, ms, zone) { const me = owner === S.viewer; wave(p.x, p.y, zone === 'VC' ? (me ? '#ff7ad0' : '#ff8a6a') : me ? '#58d0ff' : '#ffa07a', (LAY[S.lay].bk ? 1 : 0.6) * (p.k || 1), { delay: ms * 0.9 / 1000 * S.speed }); }
/* the attack reaches its target: draw back, drive in, stop, spring home; the camera leans in, then light, lines and the big word */
const HIT_AT = 0.66;
function strike(e) {
  const f = S.pl[e.attacker], t = S.pl[e.target]; const L = LAY[S.lay], M = VGKit.M; const sp = S.speed; const sn = e.snap; if (!t) return;
  const later = (sec, fn) => { const g = S.game; setTimeout(() => { if (S.game === g) fn(); }, sec * 1000 / sp); };
  if (f && f.flat && t.flat && S.els[e.attacker]) {
    const mx = e.hit ? .8 : .42, sec = 1.5, n = 60; const at = k => b3(L, f.bx + (t.bx - f.bx) * k, f.by + (t.by - f.by) * k, f.h + 16 * Math.max(0, k)); const o3 = b3(L, f.bx, f.by, f.h), o2 = prj(L, o3);
    const opt = { duration: sec * 1000 / sp }; const el = S.els[e.attacker]; el.style.zIndex = 700;
    el.animate(M.frames(sec, n, s => { const q = at(M.lunge(s, mx)); return { translate: (q[0] - o3[0]).toFixed(1) + 'px ' + (q[1] - o3[1]).toFixed(1) + 'px ' + (q[2] - o3[2]).toFixed(1) + 'px' }; }), opt).onfinish = () => { el.style.zIndex = f.z; };
    const fr = M.frames(sec, n, s => { const q = prj(L, at(M.lunge(s, mx))); return { translate: (q[0] - o2[0]).toFixed(1) + 'px ' + (q[1] - o2[1]).toFixed(1) + 'px' }; });
    for (const k of ['c', 'g']) if (S.tags[k + e.attacker]) S.tags[k + e.attacker].animate(fr, opt);
    const c = sn.cards[e.attacker]; if (c && c.zone === 'VC') { const b = document.querySelector('#soulb button[data-p="' + c.owner + '"]'); if (b) b.animate(fr, opt); }
  }
  const calm = lowMotion() || sp >= 6; const amp = e.hit ? 17 : 8;
  if (!calm) { const cam = $('#cam'); cam.style.transformOrigin = t.x + 'px ' + t.y + 'px'; cam.animate(M.frames(2.06, 124, s => { const q = M.shake(s - HIT_AT, amp); return { transform: 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px) scale(' + (1 + M.camera(s - HIT_AT)).toFixed(4) + ')' }; }), { duration: 2060 / sp }); }
  later(HIT_AT, () => {
    $('#atk').classList.add('off'); if (e.hit) Glow.surge(); if (!calm) $('#flash').animate(M.frames(0.4, 12, s => ({ opacity: (e.hit ? .8 : .35) * Math.exp(-s * 9) })), { duration: 400 / sp });
    const col = e.hit ? '#ff6a4a' : '#6ab8ff'; const K = L.bk ? 1 : 0.5; const Ln = lowMotion() ? null : FXC.lines(60 * K, (e.hit ? 1000 : 640) * K, 21, 24); const E = M.easeOut;
    FXC.add({ x: t.x, y: t.y, sec: 1.2, draw(c, s) { c.globalAlpha = 1 - smooth((s - .42) / .75); if (Ln) { FXC.burst(c, Ln, col, -.95 + 1.85 * E(s / 1.1, 2.8)); FXC.bits(c, 620 * K, e.hit ? '#ffb08a' : '#c8e8ff', 22, E(s / .9), 60); } FXC.ring(c, (90 + (e.hit ? 400 : 210) * E(s / .7)) * K, col, 23, s * 90); c.globalAlpha = 1; } });
    const T = VGKit.TT; const tc = sn.cards[e.target], ac = sn.cards[e.attacker]; const gs = sn.players[0].GC.concat(sn.players[1].GC); const sh = gs.reduce((s, i) => s + ((sn.cards[i] || {}).shield || 0), 0);
    const x = Math.min(t.x + 100 * K, L.W * K - 620 * K + 300), y = Math.max(140, t.y + 60 * K);
    if (e.hit && tc && tc.zone === 'VC') bigText(x, y, T(0, 0, 96, 'DAMAGE', { f: 'h', w: 15, c: '#ff4a3a', k: '#2a0402' }) + T(478, 4, 120, ac ? ac.crit : 1, { f: 'p', i: 0, w: 16, c: '#ffe838' }));
    else if (e.hit) bigText(x, y, T(0, 0, 96, 'HIT', { f: 'h', w: 15, c: '#ff4a3a', k: '#2a0402' }));
    else if (gs.length) bigText(x, y, T(0, 0, 104, 'GUARD', { f: 'h', w: 15, c: '#a8dcff', k: '#062a5c' }) + (sh ? T(6, 48, 30, 'โล่ +' + fmtP(sh), { f: 'm', w: 8 }) : ''));
    else bigText(x, y, T(0, 0, 60, 'โจมตีไม่โดน', { f: 'm', b: 600, w: 12, c: '#a8dcff', k: '#062a5c' }));
  });
}
function bigText(x, y, svg) {
  const e = document.createElement('div'); e.className = 'bigt'; const k = LAY[S.lay].bk ? 1 : 0.45; e.style.left = x + 'px'; e.style.top = y + 'px'; e.innerHTML = VGKit.sv(svg); $('#pops').appendChild(e);
  e.animate(VGKit.M.frames(1.4, 40, t => ({ transform: 'rotate(-5deg) scale(' + (k * (1.5 - .5 * VGKit.M.easeOut(t / .18))).toFixed(3) + ')', opacity: 1 - VGKit.clamp((t - 1.1) / .3) })), { duration: 1400 / S.speed, fill: 'forwards' }).onfinish = () => e.remove();
}
const POPC = { bad: '#ff8a7a', ok: '#8ff0b8', skl: '#ffd24a' };
function pop(x, y, text, cls) {
  const e = document.createElement('div'); cls = cls || ''; e.className = 'pop ' + cls; const c = POPC[cls.split(' ')[0]] || '#ffe838'; const num = /^[+\-\d]+$/.test(text); const s = (/big/.test(cls) ? 52 : 34) * (LAY[S.lay].bk ? 1 : 0.7);
  e.innerHTML = VGKit.sv(VGKit.TT(0, 0, s, esc(text), { f: num ? 'p' : 'h', a: 'middle', w: s * .24, c, i: num ? 0 : 1 })); e.style.left = x + 'px'; e.style.top = y + 'px'; $('#pops').appendChild(e); const M = VGKit.M;
  e.animate(M.frames(1.15, 24, t => ({ transform: 'translateY(' + (-34 * M.easeOut(t / 1.1)).toFixed(1) + 'px) scale(' + (1.45 - .45 * M.easeOut(t / .2)).toFixed(3) + ')', opacity: VGKit.clamp(t / .06) * (1 - VGKit.clamp((t - .8) / .35)) })), { duration: 1150 / Math.min(S.speed, 2.5), fill: 'forwards' }).onfinish = () => e.remove();
}
function popAt(iid, text, cls, dy) { const p = S.pl[iid]; if (p) pop(p.x, p.y + (dy || -40) * (p.k || 1), text, cls); }
/* a slanted band across the middle: in fast, soft stop, out fast. It never takes a click and nothing waits for it */
const BAN = { me: '#ff1478', opp: '#5a7396', gold: '#ffb52e', 't-crit': '#ffb52e', 't-draw': '#ff6a50', 't-front': '#4aa4ff', 't-heal': '#4ed89a', 't-over': '#a07aff', small: '#4aa4ff' };
function cutin(title, sub, cls, ms) {
  const e = $('#cutin'); const c = BAN[String(cls || 'me').split(' ').find(x => BAN[x])] || BAN.me; const T = VGKit.TT; const M = VGKit.M; const life = Math.max(1000, Math.min(1600, (ms || 1000) * 1.45)) / S.speed; const W = Math.max(1, Math.min(1, 20 / Math.max(1, String(title).length))); const s = Math.min(170, 1500 / Math.max(6, String(title).length) * 1.45 * W);
  e.innerHTML = '<div class="bn"><img class="rg" alt="" src="' + VGKit.simg('bn' + c, '-330 -330 660 660', () => VGKit.FX.ring(300, c, 8, 20)) + '"><div class="bb">' + VGKit.sv('<path d="M-900 330H2500V560H-900Z" fill="#030406" fill-opacity=".93"/><path d="M-900 482H2500V536H-900Z" fill="' + c + '" opacity=".55"/><path d="M-900 508H2500V536H-900Z" fill="' + c + '" opacity=".6"/><path d="M-900 536H420l22 -20H1020l18 -16H2500M-900 548H400" stroke="#fff" stroke-width="6" fill="none"/><path d="M-900 330H2500M-900 342H700l14 12H1100" stroke="' + c + '" stroke-width="4" fill="none"/>' + T(800, 492 - (170 - s) * .3, s, title, { f: 'h', a: 'middle', w: s * .12, c: 'url(#sil)' }) + (sub ? T(800, 602, 34, sub, { f: 'm', a: 'middle', w: 8 }) : '')) + '</div></div>';
  const x = 1750 + S.ex * 2; const low = lowMotion();
  e.querySelector('.bb').animate(M.frames(1, 48, u => { const [k, o] = M.banner(u); return { transform: 'translateX(' + (low ? 0 : k * x).toFixed(0) + 'px) rotate(-4deg)', opacity: o }; }), { duration: life, fill: 'forwards' });
  e.querySelector('.rg').animate(M.frames(1, 24, u => ({ transform: 'rotate(' + (u * 80).toFixed(1) + 'deg)', opacity: .75 * VGKit.clamp(u / .15) * (1 - VGKit.clamp((u - .72) / .28)) })), { duration: life, fill: 'forwards' });
  clearTimeout(cutin.t); cutin.t = setTimeout(() => { e.innerHTML = ''; }, life + 60);
}
/* ================= cut scenes =================
   Drive check, damage check, persona ride and the end of the fight: black slanted bars, the card in front of the wheel, a big word and a panel. A click goes on at once; the rules, the bot and an online room never wait for it. */
const Cut = {
  t: 0, bg: {}, raf: 0,
  /* the field as a small blurred picture, made once per colour: moving a live blur would cost every frame */
  back() {
    const c = matColor(); if (this.bg[c]) return; const im = new Image(); im.onload = () => { const v = document.createElement('canvas'); v.width = 192; v.height = 108; const x = v.getContext('2d'); x.filter = 'blur(2.2px) brightness(.62)'; x.translate(96, 54); x.rotate(-.1); const k = 192 / im.width * 1.9; x.scale(k, k); x.drawImage(im, -im.width * .52, -im.height * .5); this.bg[c] = v.toDataURL('image/webp', .8); const b = $('#cutsc .cs-bg'); if (b && !b.style.backgroundImage) b.style.backgroundImage = 'url(' + this.bg[c] + ')'; }; im.src = VGKit.art('field/' + c);
  },
  /* the circuit lines shoot out of the wheel, slow down and stay */
  lines(cv, x0, col, sd) {
    cancelAnimationFrame(this.raf); const w = 1600 + 2 * S.ex, h = 900 + 2 * S.ey, q = Math.min(1, S.k * Math.min(1.25, devicePixelRatio || 1)); cv.style.cssText = 'left:' + -S.ex + 'px;top:' + -S.ey + 'px;width:' + w + 'px;height:' + h + 'px'; cv.width = Math.round(w * q); cv.height = Math.round(h * q);
    const c = cv.getContext('2d'), L = FXC.lines(405, 1150, sd, 20), t0 = performance.now(), E = VGKit.M.easeOut; const low = lowMotion();
    const draw = () => { const t = low ? 9 : (performance.now() - t0) * S.speed / 1000; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(q, 0, 0, q, (x0 + S.ex) * q, (452 + S.ey) * q); FXC.burst(c, L, col, -1 + 1.05 * E(t / 1.3, 3)); FXC.bits(c, 760, col, sd + 1, .5 + .5 * E(t / 1.6), 60); if (t < 1.7 && cv.isConnected) this.raf = requestAnimationFrame(draw); };
    draw();
  },
  /* the two black slanted bars with the title in both; every letter is a piece of its own, so the title can be written in */
  bars(o) {
    const word = (tx, ty, an) => '<g transform="translate(' + tx + ' ' + ty + ') rotate(-4.200) skewX(-14)"><text text-anchor="' + an + '" font-family="CK" font-weight="700" fill="' + o.tc + '" letter-spacing="-1">' + o.title.split(' ').map((w, i) => w.split('').map((c, j) => '<tspan class="lt" font-size="' + (j ? 70 : 96) + '"' + (i && !j ? ' dx="22"' : '') + '>' + c + '</tspan>').join('')).join('') + '</text></g>';
    return '<div class="cs-t">' + VGKit.sv('<path d="M-900 -900H2500V-43L1600 6L812 58L788 116L0 168L-900 218Z" fill="#030406"/><path d="M2500 -35L1600 14L820 65L796 123L0 176L-900 228" fill="none" stroke="' + o.lc + '" stroke-width="7"/>' + word(44, 126, 'start')) + '</div>'
      + '<div class="cs-d">' + VGKit.sv('<path d="M2500 1800H-900V944L0 894L770 842L794 784L1600 730L2500 678Z" fill="#030406"/><path d="M-900 936L0 886L762 835L786 777L1600 722L2500 670" fill="none" stroke="' + o.lc + '" stroke-width="7"/>' + word(1562, 838, 'end')) + '</div>';
  },
  /* o: title · tc its colour · lc colour of the bars' edge · wheel · no card number · x centre of the wheel · big [small line, large line, size, font] · panel html · py its top · buttons html · ms (0 = stays) */
  show(o) {
    const e = $('#cutsc'); const T = VGKit.TT, M = VGKit.M; const x = o.x || 560; const col = VGKit.PL[o.wheel][1]; const sp = Math.min(S.speed, 6); const low = lowMotion(); clearTimeout(this.t); this.back(); const id = this.id = (this.id || 0) + 1; const c = matColor();
    const h = '<div class="cs-bg"' + (this.bg[c] ? ' style="background-image:url(' + this.bg[c] + ')"' : '') + '></div><canvas></canvas>' + VGKit.wheel(o.wheel, 392, { cls: 'cs-w', st: 'left:' + (x - 415.5) + 'px;top:36.500px' })
      + (o.no ? '<div class="cs-c" style="left:' + x + 'px;top:452px"><div>' + staticCard(o.no, true) + '</div></div>' : '')
      + this.bars(o)
      + (o.big ? '<div class="cs-b" style="left:930px;top:' + (o.by || 424) + 'px"><img alt="" src="' + VGKit.simg('cbeam', '-120 -90 1100 260', () => '<defs><filter id="a" filterUnits="userSpaceOnUse" x="-120" y="-90" width="1100" height="260"><feGaussianBlur stdDeviation="22"/></filter><filter id="b" filterUnits="userSpaceOnUse" x="-120" y="-90" width="1100" height="260"><feGaussianBlur stdDeviation="4"/></filter></defs><path d="M-60 34H900" stroke="#f4ff5a" stroke-width="60" filter="url(#a)" opacity=".7"/><path d="M-60 40H900" stroke="#fffde0" stroke-width="8" filter="url(#b)"/>') + '">' + VGKit.sv((o.big[0] ? T(-40, -o.big[2] * .86, 42, o.big[0], { f: 'h', w: 9, c: '#fff36a' }) : '') + T(0, 0, o.big[2], o.big[1], { f: o.big[3] || 'h', b: o.big[3] === 'm' ? 600 : 800, w: o.big[2] * .15, c: 'url(#yl2)', sp: o.big[3] === 'm' ? null : -1 })) + '</div>' : '')
      + (o.panel ? '<div class="cs-p" style="top:' + (o.py || 500) + 'px">' + o.panel + '</div>' : '') + (o.buttons || '');
    const put = () => {
      if (this.id !== id) return; e.innerHTML = h; e.hidden = false; e.className = o.ms ? '' : 'stay'; e.style.opacity = ''; e.getAnimations().forEach(a => a.cancel()); this.lines(e.querySelector('canvas'), x, col, o.sd || 5); if (low) return;
      const go = (q, f, sec) => { const n = e.querySelector(q); if (n) n.animate(M.frames(sec || 1.1, 40, f), { duration: (sec || 1.1) * 1000 / sp, fill: 'backwards' }); };
      go('.cs-t', t => ({ transform: 'translate(' + (-(1 - M.easeOut(t / .34)) * 520).toFixed(1) + 'px,' + (-(1 - M.easeOut(t / .34)) * 60).toFixed(1) + 'px)' })); go('.cs-d', t => ({ transform: 'translate(' + ((1 - M.easeOut(t / .34)) * 520).toFixed(1) + 'px,' + ((1 - M.easeOut(t / .34)) * 60).toFixed(1) + 'px)' }));
      go('.cs-w', t => ({ transform: 'scale(' + (.72 + .28 * M.spring(t, .7, 9)).toFixed(3) + ') rotate(' + (-50 * (1 - M.easeOut(t / 1))).toFixed(1) + 'deg)', opacity: VGKit.clamp(t / .12) }));
      go('.cs-c', t => { const k = M.spring(t - .12, .6, 9); return { transform: 'translate(' + (-(1 - k) * 620).toFixed(1) + 'px,' + ((1 - k) * 90).toFixed(1) + 'px) rotate(' + (-(1 - k) * 22).toFixed(2) + 'deg)', opacity: VGKit.clamp((t - .1) / .1) }; }, 1.3);
      go('.cs-b', t => { const k = M.spring(t - .34, .68, 9); return { transform: 'translateX(' + ((1 - k) * 700).toFixed(1) + 'px)', opacity: VGKit.clamp((t - .32) / .1) }; }, 1.4); go('.cs-p', t => { const k = M.spring(t - .52, .74, 8); return { transform: 'translateX(' + ((1 - k) * 640).toFixed(1) + 'px)', opacity: VGKit.clamp((t - .5) / .1) }; }, 1.5);
      e.querySelectorAll('.cs-k').forEach((b, i) => b.animate([{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 320 / sp, delay: (900 + i * 90) / sp, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }));
      const cd = e.querySelector('.cs-c > div'); if (cd) cd.animate(M.frames(7.392, 32, t => ({ transform: 'translateY(' + (Math.sin(t * 1.7) * 5).toFixed(2) + 'px) rotate(-3deg) scale(3)' })), { duration: 7392, iterations: Infinity });   // floats while it stays
    };
    /* a black slanted sheet sweeps across; the scene is changed while it covers everything */
    if (low) put(); else {
      const w = document.createElement('div'); w.className = 'cs-s'; w.style.setProperty('--c', o.sweep || col); $('#sweeps').replaceChildren(w); const X = 2350 + S.ex * 2;
      w.animate(M.frames(.6, 30, t => ({ transform: 'translateX(' + ((M.easeInOut(t / .6) * 2 - 1) * X).toFixed(0) + 'px) skewX(-16deg)' })), { duration: 600 / sp, fill: 'both' }).onfinish = () => w.remove(); setTimeout(put, 300 / sp);
    }
    if (o.ms) this.t = setTimeout(() => this.hide(), o.ms / S.speed);
  },
  hide(now) { if (Check.on) return Check.end(now); clearTimeout(this.t); this.id = (this.id || 0) + 1; const e = $('#cutsc'); cancelAnimationFrame(this.raf); if (e.hidden) return; const done = () => { e.hidden = true; e.innerHTML = ''; }; if (now || lowMotion()) return done(); e.classList.add('out'); const id = this.id; e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 / Math.min(S.speed, 6), fill: 'forwards' }).onfinish = () => { if (this.id === id) done(); }; },
};
/* effects in the panel: a drawn icon, the number, and a word under it */
const cutFx = a => '<div class="cs-fx">' + a.map(([ic, n, t]) => '<span style="min-width:' + Math.max(170, 70 + String(n).length * 27) + 'px"><svg class="sv" width="10" height="10" aria-hidden="true">' + (ic === 's' ? VGKit.I.sword(0, -27, 54) : ic === 'c' ? VGKit.I.crit(27, 0, 58) : ic === 'heal' ? '<path d="M18 -26H36V-9H53V9H36V26H18V9H1V-9H18Z" fill="#66dca2" stroke="#000" stroke-width="6" paint-order="stroke" stroke-linejoin="round"/>' : '<g transform="translate(26 4) scale(1.7)">' + VGKit.I.hand() + '</g>') + '</svg><b>' + VGKit.sv(VGKit.TT(0, 0, 54, n, { f: 'p', i: 0, w: 9, c: '#ffe838' })) + '</b><i>' + esc(t) + '</i></span>').join('') + '</div>';
/* ---- drive check and damage check on the table itself ----
   The camera leans in to the deck between two black bars, goes on to the trigger check zone, the top card rises towards the camera, turns over and lands there; a trigger lights its frame up, its sign rises,
   the vanguard of that player looks in from the left, and a streak of light carries the name. Then the camera goes back. A click or Space ends it at once. (The tall layout keeps the cut scene.) */
const TZONE = [1180.7, 606, 0.8];
const TRIG_COL = { crit: ['#ffe34d', '#fffbc0', 'CRITICAL'], draw: ['#ff5a48', '#ffe2d6', 'DRAW'], front: ['#3ea2ff', '#e0f2ff', 'FRONT'], heal: ['#5fe05a', '#eaffd0', 'HEAL'], over: ['#b07aff', '#f4e6ff', 'OVER'] };
const Check = {
  on: false, skipped: false, v: null, an: null, IN: 950, FLY: 430, HOLD: { trig: 1900, none: 1150 },
  can() { return S.lay === 'land'; },
  tf: v => 'translate(' + v.tx.toFixed(1) + 'px,' + v.ty.toFixed(1) + 'px) rotate(' + v.r.toFixed(2) + 'deg) scale(' + v.s.toFixed(3) + ') translate(' + (-v.cx).toFixed(1) + 'px,' + (-v.cy).toFixed(1) + 'px)',
  /* the camera: the stage point (cx, cy) is shown at (tx, ty), turned by r, s times as large */
  cam(to, sec, done) {
    const c = $('#cam'); const a = this.v || { cx: to.cx, cy: to.cy, tx: to.cx, ty: to.cy, r: 0, s: 1 }; const old = this.an; const E = VGKit.M.easeInOut; c.style.transformOrigin = '0 0'; c.style.willChange = 'auto';
    this.v = to; this.an = c.animate(VGKit.M.frames(1, 24, u => { const k = E(u), q = {}; for (const x in to) q[x] = mix(a[x], to[x], k); return { transform: this.tf(q) }; }), { duration: lowMotion() ? 1 : sec * 1000 / S.speed, fill: 'forwards' }); if (old) old.cancel(); if (done) this.an.onfinish = done;
  },
  start(e) {
    if (this.on) this.end(true); clearTimeout(this.t); $('#stage').classList.remove('trg'); const L = LAY.land, drive = /^drive/.test(e.reason), p = e.p, far = p !== S.viewer; const c = e.snap.cards[e.iid]; this.on = true; this.skipped = false; this.trig = c ? C[c.no].trigger : null;
    const d = scrOf(p, L.deck, 4), z = scrOf(p, TZONE, 4); this.z = z; this.drive = drive;
    this.cam({ cx: d[0] * .6 + z[0] * .4, cy: d[1] * .6 + z[1] * .4, tx: far ? 740 : 860, ty: 440, r: -5, s: far ? 2.7 : 2.2 }, .4); $('#stage').classList.add('chk');
    const o = $('#cutsc'); clearTimeout(Cut.t); Cut.id = (Cut.id || 0) + 1; o.getAnimations().forEach(a => a.cancel()); o.style.opacity = ''; o.className = 'chk'; o.hidden = false; const lc = drive ? '#c0142c' : '#1f55e0';
    o.innerHTML = '<div class="ck-in"></div>' + Cut.bars({ title: drive ? 'DRIVE CHECK' : 'DAMAGE CHECK', tc: drive ? '#d568b6' : '#ff3b40', lc }); if (lowMotion()) return; const sp = S.speed;
    o.querySelector('.cs-t').animate([{ transform: 'translate(-90px,-240px)' }, { transform: 'none' }], { duration: 300 / sp, easing: 'cubic-bezier(.2,.8,.2,1)' }); o.querySelector('.cs-d').animate([{ transform: 'translate(90px,240px)' }, { transform: 'none' }], { duration: 300 / sp, easing: 'cubic-bezier(.2,.8,.2,1)' });
    for (const q of ['.cs-t', '.cs-d']) o.querySelectorAll(q + ' .lt').forEach((t, i) => { t.animate([{ fillOpacity: 0 }, { fillOpacity: 0, offset: .9 }, { fillOpacity: 1 }], { duration: (200 + i * 24) / sp }); t.animate([{ fillOpacity: 0, fill: '#fff' }, { fillOpacity: 1, fill: '#fff' }], { duration: 170 / sp, delay: (820 + i * 26) / sp }); });
  },
  /* the camera goes on to the check zone while the card is in the air */
  pan() { this.cam({ cx: this.z[0], cy: this.z[1], tx: this.trig ? 1060 : 800, ty: this.trig ? 400 : 430, r: -6, s: 3.1 }, .36); },
  /* o: t trigger · vg number of the vanguard · fx short lines · cnt which check this is · res what happens to the card without a trigger */
  show(o) {
    const box = $('#cutsc .ck-in'); if (!box) return; const T = VGKit.TT, I = VGKit.I, M = VGKit.M, sp = S.speed, low = lowMotion(); const go = (q, f, opt) => { if (!low) box.querySelectorAll(q).forEach((n, i) => n.animate(f, Object.assign({ fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }, opt, { duration: opt.duration / sp, delay: ((opt.delay || 0) + i * (opt.gap || 0)) / sp }))); };
    if (!o.t) { box.innerHTML = '<div class="ck-n no"><b>' + esc(o.res) + '</b><span>' + esc(o.cnt) + '</span></div>'; go('.ck-n', [{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'none' }], { duration: 260 }); wave(this.z[0], this.z[1], '#dfe6ee', .32, { soft: true }); return; }
    const [col, pale, name] = TRIG_COL[o.t]; $('#stage').style.setProperty('--tc', col); $('#stage').classList.add('trg');
    const mark = o.t === 'crit' ? I.crit(0, -8, 62) : o.t === 'heal' ? '<path transform="translate(-27 -8)" d="M18 -26H36V-9H53V9H36V26H18V9H1V-9H18Z" fill="#fff" stroke="#0a2a10" stroke-width="6" paint-order="stroke" stroke-linejoin="round"/>' : o.t === 'draw' ? '<g transform="translate(4 -2) scale(1.55)">' + I.hand() + '</g>' : o.t === 'front' ? I.sword(-30, -38, 60) : '<path d="M0 -44L10 -18L38 -20L18 0L30 26L0 12L-30 26L-18 0L-38 -20L-10 -18Z" fill="#fff" stroke="#24104a" stroke-width="6" paint-order="stroke" stroke-linejoin="round"/>';
    const sign = VGKit.sv('<path d="' + VGKit.hex(0, -4, 66) + '" fill="#05070b" fill-opacity=".82" stroke="' + col + '" stroke-width="5"/><path d="' + VGKit.hex(0, -4, 56) + '" fill="' + col + '" fill-opacity=".28" stroke="' + pale + '" stroke-width="1.500"/>' + mark + T(0, 84, 30, name, { f: 'h', a: 'middle', w: 7, c: pale }));
    box.innerHTML = (o.vg ? '<div class="ck-v ' + (this.drive ? 'dr' : 'dm') + '"><div>' + staticCard(o.vg, true) + '</div></div>' : '')
      + '<i class="ck-l"></i><div class="ck-i"><div class="g">' + sign + '</div><div class="g">' + sign + '</div><div>' + sign + '</div></div>'
      + '<div class="ck-g">' + VGKit.sv('<defs><linearGradient id="tgc" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="' + pale + '"/><stop offset=".85" stop-color="' + col + '"/></linearGradient></defs>' + T(-46, -78, 40, 'GET TRIGGER', { f: 'h', w: 9, c: pale }) + T(0, 0, 88, TRIG_CUT[o.t][0], { f: 'h', w: 13, c: 'url(#tgc)', sp: -1 })) + '</div>'
      + '<div class="ck-n"><b>' + o.fx.map(esc).join('<i></i>') + '</b><span>' + esc(o.cnt) + '</span></div>';
    go('.ck-v', [{ transform: 'translateX(-760px)' }, { transform: 'none' }], { duration: 240 }); go('.ck-l', [{ transform: 'rotate(-5deg) scale(0,.2)', opacity: 1 }, { transform: 'rotate(-5deg) scale(1,1.7)', opacity: 1, offset: .5 }, { transform: 'rotate(-5deg)', opacity: 1 }], { duration: 380 });
    go('.ck-g', [{ transform: 'translateX(420px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: 90 }); go('.ck-n', [{ opacity: 0, transform: 'translateX(80px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 260 });
    go('.ck-i > div:last-child', [{ transform: 'translateY(70px) scale(.4)', opacity: 0, filter: 'brightness(4)' }, { transform: 'translateY(0) scale(1.12)', opacity: 1, filter: 'brightness(2.4)', offset: .55 }, { transform: 'none', opacity: 1, filter: 'none' }], { duration: 420 });
    go('.ck-i > .g', [{ transform: 'scale(1)', opacity: 0 }, { transform: 'translateY(6px) scale(1.05)', opacity: .5, offset: .15 }, { transform: 'translateY(34px) scale(1.3)', opacity: 0 }], { duration: 900, delay: 330, gap: 240 });
    const [x, y] = this.z; wave(x, y, col, .46, { soft: true }); if (!low) FXC.add({ x: x - 26, y: y - 8, sec: 1.5, draw(c, t) { const r = VGKit.rnd(77); for (let i = 0; i < 26; i++) { const a = r() * 6.28, s = 20 + r() * 80, k = t / (.7 + r() * .8), q = .8 + r() * 1.5; if (k > 1) { r(); continue; } c.globalAlpha = (1 - k) * .95; c.fillStyle = r() < .4 ? '#fff' : col; c.beginPath(); c.arc(Math.cos(a) * s * k ** .6, Math.sin(a) * s * .6 * k ** .6 - 22 * k, q, 0, 6.3); c.fill(); } c.globalAlpha = 1; } });
  },
  end(now) {
    if (!this.on) return; this.on = false; this.skipped = true; const st = $('#stage'), c = $('#cam'), v = this.v; const o = $('#cutsc'); clearTimeout(this.t); const bare = () => { if (!this.on) st.classList.remove('chk', 'trg'); }; const shut = () => { o.hidden = true; o.className = ''; o.innerHTML = ''; }; const rest = () => { if (this.on) return; if (this.an) this.an.cancel(); this.an = this.v = null; c.style.transformOrigin = c.style.willChange = ''; };
    if (now || lowMotion() || !v) { bare(); shut(); return rest(); }
    this.t = setTimeout(bare, 340 / S.speed); this.cam({ cx: v.cx, cy: v.cy, tx: v.cx, ty: v.cy, r: 0, s: 1 }, .5, rest); c.style.willChange = 'transform'; const id = Cut.id = (Cut.id || 0) + 1; o.classList.add('out'); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 / S.speed, fill: 'forwards' }).onfinish = () => { if (Cut.id === id) { shut(); o.getAnimations().forEach(x => x.cancel()); } };
  },
};
const TRIG_CUT = { crit: ['Critical Trigger', 'amber'], draw: ['Draw Trigger', 'coral'], front: ['Front Trigger', 'sky'], heal: ['Heal Trigger', 'mint'], over: ['Over Trigger', 'lav'] };
const CUT_MS = { trig: 2500, none: 1500, persona: 2900 };
function cutCheck(e) {
  const sn = e.snap, drive = e.kind === 'drive', b = sn.battle; const k = S.game.battleNo + ':' + e.kind + ':' + e.p + ':' + sn.turnNo; const n = (S.chk && S.chk.k === k ? S.chk.n : 0) + 1; S.chk = { k, n }; const me = S.mode !== 'solo' && e.p === S.viewer; const t = e.trigger, d = C[e.no]; const pw = '+' + fmtP(d.triggerPower || (t === 'over' ? 100000000 : 10000));
  let of = ''; if (drive && b && S.game.cards[b.attacker]) { try { const m = S.game.stat(S.game.cards[b.attacker]).drive; if (m >= n) of = ' จาก ' + m; } catch (x) { /* the unit has left the field */ } }
  const cnt = drive ? 'ไดรฟ์ใบที่ ' + n + of : (me ? 'คุณ' : S.mode === 'solo' ? sn.players[e.p].name : 'คู่แข่ง') + 'รับดาเมจ ' + (sn.players[e.p].damage.length + 1);
  const pick = 'ยูนิทที่เลือก'; const F = { crit: [['c', '+1', pick], ['s', pw, pick]], draw: [['h', '+1', 'จั่วการ์ด'], ['s', pw, pick]], front: [['s', pw, 'แถวหน้าทุกใบ']], heal: sn.players[e.p].damage.length && sn.players[e.p].damage.length >= sn.players[1 - e.p].damage.length ? [['heal', '-1', 'ฮีลดาเมจ'], ['s', pw, pick]] : [['s', pw, pick]], over: [['h', '+1', 'จั่วการ์ด'], ['s', '+100000000', pick]] };
  if (Check.can()) { if (!Check.on) return; const v = sn.cards[sn.players[e.p].circles.V]; const nm = { c: 'คริติคอล ', s: 'พลัง ', h: 'จั่ว ', heal: 'ฮีลดาเมจ ' }; return Check.show({ t, vg: v && v.no, cnt, res: drive ? 'ไม่มีทริกเกอร์ เข้ามือ' : 'ไม่มีทริกเกอร์', fx: t ? F[t].map(x => nm[x[0]] + (x[0] === 'h' ? x[1].slice(1) + ' ใบ' : x[0] === 'heal' ? '1 ใบ' : x[1])) : [] }); }
  Cut.show({ title: drive ? 'DRIVE CHECK' : 'DAMAGE CHECK', tc: drive ? '#d568b6' : '#ff3b40', lc: drive ? '#c0142c' : '#1f55e0', wheel: t ? TRIG_CUT[t][1] : drive ? 'silver' : 'coral', no: e.no, sd: 3 + n * 2, ms: t ? CUT_MS.trig : CUT_MS.none,
    big: t ? ['GET TRIGGER', TRIG_CUT[t][0], 75] : null, py: t ? 500 : 390, panel: t ? cutFx(F[t]) + '<p class="n">' + esc(cnt) + '</p>' : '<p class="t">' + (drive ? 'ไม่มีทริกเกอร์ เข้ามือ' : esc(cnt)) + '</p><p class="n">' + (drive ? esc(cnt) : 'ไม่มีทริกเกอร์') + '</p>' });
}
function cutPersona(e) {
  const v = e.snap.cards[e.snap.players[e.p].circles.V]; let pw = '10000', dr = '1'; try { const g = S.game, plus = g.hasFlag(e.p, 'personaPlus'); if (plus || g.hasFlag(e.p, 'personaPw')) pw = '15000'; if (plus) dr = '2'; } catch (x) { /* keeps the printed rule */ }
  Cut.show({ title: 'PERSONA RIDE', tc: '#ffd24a', lc: '#8a1fc0', wheel: 'pink', no: v && v.no, sd: 11, ms: CUT_MS.persona, big: ['RIDE BONUS', 'Power +' + pw, 82], panel: cutFx([['s', '+' + pw, 'แถวหน้าทุกใบ'], ['h', '+' + dr, 'จั่วการ์ด']]) });
}
/* a wait that a click on a cut scene can end */
function nap(ms) { return new Promise(done => { const t = setTimeout(end, ms); function end() { clearTimeout(t); S.skip = null; done(); } S.skip = end; }); }
function banner(text, sub) { cutin(text, sub, 'gold', 1000); }
/* which skill is working: a panel that slides in at the lower right */
function skillToast(p, name, zone, label) {
  document.querySelectorAll('#hud .sk').forEach(x => x.remove()); const e = document.createElement('div'); e.className = 'sk' + (p === S.viewer ? '' : ' opp');
  e.innerHTML = (zone === 'VC' ? 'สกิลแวนการ์ดทำงาน' : 'สกิลทำงาน') + '<small>' + esc(name) + (label ? '<br>' + esc(label) : '') + '</small>'; $('#hud').appendChild(e); const M = VGKit.M;
  e.animate(M.frames(1.7, 40, t => ({ transform: 'translateX(' + ((1 - M.easeOut(t / .2)) * 560 + M.easeOut((t - 1.5) / .2, 1) * 60).toFixed(0) + 'px)', opacity: 1 - VGKit.clamp((t - 1.5) / .2) })), { duration: 1700 / Math.min(S.speed, 2.5), fill: 'forwards' }).onfinish = () => e.remove();
}
function mark(iid, cls, ms) { const el = S.els[iid]; if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
/* with Japanese names on: names of this fight's cards inside log lines and questions are swapped as well (longest first) */
function shownText(t) {
  if (!VG.showJp || !t || !S.game) return t; if (!S.game.jpMap) { const m = new Map(); for (const k in S.game.cards) { const d = C[S.game.cards[k].no]; if (d && d.jname && d.jname !== d.name) m.set(d.name, d.jname); } S.game.jpMap = [...m].sort((a, b) => b[0].length - a[0].length); }
  for (const [en, jp] of S.game.jpMap) if (t.includes(en)) t = t.split(en).join(jp); return t;
}
function logLine(text, cls) { text = shownText(text); const l = $('#log'); const e = document.createElement('div'); e.className = cls || ''; e.textContent = text; l.appendChild(e); l.scrollTop = l.scrollHeight; }
function dur(e) {
  let d;
  switch (e.t) {
    case 'move': d = e.reason === 'draw' ? (S.snap && S.snap.turnNo === 0 ? 70 : 220) : e.reason === 'guardEnd' ? 70 : /Check$/.test(e.reason) ? 110 : e.reason === 'mulligan' ? 90 : e.reason === 'ride' && e.to === 'VC' ? 750 : e.to === 'RC' && e.from !== 'RC' ? 560 : e.to === 'GC' ? 320 : e.to === 'damage' ? 460 : 280; break;
    case 'check': d = Check.can() ? (Check.on ? Check.HOLD[e.trigger ? 'trig' : 'none'] : 0) : e.trigger ? CUT_MS.trig : CUT_MS.none; break;
    case 'attack': d = 650; break; case 'result': d = 1500; break; case 'ability': d = 760; break; case 'stand': d = e.iid != null && S.snap && S.snap.phase !== 'stand' ? 260 : 50; break;
    case 'phase': d = e.phase === 'stand' || e.phase === 'draw' || e.phase === 'mulligan' ? 140 : e.phase === 'battle' ? 520 : 300; break;
    case 'turn': d = 1050; break; case 'mod': d = 240; break; case 'cost': case 'energy': d = 220; break;
    case 'marker': d = 420; break;
    case 'persona': d = CUT_MS.persona; break; case 'standup': d = 1100; break; case 'state': d = 900; break; case 'reveal': d = 800; break; case 'lock': d = 450; break; case 'shuffle': d = 110; break;
    default: d = 50;
  }
  return d / S.speed;
}
const PH_TH = { ride: 'ไรด์เฟส', main: 'เมนเฟส', battle: 'แบทเทิลเฟส' };
const whoseTurn = (sn, p) => (S.mode !== 'solo' && p === S.viewer ? 'เทิร์นของคุณ' : 'เทิร์นของ ' + sn.players[p].name);
function fx(e) {
  const L = LAY[S.lay]; const sn = e.snap; const side = p => (p === S.viewer ? 'me' : 'opp'); const K = L.bk ? 1 : 0.6;
  const at = (q, col, k, o) => wave(q[0], q[1], col, (k || 1) * K * (q[2] || 1), o); const card = (iid, col, k) => { const p = S.pl[iid]; if (p) wave(p.x, p.y, col, (k || .7) * K * (p.k || 1), { soft: true }); };
  switch (e.t) {
    case 'turn': Glow.surge(); cutin('TURN ' + e.n, whoseTurn(sn, e.p), side(e.p), 1000); logLine('เทิร์น ' + e.n + ' ' + sn.players[e.p].name, 't'); break;
    case 'standup': cutin('FIGHT!', 'เริ่มไฟท์', 'me', 1100); break;
    case 'phase': if (PH_TH[e.phase] && sn.turnNo > 0 && !(e.phase === 'battle' && sn.turnNo === 1)) cutin(PH_BIG[e.phase], PH_TH[e.phase] + ' ' + whoseTurn(sn, e.p), side(e.p), 1100); break;
    case 'persona': cutPersona(e); break;
    case 'move': {
      if (e.from === 'RC' && e.fromPos && L.circles[e.fromPos] && (e.to === 'drop' || e.to === 'gone' || e.to === 'bind') && e.reason !== 'ride') { const q = scrOf(e.p, L.circles[e.fromPos], 4); at(q, '#ff8a7a', .7, { soft: true }); pop(q[0], q[1] - 34 * q[2], e.to === 'bind' ? 'BIND' : 'RETIRE', 'bad'); }
      else if (e.from === 'RC' && e.fromPos && L.circles[e.fromPos] && e.to === 'hand') { const q = scrOf(e.p, L.circles[e.fromPos], 4); at(q, '#58d0ff', .7, { soft: true }); pop(q[0], q[1] - 30 * q[2], 'RETURN'); }
      else if (e.to === 'damage' || (e.from === 'damage' && e.to === 'drop')) { const heal = e.from === 'damage'; const D = L.damage; const q = scrOf(e.p, D.box ? [D.box[0], D.box[1]] : [D.x, D.y + D.step * 2], 4); at(q, heal ? '#66dca2' : '#ff6a4a', .8, { soft: true }); if (heal) pop(q[0], q[1] - 40 * q[2], 'HEAL', 'ok big'); }
      break;
    }
    case 'check': cutCheck(e); showDetail(e.no); break;
    case 'attack': S.result = null; break;
    case 'result': { const k = e.attacker + ':' + S.game.battleNo; const again = S.result && S.result.k === k; S.result = { k, hit: e.hit || (again && S.result.hit) }; renderClash(sn); if (!again) strike(e); break; }
    case 'ability': { mark(e.iid, 'hl', 750); card(e.iid, '#ffd75a', .8); const c = sn.cards[e.iid]; if (c) { showDetail(e.no, e.iid); const ab = e.idx != null && S.game && S.game.cards[e.iid] ? S.game.getAb(S.game.cards[e.iid], e.idx) : null; skillToast(e.p, dn(C[e.no]), c.zone, ab && ab.label); } break; }
    case 'stand': { const c = e.iid != null ? sn.cards[e.iid] : null; if (c && !c.rest && sn.phase !== 'stand') { card(e.iid, '#ffe34d', .7); popAt(e.iid, 'STAND', 'ok', -24); } break; }
    case 'mod': { const m = e.mod; const a = []; if (m.power) a.push((m.power >= 100000000 ? '+100M' : (m.power > 0 ? '+' : '') + m.power)); if (m.crit) a.push('CRITICAL ' + (m.crit > 0 ? '+' : '') + m.crit); if (m.shield && !m.power) a.push('SHIELD ' + (m.shield > 0 ? '+' : '') + m.shield); if (m.drive) a.push('DRIVE ' + (m.drive > 0 ? '+' : '') + m.drive); if (a.length) { popAt(e.iid, a.join('  '), m.power < 0 ? 'bad' : '', -30); card(e.iid, m.power < 0 ? '#ff6a4a' : m.crit ? '#ffb52e' : '#58d0ff', .6); } break; }
    case 'energy': { const xy = L.crestBox ? [L.crestBox[0], L.crestBox[1]] : L.crest; const q = scrOf(e.p, xy, 4); pop(q[0], q[1] - 30, 'ENERGY ' + (e.n > 0 ? '+' : '') + e.n, e.n > 0 ? 'ok' : ''); break; }
    case 'cost': { const D = L.damage; const q = e.kind === 'SB' ? scrOf(e.p, L.circles.V, 4) : scrOf(e.p, D.box ? [D.box[0], D.box[1]] : [D.x, D.y + D.step * 2], 4); pop(q[0], q[1], ({ CB: 'COUNTER BLAST ', SB: 'SOUL BLAST ', CC: 'COUNTER CHARGE ', SC: 'SOUL CHARGE ' }[e.kind] || e.kind + ' ') + e.n, e.kind === 'CC' ? 'ok' : ''); break; }
    case 'lock': popAt(e.iid, 'LOCK', 'bad'); break;
    case 'unlock': popAt(e.iid, 'UNLOCK', 'ok'); break;
    case 'state': cutin(e.name.toUpperCase(), sn.players[e.p].name, side(e.p), 900); break;
    case 'reveal': if (sn.cards[e.iid]) showDetail(sn.cards[e.iid].no); break;
    case 'shuffle': { const q = scrOf(e.p, L.deck, 20); pop(q[0], q[1] - 40, 'SHUFFLE'); break; }
    case 'marker': { const xy = L.circles[e.k]; if (xy) { const q = scrOf(e.p, xy, 4); at(q, '#ffd75a', .7, { soft: true }); pop(q[0], q[1] - 40 * q[2], e.n > 0 ? 'MARKER' : 'MARKER -1', e.n > 0 ? 'ok' : ''); } break; }
  }
}
/* cards turned over by a skill (revealed from the deck, or looked at by their owner) are shown together in one strip, so the player sees what came up */
function showCards(title, nos, who) {
  const box = $('#revealBar'); if (!box || !nos.length) return;
  clearTimeout(S.revT);
  box.innerHTML = '<div class="rv-h"><b>' + esc(title) + '</b><span>' + esc(who) + ' · ' + nos.length + ' ใบ</span><button type="button" class="rv-x" aria-label="ปิด">' + VGKit.li('close', 18) + '</button></div><div class="rv-row">' + nos.map(no => '<span class="rv-c" data-no="' + esc(no) + '">' + staticCard(no, true) + '<i>' + esc(dn(C[no])) + '</i></span>').join('') + '</div>';
  box.hidden = false; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
  S.revT = setTimeout(() => { box.hidden = true; }, Math.max(3200, 900 * nos.length) / Math.min(S.speed, 2));
}
/* cards our own skill is looking at: the choice that follows shows all of them, top of the deck first, with the ones that cannot be chosen greyed out.
   Only the player whose skill it is ever gets them (S.look); the list ends with the skill, a shuffle or the turn, and a card put back in the deck leaves it */
const lookMine = p => S.mode === 'solo' || p === S.seat;
function lookTrack(e) {
  if (e.t === 'look') S.look = lookMine(e.p) ? (e.iids || []).slice() : null;
  else if (e.t === 'ability' || e.t === 'shuffle' || e.t === 'turn') S.look = null;
  else if (e.t === 'move' && S.look && e.from === 'deck' && e.to === 'deck') S.look = S.look.filter(i => i !== e.iid);
}
const lookPick = (d, look) => !!(d && look && d.kind === 'cards' && lookMine(d.player) && !/^เรียงกลับ/.test(d.title || '') && d.options.some(o => look.includes(o.iid)) && d.options.every(o => look.includes(o.iid) || (S.snap.cards[o.iid] || {}).zone !== 'deck'));
/* what comes of a look, read from the events that follow it: 'pick' = the choice is next, 'none' = everything went back without a choice, '' = something else */
function lookNext(iids, rest) {
  const n = rest.findIndex(x => x.t === 'ability' || x.t === 'turn' || x.t === 'look'); const ev = n < 0 ? rest : rest.slice(0, n); const mv = ev.filter(x => x.t === 'move' && iids.includes(x.iid)); const sh = ev.some(x => x.t === 'shuffle');
  if (n < 0 && !sh && !mv.length && lookPick(S.game.pending, iids)) return 'pick';
  return (sh || mv.length) && mv.every(x => x.to === 'deck') ? 'none' : '';
}
async function lookNone(iids) {   // nothing among them could be chosen: stays until the player goes on (or by itself after a while, so an online fight is never held up)
  const g = S.game, v = { title: 'ดูการ์ดบนสุดของเด็ค', iids, none: true }; openPicker(null, v); const b = $('#picker [data-close]'); if (b) b.focus({ preventScroll: true });
  let left = Math.max(9000, 2200 * iids.length) / S.speed;
  while (S.game === g && S.picker && S.picker.view === v && left > 0) { await sleep(60); if ($('#cardwin').hidden && $('#pause').hidden && !$('#picker .mcard:hover')) left -= 60; }
  if (S.game === g && S.picker && S.picker.view === v) closePicker();
}
/* while a card is being read or the fight is paused nothing goes on, except in an online room */
const holding = () => S.mode !== 'online' && (!$('#cardwin').hidden || !$('#pause').hidden);
async function play(events) {
  const g = S.game;
  for (let k = 0; k < events.length; k++) {
    const e = events[k]; while (holding() && S.game === g) await sleep(90); if (S.game !== g) return;
    if (e.t === 'log') { logLine(e.text, e.p === undefined ? '' : 'p' + e.p); continue; }
    lookTrack(e); if (!e.snap) continue;
    if (e.t === 'reveal') {   // a run of reveals (logs between them included) becomes one strip
      const grp = [e]; let j = k + 1;
      for (; j < events.length; j++) { const x = events[j]; if (x.t === 'log') { logLine(x.text, x.p === undefined ? '' : 'p' + x.p); continue; } if (x.t === 'reveal' && x.p === e.p) { grp.push(x); continue; } break; }
      k = j - 1; const last = grp[grp.length - 1]; S.snap = last.snap; render();
      const nos = grp.map(x => x.snap.cards[x.iid] && x.snap.cards[x.iid].no).filter(Boolean);
      if (nos.length) { showDetail(nos[nos.length - 1]); showCards('การ์ดที่เปิดเผย', nos, last.snap.players[e.p].name); }
      snd(e); await sleep((700 + 120 * nos.length) / S.speed); continue;
    }
    if (e.t === 'look') { S.snap = e.snap; render(); const mine = lookMine(e.p); const nx = mine ? lookNext(e.iids || [], events.slice(k + 1)) : ''; const nos = (e.iids || []).map(i => e.snap.cards[i] && e.snap.cards[i].no).filter(Boolean); if (nx === 'none' && nos.length) await lookNone(e.iids.slice()); else if (nx === 'pick') $('#revealBar').hidden = true; else if (mine && nos.length) showCards('ดูการ์ดบนสุดของเด็ค', nos, e.snap.players[e.own].name); else if (nos.length) logLine(e.snap.players[e.p].name + ' ดูการ์ดบนสุดของเด็ค ' + nos.length + ' ใบ', 'p' + e.p); if (S.game !== g) return; await sleep(250 / S.speed); continue; }
    if (e.t === 'move' && /Check$/.test(e.reason) && Check.can()) {   // the scene starts before the card leaves the deck
      Check.start(e); await nap(Check.IN / S.speed); if (S.game !== g) return; if (Check.on) Check.pan(); S.snap = e.snap; render(); snd(e); if (Check.on) await nap(Check.FLY / S.speed); if (S.game !== g) return; continue;
    }
    S.snap = e.snap;
    if (S.mode === 'solo' && S.view === 'auto' && e.t === 'turn' && S.viewer !== e.p) { S.viewer = e.p; buildZones(); }
    render(); fx(e); if (e.t === 'result') setTimeout(() => snd(e), HIT_AT * 1000 / S.speed); else snd(e);
    await (e.t === 'check' || e.t === 'persona' ? nap : sleep)(dur(e)); if (e.t === 'check' && Check.on) { Check.end(); await sleep(320 / S.speed); }
  }
}

/* ================= game loop ================= */
async function run() {
  if (S.running) { S.again = true; return; }
  S.running = true;
  const g = S.game;
  try {
    for (;;) {
      S.again = false;
      if (S.game !== g) return;
      if (g.events.length) { S.busy = true; renderPrompt(); await play(g.events.splice(0)); if (S.game !== g) return; }
      S.snap = g.snapshot();
      if (g.over || !g.pending) break;
      const d = g.pending;
      if (S.mode === 'online') {
        // each seat keeps its own ordered list of answers; the engine says whose answer comes next
        const raw = Net.lists[d.player][Net.used[d.player]];
        if (raw === undefined) break;
        const sel = raw === '' ? [] : String(raw).split(',').map(Number);
        if (g.validate(sel)) { Net.fail('ข้อมูลห้องไม่ตรงกัน กรุณาเข้าห้องใหม่'); break; }
        const lag = Net.lists[0].length + Net.lists[1].length - g.history.length;
        Net.used[d.player]++;
        if (lag > 4) { g.snapOn = false; g.answer(sel); g.snapOn = true; g.events.length = 0; } else g.answer(sel);
        if (d.player === S.seat) S.sending = false;
        continue;
      }
      if (S.mode === 'bot' && d.player !== S.seat) { S.busy = false; render(); S.busy = true; await sleep(480 / S.speed); while (holding() && S.game === g) await sleep(90); if (S.game !== g) return; g.answer(VG.bot(g, S.level)); save(); continue; }
      break;
    }
  } finally { S.running = false; S.busy = false; }
  if (S.game !== g) return;
  if (S.mode === 'solo' && S.view === 'auto' && g.pending && S.snap.turnNo === 0 && S.viewer !== g.pending.player && g.pending.kind === 'mulligan') { S.viewer = g.pending.player; buildZones(); }
  S.src = null; S.picks = new Set();
  render();
  if (g.over) showEnd(); else present();
  if (S.again) run();
}
function present() {
  const d = pendingForMe();
  if (!d) { const gp = S.game && S.game.pending; if (!(S.man && gp && gp.man && (S.mode === 'solo' || gp.player === S.seat))) S.man = null; closePicker(); return; }
  // a half-automatic skill is waiting: put its card in the detail panel so the player can read what to do by hand
  { const g = S.game; const ab = d.kind === 'yesno' && d.idx != null && d.iid != null && g ? g.getAb(g.cards[d.iid], d.idx) : null; const key = (g ? g.history.length : 0) + ':' + d.iid;
    if ((d.manstep || (ab && ab.assist)) && d.iid != null && S.shownFor !== key && g && g.cards[d.iid]) { S.shownFor = key; showDetail(g.cards[d.iid].no, d.iid); } }
  if (S.man) { if (d.man) { S.picker = null; openManual(); render(); return; } S.man = null; }
  if (needsPicker(d)) openPicker(d); else closePicker();
  render();
}
function submit(sel) {
  const g = S.game; const d = pendingForMe(); if (!d) return;
  if (g.validate(sel)) return;
  closePicker(); S.src = null; S.picks = new Set();
  if (S.mode === 'online') { S.sending = true; renderPrompt(); Net.send(sel).catch(() => { S.sending = false; Net.fail('ส่งคำสั่งไม่สำเร็จ ลองอีกครั้ง'); render(); }); return; }
  g.answer(sel); save(); run();
}
function save() {
  if (S.mode === 'online' || !S.meta) return;
  store.set('vg.save', Object.assign({}, S.meta, { history: S.game.history, turn: S.game.turnNo }));
}
function newLocal(o) {
  S.mode = o.mode; S.seat = o.mode === 'bot' ? 0 : 0; if (o.level && VG.BOT_LEVELS.includes(o.level)) S.level = o.level; S.meta = { mode: o.mode, level: S.level, decks: o.decks.slice(), names: o.names, first: o.first, seed: o.seed };
  store.set('vg.last', { mode: o.mode, decks: o.decks.slice(), level: S.level });
  S.cfg = { seed: o.seed, first: o.first, players: [{ name: o.names[0], deck: VG.DECKS[o.decks[0]] }, { name: o.names[1], deck: VG.DECKS[o.decks[1]] }] };
  let g = null;
  if (o.history && o.history.length) { try { g = VG.Game.replay(S.cfg, o.history); S.look = null; g.events.forEach(lookTrack); g.snapOn = true; g.events.length = 0; } catch (e) { g = null; store.del('vg.save'); } }
  if (!g) { g = new VG.Game(S.cfg); g.snapOn = true; g.start(); }
  openTable(g);
}
function openTable(g) {
  S.game = g; S.running = false; S.busy = false; S.sending = false; S.src = null; S.picks = new Set(); S.picker = null; S.view = S.mode === 'solo' ? setView() : 'auto'; S.slot = { 0: {}, 1: {} }; S.aim = S.over = null; S.result = null; FXC.clear(); $('#pops').innerHTML = ''; $('#cutin').innerHTML = ''; Cut.hide(true); S.chk = null; $('#mFlip').textContent = 'มุมมอง: ' + (S.view === 'auto' ? 'ตามเทิร์น' : g.players[S.view].name + ' อยู่ล่าง');
  for (const k in S.els) S.els[k].remove(); S.els = {};
  $('#log').innerHTML = ''; $('#detail').innerHTML = '';
  $('#endov').hidden = true; closePicker(); S.man = null; $('#pause').hidden = true; if (!$('#cardwin').hidden) closeCard();
  $('#lobby').hidden = true; $('#table').hidden = false;
  $('#mUndo').hidden = S.mode === 'online'; $('#mFlip').hidden = S.mode !== 'solo';
  S.viewer = S.view !== 'auto' ? S.view : S.mode === 'solo' ? (g.events.length ? g.first : g.active) : S.seat;
  // first frame: everything where the first snapshot says it is
  const first = g.events.find(e => e.snap); S.snap = first ? first.snap : g.snapshot();
  applyMat(); pageFit(); S.lay = null; fit(); autoWarm(g);
  run();
}
function undo() {
  if (S.mode === 'online' || S.running || !S.game) return;
  const h = S.game.history.slice(); if (!h.length) return;
  let g;
  for (;;) { h.pop(); g = VG.Game.replay(S.cfg, h); if (S.mode !== 'bot' || !h.length || (g.pending && g.pending.player === S.seat)) break; }
  S.look = null; g.events.forEach(lookTrack); g.snapOn = true; g.events.length = 0; S.game = g; S.snap = g.snapshot(); S.src = null; S.aim = null; S.result = null; FXC.clear(); S.picks = new Set(); closePicker(); S.man = null; $('#endov').hidden = true; Cut.hide(true);
  if (S.mode === 'solo' && S.view === 'auto' && S.viewer !== g.active) { S.viewer = g.active; buildZones(); }
  logLine('ย้อนกลับ 1 การตัดสินใจ', 't'); save(); render(); present();
}
function exitTable() {
  if (S.mode === 'online') Net.leave();
  S.game = null; closePicker(); S.man = null; $('#endov').hidden = true; Cut.hide(true); if (S.skip) S.skip(); $('#table').hidden = true; $('#pause').hidden = true; if (!$('#cardwin').hidden) closeCard(); clearTimeout(S.revT); $('#revealBar').hidden = true; $('#lobby').hidden = false; Home.show(S.mode === 'online' ? 'online' : 'home'); renderLobby(); applyMat();
}
function showEnd() {
  const g = S.game; const o = g.over; const m = $('#endov');
  try { Acct.record(g); } catch (e) { /* history is best effort */ }
  const solo = S.mode === 'solo', tie = o.winner < 0, me = S.seat || 0, won = solo || o.winner === me, W = tie ? null : g.players[o.winner], L = tie ? null : g.players[1 - o.winner];
  const why = o.reason === 'damage' ? 'ดาเมจครบ 6' : 'เด็คหมด'; const v = g.vg(tie ? me : o.winner); const big = tie ? 'เสมอ' : won ? 'ชนะ' : 'แพ้';
  Cut.show({ title: tie ? 'DRAW GAME' : 'WINNER', tc: '#ffe34d', lc: '#c4122a', wheel: tie ? 'sky' : won ? 'amber' : 'coral', no: v ? v.no : null, x: 470, by: 396, py: 448, sd: 17, ms: 0, big: [tie || solo ? '' : won ? 'YOU WIN' : 'YOU LOSE', big, 190, 'm'],
    panel: '<p class="t">' + (tie ? 'แพ้พร้อมกันทั้งสองฝ่าย' : esc(W.name)) + '</p><p class="n">จบเทิร์น ' + g.turnNo + ' ' + (tie ? 'จึงเสมอตามกฎ 1.2.3' : (solo ? esc(L.name) + ' ' : won ? 'คู่แข่ง' : 'คุณ') + why) + '</p>' });
  const B = (k, t, key, cls) => '<button type="button" class="pl6' + (cls || '') + '" data-end="' + k + '">' + t + (key ? VGKit.key(key) : '') + '</button>'; const local = S.mode !== 'online';
  m.innerHTML = '<h2 class="vh end-big">' + big + '</h2><div class="end-r">' + B('edit', 'แก้เด็คนี้', 'F') + B('exit', 'กลับหน้าแรก', 'Esc') + (local ? B('again', 'เล่นอีกครั้ง', '', ' yel') : '') + '</div>' + (local ? '<div class="end-r">' + B('swap', 'สลับฝั่งเริ่ม', '') + B('undo', 'ย้อนกลับ 1 ครั้ง', 'Z') + '</div>' : '');
  m.hidden = false; Sfx.play(S.mode === 'solo' || o.winner === S.seat ? 'win' : 'lose');
  if (S.mode !== 'online') store.del('vg.save');
}

/* ================= picker modal ================= */
/* put the window away to see the table; its button stays on the screen and brings it back (so does Esc) */
function peek(on) { const m = $('#picker'), b = m.querySelector('.peekbtn'); m.classList.toggle('peek', on); if (b) b.textContent = on ? 'กลับไปที่หน้าต่าง' : 'ซ่อนเพื่อดูสนาม'; }
function openPicker(d, view) {
  const m = $('#picker'); S.picker = { d, view };
  const g = S.game;
  let items = view ? view.iids.map(iid => (view.none ? { iid, off: 1 } : { iid })) : d.options.map((o, i) => ({ iid: o.iid, i, o }));
  const all = !view && lookPick(d, S.look) ? S.look.filter(i => (S.snap.cards[i] || {}).zone === 'deck') : null;
  if (all) { const by = new Map(items.map(x => [x.iid, x])); items = all.map(i => by.get(i) || { iid: i, off: 1 }).concat(items.filter(x => !all.includes(x.iid))); }
  else if (!view && d.zone === 'deck') items.sort((a, b) => (C[S.snap.cards[b.iid].no].grade || 0) - (C[S.snap.cards[a.iid].no].grade || 0) || C[S.snap.cards[a.iid].no].name.localeCompare(C[S.snap.cards[b.iid].no].name));
  const cardOf = iid => S.snap.cards[iid] || g.cards[iid];
  const tag = it => { const c = cardOf(it.iid); if (it.off) return 'เลือกไม่ได้'; if (all) return S.picks.has(it.i) ? 'เลือกแล้ว' : 'เลือกได้'; if (it.o && it.o.a === 'intercept') return 'อินเตอร์เซปต์ ' + shieldOf(it.iid); if (it.o && it.o.a === 'blitz') return 'บลิตซ์ออเดอร์'; if (d && d.kind === 'guard') return 'ชิลด์ ' + shieldOf(it.iid); if (c.zone === 'drop') return 'ดรอป'; if (c.zone === 'gzone') return c.faceup ? 'หงาย' : ''; if (c.zone === 'hand') return 'มือ'; if (c.zone === 'damage') return c.faceup ? 'หงาย' : 'คว่ำ'; return ''; };
  const single = !view && d.min === 1 && d.max === 1;
  const title = view ? view.title : (S.mode === 'solo' ? '[' + g.players[d.player].name + '] ' : '') + d.title;
  const sub = view ? (view.none ? 'ดู ' + items.length + ' ใบ ไม่มีใบที่เลือกได้' : items.length + ' ใบ') : d.kind === 'guard' ? guardInfo(d) : (d.min === d.max ? 'เลือก ' + d.min + ' ใบ' : 'เลือก ' + d.min + '–' + d.max + ' ใบ') + (all ? ' ซ้ายสุดคือใบบนสุดของเด็ค' : '');
  const n = S.picks.size;
  m.innerHTML = '<div class="mbox"><h2>' + esc(title) + '</h2><p class="msub" id="pkSub">' + sub + '</p><div class="mgrid' + (all || (view && view.none) ? ' looks' : '') + '">'
    + (items.length ? items.map(it => { const c = cardOf(it.iid); const up = view || d.zone !== 'damage' || c.faceup || true; const va = view && view.acts && view.acts[it.iid]; const card = '<button type="button" class="mcard' + (view ? ' view' : '') + (va ? ' act' : '') + (it.off ? ' off' : '') + (it.i !== undefined && S.picks.has(it.i) ? ' on' : '') + '" data-pk="' + (it.i === undefined ? '' : it.i) + '" data-no="' + esc(c.no) + '">' + staticCard(c.no, up) + '<span class="tagline">' + esc(tag(it)) + '</span></button>'; return va ? '<div class="mact">' + card + va.map(a => '<button type="button" class="btn act sm" data-vi="' + a.i + '">' + esc(a.lb) + '</button>').join('') + '</div>' : card; }).join('') : '<p class="msub">ไม่มีการ์ด</p>')
    + '</div><div class="mfoot"><button type="button" class="btn peekbtn" data-peek="1">ซ่อนเพื่อดูสนาม</button>'
    + (view ? '<button type="button" class="btn pri" data-close="1">' + (view.none ? 'ไปต่อ' : 'ปิด') + '</button>'
      : (single ? '' : '<button type="button" class="btn pri" data-pkok="1"' + (n < d.min || n > d.max || (d.kind === 'guard' && guardBad(d)) ? ' disabled' : '') + '>' + (d.kind === 'guard' ? (n ? 'การ์ด (' + n + ' ใบ)' : 'ไม่การ์ด') : d.kind === 'mulligan' ? (n ? 'เปลี่ยน ' + n + ' ใบ' : 'ไม่เปลี่ยน') : (n ? 'ยืนยัน (' + n + ')' : d.min === 0 ? 'ไม่เลือก' : 'ยืนยัน')) + '</button>'))
    + '</div></div>';
  m.hidden = false; peek(false);
}
function closePicker() { S.picker = null; const m = $('#picker'); m.hidden = true; m.innerHTML = ''; }
function pickToggle(i) {
  const d = S.picker ? S.picker.d : pendingForMe(); if (!d) return;
  if (d.min === 1 && d.max === 1) { submit([i]); return; }
  if (S.picks.has(i)) { S.picks.delete(i); Sfx.play('unselect'); } else { if (S.picks.size >= d.max) { if (d.max === 1) S.picks.clear(); else { Sfx.play('deny'); return; } } S.picks.add(i); Sfx.play('select'); }
  if (S.picker) openPicker(d); else render();
}
function viewZone(p, z) {
  const sn = S.snap; if (!sn) return; const P = sn.players[p];
  if (z === 'deck') return;
  if (z === 'ride' && !(S.mode === 'solo' || p === S.seat)) return;
  const names = { drop: 'ดรอปโซน', order: 'ออเดอร์โซน', damage: 'ดาเมจโซน', soul: 'โซล', removed: 'การ์ดที่นำออกจากเกม', bind: 'ไบนด์โซน', ride: 'ไรด์เด็ค', gauge: 'เกจ', gzone: 'G โซน', memory: 'เมมโมรี่', mbox: 'Monster BOX', prison: 'การ์ดที่ถูกขังในพริซันของคู่ต่อสู้' };
  const hide = (z === 'gzone' || z === 'mbox') && S.mode !== 'solo' && p !== S.seat; const iids = P[z].filter(i => !hide || (sn.cards[i] || {}).faceup);   // the opponent's face-down cards stay unknown
  if (!iids.length && P[z].length) return noteToast(names[z] + ' ของคู่ต่อสู้คว่ำอยู่ทั้งหมด ' + P[z].length + ' ใบ');
  if (z === 'damage') { /* face-down damage is still public information about which card it is */ }
  const acts = pileActs(p, z); if (Object.keys(acts).length) iids.sort((a, b) => (acts[b] ? 1 : 0) - (acts[a] ? 1 : 0));
  openPicker(null, { title: names[z] + ' — ' + P.name + (Object.keys(acts).length ? ' · ใช้สกิลจากการ์ดที่เรืองแสงได้' : ''), iids, acts });
}

/* ================= "do it by hand" tools: carry out what a card says when its skill is not automatic ================= */
const MAN_TABS = [['hand', 'มือ'], ['field', 'สนาม'], ['drop', 'ดรอป'], ['soul', 'โซล'], ['damage', 'ดาเมจ'], ['bind', 'ไบนด์'], ['order', 'ออเดอร์'], ['deck', 'เด็ค'], ['ride', 'ไรด์เด็ค'], ['opp', 'เรียร์การ์ดคู่ต่อสู้']];
const CIRC_TH = { FL: 'หน้าซ้าย', BL: 'หลังซ้าย', BC: 'หลังกลาง', BR: 'หลังขวา', FR: 'หน้าขวา' };
function manList(g, p, tab) {
  const P = g.players[p];
  if (tab === 'field') return g.units(p).map(c => c.iid).concat(P.GC);
  if (tab === 'opp') return g.rcs(1 - p).map(c => c.iid);
  if (tab === 'deck') { const n = S.man.look; if (n == null) return []; if (n > 0) return P.deck.slice(0, n); return P.deck.slice().sort((a, b) => (C[g.cards[b].no].grade || 0) - (C[g.cards[a].no].grade || 0) || C[g.cards[a].no].name.localeCompare(C[g.cards[b].no].name)); }
  return P[tab].slice();
}
function openManual() {
  const g = S.game; const d = pendingForMe(); const m = $('#picker');
  if (!d || !d.man) { S.man = null; return; }
  const p = d.player; const P = g.players[p]; const st = S.man || (S.man = { tab: 'hand', sel: null, until: 0, look: null });
  const M = VG.MAN.op; const DEST = k => VG.MAN.dest.indexOf(k); const KEY = k => VG.MAN.key.indexOf(k);
  const ok = a => !g.validate([-1].concat(a));
  const btn = (label, a, keep) => (ok(a) ? '<button type="button" class="btn sm" data-man="' + a.join(',') + '">' + esc(label) + '</button>' : keep ? '<button type="button" class="btn sm" disabled>' + esc(label) + '</button>' : '');
  const quick = btn('จั่ว 1 ใบ', [M.draw, 1], 1) + btn('โซลชาร์จ 1', [M.sc, 1], 1) + btn('เคาน์เตอร์ชาร์จ 1', [M.cc, 1], 1) + btn('เคาน์เตอร์บลาสต์ 1', [M.cb, 1], 1) + (P.crest.length ? btn('พลังงาน +1', [M.ec, 1], 1) + btn('พลังงาน −1', [M.ec, -1], 1) : '') + btn('ทิ้งใบบนสุดของเด็ค', [M.mill, 1], 1) + btn('สับเด็ค', [M.shuf], 1);
  const count = k => (k === 'deck' ? P.deck.length : manList(g, p, k).length);
  const list = manList(g, p, st.tab); if (st.sel != null && !list.includes(st.sel)) st.sel = null;
  const tagOfCard = c => (c.zone === 'VC' ? 'แวนการ์ด' : c.zone === 'RC' ? CIRC_TH[c.pos] + (c.rest ? ' · เรสต์' : '') : c.zone === 'GC' ? 'การ์เดี้ยน' : c.zone === 'damage' ? (c.faceup ? 'หงาย' : 'คว่ำ') : c.zone === 'deck' && st.look > 0 ? 'ใบที่ ' + (P.deck.indexOf(c.iid) + 1) + ' จากบน' : '');
  let deckBar = '';
  if (st.tab === 'deck') deckBar = '<div class="manrow"><span class="lab">ดูการ์ดในเด็ค (บันทึกลงล็อก):</span>' + [1, 2, 3, 5, 7].map(n => '<button type="button" class="btn sm" data-look="' + n + '"' + (P.deck.length < n ? ' disabled' : '') + '>บนสุด ' + n + ' ใบ</button>').join('') + '<button type="button" class="btn sm" data-look="0">ค้นทั้งเด็ค</button>' + (st.look === 0 ? '<span class="lab">ค้นเสร็จแล้วอย่าลืมกด “สับเด็ค”</span>' : '') + '</div>';
  let act = '<p class="msub">คลิกการ์ดด้านบนเพื่อเลือก แล้วเลือกว่าจะทำอะไรกับการ์ดใบนั้น</p>';
  if (st.sel != null) {
    const c = g.cards[st.sel]; const df = C[c.no]; const own = c.owner === p; const onF = c.zone === 'VC' || c.zone === 'RC' || c.zone === 'GC'; const rows = [];
    if (own) {
      const mv = [['hand', 'ขึ้นมือ'], ['drop', onF ? 'รีไทร์ (ลงดรอป)' : 'ลงดรอป'], ['soul', 'เข้าโซล'], ['bind', 'ไบนด์'], ['top', 'บนสุดของเด็ค'], ['bottom', 'ล่างสุดของเด็ค'], ['damage', 'ดาเมจโซน'], ['order', 'ออเดอร์โซน'], ['removed', 'นำออกจากเกม']].map(([k, l]) => btn(l, [M.mv, c.iid, DEST(k)])).join('');
      if (mv) rows.push(['ย้ายไป', mv]);
      const call = VG.RCS.map((k, i) => btn(CIRC_TH[k], [M.mv, c.iid, DEST('rc'), i])).join(''); if (call) rows.push([c.zone === 'RC' ? 'ย้ายเซอร์เคิล' : 'คอลลง', call]);
      const sp = btn('ไรด์ทับแวนการ์ด (สแตนด์)', [M.mv, c.iid, DEST('vc')]) + btn('ลงการ์เดี้ยนเซอร์เคิล', [M.mv, c.iid, DEST('gc')]) + btn(c.faceup ? 'คว่ำหน้า' : 'หงายหน้า', [M.flip, c.iid]); if (sp) rows.push(['พิเศษ', sp]);
    } else rows.push(['เรียร์การ์ดคู่ต่อสู้', [['drop', 'รีไทร์ (ลงดรอป)'], ['hand', 'กลับขึ้นมือเจ้าของ'], ['bind', 'ไบนด์'], ['top', 'บนสุดของเด็ค'], ['bottom', 'ล่างสุดของเด็ค']].map(([k, l]) => btn(l, [M.mv, c.iid, DEST(k)])).join('')]);
    if (onF) {
      const u = st.until; const nums = (c.zone === 'GC' ? [['shield', 5000], ['shield', 10000], ['shield', -5000]] : [['power', 5000], ['power', 10000], ['power', -5000], ['crit', 1], ['crit', -1], ['drive', 1], ['drive', -1]]);
      const TH = { power: 'พลัง', crit: 'คริติคอล', drive: 'ไดรฟ์', shield: 'ชิลด์' };
      rows.push(['ปรับค่า', nums.map(([k, v]) => btn(TH[k] + ' ' + (v > 0 ? '+' : '−') + Math.abs(v), [M.mod, c.iid, KEY(k), v, u])).join('')
        + '<span class="mantog"><button type="button" data-until="0" aria-pressed="' + (u === 0) + '">จนจบเทิร์น</button><button type="button" data-until="1" aria-pressed="' + (u === 1) + '">จนจบแบทเทิล</button></span>']);
      const sr = btn(c.rest ? 'สแตนด์' : 'เรสต์', [M.st, c.iid, c.rest ? 1 : 0]); if (sr) rows.push(['สถานะ', sr]);
    }
    act = '<div class="manname">' + esc(dn(df)) + tagOf(df) + ' <span class="lab">' + esc(tagOfCard(c)) + '</span></div>' + rows.filter(r => r[1]).map(r => '<div class="manrow"><span class="lab">' + r[0] + ':</span>' + r[1] + '</div>').join('');
  }
  const empty = st.tab === 'deck' && st.look == null ? 'เลือกด้านบนว่าจะดูกี่ใบ' : 'ไม่มีการ์ด';
  m.innerHTML = '<div class="mbox man"><h2>ทำเอง ตามข้อความบนการ์ด</h2>'
    + '<p class="msub">สำหรับสกิลที่ยัง<b>ไม่ออโต้</b>หรือออโต้บางส่วน: จั่ว ย้ายการ์ด ปรับพลังได้เอง ทุกครั้งจะบันทึกลงล็อกให้ทั้งสองฝั่งเห็น' + (S.mode === 'solo' ? ' ตอนนี้ทำในนามของ <b>' + esc(P.name) + '</b>' : '') + '</p>'
    + '<div class="manrow">' + quick + '</div>'
    + '<div class="mtabs wrap">' + MAN_TABS.map(([k, l]) => '<button type="button" data-mt="' + k + '" aria-pressed="' + (st.tab === k) + '">' + l + ' ' + count(k) + '</button>').join('') + '</div>' + deckBar
    + '<div class="mgrid">' + (list.length ? list.map(iid => { const c = g.cards[iid]; return '<button type="button" class="mcard' + (st.sel === iid ? ' on' : '') + '" data-ms="' + iid + '" data-no="' + esc(c.no) + '">' + staticCard(c.no, true) + '<span class="tagline">' + esc(tagOfCard(c)) + '</span></button>'; }).join('') : '<p class="msub">' + empty + '</p>') + '</div>'
    + '<div class="manact">' + act + '</div>'
    + '<div class="mfoot"><button type="button" class="btn peekbtn" data-peek="1">ซ่อนเพื่อดูสนาม</button><button type="button" class="btn pri" data-close="1">เสร็จแล้ว กลับไปเล่นต่อ</button></div></div>';
  m.hidden = false; peek(false);
}
function manSubmit(a) {
  const st = S.man; const g = S.game; const M = VG.MAN.op; if (!st) return;
  if (a[0] === M.look) st.look = a[1];
  else if (a[0] === M.mv) { const c = g.cards[a[1]]; const dest = VG.MAN.dest[a[2]]; if (c && c.zone === 'deck' && st.look > 0) st.look = st.look > 1 ? st.look - 1 : null; else if (!(c && c.zone === 'deck') && (dest === 'top' || dest === 'bottom')) st.look = null; }
  else if (a[0] !== M.mod && a[0] !== M.st && a[0] !== M.flip && a[0] !== M.cc && a[0] !== M.cb && a[0] !== M.ec) st.look = null;   // the deck changed: what was looked at is no longer on top
  submit([-1].concat(a));
}

/* ================= input ================= */
function onCard(iid) {
  const c = S.snap && S.snap.cards[iid]; if (!c) return;
  const seen = faceVisible(c) || c.zone === 'damage';
  if (seen) showDetail(c.no, iid);
  if (cardAct(iid, c)) return;
  if (seen) openCard(c.no, iid);     // nothing to do with this card right now: read it
}
/* why an order in hand cannot be played now (best guess from what the game knows) */
function orderWhyNot(cd) {
  const g = S.game; const p = S.mode === 'solo' ? g.active : S.seat;
  if (cd.noPlay) return 'ใบนี้เพลย์จากมือไม่ได้ตามข้อความการ์ด' + (/Artisaria/.test((cd.text || []).join(' ')) ? ' — จะถูกวางในออเดอร์โซนด้วยสกิลของ Artisaria' : ' — ใช้ได้ด้วยวิธีที่เขียนไว้บนการ์ด');
  if (cd.orderKind === 'blitz') return 'บลิตซ์ออเดอร์เพลย์ได้ตอนการ์ดในการ์ดสเต็ป (ตอนถูกโจมตี)';
  if ((cd.grade || 0) > g.grade(g.vg(p))) return 'เกรดของออเดอร์สูงกว่าแวนการ์ดของคุณ';
  if ((g.tf['ord' + p] || 0) >= 1) return 'เทิร์นนี้เพลย์ออเดอร์ไปแล้ว (ปกติได้เทิร์นละ 1 ใบ)';
  if (g.phase !== 'main') return 'เพลย์ออเดอร์ได้ในเมนเฟส';
  return 'ยังเพลย์ไม่ได้ตอนนี้ — เงื่อนไขหรือคอสต์ของการ์ดยังไม่ครบ (ดูในข้อความการ์ด)';
}
function noteToast(t) { let el = document.getElementById('noteToast'); if (!el) { el = document.createElement('div'); el.id = 'noteToast'; el.className = 'ntoast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = t; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(noteToast.t); noteToast.t = setTimeout(() => el.classList.remove('on'), 4200); }
/* what a click on a card does in the decision that is open; false = nothing (the card window opens instead) */
function cardAct(iid, c) {
  const pile = () => { if ((c.zone === 'ride' && (S.mode === 'solo' || c.owner === S.seat)) || c.zone === 'drop' || c.zone === 'damage' || c.zone === 'soul' || c.zone === 'order' || c.zone === 'removed' || c.zone === 'bind' || c.zone === 'gauge' || c.zone === 'prison' || c.zone === 'gzone' || c.zone === 'memory' || c.zone === 'mbox') { viewZone(c.owner, c.zone); return true; } return false; };
  const d = pendingForMe(); if (!d || S.picker) return !d ? pile() : false;
  const o = d.options; const find = f => o.findIndex(f);
  if (d.kind === 'main') {
    if (S.src && S.src !== iid && c.zone === 'RC' && c.owner === d.player) { const i = find(x => x.a === 'call' && x.iid === S.src && x.circle === c.pos); if (i >= 0) { submit([i]); return true; } }
    if (o.some(x => (x.a === 'call' || x.a === 'order' || x.a === 'varm') && x.iid === iid)) { S.src = S.src === iid ? null : iid; S.aim = null; Sfx.play(S.src ? 'select' : 'unselect'); render(); return true; }
    { const acts = o.map((x, i) => (x.a === 'act' && x.iid === iid ? i : -1)).filter(i => i >= 0); if (acts.length === 1) { submit([acts[0]]); return true; } if (acts.length > 1) { const pr = $('#prompt'); pr.classList.remove('flash'); void pr.offsetWidth; pr.classList.add('flash'); Sfx.play('select'); return true; } }
    if (pile()) return true;
    if (S.src) { S.src = null; Sfx.play('unselect'); render(); return true; }
    if (c.zone === 'hand' && c.owner === d.player) { const cd = C[c.no]; if (cd && cd.type === 'order') noteToast(orderWhyNot(cd)); }   // an order that cannot be played now: say why (the card window opens too)
    return false;
  }
  if (d.kind === 'attack') {
    if (S.src) { const i = find(x => x.a === 'attack' && x.iid === S.src && x.target === iid); if (i >= 0) { submit([i]); return true; } }
    if (o.some(x => x.a === 'attack' && x.iid === iid)) { S.src = S.src === iid ? null : iid; S.aim = null; Sfx.play(S.src ? 'select' : 'unselect'); render(); return true; }
    if (S.src) { S.src = null; Sfx.play('unselect'); render(); return true; }
    return pile();
  }
  if (d.kind === 'ride') { const i = find(x => x.iid === iid); if (i >= 0) { submit([i]); return true; } return pile(); }
  if (d.kind === 'cards' || d.kind === 'mulligan' || d.kind === 'guard') { const i = find(x => x.iid === iid); if (i >= 0) { pickToggle(i); return true; } return pile(); }
  if (d.kind === 'circle' && (c.zone === 'RC') && c.owner === d.player) { const i = find(x => x.circle === c.pos); if (i >= 0) { submit([i]); return true; } }
  return pile();
}
function onCircle(p, k) {
  const d = pendingForMe(); if (!d || S.picker || +p !== d.player) return;
  if (d.kind === 'main' && S.src) { const i = d.options.findIndex(x => x.a === 'call' && x.iid === S.src && x.circle === k); if (i >= 0) submit([i]); }
  else if (d.kind === 'circle') { const i = d.options.findIndex(x => x.circle === k); if (i >= 0) submit([i]); }
}
/* "use it": what a double click does. The two single clicks before it have already picked the card up and put it down again, so this only acts when no answer was given in between */
function cardUse(iid) {
  const d = pendingForMe(); const c = S.snap && S.snap.cards[iid]; if (!d || !c || S.picker || !S.game || S.game.history.length !== S.h0) return; const o = d.options;
  if (d.kind === 'main') {
    let i = o.findIndex(x => (x.a === 'order' || x.a === 'varm') && x.iid === iid); if (i >= 0) return submit([i]);
    const calls = o.map((x, k) => ({ k, x })).filter(q => q.x.a === 'call' && q.x.iid === iid); if (!calls.length) return;
    const P = S.snap.players[d.player].circles; const order = (C[c.no].grade || 0) >= 2 ? ['FR', 'FL', 'BC', 'BR', 'BL'] : ['BC', 'BR', 'BL', 'FR', 'FL']; const free = order.map(k => calls.find(q => q.x.circle === k && !P[k])).find(Boolean);
    if (free) return submit([free.k]); S.src = iid; render(); return;   // every circle is taken: leave it picked up, the player chooses
  }
  if (d.kind === 'attack') { const i = o.findIndex(x => x.a === 'attack' && x.iid === iid && (S.snap.cards[x.target] || {}).zone === 'VC'); if (i >= 0) submit([i]); return; }
  if (d.kind === 'mulligan' || d.kind === 'guard' || d.kind === 'cards') { const i = o.findIndex(x => x.iid === iid); if (i >= 0 && !S.picks.has(i)) pickToggle(i); }
}
/* the card the V key reads: the one picked up, the one under the pointer, or our vanguard */
function readWhich() { const sn = S.snap; if (!sn) return null; for (const i of [S.src, S.over]) { const c = i != null && sn.cards[i]; if (c && (faceVisible(c) || c.zone === 'damage')) return i; } return sn.players[S.viewer].circles.V; }
function readKey() { const i = readWhich(); if (i && S.snap.cards[i]) openCard(S.snap.cards[i].no, +i); }
function pauseOpen(on) { const p = $('#pause'); if (!on) { if (!p.hidden) { p.hidden = true; Sfx.close(); } return; } p.hidden = false; pageFit(); matButtons(); Sfx.open(); const l = $('#log'); l.scrollTop = l.scrollHeight; $('#pzGo').focus({ preventScroll: true }); }
/* everything on the table works with the mouse alone; these keys do the same things. Letters go by their place on the keyboard, so a Thai layout works too */
function tableKey(e) {
  if ($('#table').hidden || e.ctrlKey || e.metaKey || e.altKey || !$('#acct').hidden) return; const f = document.activeElement; if (f && /^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName) && !(f.type === 'range' && e.key === 'Escape')) return;
  const pk = !$('#picker').hidden, end = !$('#endov').hidden, pz = !$('#pause').hidden;
  if (e.key === 'Escape') {
    e.preventDefault(); if (end) return $('#endov [data-end="exit"]').click(); if (pz) return pauseOpen(false);
    if (pk) { const m = $('#picker'); if (m.classList.contains('peek')) return peek(false); const x = m.querySelector('[data-close]'); if (x) return x.click(); return peek(true); }
    if (S.src != null || S.picks.size) { S.src = null; S.aim = null; S.picks = new Set(); Sfx.play('unselect'); return render(); }
    return pauseOpen(true);
  }
  if (end) { const q = e.key === 'Enter' && (!f || f === document.body) ? 'again' : { KeyF: 'edit', KeyZ: 'undo' }[e.code]; const b = q && $('#endov [data-end="' + q + '"]'); if (b) { e.preventDefault(); b.click(); } return; }
  if (pz) return;
  if ((e.key === 'Enter' || e.key === ' ') && !$('#cutsc').hidden && S.skip) { e.preventDefault(); Cut.hide(); return S.skip(); }
  if (e.key === 'Enter' || e.key === ' ') { if (f && f.tagName === 'BUTTON' && f.offsetParent) return; const b = S.picker || S.man ? $('#picker .btn.pri') : $('#prompt .btn.pri'); if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
  if (pk || e.repeat) return;
  if (e.code === 'KeyV') return readKey(); if (e.code === 'KeyZ') { const b = $('#mUndo'); if (!b.hidden) b.click(); return; }
  if (e.code === 'KeyM') { const b = $('#prompt [data-do="manual"]'); if (b) b.click(); return; }
  if (e.code === 'KeyE') { const d = pendingForMe(); if (d && (d.kind === 'main' || d.kind === 'attack')) { const i = d.options.findIndex(o => o.a === 'next' || o.a === 'end'); if (i >= 0) submit([i]); } }
}
function cardKey(e) {
  if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); return closeCard(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  const m = $('#cardwin'); if (e.code === 'KeyA' || e.code === 'KeyD') { const b = m.querySelector('[data-cwstep="' + (e.code === 'KeyA' ? -1 : 1) + '"]'); if (b) b.click(); e.stopPropagation(); } else if (e.code === 'KeyS') { const b = m.querySelector('[data-cwzone="soul"]'); if (b && !b.disabled) b.click(); e.stopPropagation(); } else if (/^Key/.test(e.code)) e.stopPropagation();
}
function wire() {
  $('#cards').addEventListener('click', e => { const el = e.target.closest('.card'); if (!el) return; if (S.lpFired) { S.lpFired = false; return; } onCard(+el.dataset.iid); });
  // reading a card that also has an action (a hand card you could call, a unit that could attack): right-click, or press and hold
  const readEl = el => { if (!S.snap) return false; const c = S.snap.cards[el.dataset.iid]; if (!c || !(faceVisible(c) || c.zone === 'damage')) return false; openCard(c.no, +el.dataset.iid); return true; };
  $('#cards').addEventListener('contextmenu', e => { const el = e.target.closest('.card'); if (el && readEl(el)) e.preventDefault(); });
  $('#cards').addEventListener('dblclick', e => { const el = e.target.closest('.card'); if (el && $('#cardwin').hidden) cardUse(+el.dataset.iid); });
  $('#cards').addEventListener('pointerdown', () => { const n = performance.now(); if (n - (S.dt || 0) > 520 && S.game) S.h0 = S.game.history.length; S.dt = n; }, true);
  { let t = null, sx = 0, sy = 0; const stop = () => { clearTimeout(t); t = null; };
    $('#cards').addEventListener('pointerdown', e => { const el = e.target.closest('.card'); stop(); S.lpFired = false; if (!el || e.button !== 0) return; sx = e.clientX; sy = e.clientY; t = setTimeout(() => { t = null; if (readEl(el)) S.lpFired = true; }, 480); });
    $('#cards').addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 9) stop(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('#cards').addEventListener(ev, stop); }
  $('#cardwin').addEventListener('click', e => { if (e.target.closest('a')) return; if (e.target.closest('[data-cwclose]')) return closeCard();
    { const st = e.target.closest('[data-cwstep]'); if (st) return cwStep(+st.dataset.cwstep); const us = e.target.closest('[data-cwuse]'); if (us) { closeCard(); submit([+us.dataset.cwuse]); return; } }
    { const z = e.target.closest('[data-cwzone]'); if (z && !z.disabled) { const iid = CW.iid; const c = S.snap && S.snap.cards[iid]; closeCard(); if (z.dataset.cwzone === 'soul') viewZone(+z.dataset.p, 'soul'); else if (c && c.dress) openPicker(null, { title: 'originalDress ของ ' + dn(C[c.no]), iids: c.dress.slice() }); return; } }
    const b = e.target.closest('[data-cwact]'); if (b && !b.disabled && CW.act) CW.act(b); });
  document.addEventListener('keydown', e => { if (!$('#cardwin').hidden) cardKey(e); }, true);
  $('#picker').addEventListener('contextmenu', e => { const mc = e.target.closest('.mcard'); if (mc && mc.dataset.no) { e.preventDefault(); openCard(mc.dataset.no); } });
  $('#cards').addEventListener('mouseover', e => { const el = e.target.closest('.card'); if (!el || !S.snap) return; const c = S.snap.cards[el.dataset.iid]; if (!c) return; S.over = +el.dataset.iid; if (faceVisible(c) || c.zone === 'damage') showDetail(c.no, S.over); if (S.src != null && S.game && S.game.pending && S.game.pending.kind === 'attack' && S.aim !== S.over && el.classList.contains('tgt')) { S.aim = S.over; renderBattle(S.snap, S.pl); renderClash(S.snap); } });
  $('#cards').addEventListener('mouseleave', () => { S.over = null; });
  $('#zones').addEventListener('click', e => {
    const z = e.target.closest('[data-z]'); if (z) { const d = pendingForMe(); if (z.dataset.z === 'ride' && d && d.kind === 'ride' && +z.dataset.p === d.player) { const i = d.options.findIndex(x => x.a === 'rideDeck'); if (i >= 0) return submit([i]); } return viewZone(+z.dataset.p, z.dataset.z); }
    const c = e.target.closest('.circle'); if (c) onCircle(c.dataset.p, c.dataset.k);
  });
  $('#revealBar').addEventListener('click', e => { if (e.target.closest('.rv-x')) { clearTimeout(S.revT); $('#revealBar').hidden = true; return; } const c = e.target.closest('.rv-c'); if (c) { clearTimeout(S.revT); openCard(c.dataset.no); } });
  $('#prompt').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const d = pendingForMe(); if (!d) return;
    if (b.dataset.do === 'reopen') { if (S.picker) { $('#picker').hidden = false; peek(false); } else present(); return; }
    if (b.dataset.do === 'manual') { closePicker(); S.picks = new Set(); S.src = null; S.man = { tab: 'hand', sel: null, until: 0, look: null }; openManual(); render(); return; }
    if (b.dataset.do === 'confirm') return submit([...S.picks]);
    if (b.dataset.do === 'skip') return submit([]);
    if (b.dataset.i !== undefined) submit([+b.dataset.i]);
  });
  $('#swaps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) submit([+b.dataset.i]); });
  $('#soulb').addEventListener('click', e => { const b = e.target.closest('button'); if (b) viewZone(+b.dataset.p, 'soul'); });
  $('#plates').addEventListener('click', e => { const z = e.target.closest('[data-z]'); if (z) viewZone(+z.dataset.p, z.dataset.z); });
  $('#cta').addEventListener('click', () => { const b = $('#prompt .btn.pri'); if (b && !b.disabled) b.click(); });
  $('#picker').addEventListener('click', e => {
    const m = $('#picker');
    if (m.classList.contains('peek')) { if (e.target.closest('[data-peek]')) peek(false); return; }
    if (e.target.closest('[data-peek]')) { peek(true); return; }
    if (S.man && m.querySelector('.man')) {
      const t = e.target.closest('[data-mt]'); if (t) { S.man.tab = t.dataset.mt; S.man.sel = null; openManual(); return; }
      const u = e.target.closest('[data-until]'); if (u) { S.man.until = +u.dataset.until; openManual(); return; }
      const lk = e.target.closest('[data-look]'); if (lk) { if (!lk.disabled) manSubmit([VG.MAN.op.look, +lk.dataset.look]); return; }
      const b = e.target.closest('[data-man]'); if (b) { if (!b.disabled) manSubmit(b.dataset.man.split(',').map(Number)); return; }
      const mc = e.target.closest('[data-ms]'); if (mc) { S.man.sel = S.man.sel === +mc.dataset.ms ? null : +mc.dataset.ms; showDetail(mc.dataset.no); openManual(); return; }
      if (e.target.closest('[data-close]') || e.target === m) { S.man = null; m.hidden = true; m.innerHTML = ''; present(); }
      return;
    }
    { const dv = e.target.closest('[data-dv]'); if (dv && S.viewDeck) { deckViewer(S.viewDeck.id, dv.dataset.dv); return; } }
    if (e.target.closest('[data-close]') || (e.target === m && (!S.picker || S.picker.view))) { S.picker = null; m.hidden = true; m.innerHTML = ''; if (S.game) present(); return; }
    { const vi = e.target.closest('[data-vi]'); if (vi) { S.picker = null; m.hidden = true; m.innerHTML = ''; S.src = null; submit([+vi.dataset.vi]); return; } }
    if (e.target.closest('[data-pkok]')) { if (!e.target.closest('[data-pkok]').disabled) submit([...S.picks]); return; }
    const mc = e.target.closest('.mcard'); if (mc) { if (S.game && S.snap) showDetail(mc.dataset.no); if (mc.dataset.pk !== '' && mc.dataset.pk !== undefined && S.picker && !S.picker.view) pickToggle(+mc.dataset.pk); else if (mc.dataset.no && !S.man) openCard(mc.dataset.no); }
  });
  $('#picker').addEventListener('mouseover', e => { const mc = e.target.closest('.mcard'); if (mc && S.game) showDetail(mc.dataset.no); });
  $('#endov').addEventListener('click', e => {
    const b = e.target.closest('[data-end]'); if (!b) return;
    if (b.dataset.end === 'exit') exitTable();
    else if (b.dataset.end === 'undo') undo();
    else if (b.dataset.end === 'again') newLocal(Object.assign({}, S.meta, { seed: newSeed(), history: null }));
    else if (b.dataset.end === 'swap') newLocal(Object.assign({}, S.meta, { first: 1 - S.game.first, seed: newSeed(), history: null }));
    else if (b.dataset.end === 'edit') { const id = S.meta && S.mode !== 'online' ? S.meta.decks[0] : S.decks[0]; exitTable(); window.VGBuilder.open(id, 0, 'decks'); }
  });
  $('#cutsc').addEventListener('click', e => { if (e.currentTarget.classList.contains('stay')) return; Cut.hide(); if (S.skip) S.skip(); });
  $('#mUndo').addEventListener('click', undo); $('#mMenu').addEventListener('click', () => pauseOpen(true)); $('#pzGo').addEventListener('click', () => pauseOpen(false)); $('#readBtn').addEventListener('click', readKey);
  $('#pause').addEventListener('click', e => { if (e.target.id === 'pause' || e.target.classList.contains('pg')) pauseOpen(false); });
  // a button pressed with the mouse gives the keyboard back, so Space is the main button again
  $('#table').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail > 0 && document.activeElement === b && !b.closest('#pause')) b.blur(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-matc]'); if (b) setMatColor(b.dataset.matc); });
  $('#matNat').addEventListener('change', e => { store.set('vg.matnat', e.target.checked); applyMat(); });
  $('#stillField').checked = store.get('vg.still') !== true; document.body.classList.toggle('still-field', store.get('vg.still') === true); $('#stillField').addEventListener('change', e => { store.set('vg.still', !e.target.checked); document.body.classList.toggle('still-field', !e.target.checked); });
  $('#mExit').addEventListener('click', exitTable);
  $('#mFlip').addEventListener('click', () => { S.view = S.view === 'auto' ? 0 : S.view === 0 ? 1 : 'auto'; $('#mFlip').textContent = 'มุมมอง: ' + (S.view === 'auto' ? 'ตามเทิร์น' : S.game.players[S.view].name + ' อยู่ล่าง'); const v = S.view === 'auto' ? S.snap.active : S.view; if (v !== S.viewer) { S.viewer = v; buildZones(); } render(); present(); });
  $('#mSpeed').addEventListener('click', () => { Opts.speed(S.speed === 1 ? 2.5 : S.speed === 2.5 ? 6 : 1); store.set('vg.speed', S.speed); });
  document.addEventListener('keydown', tableKey);
  window.addEventListener('resize', () => { pageFit(); if (!$('#table').hidden) fit(); });
  // lobby
  $('#firstChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.first = b.dataset.first === 'rand' ? 'rand' : +b.dataset.first; renderLobby(); });
  $('#slots').addEventListener('change', e => { const m = /^deckSel(\d)$/.exec(e.target.id); if (m) { S.decks[+m[1]] = e.target.value; store.set('vg.decks', S.decks); S.lbSwap = +m[1] + 1; Sfx.pick(); renderLobby(); } });
  $('#slots').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) return deckViewer(S.decks[+b.dataset.view]); const pk = e.target.closest('[data-pick]'); if (pk) return Home.choose(+pk.dataset.pick); if (e.target.closest('#swapBtn')) Home.swap(); });
  $('#viewChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { store.set('vg.view', b.dataset.vw === 'auto' ? 'auto' : 0); renderLobby(); } });
  $('#goBtn').addEventListener('click', () => {
    Sfx.go(); Lobby.curtain();
    const names = S.mode === 'bot' ? ['คุณ', 'บอท'] : ['ฝั่ง 1', 'ฝั่ง 2'];
    newLocal({ mode: S.mode, decks: S.decks, names, first: S.first === 'rand' ? null : S.first, seed: newSeed() });
  });
  $('#resumeBtn').addEventListener('click', () => { const sv = store.get('vg.save'); if (sv) { S.decks = sv.decks.slice(); newLocal(sv); } });
  $('#createBtn').addEventListener('click', () => Net.create(S.decks[0]));
  $('#joinBtn').addEventListener('click', () => Net.join($('#codeIn').value.trim().toLowerCase(), S.decks[0]));
  $('#rejoinBtn').addEventListener('click', () => { const l = store.get('vg.lastRoom'); if (l && l.code) Net.join(l.code, S.decks[0]); });
  $('#imgIn').addEventListener('change', e => { addImages(e.target.files); e.target.value = ''; });
  $('#backIn').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const blob = await shrink(f); if (IMG.back) URL.revokeObjectURL(IMG.back); else IMGN++; IMG.back = URL.createObjectURL(blob); try { await idb.put('back', blob); } catch (x) { /* this visit only */ } findBack(); imgStatus('ตั้งรูปหลังการ์ดแล้ว'); });
  $('#backReset').addEventListener('click', async () => { for (const k of ['back', 'cardback']) if (IMG[k]) { URL.revokeObjectURL(IMG[k]); delete IMG[k]; IMGN--; try { await idb.del(k); } catch (x) { /* not stored */ } } store.set('vg.backUrl', ''); if ($('#backUrl')) $('#backUrl').value = ''; findBack(); imgStatus('กลับไปใช้หลังการ์ดมาตรฐานแล้ว'); });
  $('#matIn').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const blob = await matBlob(f); if (IMG.mat) URL.revokeObjectURL(IMG.mat); else IMGN++; IMG.mat = URL.createObjectURL(blob); try { await idb.put('mat', blob); } catch (x) { /* this visit only */ } findMat(); imgStatus('ตั้งรูปสนามแล้ว'); } catch (x) { imgStatus('เปิดรูปนี้ไม่ได้ ลองไฟล์ PNG หรือ JPG'); } });
  $('#matReset').addEventListener('click', async () => { if (IMG.mat) { URL.revokeObjectURL(IMG.mat); delete IMG.mat; IMGN--; try { await idb.del('mat'); } catch (x) { /* not stored */ } } findMat(); imgStatus('กลับไปใช้ลายสนามของเกมแล้ว'); });
  $('#imgDir').addEventListener('change', e => { addImages(e.target.files); e.target.value = ''; });
  $('#imgClear').addEventListener('click', clearImages);
  Lobby.wire();
}
/* from the deck builder: straight into a fight against the bot */
function fightBot(decks) { S.mode = 'bot'; Sfx.go(); Lobby.curtain(); newLocal({ mode: 'bot', decks, names: ['คุณ', 'บอท'], first: null, seed: newSeed() }); }
function newSeed() { return (Math.floor(Math.random() * 2147483646) + 1) >>> 0; }

/* ================= own card images (kept in this browser only; nothing is uploaded) ================= */
const idb = {
  open() { return new Promise((res, rej) => { try { const r = indexedDB.open('vgimg', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); },
  async all() { const db = await this.open(); return new Promise((res, rej) => { const out = {}; const rq = db.transaction('img').objectStore('img').openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; rq.onerror = () => rej(rq.error); }); },
  async put(k, v) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); },
  async del(k) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').delete(k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); },
  async clear() { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('img', 'readwrite'); tx.objectStore('img').clear(); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); },
};
let KNOWN = null;
function knownKeys() {
  if (KNOWN) return KNOWN; KNOWN = new Set();
  for (const r of VG.DB.rows) { for (const n of [r.no, ...r.nos]) { const k = imgKey(n); KNOWN.add(k); KNOWN.add(k.replace(/en$/, '')); } KNOWN.add(imgKey(r.name)); if (r.jimg) KNOWN.add(imgKey(r.jimg.split('/').pop())); if (r.jno) KNOWN.add(imgKey(r.jno)); }
  return KNOWN;
}
function imgStatus(msg) {
  const keys = Object.keys(IMG); const known = knownKeys();
  $('#imgStat').textContent = msg || (keys.length ? 'มีรูป ' + keys.length + ' ไฟล์ จับคู่กับการ์ดได้ ' + keys.filter(k => known.has(k)).length + ' ใบ' : 'ยังไม่มีรูป');
  if (LOCAL) { const a = $('#autoStat'); if (a) a.textContent = 'รอบนี้เจอรูปจากเว็บทางการญี่ปุ่น ' + ASTAT.jp + ' ใบ เว็บทางการอังกฤษ ' + ASTAT.web + ' ใบ โฟลเดอร์ cards ' + ASTAT.folder + ' ใบ หาไม่พบ ' + ASTAT.none + ' ใบ'; }
  $('#imgClear').hidden = !keys.length;
}
/* faces already on screen are redrawn so new pictures show at once */
function refreshFaces() {
  if (S.snap) for (const iid in S.els) { const c = S.snap.cards[iid]; if (c) S.els[iid].firstChild.innerHTML = '<div class="cb"></div>' + faceHTML(C[c.no]) + (c.locked ? '<div class="lk">' + lockHTML() + '</div>' : ''); }
  if (S.viewDeck && !$('#picker').hidden && !S.picker) deckViewer(S.viewDeck.id, S.viewDeck.tab);
  if ($('#detail').dataset.no && S.snap) showDetail($('#detail').dataset.no);
  if (window.VGBuilder && window.VGBuilder.refreshThumbs) window.VGBuilder.refreshThumbs();
  if (!$('#lobby').hidden) for (const el of document.querySelectorAll('.lb-stage [data-th]')) if (!el.querySelector('.has-img') && imgFor(C[el.dataset.th])) el.innerHTML = staticCard(el.dataset.th, true);
}
async function loadImages() { try { const all = await idb.all(); for (const k in all) { IMG[k] = URL.createObjectURL(all[k]); IMGN++; } } catch (e) { /* no local image store */ } imgStatus(); if (IMGN) refreshFaces(); findBack(); findMat(); }
/* pictures are scaled down to card size before they are stored, so a whole folder stays small */
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, 440 / bmp.width);
    if (k >= 1 && file.size < 160000) return file;
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(b => r(b || file), 'image/webp', 0.86));
  } catch (e) { return file; }
}
async function addImages(files) {
  const list = [...files].filter(f => /\.(png|jpe?g|webp|gif|avif)$/i.test(f.name)); if (!list.length) { imgStatus('ไม่พบไฟล์รูป (.png .jpg .webp)'); return; }
  const known = knownKeys(); let n = 0, hit = 0;
  for (const f of list) {
    let k = imgKey(f.name); if (!known.has(k) && known.has(k.replace(/en$/, ''))) k = k.replace(/en$/, '');
    if (known.has(k)) hit++;
    const blob = await shrink(f);
    if (!IMG[k]) IMGN++; else URL.revokeObjectURL(IMG[k]);
    IMG[k] = URL.createObjectURL(blob);
    try { await idb.put(k, blob); } catch (e) { /* kept for this visit only */ }
    if (++n % 12 === 0) imgStatus('กำลังนำเข้า ' + n + ' / ' + list.length + ' ไฟล์…');
  }
  imgStatus(); refreshFaces(); findBack(); findMat();
  if (!hit && !(n === 1 && (IMG.back || IMG.cardback))) imgStatus('นำเข้า ' + n + ' ไฟล์ แต่ชื่อไฟล์ยังไม่ตรงกับการ์ดใบไหน ดูชื่อไฟล์ที่ต้องใช้ได้ตอนเปิดดูการ์ดในเด็ค แท็บรูปการ์ด');
}
async function clearImages() { for (const k of Object.keys(IMG)) { URL.revokeObjectURL(IMG[k]); delete IMG[k]; } IMGN = 0; try { await idb.clear(); } catch (e) { /* nothing stored */ } imgStatus(); refreshFaces(); findBack(); findMat(); }

/* ================= online rooms ================= */
const Net = {
  ready: undefined, db: null, user: null, uid: null, code: null, room: null, started: false, lists: [[], []], used: [0, 0], mine: [], unsubs: [],
  async init() {
    if (this.ready !== undefined) return this.ready;
    try {
      const cl = window.claude; if (!cl || !cl.use) return (this.ready = false);
      const [db, user, room] = await Promise.all([cl.use('db'), cl.use('user'), cl.use('room').catch(() => null)]);
      this.db = db; this.user = user; this.roomApi = room; this.uid = null;
      try { this.uid = user ? await user.id() : null; } catch (e) { this.uid = null; }
      let w = null; try { w = user && user.can ? await user.can('data.write') : null; } catch (e) { w = null; }
      this.deckDb = !!(db && this.uid && w !== false);
      if (!this.uid && room) { this.uid = store.get('vg.uid') || ('u' + Math.random().toString(36).slice(2, 12)); store.set('vg.uid', this.uid); }
      if (db && this.uid && w !== false) { this.gdb = db; this.via = 'db'; } else if (room) { this.gdb = RoomStore.make(room); this.via = 'room'; } else this.gdb = null;
      this.ready = !!(this.gdb && this.uid);
    } catch (e) { this.ready = false; }
    return this.ready;
  },
  fail(t) { setStatus(t, true); if (LOCAL && S.mode === 'online') seat2('lost', 'การเชื่อมต่อหลุด'); if (!$('#table').hidden) logLine(t, 't'); },
  useRoom() { if (this.via !== 'db' || !this.roomApi) return false; this.gdb = RoomStore.make(this.roomApi); this.via = 'room'; return true; },   // the shared database refused this viewer's write: play through the live room instead
  clear() { for (const u of this.unsubs) { try { u(); } catch (e) { /* already closed */ } } this.unsubs = []; this.started = false; this.lists = [[], []]; this.used = [0, 0]; this.mine = []; this.room = null; },
  leave() { this.clear(); this.code = null; $('#roomBox').hidden = true; setStatus(''); if (LOCAL) p2pReset(); },
  async create(deckId) {
    if (!(await this.init())) return this.fail('ใช้โหมดออนไลน์ไม่ได้ในมุมมองนี้');
    this.clear();
    const code = Array.from({ length: 5 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
    try {
      await this.gdb.doc('rooms/' + code).set({ host: this.uid, hostName: myName(), hostDeck: VG.packDeck(VG.DECKS[deckId]), guest: null, guestDeck: null, seed: newSeed(), first: Math.random() < 0.5 ? 0 : 1, status: 'waiting', created: Date.now() });
    } catch (e) { if (this.useRoom()) return this.create(deckId); return this.fail(LOCAL ? 'สร้างห้องไม่สำเร็จ ลองอีกครั้ง' : 'สร้างห้องไม่สำเร็จ — เปิดหน้านี้ใน Claude ขณะลงชื่อเข้าใช้'); }
    const old = store.get('vg.rooms') || []; store.set('vg.rooms', [code]);
    $('#roomBox').hidden = false; $('#roomCode').textContent = code.toUpperCase(); setStatus('รอเพื่อนเข้าห้อง…');
    this.watch(code);
    if (this.via === 'db') this.cleanup(old);
  },
  /* rooms this browser created earlier are removed (3 small documents each) so the store stays tiny */
  async cleanup(codes) {
    for (const code of codes) {
      if (code === this.code) continue;
      try { for (const k of ['p0', 'p1']) await this.gdb.doc('rooms/' + code + '/log/' + k).delete(); await this.gdb.doc('rooms/' + code).delete(); } catch (e) { /* best effort */ }
    }
  },
  async join(code, deckId) {
    if (!/^[a-z0-9]{5}$/.test(code)) return this.fail('รหัสห้องมี 5 ตัวอักษร');
    if (!(await this.init())) return this.fail('ใช้โหมดออนไลน์ไม่ได้ในมุมมองนี้');
    this.clear();
    try {
      const ref = this.gdb.doc('rooms/' + code); const s = await ref.get();
      if (!s.exists) return this.fail('ไม่พบห้อง ' + code.toUpperCase() + (this.via === 'room' ? ' — เจ้าของห้องต้องเปิดหน้านี้ค้างไว้' : ''));
      const r = s.data();
      if (r.host !== this.uid && r.guest !== this.uid) {
        if (r.guest) return this.fail('ห้องนี้มีผู้เล่นครบแล้ว');
        await ref.update({ guest: this.uid, guestName: myName(), guestDeck: VG.packDeck(VG.DECKS[deckId]), status: 'playing' });
      }
    } catch (e) { if (this.useRoom()) return this.join(code, deckId); return this.fail('เข้าห้องไม่สำเร็จ — เจ้าของห้องต้องแชร์หน้านี้ให้คุณ (เชิญด้วยอีเมล)'); }
    setStatus('กำลังเข้าห้อง…');
    this.watch(code);
  },
  watch(code) {
    this.code = code; store.set('vg.lastRoom', { code, t: Date.now() });
    this.unsubs.push(this.gdb.doc('rooms/' + code).onSnapshot(s => {
      if (!s.exists) return; const r = s.data(); this.room = r;
      if (r.status === 'playing' && !this.started) { this.started = true; this.begin(r); }
    }, () => this.fail('การเชื่อมต่อห้องหลุด')));
  },
  async begin(r) {
    const hd = VG.unpackDeck('room-host', r.hostDeck), gd = VG.unpackDeck('room-guest', r.guestDeck);
    if (!hd || !gd || !VG.inspectDeck(hd).playable || !VG.inspectDeck(gd).playable) return this.fail('เด็คในห้องนี้ใช้กับหน้าเวอร์ชันนี้ไม่ได้');
    let names = [String(r.hostName || '').slice(0, 16) || 'เจ้าของห้อง', String(r.guestName || '').slice(0, 16) || 'ผู้เข้าร่วม'];
    try { const ps = await this.user.profiles([r.host, r.guest]); names = [(ps[r.host] && ps[r.host].name) || names[0], (ps[r.guest] && ps[r.guest].name) || names[1]]; } catch (e) { /* names stay generic */ }
    if (LOCAL && !$('#lobby').hidden && Home.page === 'online') { const me = r.host === this.uid ? 0 : 1; const d = me ? hd : gd; seat2('in', names[1 - me], topOf(d)); setStatus('เจอกันแล้ว ไฟท์กำลังเริ่ม'); await new Promise(f => setTimeout(f, lowMotion() ? 300 : 1300)); if (!this.started) return; }   // the friend's vanguard takes its place first
    S.mode = 'online'; S.seat = r.host === this.uid ? 0 : 1; S.meta = null;
    S.cfg = { seed: r.seed, first: r.first, players: [{ name: names[0], deck: hd }, { name: names[1], deck: gd }] };
    const g = new VG.Game(S.cfg); g.snapOn = true; g.start();
    openTable(g);
    this.unsubs.push(this.gdb.collection('rooms/' + this.code + '/log').onSnapshot(q => {
      for (const d of q.docs) {
        const i = d.id === 'p0' ? 0 : d.id === 'p1' ? 1 : -1; const x = d.data();
        if (i < 0 || !x || !Array.isArray(x.a)) continue;
        const a = x.a.map(String).filter(v => /^(-?\d+(,-?\d+)*)?$/.test(v));   // answers are lists of integers; a manual action starts with -1
        if (a.length >= this.lists[i].length) this.lists[i] = a;
        if (i === S.seat && a.length > this.mine.length) this.mine = a.slice();
      }
      run();
    }, () => this.fail('การเชื่อมต่อห้องหลุด')));
  },
  async send(sel) {
    const next = this.mine.concat([sel.join(',')]);
    await this.gdb.doc('rooms/' + this.code + '/log/p' + S.seat).set({ a: next });
    this.mine = next;
  },
};

/* ================= live-room store =================
   When this viewer may not write the page's shared database (a friend the owner shared the page with as a Viewer), the game room runs in
   the page's live room instead: each player keeps the documents they wrote in their own presence (a room code joins the named room "vg-<code>"),
   and reads merge everyone's copies, latest write winning. Same shape as the database, so Net (rooms, answer logs) runs unchanged.
   Nothing is stored on a server: each player's own documents are also kept in this browser, so a reload re-joins the room where it was. */
const RoomStore = {
  make(api) {
    const R = { api, rooms: {}, mine: {}, subs: [], ver: 0 };
    const codeOf = p => { const m = /^rooms\/([a-z0-9]{5})(\/|$)/.exec(p); return m ? m[1] : null; };
    const keyOf = code => 'vg.rs.' + code;
    const fire = () => { R.ver++; for (const s of R.subs.slice()) { try { s(); } catch (e) { /* one listener */ } } };
    async function ensure(code) {
      if (!code) return null; if (R.rooms[code]) return R.rooms[code];
      const r = await api.join('vg-' + code); R.rooms[code] = r;
      const kept = store.get(keyOf(code)); if (kept && typeof kept === 'object') for (const p in kept) if (!R.mine[p]) R.mine[p] = kept[p];
      r.onPeers(() => fire(), () => { delete R.rooms[code]; });
      await push(code); return r;
    }
    async function push(code) {
      const r = R.rooms[code]; if (!r) return; const docs = Object.keys(R.mine).filter(p => codeOf(p) === code).map(p => { const v = R.mine[p].v; return [p, R.mine[p].t, v && Array.isArray(v.a) ? { as: v.a.length + ':' + v.a.join(';') } : v]; });   // answer logs travel as one string
      const o = {}; for (const p in R.mine) if (codeOf(p) === code) o[p] = R.mine[p]; store.set(keyOf(code), o);
      try { await r.presence({ vg: 2, docs }); } catch (e) { Net.fail('ข้อมูลห้องสดเกินขีดจำกัด (4 KB) — เกมนี้ยาวเกินไปสำหรับห้องสด ลองเล่นแบบ Editor หรือฉบับในเครื่อง'); }
    }
    function all(code) {
      const out = {}; const take = (p, t, v) => { if (!out[p] || out[p].t < t) out[p] = { t, v }; };
      const r = R.rooms[code]; if (r) for (const peer of r.peers()) { const d = peer.presence && peer.presence.docs; if (!Array.isArray(d)) continue; for (const x of d) if (Array.isArray(x) && typeof x[0] === 'string' && codeOf(x[0]) === code) take(x[0], +x[1] || 0, x[2] && typeof x[2].as === 'string' ? { a: (() => { const t = x[2].as; const k = t.indexOf(':'); const n = parseInt(t, 10) || 0; return n ? t.slice(k + 1).split(';').slice(0, n) : []; })() } : x[2]); }
      for (const p in R.mine) if (codeOf(p) === code) take(p, R.mine[p].t, R.mine[p].v);
      return out;
    }
    const val = p => { const c = codeOf(p); const a = all(c)[p]; return a && a.v !== null && a.v !== undefined ? a.v : undefined; };
    const snap = p => { const d = val(p); return { exists: d !== undefined, id: p.split('/').pop(), data: () => d }; };
    let clock = 0; const now = () => (clock = Math.max(clock + 1, Date.now()));
    async function write(p, v) { const c = codeOf(p); await ensure(c); R.mine[p] = { t: now(), v: v === undefined ? null : v }; await push(c); fire(); }
    const sub = (get, cb) => { let last; const f = () => { const v = get(); const s = JSON.stringify(v.key); if (s !== last) { last = s; cb(v.out); } }; R.subs.push(f); setTimeout(f, 0); return () => { const i = R.subs.indexOf(f); if (i >= 0) R.subs.splice(i, 1); }; };
    const doc = p => ({ id: p.split('/').pop(),
      async set(v) { await write(p, v); },
      async get() { const c = codeOf(p); await ensure(c); for (let k = 0; k < 25 && val(p) === undefined; k++) await new Promise(r => setTimeout(r, 120)); return snap(p); },
      async update(v) { await ensure(codeOf(p)); await write(p, Object.assign({}, val(p), v)); },
      async delete() { await write(p, null); },
      onSnapshot(cb) { ensure(codeOf(p)).catch(() => {}); return sub(() => { const s = snap(p); return { key: s.exists ? s.data() : null, out: s }; }, cb); } });
    const list = p => { const c = codeOf(p); const A = all(c); return Object.keys(A).filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/') && A[k].v !== null).sort().map(snap); };
    return { doc, collection: p => ({ doc: id => doc(p + '/' + id), async get() { await ensure(codeOf(p)); return { docs: list(p) }; }, onSnapshot(cb) { ensure(codeOf(p)).catch(() => {}); return sub(() => { const l = list(p); return { key: l.map(d => [d.id, d.data()]), out: { docs: l } }; }, cb); } }) };
  },
};

/* ================= direct link between two local copies =================
   The copy that runs from disk has no shared database, so two players connect browser to browser (WebRTC data channel).
   There is no server in between: the two connection texts are carried by the players themselves (copy, paste into a chat, paste back).
   On top of the channel sits a tiny replicated document store with the same shape as the published page's database, so the room code above works unchanged.
   Only moves travel through it; each side shows card pictures from its own machine. */
const P2P = {
  pc: null, ch: null, role: null, docs: {}, subs: [], open: false, store: null, viaQL: false, resume: false, await: false,
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  unb64(t) { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; },
  async pack(o) {
    const raw = new TextEncoder().encode(JSON.stringify(o));
    if (window.CompressionStream) { try { const buf = await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'VGZ' + this.b64(new Uint8Array(buf)); } catch (e) { /* fall through to the plain form */ } }
    return 'VGR' + this.b64(raw);
  },
  async unpack(code) {
    code = String(code || '').replace(/\s+/g, ''); const kind = code.slice(0, 3); if (kind !== 'VGZ' && kind !== 'VGR') throw new Error('not a code');
    let u = this.unb64(code.slice(3));
    if (kind === 'VGZ') u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    const o = JSON.parse(new TextDecoder().decode(u)); if (!o || typeof o.s !== 'string' || (o.t !== 'o' && o.t !== 'a')) throw new Error('not a code'); return o;
  },
  mkStore() {
    const P = this;
    const snap = p => { const d = P.docs[p]; return { exists: d !== undefined, id: p.split('/').pop(), data: () => d }; };
    const fire = () => { for (const s of P.subs.slice()) s(); };
    P.write = (p, v, remote) => { if (v === undefined || v === null) delete P.docs[p]; else P.docs[p] = v; if (!remote && P.ch && P.ch.readyState === 'open') P.ch.send(JSON.stringify({ p, v: v === undefined ? null : v })); setTimeout(fire, 0); };
    const sub = (get, cb) => { let last; const f = () => { const v = get(); const s = JSON.stringify(v.key); if (s !== last) { last = s; cb(v.out); } }; P.subs.push(f); setTimeout(f, 0); return () => { const i = P.subs.indexOf(f); if (i >= 0) P.subs.splice(i, 1); }; };
    const doc = p => ({ id: p.split('/').pop(), async set(v) { P.write(p, v); }, async get() { return snap(p); }, async update(v) { P.write(p, Object.assign({}, P.docs[p], v)); }, async delete() { P.write(p, undefined); }, onSnapshot(cb) { return sub(() => ({ key: P.docs[p], out: snap(p) }), cb); } });
    const list = p => Object.keys(P.docs).filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/')).sort().map(snap);
    return { doc, collection: p => ({ doc: id => doc(p + '/' + id), async get() { return { docs: list(p) }; }, onSnapshot(cb) { return sub(() => { const l = list(p); return { key: l.map(d => [d.id, d.data()]), out: { docs: l } }; }, cb); } }) };
  },
  close() { const pc = this.pc; this.pc = null; this.open = false; this.docs = {}; this.subs = []; try { if (this.ch) this.ch.close(); } catch (e) { /* already closed */ } try { if (pc) pc.close(); } catch (e) { /* already closed */ } this.ch = null; },
  start(role) {
    this.close(); this.role = role; this.store = this.mkStore(); this.viaQL = false;
    const pc = this.pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] });
    pc.addEventListener('connectionstatechange', () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === 'failed') { const was = this.open; this.open = false; Net.fail(was ? 'การเชื่อมต่อกับเพื่อนหลุด — ต้องสร้างรหัสและเชื่อมต่อใหม่' : 'เชื่อมต่อไม่สำเร็จ — เครือข่ายของฝั่งใดฝั่งหนึ่งไม่ยอมให้เชื่อมตรง ลองเปลี่ยนเครือข่าย (เช่น Wi-Fi บ้านแทนเน็ตมือถือ) แล้วสร้างรหัสใหม่'); }
    });
    if (role === 'host') this.bind(pc.createDataChannel('vg', { ordered: true })); else pc.addEventListener('datachannel', e => this.bind(e.channel));
    return pc;
  },
  gathered(pc) { return new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 3500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); },
  async offer() { const pc = this.start('host'); await pc.setLocalDescription(await pc.createOffer()); await this.gathered(pc); return this.pack({ t: 'o', s: pc.localDescription.sdp }); },
  async reply(code) { const o = await this.unpack(code); if (o.t !== 'o') throw new Error('wrong kind'); const pc = this.start('guest'); await pc.setRemoteDescription({ type: 'offer', sdp: o.s }); await pc.setLocalDescription(await pc.createAnswer()); await this.gathered(pc); return this.pack({ t: 'a', s: pc.localDescription.sdp }); },
  async accept(code) { const a = await this.unpack(code); if (a.t !== 'a') throw new Error('wrong kind'); if (!this.pc || this.role !== 'host') throw new Error('no offer'); await this.pc.setRemoteDescription({ type: 'answer', sdp: a.s }); },
  bind(ch) {
    this.ch = ch;
    ch.addEventListener('open', async () => {
      if (this.ch !== ch) return; this.open = true; this.netUp();
      if (this.resume) { this.resume = false; ch.send(JSON.stringify({ sync: this.docs })); setStatus('ต่อกลับกับเพื่อนแล้ว — เล่นต่อได้'); if (!$('#table').hidden) logLine('ต่อกลับกับเพื่อนแล้ว — เล่นต่อจากเดิม', 't'); return; }
      if (this.await) {   // reopened a room after closing the game: wait for the friend's copy of the fight; nothing comes → a new fight
        setStatus('เชื่อมต่อแล้ว กำลังกู้ไฟท์เดิม…');
        setTimeout(async () => { if (this.ch !== ch || !this.await) return; this.await = false; if (this.role === 'host') { setStatus('ไม่มีไฟท์เดิมให้กู้ — เริ่มไฟท์ใหม่'); await Net.create(S.decks[0]); this.invite(ch); } }, 4000);
        return;
      }
      setStatus('เชื่อมต่อกับเพื่อนแล้ว กำลังเริ่มไฟท์…');
      if (this.role === 'host') { await Net.create(S.decks[0]); this.invite(ch); }
    });
    ch.addEventListener('message', e => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (!m || typeof m !== 'object' || this.ch !== ch) return; this.netUp();
      if (m.sync && typeof m.sync === 'object' && String(e.data).length < 400000) { this.merge(m.sync); return; }
      if (typeof m.room === 'string' && this.role === 'guest' && /^[a-z0-9]{5}$/.test(m.room)) { this.await = false; if (Net.code !== m.room) Net.join(m.room, S.decks[0]); return; }
      if (typeof m.p === 'string' && /^rooms\/[a-z0-9]{5}(\/log\/p[01])?$/.test(m.p) && String(e.data).length < 200000) this.write(m.p, m.v, true);
    });
    ch.addEventListener('close', () => { if (this.ch === ch && this.open) { this.open = false; if (this.viaQL && QL.code && (Net.started || Net.code)) QL.lost(); else if (this.viaQL && this.await && QL.code && QL.role === 'guest' && QL.rejoinGuest) QL.knock(); else Net.fail('การเชื่อมต่อกับเพื่อนหลุด — ต้องสร้างรหัสและเชื่อมต่อใหม่'); } });
  },
  /* tell the friend which room to join; a message can get lost on the way, so the room is sent again until the fight starts */
  invite(ch) {
    const code = Net.code, p = 'rooms/' + code; const on = () => this.ch === ch && ch.readyState === 'open' && Net.code === code && !Net.started;
    if (!code || !on()) return; ch.send(JSON.stringify({ room: code }));
    const t = setInterval(() => { if (!on()) return clearInterval(t); ch.send(JSON.stringify({ sync: { [p]: this.docs[p] } })); }, 2500);
  },
  netUp() { if (Net.db === this.store && Net.ready) return; Net.db = this.store; Net.gdb = this.store; Net.deckDb = false; Net.via = 'p2p'; Net.uid = this.role; Net.user = { id: async () => this.role, profiles: async () => ({}) }; Net.ready = true; },
  /* the other side's copy of the room after a reconnect: take whatever is newer (answer logs only grow), send back what they miss */
  merge(docs) {
    const again = Net.started || this.await; let room = null; const ok = p => /^rooms\/[a-z0-9]{5}(\/log\/p[01])?$/.test(p); const len = v => v && Array.isArray(v.a) ? v.a.length : -1;
    for (const p in docs) {
      if (!ok(p)) continue; const v = docs[p];
      if (p.includes('/log/')) { if (len(v) > len(this.docs[p])) this.write(p, v, true); }
      else { room = p; if (!this.docs[p] && v && typeof v === 'object') this.write(p, v, true); }
    }
    for (const p in this.docs) if (ok(p) && (p.includes('/log/') ? len(this.docs[p]) > len(docs[p]) : !docs[p] || this.docs[p].guest && !docs[p].guest) && this.ch && this.ch.readyState === 'open') this.ch.send(JSON.stringify({ p, v: this.docs[p] }));
    this.await = false;
    if (room && !Net.code) Net.join(room.split('/')[1], S.decks[0]);
    if (again) setStatus('ต่อกลับกับเพื่อนแล้ว — เล่นต่อได้');
  },
};
/* ================= quick room: a 6-character code instead of the long connection texts =================
   The two game windows find each other through the free PeerJS meeting service (it only passes the connection handshake; the game itself
   travels window to window, and PeerJS's relay steps in when two networks cannot reach each other directly). The connection then feeds
   the same replicated store as the long-code link above, so the room, the answer logs and the game run unchanged. */
/* ===== online rooms of the game: no account, no Claude =====
   A room has a 6-letter code. Players link directly (PeerJS / WebRTC); when a network blocks that, the same messages go through a public MQTT broker (relay).
   The broker also carries the list of open rooms (retained message per room, cleared by the broker if the host's game closes).
   A dropped link is retried by itself and the game continues: both sides keep the room and the answer logs and swap them when they meet again. */
const MQP = 'vgdl/v1/';
const MQ = {
  urls() { const u = store.get('vg.mqtt'); return Array.isArray(u) && u.length ? u : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt']; },
  /* a connected client of one broker */
  one(url, will) {
    return new Promise((res, rej) => {
      let done = false, c, t; const bad = () => { if (done) return; done = true; clearTimeout(t); try { c.end(true); } catch (e) { /* gone */ } rej(new Error('no broker')); };
      try { c = window.mqtt.connect(url, { clientId: 'vgdl_' + Math.random().toString(36).slice(2, 12), connectTimeout: 7000, reconnectPeriod: 0, keepalive: 20, clean: true, will }); } catch (e) { return bad(); }
      t = setTimeout(bad, 8000);
      c.once('connect', () => { if (done) return; done = true; clearTimeout(t); c.options.reconnectPeriod = 2500; c.vgUrl = url; c.setMaxListeners && c.setMaxListeners(50); res(c); });
      c.on('error', bad);
    });
  },
  /* the first broker that answers, asked one after another */
  async conn(will) { for (const url of this.urls()) { try { return await this.one(url, will); } catch (e) { /* ask the next one */ } } throw new Error('no broker'); },
  /* every broker at once: two games can sit on different ones, so whoever looks for the other must look everywhere. up(client) for each that answers; resolves to how many did */
  async all(up) { const l = await Promise.all(this.urls().map(u => this.one(u).then(c => { up(c); return 1; }, () => 0))); return l.reduce((a, b) => a + b, 0); },
  /* a channel through the broker, shaped like an RTCDataChannel for P2P.bind */
  relay(c, code, me, gid) {
    const H = { open: [], message: [], close: [] }; let st = 'connecting'; let seen = Date.now();
    const fire = (t, e) => { for (const f of H[t].slice()) { try { f(e); } catch (x) { /* one listener */ } } };
    const out = MQP + 'r/' + code + '/' + me, inT = MQP + 'r/' + code + '/' + (me === 'h' ? 'g' : 'h');
    const end = () => { if (st === 'closed') return; const was = st; st = 'closed'; clearInterval(beat); c.removeListener('message', onMsg); c.removeListener('offline', onOff); if (was === 'open') fire('close', {}); };
    const onMsg = (t, buf) => {
      if (t !== inT) return; let m; try { m = JSON.parse(String(buf)); } catch (e) { return; }
      if (!m || m.g !== gid) return; seen = Date.now();
      if (m.k === 'm' && st === 'open' && typeof m.x === 'string') fire('message', { data: m.x });
      else if (m.k === 'bye') end();
    };
    const onOff = () => setTimeout(() => { if (!c.connected) end(); }, 6000);   // our own internet went away
    const pub = o => { try { c.publish(out, JSON.stringify(o), { qos: 1 }); } catch (e) { /* offline: the broker client queues or drops */ } };
    const beat = setInterval(() => { if (st !== 'open') return; pub({ k: 'p', g: gid }); if (Date.now() - seen > 25000) end(); }, 5000);   // the other side vanished without saying goodbye
    c.on('message', onMsg); c.on('offline', onOff);
    return {
      g: gid,
      addEventListener(t, f) { if (t === 'open' && st === 'open') queueMicrotask(() => f({})); else if (H[t]) H[t].push(f); },
      send(x) { pub({ k: 'm', g: gid, x }); },
      close() { if (st === 'closed') return; pub({ k: 'bye', g: gid }); end(); },
      get readyState() { return st; },
      _open() { if (st !== 'connecting') return; st = 'open'; seen = Date.now(); fire('open', {}); },
    };
  },
};
/* the list of open rooms (shown on the LINK FIGHT page) */
const Rooms = {
  cs: [], busy: false, rooms: {}, timer: 0, run: 0,
  async start() {
    if (this.cs.length || this.busy) return this.draw(); this.busy = true; const run = ++this.run; this.draw();
    this.timer = setInterval(() => this.draw(), 20000);
    await MQ.all(c => {
      if (this.run !== run) { try { c.end(true); } catch (e) { /* gone */ } return; }
      this.cs.push(c); const sub = () => c.subscribe(MQP + 'lobby/+', { qos: 0 });
      c.on('connect', sub);
      c.on('message', (t, buf) => {
        const code = t.split('/').pop(); if (!/^[A-Z2-9]{6}$/.test(code)) return;
        let o = null; try { o = buf.length ? JSON.parse(String(buf)) : null; } catch (e) { o = null; }
        if (!o || typeof o !== 'object' || Math.abs(Date.now() - (+o.t || 0)) > 15 * 60e3) delete this.rooms[code];
        else this.rooms[code] = { n: String(o.n || '').slice(0, 16), d: String(o.d || '').slice(0, 40), na: String(o.na || '').slice(0, 30), c: String(o.c || '').slice(0, 24), t: Math.min(+o.t || Date.now(), Date.now()), seen: Date.now() };
        this.draw();
      });
      sub(); this.draw();
    });
    if (this.run !== run) return;
    this.busy = false; if (!this.cs.length) { clearInterval(this.timer); this.timer = 0; } this.draw();
  },
  stop() { this.run++; this.busy = false; clearInterval(this.timer); this.timer = 0; for (const c of this.cs) { try { c.end(true); } catch (e) { /* gone */ } } this.cs = []; this.rooms = {}; },
  draw() {
    const el = $('#qlList'); if (!el) return;
    const now = Date.now(); const list = Object.keys(this.rooms).filter(k => k !== QL.code && now - this.rooms[k].seen < 4 * 60e3).sort((a, b) => this.rooms[b].t - this.rooms[a].t);
    $('#qlCount').textContent = list.length ? ' ' + list.length + ' ห้อง' : '';
    const say = (a, b) => '<div class="on-none"><b>' + a + '</b><p>' + b + '</p></div>';
    if (!this.cs.length) { this.html = ''; el.innerHTML = this.busy ? say('กำลังดูรายการห้อง', 'รอสักครู่') : say('ดูรายการห้องไม่ได้ตอนนี้', 'ยังเข้าห้องด้วยรหัสได้ตามปกติ'); return; }
    const ago = r => { const m = Math.max(0, Math.round((Date.now() - r.t) / 60000)); return m < 1 ? 'เพิ่งเปิด' : 'รอมา ' + m + ' นาที'; };
    if (!list.includes(this.sel)) this.sel = list[0];
    const h = list.length ? list.map(k => { const r = this.rooms[k], on = k === this.sel, no = r.c && VG.card(r.c) ? r.c : ''; return '<div class="qlr pl6' + (on ? ' on' : '') + '" data-room="' + k + '"><span class="dkl-f" aria-hidden="true"' + (no ? ' data-th="' + esc(no) + '"' : '') + '>' + (no ? staticCard(no, true) : '<i>' + esc((r.n || '?').slice(0, 1).toUpperCase()) + '</i>') + '</span><div class="qlr-t"><b>' + esc(r.n || 'ไม่ระบุชื่อ') + '</b><small><span title="' + esc(r.d || '') + '">' + esc(r.na || r.d || 'ไม่ระบุเด็ค') + '</span><span>' + ago(r) + '</span></small></div><button type="button" class="pl6' + (on ? ' yel' : '') + '" data-qlj="' + k + '" aria-label="ท้าสู้ ' + esc(r.n || k) + '">ท้าสู้</button></div>'; }).join('')
      : say('ยังไม่มีห้องเปิดรอ', 'กด สร้างห้อง เพื่อเปิดห้องแรก แล้วให้เพื่อนกดท้าสู้จากรายการนี้');
    if (h !== this.html) { this.html = h; el.innerHTML = h; }
  },
};
const QL = {
  peer: null, mq: null, asks: [], code: null, role: null, gid: null, tryN: 0, linked: false, rejoin: false, everLinked: false, advT: 0, retryT: 0, lostT: 0, knockT: 0,
  cfg() { const h = store.get('vg.peerHost'); return h && typeof h === 'object' ? Object.assign({}, h) : {}; },
  active() { return !!(this.code && P2P.viaQL); },
  adapt(conn) {
    const H = { open: [], message: [], close: [] }; const fire = (t, e) => { for (const f of H[t].slice()) { try { f(e); } catch (x) { /* one listener */ } } };
    let closed = false; const shut = () => { if (closed) return; closed = true; fire('close', {}); };
    conn.on('open', () => fire('open', {})); conn.on('data', d => fire('message', { data: typeof d === 'string' ? d : JSON.stringify(d) })); conn.on('close', shut); conn.on('error', shut);
    try { const pc = conn.peerConnection; if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') setTimeout(() => { if (pc.connectionState !== 'connected') shut(); }, pc.connectionState === 'failed' ? 0 : 5000); }); } catch (e) { /* no state events */ }
    return { addEventListener: (t, f) => { if (t === 'open' && conn.open) queueMicrotask(() => f({})); else if (H[t]) H[t].push(f); }, send: x => { try { conn.send(x); } catch (e) { shut(); } }, close: () => { closed = true; try { conn.close(); } catch (e) { /* already closed */ } }, get readyState() { return closed ? 'closed' : conn.open ? 'open' : 'connecting'; } };
  },
  /* put a fresh link under the room; if a game is running in this room already, keep it and catch up instead */
  attach(ch, role) {
    this.linked = true; clearTimeout(this.lostT); clearTimeout(this.retryT);
    if (P2P.store && P2P.viaQL && Net.started && P2P.role === role) { const old = P2P.ch; P2P.ch = null; try { if (old && old !== ch) old.close(); } catch (e) { /* gone */ } P2P.resume = true; P2P.bind(ch); return; }
    P2P.close(); P2P.role = role; P2P.store = P2P.mkStore(); P2P.viaQL = true; P2P.await = this.rejoin || role === 'guest' && this.rejoinGuest; P2P.bind(ch);
    this.everLinked = true; this.advert(); store.set('vg.qlLast', { code: this.code, role, t: Date.now() });
  },
  lobbyT(code) { return MQP + 'lobby/' + code; },
  advert() {
    if (!this.mq || this.role !== 'host' || !this.code) return;
    const show = !!($('#qlPub') && $('#qlPub').checked) && !this.rejoin && !this.everLinked; const d = VG.DECKS[S.decks[0]];
    try { Presence.pub(); } catch (e) { /* no status */ }
    try { this.mq.publish(this.lobbyT(this.code), show ? JSON.stringify({ n: myName(), d: d ? d.name : '', na: d ? VG.deckNation(d) || '' : '', c: topVanguard(S.decks[0]) || '', t: Date.now(), v: 1 }) : '', { qos: 1, retain: true }); } catch (e) { /* offline */ }
  },
  /* the brokers asked while looking for the room are let go, except the one the game runs through */
  hush(keep) { for (const c of this.asks) if (c !== keep) { try { c.end(true); } catch (e) { /* gone */ } } this.asks = []; },
  drop() {
    this.hush(); clearTimeout(this.retryT); clearTimeout(this.lostT); clearInterval(this.advT); this.tryN++; this.linked = false;
    if (this.mq) { const c = this.mq; this.mq = null; try { if (this.role === 'host' && this.code) c.publish(this.lobbyT(this.code), '', { qos: 1, retain: true }); } catch (e) { /* offline */ } setTimeout(() => { try { c.end(); } catch (e) { /* gone */ } }, 400); }
    if (this.peer) { try { this.peer.destroy(); } catch (e) { /* gone */ } } this.peer = null; this.code = null;
  },
  newCode() { return Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''); },
  host(opts) {
    opts = opts || {}; this.drop(); const code = opts.code || this.newCode(); const my = this.tryN;
    this.code = code; this.role = 'host'; this.rejoin = !!opts.code; this.everLinked = false; this.rejoinGuest = false;
    setStatus(this.rejoin ? 'กำลังเปิดห้อง ' + code + ' อีกครั้ง…' : 'กำลังสร้างห้อง…');
    let shown = false; let paths = 0, failed = 0;
    const ready = () => { if (shown || this.tryN !== my) return; shown = true; this.up = code; $('#qlCode').textContent = code; qlWaitUI(true, this.rejoin); setStatus(''); store.set('vg.qlLast', { code, role: 'host', t: Date.now() }); Rooms.draw(); };
    const bad = () => { if (++failed >= paths && !shown && this.tryN === my) setStatus('ต่ออินเทอร์เน็ตไม่ได้ — ตรวจเน็ตแล้วกดสร้างห้องอีกครั้ง', true); };
    if (window.Peer) {
      paths++;
      const peer = this.peer = new window.Peer('vgdl-' + code.toLowerCase(), this.cfg());
      peer.on('open', () => { if (this.peer === peer) ready(); });
      peer.on('connection', conn => { if (this.peer !== peer) return; if (P2P.open) { conn.on('open', () => conn.close()); return; } setStatus('เพื่อนกำลังเข้าห้อง'); seat2('join', 'เพื่อนกำลังเข้าห้อง'); this.attach(this.adapt(conn), 'host'); });
      peer.on('disconnected', () => { if (this.peer === peer) setTimeout(() => { try { if (this.peer === peer && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch (e) { /* retried on the next drop */ } }, 2000); });
      peer.on('error', e => { if (this.peer !== peer) return; if (e && e.type === 'unavailable-id' && !this.rejoin && !shown && !this.everLinked) return this.host(); if (!shown) bad(); });
    }
    if (window.mqtt) {
      paths++;
      MQ.conn({ topic: this.lobbyT(code), payload: '', qos: 1, retain: true }).then(c => {
        if (this.tryN !== my) { try { c.end(true); } catch (e) { /* gone */ } return; }
        this.mq = c; const gT = MQP + 'r/' + code + '/g', hT = MQP + 'r/' + code + '/h';
        c.on('connect', () => { c.subscribe(gT, { qos: 1 }); this.advert(); });
        c.subscribe(gT, { qos: 1 });
        c.on('message', (t, buf) => {
          if (t !== gT) return; let m; try { m = JSON.parse(String(buf)); } catch (e) { return; }
          if (!m || m.k !== 'hi' || typeof m.g !== 'string' || m.g.length > 40) return;
          const cur = P2P.viaQL && P2P.ch && P2P.ch.g === m.g && P2P.ch.readyState === 'open';
          if (cur) { c.publish(hT, JSON.stringify({ k: 'ok', g: m.g }), { qos: 1 }); return; }
          if (P2P.open) { c.publish(hT, JSON.stringify({ k: 'full', g: m.g }), { qos: 1 }); return; }
          setStatus('เพื่อนกำลังเข้าห้อง'); seat2('join', 'เพื่อนกำลังเข้าห้อง');
          const ch = MQ.relay(c, code, 'h', m.g); this.attach(ch, 'host'); c.publish(hT, JSON.stringify({ k: 'ok', g: m.g }), { qos: 1 }); ch._open();
        });
        this.advert(); this.advT = setInterval(() => this.advert(), 60000); ready();
      }, bad);
    }
    if (!paths) setStatus('ไฟล์เกมนี้ไม่มีระบบห้องออนไลน์ — ใช้วิธีแลกรหัสยาว', true);
  },
  join(raw, opts) {
    opts = opts || {};
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) return setStatus('รหัสห้องมี 6 ตัว', true);
    if (!window.Peer && !window.mqtt) return setStatus('ไฟล์เกมนี้ไม่มีระบบห้องออนไลน์ — ใช้วิธีแลกรหัสยาว', true);
    this.drop(); const my = this.tryN; this.code = code; this.role = 'guest'; this.rejoin = false; this.rejoinGuest = !!opts.rejoin;
    if (opts.rejoin && !opts.resume) this.knockT = Date.now();
    if (!opts.resume || !this.gid) this.gid = 'g' + Math.random().toString(36).slice(2, 12);
    if (!opts.resume) { setStatus('กำลังเข้าห้อง ' + code); seat2('join', 'กำลังเข้าห้อง ' + code); }
    const finish = ch => { if (this.tryN !== my || this.linked) { try { ch.close(); } catch (e) { /* gone */ } return; } this.hush(this.mq); this.attach(ch, 'guest'); };
    let relayOn = false, noRoom = 0, full = false;
    const relay = () => {
      if (relayOn || this.linked || this.tryN !== my) return; relayOn = true;
      if (!window.mqtt) { noRoom++; return; }
      const hT = MQP + 'r/' + code + '/h', gT = MQP + 'r/' + code + '/g', gid = this.gid;
      MQ.all(c => {   // the host sits on one of the brokers: knock on all, the one that answers carries the game
        if (this.tryN !== my || this.linked) { try { c.end(true); } catch (e) { /* gone */ } return; }
        this.asks.push(c);
        c.on('message', (t, buf) => { if (t !== hT) return; let m; try { m = JSON.parse(String(buf)); } catch (e) { return; } if (!m || m.g !== gid) return; if (m.k === 'ok' && !this.linked && this.tryN === my) { this.mq = c; c.on('connect', () => c.subscribe(hT, { qos: 1 })); const ch = MQ.relay(c, code, 'g', gid); finish(ch); ch._open(); } else if (m.k === 'full') full = true; });
        c.subscribe(hT, { qos: 1 }, () => { let n = 0; const hi = () => { if (this.linked || this.tryN !== my || n++ > 6) return; try { c.publish(gT, JSON.stringify({ k: 'hi', g: gid }), { qos: 1 }); } catch (e) { /* offline */ } setTimeout(hi, 2000); }; hi(); });
      }).then(n => { if (!n) noRoom++; });
    };
    if (window.Peer) {
      const peer = this.peer = new window.Peer('vgdl-' + this.gid + Math.random().toString(36).slice(2, 5), this.cfg());
      peer.on('open', () => { if (this.peer !== peer) return; const conn = peer.connect('vgdl-' + code.toLowerCase(), { reliable: true, serialization: 'raw' }); const ad = this.adapt(conn); ad.addEventListener('open', () => finish(ad)); });
      peer.on('error', e => { if (this.peer !== peer) return; if (e && e.type === 'peer-unavailable') noRoom++; relay(); });
      setTimeout(relay, 5000);
    } else relay();
    if (!opts.resume) setTimeout(() => { if (this.tryN === my && !this.linked) setStatus(full ? 'ห้องนี้มีผู้เล่นครบแล้ว' : noRoom ? 'ไม่พบห้อง ' + code + ' — ตรวจรหัส หรือให้เพื่อนกดสร้างห้องใหม่' : 'เข้าห้องไม่สำเร็จ — ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', true), seat2('lost', full ? 'ห้องเต็มแล้ว' : 'เข้าห้องไม่สำเร็จ'); }, 18000);
  },
  /* back to the room right after closing the game: the host has not noticed yet that the old link is gone and turns us away → knock again for a minute */
  knock() {
    this.linked = false; const code = this.code;
    if (Date.now() - this.knockT > 60000) return Net.fail('กลับเข้าห้อง ' + code + ' ไม่สำเร็จ — รอสักครู่แล้วกด "กลับเข้าห้องล่าสุด" อีกครั้ง');
    setStatus('ห้องยังไม่ว่าง กำลังลองเข้าใหม่…'); clearTimeout(this.retryT);
    this.retryT = setTimeout(() => { if (!P2P.open && this.code === code) this.join(code, { rejoin: true, resume: true }); }, 3000);
  },
  /* the link dropped during a game: try again by ourselves, the game goes on from where it was */
  lost() {
    P2P.open = false; this.linked = false; const t0 = Date.now();
    setStatus('การเชื่อมต่อหลุด — กำลังต่อกลับเอง…', true); if (!$('#table').hidden) logLine('การเชื่อมต่อกับเพื่อนหลุด — กำลังต่อกลับเอง (เล่นต่อได้เมื่อต่อติด)', 't');
    const give = () => { if (!P2P.open && this.code) Net.fail('ต่อกลับไม่สำเร็จภายใน 3 นาที — ให้เจ้าของห้องกด "กลับเข้าห้องล่าสุด" แล้วอีกฝั่งกดตามเพื่อเล่นต่อ'); };
    if (this.role === 'guest') {
      const code = this.code;
      const again = () => { if (P2P.open || this.role !== 'guest') return; if (Date.now() - t0 > 180000) return give(); this.join(code, { resume: true }); this.retryT = setTimeout(again, 15000); };
      again();
    } else {
      try { if (this.peer && this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect(); } catch (e) { /* the peer retries on its own */ }
      this.lostT = setTimeout(give, 180000);
    }
  },
};
function p2pWire() {
  $('#qlHost').addEventListener('click', () => QL.host());
  $('#qlName').value = myName(); $('#qlName').addEventListener('input', e => { store.set('vg.name', e.target.value.trim().slice(0, 16)); fitNames(); });
  $('#qlPub').addEventListener('change', () => QL.advert());
  $('#qlCancel').addEventListener('click', () => { p2pReset(); setStatus('ปิดห้องแล้ว'); Rooms.draw(); });
  $('#qlBoxes').insertAdjacentHTML('beforeend', Array.from({ length: 6 }, () => '<span class="bx6" aria-hidden="true">' + VGKit.frame() + '<b></b></span>').join('')); for (const t of ['input', 'focus', 'blur']) $('#qlIn').addEventListener(t, codeBoxes); seat2('idle', 'รอเพื่อนเข้าห้อง'); $('#qlWait').insertAdjacentHTML('afterbegin', VGKit.frame()); document.querySelector('.on-man').insertAdjacentHTML('afterbegin', VGKit.frame());
  $('#qlList').addEventListener('click', e => { const b = e.target.closest('[data-qlj]'); if (b) return QL.join(b.dataset.qlj); const w = e.target.closest('[data-room]'); if (w && Rooms.sel !== w.dataset.room) { Rooms.sel = w.dataset.room; Sfx.hover(); Rooms.draw(); } });
  $('#qlBack').addEventListener('click', () => { const l = store.get('vg.qlLast'); if (!l || !l.code) return; if (l.role === 'host') QL.host({ code: l.code }); else QL.join(l.code, { rejoin: true }); });
  $('#qlJoin').addEventListener('click', () => QL.join($('#qlIn').value));
  $('#qlIn').addEventListener('keydown', e => { if (e.key === 'Enter') QL.join($('#qlIn').value); });
  $('#qlCopy').addEventListener('click', e => { const b = e.currentTarget.firstChild; const t = QL.code || ''; const done = () => { b.textContent = 'คัดลอกแล้ว'; setTimeout(() => { b.textContent = 'คัดลอกรหัส'; }, 1400); }; try { navigator.clipboard.writeText(t).then(done, done); } catch (x) { done(); } });
  const role = r => { for (const b of $('#p2pRole').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.role === r)); $('#p2pHost').hidden = r !== 'host'; $('#p2pGuest').hidden = r !== 'guest'; };
  const copy = (ta, btn) => { const t = $(ta); t.focus(); t.select(); const done = () => { const o = btn.textContent; btn.textContent = 'คัดลอกแล้ว'; setTimeout(() => { btn.textContent = o; }, 1400); }; try { navigator.clipboard.writeText(t.value).then(done, () => { try { document.execCommand('copy'); done(); } catch (e) { /* the text stays selected for a manual copy */ } }); } catch (e) { try { document.execCommand('copy'); done(); } catch (x) { /* stays selected */ } } };
  const bad = 'รหัสไม่ถูกต้อง — คัดลอกมาให้ครบทั้งก้อน (ขึ้นต้นด้วย VG) และวางให้ถูกช่อง';
  $('#p2pRole').addEventListener('click', e => { const b = e.target.closest('button'); if (b) role(b.dataset.role); });
  $('#p2pMake').addEventListener('click', async () => { if (!window.RTCPeerConnection) return setStatus('เบราว์เซอร์นี้เชื่อมตรงไม่ได้ ใช้ Chrome หรือ Edge', true); setStatus('กำลังสร้างรหัสห้อง…'); $('#p2pMake').disabled = true; try { $('#p2pOffer').value = await P2P.offer(); $('#p2pHost2').hidden = false; setStatus('ส่งรหัสห้องให้เพื่อน แล้วรอรหัสตอบกลับ'); } catch (e) { setStatus('สร้างรหัสไม่สำเร็จ ลองอีกครั้ง', true); } $('#p2pMake').disabled = false; });
  $('#p2pCopyO').addEventListener('click', e => copy('#p2pOffer', e.currentTarget));
  $('#p2pConnect').addEventListener('click', async () => { try { await P2P.accept($('#p2pAnsIn').value); setStatus('กำลังเชื่อมต่อ…'); } catch (e) { setStatus(e.message === 'no offer' ? 'กด “สร้างรหัสห้อง” ก่อน' : bad, true); } });
  $('#p2pReply').addEventListener('click', async () => { if (!window.RTCPeerConnection) return setStatus('เบราว์เซอร์นี้เชื่อมตรงไม่ได้ ใช้ Chrome หรือ Edge', true); setStatus('กำลังสร้างรหัสตอบกลับ…'); try { $('#p2pAns').value = await P2P.reply($('#p2pOfferIn').value); $('#p2pGuest2').hidden = false; setStatus('ส่งรหัสตอบกลับให้เพื่อน เมื่อเพื่อนกดเชื่อมต่อ ไฟท์จะเริ่มเอง'); } catch (e) { setStatus(bad, true); } });
  $('#p2pCopyA').addEventListener('click', e => copy('#p2pAns', e.currentTarget));
  role('host');
}
function qlWaitUI(on, rejoin) { if (!$('#qlWait')) return; $('#qlWait').hidden = !on; $('#qlCreate').hidden = !!on; if (on) { $('#qlWaitNote').textContent = rejoin ? 'ห้องเดิม รอเพื่อนกลับเข้ามา' : 'รหัสห้องของคุณ ส่งให้เพื่อน'; seat2('wait', rejoin ? 'รอเพื่อนกลับเข้าห้อง' : 'รอเพื่อนเข้าห้อง'); } else seat2('idle', 'รอเพื่อนเข้าห้อง'); }
/* the friend's place on the right: idle (dim wheel), wait (the wheel pulses), join (a ring runs round it), in (their vanguard stands there), lost (broken frame) */
function seat2(st, text, no) {
  const e = $('#qlSeat'); if (!e) return; e.dataset.st = st; $('#qlSeatT').textContent = text; $('#qlSeatC').innerHTML = no ? '<div class="fc" data-th="' + esc(no) + '">' + staticCard(no, true) + '</div>' : ''; $('#qlSeatW').innerHTML = VGKit.wheel(no ? 'coral' : 'silver', no ? 230 : 150);
  if (no && !lowMotion()) $('#qlSeatC').firstChild.animate(VGKit.M.frames(.7, 26, t => ({ transform: 'translateX(' + ((1 - VGKit.M.spring(t, .72, 10)) * 420).toFixed(1) + 'px)', opacity: VGKit.clamp(t / .12) })), { duration: 700 });
}
/* the six code boxes: one real field lies over them, the letters are drawn in the boxes */
function codeBoxes() { const el = $('#qlIn'); const v = el.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (v !== el.value) el.value = v; const f = document.activeElement === el; document.querySelectorAll('#qlBoxes .bx6').forEach((b, i) => { b.classList.toggle('on', i < v.length); b.classList.toggle('now', f && i === Math.min(5, v.length) && v.length < 6); b.lastChild.textContent = v[i] || ''; }); }
function p2pReset() { P2P.close(); P2P.viaQL = false; QL.drop(); qlWaitUI(false); for (const id of ['#p2pOffer', '#p2pAnsIn', '#p2pOfferIn', '#p2pAns']) $(id).value = ''; $('#p2pHost2').hidden = true; $('#p2pGuest2').hidden = true; }

/* ===== player accounts (game only): sign up / log in with e-mail + password on the owner's Supabase project =====
   Keeps: profile (name, friend code), decks, match history, friends. Online status and room invites travel over the same MQTT broker as the room list. */
const Acct = {
  s: null, me: null, refreshing: null, tab: 'login', msg: '', err: false, view: null,
  gate() { return !!(LOCAL && this.on() && !this.s); },   // the game needs an account: no session → only the log-in / sign-up window
  cfg() { const o = store.get('vg.sb'); if (o && o.off) return null; if (o && typeof o === 'object' && /^https?:\/\//.test(o.url || '') && o.key) return o; return LOCAL && LOCAL.sb && LOCAL.sb.url && LOCAL.sb.key ? LOCAL.sb : null; },
  on() { return !!this.cfg(); },
  async req(path, opt) {
    const c = this.cfg(); if (!c) throw new Error('ยังไม่ได้ตั้งค่าเซิร์ฟเวอร์บัญชี'); opt = opt || {};
    if (opt.auth !== false && this.s) await this.fresh();
    const h = Object.assign({ apikey: c.key, 'Content-Type': 'application/json' }, opt.headers || {});
    h.Authorization = 'Bearer ' + (opt.auth !== false && this.s ? this.s.access_token : c.key);
    let r; try { r = await fetch(c.url.replace(/\/+$/, '') + path, { method: opt.method || 'GET', headers: h, body: opt.body !== undefined ? JSON.stringify(opt.body) : undefined }); }
    catch (e) { const x = new Error(navigator.onLine === false ? 'ไม่ได้ต่ออินเทอร์เน็ต ต่อแล้วลองใหม่อีกครั้ง' : 'ต่อเซิร์ฟเวอร์บัญชีไม่ได้ เซิร์ฟเวอร์อาจหยุดพักอยู่ หรืออินเทอร์เน็ตมีปัญหา'); x.net = true; throw x; }
    const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
    if (!r.ok) { const e = new Error(this.th(j, r.status)); e.status = r.status; throw e; }
    return j;
  },
  /* server answers → Thai */
  th(j, st) {
    const c = String(j && (j.error_code || j.code || j.error) || ''), m = String(j && (j.msg || j.message || j.error_description) || '');
    const k = (c + ' ' + m).toLowerCase();
    if (/invalid_credentials|invalid login/.test(k)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
    if (/user_already_exists|already registered/.test(k)) return 'อีเมลนี้สมัครไว้แล้ว — กดเข้าสู่ระบบ';
    if (/email_not_confirmed|not confirmed/.test(k)) return 'ยังไม่ได้ยืนยันอีเมล — เปิดลิงก์ในอีเมลก่อน แล้วเข้าสู่ระบบอีกครั้ง';
    if (/weak_password|password should/.test(k)) return 'รหัสผ่านสั้นหรือง่ายเกินไป (อย่างน้อย 6 ตัว)';
    if (/email_address_invalid|invalid.*email|unable to validate email/.test(k)) return 'รูปแบบอีเมลไม่ถูกต้อง';
    if (/rate|too many|over_email_send_rate/.test(k) || st === 429) return 'ส่งคำขอถี่เกินไป รอสักครู่แล้วลองใหม่';
    if (/otp_expired|token has expired|invalid.*otp|token.*invalid/.test(k)) return 'รหัสจากอีเมลไม่ถูกต้องหรือหมดอายุ — ขอรหัสใหม่';
    if (/signup.*disabled|signups not allowed/.test(k)) return 'ตอนนี้ปิดรับสมัครอยู่';
    if (/same_password|should be different/.test(k)) return 'รหัสผ่านใหม่ต้องไม่ซ้ำรหัสเดิม';
    if (/duplicate key|23505/.test(k)) return 'มีข้อมูลนี้อยู่แล้ว';
    return 'เซิร์ฟเวอร์ตอบกลับว่า: ' + (m || c || ('HTTP ' + st));
  },
  keep(s) { if (!s || !s.access_token) return; s.expires_at = s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600); this.s = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, user: { id: s.user && s.user.id, email: s.user && s.user.email } }; store.set('vg.sess', this.s); },
  fresh() {
    if (!this.s || this.s.expires_at - 90 > Date.now() / 1000) return Promise.resolve();
    if (!this.refreshing) this.refreshing = (async () => {
      try { this.keep(await this.req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: this.s.refresh_token } })); }
      catch (e) { if (!e.net) this.clear(); }
      finally { this.refreshing = null; }
    })();
    return this.refreshing;
  },
  async signup(email, pw, name) {
    const r = await this.req('/auth/v1/signup', { method: 'POST', auth: false, body: { email, password: pw, data: { name } } });
    if (r && r.access_token) { this.keep(r); await this.after(); return 'in'; }
    try { await this.login(email, pw); return 'in'; } catch (e) { return 'confirm'; }   // e-mail confirmation is switched on in the project
  },
  async login(email, pw) { this.keep(await this.req('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email, password: pw } })); await this.after(); },
  async logout() { try { await this.req('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* the local session goes anyway */ } this.clear(); },
  clear() { this.s = null; this.me = null; store.set('vg.sess', null); Presence.stop(); Friends.list = []; Friends.reqs = []; this.view = null; acctUI(); },
  async recover(email) { await this.req('/auth/v1/recover', { method: 'POST', auth: false, body: { email } }); },
  async resetWith(email, token, pw) { this.keep(await this.req('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'recovery', email, token } })); await this.req('/auth/v1/user', { method: 'PUT', body: { password: pw } }); await this.after(); },
  async after() {
    const id = this.s && this.s.user.id; if (!id) return;
    const p = await this.req('/rest/v1/profiles?select=id,name,tag&id=eq.' + id);
    this.me = p && p[0] || { id, name: (this.s.user.email || '').split('@')[0].slice(0, 16), tag: '' };
    store.set('vg.name', this.me.name); if ($('#qlName')) $('#qlName').value = this.me.name;
    acctUI(); this.syncDecks(); Presence.start(); Friends.load().catch(() => {});
  },
  async boot() {
    acctUI(); const s = store.get('vg.sess'); if (!this.on() || !s || !s.access_token) return;
    this.s = s; acctUI();
    try { await this.fresh(); if (this.s) await this.after(); } catch (e) { if (e.status === 401) this.clear(); }
  },
  async rename(n) { n = n.trim().slice(0, 16); if (!n) throw new Error('ใส่ชื่อก่อน'); await this.req('/rest/v1/profiles?id=eq.' + this.me.id, { method: 'PATCH', body: { name: n }, headers: { Prefer: 'return=minimal' } }); this.me.name = n; store.set('vg.name', n); if ($('#qlName')) $('#qlName').value = n; Presence.pub(); acctUI(); },
  /* decks: newest copy wins, a removed deck stays removed */
  async syncDecks() {
    if (!this.s) return;
    try {
      const rows = await this.req('/rest/v1/decks?select=id,data,deleted,updated_at') || []; const seen = {};
      for (const r of rows) {
        seen[r.id] = r; const loc = My.decks[r.id]; const t = +r.updated_at || 0;
        if (r.deleted) { if (loc && (loc.t || 0) <= t) { delete My.decks[r.id]; delete VG.DECKS[r.id]; } continue; }
        if (!loc || (loc.t || 0) < t) { const d = VG.unpackDeck(r.id, r.data); if (d) { d.t = t; d.custom = true; d.synced = true; My.reg(d); } }
      }
      for (const id of Object.keys(My.decks)) { const r = seen[id]; if (!r || (My.decks[id].t || 0) > (+r.updated_at || 0)) await this.pushDeck(My.decks[id]); }
      My.saveLocal(); if (!$('#lobby').hidden) renderLobby(); if (!$('#mydecks').hidden && window.VGBuilder && VGBuilder.Decks) VGBuilder.Decks.render && VGBuilder.Decks.render();
    } catch (e) { /* decks stay on this computer */ }
  },
  async pushDeck(d) { if (!this.s || !d) return; try { await this.req('/rest/v1/decks?on_conflict=owner,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { owner: this.s.user.id, id: d.id, data: VG.packDeck(d), deleted: false, updated_at: d.t || Date.now() } }); d.synced = true; } catch (e) { /* next sync */ } },
  async delDeck(id) { if (!this.s) return; try { await this.req('/rest/v1/decks?on_conflict=owner,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { owner: this.s.user.id, id, data: {}, deleted: true, updated_at: Date.now() } }); } catch (e) { /* next sync */ } },
  /* match history */
  record(g) {
    if (!this.s || !g || !g.over || g.vgRec || !S.cfg) return; g.vgRec = true;
    const seat = S.mode === 'solo' ? 0 : S.seat || 0; const o = g.over; const P = S.cfg.players || [];
    const res = o.winner === seat ? 'win' : o.winner === 1 - seat ? 'loss' : 'draw';
    const row = { owner: this.s.user.id, mode: S.mode === 'online' || S.mode === 'bot' ? S.mode : 'solo', my_deck: String(P[seat] && P[seat].deck && P[seat].deck.name || '').slice(0, 80), opp_name: String(S.mode === 'bot' ? 'CPU ' + (LVL_NAME[S.level] || '') : P[1 - seat] && P[1 - seat].name || '').slice(0, 40), opp_deck: String(P[1 - seat] && P[1 - seat].deck && P[1 - seat].deck.name || '').slice(0, 80), result: res, turns: g.turnNo || 0, reason: String(o.reason || '').slice(0, 40) };
    this.req('/rest/v1/matches', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: row }).catch(() => {});
  },
  async matches() { return await this.req('/rest/v1/matches?select=played_at,mode,my_deck,opp_name,opp_deck,result,turns,reason&order=played_at.desc&limit=300') || []; },
};
const Friends = {
  list: [], reqs: [],
  async load() {
    if (!Acct.s || !Acct.me) return; const me = Acct.me.id;
    const rows = await Acct.req('/rest/v1/friends?select=owner,friend') || [];
    const mine = rows.filter(r => r.owner === me).map(r => r.friend), them = rows.filter(r => r.friend === me).map(r => r.owner);
    const ids = [...new Set(mine.concat(them))];
    const profs = ids.length ? await Acct.req('/rest/v1/profiles?select=id,name,tag&id=in.(' + ids.join(',') + ')') || [] : [];
    const P = {}; for (const p of profs) P[p.id] = p;
    this.list = mine.filter(i => P[i]).map(i => Object.assign({ mutual: them.includes(i) }, P[i])).sort((a, b) => a.name.localeCompare(b.name));
    this.reqs = them.filter(i => !mine.includes(i) && P[i]).map(i => P[i]);
    Presence.watch(this.list.map(f => f.id)); acctDraw();
  },
  async add(tag) {
    tag = String(tag || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (tag.length !== 6) throw new Error('รหัสเพื่อนมี 6 ตัว');
    if (Acct.me && tag === Acct.me.tag) throw new Error('นี่คือรหัสของคุณเอง');
    const p = await Acct.req('/rest/v1/profiles?select=id,name,tag&tag=eq.' + tag); if (!p || !p[0]) throw new Error('ไม่พบผู้เล่นรหัส ' + tag);
    await Acct.req('/rest/v1/friends', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: { owner: Acct.me.id, friend: p[0].id } });
    await this.load(); return p[0];
  },
  async addId(id) { await Acct.req('/rest/v1/friends', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: { owner: Acct.me.id, friend: id } }); await this.load(); },
  async remove(id) { await Acct.req('/rest/v1/friends?owner=eq.' + Acct.me.id + '&friend=eq.' + id, { method: 'DELETE' }); await this.load(); },
};
/* online status of friends + room invites (MQTT, retained status per player cleared by the broker when the game closes) */
const Presence = {
  c: null, st: {}, watching: [], beat: 0, busy: false,
  async start() {
    if (this.c || this.busy || !window.mqtt || !Acct.me) return; this.busy = true; const me = Acct.me.id;
    try { this.c = await MQ.conn({ topic: MQP + 'u/' + me, payload: '', qos: 1, retain: true }); } catch (e) { this.busy = false; return; }
    this.busy = false; if (!Acct.me || Acct.me.id !== me) { try { this.c.end(true); } catch (e) { /* gone */ } this.c = null; return; }
    const c = this.c; c.on('connect', () => { this.subAll(); this.pub(); }); c.on('message', (t, b) => this.msg(t, b));
    this.subAll(); this.pub(); this.beat = setInterval(() => this.pub(), 60000);
  },
  stop() { clearInterval(this.beat); const c = this.c; this.c = null; this.st = {}; this.watching = []; if (c) { try { if (c.vgMe) c.publish(MQP + 'u/' + c.vgMe, '', { qos: 1, retain: true }); } catch (e) { /* offline */ } setTimeout(() => { try { c.end(); } catch (e) { /* gone */ } }, 300); } },
  subAll() { if (!this.c || !Acct.me) return; this.c.vgMe = Acct.me.id; this.c.subscribe(MQP + 'inv/' + Acct.me.id, { qos: 1 }); for (const id of this.watching) this.c.subscribe(MQP + 'u/' + id, { qos: 0 }); },
  watch(ids) { if (this.c) for (const id of this.watching) if (!ids.includes(id)) { this.c.unsubscribe(MQP + 'u/' + id); delete this.st[id]; } this.watching = ids.slice(); this.subAll(); },
  pub() {
    if (!this.c || !Acct.me) return;
    const room = QL.role === 'host' && QL.code && !QL.everLinked ? QL.code : '';
    try { this.c.publish(MQP + 'u/' + Acct.me.id, JSON.stringify({ n: Acct.me.name, t: Date.now(), room, play: !!(Net.started && !$('#table').hidden) }), { qos: 1, retain: true }); } catch (e) { /* offline */ }
  },
  msg(t, buf) {
    let o = null; try { o = buf.length ? JSON.parse(String(buf)) : null; } catch (e) { o = null; }
    if (t.startsWith(MQP + 'u/')) { const id = t.slice((MQP + 'u/').length); if (!o) delete this.st[id]; else this.st[id] = { n: String(o.n || ''), t: +o.t || 0, room: /^[A-Z2-9]{6}$/.test(o.room || '') ? o.room : '', play: !!o.play, seen: Date.now() }; acctDraw(); return; }
    if (Acct.me && t === MQP + 'inv/' + Acct.me.id && o && typeof o.code === 'string' && /^[A-Z2-9]{6}$/.test(o.code)) {
      if (!Friends.list.concat(Friends.reqs).some(f => f.id === o.from)) return;   // only from people on your list
      showInvite(String(o.n || 'เพื่อน').slice(0, 16), o.code);
    }
  },
  online(id) { const s = this.st[id]; return s && Date.now() - s.seen < 5 * 60e3 && Math.abs(Date.now() - s.t) < 15 * 60e3 ? s : null; },
  invite(id) { if (!this.c || !Acct.me || QL.role !== 'host' || !QL.code || QL.up !== QL.code) return false; this.c.publish(MQP + 'inv/' + id, JSON.stringify({ from: Acct.me.id, n: Acct.me.name, code: QL.code, t: Date.now() }), { qos: 1 }); return true; },
};
function showInvite(name, code) {
  const box = $('#invToast'); if (!box) return;
  const inGame = !$('#table').hidden;
  box.innerHTML = '<b>' + esc(name) + '</b> ชวนคุณเข้าห้อง <code>' + code + '</code>' + (inGame ? '<small>จบไฟท์นี้ก่อนแล้วกดเข้าห้องจากรายชื่อเพื่อน</small>' : '<button type="button" class="pl6 yel" data-inv="' + code + '">เข้าห้อง</button>') + '<button type="button" class="pl6" data-inv="">ไม่ใช่ตอนนี้</button>';
  box.hidden = false; try { Sfx.pick(); } catch (e) { /* no sound */ } clearTimeout(showInvite.t); showInvite.t = setTimeout(() => { box.hidden = true; }, 60000);
}
function goOnline() { if (!$('#builder').hidden || !$('#mydecks').hidden) { $('#builder').hidden = true; $('#mydecks').hidden = true; $('#lobby').hidden = false; } S.mode = 'online'; Home.show('online'); renderLobby(); }
/* the profile plate at the top right of the home page */
function acctPlate() {
  const b = $('#acctBtn'); if (!b || b.hidden) return; const no = topVanguard(S.decks[0]); b.classList.toggle('in', !!Acct.s);
  if (Acct.s && Acct.wl === undefined) { Acct.wl = null; acctSum(); } if (!Acct.s) Acct.wl = undefined;
  const h = '<span class="av">' + (no ? staticCard(no, true) : '') + '</span><span class="nm">' + (Acct.s ? esc(Acct.me ? Acct.me.name : 'บัญชี') + (Acct.wl ? '<small>' + Acct.wl[0] + ' ชนะ ' + Acct.wl[1] + ' แพ้</small>' : '') : 'เข้าสู่ระบบ<small>หรือสมัครสมาชิก</small>') + '</span>' + VGKit.key('P');
  if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; }
}
/* ---- the account window ---- */
function acctUI() {
  const b = $('#acctBtn'); if (!b) return;
  b.hidden = !LOCAL;
  acctPlate();
  const m = $('#acct'); const g = Acct.gate();
  document.documentElement.classList.toggle('vg-gate', g);
  if (g && m.hidden) { Acct.tab = Acct.tab === 'signup' || Acct.tab === 'forgot' ? Acct.tab : 'login'; m.hidden = false; }
  if (!g && m.classList.contains('gate') && Acct.s) { m.hidden = true; m.innerHTML = ''; }
  m.classList.toggle('gate', g);
  acctDraw();
}
function acctOpen(tab) { Acct.tab = tab || (Acct.s ? 'profile' : 'login'); Acct.msg = ''; Acct.ren = false; $('#acct').hidden = false; if (Acct.s) acctSum(); acctDraw(); if (Acct.tab === 'stats') acctStats(); if (Acct.s) Friends.load().catch(e => acctSay(e.message, true)); const f = $('#acct input') || $('#acct .back6'); if (f) f.focus({ preventScroll: true }); }
function acctShut() { const m = $('#acct'); if (Acct.gate()) return; m.hidden = true; m.innerHTML = ''; Sfx.close(); const b = $('#acctBtn'); if (b && b.offsetWidth) b.focus({ preventScroll: true }); }
function acctSay(t, err) { Acct.msg = t; Acct.err = !!err; const m = $('#acctMsg'); if (m) { m.textContent = t; m.classList.toggle('err', !!err); } }
/* wins, losses and the deck used most, for the player card and the plate on the home page */
function acctSum() {
  return Acct.matches().then(ms => {
    const by = {}; for (const x of ms) if (x.mode !== 'solo' && x.my_deck) by[x.my_deck] = (by[x.my_deck] || 0) + 1;
    Acct.fav = Object.keys(by).sort((a, b) => by[b] - by[a])[0] || ''; Acct.wl = [ms.filter(x => x.result === 'win').length, ms.filter(x => x.result === 'loss').length]; acctPlate(); acctDraw();
  }).catch(() => { /* offline: the numbers stay as they are */ });
}
const acTab = (k, t, key, cls) => '<button type="button" class="' + (cls || 'pl6') + '" data-atab="' + k + '">' + t + (key ? '<kbd>' + key + '</kbd>' : '') + '</button>';
function acctCard() {
  const me = Acct.me || {}; const ids = Object.keys(VG.DECKS); const id = ids.find(k => Acct.fav && VG.DECKS[k].name === Acct.fav) || S.decks[0]; const no = topVanguard(id);
  return '<section class="bx6 on ac-card" aria-label="บัตรผู้เล่น">' + VGKit.frame() + '<div class="ac-w">' + VGKit.wheel('lav', 190, { still: true }) + '</div><h3 class="pl6 on">บัตรผู้เล่น</h3>'
    + '<div class="ac-f" data-th="' + esc(no || '') + '">' + (no ? staticCard(no, true) : '') + '</div>'
    + (Acct.ren ? '<form class="ac-n" data-af="rename"><label for="acName">ชื่อในเกม</label><input id="acName" class="in6" name="name" maxlength="16" value="' + esc(me.name || '') + '" required autocomplete="off"><button class="pl6 yel" type="submit">บันทึกชื่อ</button></form>'
      : '<div class="ac-n"><small>ชื่อ</small><b class="foil ac-nm">' + esc(me.name || '') + '</b><small>' + (Acct.fav ? 'เด็คที่ใช้บ่อย' : 'เด็คที่ใช้อยู่') + '</small><span class="foil">' + esc(Acct.fav || VG.DECKS[id].name) + '</span></div>')
    + '<div class="ac-t"><small>รหัสเพื่อน</small><code class="foil" id="acTag">' + esc(me.tag || '—') + '</code></div>'
    + '<div class="ac-b"><button type="button" class="pl6" data-act="copytag">คัดลอก<kbd>C</kbd></button><button type="button" class="pl6" data-act="ren">' + (Acct.ren ? 'ยกเลิก' : 'เปลี่ยนชื่อ') + '</button></div></section>';
}
function acctFriends() {
  const L = Friends.list.map(f => [f, Presence.online(f.id)]).sort((a, b) => !!b[1] - !!a[1] || !!(b[1] && b[1].room) - !!(a[1] && a[1].room)); if (!L.some(x => x[0].id === Acct.pick)) Acct.pick = L.length ? L[0][0].id : '';
  const row = ([f, on]) => { const sel = f.id === Acct.pick; const st = on ? (on.play ? 'กำลังเล่น' : on.room ? 'เปิดห้อง ' + on.room : 'ออนไลน์') : 'ออฟไลน์';
    return '<div class="acfr pl6' + (sel ? ' on' : '') + '" data-fr="' + f.id + '"' + (on ? ' data-online="1"' : '') + '><i class="mk"></i><b class="foil">' + esc(f.name) + '</b><span>' + st + (f.mutual ? '' : '<small>รอเพื่อนเพิ่มคุณกลับ</small>') + '</span>'
      + '<button type="button" class="tx6" data-fdel="' + f.id + '" aria-label="ลบ ' + esc(f.name) + ' ออกจากเพื่อน">ลบ</button>' + (on && on.room ? '<button type="button" class="pl6 yel" data-fjoin="' + on.room + '">เข้าห้อง</button>' : on && !on.play ? '<button type="button" class="pl6" data-finv="' + f.id + '" title="เปิดห้องแล้วส่งคำชวนไปที่เกมของเพื่อน">ชวนเล่น</button>' : '<span class="ac-gap"></span>') + '</div>'; };
  const req = f => '<div class="acfr pl6 rq"><i class="mk"></i><b class="foil">' + esc(f.name) + '</b><span>เพิ่มคุณเป็นเพื่อนแล้ว</span><button type="button" class="pl6 yel" data-fadd="' + f.id + '">เพิ่มกลับ</button></div>';
  const add = Acct.tab === 'friends';
  return '<div class="ac-fh"><h3 class="foil">' + (L.length ? 'เพื่อน ' + L.length + ' คน' : 'เพื่อน') + '</h3>' + (add ? '<form class="ac-add" data-af="addfriend"><input class="in6" name="tag" maxlength="6" placeholder="รหัส 6 ตัว" aria-label="รหัสเพื่อน 6 ตัว" autocomplete="off" spellcheck="false" required><button class="pl6 yel" type="submit">เพิ่มเพื่อน</button></form>' : acTab('friends', 'เพิ่มเพื่อนด้วยรหัส', 'A', 'tx6')) + '</div>'
    + '<div class="ac-fl">' + Friends.reqs.map(req).join('') + L.map(row).join('') + (L.length || Friends.reqs.length ? '' : '<p class="ac-none">ยังไม่มีเพื่อน ส่งรหัสเพื่อนบนบัตรผู้เล่นให้เพื่อน หรือเพิ่มด้วยรหัสของเพื่อน</p>') + '</div>';
}
const acIn = (n, lb, at) => '<label>' + lb + '<input class="in6" name="' + n + '" ' + at + ' required></label>';
function acctForm() {
  const mail = 'type="email" autocomplete="email"', go = t => '<button class="pl6 yel" type="submit">' + t + '</button>';
  if (Acct.tab === 'login') return '<form class="acf" data-af="login">' + acIn('email', 'อีเมล', mail) + acIn('pw', 'รหัสผ่าน', 'type="password" autocomplete="current-password" minlength="6"') + go('เข้าสู่ระบบ') + '</form>';
  if (Acct.tab === 'signup') return '<form class="acf" data-af="signup">' + acIn('name', 'ชื่อในเกม', 'maxlength="16" autocomplete="nickname"') + acIn('email', 'อีเมล', mail) + acIn('pw', 'รหัสผ่าน อย่างน้อย 6 ตัว', 'type="password" autocomplete="new-password" minlength="6"') + acIn('pw2', 'ยืนยันรหัสผ่าน', 'type="password" autocomplete="new-password" minlength="6"') + go('สมัครสมาชิก') + '</form><p>เด็คที่จัดไว้ในเครื่องนี้จะถูกเก็บเข้าบัญชีให้เองหลังสมัคร</p>';
  return '<form class="acf" data-af="forgot">' + acIn('email', 'อีเมลที่ใช้สมัคร', mail) + '<button class="pl6" type="submit">ส่งรหัสไปที่อีเมล</button></form><form class="acf" data-af="reset">' + acIn('token', 'รหัสจากอีเมล', 'inputmode="numeric" autocomplete="one-time-code"') + acIn('pw', 'รหัสผ่านใหม่', 'type="password" autocomplete="new-password" minlength="6"') + go('ตั้งรหัสผ่านใหม่') + '</form>';
}
/* the page is built once; after that only the parts that changed are drawn again, so nothing typed gets lost and the wheel keeps turning */
function acctDraw() {
  const m = $('#acct'); if (!m || m.hidden) return; const gate = Acct.gate(), inn = !!Acct.s;
  const ok = inn ? ['profile', 'stats', 'friends'] : ['login', 'signup', 'forgot']; if (!ok.includes(Acct.tab)) Acct.tab = ok[0];
  if (!m.firstChild) m.innerHTML = '<div class="pg" role="dialog" aria-modal="true" aria-label="บัญชีผู้เล่น" style="background-image:url(&quot;' + VGKit.art('bg/profile') + '&quot;)"><div class="ac-shade"></div><div class="ac-wh">' + VGKit.wheel('lav', 440) + '</div><div class="hd6" aria-hidden="true"></div><div id="acTop"></div><div id="acL"></div><div id="acR"></div><div id="acFoot"></div><div id="acctMsg" role="status"></div></div>';
  m.classList.toggle('out', !inn); const put = (sel, h) => { const e = m.querySelector(sel); if (e._h === h) return; const keep = [...e.querySelectorAll('input')].map(i => [i.form && i.form.dataset.af, i.name, i.value, i === document.activeElement]); const box = e.querySelector('.ac-fl'), y = box ? box.scrollTop : 0; e.innerHTML = h; e._h = h; for (const [f, n, v, on] of keep) { const i = e.querySelector('[data-af="' + f + '"] [name="' + n + '"]'); if (i) { i.value = v; if (on) i.focus({ preventScroll: true }); } } const b2 = e.querySelector('.ac-fl'); if (b2) b2.scrollTop = y; };
  const T = { login: 'เข้าสู่ระบบ', signup: 'สมัครสมาชิก', forgot: 'ลืมรหัสผ่าน' };
  put('.hd6', headSVG(inn ? 'โปรไฟล์' : T[Acct.tab], '#7a35dc')); put('#acTop', gate ? '' : '<button type="button" class="back6" data-close="1">กลับ<kbd>Esc</kbd></button>');
  if (!Acct.on()) { put('#acL', ''); put('#acR', '<div class="bx6 on ac-form">' + VGKit.frame() + '<p>ระบบบัญชียังไม่ได้เชื่อมกับเซิร์ฟเวอร์ ตอนนี้เล่นได้ทุกโหมดโดยไม่ต้องมีบัญชี</p></div>'); put('#acFoot', ''); }
  else if (!inn) {
    put('#acL', '<nav class="tb6" aria-label="บัญชี">' + ['login', 'signup', 'forgot'].map(k => '<button type="button" class="pl6' + (k === Acct.tab ? ' on' : '') + '" data-atab="' + k + '" aria-current="' + (k === Acct.tab) + '">' + T[k] + '</button>').join('') + '</nav>');
    put('#acR', '<div class="bx6 on ac-form">' + VGKit.frame() + acctForm() + '</div><p class="ac-why">บัญชีเก็บเด็ค สถิติ และรายชื่อเพื่อนของคุณไว้ใช้ได้ทุกเครื่อง</p>'); put('#acFoot', '');
  } else {
    put('#acL', acctCard()); const w = Acct.wl || [0, 0], n = w[0] + w[1];
    if (Acct.tab === 'stats') { const e = m.querySelector('#acR'); if (e._h !== 'stats') { e.innerHTML = '<div class="ac-sh"><h3 class="foil">สถิติ</h3>' + acTab('profile', 'ดูเพื่อน', 'S') + '</div><div id="acStats" tabindex="0"><p>กำลังโหลด…</p></div>'; e._h = 'stats'; } }
    else put('#acR', '<div class="ac-wl"><b class="foil y">' + w[0] + '</b><span class="foil">ชนะ</span><b class="foil">' + w[1] + '</b><span class="foil">แพ้</span>' + acTab('stats', 'ดูสถิติ', 'S') + '</div><div class="ac-bar" role="img" aria-label="' + (n ? 'ชนะ ' + Math.round(w[0] / n * 100) + ' เปอร์เซ็นต์' : 'ยังไม่มีผลการเล่น') + '">' + (n ? '<i style="width:' + (w[0] / n * 100).toFixed(1) + '%"></i><i class="l"></i>' : '') + '</div>' + acctFriends());
    put('#acFoot', '<button type="button" class="pl6" data-act="sync">ซิงก์เด็ค</button><button type="button" class="pl6" data-act="logout">ออกจากระบบ</button>');
  }
  acctSay(Acct.msg || '', Acct.err); const nm = m.querySelector('.ac-nm'); if (nm) fitText(nm, 44, 22);
}
/* keys of this page; true = used */
function acctKey(e) {
  if ($('#acct').hidden) return false; const t = document.activeElement; const typing = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
  if (e.key === 'Escape') { e.preventDefault(); if (Acct.ren) { Acct.ren = false; acctDraw(); } else if (Acct.tab === 'friends') { Acct.tab = 'profile'; acctDraw(); } else acctShut(); return true; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || !Acct.s) return true;
  const q = { KeyS: '[data-atab="stats"], .ac-sh [data-atab="profile"]', KeyC: '[data-act="copytag"]', KeyA: '[data-atab="friends"]' }[e.code]; const b = q && $('#acct').querySelector(q); if (b) { e.preventDefault(); b.click(); } return true;
}
async function acctStats() {
  const el = () => $('#acStats');
  try {
    const ms = await Acct.matches(); if (!el()) return;
    const tot = r => ({ w: r.filter(x => x.result === 'win').length, l: r.filter(x => x.result === 'loss').length, d: r.filter(x => x.result === 'draw').length, n: r.length });
    const pct = t => t.n ? Math.round(t.w / t.n * 100) + '%' : '-';
    const modes = [['online', 'ออนไลน์'], ['bot', 'สู้กับบอท'], ['solo', 'คุมเองสองฝั่ง']].map(([k, lb]) => { const t = tot(ms.filter(x => x.mode === k)); return '<div><small>' + lb + '</small><b class="foil">' + pct(t) + '</b><span>ชนะ ' + t.w + ' แพ้ ' + t.l + (t.d ? ' เสมอ ' + t.d : '') + '</span></div>'; }).join('');
    const by = {}; for (const x of ms) if (x.mode !== 'solo') (by[x.my_deck || '-'] = by[x.my_deck || '-'] || []).push(x);
    const decks = Object.keys(by).map(k => [k, tot(by[k])]).sort((a, b) => b[1].n - a[1].n).slice(0, 12);
    const RES = { win: 'ชนะ', loss: 'แพ้', draw: 'เสมอ' }, MODE = { online: 'ออนไลน์', bot: 'บอท', solo: 'คุมเอง' };
    el().innerHTML = '<div class="acsts">' + modes + '</div>'
      + (decks.length ? '<h4>ผลตามเด็ค ออนไลน์และบอท</h4><table class="actb"><thead><tr><th>เด็ค</th><th>ชนะ</th><th>แพ้</th><th>อัตราชนะ</th></tr></thead><tbody>' + decks.map(([k, t]) => '<tr><td>' + esc(k) + '</td><td>' + t.w + '</td><td>' + t.l + '</td><td>' + pct(t) + '</td></tr>').join('') + '</tbody></table>' : '')
      + '<h4>เกมล่าสุด</h4>' + (ms.length ? '<table class="actb"><thead><tr><th>เมื่อ</th><th>โหมด</th><th>เด็คคุณ</th><th>คู่แข่ง</th><th>ผล</th><th>เทิร์น</th></tr></thead><tbody>' + ms.slice(0, 40).map(x => '<tr class="r-' + x.result + '"><td>' + new Date(x.played_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) + '</td><td>' + (MODE[x.mode] || x.mode) + '</td><td>' + esc(x.my_deck || '') + '</td><td>' + esc(x.opp_name || '') + (x.opp_deck ? '<small>' + esc(x.opp_deck) + '</small>' : '') + '</td><td><b>' + (RES[x.result] || x.result) + '</b></td><td>' + (x.turns || '') + '</td></tr>').join('') + '</tbody></table>' : '<p>ยังไม่มีเกมที่บันทึก เล่นจนจบไฟท์ตอนเข้าสู่ระบบอยู่ ผลจะถูกบันทึกให้เอง</p>');
  } catch (e) { if (el()) el().innerHTML = '<p class="err">' + esc(e.message) + '</p>'; }
}
function acctWire() {
  const m = $('#acct');
  $('#acctBtn').addEventListener('click', () => acctOpen());
  m.addEventListener('click', async e => {
    if (e.target.closest('[data-close]')) return acctShut();
    const t = e.target.closest('[data-atab]'); if (t) { Acct.tab = t.dataset.atab; Acct.msg = ''; acctDraw(); if (Acct.tab === 'stats') acctStats(); if (Acct.tab === 'friends') Friends.load().catch(x => acctSay(x.message, true)); const f = Acct.tab !== 'stats' && m.querySelector('#acR input'); if (f) f.focus({ preventScroll: true }); return; }
    const a = e.target.closest('[data-act]');
    if (a && a.dataset.act === 'ren') { Acct.ren = !Acct.ren; Acct.msg = ''; acctDraw(); const f = $('#acName'); if (f) { f.focus(); f.select(); } return; }
    if (a && a.dataset.act === 'logout') { await Acct.logout(); acctOpen('login'); acctSay('ออกจากระบบแล้ว'); return; }
    if (a && a.dataset.act === 'sync') { acctSay('กำลังซิงก์เด็ค…'); await Acct.syncDecks(); acctSay('ซิงก์เด็คแล้ว (' + Object.keys(My.decks).length + ' เด็ค)'); return; }
    if (a && a.dataset.act === 'copytag') { const tg = Acct.me && Acct.me.tag || ''; try { await navigator.clipboard.writeText(tg); } catch (x) { /* select instead */ } acctSay('คัดลอกรหัสเพื่อน ' + tg + ' แล้ว'); return; }
    const fj = e.target.closest('[data-fjoin]'); if (fj) { m.hidden = true; m.innerHTML = ''; goOnline(); QL.join(fj.dataset.fjoin); return; }
    const fi = e.target.closest('[data-finv]'); if (fi) { const id = fi.dataset.finv; fi.disabled = true;
      if (!(QL.role === 'host' && QL.code && !QL.everLinked)) { goOnline(); QL.host(); }
      const t0 = Date.now(); const go = () => { if (Presence.invite(id)) { acctSay('ส่งคำชวนแล้ว รอเพื่อนกดเข้าห้อง ' + QL.code); fi.disabled = false; return; } if (Date.now() - t0 < 20000) setTimeout(go, 500); else { acctSay('ส่งคำชวนไม่ได้ เพราะต่อบริการห้องไม่ได้', true); fi.disabled = false; } }; go(); return; }
    const fd = e.target.closest('[data-fdel]'); if (fd) { try { await Friends.remove(fd.dataset.fdel); acctSay('ลบเพื่อนแล้ว'); } catch (x) { acctSay(x.message, true); } return; }
    const fa = e.target.closest('[data-fadd]'); if (fa) { try { await Friends.addId(fa.dataset.fadd); acctSay('เพิ่มเพื่อนแล้ว'); } catch (x) { acctSay(x.message, true); } return; }
    const fr = e.target.closest('[data-fr]'); if (fr && fr.dataset.fr !== Acct.pick) { Acct.pick = fr.dataset.fr; Sfx.pick(); acctDraw(); }
  });
  m.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target; const v = n => (f.elements[n] ? f.elements[n].value : '').trim(); const btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    try {
      const k = f.dataset.af;
      if (k === 'login') { acctSay('กำลังเข้าสู่ระบบ…'); await Acct.login(v('email'), f.elements.pw.value); Acct.tab = 'profile'; acctSay('เข้าสู่ระบบแล้ว ยินดีต้อนรับ ' + (Acct.me ? Acct.me.name : '')); }
      else if (k === 'signup') { if (f.elements.pw.value !== f.elements.pw2.value) throw new Error('ยืนยันรหัสผ่านไม่ตรงกัน'); if (!v('name')) throw new Error('ใส่ชื่อในเกมก่อน'); acctSay('กำลังสมัคร…'); const r = await Acct.signup(v('email'), f.elements.pw.value, v('name').slice(0, 16)); if (r === 'in') { Acct.tab = 'profile'; acctSay('สมัครสำเร็จ เข้าสู่ระบบแล้ว'); } else { Acct.tab = 'login'; acctSay('สมัครแล้ว เปิดลิงก์ยืนยันในอีเมล แล้วกลับมาเข้าสู่ระบบ'); } }
      else if (k === 'forgot') { Acct.resetEmail = v('email'); await Acct.recover(v('email')); acctSay('ส่งรหัสไปที่ ' + v('email') + ' แล้ว ใส่รหัสด้านล่างพร้อมรหัสผ่านใหม่'); if (btn) btn.disabled = false; return; }
      else if (k === 'reset') { const em = Acct.resetEmail || (m.querySelector('[data-af="forgot"] [name="email"]') || {}).value || ''; if (!em) throw new Error('ใส่อีเมลแล้วกดส่งรหัสก่อน'); await Acct.resetWith(em.trim(), v('token'), f.elements.pw.value); Acct.tab = 'profile'; acctSay('ตั้งรหัสผ่านใหม่แล้ว และเข้าสู่ระบบแล้ว'); }
      else if (k === 'rename') { await Acct.rename(v('name')); Acct.ren = false; acctSay('บันทึกชื่อแล้ว'); }
      else if (k === 'addfriend') { const p = await Friends.add(v('tag')); f.reset(); acctSay('เพิ่ม ' + p.name + ' เป็นเพื่อนแล้ว'); }
      acctUI(); if (Acct.tab === 'stats') acctStats();
    } catch (x) { acctSay(x.message, true); }
    if (btn && btn.isConnected) btn.disabled = false;
  });
  $('#invToast').addEventListener('click', e => { const b = e.target.closest('[data-inv]'); if (!b) return; $('#invToast').hidden = true; if (b.dataset.inv) { goOnline(); QL.join(b.dataset.inv); } });
}

/* ================= my decks (this browser + the signed-in account) ================= */
const My = {
  decks: {},
  reg(d) { VG.DECKS[d.id] = d; this.decks[d.id] = d; },
  loadLocal() { const a = store.get('vg.mydecks') || {}; for (const id in a) { const d = VG.unpackDeck(id, a[id]); if (d) { d.synced = !!a[id].synced; this.reg(d); } } },
  saveLocal() { const o = {}; for (const id in this.decks) { o[id] = VG.packDeck(this.decks[id]); o[id].synced = !!this.decks[id].synced; } store.set('vg.mydecks', o); },
  col() { return Net.db.collection('data/users/' + Net.uid); },
  async sync() {
    if (!(await Net.init()) || !Net.deckDb) return;
    try {
      const q = await this.col().get(); const seen = {};
      for (const doc of q.docs) {
        if (!doc.id.startsWith('deck-')) continue;
        const id = doc.id.slice(5); const p = doc.data() || {};
        seen[id] = true;
        if (p.deleted) { if (this.decks[id] && (this.decks[id].t || 0) <= (+p.t || 0)) { delete this.decks[id]; delete VG.DECKS[id]; } continue; } // removed on another device
        const d = VG.unpackDeck(id, p); if (!d) continue;
        d.synced = true;
        if (!this.decks[id] || (this.decks[id].t || 0) <= d.t) this.reg(d);
      }
      for (const id of Object.keys(this.decks)) if (!seen[id] || !this.decks[id].synced) await this.push(id);
      this.saveLocal(); if (!$('#lobby').hidden) renderLobby();
    } catch (e) { /* stays local */ }
  },
  async push(id) { if (!Net.ready || !Net.deckDb) return; try { await this.col().doc('deck-' + id).set(VG.packDeck(this.decks[id])); this.decks[id].synced = true; this.saveLocal(); } catch (e) { /* stays local */ } },
  save(d) { d.t = Date.now(); d.custom = true; d.source = 'เด็คของฉัน'; d.nation = VG.deckNation(d); d.synced = false; this.reg(d); this.saveLocal(); this.push(d.id); Acct.pushDeck(d); },
  remove(id) { delete this.decks[id]; delete VG.DECKS[id]; this.saveLocal(); Acct.delDeck(id); if (Net.ready && Net.deckDb) this.col().doc('deck-' + id).set({ deleted: true, t: Date.now() }).catch(() => {}); },
};

/* ================= title screen extras: living backdrop, side sheets, menu sounds, opening ================= */
/* Menu sounds are made on the spot (a few oscillator blips); nothing is loaded. Off switch in the top bar, remembered. */
/* Sounds: everything is made on the spot with WebAudio (oscillators + filtered noise); no sound files. One switch (vg.sfx) for menu and table. */
/* the recorded sounds; a name used in the game → the file it plays (everything not listed here is made by the synthesiser below) */
const SND = {draw: 'draw', 'place': 'place', 'guardcall': 'guard', 'guard': 'guard', 'ride': 'ride', 'persona': 'persona-ride', 'attack': 'attack', 'hit': 'hit', 'hitbig': 'hit', 'damage': 'damage', 'check': 'drive', 'trig-crit': 'trigger-critical', 'trig-draw': 'trigger-draw', 'trig-front': 'trigger-front', 'trig-heal': 'trigger-heal', 'trig-over': 'trigger-over', 'skill': 'skill', 'stand': 'stand', 'standup': 'fight-start', 'turn': 'turn', 'phase': 'phase', 'battle': 'phase', 'click': 'click', 'select': 'click', 'unselect': 'back', 'confirm': 'click', 'deny': 'error'};
Object.assign(SND, { win: 'win', lose: 'lose', hover: 'hover', page: 'page', back: 'back' });
const BIG = /^(ride|persona-ride|hit|fight-start|trigger-)/;   // the music steps back for these
const audioBuf = (ctx, name) => { const b = window.VG_AUDIO && window.VG_AUDIO[name]; if (!b) return Promise.reject(new Error('no sound ' + name)); const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return ctx.decodeAudioData(a.buffer); };
const vol = k => { const v = store.get('vg.vol.' + k); return typeof v === 'number' && v >= 0 && v <= 100 ? v : k === 'music' ? 60 : 90; };
/* The music. It has an audio clock of its own, so it can stand still while the window is left and go on at the same place.
   'menu' and 'calm' are the same tune in two arrangements: they run side by side and only their loudness changes. The game never waits for any of this. */
const Music = {
  ctx: null, bufs: {}, loops: null, one: null, cur: null, want: null, away: false,
  arm() {
    if (this.ctx || !Sfx.on || !window.VG_AUDIO) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { const c = this.ctx = new A(); this.vol = c.createGain(); this.duckG = c.createGain(); this.duckG.connect(this.vol); this.vol.connect(c.destination); this.setVol(); this.power(); } catch (e) { this.ctx = null; return; }
    this.sync();
  },
  buf(n) { return this.bufs[n] || (this.bufs[n] = audioBuf(this.ctx, n)); },
  /* which piece belongs to what is on the screen */
  scene() {
    const on = id => { const e = document.getElementById(id); return !!e && !e.hidden; };
    if (on('table')) { if (on('endov') && S.game && S.game.over) { const w = S.mode === 'solo' || S.game.over.winner === (S.seat || 0) ? 'win' : 'lose'; return this.heard === S.game ? 'menu' : w; } return 'battle'; }
    return on('drawer') || on('builder') || on('mydecks') || on('cardwin') ? 'calm' : 'menu';
  },
  sync() { const w = this.scene(); if (w === this.want) return; this.want = w; if (this.ctx) this.to(w); },
  ramp(g, v, sec, at) { const t = this.ctx.currentTime + (at || 0); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + sec); },
  src(buf, loop, at) { const n = this.ctx.createBufferSource(), g = this.ctx.createGain(); n.buffer = buf; n.loop = loop; g.gain.value = 0; n.connect(g); g.connect(this.duckG); n.start(at); return { n, g }; },
  drop(p, sec) { if (!p) return; for (const x of Object.values(p)) { this.ramp(x.g, 0, sec); try { x.n.stop(this.ctx.currentTime + sec + .05); } catch (e) { /* already over */ } } },
  async to(w) {
    const pair = w === 'menu' || w === 'calm'; const id = this.id = (this.id || 0) + 1; let gap = 0;
    if (pair && this.loops && this.loops.menu) { this.cur = w; for (const k of ['menu', 'calm']) this.ramp(this.loops[k].g, k === w ? 1 : 0, .6); return; }
    if (this.loops) { this.drop(this.loops, .4); this.loops = null; gap = .4; } if (this.one) { this.drop({ a: this.one }, .4); this.one = null; gap = .4; }
    const until = this.ctx.currentTime + gap; this.cur = null; let B;
    try { B = await Promise.all((pair ? ['menu', 'calm'] : [w]).map(n => this.buf(n))); } catch (e) { return; }   // no sound on this computer: play on in silence
    if (this.id !== id) return; const at = Math.max(until, this.ctx.currentTime + .03); this.cur = w;
    if (pair) { this.loops = { menu: this.src(B[0], true, at), calm: this.src(B[1], true, at) }; this.ramp(this.loops[w].g, 1, .6, at - this.ctx.currentTime); if (w === 'menu') setTimeout(() => this.buf('battle').catch(() => {}), 1500); return; }
    if (w === 'battle') { this.loops = { battle: this.src(B[0], true, at) }; this.ramp(this.loops.battle.g, 1, .05, at - this.ctx.currentTime); return; }
    const g = S.game; const o = this.one = this.src(B[0], false, at); this.ramp(o.g, 1, .02, at - this.ctx.currentTime); o.n.onended = () => { if (this.one !== o) return; this.one = null; this.heard = g; this.sync(); };   // once, then the menu tune
  },
  duck() { if (!this.ctx || this.ctx.state !== 'running') return; const g = this.duckG.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.56, t + .06); g.setValueAtTime(.56, t + .55); g.linearRampToValueAtTime(1, t + 1.2); },   // about -5 dB
  setVol() { if (this.ctx) this.vol.gain.setTargetAtTime(vol('music') / 100, this.ctx.currentTime, .03); if (Sfx.out) Sfx.out.gain.setTargetAtTime(vol('sfx') / 100, Sfx.ctx.currentTime, .03); },
  power() { if (!this.ctx) return; const go = Sfx.on && !this.away && !document.hidden; if (go) this.ctx.resume().catch(() => {}); else this.ctx.suspend().catch(() => {}); },
  wire() {
    const ob = new MutationObserver(() => this.sync()); for (const id of ['table', 'drawer', 'builder', 'mydecks', 'cardwin', 'endov']) ob.observe(document.getElementById(id), { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('blur', () => { this.away = true; this.power(); }); addEventListener('focus', () => { this.away = false; this.power(); }); document.addEventListener('visibilitychange', () => this.power());
    const first = () => { Sfx.arm(); if (Sfx.ctx) Sfx.ctx.resume().catch(() => {}); this.arm(); this.power(); if (this.ctx) for (const n of ['pointerdown', 'keydown']) document.removeEventListener(n, first, true); }; for (const n of ['pointerdown', 'keydown']) document.addEventListener(n, first, true);
    if (LOCAL) this.arm();   // the game's own window may start at once; a browser keeps it asleep until the first click or key
    const show = () => { for (const i of document.querySelectorAll('[data-vol]')) { const v = vol(i.dataset.vol); i.value = v; i.style.setProperty('--v', v + '%'); i.nextElementSibling.textContent = v; } }; show();
    document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.vol; if (!k) return; store.set('vg.vol.' + k, +e.target.value); show(); this.setVol(); });
    document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.vol === 'sfx') Sfx.play('trig-draw'); });
  },
};
const Sfx = {
  ctx: null, on: true, out: null, nz: null, last: {},
  arm() {
    if (this.ctx || !this.on) return;
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A();
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
      this.out = c.createGain(); this.out.gain.value = vol('sfx') / 100; this.out.connect(comp); comp.connect(c.destination);
      const n = Math.floor(c.sampleRate * 1.2); const b = c.createBuffer(1, n, c.sampleRate); const d = b.getChannelData(0); for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1; this.nz = b;
      for (const n of new Set(Object.values(SND))) if (n !== 'win' && n !== 'lose') this.load(n);
    } catch (e) { this.ctx = null; }
  },
  smp: {}, act: {},
  load(n) { if (this.smp[n] !== undefined) return; this.smp[n] = null; audioBuf(this.ctx, n.replace(/^/, 'sfx-')).then(b => { this.smp[n] = b; }).catch(() => { /* this one stays silent */ }); },
  /* a recorded sound; never more than three of the same at once */
  sample(n) {
    const b = this.smp[n]; if (!b || !this.on || !this.ctx || (this.act[n] || 0) >= 3) return; const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.out); this.act[n] = (this.act[n] || 0) + 1; s.onended = () => { this.act[n]--; }; s.start(); if (BIG.test(n)) Music.duck();
  },
  /* one oscillator note: frequency f (gliding to `to`), length dur, starting `at` seconds from now */
  tone(f, dur, type, vol, to, at) {
    if (!this.on || !this.ctx) return;
    try { const c = this.ctx, t = c.currentTime + (at || 0), o = c.createOscillator(), g = c.createGain(); o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.04, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.out || c.destination); o.start(t); o.stop(t + dur + 0.02); } catch (e) { /* no sound */ }
  },
  /* a burst of filtered noise (swish, thud, crackle): band centre f0 gliding to f1 */
  noise(dur, vol, f0, f1, q, kind, at) {
    if (!this.on || !this.ctx || !this.nz) return;
    try { const c = this.ctx, t = c.currentTime + (at || 0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nz; s.loop = true; fl.type = kind || 'bandpass'; fl.Q.value = q || 1; fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.05, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(this.out || c.destination); s.start(t, Math.random()); s.stop(t + dur + 0.03); } catch (e) { /* no sound */ }
  },
  arp(notes, step, type, vol, dur, at) { notes.forEach((f, i) => this.tone(f, dur || step * 2.2, type || 'triangle', vol || 0.045, 0, (at || 0) + i * step)); },
  /* play a named sound; the same sound is not started twice within 45 ms (five cards drawn at once must not become a wall of noise) */
  play(name) {
    if (!this.on) return; if (!this.ctx) this.arm(); if (!this.ctx) return;
    const now = performance.now(); if (now - (this.last[name] || 0) < (name === 'hover' ? 60 : 45)) return; this.last[name] = now;
    const f = this.S[name]; if (f) f.call(this);
  },
  S: {
    // cards moving
    flick() { this.noise(0.06, 0.03, 4200, 2600, 1.2); },
    shuffle() { for (let k = 0; k < 5; k++) this.noise(0.05, 0.03, 2600 + k * 500, 4800, 1.4, 'bandpass', k * 0.045); },
    od() { this.tone(150, 0.2, 'sine', 0.09, 60); this.noise(0.12, 0.05, 900, 3600, 1.2); this.arp([523, 784, 1047], 0.05, 'triangle', 0.04, 0.16, 0.05); },
    retire() { this.noise(0.26, 0.08, 2600, 240, 0.9); this.tone(220, 0.24, 'sawtooth', 0.035, 70); },
    bind() { this.tone(520, 0.22, 'square', 0.02, 180); this.noise(0.18, 0.04, 800, 300, 3); },
    bounce() { this.tone(360, 0.14, 'triangle', 0.045, 760); this.noise(0.08, 0.03, 2400, 4800, 1.2); },
    soul() { this.tone(300, 0.2, 'sine', 0.05, 110); this.noise(0.14, 0.025, 1400, 500, 2); },
    discard() { this.noise(0.1, 0.045, 3000, 900, 1); this.tone(240, 0.08, 'triangle', 0.02, 160); },
    order() { this.arp([587, 880], 0.06, 'square', 0.022, 0.14); this.noise(0.1, 0.03, 2000, 5000, 1.4); },
    // battle
    boost() { this.arp([440, 660], 0.05, 'triangle', 0.04, 0.12); },
    heal() { this.arp([523, 659, 784, 1047, 1319], 0.065, 'sine', 0.05, 0.3); },
    // skills and numbers
    buff() { this.tone(520, 0.14, 'triangle', 0.04, 1040); },
    debuff() { this.tone(520, 0.18, 'triangle', 0.04, 210); },
    energy() { this.arp([880, 1175], 0.04, 'sine', 0.035, 0.1); },
    cost() { this.tone(330, 0.07, 'square', 0.02, 247); this.noise(0.04, 0.03, 2200, 1400, 2); },
    lock() { this.tone(110, 0.35, 'square', 0.035, 82); this.noise(0.2, 0.05, 400, 200, 4); },
    reveal() { this.arp([1047, 1568], 0.07, 'sine', 0.04, 0.2); },
    // flow of the fight
    // hands on the table
    ask() { this.arp([740, 988], 0.07, 'sine', 0.04, 0.2); },
  },
  hover() { this.play('hover'); }, pick() { this.play('click'); }, open() { this.play('page'); }, close() { this.play('back'); }, go() { this.play('click'); },
  setOn(v) { this.on = !!v; store.set('vg.sfx', this.on); for (const b of document.querySelectorAll('[data-sfx-toggle]')) { b.setAttribute('aria-pressed', String(this.on)); if (b.dataset.sfxLabel) b.textContent = 'เสียงทั้งหมด: ' + (this.on ? 'เปิด' : 'ปิด'); } if (this.on) { this.arm(); this.pick(); Music.arm(); } Music.power(); },
};
for (const k in SND) if (k !== 'win' && k !== 'lose') Sfx.S[k] = function () { this.sample(SND[k]); };
Sfx.S.win = Sfx.S.lose = function () { Music.sync(); };   // the closing tune is music: it follows the end screen
/* the sound of one thing that happened on the table */
function snd(e) {
  switch (e.t) {
    case 'turn': return Sfx.play('turn');
    case 'standup': return Sfx.play('standup');
    case 'phase': return Sfx.play(e.phase === 'battle' ? 'battle' : e.phase === 'ride' || e.phase === 'main' || e.phase === 'end' ? 'phase' : '');
    case 'persona': return Sfx.play('persona');
    case 'move': {
      if (e.reason === 'draw') return Sfx.play('draw');
      if (e.reason === 'ride' && e.to === 'VC') return Sfx.play('ride');
      if (e.to === 'VC') return Sfx.play('ride');
      if (e.to === 'RC' && e.from !== 'RC' && e.from !== 'VC') return Sfx.play(e.od ? 'od' : 'place');
      if (e.to === 'GC') return Sfx.play('guardcall');
      if (e.to === 'damage') return Sfx.play('damage');
      if (e.from === 'damage' && e.to === 'drop') return Sfx.play('heal');
      if (e.to === 'bind') return Sfx.play('bind');
      if ((e.from === 'RC' || e.from === 'VC') && (e.to === 'drop' || e.to === 'gone')) return Sfx.play('retire');
      if (e.from === 'RC' && e.to === 'hand') return Sfx.play('bounce');
      if (e.to === 'soul') return Sfx.play('soul');
      if (e.to === 'order') return Sfx.play('order');
      if (e.to === 'trigger' || e.reason === 'guardEnd') return;
      if (e.to === 'hand') return Sfx.play('draw');
      if (e.to === 'drop' && (e.from === 'hand' || e.from === 'deck')) return Sfx.play('discard');
      return Sfx.play('flick');
    }
    case 'check': return Sfx.play(e.trigger ? 'trig-' + e.trigger : 'check');
    case 'attack': Sfx.play('attack'); if (e.booster) Sfx.play('boost'); return;
    case 'result': { const tc = e.snap && e.snap.cards[e.target]; return Sfx.play(e.hit ? (tc && tc.zone === 'VC' ? 'hitbig' : 'hit') : 'guard'); }
    case 'ability': return Sfx.play('skill');
    case 'stand': { const c = e.iid != null && e.snap ? e.snap.cards[e.iid] : null; if (c && !c.rest && e.snap.phase !== 'stand') Sfx.play('stand'); return; }
    case 'mod': { const m = e.mod || {}; if (m.power || m.crit || m.shield || m.drive) Sfx.play((m.power || m.crit || m.shield || m.drive) < 0 ? 'debuff' : 'buff'); return; }
    case 'energy': return Sfx.play('energy');
    case 'cost': return Sfx.play('cost');
    case 'lock': return Sfx.play('lock');
    case 'state': return Sfx.play('turn');
    case 'reveal': return Sfx.play('reveal');
    case 'shuffle': return Sfx.play('shuffle');
    case 'swap': return Sfx.play('flick');
    case 'marker': return Sfx.play('order');
  }
}
/* the settings page */
const Opts = {
  tab: 'mat', SP: [[1, 'ปกติ'], [2.5, 'เร็ว'], [6, 'เร็วมาก']],
  wire() {
    for (const b of document.querySelectorAll('#drawer .bx6')) b.insertAdjacentHTML('afterbegin', VGKit.frame());
    $('#stTabs').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (b) { Sfx.pick(); this.show(b.dataset.st); } });
    $('#spSeg').addEventListener('click', e => { const b = e.target.closest('[data-sp6]'); if (b) { this.speed(+b.dataset.sp6); store.set('vg.speed', S.speed); } });
    $('#nameSeg').addEventListener('click', e => { const b = e.target.closest('[data-nm]'); if (b) { VG.showJp = b.dataset.nm === 'jp'; store.set('vg.names', b.dataset.nm); this.names(); renderLobby(); } });
    $('#stFan').addEventListener('click', e => { const b = e.target.closest('[data-fan]'); if (b) setMatColor(b.dataset.fan); });
  },
  show(t) { this.tab = t; for (const b of document.querySelectorAll('#stTabs [data-st]')) { b.classList.toggle('on', b.dataset.st === t); b.setAttribute('aria-current', String(b.dataset.st === t)); } for (const p of document.querySelectorAll('[data-sp]')) p.hidden = p.dataset.sp !== t; if (t === 'mat') matButtons(); if (t === 'name') this.names(); },
  /* the field itself in the frame, the other colours fanned out behind it */
  view() {
    const d = $('#drawer'); if (d.hidden || d.dataset.d !== 'opt' || this.tab !== 'mat') return; const c = matColor(); const src = VGKit.art('field/' + c); if ($('#stPic').getAttribute('src') !== src) { $('#stPic').src = src; const f = VGKit.FIELD[c]; $('#stRing').innerHTML = [[-178, f.far], [-79, f.far], [79, f.r], [178, f.r]].map(([y, col], j) => [-109, 0, 109].map(x => { const R = !x && (j === 1 || j === 2) ? 42 : 34; return '<img class="wl" alt="" src="' + VGKit.circleRing(col, 90) + '" style="left:' + (x - R) + 'px;top:' + (y - R) + 'px;width:' + R * 2 + 'px">'; }).join('')).join(''); }
    const o = Object.keys(VGKit.FIELD).filter(k => k !== c); const F = $('#stFan'); if (F.dataset.c === c) return; F.dataset.c = c;
    F.innerHTML = o.map((k, i) => '<i data-fan="' + k + '" style="z-index:' + (9 - i) + ';left:' + i * 37 + 'px;top:' + i * 10 + 'px;height:' + (410 - i * 20) + 'px;background-image:url(&quot;' + VGKit.art('field/' + k) + '&quot;)"></i>').join('');
  },
  speed(v) { S.speed = v; $('#mSpeed').textContent = 'ความเร็ว: ' + this.SP.find(x => x[0] === v)[1]; for (const b of document.querySelectorAll('#spSeg [data-sp6]')) b.setAttribute('aria-pressed', String(+b.dataset.sp6 === v)); },
  names() { for (const b of document.querySelectorAll('#nameSeg [data-nm]')) b.setAttribute('aria-pressed', String((b.dataset.nm === 'jp') === !!VG.showJp)); const P = rideParts(S.decks[0]); $('#nameEx').innerHTML = [P.step[1], P.step[2], P.top].filter(Boolean).map(no => '<div><span class="dkl-f">' + staticCard(no, true) + '</span><b class="foil">' + esc(dn(C[no])) + '</b></div>').join(''); },
};
/* the how-to page: what is on the plate row, the text beside it, and the three cards shown (from the deck you use) */
const Help = {
  tab: 'base', i: 2,
  STEPS: {
    base: [
      ['STAND', 'ตั้งยูนิท', 'ตั้งยูนิททุกใบ', ['ยูนิทของคุณที่นอนอยู่กลับมาตั้งทั้งหมด', 'ใบที่ถูกล็อกจะยังไม่ตั้ง'], 'เกมทำให้เองตอนเริ่มเทิร์น'],
      ['DRAW', 'จั่ว 1 ใบ', 'จั่วการ์ด 1 ใบ', ['จั่ว 1 ใบจากเด็คขึ้นมือ', 'เด็คหมดเมื่อไร แพ้ทันที'], 'เกมจั่วให้เอง'],
      ['RIDE', 'อัปเกรดแวนการ์ด', 'ไรด์แวนการ์ดขึ้นทีละเกรด', ['ทิ้งการ์ด 1 ใบจากมือ แล้วไรด์เกรดถัดไปจากไรด์เด็ค', 'หรือไรด์จากมือได้โดยไม่ต้องทิ้ง', 'ทำได้เทิร์นละ 1 ครั้ง'], 'คลิกไรด์เด็ค หรือการ์ดในมือที่มีขอบเหลือง'],
      ['MAIN', 'คอลและใช้สกิล', 'คอลยูนิทและใช้สกิล', ['คอลจากมือลงช่องเรียร์การ์ดได้ไม่จำกัด', 'เกรดต้องไม่เกินแวนการ์ดของคุณ', 'เพลย์ออเดอร์และใช้สกิลได้ในเฟสนี้'], 'คลิกการ์ดในมือ แล้วคลิกช่องที่สว่าง'],
      ['BATTLE', 'โจมตี', 'โจมตีด้วยยูนิทแถวหน้า', ['ยูนิทแถวหลังที่มี Boost ช่วยเพิ่มพลังให้ใบข้างหน้า', 'พลังเท่ากับหรือมากกว่าเป้าหมายจึงจะโดน', 'ฝ่ายที่เริ่มก่อนโจมตีในเทิร์นแรกไม่ได้'], 'คลิกยูนิทของคุณ แล้วคลิกเป้าหมาย'],
      ['END', 'จบเทิร์น', 'จบเทิร์น', ['พลังที่เพิ่มไว้จนจบเทิร์นหมดลง', 'แล้วเป็นตาของอีกฝ่าย', 'ใครมีดาเมจครบ 6 ใบก่อน แพ้'], 'กดปุ่มจบเทิร์นขวาล่าง หรือ Space'],
    ],
    trig: [
      ['crit', 'คริติคอล +1', 'คริติคอลทริกเกอร์', ['เลือกยูนิท 1 ใบ พลัง +10000', 'และเลือกยูนิท 1 ใบ คริติคอล +1']],
      ['draw', 'จั่ว 1 ใบ', 'ดรอว์ทริกเกอร์', ['เลือกยูนิท 1 ใบ พลัง +10000', 'แล้วจั่ว 1 ใบ']],
      ['front', 'แถวหน้า', 'ฟรอนต์ทริกเกอร์', ['ยูนิทแถวหน้าของคุณทุกใบ พลัง +10000']],
      ['heal', 'ฟื้นดาเมจ', 'ฮีลทริกเกอร์', ['เลือกยูนิท 1 ใบ พลัง +10000', 'ถ้าดาเมจของคุณเท่ากับหรือมากกว่าคู่แข่ง ฟื้น 1 ใบ']],
      ['over', '1 ใบต่อเด็ค', 'โอเวอร์ทริกเกอร์', ['นำออกจากเกม จั่ว 1 ใบ แล้วเลือกยูนิท 1 ใบ', 'พลัง +100 ล้าน', 'ถ้าเปิดได้ตอนไดรฟ์เช็ก ใช้ความสามารถพิเศษของใบนั้น']],
    ],
  },
  wire() {
    $('#hpTabs').addEventListener('click', e => { const b = e.target.closest('[data-ht]'); if (b) { Sfx.pick(); this.show(b.dataset.ht); } });
    $('#hpSteps').addEventListener('click', e => { const b = e.target.closest('[data-hi]'); if (b) this.pick(+b.dataset.hi); });
    $('#hpCards').addEventListener('click', e => { const b = e.target.closest('[data-th]'); if (b && b.dataset.th) openCard(b.dataset.th); });
    $('#hpGo').addEventListener('click', () => { Lobby.drawer(null); Home.open('solo'); });
  },
  show(t) {
    this.tab = t; const L = this.STEPS[t]; for (const b of document.querySelectorAll('#hpTabs [data-ht]')) b.setAttribute('aria-pressed', String(b.dataset.ht === t)); for (const p of document.querySelectorAll('[data-hp]')) p.hidden = p.dataset.hp !== t; for (const id of ['hpCards', 'hpBox', 'hpSteps']) $('#' + id).hidden = !L; if (!L) return;
    $('#hpSteps').className = t; $('#hpSteps').innerHTML = L.map((x, i) => '<button type="button" class="pl6" data-hi="' + i + '"><b class="foil">' + (x[0] === 'crit' ? 'critical' : x[0]).toUpperCase() + '</b><small>' + x[1] + '</small></button>').join(''); this.pick(t === 'base' ? 2 : 0, true);
  },
  pick(i, first) {
    const L = this.STEPS[this.tab], x = L[i], up = i > this.i; this.i = i; for (const b of document.querySelectorAll('#hpSteps [data-hi]')) { const on = +b.dataset.hi === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } if (!first) Sfx.pick();
    $('#hpT').textContent = x[2]; $('#hpD').innerHTML = x[3].map(p => '<p>' + p + '</p>').join(''); $('#hpG').textContent = x[4] ? 'ในเกม ' + x[4] : 'เปิดได้ทั้งตอนไดรฟ์เช็กและดาเมจเช็ก';
    const c = this.cards(i); const one = (no, k) => '<div class="hp-c ' + k + '">' + VGKit.wheel(k === 'm' ? 'amber' : 'mint', k === 'm' ? 226 : 144) + '<button type="button" class="fc" data-th="' + esc(no || '') + '"' + (no ? ' aria-label="อ่าน ' + esc(dn(C[no])) + '"' : ' tabindex="-1" aria-hidden="true"') + '>' + staticCard(no || c[0], !!no) + '</button></div>';
    const box = $('#hpCards'); box.innerHTML = one(c[0], 'l') + one(c[2], 'r') + one(c[1], 'm'); if (!first && !lowMotion()) for (const f of box.querySelectorAll('.fc')) f.animate(VGKit.M.frames(.5, 20, t => ({ transform: 'translateX(' + ((1 - VGKit.M.spring(t, .72, 11)) * (up ? 130 : -130)).toFixed(1) + 'px)', opacity: VGKit.clamp(t / .1) })), { duration: 500 });
  },
  /* left, middle and right card for a step; null = a card face down */
  cards(i) {
    const id = S.decks[0], P = rideParts(id), m = VG.DECKS[id].main.map(e => VG.canon(e.no)).filter(no => C[no]); const of = f => m.filter(no => f(C[no]));
    if (this.tab === 'trig') { const T = this.STEPS.trig.map(x => x[0]); const find = t => of(c => c.trigger === t)[0] || Object.keys(VG.DB.byNo).map(no => { try { return VG.card(no); } catch (e) { return null; } }).filter(c => c && c.trigger === t).map(c => c.no)[0]; const n = T.length; return [find(T[(i + n - 1) % n]), find(T[i]), find(T[(i + 1) % n])]; }
    const g = [0, 1, 2].map(k => P.step[k] || of(c => c.type === 'unit' && !c.trigger && c.grade === k)[0] || P.top), top = P.top; const u = of(c => c.type === 'unit' && !c.trigger && c.grade < 3), or = of(c => c.type === 'order')[0], tr = of(c => c.trigger)[0] || u[0];
    return [[g[1], top, g[2]], [u[0], null, u[1] || u[0]], [g[1], g[2], top], [or || u[2] || u[0], u[0], u[1] || u[0]], [u[1] || g[1], top, u[0]], [tr, top, u[0]]][i].map(no => no === null ? null : no || top);
  },
  key(e) {
    if (e.key === 'Enter') { const t = document.activeElement; if (t && t.tagName === 'BUTTON' && t !== $('#hpGo') && !t.classList.contains('back6')) return; e.preventDefault(); return $('#hpGo').click(); }
    const L = this.STEPS[this.tab]; if (L && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); this.pick((this.i + (e.key === 'ArrowRight' ? 1 : L.length - 1)) % L.length); }
  },
};
const Lobby = {
  still: false,
  wire() {
    Sfx.on = store.get('vg.sfx') !== false;
    for (const b of document.querySelectorAll('[data-sfx-toggle]')) { b.setAttribute('aria-pressed', String(Sfx.on)); if (b.dataset.sfxLabel) b.textContent = 'เสียงทั้งหมด: ' + (Sfx.on ? 'เปิด' : 'ปิด'); b.addEventListener('click', () => Sfx.setOn(!Sfx.on)); }
    // every button of the table, the windows and the deck editor answers with a small click
    document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled || b.closest('#lobby') || b.dataset.sfxToggle !== undefined) return; Sfx.play(b.classList.contains('pri') || b.classList.contains('go') ? 'confirm' : 'click'); }, true);
    Music.wire();
    const lob = $('#lobby');
    lob.addEventListener('pointerover', e => { const b = e.target.closest('.lb-menu button, .go6'); if (b && !b.contains(e.relatedTarget)) Sfx.hover(); });
    lob.addEventListener('click', e => { if (e.target.closest('[data-dclose]')) this.drawer(null); const b = e.target.closest('.lb-stage button, #hpTabs button, #hpSteps button'); if (b && e.detail > 0 && document.activeElement === b) b.blur(); });   // pressed with the mouse: Enter is the main button again
    document.addEventListener('keydown', e => {
      if (acctKey(e) || $('#lobby').hidden) return;
      if (!$('#drawer').hidden && $('#cardwin').hidden) { if (e.key === 'Escape') { e.preventDefault(); return this.drawer(null); } if ($('#drawer').dataset.d === 'help') return Help.key(e); }
      Home.key(e);
    });
    Home.build(); Opts.wire(); Help.wire(); for (const b of document.querySelectorAll('#pzMat, #pzLog')) b.insertAdjacentHTML('afterbegin', VGKit.frame()); $('#pzWheel').innerHTML = VGKit.wheel('pink', 540); this.still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.opening(); this.tip();
  },
  tips: ['ระหว่างเล่น กด ทำเอง ได้ทุกเมื่อที่เป็นตาคุณ เพื่อทำสกิลที่ยังไม่ออโต้ด้วยมือ', 'โหมดเล่นคนเดียวย้อนกลับได้ทีละการตัดสินใจ เหมาะกับการลองไลน์เล่นซ้ำๆ', 'เปิดดูการ์ดในเด็คเพื่อดูว่าใบไหนออโต้ครบ ออโต้บางส่วน หรือยังต้องทำเอง', 'หน้าจัดเด็คค้นหาได้ทั้งชื่ออังกฤษ ชื่อญี่ปุ่น และเลขการ์ด', 'เพอร์โซน่าไรด์: ไรด์ใบชื่อเดียวกับแวนการ์ดเกรด 3 แถวหน้าพลัง +10000 และจั่ว 1 ใบ', 'จัดเด็คของตัวเองได้ที่หน้าเด็คของฉัน แล้วใช้ในห้องออนไลน์กับเพื่อนได้เลย'],
  tip() { const el = $('#lbTip'); if (!el) return; let i = Math.floor(Math.random() * this.tips.length); const show = () => { el.textContent = this.tips[i % this.tips.length]; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; i++; }; show(); if (!this.still) setInterval(() => { if (!$('#lobby').hidden) show(); }, 7000); },
  /* the settings ('opt') and how-to ('help') pages lie over the page they were opened from; null closes */
  drawer(name) {
    const d = $('#drawer'); if (!name) { if (!d.hidden) { d.hidden = true; Sfx.close(); const b = this.from; this.from = null; if (b) b.focus({ preventScroll: true }); } return; }
    const opt = name === 'opt', t = opt ? 'ตั้งค่า' : 'วิธีเล่น';
    this.from = document.activeElement; d.querySelectorAll('.lb-dbody').forEach(el => { el.hidden = el.dataset.d !== name; }); d.dataset.d = name;
    d.firstElementChild.style.backgroundImage = 'url("' + VGKit.art(opt ? 'bg/settings' : 'bg/howto') + '")'; $('#drawerT').textContent = t; $('#drHead').innerHTML = headSVG(t, opt ? '#d8641a' : '#169a48'); $('#drWh').innerHTML = opt ? VGKit.wheel('aqua', 330) : '';
    d.hidden = false; if (opt) Opts.show(Opts.tab); else Help.show('base'); matButtons(); Sfx.open(); d.querySelector('.back6').focus({ preventScroll: true });
  },
  /* opening: the page fades in from dark (style sheet); nothing has to be waited for */
  opening() { const done = () => document.body.classList.add('seen'); if (this.still) return done(); setTimeout(done, 950); },
  /* a short curtain over the table when a fight starts (never takes a click) */
  curtain() {
    if (this.still) return; const el = document.createElement('div'); el.className = 'curtain'; el.setAttribute('aria-hidden', 'true'); $('#app').appendChild(el); setTimeout(() => el.remove(), 1000);
  },
};

/* ================= boot ================= */
function boot() {
  { const lv = store.get('vg.botLevel'); if (VG.BOT_LEVELS.includes(lv)) S.level = lv; }
  if (MobUpd.native()) { document.documentElement.classList.add('app-' + MobUpd.plat()); console.log('[VGDL] ready ' + (LOCAL && LOCAL.ver) + ' ' + MobUpd.plat() + ' cards ' + Object.keys(VG.CARDS).length + ' ' + innerWidth + 'x' + innerHeight); MobUpd.check(); const A = window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (A && A.addListener) A.addListener('backButton', () => phoneBack()); }
  $('#lvlChips').innerHTML = VG.BOT_LEVELS.map((k, i) => '<button type="button" class="pl6" data-lvl="' + k + '"><b>' + LVL_NAME[k] + '</b><small>' + LVL_NOTE[k] + '</small><i>' + [0, 1, 2].map(j => VGKit.I.dia(j <= i, 17)).join('') + '</i></button>').join('');
  $('#lvlChips').addEventListener('click', e => { const b = e.target.closest('[data-lvl]'); if (!b) return; S.level = b.dataset.lvl; store.set('vg.botLevel', S.level); renderLobby(); });
  const sp = store.get('vg.speed'); Opts.speed(sp === 2.5 || sp === 6 ? sp : 1);
  if (window.VG_DB_DATA) VG.loadDB(window.VG_DB_DATA);
  if (window.VG_JP_DATA) VG.loadJP(window.VG_JP_DATA);
  for (const id in VG.DECKS) { const d = VG.DECKS[id]; if (!d.custom) { d.ride = d.ride.map(VG.canon); for (const e of d.main.concat(d.g || [])) e.no = VG.canon(e.no); } }
  My.loadLocal();
  const dk = store.get('vg.decks'); if (Array.isArray(dk) && VG.DECKS[dk[0]] && VG.DECKS[dk[1]]) S.decks = dk;
  if (LOCAL) {   // the copy on the owner's disk: no online rooms; automatic card pictures
    { const ob = $('#modeSeg [data-mode="online"]'); if (ob) ob.querySelector('small').textContent = 'เชื่อมตรงกับเครื่องเพื่อน ด้วยรหัสห้อง 6 ตัว'; }
    document.documentElement.classList.add('vg-local'); acctWire(); Acct.boot();
    $('#roomPanel').hidden = true; $('#p2pPanel').hidden = false; $('#p2pPanel').appendChild($('#onStatus')); p2pWire();
    $('#autoBox').hidden = false; $('#imgBase').value = imgBase(); $('#imgWeb').checked = webOn(); $('#imgJp').checked = jpOn();
    $('#imgJp').addEventListener('change', e => { store.set('vg.imgJp', e.target.checked); autoReset(); });
    $('#imgBase').addEventListener('change', e => { let v = e.target.value.trim(); const m = /^(https?:\/\/.+\/)[a-z0-9-]+\/[a-z0-9_-]+\.(?:png|jpg|webp)$/i.exec(v); if (m) v = m[1]; if (v && !v.endsWith('/')) v += '/'; e.target.value = v; store.set('vg.imgBase', v); autoReset(); });
    $('#imgWeb').addEventListener('change', e => { store.set('vg.imgWeb', e.target.checked); autoReset(); });
    $('#imgRetry').addEventListener('click', () => { autoReset(); findBack(); });
    { const show = o => { if (!o || o.n == null) return; $('#cacheRow').hidden = false; $('#cacheStat').textContent = 'เก็บรูปไว้ในเครื่องนี้แล้ว ' + o.n.toLocaleString('en-US') + ' รูป (' + (o.bytes / 1048576).toFixed(0) + ' MB) เปิดครั้งต่อไปขึ้นทันที ไม่ต้องโหลดใหม่'; };
      const ask = p => NATIVE ? Promise.resolve() : fetch('vgcache://img/' + p).then(r => r.json()).then(show).catch(() => {});   // only the game app answers this (picture cache on disk)
      ask('stat'); $('#navOpt').addEventListener('click', () => ask('stat'));
      $('#cacheClear').addEventListener('click', () => { ask('clear').then(() => { autoReset(); }); }); }
    $('#wikiBox').hidden = false; $('#wikiOn').checked = wikiOn(); $('#wikiOn').addEventListener('change', e => { store.set('vg.wikiText', e.target.checked); });
    $('#backUrl').value = store.get('vg.backUrl') || ''; $('#backUrl').addEventListener('change', e => { store.set('vg.backUrl', e.target.value.trim()); findBack(); });
  }
  VG.showJp = store.get('vg.names') === 'jp'; 
  S.mode = Home.lastLocal(); applyMat(); pageFit(); wire(); Home.go(Home.items().findIndex(b => b.dataset.go === S.mode)); Home.show('home'); renderLobby(); loadImages();
  My.sync();
}

/* phone app (Capacitor build): at start, ask GitHub for the newest release; when it is newer than this build, block play with a download button
   (Android: the .apk, installs over this one; iPhone: the .ipa page, installed again with Sideloadly/AltStore). No answer → play on. */

/* Android back button in the phone app: close the top window, step back from the builder; in a fight it only reminds; on the title screen it leaves the app */
function phoneBack() {
  const vis = id => { const e = document.getElementById(id); return e && !e.hidden; };
  if (vis('updGate')) return;
  if (vis('cardwin')) return closeCard();
  if (vis('picker')) { const c = $('#picker [data-close]'); if (c) c.click(); else $('#picker').hidden = true; return; }
  if (vis('acct') && !Acct.gate()) { const c = $('#acct [data-close]'); if (c) c.click(); else $('#acct').hidden = true; return; }
  if (vis('drawer')) return Lobby.drawer(null);
  if (vis('builder')) return $('#bdBack').click();
  if (vis('mydecks')) return $('#dkBack').click();
  if (!$('#table').hidden) return noteToast('ออกจากไฟท์ได้ที่ปุ่ม "ออก" ในเมนู');
  const A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (A && A.exitApp) A.exitApp();
}
const MobUpd = {
  native() { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform()); },
  plat() { const C = window.Capacitor; return C && C.getPlatform ? C.getPlatform() : 'web'; },
  num(v) { return String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0); },
  newer(a, b) { const x = this.num(a), y = this.num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; },
  async check() {
    if (!LOCAL || !LOCAL.ver || !this.native()) return;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
      const r = await fetch('https://api.github.com/repos/' + LOCAL.repo + '/releases/latest', { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } }); clearTimeout(t);
      if (!r.ok) return; const rel = await r.json(); if (!rel || !rel.tag_name || !this.newer(rel.tag_name, LOCAL.ver)) return;
      const ios = this.plat() === 'ios'; const asset = (rel.assets || []).find(a => ios ? /\.ipa$/i.test(a.name) : /\.apk$/i.test(a.name));
      if (!asset) return; this.show(rel.tag_name.replace(/^v/, ''), ios ? rel.html_url : asset.browser_download_url, ios);
    } catch (e) { /* offline or GitHub busy: play on */ }
  },
  show(ver, url, ios) {
    const el = document.createElement('div'); el.id = 'updGate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="ug-box"><div class="lb-emblem" aria-hidden="true"><i></i><i></i><i></i><b>D</b></div><h2>มีเวอร์ชันใหม่ ' + esc(ver) + '</h2><p>เวอร์ชันนี้ ' + esc(LOCAL.ver) + ' — ต้องอัปเดตก่อนเล่น เพื่อให้เล่นออนไลน์กับเพื่อนได้ตรงกัน</p>'
      + (ios ? '<p class="ug-s">ดาวน์โหลดไฟล์ .ipa แล้วติดตั้งทับด้วย Sideloadly หรือ AltStore เหมือนครั้งแรก</p>' : '<p class="ug-s">ดาวน์โหลดไฟล์ .apk แล้วเปิดติดตั้งทับได้เลย เด็คและบัญชีอยู่ครบ</p>')
      + '<a class="go" id="ugGo" href="' + esc(url) + '">ดาวน์โหลดเวอร์ชัน ' + esc(ver) + '</a></div>';
    document.body.appendChild(el); el.querySelector('#ugGo').addEventListener('click', e => { e.preventDefault(); location.href = url; });
  },
};
window.VGUI = { dn, headSVG, topVanguard, fitText, fightBot, deckViewer, rideParts, MobUpd, phoneBack,  S, Net, My, P2P, QL, Rooms, MQ, Acct, Friends, Presence, acctOpen, newLocal, submit, undo, renderLobby, store, esc, statLine, fmtText, cardNote, staticCard, tagOf, imgFor, $, openCard, closeCard, CW, Sfx, Music };
/* the loading page covers everything until the home page is drawn (its own letters and pictures ready); it always goes away, also when something fails */
function loaded() { const el = document.getElementById('load'); if (el) { el.classList.add('done'); setTimeout(() => el.remove(), 260); } }
try { boot(); } finally {
  const pics = [...document.querySelectorAll('#homePg img')].map(i => (i.decode ? i.decode().catch(() => {}) : 0));
  Promise.race([Promise.all([document.fonts ? document.fonts.ready : 0, ...pics]), sleep(2500)]).then(() => requestAnimationFrame(() => requestAnimationFrame(loaded))); setTimeout(loaded, 4000);
}
})();
