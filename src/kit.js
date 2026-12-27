/* The game's drawn parts: patterns, plates, icons, lettering, and the motion curves. Everything here is drawn for this game; no pictures, logos or type from the card game's publisher.
   Pictures (backgrounds, field, card back) come from window.VG_ART, which build.mjs fills from src/art. */
(function () {
'use strict';
const rnd = n => { let a = n * 7919 + 13; return () => (a = a * 16807 % 2147483647) / 2147483647; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/* ---------- pictures: base64 → one object URL each, made when first asked for ---------- */
const ART = window.VG_ART || {}; const urls = {};
function art(name) {
  if (urls[name]) return urls[name]; const d = ART[name]; if (!d) return '';
  const bin = atob(d); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  ART[name] = null; return (urls[name] = URL.createObjectURL(new Blob([u8], { type: 'image/webp' })));
}
/* a drawing used as a picture: the browser paints it once, and moving it afterwards costs nothing */
const simgs = {};
function simg(key, box, make) { if (!simgs[key]) simgs[key] = URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '">' + make() + '</svg>'], { type: 'image/svg+xml' })); return simgs[key]; }

/* ---------- colours ---------- */
/* thin-line wheel colours: line gradient, glow, blade fill */
const PL = {
  sky: [['#eaf7ff', '#9ad8ff', '#5cb4ff', '#c4e8ff'], '#4aa4ff', '#12305e'], gold: [['#fffaf0', '#ffeec2', '#f6d692', '#fff6dc'], '#ffdf9a', '#4a3a1c'],
  amber: [['#fff6d8', '#ffdf7a', '#ffb92e', '#fff0b4'], '#ffb52e', '#4a3206'], coral: [['#fff0ea', '#ffb9a6', '#ff7a62', '#ffd2c4'], '#ff6a50', '#4a1610'],
  lav: [['#f8f2ff', '#d9c2ff', '#ad86ff', '#ece0ff'], '#a07aff', '#2a1a56'], mint: [['#f0fff8', '#b2f5d2', '#66dca2', '#d2fbe6'], '#4ed89a', '#0c3a28'],
  aqua: [['#effffd', '#a8f0ea', '#52cfd0', '#ccf8f4'], '#40c8cc', '#0a3a40'], pink: [['#fff2fa', '#ffbfe2', '#ff80c4', '#ffdcef'], '#ff70bc', '#4a1236'], silver: [['#ffffff', '#d5dde8', '#a3b0c2', '#eef2f7'], '#a8b8cc', '#28303c'],
};
/* field colours: ground, rear-guard ring (near side), traces, name shown */
const FIELD = {
  green: { g: '#020604', r: '#ff8f98', far: '#ff7a5a', l: '#e08be0', n: 'เขียว' }, blue: { g: '#02040b', r: '#7ab8ff', far: '#ff7a5a', l: '#7fd0ff', n: 'น้ำเงิน' },
  red: { g: '#080203', r: '#ff8a7a', far: '#ff7a5a', l: '#ffb07a', n: 'แดง' }, gold: { g: '#070502', r: '#ffd06a', far: '#ff7a5a', l: '#fff0b0', n: 'ทอง' },
  purple: { g: '#050208', r: '#c79bff', far: '#ff7a5a', l: '#8fe0ff', n: 'ม่วง' }, orange: { g: '#020607', r: '#ff9c5a', far: '#ff7a5a', l: '#ffb070', n: 'ส้ม' },
  white: { g: '#aeb6c2', r: '#2c3442', far: '#3a4454', l: '#3a4454', n: 'ขาวดำ' }, pink: { g: '#d79ab4', r: '#c2447a', far: '#b03a70', l: '#b03a70', n: 'ชมพู' },
};
/* the light that runs over the field's honeycomb */
const FIELD_LIGHT = { green: '#4dff8e', blue: '#4ab0ff', red: '#ff5a3c', gold: '#ffc640', purple: '#b070ff', orange: '#ff9440', white: '#ffffff', pink: '#ffffff' };
const NATION_FIELD = { 'Dragon Empire': 'red', 'Dark States': 'purple', 'Brandt Gate': 'blue', 'Keter Sanctuary': 'gold', 'Stoicheia': 'green', 'Lyrical Monasterio': 'pink' };

/* ---------- shapes ---------- */
const seg = (r1, r0, a0, a1) => { const q = (r, a) => (r * Math.cos(a * Math.PI / 180)).toFixed(1) + ' ' + (r * Math.sin(a * Math.PI / 180)).toFixed(1), b = a1 - a0 > 180 ? 1 : 0; return 'M' + q(r1, a0) + 'A' + r1 + ' ' + r1 + ' 0 ' + b + ' 1 ' + q(r1, a1) + 'L' + q(r0, a1) + 'A' + r0 + ' ' + r0 + ' 0 ' + b + ' 0 ' + q(r0, a0) + 'Z'; };
const hex = (x, y, r) => { let d = ''; for (let i = 0; i < 6; i++) { const a = (60 * i + 30) * Math.PI / 180; d += (i ? 'L' : 'M') + (x + r * Math.cos(a)).toFixed(1) + ' ' + (y + r * Math.sin(a)).toFixed(1); } return d + 'Z'; };
/* the thin-line wheel, in three layers that turn at their own pace */
function wheelLayer(n, bf) {
  const R = 100, c = 'url(#w)', w = .78, q = rnd(41); const pl = (r, A) => (r * Math.cos(A * Math.PI / 180)).toFixed(2) + ' ' + (r * Math.sin(A * Math.PI / 180)).toFixed(2);
  const st = (d, s, o) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (s || w).toFixed(2) + '" stroke-linejoin="round" stroke-linecap="round" opacity="' + (o || 1) + '"/>';
  const ar = (r, x, y) => 'M' + pl(r, x) + 'A' + r + ' ' + r + ' 0 ' + (y - x > 180 ? 1 : 0) + ' 1 ' + pl(r, y);
  let o = '', t = '', p = '', b = '', inn = '';
  for (let i = 0; i < 10; i++) {
    const A = i * 36, s = [0, 5, 2, 7, 3][i % 5]; o += st(ar(R * .8, A + 2, A + 31)) + st(ar(R * .775, A + 2 + s, A + 27 + s));
    const x = A + 3 + s, L = 9 + q() * 7; o += st(seg(R * .985, R * .9, x, x + L)) + st(ar(R * .94, x, x + L * .7), w * .8) + st('M' + pl(R * .985, x + L * .42) + 'L' + pl(R * .8, x + L * .42));
    o += st(seg(R * .885, R * .855, x + L + 2, x + L + 9)) + st(seg(R * .75, R * .665, x + 4, x + 15)) + st('M' + pl(R * .75, x + 7) + 'L' + pl(R * .665, x + 7) + 'M' + pl(R * .75, x + 8.6) + 'L' + pl(R * .665, x + 8.6), w * .8);
    if (i % 2) o += '<path d="' + seg(R, R * .965, x + L + 4, x + L + 15) + '" fill="' + c + '"/>' + st('M' + pl(R * .965, x + L + 6) + 'L' + pl(R * .8, x + L + 6)); else o += st('M' + pl(R * .8, x + 22) + 'L' + pl(R * .95, x + 22) + 'M' + pl(R * .93, x + 18) + 'L' + pl(R * .95, x + 22));
    if (i % 2 === 0) o += st('M' + pl(R * .66, x + 18) + 'L' + pl(R * 1.045, x + 18), w * .8, .75);
  }
  for (let i = 0; i < 60; i++) if (i % 15 > 1) t += '<path d="' + seg(R * .622, R * .575, i * 6, i * 6 + 3.5) + '" fill="' + c + '"/>';
  for (let i = 0; i < 24; i++) { const A = i * 15 + 2, m = R * (.43 + .05 * q()), e = (q() < .5 ? -1 : 1) * 4.5; for (let j = 0; j < 2; j++) { const z = A + j * 2.6, P = pl(R * (.5 + .025 * j), z + e).split(' '); p += st('M' + pl(R * .375, z) + 'L' + pl(m, z) + 'L' + pl(m + R * .035, z + e) + 'L' + P.join(' '), w * .75) + '<circle cx="' + P[0] + '" cy="' + P[1] + '" r="' + w * 1.5 + '" fill="' + c + '"/>'; } }
  for (let i = 0; i < 8; i++) { const l = i % 2 === 0, r0 = R * (l ? .2 : .29), r1 = R * (l ? .735 : .56), h = R * (l ? .05 : .034), m = R * (l ? .36 : .38); b += '<g transform="rotate(' + i * 45 + ')"><path d="M0 ' + -r1 + 'L' + h + ' ' + -m + 'L0 ' + -r0 + 'L' + -h + ' ' + -m + 'Z" fill="' + bf + '" fill-opacity=".62" stroke="' + c + '" stroke-width="' + w * 1.7 + '" stroke-linejoin="round"/><path d="M0 ' + -(r1 - R * .09) + 'L0 ' + -(r0 + R * .035) + '" stroke="' + c + '" stroke-width="' + w * .8 + '"/>' + (l ? '<path d="M' + -h * 1.9 + ' ' + -m + 'H' + h * 1.9 + '" stroke="' + c + '" stroke-width="' + w * 1.7 + '"/>' : '') + '</g>'; }
  for (let i = 0; i < 3; i++) inn += '<path d="' + seg(R * .165, R * .14, i * 120 + 8, i * 120 + 100) + '" fill="' + c + '"/>';
  const ring = (r, s) => '<circle r="' + r * R + '" fill="none" stroke="' + c + '" stroke-width="' + s + '"/>';
  return [o, t + ring(.55, w * 3.4) + p + ring(.355, w * 5) + ring(.325, w), b + ring(.19, w * 1.5) + inn + '<path d="' + hex(0, 0, R * .075) + '" fill="' + c + '" fill-opacity=".25" stroke="' + c + '" stroke-width="' + w * 1.4 + '"/>'][n];
}
/* o.still = no slow turning */
function wheel(color, size, o) {
  o = o || {}; const P = PL[color] || PL.sky; let h = '';
  for (let n = 0; n < 3; n++) h += '<img alt="" draggable="false" class="wl wl' + n + '" src="' + simg('w' + color + n, '-106 -106 212 212', () => '<defs><linearGradient id="w" gradientUnits="userSpaceOnUse" x1="-70" y1="-100" x2="70" y2="100">' + P[0].map((x, i) => '<stop offset="' + i / 3 + '" stop-color="' + x + '"/>').join('') + '</linearGradient></defs>'
    + (n ? '' : '<circle r="87" fill="none" stroke="' + P[1] + '" stroke-width="24" opacity=".07"/><circle r="46" fill="none" stroke="' + P[1] + '" stroke-width="20" opacity=".13"/>') + wheelLayer(n, P[2])) + '">';
  return '<div class="wheel' + (o.still ? ' still' : '') + ' ' + (o.cls || '') + '" aria-hidden="true" style="--ws:' + (size * 1.06).toFixed(1) + 'px;--wg:' + P[1] + ';' + (o.st || '') + '">' + h + '</div>';
}
/* the loose outer pieces of a circle on the field, as their own picture so they can turn */
function circleRing(color, R) {
  return simg('cr' + color + R, (-R) + ' ' + (-R) + ' ' + R * 2 + ' ' + R * 2, () => { const q = rnd(R | 0); let g = ''; [[1, .885, 16], [.875, .79, 13], [.965, .84, 9]].forEach(([p, z, n], L) => { for (let i = 0; i < n; i++) { if (q() < .2) continue; const a = i * 360 / n + L * 9, e = 360 / n * (.45 + q() * .42), d = q() * .03; g += '<path d="' + seg(R * (p - d), R * (z + d * .5), a, a + e) + '" fill="' + color + '" fill-opacity="' + (L === 2 ? .16 : .3) + '" stroke="' + (L === 2 ? '#fff' : color) + '" stroke-opacity="' + (L === 2 ? .6 : .95) + '" stroke-width="1.5"/>'; } }); return g; });
}

/* ---------- effects drawn in lines ---------- */
const FX = {
  ring(R, c, sd, a) {
    const r = rnd((sd || 1) * 31 + 5); a = a || 0; let g = '';
    [[1, .93, 9, 1], [.905, .885, 60, -1], [.86, .76, 6, -.6], [.735, .715, 90, 1.4], [.68, .62, 4, 1.8], [.59, .575, 36, -2]].forEach(([p, q, n, v], L) => {
      const w = 360 / n, gp = n > 20 ? w * .28 : 2.4; let d = ''; for (let i = 0; i < n; i++) { if (n < 20 && r() < .16) continue; const j = n < 20 && r() < .5 ? .03 : 0; d += seg(R * (p - j), R * q, i * w + gp, (i + 1) * w - gp); }
      g += '<g transform="rotate(' + (a * v + L * 17).toFixed(2) + ')"><path d="' + d + '" fill="' + (L % 2 ? '#fff' : c) + '" fill-opacity="' + (L === 0 || L === 4 ? .9 : L === 2 ? .42 : .8) + '"/>' + (n < 20 ? '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="' + Math.max(1, R / 160) + '" opacity=".8"/>' : '') + '</g>';
    });
    for (let i = 0; i < 4; i++) g += '<path d="M0 ' + -R * 1.1 + 'L' + R * .05 + ' ' + -R * .98 + 'H' + -R * .05 + 'Z" fill="#fff" transform="rotate(' + (i * 90 + 45 - a * .5) + ')"/>';
    return g;
  },
  spike(R, c, n) { let d = ''; n = n || 34; for (let i = 0; i < n; i++) { const a = i * 360 / n * Math.PI / 180, L = R * (1.12 + (i * 37 % 11) / 26), w = .035; d += 'M' + (Math.cos(a - w) * R * .9).toFixed(1) + ' ' + (Math.sin(a - w) * R * .9).toFixed(1) + 'L' + (Math.cos(a) * L).toFixed(1) + ' ' + (Math.sin(a) * L).toFixed(1) + 'L' + (Math.cos(a + w) * R * .9).toFixed(1) + ' ' + (Math.sin(a + w) * R * .9).toFixed(1) + 'Z'; } return '<path d="' + d + '" fill="' + c + '"/>'; },
  chev(y, w, op) { const p = k => 'M' + -w * k + ' ' + (y + w * .5) + 'L0 ' + (y + w * .5 - w * k * .62) + 'L' + w * k + ' ' + (y + w * .5); return '<g opacity="' + op + '"><path d="' + p(1) + 'V' + (y + w * .92) + 'L0 ' + (y + w * .3) + 'L' + -w + ' ' + (y + w * .92) + 'Z" fill="url(#or2)" stroke="#3a1a00" stroke-width="2.5"/><path d="M' + (-w + 7) + ' ' + (y + w * .66) + 'L0 ' + (y + w * .04) + 'L' + (w - 7) + ' ' + (y + w * .66) + '" fill="none" stroke="#fff0a0" stroke-width="4"/></g>'; },
  /* the bundle of lines from the attacker to its target: `len` long, pointing up from (0,0) */
  bundle(len) { let h = ''; const k = len / 344; for (let i = -3; i <= 3; i++) { const Y = v => (-(706 - v) * k).toFixed(1); h += '<path d="M' + i * 20 + ' ' + Y(640) + 'V' + Y(600 - Math.abs(i) * 9) + 'L' + i * 10 + ' ' + Y(572 - Math.abs(i) * 4) + 'V' + Y(500 + Math.abs(i) * 6) + 'L' + i * 17 + ' ' + Y(476) + 'V' + Y(440) + '" fill="none" stroke="' + (i % 2 ? '#fff' : '#ff8ad0') + '" stroke-width="' + (i ? 3 : 5) + '"/>'; } return h; },
};

/* ---------- lettering ---------- */
const FF = { p: 'DL', l: 'LB', c: 'CK', h: 'PH, MT', t: 'TN', m: 'MT' };
/* text with a thick black edge; o.f font · c fill · k edge · w edge width · a anchor · i:0 upright */
const TT = (x, y, s, t, o) => { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-family="' + FF[o.f || 'l'] + '" font-size="' + s + '" font-weight="' + (o.b || (o.f === 'h' ? 800 : o.f === 'm' ? 500 : 700)) + '"' + (o.i === 0 ? '' : ' font-style="italic"') + ' text-anchor="' + (o.a || 'start') + '" fill="' + (o.c || '#fff') + '" stroke="' + (o.k || '#000') + '" stroke-width="' + (o.w == null ? s * .16 : o.w) + '" stroke-linejoin="round" paint-order="stroke"' + (o.sp != null ? ' letter-spacing="' + o.sp + '"' : '') + (o.len ? ' textLength="' + o.len + '" lengthAdjust="spacingAndGlyphs"' : '') + '>' + t + '</text>'; };
const sv = (h, st, cls) => '<svg class="sv ' + (cls || '') + '" style="' + (st || '') + '" width="10" height="10" aria-hidden="true">' + h + '</svg>';
/* gradients every drawing on the page may use; put once at the top of the document */
const stops = a => a.map(([o, c]) => '<stop offset="' + o + '" stop-color="' + c + '"/>').join('');
const lin = (id, a, xy) => '<linearGradient id="' + id + '" ' + (xy || 'x1="0" y1="0" x2="0" y2="1"') + '>' + stops(a) + '</linearGradient>';
const DEFS = '<svg id="kitDefs" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>'
  + lin('gd2', [[0, '#fff3a0'], [.45, '#f2c21c'], [1, '#9a6a08']], 'x1="0" y1="0" x2="1" y2="1"') + lin('ivo', [[0, '#fff'], [1, '#b9bcc2']]) + lin('or2', [[0, '#ffb52a'], [1, '#ff7a0a']])
  + lin('sil', [[.3, '#fff'], [.62, '#d4d7dc'], [.85, '#8e949d']]) + lin('yl2', [[.25, '#fffde0'], [.9, '#ffe92a']]) + lin('yel', [[.25, '#fff9b0'], [.55, '#ffe838'], [.9, '#c99a10']])
  + '<radialGradient id="orb">' + stops([[0, '#fff'], [.16, '#fff2c8'], [.24, '#e8761a'], [.62, '#c8500c'], [.8, '#ff9a3c'], [.92, '#fff0c0'], [1, '#ffb050']]) + '</radialGradient>'
  + '<radialGradient id="sol" cx=".4" cy=".4">' + stops([[0, '#fff'], [.4, '#ffc9a0'], [1, '#e8261a']]) + '</radialGradient>'
  + '<linearGradient id="gm" x1="0" y1="0" x2="1" y2="1">' + stops([[0, '#fff'], [.45, '#cfd9ee'], [.55, '#8fa0c4'], [1, '#fff']]) + '</linearGradient>'
  + '</defs></svg>';

/* ---------- icons (pieces to put inside an svg) ---------- */
const I = {
  sword: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s / 24 + ')" stroke-linejoin="round"><path d="M1.500 1L9.500 2.500C9.200 4.600 10 6 11.500 7.500L18.500 14L14 18.500L7 12C3.500 9 1.500 6 1.500 1ZM20.800 9.500L22.600 12.800L18.800 15.600L23.600 20.400L20.600 23.400L15.800 18.600L13 22.600L9.600 20.900L13.500 17.500L17.600 13.400Z" fill="#000" stroke="#000" stroke-width="3.600"/><path d="M1.500 1L9.500 2.500C9.200 4.600 10 6 11.500 7.500L18.500 14L14 18.500L7 12C3.500 9 1.500 6 1.500 1Z" fill="url(#gd2)"/><path d="M3.400 3L8 3.900C8 5.600 8.800 7 10 8.200L13.600 11.600L11.600 13.600L8 10.200C5.200 7.900 3.700 5.800 3.400 3Z" fill="#fff3a0" fill-opacity=".55"/><path d="M20.800 9.500L22.600 12.800L18.800 15.600L15.800 18.600L13 22.600L9.600 20.900L13.500 17.500L17.600 13.400Z" fill="url(#gd2)" stroke="#5a3c00" stroke-width=".7"/><path d="M18.800 15.600L23.600 20.400L20.600 23.400L15.800 18.600Z" fill="#e0aa14" stroke="#5a3c00" stroke-width=".7"/><circle cx="16.600" cy="16.200" r="1.700" fill="#5a3c00"/></g>',
  shield: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s / 24 + ')" stroke-linejoin="round"><path d="M12 .5C15 2.300 19 3.200 23 3.300C23 13 20 20 12 25C4 20 1 13 1 3.300C5 3.200 9 2.300 12 .5Z" fill="url(#ivo)" stroke="#000" stroke-width="3" paint-order="stroke"/><path d="M12 3.500C14.700 4.900 17.400 5.500 20.700 5.700C20.200 13.200 17.700 18.300 12 22.100C6.300 18.300 3.800 13.200 3.300 5.700C6.600 5.500 9.300 4.900 12 3.500Z" fill="#202329"/><path d="M12 9.200L13.600 8L19 8C18.700 9.600 18.200 10.800 17.300 11.800L14.700 11.800L14.200 13.400L12.800 13.400V18.200L12 19L11.200 18.200V13.400L9.800 13.400L9.300 11.800L6.700 11.800C5.800 10.800 5.300 9.600 5 8L10.400 8Z" fill="url(#ivo)"/></g>',
  crit: (x, y, s) => { const p = f => { let g = ''; for (let i = 0; i < 6; i++) g += '<path d="M-1.700 -4.500V-7.200L-4.900 -6.600L0 -13.500L4.900 -6.600L1.700 -7.200V-4.500Z" transform="rotate(' + i * 60 + ')"' + f + '/>'; return g; }; return '<g transform="translate(' + x + ' ' + y + ') scale(' + s / 26 + ')" stroke-linejoin="round"><g fill="#000" stroke="#000" stroke-width="4">' + p('') + '<circle r="5"/></g>' + p(' fill="url(#gd2)"') + '<circle r="5.200" fill="#f2c21c"/><circle r="3.300" fill="#4a3200"/><path d="M0 -2.800L2.400 1.400H-2.400Z" fill="#fff3a0"/></g>'; },
  /* grade: an eight-toothed cog, red = ours, blue = theirs */
  grade: (x, y, n, c, s) => { let t = ''; for (let i = 0; i < 8; i++) t += '<path d="M-5 -14L-3.500 -21H3.500L5 -14Z" transform="rotate(' + i * 45 + ')"/>'; return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')"><g fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round">' + t + '<circle r="16"/></g><g fill="' + c + '">' + t + '</g><circle r="16.500" fill="' + c + '"/><circle r="14" fill="#0b0c0f"/><path d="M0 -13L11 -5V5L0 13L-11 5V-5Z" fill="' + c + '" fill-opacity=".34" stroke="' + c + '" stroke-width="1.200"/>' + TT(0, 10, 28, n, { f: 'p', i: 0, a: 'middle', w: 5 }) + '</g>'; },
  soul: (x, y, n, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')"><path d="M-15 4C-16 -8 -8 -11 -5 -19C-3 -14 0 -14 1 -11C4 -15 9 -16 13 -21C12 -14 17 -9 16 2C15 12 8 17 0 17C-8 17 -14 12 -15 4Z" fill="#e8261a" stroke="#000" stroke-width="7" paint-order="stroke" stroke-linejoin="round"/><circle r="11.500" fill="url(#sol)"/><path d="M4.500 -4C1 -7 -5 -5 -3.500 -2C-2 1 4 0 4 3.500C4 7 -2.500 7 -5 4" fill="none" stroke="#c8501a" stroke-width="2.200"/>' + (n == null ? '' : TT(15, 20, 34, n, { f: 'p', i: 0, a: 'middle', c: '#ff3b30', w: 7 })) + '</g>',
  boost: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" fill="url(#gd2)" stroke="#000" stroke-width="5" paint-order="stroke" stroke-linejoin="round"><path d="M0 -26L22 -4L15 2L4 -9V22H-4V-9L-15 2L-22 -4Z"/><path d="M-15 8L-8 1V22H-15ZM15 8L8 1V22H15Z"/></g>',
  orb: (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#orb)"/><circle cx="' + x + '" cy="' + y + '" r="' + r * .5 + '" fill="none" stroke="#ffd890" stroke-width="1.300" stroke-dasharray="4 2.500"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="#fff4d0" stroke-width="1.600"/>',
  deck: () => [5, 4, 3, 2, 1, 0].map(i => '<path d="M-12 ' + (-1 + i * 2.3) + 'L3 ' + (-9 + i * 2.3) + 'L13 ' + (-1 + i * 2.3) + 'L-2 ' + (8 + i * 2.3) + 'Z" fill="' + (i ? '#e3e5e9' : '#fff') + '" stroke="#1a1c20" stroke-width="1"/>').join(''),
  hand: () => [-34, -17, 0, 17].map((a, i) => '<rect x="-6" y="-19" width="12.500" height="21" rx="1.200" fill="#fff" stroke="#1a1c20" stroke-width="1.200" transform="translate(' + (i * 3.5 - 4) + ' 11) rotate(' + a + ')"/>').join(''),
  /* a counted-off marker: filled = have it */
  dia: (on, s) => '<svg class="dia" width="' + s + '" height="' + (s * 1.15).toFixed(1) + '" viewBox="0 0 20 23" aria-hidden="true"><path d="M10 .8L19 6V17L10 22.200L1 17V6Z" fill="' + (on ? '#58a6ff' : '#0d1015') + '" stroke="' + (on ? '#fff' : '#8a94a4') + '" stroke-width="1.600"/>' + (on ? '<path d="M10 4L16 7.600V11.500H4V7.600Z" fill="#fff" opacity=".45"/>' : '') + '</svg>',
};
/* line icons for buttons, all in the same weight */
const LI = {
  hand: 'M7 11V5.500a1.500 1.500 0 013 0V10M10 10V4a1.500 1.500 0 013 0v6M13 10V5a1.500 1.500 0 013 0v6M16 11V7.500a1.500 1.500 0 013 0V14c0 4-2.500 7-6.500 7C9 21 7.500 19.500 6 17l-2.500-4a1.500 1.500 0 012.500-1.500L7 13', undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 010 12h-3', close: 'M5 5l14 14M19 5L5 19', search: 'M10.500 4a6.500 6.500 0 110 13 6.500 6.500 0 010-13zM15.500 15.500L21 21',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 010 7M19 6a8.500 8.500 0 010 12', mute: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5', gear: 'M12 8.500a3.500 3.500 0 110 7 3.500 3.500 0 010-7zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2', swap: 'M7 4v14M7 4L3.500 7.500M7 4l3.500 3.500M17 20V6M17 20l-3.500-3.500M17 20l3.500-3.500', swapx: 'M4 7h14M4 7l3.500-3.500M4 7l3.500 3.500M20 17H6M20 17l-3.500-3.500M20 17l-3.500 3.500', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13',
};
const li = (n, s) => '<svg class="li" width="' + (s || 20) + '" height="' + (s || 20) + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + LI[n] + '" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* costs on the read page, drawn as small objects */
const COST = {
  EB: '<svg class="ci" width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="14" fill="url(#gd2)"/><circle cx="15" cy="15" r="10.500" fill="#ff7a1a"/><ellipse cx="12" cy="10.500" rx="5" ry="3.500" fill="#fff" opacity=".8"/></svg>',
  CB: '<svg class="ci" width="25" height="33" viewBox="0 0 26 34"><rect width="26" height="34" rx="3" fill="url(#gd2)"/><rect x="3" y="3" width="20" height="28" fill="#c4281b"/><path d="M8 17H18M13 12L18 17L13 22" stroke="#fff" stroke-width="3" fill="none"/></svg>',
  SB: '<svg class="ci" width="30" height="33" viewBox="-19 -23 38 42">' + '<path d="M-15 4C-16 -8 -8 -11 -5 -19C-3 -14 0 -14 1 -11C4 -15 9 -16 13 -21C12 -14 17 -9 16 2C15 12 8 17 0 17C-8 17 -14 12 -15 4Z" fill="#e8261a" stroke="#ffd98a" stroke-width="2"/><circle r="10" fill="url(#sol)"/></svg>',
  DISC: '<svg class="ci" width="30" height="33" viewBox="0 0 30 34"><rect x="3" y="2" width="17" height="24" rx="2.500" fill="#fff" stroke="url(#gd2)" stroke-width="2.500"/><path d="M23 12v17M23 29l-5-5M23 29l5-5" stroke="#ffb52a" stroke-width="3.400" fill="none"/></svg>',
  REST: '<svg class="ci" width="34" height="27" viewBox="0 0 34 27"><rect x="2" y="5" width="28" height="19" rx="2.500" fill="#1c5fc0" stroke="url(#gd2)" stroke-width="2.500"/><path d="M10 14a6 6 0 1110 3M20 17v-5M20 17h-5" stroke="#fff" stroke-width="2.600" fill="none"/></svg>',
};

/* ---------- plates and frames ---------- */
/* text on a slanted plate: the slant is a skewed layer behind, so the words stay straight */
const key = k => (k ? '<kbd>' + k + '</kbd>' : '');
/* a frame like a card slot on the field; the lines follow whatever size the box has */
const frame = (cls) => '<svg class="fr6 ' + (cls || '') + '" aria-hidden="true"><rect width="100%" height="100%" class="f1"/><rect width="100%" height="100%" class="f2"/><rect width="100%" height="100%" class="f3"/></svg>';

/* ---------- motion: numbers approved by the owner on the sample film ---------- */
const clamp = (x, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, x));
const M = {
  spring(t, z, w) { z = z || .55; w = w || 11; if (t <= 0) return 0; const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z / Math.sqrt(1 - z * z) * Math.sin(d * t)); },
  easeInOut(x) { x = clamp(x); return x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2; },
  easeOut: (x, p) => 1 - (1 - clamp(x)) ** (p || 3),
  /* draw back .42 s → drive in .24 s → hold .08 s → spring home; share of the way to the target */
  lunge(t, max) { max = max || .8; return t <= 0 ? 0 : t < .42 ? -.13 * Math.sin(M.easeInOut(t / .42) * Math.PI / 2) : t < .66 ? -.13 + (max + .13) * ((t - .42) / .24) ** 2.4 : t < .74 ? max : max * (1 - M.spring(t - .74, .72, 7.5)); },
  fly(p, q, u) {
    const cx = (p[0] + q[0]) / 2 + (q[1] - p[1]) * .18, cy = Math.min(p[1], q[1]) - 70, B = (a, b, c, k) => (1 - k) ** 2 * a + 2 * k * (1 - k) * b + k * k * c;
    const k = M.easeInOut(u), k2 = M.easeInOut(u + .02), x = B(p[0], cx, q[0], k);
    return { k, x, y: B(p[1], cy, q[1], k), rot: clamp((B(p[0], cx, q[0], k2) - x) * .55, -15, 15), scale: 1 + .2 * Math.sin(k * Math.PI) };
  },
  rest: (t, back) => 1 - M.spring(t - .08 - (back ? .09 : 0), .62, 8),
  camera: t => (t > -.9 && t < 1.4 ? .07 * (t < 0 ? M.easeInOut((t + .9) / .9) : 1 - M.easeInOut(t / 1.4)) : 0),
  shake(t, amp) { if (t <= 0 || t > 1.1) return [0, 0]; const s = Math.exp(-t * 4.2) * amp * .7; return [(Math.sin(t * 47) + .5 * Math.sin(t * 83 + 1)) * s, (Math.cos(t * 41) + .5 * Math.sin(t * 71)) * s]; },
  /* phase words: quick in, soft stop, hold, quick out; 0..1 of the life of the banner → [offset, opacity] */
  banner(u) { return u < .24 ? [-(1 - M.easeOut(u / .24, 4)), clamp(u / .1)] : u < .72 ? [(u - .24) / .48 * .02, 1] : [.02 + ((u - .72) / .28) ** 3, 1 - clamp((u - .88) / .12)]; },
  /* frames of a movement as a list for element.animate(): n steps of make(time in seconds) */
  frames(sec, n, make) { const a = []; for (let i = 0; i <= n; i++) a.push(Object.assign({ offset: i / n }, make(sec * i / n))); return a; },
};
if (!document.getElementById('kitDefs')) document.body.insertAdjacentHTML('afterbegin', DEFS);
window.VGKit = { rnd, esc, art, simg, PL, FIELD, FIELD_LIGHT, NATION_FIELD, seg, hex, wheel, circleRing, FX, TT, sv, I, li, COST, key, frame, M, clamp };
})();
