/* Deck builder: pick cards from the full card list, check deck rules live, save to "my decks". */
(function () {
'use strict';
const VG = window.VG, U = window.VGUI, K = window.VGKit, $ = U.$, esc = U.esc;
const QUICK = [['0', 'G0'], ['1', 'G1'], ['2', 'G2'], ['3', 'G3'], ['trig', 'ทริกเกอร์'], ['order', 'ออเดอร์']];   // the row of buttons over the cards; the rest is in the filter sheet
const MORE = [['4', 'เกรด 4 ขึ้นไป'], ['unit', 'ยูนิทที่ไม่ใช่ทริกเกอร์'], ['crest', 'เครสต์'], ['g', 'G ยูนิท (G โซน)']];
const ICONS = [['aichi', 'Aichi'], ['kai', 'Kai'], ['ren', 'Ren'], ['chrono', 'Chrono'], ['shinemon', 'Shinemon']];
const TRIG = { crit: 'คริติคอล', draw: 'ดรอว์', front: 'ฟรอนต์', heal: 'ฮีล', over: 'โอเวอร์' };
const B = { id: null, slot: 0, existing: false, ride: [], main: new Map(), gz: new Map(), q: '', nation: '', grade: 'all', type: 'all', icon: 'all', auto: false, limit: 60, dirty: false, armBack: false, armDel: false, pick: null, toRide: false };

const row = no => VG.DB.byNo[no];
const defaultCrest = () => { const r = VG.DB.byName['Energy Generator']; return r ? [r.no] : []; };
function deckObj() { return { id: B.id, name: ($('#bdName').value || '').trim() || 'เด็คของฉัน', ride: B.ride.slice(), main: [...B.main].map(([no, n]) => ({ no, n })), g: [...B.gz].map(([no, n]) => ({ no, n })) }; }
const nameOf = c => c.as || c.name;
const fitsRide = r => { if ((r.t === 'U' && r.grade <= 3 && r.trig !== 'over') || r.t === 'C') return true; const c = VG.card(r.no); if (!c) return false; if (c.rideDeckOK || (c.grade <= 3 && c.type !== 'unit' && VG.rideSlot(c, deckObj()))) return true; const x = VG.rideExtra(deckObj()); return !!x && x.ok(c); };   // may this card go in the ride deck now?
function copies(name) { let n = 0; for (const [no, k] of B.main) if (nameOf(VG.card(no)) === name) n += k; for (const no of B.ride) if (nameOf(VG.card(no)) === name) n++; for (const [no, k] of B.gz) if (nameOf(VG.card(no)) === name) n += k; return n; }
const isG = r => (r.t === 'X' && r.grade === 4 && r.power != null) || r.t === 'M';   // a G unit or an Inazuma special move (both go in the G zone / special move deck)   // a G unit (goes in the G zone)
function gTotal() { let n = 0; for (const k of B.gz.values()) n += k; return n; }
function mainTotal() { let n = 0; for (const k of B.main.values()) n += k; return n; }

function open(deckId, slot, from) {
  const src = deckId && VG.DECKS[deckId]; B.from = from || null; $('#mydecks').hidden = true;
  Object.assign(B, { slot: slot || 0, limit: 60, q: '', grade: 'all', type: 'all', icon: 'all', auto: false, dirty: false, armBack: false, armDel: false, pick: null, toRide: false });
  if (src && src.custom) { B.id = src.id; B.existing = true; $('#bdName').value = src.name; }
  else { B.id = 'my' + Date.now().toString(36); B.existing = false; $('#bdName').value = src ? src.name + ' (ของฉัน)' : 'เด็คใหม่'; }
  B.ride = src ? src.ride.map(VG.canon) : defaultCrest();
  B.gz = new Map(); if (src) for (const e of src.g || []) { const no = VG.canon(e.no); B.gz.set(no, (B.gz.get(no) || 0) + (e.n || 1)); }
  B.main = new Map(); if (src) for (const e of src.main) { const no = VG.canon(e.no); B.main.set(no, (B.main.get(no) || 0) + e.n); }
  B.nation = src ? VG.deckNation(src) : '';
  $('#bdQ').value = ''; $('#bdAuto').checked = false;
  $('#bdNation').innerHTML = '<option value="">ทุกเนชั่น</option>' + VG.DB.nations.map(n => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join(''); $('#bdNation').value = B.nation;
  $('#bdDelete').hidden = !B.existing; $('#bdDelete').textContent = 'ลบเด็ค'; $('#bdPg').style.backgroundImage = 'url("' + K.art('bg/builder') + '")';
  $('#lobby').hidden = true; $('#builder').hidden = false; hand(false); sheet(false); fitName();
  status(VG.DB.count ? '' : 'ยังไม่มีฐานข้อมูลการ์ดในหน้านี้', !VG.DB.count);
  chips(); renderList(); renderDeck(); setPick(U.topVanguard(src ? src.id : '') || (B.main.size ? [...B.main.keys()][0] : (matches()[0] || {}).no)); if (document.activeElement) document.activeElement.blur();
}
function close() { $('#builder').hidden = true; if (B.from === 'decks') { Decks.open(); return; } $('#lobby').hidden = false; U.renderLobby(); }
function status(t, warn) { const el = $('#bdStatus'); el.textContent = t || ''; el.classList.toggle('warn', !!warn); clearTimeout(status.t); if (t) status.t = setTimeout(() => { el.textContent = ''; B.armBack = false; }, 6000); }
function fitName() { U.fitText($('#bdName'), 38, 20); }
const quickNow = () => (B.type === 'trig' || B.type === 'order' || B.type === 'unit' || B.type === 'crest' || B.type === 'g' ? B.type : B.grade);
function setQuick(v) { const on = quickNow() === v; B.toRide = false; B.grade = 'all'; B.type = 'all'; if (!on) { if (/^\d$/.test(v)) B.grade = v; else B.type = v; } B.limit = 60; chips(); renderList(true); renderDeck(); }
function chips() {
  const now = quickNow(); const btn = ([v, lb], on) => '<button type="button" class="pl6" data-v="' + esc(v) + '" aria-pressed="' + on + '">' + esc(lb) + '</button>';
  $('#bdGrade').innerHTML = QUICK.map(x => btn(x, now === x[0])).join(''); $('#bdType').innerHTML = MORE.map(x => btn(x, now === x[0])).join('');
  $('#bdIcon').innerHTML = ICONS.map(x => btn(x, B.icon === x[0])).join(''); $('#bdNat').innerHTML = [['', 'ทุกเนชั่น']].concat(VG.DB.nations.map(n => [n, n === '-' ? 'ไม่มีเนชั่น' : n])).map(x => btn(x, B.nation === x[0])).join('');
  const n = (B.nation ? 1 : 0) + (B.icon !== 'all' ? 1 : 0) + (B.auto ? 1 : 0) + (MORE.some(x => x[0] === now) ? 1 : 0); $('#bdFilter').innerHTML = 'ตัวกรอง' + (n ? ' ' + n : '');
}
function sheet(on) { $('#bdSheet').hidden = !on; $('#bdFilter').setAttribute('aria-expanded', String(!!on)); }
function matches() {
  const words = B.q.toLowerCase().split(/\s+/).filter(Boolean);
  const flag = VG.deckFlag(deckObj());
  const L = VG.DB.rows.filter(r => {
    if (r.t === 'X' && !isG(r)) return false;
    if (/\/T\d+(EN)?$/.test(r.no)) return false;   // token cards (token set orders such as SEES) are made by skills, not put in decks
    if (VG.DB.jp && !r.jno && !isG(r)) return false;   // the pool is the Japanese card list
    if (B.nation && r.nation && r.nation !== B.nation && r.nation2 !== B.nation) return false;
    if (B.grade !== 'all') { if (r.grade == null) return false; if (B.grade === '4' ? r.grade < 4 : r.grade !== +B.grade) return false; }
    if (B.type === 'unit' && !(r.t === 'U' && !r.trig)) return false;
    if (B.type === 'trig' && !r.trig) return false;
    if (B.type === 'order' && !(r.t === 'O' || r.t === 'S' || r.t === 'B')) return false;
    if (B.type === 'crest' && r.t !== 'C') return false;
    if (B.type === 'g' && !isG(r)) return false;
    if (B.auto && !r.auto) return false;
    if (B.icon !== 'all' && r.icon !== B.icon) return false;
    for (const w of words) if (!r.key.includes(w)) return false;
    return true;
  });
  if (!flag) return L;
  const ok = [], off = []; for (const r of L) (VG.worldOk(flag, r) ? ok : off).push(r); return ok.concat(off);   // the cards this flag can use come first
}
/* a small card face; it shows the owner's picture when there is one (imported, from the cards folder, or loaded by the local copy) */
const thumb = no => '<span class="cth" data-th="' + esc(no) + '">' + U.staticCard(no, true) + '</span>';
/* pictures that arrive after the list was drawn are put in place without redrawing the list */
function refreshThumbs() { Decks.refresh(); if ($('#builder').hidden) return; for (const el of document.querySelectorAll('#builder [data-th]')) { if (el.querySelector('.has-img')) continue; if (U.imgFor(VG.card(el.dataset.th))) el.innerHTML = U.staticCard(el.dataset.th, true); } }
const countOf = r => copies(r.as || r.name);
const where = r => (r.t === 'C' || !canMain(r) ? 'ride' : isG(r) ? 'g' : 'main');
const canMain = r => r.t !== 'C';
/* one card of the library: a click adds it, the ticks under it count the copies in the deck */
function rowHTML(r, off) {
  const t = Math.min(4, r.lim);
  return '<div class="crow' + (off ? ' offw' : '') + '" data-no="' + esc(r.no) + '"><button type="button" class="cthb" data-add="' + where(r) + '" aria-label="ใส่ ' + esc(r.name) + '">' + thumb(r.no) + '</button><span class="tk" aria-hidden="true">' + '<i></i>'.repeat(t) + '</span></div>';
}
/* the counts on the cards already shown, without drawing them again */
function markList() { for (const el of document.querySelectorAll('#bdList .crow')) { const r = row(el.dataset.no); const n = countOf(r), full = n >= r.lim || (isG(r) && gTotal() >= 16); el.classList.toggle('in', n > 0); el.classList.toggle('full', full); [...el.lastChild.children].forEach((t, i) => t.classList.toggle('on', i < n)); } light(); }
let flagNow = null;
function renderList(top) {
  const m = matches(); const flag = VG.deckFlag(deckObj()); flagNow = flag ? flag.name : '';
  $('#bdCount').textContent = m.length.toLocaleString('en-US') + ' ใบ'; const L = $('#bdList'), y = L.scrollTop;
  L.innerHTML = m.length ? m.slice(0, B.limit).map(r => rowHTML(r, !!flag && !VG.worldOk(flag, r))).join('') : '<p class="bd-none">ไม่พบการ์ดตามเงื่อนไข ลองคำอื่น หรือปิดตัวกรองบางข้อ</p>'; L.dataset.more = m.length > B.limit ? '1' : '';
  L.scrollTop = top ? 0 : y; markList();
}
/* ---- the card pointed at: large on the left, its skills under it ---- */
function setPick(no) {
  if (!no || !VG.card(no)) return; const fresh = B.pick !== no; B.pick = no; const c = VG.card(no), r = row(no); if (!r) return;
  if (fresh || !$('#bdBig').firstChild) { $('#bdBig').innerHTML = thumb(no); $('#bdSk').innerHTML = '<h3>' + esc(U.dn(c)) + '</h3>' + U.cardNote(c); $('#bdSk').scrollTop = 0; }
  const n = isG(r) ? B.gz.get(r.no) || 0 : B.main.get(r.no) || 0, inRide = B.ride.includes(r.no), full = countOf(r) >= r.lim;
  $('#bdPick').innerHTML = (canMain(r) ? '<button type="button" class="pl6 sq" data-sub="1"' + (n ? '' : ' disabled') + ' aria-label="เอาออก 1 ใบ">−</button><b>' + n + '</b><button type="button" class="pl6 sq" data-add="' + where(r) + '"' + (full || (isG(r) && gTotal() >= 16) ? ' disabled' : '') + ' aria-label="ใส่เพิ่ม 1 ใบ">+</button>' : '')
    + (inRide ? '<button type="button" class="pl6" data-unride="' + esc(r.no) + '">เอาออกจากไรด์</button>' : fitsRide(r) ? '<button type="button" class="pl6" data-add="ride"' + (full ? ' disabled' : '') + '>ใส่ไรด์เด็ค</button>' : '');
  light();
}
/* the same card is lit wherever it is on the page */
function light() { for (const el of document.querySelectorAll('#builder .lit')) el.classList.remove('lit'); if (B.pick) for (const el of document.querySelectorAll('#bdMain [data-no], #bdRide [data-no], #bdList [data-no]')) if (el.dataset.no === B.pick) el.classList.add('lit'); }
/* the card window as the deck editor uses it: the same reading window, with the add / remove buttons under the text */
function cardFoot(no) {
  const r = row(no); if (!r) return '';
  const have = B.main.get(r.no) || 0; const inRide = B.ride.includes(r.no); const canRide = fitsRide(r); const canMain = r.t !== 'C'; const full = copies(r.as || r.name) >= r.lim;
  return '<span class="cw-deck">' + (canRide ? '<button type="button" class="btn" data-cwact="ride"' + (inRide || (full && !inRide) ? ' disabled' : '') + '>' + (inRide ? 'อยู่ในไรด์เด็ค' : 'ใส่ไรด์เด็ค') + '</button>' : '')
    + (canMain ? '<button type="button" class="btn" data-cwact="sub"' + (have ? '' : ' disabled') + ' aria-label="ลด 1 ใบ">−</button><b>' + have + ' ใบ</b><button type="button" class="btn" data-cwact="add"' + (full ? ' disabled' : '') + ' aria-label="เพิ่ม 1 ใบ">+</button>' : '')
    + '<i>' + esc(r.jno || r.no) + (r.lim !== 4 ? '  สูงสุด ' + r.lim + ' ใบ' : '') + '</i></span>';
}
function readCard(no) {
  U.openCard(no, null, { foot: cardFoot, act: b => { const k = b.dataset.cwact; act(no, { dataset: k === 'ride' ? { add: 'ride' } : k === 'add' ? { add: 'main' } : { sub: '1' } }); readCard(no); } });
}
/* columns: grade 0 (with the triggers) to grade 3 and up, orders, and the G zone when it is used */
const COLS = [['0', 'G0', c => c.type === 'unit' && (c.grade || 0) === 0], ['1', 'G1', c => c.type === 'unit' && c.grade === 1], ['2', 'G2', c => c.type === 'unit' && c.grade === 2], ['3', 'G3', c => c.type === 'unit' && c.grade >= 3], ['order', 'ออเดอร์', c => c.type !== 'unit']];
const TORD = { over: 0, crit: 1, front: 2, draw: 3, heal: 4 };
function renderDeck() {
  const d = deckObj(); const r = VG.inspectDeck(d); const k = r.counts; const now = quickNow();
  // ride deck: a place for each grade, the extra place some decks have, and the crest
  const rx = VG.rideExtra(d), xno = rx && rx.at >= 0 ? B.ride[rx.at] : null; const place = (no, lb, hint, cls, attr) => '<div class="rslot' + (no ? '' : ' empty') + (cls || '') + '"' + (no ? ' data-no="' + esc(no) + '"' : '') + '><span class="rl">' + lb + '</span>' + (no ? '<button type="button" class="cthb" data-unride="' + esc(no) + '" aria-label="เอา ' + esc(VG.card(no).name) + ' ออกจากไรด์เด็ค">' + thumb(no) + '</button>' : '<button type="button" class="ph" ' + (attr || '') + '>' + hint + '</button>') + '</div>';
  let h = ''; for (let g = 0; g <= 3; g++) { const no = B.ride.find((x, i) => { if (rx && rx.at === i) return false; const c = VG.card(x); return VG.rideSlot(c, d) && c.grade === g; }); h += place(no, 'G' + g, 'เลือก<br>เกรด ' + g, '', 'data-rg="' + g + '"'); }
  if (rx) h += place(xno, '+1', esc(rx.what) + (rx.must ? '' : '<br>ไม่บังคับ'), '', 'data-rx="1"');
  const crest = B.ride.find(x => VG.card(x).type === 'crest');
  h += '<div class="rend"><b>ไรด์เด็ค</b><i>' + B.ride.length + ' ใบ</i>' + place(crest, 'CREST', defaultCrest().length ? 'ใส่ Energy Generator' : 'ไม่มีเครสต์', ' cr', 'data-crest="1"') + '</div>';
  $('#bdRide').innerHTML = h; $('#bdRide').classList.toggle('six', !!rx);
  // main deck: one column for each grade, cards laid over each other so that every name shows
  const ents = [...B.main].map(([no, n]) => ({ no, n, c: VG.card(no) })); const cols = COLS.map(([v, lb, f]) => ({ v, lb, add: 'main', L: ents.filter(e => f(e.c)) }));
  if (B.gz.size || VG.wantsG(d)) cols.push({ v: 'g', lb: [...B.gz.keys()].some(no => VG.card(no) && VG.card(no).special) ? 'ท่าพิเศษ' : 'G โซน', add: 'g', L: [...B.gz].map(([no, n]) => ({ no, n, c: VG.card(no) })) });
  $('#bdMain').classList.toggle('six', cols.length > 5);
  $('#bdMain').innerHTML = cols.map(c => {
    c.L.sort((a, b) => (TORD[a.c.trigger] == null ? 9 : TORD[a.c.trigger]) - (TORD[b.c.trigger] == null ? 9 : TORD[b.c.trigger]) || (a.c.grade || 0) - (b.c.grade || 0) || a.c.name.localeCompare(b.c.name)); if (c.v !== '0') c.L.sort((a, b) => (a.c.trigger ? 0 : 1) - (b.c.trigger ? 0 : 1));
    const m = c.L.length, st = m > 1 ? Math.max(25, Math.min(53, Math.floor((c.H || 288) / (m - 1)))) : 53; const on = now === c.v || (now === 'trig' && c.v === '0');
    return '<div class="dcol' + (on ? ' on' : '') + '" data-col="' + c.v + '"><button type="button" class="bx6 dch' + (on ? ' on' : '') + '" data-col="' + c.v + '" aria-label="กรองการ์ด ' + c.lb + '">' + K.frame() + '<span' + (c.lb.length > 3 ? ' class="s"' : '') + '>' + c.lb + '</span><b>' + c.L.reduce((a, e) => a + e.n, 0) + '</b></button><div class="dst" style="height:' + (m ? (m - 1) * st + 152 : 0) + 'px">'
      + c.L.map((e, i) => { const nm = copies(nameOf(e.c)); return '<button type="button" class="drowb" data-no="' + esc(e.no) + '" data-sub="1" style="top:' + i * st + 'px" aria-label="' + esc(e.c.name) + ' ' + e.n + ' ใบ กดเพื่อเอาออก 1 ใบ">' + thumb(e.no) + (i < m - 1 ? '<span class="tn" style="top:' + (st - 23) + 'px">' + esc(U.dn(e.c)) + '</span>' : '') + '<span class="have' + (nm >= (e.c.lim || 4) ? ' max' : '') + '">' + e.n + '</span></button>'; }).join('') + '</div></div>';
  }).join('');
  // bottom bar
  $('#bdSum').innerHTML = '<b class="' + (k.main === 50 ? '' : 'no') + '">' + k.main + '</b><span>/50 ใบ</span>'; $('#bdTrL').textContent = 'ทริกเกอร์ ' + k.trig + '/16';
  $('#bdTr').innerHTML = ['crit', 'heal', 'front', 'draw', 'over'].filter(t => k[t]).sort((a, b) => k[b] - k[a]).map(t => '<span class="t-' + t + '" style="flex:' + k[t] + '" title="' + TRIG[t] + ' ' + k[t] + ' ใบ">' + (k[t] > 2 ? TRIG[t] + ' ' : '') + k[t] + '</span>').join('') + (k.trig < 16 ? '<span class="t-no" style="flex:' + (16 - k.trig) + '"></span>' : '');
  const T = todo(r, rx); B.todo = T; const rest = r.errors.length - 1;
  $('#bdChecks').innerHTML = '<b class="' + (T ? 'warn' : 'ok') + '">' + esc(T ? T.t : 'พร้อมลงสนาม') + '</b>' + (r.world ? '<span class="warn" id="bdWorld">' + esc(r.world) + '</span>' : '<span>' + (!T ? 'ถูกกฎครบทุกข้อ' : rest > 0 ? 'และอีก ' + rest + ' ข้อ ชี้เพื่อดูทั้งหมด' : 'กดเพื่อดูการ์ดที่ใส่ได้') + '</span>');
  $('#bdRules').innerHTML = K.frame() + (r.errors.length ? r.errors.map(e => '<p class="warn">' + esc(e) + '</p>').join('') : '<p class="ok">ผ่านกฎสร้างเด็ค D Standard</p>') + (r.world ? '<p class="warn">' + esc(r.world) + '</p>' : '')
    + '<p>เซนทิเนล ' + k.sent + '/4' + (r.nation ? '  เนชั่น ' + esc(r.nation) : '') + '</p>' + (r.manual.length ? '<p>สกิลยังไม่ออโต้ ' + r.manual.length + ' ชนิด: ' + esc(r.manual.slice(0, 6).join(', ')) + (r.manual.length > 6 ? ' และอื่น ๆ' : '') + '</p>' : k.kinds ? '<p>สกิลของการ์ดทุกใบในเด็คนี้ทำงานอัตโนมัติ</p>' : '');
  light();
}
/* the first thing still to be done, in words, and the filter that shows the cards for it */
function todo(r, rx) {
  const k = r.counts; if (!r.errors.length) return null;
  for (let g = 0; g <= 3; g++) if (!document.querySelectorAll('#bdRide > .rslot')[g].dataset.no) return { t: 'เลือกไรด์เด็คเกรด ' + g, ride: g };
  if (rx && rx.must && rx.at < 0) return { t: 'เพิ่ม' + rx.what + 'ในไรด์เด็ค', rx: 1 };
  if (k.trig < 16) return { t: 'เพิ่มทริกเกอร์อีก ' + (16 - k.trig) + ' ใบ', q: 'trig' }; if (k.trig > 16) return { t: 'เอาทริกเกอร์ออก ' + (k.trig - 16) + ' ใบ', q: 'trig' };
  if (k.main < 50) return { t: 'เพิ่มการ์ดอีก ' + (50 - k.main) + ' ใบ', q: 'all' }; if (k.main > 50) return { t: 'เอาการ์ดออก ' + (k.main - 50) + ' ใบ' };
  return { t: r.errors[0] };
}
/* clicking an empty ride place: the library shows the cards for it, and the next click puts one there */
function forRide(g) { B.grade = g == null ? 'all' : String(g); B.type = 'all'; B.toRide = true; B.limit = 60; chips(); renderList(true); renderDeck(); status(g == null ? 'เลือกการ์ดสำหรับช่องพิเศษของไรด์เด็ค' : 'กดการ์ดเกรด ' + g + ' ที่จะใช้ในไรด์เด็ค'); }
function change(fn) {
  fn(); B.dirty = true; B.armBack = false; status(''); let re = false; if (!B.nation) { B.nation = VG.deckNation(deckObj()); if (B.nation) { $('#bdNation').value = B.nation; chips(); re = true; } }
  const f = VG.deckFlag(deckObj()); if (re || (f ? f.name : '') !== flagNow) renderList(); else markList(); renderDeck(); setPick(B.pick);
}
/* a card flies from where it was pressed to its place in the deck, then its number bounces */
function fly(from, no, ride) {
  const to = [...document.querySelectorAll(ride ? '#bdRide [data-no]' : '#bdMain .drowb')].find(e => e.dataset.no === no); if (!to) return; const badge = to.querySelector('.have');
  const bump = () => badge && badge.animate(K.M.frames(.4, 16, t => ({ transform: 'scale(' + (1 + .7 * (1 - K.M.spring(t, .6, 14))).toFixed(3) + ')' })), { duration: 400 });
  if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const a = from, b = to.getBoundingClientRect(); const g = document.createElement('div'); g.className = 'bd-fly'; g.innerHTML = thumb(no); const s = a.width; g.style.cssText = 'left:' + a.left + 'px;top:' + a.top + 'px;width:' + s + 'px;height:' + a.height + 'px;--w:' + s; $('#builder').appendChild(g);
  const dx = b.left - a.left, dy = b.top - a.top, k = b.width / a.width; g.animate(K.M.frames(.3, 18, t => { const u = K.M.easeOut(t / .3); return { transform: 'translate(' + (dx * u).toFixed(1) + 'px,' + (dy * u - 60 * Math.sin(u * Math.PI)).toFixed(1) + 'px) scale(' + (1 + (k - 1) * u).toFixed(3) + ')' }; }), { duration: 300 }).onfinish = () => { g.remove(); bump(); };
}
/* add from the library / the left card; `from` = where the picture starts */
function add(no, kind, from) {
  const r = row(no); if (!r) return; if (B.toRide && fitsRide(r)) kind = 'ride'; const before = JSON.stringify([B.ride, countOf(r)]); act(no, { dataset: { add: kind } });
  if (JSON.stringify([B.ride, countOf(r)]) === before) { status(countOf(r) >= r.lim ? U.dn(VG.card(no)) + ' ใส่ได้สูงสุด ' + r.lim + ' ใบ' : 'ใส่ใบนี้ไม่ได้', true); return; }
  if (kind === 'ride') B.toRide = false; fly(from, no, kind === 'ride');
}
/* ---- a sample opening hand from the deck as it is now ---- */
function hand(on) {
  const m = $('#bdHand'); if (!on) { m.hidden = true; return; } const L = [...B.main].flatMap(([no, n]) => Array(n).fill(no)); if (L.length < 5) return status('ต้องมีการ์ดในเมนเด็คอย่างน้อย 5 ใบก่อน', true);
  for (let i = 0; i < 5; i++) { const j = i + Math.floor(Math.random() * (L.length - i)); [L[i], L[j]] = [L[j], L[i]]; }
  $('#bdHandC').innerHTML = L.slice(0, 5).map(no => '<button type="button" class="dkc" data-card="' + esc(no) + '" aria-label="อ่านการ์ด ' + esc(VG.card(no).name) + '">' + thumb(no) + '</button>').join(''); m.hidden = false; U.Sfx.play('draw');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) [...$('#bdHandC').children].forEach((el, i) => el.animate(K.M.frames(.55, 22, t => { const u = K.M.spring(t, .74, 11); return { transform: 'translate(' + ((1 - u) * 700).toFixed(1) + 'px,' + ((1 - u) * -120).toFixed(1) + 'px) rotate(' + ((1 - u) * 24).toFixed(1) + 'deg)', opacity: K.clamp(t / .08) }; }), { duration: 550, delay: i * 70, fill: 'backwards' }));
}
function save() {
  const d = deckObj(); const r = VG.inspectDeck(d); U.My.save(d); B.existing = true; B.dirty = false; $('#bdDelete').hidden = false; U.S.decks[B.slot] = d.id; U.store.set('vg.decks', U.S.decks); Decks.sel = d.id;
  status('บันทึก "' + d.name + '" แล้ว' + (U.Net.ready ? ' เก็บกับบัญชีของคุณ' : '') + (r.playable ? '' : ' แต่ยังเล่นไม่ได้จนกว่าจะมีเกรด 0 ในไรด์เด็คและเมนเด็ค 20 ใบ'), !r.playable); return r.playable;
}
/* save, then straight into a fight against the bot with this deck */
function go() { if (!save()) return; const other = U.S.decks[1 - B.slot]; $('#builder').hidden = true; U.fightBot([B.id, VG.DECKS[other] ? other : 'TD01']); }
function act(no, el) {   // the changes themselves, one copy at a time
  const r = row(no); if (!r) return;
  if (el.dataset.add === 'main') return change(() => { if (copies(r.as || r.name) < r.lim) B.main.set(r.no, (B.main.get(r.no) || 0) + 1); });
  if (el.dataset.add === 'g') return change(() => { if (copies(r.as || r.name) < r.lim && gTotal() < 16) B.gz.set(r.no, (B.gz.get(r.no) || 0) + 1); });
  if (el.dataset.sub && isG(r)) return change(() => { const n = (B.gz.get(r.no) || 0) - 1; if (n > 0) B.gz.set(r.no, n); else B.gz.delete(r.no); });
  if (el.dataset.sub) return change(() => { const n = (B.main.get(r.no) || 0) - 1; if (n > 0) B.main.set(r.no, n); else B.main.delete(r.no); });
  if (el.dataset.add === 'ride') return change(() => {
    const c0 = VG.card(r.no), rx = VG.rideExtra(deckObj());
    const spot = r.t === 'U' && r.grade <= 3 && B.ride.some((x, i) => { const c = VG.card(x); return c.type === 'unit' && c.grade === r.grade && !(rx && rx.at === i); });   // the place of that grade is taken
    if (rx && r.t !== 'C' && !(c0 && c0.rideDeckOK) && rx.ok(c0) && (!rx.dup || spot)) { if (rx.at >= 0) B.ride.splice(rx.at, 1); B.ride.push(r.no); return; }   // the extra place: over trigger, buddy monster, Gacha Redora
    const rd = VG.card(r.no) && VG.card(r.no).rideDeckOK; B.ride = B.ride.filter(x => { const c = VG.card(x); return rd ? x !== r.no : r.t === 'C' ? c.type !== 'crest' : !(c.grade === r.grade && VG.rideSlot(c, { ride: B.ride })); });
    B.ride.push(r.no);
  });
}
function wire() {
  $('#bdWheel').innerHTML = K.wheel('sky', 236); for (const id of ['#bdSkB', '#bdRideB', '#bdMainB', '#bdListB', '#bdSheet', '#bdHandB']) $(id).insertAdjacentHTML('afterbegin', K.frame());
  const pg = $('#bdPg'); const cardOf = t => t.closest('#bdList .crow, #bdMain .drowb, #bdRide [data-no]');
  pg.addEventListener('pointerover', e => { const c = cardOf(e.target); if (c && !drag) setPick(c.dataset.no); }); pg.addEventListener('focusin', e => { const c = cardOf(e.target); if (c && e.target.matches(':focus-visible')) setPick(c.dataset.no); });
  pg.addEventListener('contextmenu', e => { const c = e.target.closest('[data-no], #bdBig, [data-card]'); if (!c) return; e.preventDefault(); readCard(c.dataset.no || c.dataset.card || B.pick); });
  $('#bdBig').addEventListener('click', () => B.pick && readCard(B.pick));
  $('#bdPick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.unride) return unride(b.dataset.unride); if (b.dataset.add) return add(B.pick, b.dataset.add, $('#bdBig').getBoundingClientRect()); act(B.pick, b); });
  $('#bdList').addEventListener('click', e => { const b = e.target.closest('button'); const rw = e.target.closest('.crow'); if (b && rw) add(rw.dataset.no, b.dataset.add, b.getBoundingClientRect()); });
  $('#bdList').addEventListener('scroll', e => { const L = e.currentTarget; if (L.dataset.more && L.scrollTop + L.clientHeight > L.scrollHeight - 500) { L.dataset.more = ''; const at = B.limit; B.limit += 60; const m = matches(), flag = VG.deckFlag(deckObj()); L.insertAdjacentHTML('beforeend', m.slice(at, B.limit).map(r => rowHTML(r, !!flag && !VG.worldOk(flag, r))).join('')); L.dataset.more = m.length > B.limit ? '1' : ''; markList(); } }, { passive: true });
  $('#bdMain').addEventListener('click', e => { const b = e.target.closest('.drowb'); if (b) { setPick(b.dataset.no); return act(b.dataset.no, b); } const h = e.target.closest('.dch'); if (h) setQuick(h.dataset.col); });
  const unride = no => change(() => { B.ride = B.ride.filter(x => x !== no); });
  $('#bdRide').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.unride) return unride(b.dataset.unride); if (b.dataset.rg) return forRide(+b.dataset.rg); if (b.dataset.rx) return forRide(null); if (b.dataset.crest && defaultCrest().length) change(() => { B.ride = B.ride.filter(x => VG.card(x).type !== 'crest').concat(defaultCrest()); }); });
  let t = null; const again = () => { B.limit = 60; chips(); renderList(true); };
  $('#bdQ').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { B.q = e.target.value; B.limit = 60; renderList(true); }, 90); });
  $('#bdNation').addEventListener('change', e => { B.nation = e.target.value; again(); }); $('#bdNat').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { B.nation = b.dataset.v; $('#bdNation').value = B.nation; again(); } });
  $('#bdAuto').addEventListener('change', e => { B.auto = e.target.checked; again(); });
  for (const id of ['#bdGrade', '#bdType']) $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) setQuick(b.dataset.v); });
  $('#bdIcon').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { B.icon = B.icon === b.dataset.v ? 'all' : b.dataset.v; again(); } });
  $('#bdFilter').addEventListener('click', () => sheet($('#bdSheet').hidden)); $('#bdSheetX').addEventListener('click', () => sheet(false)); $('#bdReset').addEventListener('click', () => { Object.assign(B, { nation: '', icon: 'all', auto: false, grade: 'all', type: 'all', toRide: false }); $('#bdNation').value = ''; $('#bdAuto').checked = false; again(); renderDeck(); });
  $('#bdName').addEventListener('input', () => { B.dirty = true; fitName(); });
  $('#bdChecks').addEventListener('click', () => { const T = B.todo; if (!T) return; if (T.ride != null) return forRide(T.ride); if (T.rx) return forRide(null); if (T.q) { B.grade = 'all'; B.type = 'all'; setQuick(T.q === 'all' ? 'none' : T.q); if (T.q === 'all') { B.grade = 'all'; B.type = 'all'; again(); renderDeck(); } } });
  $('#bdSave').addEventListener('click', save); $('#bdGo').addEventListener('click', go); $('#bdTry').addEventListener('click', () => hand(true));
  $('#bdHand').addEventListener('click', e => { const c = e.target.closest('[data-card]'); if (c) return readCard(c.dataset.card); if (e.target.closest('#bdHandNew')) return hand(true); if (e.target.id === 'bdHand' || e.target.closest('#bdHandX')) hand(false); });
  $('#bdBack').addEventListener('click', () => { if (B.dirty && !B.armBack) { B.armBack = true; return status('ยังไม่ได้บันทึก กด "กลับ" อีกครั้งเพื่อทิ้งการแก้ไข หรือกด "บันทึก"', true); } close(); });
  $('#bdDelete').addEventListener('click', () => { if (!B.armDel) { B.armDel = true; $('#bdDelete').textContent = 'กดอีกครั้งเพื่อลบ'; return; } U.My.remove(B.id); close(); });
  pg.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail > 0 && document.activeElement === b) b.blur(); });   // pressed with the mouse: the keys below work again
  document.addEventListener('keydown', key);
  // a card can also be dragged: from the library into the deck or the ride row, out of the deck to take it away
  let drag = null, held = null;
  pg.addEventListener('pointerdown', e => { if (e.button) return; const c = cardOf(e.target); held = c ? { c, no: c.dataset.no, x: e.clientX, y: e.clientY, from: c.closest('#bdList') ? 'list' : c.closest('#bdRide') ? 'ride' : 'main' } : null; });
  window.addEventListener('pointermove', e => {
    if (!held || $('#builder').hidden) return; if (!drag) { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 9) return; const r = held.c.querySelector('.cth').getBoundingClientRect(); drag = document.createElement('div'); drag.className = 'bd-fly drag'; drag.innerHTML = thumb(held.no); drag.style.cssText = 'left:0;top:0;width:' + r.width + 'px;height:' + r.height + 'px;--w:' + r.width; drag.ox = e.clientX - r.left; drag.oy = e.clientY - r.top; $('#builder').appendChild(drag); $('#builder').classList.add('dragging'); }
    drag.style.transform = 'translate(' + (e.clientX - drag.ox) + 'px,' + (e.clientY - drag.oy) + 'px) scale(1.06)'; const o = document.elementFromPoint(e.clientX, e.clientY); $('#bdRideB').classList.toggle('on', !!(o && o.closest('#bdRideB'))); $('#bdMainB').classList.toggle('on', !!(o && o.closest('#bdMainB')));
  });
  const drop = e => {
    const h = held, g = drag; held = null; if (!g) return; const box = g.getBoundingClientRect(); g.remove(); $('#builder').classList.remove('dragging'); $('#bdRideB').classList.remove('on'); $('#bdMainB').classList.remove('on'); setTimeout(() => { drag = null; }, 0); if (e.type !== 'pointerup') return;
    const o = document.elementFromPoint(e.clientX, e.clientY), ride = o && o.closest('#bdRideB'), main = o && o.closest('#bdMainB'); const r = row(h.no);
    if (h.from === 'list') { if (ride && fitsRide(r)) add(h.no, 'ride', box); else if (main || ride) add(h.no, where(r), box); }
    else if (h.from === 'main') { if (ride && fitsRide(r)) change(() => { const n = B.main.get(h.no) - 1; if (n > 0) B.main.set(h.no, n); else B.main.delete(h.no); }), act(h.no, { dataset: { add: 'ride' } }); else if (!main) act(h.no, { dataset: { sub: '1' } }); }
    else if (!ride) { unride(h.no); if (main && canMain(r)) act(h.no, { dataset: { add: where(r) } }); }
  };
  window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop); pg.addEventListener('dragstart', e => e.preventDefault());
  pg.addEventListener('click', e => { if (drag) { e.stopPropagation(); e.preventDefault(); } }, true);
}
function key(e) {
  if ($('#builder').hidden || !$('#cardwin').hidden || !$('#picker').hidden) return; const t = document.activeElement, typing = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && t.type !== 'checkbox';
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); return save(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { e.preventDefault(); if (!$('#bdHand').hidden) return hand(false); if (!$('#bdSheet').hidden) return sheet(false); if (typing) { if (t.id === 'bdQ' && t.value) { t.value = B.q = ''; renderList(true); } return t.blur(); } return $('#bdBack').click(); }
  if (typing) { if (e.key === 'Enter') { e.preventDefault(); t.blur(); } return; }
  if (e.code === 'KeyT') { e.preventDefault(); return hand(true); } if (!$('#bdHand').hidden) return;
  if (e.key === 'Enter') { if (t && t.tagName === 'BUTTON') return; e.preventDefault(); return go(); }
  if (e.code === 'KeyV' && B.pick) { e.preventDefault(); return readCard(B.pick); }
  if (e.key === '/' ) { e.preventDefault(); return $('#bdQ').focus(); }
}
/* ---- my decks: every deck in one list, the picked one laid out on the right; also the page where a deck is chosen for a side ---- */
const Decks = {
  q: '', sel: null, armDel: null, side: 0, title: '', drawn: null,
  /* o.side = the side the picked deck is for (0 / 1), o.title = what is being chosen; without o the page comes back as it was (from the editor) */
  open(o) {
    if (o || !this.sel) { this.side = (o && o.side) || 0; this.title = (o && o.title) || 'เด็คของฉัน'; this.sel = U.S.decks[this.side]; this.q = ''; $('#dkQ').value = ''; }
    $('#lobby').hidden = true; $('#builder').hidden = true; $('#mydecks').hidden = false; this.armDel = null; this.drawn = null; this.status('');
    $('#dkPg').style.backgroundImage = 'url("' + K.art('bg/decks') + '")'; $('#dkHead').innerHTML = U.headSVG(this.title, '#b87a10'); $('#dkTitle').textContent = this.title;
    this.render(); const r = document.querySelector('#mydecks .dkl[aria-current]'); if (r) { r.focus({ preventScroll: true }); this.into(r); }
  },
  close() { $('#mydecks').hidden = true; $('#lobby').hidden = false; U.renderLobby(); const b = document.querySelector('#lobby[data-page="home"] .wi.on'); if (b) b.focus({ preventScroll: true }); },
  mine() { return Object.values(VG.DECKS).filter(d => d.custom).sort((a, b) => (b.t || 0) - (a.t || 0)); },
  built() { return Object.values(VG.DECKS).filter(d => !d.custom); },
  found(L) { const q = this.q.trim().toLowerCase(); return q ? L.filter(d => d.name.toLowerCase().includes(q) || (VG.deckNation(d) || '').toLowerCase().includes(q)) : L; },
  list() { return this.found(this.mine()).concat(this.found(this.built())); },
  into(r) { const L = $('#dkList'); const y = r.offsetTop, h = r.offsetHeight; if (y - 10 < L.scrollTop) L.scrollTop = y - 10; else if (y + h + 14 > L.scrollTop + L.clientHeight) L.scrollTop = y + h + 14 - L.clientHeight; },
  tile(d) {
    const on = d.id === this.sel; const no = U.topVanguard(d.id); const use = U.S.decks[this.side] === d.id;
    return '<button type="button" class="pl6 dkl' + (on ? ' on' : '') + '" data-id="' + esc(d.id) + '"' + (on ? ' aria-current="true"' : '') + '><span class="dkl-f" aria-hidden="true" data-th="' + esc(no || '') + '">' + (no ? U.staticCard(no, true) : '') + '</span>'
      + '<span class="dkl-t"><b>' + esc(d.name) + '</b><small>' + esc(VG.deckNation(d) || 'หลายเนชั่น') + (use ? '<i>ใช้อยู่</i>' : '') + '</small></span></button>';
  },
  render() {
    const n = this.mine().length + this.built().length; const L = this.list(); if (!VG.DECKS[this.sel]) this.sel = U.S.decks[this.side]; if (this.q && L.length && !L.some(d => d.id === this.sel)) this.sel = L[0].id;
    $('#dkQ').hidden = n <= 8 && !this.q; $('#dkCount').textContent = n + ' เด็ค'; const top = $('#dkList').scrollTop;
    $('#dkGrid').innerHTML = this.found(this.mine()).map(d => this.tile(d)).join(''); $('#dkBuilt').innerHTML = this.found(this.built()).map(d => this.tile(d)).join('');
    $('#dkNone').hidden = !!L.length; $('#dkList').scrollTop = top; this.detail();
  },
  pick(id, focus) {
    if (!VG.DECKS[id]) return; const was = this.sel; this.sel = id; if (this.armDel !== id) this.armDel = null; if (was !== id) { U.Sfx.hover(); this.status(''); this.render(); }
    const r = [...document.querySelectorAll('#mydecks .dkl')].find(x => x.dataset.id === id); if (r) { this.into(r); if (focus) r.focus({ preventScroll: true }); }
  },
  /* the picked deck: ride cards, vanguard on its wheel, name, how many cards of each grade, whether it passes the rules */
  detail() {
    const d = VG.DECKS[this.sel]; if (!d) return; const topNo = U.topVanguard(d.id); const fresh = this.drawn !== d.id; this.drawn = d.id; const M = K.M;
    const { step, more } = U.rideParts(d.id); const ride = d.ride.filter(no => VG.card(no));
    const card = (no, x, y, w, cls) => '<button type="button" class="dkc ' + (cls || '') + '" data-card="' + esc(no) + '" data-th="' + esc(no) + '" aria-label="อ่านการ์ด ' + esc(VG.card(no).name) + '" style="left:' + x + 'px;top:' + y + 'px;--w:' + w + '">' + U.staticCard(no, true) + '</button>';
    $('#dkRide').innerHTML = [0, 1, 2].map(g => step[g] ? card(step[g], 560 + g * 158, [360, 340, 320][g], [130, 142, 154][g]) : '').join('') + more.map((no, i) => card(no, 560 + i * 112, 176, 92, VG.card(no).type === 'crest' ? 'ls' : '')).join('');
    $('#dkTop').innerHTML = topNo ? card(topNo, 0, 0, 284, 'big') : '';
    $('#dkName').textContent = d.name; U.fitText($('#dkName'), 62, 30);
    const cnt = [0, 0, 0, 0, 0]; let ord = 0; for (const e of d.main) { const c = VG.card(e.no); if (!c) continue; if (c.type === 'order') ord += e.n; else cnt[Math.min(4, c.grade || 0)] += e.n; }
    const gz = (d.g || []).reduce((a, e) => a + (e.n || 1), 0);
    $('#dkCnt').innerHTML = cnt.map((n, g) => [n, 'G' + g + (g === 4 ? '+' : '')]).filter((x, g) => g < 4 || x[0]).concat([[ord, 'ออเดอร์']], gz ? [[gz, 'G โซน']] : []).map(x => '<span><b>' + x[0] + '</b>' + x[1] + '</span>').join('');
    const r = VG.inspectDeck(d); const cards = [...ride, ...d.main.flatMap(e => Array(e.n).fill(e.no))]; const auto = cards.filter(no => { const c = VG.card(no); return c && c.auto; }).length;
    $('#dkInfo').innerHTML = (r.errors.length ? '<b class="warn">' + esc(r.errors[0]) + (r.errors.length > 1 ? ' และอีก ' + (r.errors.length - 1) + ' ข้อ' : '') + '</b>' : '<b class="ok">ผ่านกติกา</b>') + '<span>สกิลออโต้ ' + (cards.length ? Math.round(auto * 100 / cards.length) : 0) + '%</span>' + (d.t ? '<span>แก้ล่าสุด ' + esc(new Date(d.t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })) + '</span>' : '');
    const act = (a, t, k, cls) => '<button type="button" class="tx6' + (cls || '') + '" data-dk="' + a + '">' + t + K.key(k) + '</button>';
    $('#dkActs').innerHTML = act('edit', d.custom ? 'แก้เด็ค' : 'คัดลอกไปแก้', 'F') + act('copy', 'คัดลอก', 'C') + act('view', 'ดูการ์ด', 'V') + (d.custom ? act('del', this.armDel === d.id ? 'กดอีกครั้งเพื่อลบ' : 'ลบ', 'Del', this.armDel === d.id ? ' warn' : '') : '');
    if (!fresh || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const slide = (el, dist, t0) => el && el.animate(M.frames(.6, 24, t => ({ translate: ((1 - M.spring(t, .72, 11)) * dist).toFixed(1) + 'px 0', opacity: K.clamp(t / .1) })), { duration: 600, delay: t0, fill: 'backwards' });
    slide($('#dkTop').firstChild, 220, 0); [...$('#dkRide').children].forEach((el, i) => slide(el, 90, 30 + i * 35)); slide($('#dkName'), 60, 0);
  },
  status(t) { $('#dkStatus').textContent = t || ''; },
  act(id, a) {
    const d = VG.DECKS[id]; if (!d) return;
    if (a !== 'del') this.armDel = null;
    if (a === 'edit') return open(id, this.side, 'decks');
    if (a === 'view') return U.deckViewer(id);
    if (a === 'use') { U.S.decks[this.side] = id; U.store.set('vg.decks', U.S.decks); U.Sfx.pick(); return this.close(); }
    if (a === 'copy') return this.copy(d);
    if (a === 'del' && d.custom) { if (this.armDel !== id) { this.armDel = id; return this.detail(); } this.armDel = null; const L = this.list(), i = L.findIndex(x => x.id === id); U.My.remove(id); for (let k = 0; k < 2; k++) if (U.S.decks[k] === id) U.S.decks[k] = k ? 'TD01' : '1MCW2'; U.store.set('vg.decks', U.S.decks); this.sel = (L[i + 1] || L[i - 1] || {}).id || U.S.decks[this.side]; this.render(); this.status('ลบ "' + d.name + '" แล้ว'); }
  },
  copy(d) { const n = { id: 'my' + Date.now().toString(36), name: (d.name + (d.custom ? ' (สำเนา)' : ' (ของฉัน)')).slice(0, 40), ride: d.ride.map(VG.canon), main: d.main.map(e => ({ no: VG.canon(e.no), n: e.n })), g: (d.g || []).map(e => ({ no: VG.canon(e.no), n: e.n || 1 })) }; U.My.save(n); this.sel = n.id; this.render(); $('#dkList').scrollTop = 0; this.status('สร้าง "' + n.name + '" แล้ว'); },
  key(e) {
    if ($('#mydecks').hidden || !$('#picker').hidden || !$('#cardwin').hidden || e.ctrlKey || e.metaKey || e.altKey) return; const t = document.activeElement; const typing = t && t.id === 'dkQ';
    if (e.key === 'Escape') { e.preventDefault(); if (typing && this.q) { this.q = t.value = ''; return this.render(); } return this.close(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const L = this.list(), i = L.findIndex(d => d.id === this.sel); const d = L[Math.max(0, Math.min(L.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; return d && this.pick(d.id, !typing); }
    if (e.key === 'Enter' && (typing || !t || t === document.body || t.classList.contains('dkl'))) { e.preventDefault(); return this.act(this.sel, 'use'); }
    if (typing) return; const k = { KeyF: 'edit', KeyC: 'copy', KeyV: 'view', Delete: 'del' }[e.code];
    if (k && !e.repeat) { e.preventDefault(); return this.act(this.sel, k); } if (e.code === 'KeyN') { e.preventDefault(); $('#dkNew').click(); }
  },
  refresh() { if ($('#mydecks').hidden) return; for (const el of document.querySelectorAll('#mydecks [data-th]')) if (el.dataset.th && !el.querySelector('.has-img') && U.imgFor(VG.card(el.dataset.th))) el.innerHTML = U.staticCard(el.dataset.th, true); },
  wire() {
    $('#dkWheel').innerHTML = K.wheel('gold', 290);
    $('#dkBack').addEventListener('click', () => this.close());
    $('#dkNew').addEventListener('click', () => open(null, this.side, 'decks'));
    $('#dkUse').addEventListener('click', () => this.act(this.sel, 'use'));
    $('#dkQ').addEventListener('input', e => { this.q = e.target.value; this.render(); });
    $('#dkList').addEventListener('click', e => { const b = e.target.closest('.dkl'); if (b) this.pick(b.dataset.id, true); });
    $('#dkList').addEventListener('dblclick', e => { const b = e.target.closest('.dkl'); if (b) this.act(b.dataset.id, 'use'); });
    $('#dkActs').addEventListener('click', e => { const b = e.target.closest('[data-dk]'); if (b) this.act(this.sel, b.dataset.dk); });
    $('#dkPg').addEventListener('click', e => { const b = e.target.closest('[data-card]'); if (b) U.openCard(b.dataset.card); });
    document.addEventListener('keydown', e => this.key(e));
  },
};
wire(); Decks.wire();
window.VGBuilder = { open, close, B, refreshThumbs, Decks };
})();
