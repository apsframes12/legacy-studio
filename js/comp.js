// Player comparison graphic, v4 (Dec 27): built on the Legacy kit (js/kit.js) to pro sports-media standards. v3 kept in js/comp-v3.js.
// Close-to-reference version: js/comp-v2.js (branch v-stat-comp-close-to-refs); first version: js/comp-v1.js.
// versus: a 50/50 split, each side in its own school's colors, with matching stat columns.
// lineup: 2 to 5 full-body cutouts against a height ruler, CBS style.
// sundays: our client next to college and pro players on a zoomed-in ruler, the client in the brand color.
// procomp: a diagonal X split, a prospect against a pro, with measurables side by side.
// The layout rotates for two-player comps; three or more players always get a height lineup.
import { findSchool, isCutout, fadedPhoto, cutout, cover, grain, setSpacing, dims, rgba, lum, mix, lg } from './letter.js';
import { rotate } from './rotate.js';
import { DS, TX, frame, graded, stack, floorShadow } from './kit.js';

const LAYOUTS = [{ id: 'versus', label: 'Split, stats side by side' }, { id: 'lineup', label: 'Height lineup' }, { id: 'sundays', label: 'Client vs pros (height)' }, { id: 'procomp', label: 'Pro comparison (X split)' }];
const OF = Object.fromEntries(LAYOUTS.flatMap(l => [[l.id, l.id], [l.label, l.id]]));
const UP = s => String(s ?? '').toUpperCase();
const AN = px => `400 ${Math.round(px)}px Anton,Impact,sans-serif`;
const OS = (px, w = 700) => `${w} ${Math.round(px)}px Oswald,"Barlow Condensed",sans-serif`;
const BC = (px, w = 800, it = false) => `${it ? 'italic ' : ''}${w} ${Math.round(px)}px "Barlow Condensed",Oswald,sans-serif`;
const MO = (px, w = 700) => `${w} ${Math.round(px)}px "JetBrains Mono",monospace`;
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function fit(ctx, text, font, maxW, maxPx, minPx = 9) { ctx.font = font(maxPx); const w = ctx.measureText(text).width; return w <= maxW ? maxPx : Math.max(minPx, Math.floor(maxPx * maxW / w)); }
export function inches(h) {
  const s = String(h || '').trim(); if (!s) return 0;
  let m = s.match(/^(\d)\s*['’\-\s]\s*(\d{1,2})/); if (m) return +m[1] * 12 + +m[2];
  m = s.match(/^(\d{2})(?:\s*in)?$/); if (m) return +m[1];
  m = s.match(/^(\d)['’]?$/); if (m) return +m[1] * 12;
  return 0;
}
const ft = n => `${Math.floor(n / 12)}'${n % 12}"`;
function players(d, img) {
  const rows = String(d.players || '').split(/\n+/).map(l => l.split('|').map(x => x.trim())).filter(r => r[0]);
  return rows.slice(0, 5).map((r, i) => { const team = findSchool(r[1]); return { name: r[0], team: r[1] || '', school: team, ht: inches(r[2]), htText: r[2] || '', wt: r[3] || '', tag: r[4] || '', im: img(d['p' + (i + 1)]), logo: img(d['logo' + (i + 1)]) }; });
}
const BOX = new WeakMap();
// the part of a cutout that isn't transparent, so the top of the head sits exactly on the height mark
function opaqueBox(im) {
  if (BOX.has(im)) return BOX.get(im);
  const [iw, ih] = dims(im); let box = [0, 0, iw, ih];
  try {
    const k = Math.min(1, 220 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
    const a = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (a[(y * w + xx) * 4 + 3] > 60) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 > x0 && y1 > y0) box = [x0 / k, y0 / k, (x1 - x0 + 1) / k, (y1 - y0 + 1) / k];
  } catch { }
  BOX.set(im, box); return box;
}
function standing(ctx, p, cx, floor, h, maxW, filter) {
  if (!p.im) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(cx - maxW * 0.3, floor - h, maxW * 0.6, h); return; }
  ctx.save(); if (filter) ctx.filter = filter;
  const [iw, ih] = dims(p.im);
  if (isCutout(p.im) && ih && iw / ih < 0.8) { const [sx, sy, sw, sh] = opaqueBox(p.im), w = h * sw / sh; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = h * 0.03; ctx.drawImage(p.im, sx, sy, sw, sh, cx - w / 2, floor - h, w, h); }
  else fadedPhoto(ctx, p.im, cx - maxW / 2, floor - h, maxW, h, {}, { l: 0.15, r: 0.15, b: 0.1 }, { x: 0.5, y: 0.2 });
  ctx.restore();
}
const KEY = new WeakMap();
function keyLogo(im) {
  if (!im || isCutout(im)) return im; if (KEY.has(im)) return KEY.get(im);
  const [w, h] = dims(im), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); let out = im;
  try { const d = x.getImageData(0, 0, w, h), p = d.data, r = p[0], g = p[1], b = p[2]; for (let i = 0; i < p.length; i += 4) { const k = Math.abs(p[i] - r) + Math.abs(p[i + 1] - g) + Math.abs(p[i + 2] - b); if (k < 40) p[i + 3] = 0; else if (k < 90) p[i + 3] = Math.round(255 * (k - 40) / 50); } x.putImageData(d, 0, 0); out = c; } catch { }
  KEY.set(im, out); return out;
}
function rg0c(ctx, x, y, r, a, b) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function logo(ctx, im, x, y, size) { if (!im) return; const [iw, ih] = dims(im); const sc = Math.min(size / iw, size / ih); ctx.drawImage(im, x - iw * sc / 2, y, iw * sc, ih * sc); }

export const COMP = {
  id: 'comp', name: 'Player comparison', group: 'graphic',
  fields: [
    { id: 'players', label: 'Players, one a line: Name | School or team | Height | Weight | Tag', type: 'textarea' },
    { id: 'p1', label: 'Player 1 photo (a full-body cutout PNG looks best)', type: 'image' }, { id: 'p2', label: 'Player 2 photo', type: 'image' },
    { id: 'p3', label: 'Player 3 photo', type: 'image' }, { id: 'p4', label: 'Player 4 photo', type: 'image' }, { id: 'p5', label: 'Player 5 photo', type: 'image' },
    { id: 'logo1', label: 'Player 1 logo', type: 'image' }, { id: 'logo2', label: 'Player 2 logo', type: 'image' },
    { id: 'headline', label: 'Headline (e.g. Built for Sundays)', type: 'text' },
    { id: 'heading', label: 'Stats tag (e.g. 2025 stats, 11 games)', type: 'text' },
    { id: 'stats', label: 'Player 1 stats (value, label)', type: 'stats' }, { id: 'stats2', label: 'Player 2 stats', type: 'stats' },
    { id: 'client', label: 'Highlight our client (player 1)', type: 'check', def: true },
    { id: 'look', label: 'Look', type: 'shuffle' },
    { id: 'layout', label: 'Layout', type: 'select', options: LAYOUTS.map(l => l.label) }
  ],
  sample: { players: "Jordan Vale | Prosper | 6'1 | 190 | C/O '27\nJalen Hart | Arizona State | 6'1 | 205 | College\nMarcus Reed | Dallas | 6'0 | 198 | NFL", headline: 'Built for Sundays' },
  init: force => ({ layout: rotate('comp', LAYOUTS, force).label, seed: Math.random().toString(36).slice(2, 9) }),
  draw(ctx, W, H, d, s, t, img) {
    const u = W / 1080, m = 60 * u, P = players(d, img), brand = s.accent && s.accent !== '#c8ff3d' ? s.accent : '#2f8dff';
    let lay = OF[d.layout] || LAYOUTS[hash(d.seed || 'x') % LAYOUTS.length].id;
    if (P.length >= 3 && (lay === 'versus' || lay === 'procomp')) lay = d.client !== false ? 'sundays' : 'lineup';
    while (P.length < 2) P.push({ name: P.length ? 'Player Two' : 'Player One', team: '', ht: 0, htText: '', wt: '', tag: '', im: null, logo: null });
    ctx.save(); ctx.textBaseline = 'alphabetic';

    const IT = (px, w = 800, it = false) => `${it ? 'italic ' : ''}${w} ${Math.round(px)}px "Inter Tight",Arial,sans-serif`;
    const AB = px => `400 ${Math.round(px)}px "Archivo Black","Inter Tight",sans-serif`;
    const txt = (str, x, y, font, color, align = 'left', sp = 0) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; setSpacing(ctx, sp); ctx.fillText(str, x, y); setSpacing(ctx, 0); };
    const H0 = H / 1350;

    // v4: built on the Legacy kit (js/kit.js): brand frame, one display face, team-graded photos, hairline tables.
    const paper = '#eeece7', inkC = '#111114', accent = brand;
    const hText = p => p.htText ? p.htText.replace(/(\d)'(\d+)$/, "$1'$2\"") : (p.ht ? ft(p.ht) : '');
    const teamCol = (p, dflt) => { const c = p.school?.c1 || dflt; return lum(c) > 0.75 ? mix(c, '#000', 0.45) : c; };
    const num = v => parseFloat(String(v).replace(/[^\d.]/g, ''));

    if (lay === 'versus') { // tale of the tape: two graded photos, one shared table on paper
      const sts = [(d.stats || []).filter(x => x && (x.v || x.l)).slice(0, 4), (d.stats2 || []).filter(x => x && (x.v || x.l)).slice(0, 4)];
      const split = H * 0.56, cols = [teamCol(P[0], '#2a2a2e'), teamCol(P[1], '#5a5a5f')];
      [0, 1].forEach(i => {
        const p = P[i], x0 = i * W / 2, w = W / 2; ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, split); ctx.clip();
        ctx.fillStyle = mix(cols[i], '#000', 0.5); ctx.fillRect(x0, 0, w, split);
        if (p.im) { if (isCutout(p.im)) { graded(ctx, p.im, x0, 0, w, split, mix(cols[i], '#000', 0.2), { y: 0.1, zoom: 1.6 }, 0.6); const [iw, ih] = dims(p.im), keep = ih / iw > 1.7 ? 0.55 : 1, ww = Math.min(w * 1.1, split * 0.92 * iw / (ih * keep)); ctx.drawImage(p.im, 0, 0, iw, ih * keep, x0 + w / 2 - ww / 2, split - ww * ih * keep / iw, ww, ww * ih * keep / iw); } else cover(ctx, p.im, x0, 0, w, split, { x: 0.5, y: 0.2, contrast: 8 }); }
        ctx.fillStyle = lg(ctx, 0, split * 0.5, 0, split, [[0, 'rgba(10,10,12,0)'], [1, 'rgba(10,10,12,.85)']]); ctx.fillRect(x0, 0, w, split);
        const first = UP(p.name.split(' ').slice(0, -1).join(' ')), last = UP(p.name.split(' ').slice(-1)[0]);
        txt(first, x0 + m * 0.8, split - 118 * u, TX(22 * u, 600), 'rgba(255,255,255,.85)', 'left', 6 * u);
        stack(ctx, [last], x0 + m * 0.8 - 2 * u, split - 26 * u, w - m * 1.6, 112 * u, '#ffffff');
        ctx.restore();
      });
      ctx.fillStyle = '#ffffff'; ctx.fillRect(W / 2 - 1.5 * u, H * 0.1, 3 * u, split - H * 0.1);
      ctx.fillStyle = paper; ctx.fillRect(0, split, W, H - split);
      [0, 1].forEach(i => { ctx.fillStyle = cols[i]; ctx.fillRect(i * W / 2, split, W / 2, 8 * u); });
      const tag = UP(d.heading || 'Season stats'); txt(tag, W / 2, split + 62 * u, TX(14 * u, 700), 'rgba(17,17,20,.6)', 'center', 3 * u);
      const rows = Math.max(sts[0].length, sts[1].length, 1), top = split + 84 * u, rh = Math.min(118 * u, (H - top - m - 36 * u) / rows);
      for (let k = 0; k < rows; k++) {
        const y = top + k * rh, a = sts[0][k], b = sts[1][k], label = UP((a && a.l) || (b && b.l) || '');
        ctx.fillStyle = 'rgba(17,17,20,.22)'; ctx.fillRect(m, y, W - m * 2, 1.4 * u);
        const na = a ? num(a.v) : NaN, nb = b ? num(b.v) : NaN, aWin = na > nb, bWin = nb > na, vpx = Math.min(104 * u, rh * 0.86);
        if (a) txt(String(a.v), m - 3 * u, y + rh * 0.84, DS(fit(ctx, String(a.v), DS, W * 0.32, vpx)), aWin || !(bWin) ? cols[0] : 'rgba(17,17,20,.35)', 'left');
        if (b) txt(String(b.v), W - m + 3 * u, y + rh * 0.84, DS(fit(ctx, String(b.v), DS, W * 0.32, vpx)), bWin || !(aWin) ? cols[1] : 'rgba(17,17,20,.35)', 'right');
        txt(label, W / 2, y + rh * 0.6, TX(fit(ctx, label, q => TX(q, 700), W * 0.3, 15 * u), 700), inkC, 'center', 2.6 * u);
      }
      grain(ctx, W, H, 0.06);
      frame(ctx, W, H, { dark: true, tag: d.headline || 'Tale of the tape', accent });
    }

    else if (lay === 'lineup') { // height lineup on paper: headline stacked top left, hairline ruler, names under the feet
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
      const head = UP(d.headline || 'Legacy clients by height'), words = head.split(' '), lastWord = words.length > 1 ? words.pop() : head, firstLine = words.join(' ');
      const hb = stack(ctx, [firstLine, lastWord].filter(Boolean), m - 3 * u, H * 0.17, W - m * 2, 150 * u, inkC, { lead: 0.84 });
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 76;
      const n = P.length, colW = (W - m * 2) / n, floor = H * 0.84, ceil = Math.max(H * 0.3, hb.bottom + 50 * u);
      const topIn = max + 2, pxIn = (floor - ceil) / topIn, yOf = inch => floor - inch * pxIn;
      for (let inch = 12; inch <= topIn; inch += 6) { const y = yOf(inch); ctx.fillStyle = 'rgba(17,17,20,.16)'; ctx.fillRect(m, y, W - m * 2 - 70 * u, 1.2 * u); txt(ft(inch).replace('"', '”'), W - m, y + 5 * u, TX(13 * u, 600), 'rgba(17,17,20,.5)', 'right', 1 * u); }
      ctx.fillStyle = inkC; ctx.fillRect(m, floor, W - m * 2, 2 * u);
      P.forEach((p, i) => { const cx = m + colW * i + colW / 2; floorShadow(ctx, cx, floor, colW * 0.8, u); standing(ctx, p, cx, floor, floor - yOf(p.ht || max), colW * 1.0); });
      P.forEach((p, i) => {
        const x = m + colW * i + 8 * u;
        txt(hText(p), x, floor + 62 * u, DS(54 * u), teamCol(p, accent), 'left');
        txt(UP(p.name), x, floor + 90 * u, TX(fit(ctx, UP(p.name), q => TX(q, 700), colW - 20 * u, 14 * u), 700), inkC, 'left', 1.8 * u);
        txt(UP(p.school?.name || p.team || ''), x, floor + 110 * u, TX(11.5 * u, 600), 'rgba(17,17,20,.55)', 'left', 1.8 * u);
      });
      grain(ctx, W, H, 0.06);
      frame(ctx, W, H, { tag: d.heading || 'By the numbers', accent });
    }

    else if (lay === 'sundays') { // built for Sundays: client next to pros, marked inches, details under the feet
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);
      const head = d.headline || 'Built for Sundays', words = head.split(' '), a = UP(words[0]), b = UP(words.slice(1).join(' '));
      const hs = Math.min(fit(ctx, a, DS, W - m * 2, 170 * u), fit(ctx, b, DS, W - m * 2, 170 * u));
      txt(a, m - 3 * u, H * 0.1 + hs * 0.8, DS(hs), accent, 'left'); txt(b, m - 3 * u, H * 0.1 + hs * 1.6, DS(hs), inkC, 'left');
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 73, min = hts.length ? Math.min(...hts) : 70;
      const n = P.length, colW = (W - m * 2) / n, floor = H * 0.8;
      const range = Math.max(3, max - min), step = range > 5 ? Math.ceil(range / 5) : 1, yTop = H * 0.1 + hs * 1.6 + 70 * u, pxIn = Math.min(30 * u, (H * 0.14) / range), yOf = inch => yTop + (max - inch) * pxIn;
      for (let inch = max; inch >= max - range; inch -= step) { const y = yOf(inch); ctx.fillStyle = 'rgba(17,17,20,.5)'; ctx.fillRect(m + 80 * u, y, W - m * 2 - 80 * u, 1.4 * u); txt(ft(inch).replace('"', '”').replace("'", '’'), m, y + 9 * u, DS(30 * u, 800), inkC, 'left'); }
      P.forEach((p, i) => { const cx = m + colW * i + colW / 2; floorShadow(ctx, cx, floor, colW * 0.8, u); standing(ctx, p, cx, floor, floor - yOf(p.ht || max), colW * 1.0); });
      ctx.fillStyle = inkC; ctx.fillRect(m, floor, W - m * 2, 2 * u);
      P.forEach((p, i) => {
        const x = m + colW * i + 8 * u, hi = i === 0 && d.client !== false, c = hi ? accent : inkC;
        if (hi) { ctx.fillStyle = accent; ctx.fillRect(x, floor + 22 * u, 40 * u, 6 * u); }
        txt(UP(p.tag || p.school?.name || p.team || ''), x, floor + 56 * u, TX(12.5 * u, 700), hi ? accent : 'rgba(17,17,20,.55)', 'left', 2 * u);
        stack(ctx, [UP(p.name)], x - 2 * u, floor + 116 * u, colW - 24 * u, 56 * u, c);
        txt([hText(p), p.wt ? p.wt + ' LBS' : ''].filter(Boolean).join('   ·   '), x, floor + 150 * u, TX(16 * u, 600), inkC, 'left', 1.6 * u);
      });
      grain(ctx, W, H, 0.06);
      frame(ctx, W, H, { tag: d.heading || 'Pro comparison', accent });
    }

    else { // pro comparison: two graded panels on a slanted seam, measurables in a black band
      const [a, b] = P, ca = teamCol(a, '#4d2a84'), cb = teamCol(b, '#a71930'), y0 = H * 0.66;
      const sx = t0 => W * (0.56 - 0.12 * t0);
      const half = (left, im, c) => { ctx.save(); ctx.beginPath(); if (left) { ctx.moveTo(0, 0); ctx.lineTo(sx(0), 0); ctx.lineTo(sx(1), y0); ctx.lineTo(0, y0); } else { ctx.moveTo(sx(0), 0); ctx.lineTo(W, 0); ctx.lineTo(W, y0); ctx.lineTo(sx(1), y0); } ctx.closePath(); ctx.clip();
        ctx.fillStyle = mix(c, '#000', 0.5); ctx.fillRect(0, 0, W, y0); const bx = left ? 0 : W * 0.44, bw = W * 0.56;
        if (im) { if (isCutout(im)) { const [iw, ih] = dims(im), keep = ih / iw > 1.7 ? 0.5 : 1, hh = y0 * 0.95, ww = hh * iw / (ih * keep); ctx.drawImage(im, 0, 0, iw, ih * keep, bx + bw / 2 - ww / 2, y0 - hh, ww, hh); } else cover(ctx, im, bx, 0, bw, y0, { x: 0.5, y: 0.2, contrast: 8 }); }
        ctx.fillStyle = lg(ctx, 0, y0 * 0.6, 0, y0, [[0, 'rgba(10,10,12,0)'], [1, 'rgba(10,10,12,.7)']]); ctx.fillRect(0, 0, W, y0); ctx.restore(); };
      half(true, a.im, ca); half(false, b.im, cb);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(sx(0), H * 0.1); ctx.lineTo(sx(1), y0); ctx.stroke();
      [[a, m, 'left'], [b, W - m, 'right']].forEach(([p, x, al]) => { if (p.logo) { ctx.save(); ctx.filter = 'brightness(0) invert(1)'; const lgim = keyLogo(p.logo), [iw, ih] = dims(lgim), sc = Math.min(70 * u / iw, 60 * u / ih); ctx.drawImage(lgim, al === 'left' ? x : x - iw * sc, H * 0.115, iw * sc, ih * sc); ctx.restore(); } });
      // band
      ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, y0, W, H - y0); ctx.fillStyle = ca; ctx.fillRect(0, y0, W / 2, 6 * u); ctx.fillStyle = cb; ctx.fillRect(W / 2, y0, W / 2, 6 * u);
      const title = UP(d.headline || 'Legacy comparisons'); txt(title, W / 2, y0 + 50 * u, TX(13 * u, 700), 'rgba(255,255,255,.6)', 'center', 3 * u);
      stack(ctx, [UP(a.name.split(' ').slice(-1)[0])], m - 2 * u, y0 + 140 * u, W * 0.4, 96 * u, '#ffffff');
      stack(ctx, [UP(b.name.split(' ').slice(-1)[0])], W - m + 2 * u, y0 + 140 * u, W * 0.4, 96 * u, '#ffffff', { align: 'right' });
      txt('VS', W / 2, y0 + 128 * u, DS(44 * u), 'rgba(255,255,255,.4)', 'center');
      const rows = [['HEIGHT', hText(a), hText(b)], ['WEIGHT', a.wt ? a.wt + ' lbs' : '', b.wt ? b.wt + ' lbs' : ''], ['STRENGTH', a.tag, b.tag]].filter(r => r[1] || r[2]);
      rows.forEach((r, i) => { const yy = y0 + 196 * u + i * 52 * u; ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(m, yy - 34 * u, W - m * 2, 1.2 * u); txt(UP(r[1] || '-'), m, yy, DS(36 * u, 800), '#ffffff', 'left'); txt(UP(r[2] || '-'), W - m, yy, DS(36 * u, 800), '#ffffff', 'right'); txt(r[0], W / 2, yy - 4 * u, TX(12 * u, 700), 'rgba(255,255,255,.55)', 'center', 2.6 * u); });
      grain(ctx, W, H, 0.06);
      frame(ctx, W, H, { dark: true, tag: d.heading || 'Pro comparison', accent });
    }
    ctx.restore(); setSpacing(ctx, 0);
  }
};
