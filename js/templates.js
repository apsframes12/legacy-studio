// Legacy Studio templates.
// Every template draws onto a canvas at any size, and takes a time `t` (seconds) so the same design
// works as a still (t = null, everything in place) or as an animated card or overlay in a video.

import { LETTER } from './letter.js';
import { STAT } from './stat.js';
import { COMP } from './comp.js';

export const SIZES = { '4x5': [1080, 1350], '1x1': [1080, 1080], '9x16': [1080, 1920], '16x9': [1920, 1080] };
export const SIZE_LABEL = { '4x5': 'Feed 4:5', '1x1': 'Square', '9x16': 'Story / Reel 9:16', '16x9': 'YouTube 16:9' };

export const FONTS = {
  anton: { d: 'Anton', w: '400', it: false, label: 'Anton' },
  barlow: { d: 'Barlow Condensed', w: '900', it: true, label: 'Barlow italic' },
  bebas: { d: 'Bebas Neue', w: '400', it: false, label: 'Bebas' },
  oswald: { d: 'Oswald', w: '700', it: false, label: 'Oswald' },
  archivo: { d: 'Archivo Black', w: '400', it: false, label: 'Archivo' },
  serif: { d: 'Instrument Serif', w: '400', it: true, label: 'Serif italic' }
};
export const ACCENTS = ['#c8ff3d', '#ff4d2e', '#ffffff', '#ffc24b', '#3d8bff', '#00e0b8', '#b26bff', '#ff3d7f', '#e8e0c8'];

const SANS = '"Inter Tight","Helvetica Neue",Arial,sans-serif';
const MONO = '"JetBrains Mono",ui-monospace,Menlo,monospace';
const df = (s, px) => { const f = FONTS[s.font] || FONTS.anton; return `${f.it ? 'italic ' : ''}${f.w} ${Math.round(px)}px "${f.d}",Impact,sans-serif`; };
const sf = (w, px) => `${w} ${Math.round(px)}px ${SANS}`;
const mf = (px, w = 500) => `${w} ${Math.round(px)}px ${MONO}`;
const UP = s => String(s ?? '').toUpperCase();
const isSerif = s => s.font === 'serif';
const disp = (s, txt) => isSerif(s) ? String(txt ?? '') : UP(txt);

export async function loadFonts() {
  const list = ['400 40px Anton', 'italic 900 40px "Barlow Condensed"', '900 40px "Barlow Condensed"', '800 40px "Barlow Condensed"', '400 40px "Bebas Neue"', '700 40px Oswald', '400 40px "Archivo Black"',
    'italic 400 40px "Instrument Serif"', '400 40px "Instrument Serif"', '800 40px "Inter Tight"', '700 40px "Inter Tight"', '600 40px "Inter Tight"', '500 40px "JetBrains Mono"', '700 40px "JetBrains Mono"',
    '400 40px "Courier Prime"', '700 40px "Courier Prime"', '400 40px "Mrs Saint Delafield"', '400 40px Allura', '400 40px "Great Vibes"', '400 40px "Alex Brush"', '400 40px "Herr Von Muellerhoff"', '400 40px "Monsieur La Doulaise"', '400 40px Oswald', '500 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '500 40px Oswald', '600 40px "Barlow Condensed"', '500 40px "Inter Tight"', '400 40px "UnifrakturMaguntia"', '400 40px "Permanent Marker"', '500 40px Unbounded', '600 40px Unbounded', '900 40px "Big Shoulders Display"', '800 40px "Big Shoulders Display"', '700 40px "Big Shoulders Display"'];
  try { await Promise.all(list.map(f => document.fonts.load(f, 'AZaz09'))); } catch { /* fonts are best effort */ }
}

/* ---------- animation ---------- */
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeOutBack = x => { const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function anim(s, t) {
  const still = t == null || s.motion === 'none';
  const k = s.motion === 'subtle' ? 0.7 : 1;
  return {
    still,
    p(start, dur = 0.5) { if (still) return 1; const x = (t - start * k) / (dur * k); return x <= 0 ? 0 : x >= 1 ? 1 : easeOut(x); },
    back(start, dur = 0.5) { if (still) return 1; const x = (t - start * k) / (dur * k); return x <= 0 ? 0 : x >= 1 ? 1 : easeOutBack(x); },
    t: still ? 99 : t
  };
}

/* ---------- drawing helpers ---------- */
export function setSpacing(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; }
export function fitPx(ctx, text, fontFn, maxW, maxPx, minPx = 10) {
  ctx.font = fontFn(maxPx);
  const w = ctx.measureText(text).width;
  if (w <= maxW) return maxPx;
  return Math.max(minPx, Math.floor(maxPx * maxW / w));
}
export function wrap(ctx, text, maxW) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (ctx.measureText(nx).width > maxW && cur) { lines.push(cur); cur = w; } else cur = nx; }
  if (cur) lines.push(cur);
  return lines;
}
// Finds the biggest font size where text wraps into at most maxLines inside maxW.
function fitWrap(ctx, text, fontFn, maxW, maxPx, maxLines, maxH) {
  for (let px = maxPx; px > 12; px -= Math.max(2, px * 0.06)) {
    ctx.font = fontFn(px); const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW) && (!maxH || lines.length * px * 1.0 <= maxH)) return { px, lines };
  }
  ctx.font = fontFn(12); return { px: 12, lines: wrap(ctx, text, maxW) };
}
export function cover(ctx, img, x, y, w, h, fx = {}, extraScale = 1) {
  if (!img) return false;
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
  if (!iw || !ih) return false;
  const z = (fx.zoom || 1) * extraScale;
  const sc = Math.max(w / iw, h / ih) * z;
  const dw = iw * sc, dh = ih * sc;
  const fxx = fx.x ?? 0.5, fyy = fx.y ?? 0.4;
  const dx = x + (w - dw) * fxx, dy = y + (h - dh) * fyy;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const f = photoFilter(fx); if (f) ctx.filter = f;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
  return true;
}
export function photoFilter(fx = {}) {
  const p = [];
  if (fx.bw) p.push('grayscale(1)');
  if (fx.bright) p.push(`brightness(${1 + fx.bright / 100})`);
  if (fx.contrast) p.push(`contrast(${1 + fx.contrast / 100})`);
  if (fx.sat) p.push(`saturate(${1 + fx.sat / 100})`);
  return p.join(' ');
}
function grad(ctx, x0, y0, x1, y1, stops) { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g; }
let NOISE = null;
function noise() {
  if (NOISE) return NOISE;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); NOISE = c; return c;
}
export function grain(ctx, W, H, amt = 0.07) {
  if (!amt) return;
  ctx.save(); ctx.globalAlpha = amt; ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
}
function hexA(hex, a) {
  const h = String(hex || '#ffffff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function lum(hex) { const h = String(hex || '#fff').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
const onAccent = a => lum(a) > 0.6 ? '#0b0b0c' : '#ffffff';
const MARK_A = typeof Path2D !== 'undefined' ? new Path2D('M4 3h7v17h12l-3 7H4z') : null;
const MARK_B = typeof Path2D !== 'undefined' ? new Path2D('M15 3h11l-4 9h-7z') : null;
export function mark(ctx, x, y, size, accent, ink = '#fff') {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 30, size / 30);
  ctx.fillStyle = ink; ctx.fill(MARK_A); ctx.fillStyle = accent; ctx.fill(MARK_B); ctx.restore();
}
function brand(ctx, s, x, y, u, align = 'left', ink = '#fff') {
  if (s.brand === false) return;
  const label = UP(s.brandText || 'Legacy Sports Advisors');
  ctx.save(); ctx.font = mf(19 * u, 700); setSpacing(ctx, 3 * u); ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width, ms = 34 * u, gap = 12 * u;
  const x0 = align === 'right' ? x - tw - ms - gap : x;
  mark(ctx, x0, y - ms / 2, ms, s.accent, ink);
  ctx.fillStyle = ink; ctx.globalAlpha = 0.85; ctx.textAlign = 'left'; ctx.fillText(label, x0 + ms + gap, y + 1 * u);
  ctx.restore();
}
function chip(ctx, text, x, y, u, s, a = 1, opts = {}) {
  ctx.save(); ctx.font = sf(800, (opts.px || 30) * u); setSpacing(ctx, (opts.sp ?? 6) * u); ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width, padX = 18 * u, h = (opts.h || 56) * u;
  const w = (tw + padX * 2) * a;
  ctx.fillStyle = opts.fill || s.accent; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = opts.ink || onAccent(opts.fill || s.accent); ctx.fillText(text, x + padX, y + h / 2 + 1 * u);
  ctx.restore();
  return tw + padX * 2;
}
function placeholder(ctx, x, y, w, h, s, label) {
  ctx.save();
  ctx.fillStyle = grad(ctx, x, y, x + w, y + h, [[0, '#1d1d21'], [1, '#0e0e10']]); ctx.fillRect(x, y, w, h);
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = hexA(s.accent, 0.08); ctx.lineWidth = Math.max(2, w / 160);
  for (let i = -h; i < w; i += w / 9) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + h * 0.6, y); ctx.stroke(); }
  if (label) { ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.font = df(s, Math.min(w, h) * 0.5); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w / 2, y + h / 2); }
  ctx.restore();
}
function photoOr(ctx, img, x, y, w, h, s, d, a, label) {
  const kb = a.still ? 1 : 1 + 0.08 * (1 - a.p(0, 3.2));
  if (!cover(ctx, img, x, y, w, h, d.photoFx || {}, kb)) placeholder(ctx, x, y, w, h, s, label);
}
function reveal(ctx, x, y, w, h, p, fn) {
  // wipes content up from a baseline: y is the bottom edge
  ctx.save(); ctx.beginPath(); ctx.rect(x, y - h, w, h); ctx.clip();
  ctx.translate(0, h * (1 - p)); fn(); ctx.restore();
}
function countUp(v, p) {
  if (p >= 1) return String(v ?? '');
  const m = String(v ?? '').match(/^([^\d-]*)(-?\d[\d,]*\.?\d*)(.*)$/);
  if (!m) return String(v ?? '');
  const raw = parseFloat(m[2].replace(/,/g, '')); const dec = (m[2].split('.')[1] || '').length;
  const n = raw * p; const out = dec ? n.toFixed(dec) : Math.round(n).toLocaleString('en-US');
  return m[1] + out + m[3];
}
function detailLine(d) { return [d.position, d.size, d.klass].filter(Boolean).map(UP).join('   ·   '); }

/* ---------- templates ---------- */
const PHOTO = { id: 'photo', label: 'Photo', type: 'image' };
const NAMEF = [{ id: 'first', label: 'First name', type: 'text' }, { id: 'last', label: 'Last name', type: 'text' }];
const DETAIL = [{ id: 'position', label: 'Position', type: 'text' }, { id: 'size', label: 'Height / weight', type: 'text' }, { id: 'klass', label: 'Class or year', type: 'text' }];

export const TEMPLATES = [
  {
    id: 'commit', name: 'Commitment', group: 'graphic',
    fields: [PHOTO, ...NAMEF, { id: 'kicker', label: 'Kicker', type: 'text', def: 'Committed' }, { id: 'school', label: 'School', type: 'text' }, { id: 'logo', label: 'School logo', type: 'image' }, ...DETAIL],
    sample: { first: 'Jordan', last: 'Vale', school: 'Texas Tech', position: 'WR', size: `6'2 190`, klass: 'Class of 2027', kicker: 'Committed' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 64 * u;
      photoOr(ctx, img(d.photo), 0, 0, W, H, s, d, a, UP(d.last || 'LEGACY').slice(0, 4));
      ctx.fillStyle = grad(ctx, 0, H * 0.3, 0, H, [[0, 'rgba(8,8,9,0)'], [0.55, 'rgba(8,8,9,.72)'], [1, 'rgba(8,8,9,.98)']]); ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = grad(ctx, 0, 0, 0, H * 0.22, [[0, 'rgba(8,8,9,.55)'], [1, 'rgba(8,8,9,0)']]); ctx.fillRect(0, 0, W, H * 0.22);
      brand(ctx, s, m, m + 10 * u, u);
      const logo = img(d.logo);
      if (logo) { const r = 74 * u, p = a.back(0.9, 0.5); ctx.save(); ctx.translate(W - m - r, m + r); ctx.scale(p, p); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip(); const ls = r * 1.45; const iw = logo.naturalWidth || logo.width, ih = logo.naturalHeight || logo.height, sc = Math.min(ls / iw, ls / ih); ctx.drawImage(logo, -iw * sc / 2, -ih * sc / 2, iw * sc, ih * sc); ctx.restore(); }
      const lastTxt = disp(s, d.last || 'Last'), firstTxt = disp(s, d.first || 'First');
      const lastPx = fitPx(ctx, lastTxt, px => df(s, px), W - m * 2 - 30 * u, 280 * u);
      const baseLast = H - 200 * u;
      const firstPx = Math.min(lastPx * 0.46, 120 * u);
      // accent rail
      const railH = (lastPx + firstPx + 120 * u) * a.p(0.15, 0.6);
      ctx.fillStyle = s.accent; ctx.fillRect(m - 26 * u, baseLast - railH + 10 * u, 8 * u, railH);
      chip(ctx, UP(d.kicker || 'Committed'), m, baseLast - lastPx * 0.9 - firstPx - 96 * u, u, s, a.p(0.1, 0.45));
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      reveal(ctx, 0, baseLast - lastPx * 0.82 - 6 * u, W, firstPx * 1.2, a.p(0.3, 0.5), () => { ctx.font = df(s, firstPx); ctx.fillStyle = 'rgba(255,255,255,.92)'; setSpacing(ctx, 2 * u); ctx.fillText(firstTxt, m, baseLast - lastPx * 0.82 - 14 * u); });
      reveal(ctx, 0, baseLast + 10 * u, W, lastPx * 1.05, a.p(0.4, 0.55), () => { ctx.font = df(s, lastPx); setSpacing(ctx, 0); ctx.fillStyle = '#fff'; ctx.fillText(lastTxt, m - 4 * u, baseLast); });
      const p3 = a.p(0.75, 0.5); ctx.globalAlpha = p3;
      ctx.font = sf(800, 44 * u); setSpacing(ctx, 1 * u); ctx.fillStyle = s.accent; ctx.fillText('TO ', m, baseLast + 70 * u);
      const tw = ctx.measureText('TO ').width; ctx.fillStyle = '#fff'; ctx.fillText(UP(d.school || 'School'), m + tw, baseLast + 70 * u);
      ctx.font = mf(23 * u); setSpacing(ctx, 1.5 * u); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText(detailLine(d), m, baseLast + 128 * u);
      ctx.globalAlpha = 1;
    }
  },
  {
    id: 'portal', name: 'Portal entry', group: 'graphic',
    fields: [PHOTO, ...NAMEF, { id: 'kicker', label: 'Kicker', type: 'text', def: 'In the portal' }, { id: 'school', label: 'Last school', type: 'text' }, ...DETAIL, { id: 'stats', label: 'Stats (value, label)', type: 'stats' }, { id: 'elig', label: 'Eligibility', type: 'text', def: '2 years left' }, { id: 'contact', label: 'Contact line', type: 'text', def: 'Contact Legacy Sports Advisors' }],
    sample: { first: 'Marcus', last: 'Ortiz', school: 'Tulsa', position: 'CB', size: `5'11 182`, klass: 'Junior', kicker: 'In the portal', stats: [{ v: '41', l: 'Tackles' }, { v: '4', l: 'INT' }, { v: '11', l: 'PBU' }], elig: '2 years left', contact: 'Contact Legacy Sports Advisors' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), wide = W > H;
      const slabW = (wide ? 0.42 : 0.5) * W, foot = 96 * u;
      photoOr(ctx, img(d.photo), slabW * 0.72, 0, W - slabW * 0.72, H, s, d, a, d.position ? UP(d.position) : '');
      ctx.fillStyle = grad(ctx, slabW * 0.7, 0, W, 0, [[0, 'rgba(8,8,9,.5)'], [0.35, 'rgba(8,8,9,0)']]); ctx.fillRect(0, 0, W, H);
      const sp = a.p(0, 0.55), edge = slabW * sp;
      ctx.fillStyle = '#0b0b0c'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(edge, 0); ctx.lineTo(edge - 120 * u * sp, H); ctx.lineTo(0, H); ctx.fill();
      ctx.strokeStyle = s.accent; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(edge, 0); ctx.lineTo(edge - 120 * u * sp, H); ctx.stroke();
      grain(ctx, slabW, H, 0.05);
      const m = 60 * u, inner = slabW - m - 150 * u;
      chip(ctx, UP(d.kicker || 'In the portal'), m, m + 70 * u, u, s, a.p(0.25, 0.4), { px: 26 });
      const lastTxt = disp(s, d.last || 'Last'), firstTxt = disp(s, d.first || 'First');
      const lpx = fitPx(ctx, lastTxt, px => df(s, px), inner, 170 * u);
      const fpx = Math.min(lpx * 0.55, 96 * u);
      let y = m + 70 * u + 56 * u + 26 * u + fpx;
      reveal(ctx, 0, y + 8 * u, slabW, fpx * 1.2, a.p(0.35, 0.5), () => { ctx.font = df(s, fpx); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.textBaseline = 'alphabetic'; ctx.fillText(firstTxt, m, y); });
      y += lpx * 0.95;
      reveal(ctx, 0, y + 10 * u, slabW, lpx * 1.05, a.p(0.45, 0.5), () => { ctx.font = df(s, lpx); ctx.fillStyle = '#fff'; ctx.fillText(lastTxt, m - 3 * u, y); });
      y += 52 * u; ctx.globalAlpha = a.p(0.65, 0.4);
      ctx.font = sf(600, 27 * u); ctx.fillStyle = 'rgba(255,255,255,.7)'; setSpacing(ctx, 1 * u);
      ctx.fillText([UP(d.position), UP(d.school)].filter(Boolean).join('  ·  '), m, y);
      ctx.font = mf(21 * u); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillText([UP(d.size), UP(d.klass)].filter(Boolean).join('  ·  '), m, y + 38 * u);
      ctx.globalAlpha = 1;
      const stats = (d.stats || []).filter(x => x && (x.v || x.l)).slice(0, 3);
      const sTop = Math.max(y + 90 * u, H * 0.5), sH = (H - foot - 150 * u - sTop) / Math.max(1, stats.length);
      stats.forEach((st, i) => {
        const p = a.p(0.8 + i * 0.12, 0.45), yy = sTop + i * sH;
        ctx.globalAlpha = p;
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(m, yy); ctx.lineTo(m + inner * p, yy); ctx.stroke();
        const vpx = Math.min(sH * 0.7, 110 * u);
        ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, vpx); ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(countUp(st.v, p), m, yy + 14 * u + vpx);
        const vw = ctx.measureText(countUp(st.v, 1)).width;
        ctx.font = mf(22 * u, 700); setSpacing(ctx, 2 * u); ctx.fillStyle = s.accent; ctx.fillText(UP(st.l), m + vw + 18 * u, yy + 14 * u + vpx - 6 * u);
        ctx.globalAlpha = 1;
      });
      if (d.elig) { ctx.globalAlpha = a.p(1.1, 0.4); ctx.font = mf(22 * u, 700); setSpacing(ctx, 2 * u); const tx = UP(d.elig), tw = ctx.measureText(tx).width; ctx.strokeStyle = s.accent; ctx.lineWidth = 2 * u; ctx.strokeRect(m, H - foot - 100 * u, tw + 36 * u, 52 * u); ctx.fillStyle = s.accent; ctx.textBaseline = 'middle'; ctx.fillText(tx, m + 18 * u, H - foot - 74 * u); ctx.globalAlpha = 1; }
      ctx.fillStyle = s.accent; ctx.fillRect(0, H - foot, W, foot);
      ctx.fillStyle = onAccent(s.accent); ctx.font = sf(800, 26 * u); setSpacing(ctx, 3 * u); ctx.textBaseline = 'middle';
      ctx.fillText(UP(d.contact || 'Contact Legacy Sports Advisors'), m, H - foot / 2 + 1 * u);
      brand(ctx, { ...s, accent: onAccent(s.accent) === '#ffffff' ? '#0b0b0c' : '#ffffff' }, W - m, H - foot / 2, u, 'right', onAccent(s.accent));
    }
  },
  LETTER,
  STAT,
  COMP,
  {
    id: 'offer', name: 'Offer received', group: 'graphic',
    fields: [PHOTO, ...NAMEF, { id: 'kicker', label: 'Kicker', type: 'text', def: 'Blessed to receive an offer from' }, { id: 'school', label: 'School', type: 'text' }, { id: 'logo', label: 'School logo', type: 'image' }, { id: 'offerNo', label: 'Offer number', type: 'text' }, ...DETAIL],
    sample: { first: 'Jordan', last: 'Vale', school: 'Oklahoma State', offerNo: '7', position: 'WR', klass: 'Class of 2027', kicker: 'Blessed to receive an offer from' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 64 * u;
      photoOr(ctx, img(d.photo), 0, 0, W, H, s, d, a, '');
      ctx.fillStyle = 'rgba(8,8,9,.58)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = grad(ctx, 0, H * 0.45, 0, H, [[0, 'rgba(8,8,9,0)'], [1, 'rgba(8,8,9,.92)']]); ctx.fillRect(0, 0, W, H);
      grain(ctx, W, H, 0.06);
      brand(ctx, s, m, m + 10 * u, u);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
      ctx.globalAlpha = a.p(0.1, 0.4);
      ctx.font = sf(700, 32 * u); setSpacing(ctx, 6 * u); ctx.fillStyle = '#fff';
      ctx.fillText(UP([d.first, d.last].filter(Boolean).join(' ') || 'Athlete name'), W / 2, H * 0.2);
      ctx.font = mf(22 * u); setSpacing(ctx, 2 * u); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText(detailLine(d), W / 2, H * 0.2 + 42 * u);
      ctx.globalAlpha = 1;
      const logo = img(d.logo), cy = H * 0.42;
      if (logo) { const r = 120 * u, p = a.back(0.3, 0.55); ctx.save(); ctx.translate(W / 2, cy - 40 * u); ctx.scale(p, p); const iw = logo.naturalWidth || logo.width, ih = logo.naturalHeight || logo.height, sc = Math.min(2 * r / iw, 2 * r / ih); ctx.drawImage(logo, -iw * sc / 2, -ih * sc / 2, iw * sc, ih * sc); ctx.restore(); }
      ctx.globalAlpha = a.p(0.45, 0.4); ctx.font = sf(700, 30 * u); setSpacing(ctx, 4 * u); ctx.fillStyle = s.accent;
      ctx.fillText(UP(d.kicker || 'Blessed to receive an offer from'), W / 2, H * 0.6 - 10 * u); ctx.globalAlpha = 1;
      const words = disp(s, d.school || 'School').split(' ');
      const { px, lines } = fitWrap(ctx, words.join(' '), p => df(s, p), W - m * 2, 260 * u, 2);
      const p = a.p(0.55, 0.55);
      lines.forEach((ln, i) => {
        const y = H * 0.6 + px * 0.92 * (i + 1);
        reveal(ctx, 0, y + 12 * u, W, px * 1.02, p, () => { ctx.font = df(s, px); setSpacing(ctx, 0); ctx.fillStyle = '#fff'; ctx.fillText(ln, W / 2, y); });
      });
      const ly = H * 0.6 + px * 0.92 * lines.length + 40 * u;
      ctx.fillStyle = s.accent; const lw = 220 * u * a.p(0.8, 0.5); ctx.fillRect(W / 2 - lw / 2, ly, lw, 6 * u);
      if (d.offerNo) { ctx.globalAlpha = a.p(1, 0.4); ctx.font = mf(26 * u, 700); setSpacing(ctx, 4 * u); ctx.fillStyle = '#fff'; ctx.fillText('OFFER #' + UP(d.offerNo), W / 2, ly + 70 * u); ctx.globalAlpha = 1; }
      ctx.textAlign = 'left';
    }
  },
  {
    id: 'stats', name: 'Game recap stats', group: 'graphic',
    fields: [PHOTO, ...NAMEF, { id: 'result', label: 'Result (e.g. W 35-21)', type: 'text' }, { id: 'opponent', label: 'Opponent', type: 'text' }, { id: 'date', label: 'Date or week', type: 'text' }, { id: 'stats', label: 'Stats (value, label)', type: 'stats' }, { id: 'position', label: 'Position', type: 'text' }, { id: 'school', label: 'Team', type: 'text' }],
    sample: { first: 'Davon', last: 'Reed', result: 'W 35-21', opponent: 'Rockwall', date: 'Week 9', position: 'RB', school: 'Prosper', stats: [{ v: '182', l: 'Rush yds' }, { v: '3', l: 'TD' }, { v: '9.1', l: 'Yds / carry' }] },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 60 * u, wide = W > H;
      const photoH = H * (wide ? 1 : 0.6);
      photoOr(ctx, img(d.photo), wide ? W * 0.42 : 0, 0, wide ? W * 0.58 : W, photoH, s, d, a, UP(d.last || '').slice(0, 4));
      ctx.fillStyle = '#0b0b0c'; if (wide) ctx.fillRect(0, 0, W * 0.42, H);
      if (wide) ctx.fillStyle = grad(ctx, W * 0.42, 0, W * 0.62, 0, [[0, 'rgba(11,11,12,1)'], [1, 'rgba(11,11,12,0)']]);
      else ctx.fillStyle = grad(ctx, 0, photoH * 0.45, 0, photoH, [[0, 'rgba(11,11,12,0)'], [1, 'rgba(11,11,12,1)']]);
      ctx.fillRect(0, 0, W, H);
      if (!wide) { ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, photoH - 1, W, H - photoH + 1); }
      ctx.fillStyle = grad(ctx, 0, 0, 0, 220 * u, [[0, 'rgba(11,11,12,.75)'], [1, 'rgba(11,11,12,0)']]); ctx.fillRect(0, 0, W, 220 * u);
      // header
      ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = a.p(0, 0.4);
      const res = UP(d.result || 'W 35-21'); ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, 74 * u); ctx.fillStyle = s.accent; ctx.fillText(res, m, m + 66 * u);
      const rw = ctx.measureText(res).width;
      ctx.font = sf(800, 30 * u); setSpacing(ctx, 3 * u); ctx.fillStyle = '#fff'; ctx.fillText(UP('vs ' + (d.opponent || 'Opponent')), m + rw + 22 * u, m + 40 * u);
      ctx.font = mf(20 * u); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText(UP(d.date || ''), m + rw + 22 * u, m + 70 * u);
      ctx.globalAlpha = 1;
      brand(ctx, s, W - m, m + 40 * u, u, 'right');
      // name
      const nameTxt = disp(s, d.last || 'Last'), firstTxt = disp(s, d.first || '');
      const nameW = wide ? W * 0.42 - m * 2 : W - m * 2;
      const npx = fitPx(ctx, nameTxt, p => df(s, p), nameW, 200 * u);
      const ny = wide ? H * 0.46 : photoH - 10 * u;
      ctx.globalAlpha = a.p(0.2, 0.4); ctx.font = sf(700, 32 * u); setSpacing(ctx, 4 * u); ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillText([UP(firstTxt), UP(d.position), UP(d.school)].filter(Boolean).join('   ·   '), m, ny - npx * 0.86 - 18 * u); ctx.globalAlpha = 1;
      reveal(ctx, 0, ny + 8 * u, W, npx * 1.02, a.p(0.3, 0.5), () => { ctx.font = df(s, npx); setSpacing(ctx, 0); ctx.fillStyle = '#fff'; ctx.fillText(nameTxt, m - 3 * u, ny); });
      // stats
      const st = (d.stats || []).filter(x => x && (x.v || x.l)).slice(0, 4);
      const n = Math.max(1, st.length);
      const gx = m, gy = wide ? H * 0.55 : photoH + 60 * u, gw = (wide ? W * 0.42 : W) - m * 2, gh = wide ? H * 0.32 : H - gy - 110 * u;
      const cw = wide ? gw : gw / n;
      st.forEach((x, i) => {
        const p = a.p(0.55 + i * 0.12, 0.5);
        const cx = wide ? gx : gx + i * cw, cy = wide ? gy + i * (gh / n) : gy;
        const hgt = wide ? gh / n : gh;
        ctx.globalAlpha = p;
        if (i > 0) { ctx.fillStyle = 'rgba(255,255,255,.14)'; if (wide) ctx.fillRect(cx, cy - 6 * u, gw * p, 2 * u); else ctx.fillRect(cx - 1 * u, cy + 10 * u, 2 * u, hgt * 0.75 * p); }
        const vpx = Math.min(fitPx(ctx, String(x.v), q => df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, q), cw - 30 * u, wide ? hgt * 0.62 : 190 * u), wide ? hgt * 0.62 : 190 * u);
        ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, vpx); ctx.fillStyle = '#fff'; ctx.textAlign = wide ? 'left' : 'center';
        const tx = wide ? cx : cx + cw / 2;
        ctx.fillText(countUp(x.v, p), tx, cy + vpx * 0.95);
        ctx.font = mf(22 * u, 700); setSpacing(ctx, 2.5 * u); ctx.fillStyle = s.accent;
        if (wide) ctx.fillText(UP(x.l), cx + ctx.measureText('').width + Math.min(cw * 0.5, (vpx * String(x.v).length * 0.5)) + 30 * u, cy + vpx * 0.9);
        else ctx.fillText(UP(x.l), tx, cy + vpx * 0.95 + 44 * u);
        ctx.textAlign = 'left'; setSpacing(ctx, 0); ctx.globalAlpha = 1;
      });
      if (!wide) { ctx.fillStyle = s.accent; ctx.fillRect(m, H - 70 * u, 90 * u * a.p(1, 0.4), 6 * u); }
    }
  },
  {
    id: 'gameday', name: 'Gameday', group: 'graphic',
    fields: [PHOTO, { id: 'kicker', label: 'Big word', type: 'text', def: 'Gameday' }, { id: 'teamA', label: 'Our team', type: 'text' }, { id: 'teamB', label: 'Opponent', type: 'text' }, { id: 'logoA', label: 'Our logo', type: 'image' }, { id: 'logoB', label: 'Opponent logo', type: 'image' }, { id: 'colorB', label: 'Opponent color', type: 'color', def: '#3d8bff' }, { id: 'date', label: 'Date', type: 'text' }, { id: 'time', label: 'Time', type: 'text' }, { id: 'place', label: 'Place', type: 'text' }],
    sample: { kicker: 'Gameday', teamA: 'Prosper', teamB: 'Allen', date: 'Fri Sep 12', time: '7:30 PM', place: 'Children’s Health Stadium', colorB: '#3d8bff' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 60 * u;
      const ph = img(d.photo);
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H);
      if (ph) { photoOr(ctx, ph, 0, 0, W, H, s, d, a); ctx.fillStyle = 'rgba(8,8,9,.55)'; ctx.fillRect(0, 0, W, H); }
      const sp = a.p(0, 0.6), cB = d.colorB || '#3d8bff';
      ctx.save(); ctx.globalAlpha = ph ? 0.55 : 0.9;
      ctx.fillStyle = grad(ctx, 0, 0, W, 0, [[0, hexA(s.accent, 0.9)], [1, hexA(s.accent, 0.25)]]);
      ctx.beginPath(); ctx.moveTo(0, H * 0.32); ctx.lineTo(W * 0.62 * sp, H * 0.32); ctx.lineTo(W * 0.38 * sp, H * 0.78); ctx.lineTo(0, H * 0.78); ctx.fill();
      ctx.fillStyle = grad(ctx, W, 0, 0, 0, [[0, hexA(cB, 0.95)], [1, hexA(cB, 0.3)]]);
      ctx.beginPath(); ctx.moveTo(W, H * 0.32); ctx.lineTo(W - W * 0.38 * sp, H * 0.32); ctx.lineTo(W - W * 0.62 * sp, H * 0.78); ctx.lineTo(W, H * 0.78); ctx.fill();
      ctx.restore();
      grain(ctx, W, H, 0.07);
      brand(ctx, s, m, m + 10 * u, u);
      // big word, outline behind + solid
      const word = disp(s, d.kicker || 'Gameday');
      const wpx = fitPx(ctx, word, p => df(s, p), W - m * 2, 300 * u);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const wy = H * 0.27, p1 = a.p(0.15, 0.5);
      ctx.save(); ctx.globalAlpha = 0.35 * p1; ctx.font = df(s, wpx); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * u; ctx.strokeText(word, W / 2 + 12 * u, wy + 12 * u); ctx.restore();
      reveal(ctx, 0, wy + 10 * u, W, wpx, p1, () => { ctx.font = df(s, wpx); ctx.fillStyle = '#fff'; ctx.fillText(word, W / 2, wy); });
      // teams
      const ty = H * 0.55;
      const team = (name, logo, x, al, p) => {
        ctx.globalAlpha = p;
        if (logo) { const r = 120 * u, iw = logo.naturalWidth || logo.width, ih = logo.naturalHeight || logo.height, sc = Math.min(2 * r / iw, 2 * r / ih); ctx.drawImage(logo, x - iw * sc / 2, ty - 140 * u - ih * sc / 2, iw * sc, ih * sc); }
        const tp = fitPx(ctx, disp(s, name), q => df(s, q), W * 0.36, 110 * u);
        ctx.font = df(s, tp); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(disp(s, name), x, ty + (logo ? 30 * u : 0) + tp * 0.4);
        ctx.globalAlpha = 1;
      };
      team(d.teamA || 'Home', img(d.logoA), W * 0.25, 'center', a.p(0.4, 0.45));
      team(d.teamB || 'Away', img(d.logoB), W * 0.75, 'center', a.p(0.5, 0.45));
      const vs = a.back(0.6, 0.45); ctx.save(); ctx.translate(W / 2, ty); ctx.scale(vs, vs);
      ctx.beginPath(); ctx.arc(0, 0, 62 * u, 0, 7); ctx.fillStyle = '#0b0b0c'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * u; ctx.stroke();
      ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, 58 * u); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText('VS', 0, 4 * u); ctx.restore();
      // info bar
      const by = H - 190 * u, p3 = a.p(0.8, 0.4);
      ctx.globalAlpha = p3; ctx.fillStyle = '#fff'; ctx.fillRect(m, by, (W - m * 2), 110 * u);
      ctx.fillStyle = '#0b0b0c'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      const parts = [d.date, d.time, d.place].filter(Boolean).map(UP);
      setSpacing(ctx, 2 * u); ctx.font = sf(800, fitPx(ctx, parts.join('   /   ') || 'DATE   /   TIME   /   PLACE', q => sf(800, q), W - m * 2 - 90 * u, 40 * u));
      ctx.fillText(parts.join('   /   ') || 'DATE   /   TIME   /   PLACE', W / 2, by + 56 * u);
      ctx.globalAlpha = 1; ctx.textAlign = 'left'; setSpacing(ctx, 0);
    }
  },
  {
    id: 'quote', name: 'Quote card', group: 'graphic',
    fields: [PHOTO, { id: 'quote', label: 'Quote', type: 'textarea' }, { id: 'by', label: 'Who said it', type: 'text' }, { id: 'role', label: 'Their role', type: 'text' }],
    sample: { quote: 'I want to be somewhere that develops me as a player and as a man.', by: 'Marcus Ortiz', role: 'CB · Transfer portal' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 70 * u;
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H);
      const ph = img(d.photo);
      if (ph) { photoOr(ctx, ph, W * 0.4, 0, W * 0.6, H, s, { ...d, photoFx: { bw: true, ...(d.photoFx || {}) } }, a); ctx.fillStyle = grad(ctx, W * 0.4, 0, W, 0, [[0, 'rgba(11,11,12,1)'], [0.55, 'rgba(11,11,12,.55)'], [1, 'rgba(11,11,12,.15)']]); ctx.fillRect(W * 0.4, 0, W * 0.6, H); }
      grain(ctx, W, H, 0.06);
      brand(ctx, s, m, m + 10 * u, u);
      ctx.globalAlpha = a.p(0, 0.5); ctx.font = `400 ${420 * u}px "Instrument Serif",Georgia,serif`; ctx.fillStyle = s.accent; ctx.textBaseline = 'alphabetic'; ctx.fillText('“', m - 20 * u, H * 0.22 + 230 * u); ctx.globalAlpha = 1;
      const q = String(d.quote || 'Quote goes here.');
      const maxW = W * (ph ? 0.68 : 0.84), top = H * 0.3, maxH = H * 0.46;
      const { px, lines } = fitWrap(ctx, q, p => `italic 400 ${Math.round(p)}px "Instrument Serif",Georgia,serif`, maxW, 112 * u, 7, maxH);
      lines.forEach((ln, i) => {
        const p = a.p(0.2 + i * 0.08, 0.45); ctx.globalAlpha = p;
        ctx.font = `italic 400 ${Math.round(px)}px "Instrument Serif",Georgia,serif`; ctx.fillStyle = '#fff';
        ctx.fillText(ln, m, top + px * 1.02 * (i + 1) + 20 * u * (1 - p));
      });
      ctx.globalAlpha = a.p(0.6, 0.4);
      const by = top + px * 1.02 * lines.length + 80 * u;
      ctx.fillStyle = s.accent; ctx.fillRect(m, by - 34 * u, 60 * u, 5 * u);
      ctx.font = sf(800, 34 * u); setSpacing(ctx, 3 * u); ctx.fillStyle = '#fff'; ctx.fillText(UP(d.by || 'Name'), m, by + 20 * u);
      ctx.font = mf(21 * u); setSpacing(ctx, 1.5 * u); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillText(UP(d.role || ''), m, by + 60 * u);
      ctx.globalAlpha = 1; setSpacing(ctx, 0);
    }
  },
  {
    id: 'deal', name: 'NIL deal', group: 'graphic',
    fields: [PHOTO, ...NAMEF, { id: 'kicker', label: 'Kicker', type: 'text', def: 'NIL partnership' }, { id: 'brandName', label: 'Brand', type: 'text' }, { id: 'logo', label: 'Brand logo', type: 'image' }, { id: 'sub', label: 'Line under', type: 'text' }],
    sample: { first: 'Jordan', last: 'Vale', brandName: 'Raising Cane’s', kicker: 'NIL partnership', sub: 'Proud to team up with a hometown favorite' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 64 * u;
      photoOr(ctx, img(d.photo), 0, 0, W, H, s, d, a, '×');
      ctx.fillStyle = grad(ctx, 0, H * 0.35, 0, H, [[0, 'rgba(8,8,9,0)'], [0.6, 'rgba(8,8,9,.8)'], [1, 'rgba(8,8,9,1)']]); ctx.fillRect(0, 0, W, H);
      brand(ctx, s, m, m + 10 * u, u);
      const base = H - 170 * u;
      const A = disp(s, d.last || 'Athlete'), B = disp(s, d.brandName || 'Brand');
      const px = Math.min(fitPx(ctx, A, q => df(s, q), W - m * 2, 200 * u), fitPx(ctx, B, q => df(s, q), W - m * 2, 200 * u));
      chip(ctx, UP(d.kicker || 'NIL partnership'), m, base - px * 2.15 - 60 * u, u, s, a.p(0.1, 0.4), { px: 26 });
      ctx.textBaseline = 'alphabetic';
      reveal(ctx, 0, base - px * 1.1 + 8 * u, W, px * 1.02, a.p(0.3, 0.5), () => { ctx.font = df(s, px); ctx.fillStyle = '#fff'; ctx.fillText(A, m - 3 * u, base - px * 1.1); });
      ctx.font = df(s, px); const aw = ctx.measureText(A).width;
      const xp = a.back(0.55, 0.45), xs = Math.min(px * 0.55, 110 * u); ctx.save(); ctx.translate(Math.min(m + aw + xs * 0.75, W - m - xs * 0.5), base - px * 1.1 - px * 0.36); ctx.scale(xp, xp); ctx.font = sf(300, xs); ctx.fillStyle = s.accent; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText('×', 0, 0); ctx.restore();
      reveal(ctx, 0, base + 8 * u, W, px * 1.02, a.p(0.6, 0.5), () => { ctx.font = df(s, px); ctx.fillStyle = s.accent; ctx.fillText(B, m - 3 * u, base); });
      const logo = img(d.logo);
      if (logo) { const r = 90 * u, iw = logo.naturalWidth || logo.width, ih = logo.naturalHeight || logo.height, sc = Math.min(2 * r / iw, 2 * r / ih); ctx.globalAlpha = a.p(0.8, 0.4); ctx.drawImage(logo, W - m - iw * sc, m, iw * sc, ih * sc); ctx.globalAlpha = 1; }
      ctx.globalAlpha = a.p(0.85, 0.4); ctx.font = sf(600, 28 * u); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(d.sub || '', m, base + 70 * u); ctx.globalAlpha = 1;
    }
  },
  {
    id: 'news', name: 'Breaking news', group: 'graphic',
    fields: [PHOTO, { id: 'kicker', label: 'Tag', type: 'text', def: 'Breaking' }, { id: 'headline', label: 'Headline', type: 'textarea' }, { id: 'source', label: 'Source line', type: 'text' }],
    sample: { kicker: 'Breaking', headline: 'Marcus Ortiz is in the transfer portal after 41 tackles and 4 picks', source: 'via Legacy Sports Advisors' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 54 * u, wide = W > H;
      const foot = 92 * u, barTop = H * (wide ? 0.56 : 0.6);
      photoOr(ctx, img(d.photo), 0, 0, W, barTop + 40 * u, s, d, a, '');
      ctx.fillStyle = grad(ctx, 0, 0, 0, 200 * u, [[0, 'rgba(8,8,9,.6)'], [1, 'rgba(8,8,9,0)']]); ctx.fillRect(0, 0, W, 200 * u);
      brand(ctx, s, m, m + 6 * u, u);
      const p = a.p(0.1, 0.5);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, barTop + (H - foot - barTop) * (1 - p), W, (H - foot - barTop) * p);
      chip(ctx, UP(d.kicker || 'Breaking'), m, barTop - 28 * u, u, s, a.p(0.2, 0.4), { px: 28, h: 58 });
      const head = disp(s, d.headline || 'Headline goes here');
      const { px, lines } = fitWrap(ctx, head, q => df(s, q), W - m * 2, 118 * u, 4, H - foot - barTop - 90 * u);
      ctx.textBaseline = 'alphabetic';
      lines.forEach((ln, i) => {
        const y = barTop + 56 * u + px * 0.96 * (i + 1) - px * 0.12;
        reveal(ctx, 0, y + 10 * u, W, px, a.p(0.35 + i * 0.08, 0.45), () => { ctx.font = df(s, px); ctx.fillStyle = '#0b0b0c'; ctx.fillText(ln, m, y); });
      });
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, H - foot, W, foot);
      ctx.font = mf(21 * u, 700); setSpacing(ctx, 2 * u); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.textBaseline = 'middle';
      ctx.fillText(UP(d.source || ''), m, H - foot / 2);
      ctx.fillStyle = s.accent; ctx.fillRect(W - m - 120 * u * a.p(0.6, 0.5), H - foot / 2 - 3 * u, 120 * u * a.p(0.6, 0.5), 6 * u);
      setSpacing(ctx, 0);
    }
  },
  {
    id: 'list', name: 'Top list', group: 'graphic',
    fields: [PHOTO, { id: 'kicker', label: 'Kicker', type: 'text', def: 'Season best' }, { id: 'headline', label: 'Title', type: 'text' }, { id: 'list', label: 'Rows (text, value)', type: 'list' }],
    sample: { kicker: 'Season best', headline: 'Top games', list: [{ t: 'vs Rockwall', v: '182 yds' }, { t: 'at McKinney', v: '164 yds' }, { t: 'vs Allen', v: '151 yds' }, { t: 'at Frisco', v: '133 yds' }] },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 64 * u;
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H);
      const ph = img(d.photo);
      if (ph) { ctx.save(); ctx.globalAlpha = 0.32; photoOr(ctx, ph, W * 0.35, 0, W * 0.65, H * 0.5, s, { ...d, photoFx: { bw: true, ...(d.photoFx || {}) } }, a); ctx.restore(); ctx.fillStyle = grad(ctx, 0, 0, 0, H * 0.5, [[0.3, 'rgba(11,11,12,0)'], [1, 'rgba(11,11,12,1)']]); ctx.fillRect(0, 0, W, H * 0.5); ctx.fillStyle = grad(ctx, W * 0.35, 0, W * 0.75, 0, [[0, 'rgba(11,11,12,1)'], [1, 'rgba(11,11,12,0)']]); ctx.fillRect(W * 0.35, 0, W * 0.4, H * 0.5); }
      grain(ctx, W, H, 0.05);
      brand(ctx, s, m, m + 10 * u, u);
      chip(ctx, UP(d.kicker || 'Season best'), m, m + 90 * u, u, s, a.p(0.05, 0.4), { px: 24, h: 50 });
      const ttl = disp(s, d.headline || 'Top list'); const tp = fitPx(ctx, ttl, q => df(s, q), W - m * 2, 160 * u);
      const ty = m + 90 * u + 50 * u + 20 * u + tp * 0.9;
      reveal(ctx, 0, ty + 10 * u, W, tp, a.p(0.15, 0.5), () => { ctx.font = df(s, tp); ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.fillText(ttl, m - 3 * u, ty); });
      const rows = (d.list || []).filter(r => r && (r.t || r.v)).slice(0, 6);
      const top = ty + 70 * u, rh = Math.min(170 * u, (H - top - 90 * u) / Math.max(1, rows.length));
      rows.forEach((r, i) => {
        const p = a.p(0.4 + i * 0.1, 0.45), y = top + i * rh;
        ctx.globalAlpha = p;
        ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(m, y, (W - m * 2) * p, 2 * u);
        ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, rh * 0.62); ctx.fillStyle = s.accent; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1).padStart(2, '0'), m, y + rh / 2 + 4 * u);
        ctx.font = sf(700, Math.min(46 * u, rh * 0.3)); ctx.fillStyle = '#fff'; ctx.fillText(r.t || '', m + rh * 0.95, y + rh / 2);
        ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, Math.min(64 * u, rh * 0.42)); ctx.textAlign = 'right'; ctx.fillText(UP(r.v || ''), W - m, y + rh / 2 + 3 * u); ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      });
    }
  },
  {
    id: 'contact', name: 'Contact / closer', group: 'graphic',
    fields: [{ id: 'kicker', label: 'Kicker', type: 'text', def: 'Represented by' }, { id: 'headline', label: 'Big line', type: 'text', def: 'Legacy Sports Advisors' }, { id: 'lines', label: 'Contact lines', type: 'textarea' }, { id: 'name', label: 'Athlete', type: 'text' }],
    sample: { kicker: 'Represented by', headline: 'Legacy Sports Advisors', lines: 'Recruiting and NIL inquiries\nDM us or email the team', name: '' },
    draw(ctx, W, H, d, s, t, img) {
      const u = Math.min(W, H * 0.8) / 1080, a = anim(s, t), m = 70 * u;
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.06 * a.p(0, 0.8); mark(ctx, W * 0.42, H * 0.1, W * 0.75, '#fff', '#fff'); ctx.restore();
      grain(ctx, W, H, 0.06);
      const p = a.back(0.1, 0.5); ctx.save(); ctx.translate(m + 60 * u, H * 0.3); ctx.scale(p, p); mark(ctx, -60 * u, -60 * u, 120 * u, s.accent); ctx.restore();
      ctx.globalAlpha = a.p(0.3, 0.4); ctx.font = mf(24 * u, 700); setSpacing(ctx, 5 * u); ctx.fillStyle = s.accent; ctx.textBaseline = 'alphabetic'; ctx.fillText(UP(d.kicker || 'Represented by'), m, H * 0.45); ctx.globalAlpha = 1;
      const big = disp(s, d.headline || 'Legacy Sports Advisors');
      const { px, lines } = fitWrap(ctx, big, q => df(s, q), W - m * 2, 170 * u, 3);
      lines.forEach((ln, i) => { const y = H * 0.45 + 30 * u + px * 0.95 * (i + 1); reveal(ctx, 0, y + 10 * u, W, px, a.p(0.4 + i * 0.1, 0.5), () => { ctx.font = df(s, px); ctx.fillStyle = '#fff'; ctx.fillText(ln, m - 3 * u, y); }); });
      let y = H * 0.45 + 30 * u + px * 0.95 * lines.length + 80 * u;
      ctx.globalAlpha = a.p(0.8, 0.4); ctx.font = sf(600, 32 * u); ctx.fillStyle = 'rgba(255,255,255,.78)';
      for (const ln of String(d.lines || '').split('\n').filter(Boolean)) { ctx.fillText(ln, m, y); y += 48 * u; }
      if (d.name) { ctx.font = mf(22 * u); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillText(UP(d.name), m, H - m); }
      ctx.globalAlpha = 1; setSpacing(ctx, 0);
    }
  },
  /* ---------- video overlays (transparent) ---------- */
  {
    // text that stays on screen through a clip, like a native Instagram or TikTok caption (Avy's caption-style refs)
    id: 'hook', name: 'On-screen caption', group: 'overlay',
    fields: [{ id: 'text', label: 'Text', type: 'textarea' }, { id: 'kicker', label: 'Small line above (optional)', type: 'text' },
      { id: 'look', label: 'Look', type: 'select', options: ['outline', 'whitebox', 'brandbox', 'blackbox', 'tag'], def: 'whitebox' },
      { id: 'y', label: 'Height on screen (0 top, 1 bottom)', type: 'text', def: '0.72' }],
    sample: { text: 'The No. 1 CB in HS football working with the No. 1 CB in the NFL', look: 'whitebox' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, look = d.look || 'whitebox', acc = d.color || s.accent || '#c8ff3d';
      const pIn = 1, sc = 1; // the references show the caption from the very first frame, no animation
      const y = H * (parseFloat(d.y) || 0.72);
      const caps = look === 'brandbox' || look === 'blackbox' || look === 'tag' || look === 'whitebox';
      const txt = caps ? UP(d.text || '') : String(d.text || '');
      const font = look === 'outline' ? px => `600 ${px}px "Inter Tight","Helvetica Neue",Arial,sans-serif`
        : look === 'brandbox' ? px => `italic 900 ${px}px "Barlow Condensed",Impact,sans-serif`
          : look === 'tag' ? px => `800 ${px}px "Inter Tight",Arial,sans-serif`
            : px => `700 ${px}px "Barlow Condensed",Oswald,Impact,sans-serif`;
      const maxW = look === 'tag' ? W * 0.8 : look === 'outline' ? W * 0.86 : W * 0.76;
      const base = look === 'outline' ? 40 : look === 'brandbox' ? 62 : look === 'tag' ? 50 : 46;
      const { px, lines } = fitWrap(ctx, txt, font, maxW, base * u, 3);
      ctx.save(); ctx.globalAlpha = pIn; ctx.translate(look === 'tag' ? 0 : W / 2, y); ctx.scale(sc, sc);
      ctx.font = font(px); ctx.textBaseline = 'middle'; ctx.textAlign = look === 'tag' ? 'left' : 'center';
      const lh = px * (look === 'brandbox' ? 0.98 : 1.18), bh = lines.length * lh, lw = Math.max(...lines.map(l => ctx.measureText(l).width), 10);
      const rr = (x, yy, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r); ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.fill(); };
      if (look === 'brandbox') {
        // one white box around all the lines, the school color on the type and a small color block at the corner
        ctx.fillStyle = '#ffffff'; rr(-lw / 2 - px * 0.36, -bh / 2 - px * 0.2, lw + px * 0.72, bh + px * 0.4, px * 0.14);
        ctx.fillStyle = acc; ctx.fillRect(lw / 2 + px * 0.06, bh / 2 - px * 0.34, px * 0.5, px * 0.5);
      } else if (look === 'whitebox') {
        // one rounded box per line, like Instagram's text background
        ctx.fillStyle = '#ffffff';
        lines.forEach((l, i) => { const w = ctx.measureText(l).width; rr(-w / 2 - px * 0.32, -bh / 2 + i * lh - px * 0.02, w + px * 0.64, lh + px * 0.04, px * 0.22); });
      } else if (look === 'blackbox') {
        ctx.fillStyle = 'rgba(8,8,9,.82)'; rr(-lw / 2 - px * 0.4, -bh / 2 - px * 0.25, lw + px * 0.8, bh + px * 0.5, px * 0.12);
      } else if (look === 'tag' && d.kicker !== '') {
        ctx.fillStyle = acc; const k = UP(d.kicker || 'Legacy'); ctx.save(); ctx.font = mf(px * 0.42, 700); setSpacing(ctx, px * 0.06); const kw = ctx.measureText(k).width;
        ctx.fillRect(W * 0.08, -bh / 2 - px * 0.95, kw + px * 0.5, px * 0.62); ctx.fillStyle = onAccent(acc); ctx.fillText(k, W * 0.08 + px * 0.25, -bh / 2 - px * 0.63); ctx.restore();
      }
      lines.forEach((l, i) => {
        const ly = -bh / 2 + i * lh + lh / 2, lx = look === 'tag' ? W * 0.08 : 0;
        if (look === 'tag') { ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.16; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(l, lx, ly); }
        if (look === 'outline') { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = px * 0.18; ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.07; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(l, lx, ly); ctx.restore(); }
        ctx.fillStyle = look === 'whitebox' ? '#0b0b0c' : look === 'brandbox' ? (lum(acc) > 0.5 ? '#0b0b0c' : acc) : '#ffffff';
        ctx.fillText(l, lx, ly);
      });
      setSpacing(ctx, 0); ctx.restore();
    }
  },
  {
    // newspaper-style headline card (the "Generational" insert in Avy's mixtape reference)
    id: 'headline', name: 'Headline card (newspaper)', group: 'overlay', card: true,
    fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'word', label: 'Big word (optional)', type: 'text' }, { id: 'line', label: 'Small line', type: 'text' }],
    sample: { name: 'Jordan Vale', word: '', line: 'WR · Texas Tech' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, a = anim(s, t), acc = s.accent || '#ffd60a';
      ctx.fillStyle = '#ece8df'; ctx.fillRect(0, 0, W, H);
      // faint columns of print
      ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#111';
      for (let y = 60 * u; y < H; y += 22 * u) for (let x = 40 * u; x < W - 40 * u; x += (W - 80 * u) / 3) ctx.fillRect(x, y, (W - 80 * u) / 3 - 24 * u - ((y * 7) % 90) * u, 8 * u);
      ctx.restore(); grain(ctx, W, H, 0.12);
      // burst frames (game tape reference: a rapid run of different headlines, cropped in tight) zoom in and shift
      const zoom = (d.zoom ? +d.zoom : 1) * (a.still ? 1 : 1.08 - 0.08 * a.p(0, 1.6));
      ctx.save(); ctx.translate(W / 2 + (+d.ox || 0) * W, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
      const nm = String(d.name || 'Name'), faceName = d.face || 'anton';
      const big = faceName === 'anton' ? UP(d.word || nm.split(' ').slice(-1)[0]) : String(d.word || nm.split(' ').slice(-1)[0]);
      const face = faceName === 'serif' ? q => `700 ${Math.round(q)}px "Instrument Serif",Georgia,serif` : faceName === 'italic' ? q => `italic 700 ${Math.round(q)}px "Instrument Serif",Georgia,serif` : faceName === 'sans' ? q => `800 ${Math.round(q)}px "Inter Tight",Arial,sans-serif` : q => `400 ${Math.round(q)}px Anton,Impact,sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const bpx = fitPx(ctx, big, face, W * 0.92, 300 * u);
      ctx.font = face(bpx); ctx.fillStyle = '#111'; ctx.fillText(big, W / 2, H * 0.5);
      // the name in a serif, with a highlighter box
      const sp = 54 * u; ctx.font = `700 ${Math.round(sp)}px "Instrument Serif",Georgia,serif`;
      const label = d.word ? nm : UP(d.line || nm), lw = ctx.measureText(label).width, pw = a.p(0.25, 0.4);
      ctx.fillStyle = hexA(acc, 0.85); ctx.fillRect(W / 2 - lw / 2 - 14 * u, H * 0.5 + 34 * u, (lw + 28 * u) * pw, sp * 1.15);
      ctx.fillStyle = '#111'; ctx.fillText(label, W / 2, H * 0.5 + 34 * u + sp * 0.9);
      if (d.word && d.line) { ctx.font = mf(22 * u, 700); setSpacing(ctx, 4 * u); ctx.fillStyle = 'rgba(17,17,17,.7)'; ctx.fillText(UP(d.line), W / 2, H * 0.5 + 34 * u + sp * 2.1); }
      ctx.restore(); setSpacing(ctx, 0); ctx.textAlign = 'left';
    }
  },
  {
    // school-color end card that closes a highlight tape
    id: 'endcard', name: 'End card (school color)', group: 'overlay', card: true,
    fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'school', label: 'School', type: 'text' }, { id: 'color', label: 'Color', type: 'color', def: '#0b0b0c' }, { id: 'color2', label: 'Second color', type: 'color', def: '#ffffff' }],
    sample: { name: 'Jordan Vale', school: 'Texas Tech', color: '#CC0000', color2: '#ffffff' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, a = anim(s, t);
      const c1 = d.color || '#0b0b0c', c2 = d.color2 && d.color2.toLowerCase() !== c1.toLowerCase() ? d.color2 : '#ffffff';
      ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = grad(ctx, 0, 0, 0, H, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']]); ctx.fillRect(0, 0, W, H); grain(ctx, W, H, 0.08);
      const ink = lum(c1) > 0.6 ? '#0b0b0c' : '#ffffff';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const sc = UP(d.school || 'Legacy'), p1 = a.back(0.05, 0.5);
      ctx.save(); ctx.translate(W / 2, H * 0.47); ctx.scale(p1, p1);
      const px = fitPx(ctx, sc, q => `400 ${Math.round(q)}px Anton,Impact,sans-serif`, W * 0.8, 190 * u); ctx.font = `400 ${Math.round(px)}px Anton,Impact,sans-serif`;
      ctx.fillStyle = ink; ctx.fillText(sc, 0, 0); ctx.restore();
      ctx.globalAlpha = a.p(0.35, 0.4); ctx.fillStyle = lum(c2) > 0.6 && ink === '#ffffff' ? c2 : ink; ctx.fillRect(W / 2 - 60 * u, H * 0.47 + 34 * u, 120 * u, 6 * u);
      if (d.name) { ctx.font = sf(800, 40 * u); setSpacing(ctx, 8 * u); ctx.fillStyle = ink; ctx.fillText(UP(d.name), W / 2, H * 0.47 + 110 * u); }
      ctx.globalAlpha = 1; setSpacing(ctx, 0); ctx.textAlign = 'left';
      brand(ctx, { ...s, accent: lum(c1) > 0.6 ? '#0b0b0c' : c2 }, W / 2 - 170 * u, H - 120 * u, u, 'left', ink);
    }
  },
  {
    // white flash card with the player's name set wide, like the name drop in Avy's workout tape reference
    id: 'namecard', name: 'Name card (white)', group: 'overlay', card: true,
    fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'sub', label: 'Small line under', type: 'text' }],
    sample: { name: 'Isaiah Cole', sub: '' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, a = anim(s, t);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      const txt = UP(d.name || 'Name');
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      setSpacing(ctx, 14 * u);
      const px = fitPx(ctx, txt, q => `400 ${Math.round(q)}px "Archivo Black",Impact,sans-serif`, W * 0.62, 64 * u);
      ctx.font = `400 ${Math.round(px)}px "Archivo Black",Impact,sans-serif`;
      const jit = a.still ? 0 : (1 - a.p(0, 0.35)) * 18 * u;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillText(txt, W / 2 + 6 * u + jit, H / 2 + 3 * u);
      ctx.fillStyle = '#0b0b0c'; ctx.fillText(txt, W / 2 - jit * 0.5, H / 2);
      if (d.sub) { setSpacing(ctx, 6 * u); ctx.font = mf(20 * u, 700); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(UP(d.sub), W / 2, H / 2 + px * 0.9); }
      setSpacing(ctx, 0); ctx.textAlign = 'left';
    }
  },
  {
    id: 'title', name: 'Title card', group: 'overlay', card: true,
    fields: [{ id: 'kicker', label: 'Kicker', type: 'text' }, { id: 'headline', label: 'Title', type: 'text' }, { id: 'sub', label: 'Line under', type: 'text' }, { id: 'dim', label: 'Darken video', type: 'check', def: true }],
    sample: { kicker: 'Day 1', headline: 'Leg day', sub: 'Off-season grind' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, a = anim(s, t), m = 70 * u;
      if (d.dim !== false) { ctx.fillStyle = `rgba(8,8,9,${0.55 * a.p(0, 0.3)})`; ctx.fillRect(0, 0, W, H); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const hd = disp(s, d.headline || 'Title'); const px = fitPx(ctx, hd, q => df(s, q), W - m * 2, 240 * u);
      const cy = H / 2 + px * 0.3;
      if (d.kicker) { const kp = a.p(0.05, 0.35); ctx.globalAlpha = kp; ctx.font = sf(800, 34 * u); setSpacing(ctx, 8 * u); const kt = UP(d.kicker), kw = ctx.measureText(kt).width + 40 * u; ctx.fillStyle = s.accent; ctx.fillRect(W / 2 - kw / 2, cy - px - 80 * u, kw * kp, 58 * u); ctx.fillStyle = onAccent(s.accent); ctx.textBaseline = 'middle'; ctx.fillText(kt, W / 2 + 4 * u, cy - px - 50 * u); ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1; setSpacing(ctx, 0); }
      const sc = a.still ? 1 : 1.25 - 0.25 * a.back(0.1, 0.45);
      ctx.save(); ctx.translate(W / 2, cy); ctx.scale(sc, sc); ctx.globalAlpha = a.p(0.1, 0.25);
      ctx.font = df(s, px); ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30 * u; ctx.fillText(hd, 0, 0); ctx.restore();
      if (d.sub) { ctx.globalAlpha = a.p(0.4, 0.4); ctx.font = sf(600, 36 * u); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(d.sub, W / 2, cy + 70 * u); ctx.globalAlpha = 1; }
      ctx.textAlign = 'left';
    }
  },
  {
    id: 'lower', name: 'Lower third', group: 'overlay',
    fields: [{ id: 'name', label: 'Name', type: 'text' }, { id: 'role', label: 'Role', type: 'text' }],
    sample: { name: 'Marcus Ortiz', role: 'CB · Transfer portal' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, a = anim(s, t), m = 60 * u, wide = W > H;
      const y = wide ? H - 230 * u : H * 0.7;
      const p = a.p(0, 0.45), p2 = a.p(0.15, 0.4);
      ctx.font = df(s, 70 * u); const nt = disp(s, d.name || 'Name'); const nw = ctx.measureText(nt).width + 50 * u;
      ctx.fillStyle = s.accent; ctx.fillRect(m, y, 10 * u, 140 * u * p);
      ctx.fillStyle = 'rgba(11,11,12,.92)'; ctx.fillRect(m + 10 * u, y, nw * p, 86 * u);
      ctx.save(); ctx.beginPath(); ctx.rect(m + 10 * u, y, nw * p, 86 * u); ctx.clip(); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(nt, m + 34 * u, y + 47 * u); ctx.restore();
      if (d.role) { ctx.font = sf(700, 28 * u); setSpacing(ctx, 2 * u); const rt = UP(d.role), rw = ctx.measureText(rt).width + 46 * u; ctx.fillStyle = '#fff'; ctx.fillRect(m + 10 * u, y + 86 * u, rw * p2, 54 * u); ctx.save(); ctx.beginPath(); ctx.rect(m + 10 * u, y + 86 * u, rw * p2, 54 * u); ctx.clip(); ctx.fillStyle = '#0b0b0c'; ctx.fillText(rt, m + 34 * u, y + 114 * u); ctx.restore(); setSpacing(ctx, 0); }
    }
  },
  {
    id: 'statpop', name: 'Stat pop', group: 'overlay',
    fields: [{ id: 'value', label: 'Number', type: 'text' }, { id: 'label', label: 'Label', type: 'text' }, { id: 'pos', label: 'Where', type: 'select', options: ['center', 'top', 'bottom'], def: 'center' }],
    sample: { value: '182', label: 'Rushing yards' },
    draw(ctx, W, H, d, s, t) {
      const u = Math.min(W, H) / 1080, a = anim(s, t);
      const cy = d.pos === 'top' ? H * 0.22 : d.pos === 'bottom' ? H * 0.72 : H * 0.48;
      const p = a.back(0, 0.45);
      ctx.save(); ctx.translate(W / 2, cy); ctx.scale(p, p);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const v = countUp(d.value || '0', a.p(0, 0.8));
      ctx.font = df({ ...s, font: s.font === 'serif' ? 'anton' : s.font }, 300 * u); ctx.lineWidth = 14 * u; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineJoin = 'round'; ctx.strokeText(v, 0, 0); ctx.fillStyle = s.accent; ctx.fillText(v, 0, 0);
      ctx.font = sf(800, 44 * u); setSpacing(ctx, 6 * u); ctx.lineWidth = 8 * u; ctx.strokeText(UP(d.label || ''), 0, 70 * u); ctx.fillStyle = '#fff'; ctx.fillText(UP(d.label || ''), 0, 70 * u);
      ctx.restore(); setSpacing(ctx, 0);
    }
  }
];
export const TPL = Object.fromEntries(TEMPLATES.map(t => [t.id, t]));
export const GRAPHIC_TEMPLATES = TEMPLATES.filter(t => t.group === 'graphic');
export const OVERLAY_TEMPLATES = TEMPLATES.filter(t => t.group === 'overlay');

export function defaults(tid, rotate = true) {
  const t = TPL[tid]; const d = {};
  for (const f of t?.fields || []) if (f.def !== undefined) d[f.id] = f.def;
  if (rotate && t?.init) Object.assign(d, t.init());   // e.g. the portal letter picks its next layout in the rotation
  return d;
}

/* ---------- free layers (Canva-style text, shapes, images on top) ---------- */
export function drawLayers(ctx, W, H, layers = [], s, img) {
  for (const L of layers) {
    if (L.hidden) continue;
    ctx.save(); ctx.globalAlpha = L.opacity ?? 1;
    const x = L.x * W, y = L.y * H, w = L.w * W, h = L.h * H;
    ctx.translate(x + w / 2, y + h / 2); if (L.rot) ctx.rotate(L.rot * Math.PI / 180); ctx.translate(-w / 2, -h / 2);
    if (L.type === 'rect') { ctx.fillStyle = L.color || s.accent; ctx.fillRect(0, 0, w, h); }
    else if (L.type === 'image') { const im = img(L.src); if (im) { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, sc = Math.min(w / iw, h / ih); ctx.drawImage(im, (w - iw * sc) / 2, (h - ih * sc) / 2, iw * sc, ih * sc); } else { ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.setLineDash([8, 8]); ctx.strokeRect(0, 0, w, h); } }
    else if (L.type === 'text') {
      const fam = L.font || 'display';
      const fontFn = px => fam === 'display' ? df(s, px) : fam === 'mono' ? mf(px, 700) : fam === 'serif' ? `italic 400 ${Math.round(px)}px "Instrument Serif",Georgia,serif` : sf(L.weight || 800, px);
      const txt = L.upper === false || fam === 'serif' ? String(L.text || '') : UP(L.text || '');
      const { px, lines } = fitWrap(ctx, txt, fontFn, w, (L.size || 0.08) * H, 6, h);
      ctx.font = fontFn(px); ctx.fillStyle = L.color || '#fff'; ctx.textBaseline = 'top';
      ctx.textAlign = L.align || 'left'; const ax = L.align === 'center' ? w / 2 : L.align === 'right' ? w : 0;
      if (L.stroke) { ctx.lineWidth = px * 0.08; ctx.strokeStyle = L.stroke; ctx.lineJoin = 'round'; lines.forEach((ln, i) => ctx.strokeText(ln, ax, i * px * 1.02)); }
      if (L.bg) { ctx.save(); ctx.fillStyle = L.bg; lines.forEach((ln, i) => { const lw = ctx.measureText(ln).width; const bx = L.align === 'center' ? (w - lw) / 2 : L.align === 'right' ? w - lw : 0; ctx.fillRect(bx - px * 0.2, i * px * 1.02 - px * 0.08, lw + px * 0.4, px * 1.1); }); ctx.restore(); }
      lines.forEach((ln, i) => ctx.fillText(ln, ax, i * px * 1.02));
    }
    ctx.restore();
  }
}

/* Draw a full slide: template, then layers, then a light grain so everything sits together. */
export function drawSlide(ctx, W, H, slide, style, t, img) {
  const tpl = TPL[slide.template] || TPL.commit;
  const s = { accent: '#c8ff3d', font: 'anton', motion: 'full', ...style, ...(slide.style || {}) };
  ctx.save(); ctx.clearRect(0, 0, W, H);
  if (!tpl.card && tpl.group === 'overlay') { ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H); }
  tpl.draw(ctx, W, H, { ...slide.data }, s, t, img);
  drawLayers(ctx, W, H, slide.layers, s, img);
  if (tpl.group === 'graphic' && s.grain !== false) grain(ctx, W, H, 0.045);
  ctx.restore();
}
export function slideLength(slide, style) { const m = (slide.style?.motion || style?.motion || 'full'); return m === 'none' ? 0 : m === 'subtle' ? 2.2 : 2.8; }
