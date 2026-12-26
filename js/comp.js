// Player comparison graphic, v2 (Dec 26): each layout follows one of Avy's 5 references closely. Old version: js/comp-v1.js.
// versus: a 50/50 split, each side in its own school's colors, with matching stat columns.
// lineup: 2 to 5 full-body cutouts against a height ruler, CBS style.
// sundays: our client next to college and pro players on a zoomed-in ruler, the client in the brand color.
// procomp: a diagonal X split, a prospect against a pro, with measurables side by side.
// The layout rotates for two-player comps; three or more players always get a height lineup.
import { findSchool, isCutout, fadedPhoto, cutout, cover, grain, setSpacing, dims, rgba, lum, mix, lg } from './letter.js';
import { rotate } from './rotate.js';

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

    if (lay === 'versus') { // USC / Ohio State: Lemon vs Smith
      const sts = [(d.stats || []).filter(x => x && (x.v || x.l)).slice(0, 3), (d.stats2 || []).filter(x => x && (x.v || x.l)).slice(0, 3)];
      const gold = '#f5d33a';
      [0, 1].forEach(i => {
        const p = P[i], x0 = i * W / 2, w = W / 2, c1 = p.school?.c1 || (i ? '#5a5a5f' : '#2a2a2e'), deep = mix(c1, '#000', 0.4);
        ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, H); ctx.clip();
        ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, mix(c1, '#fff', 0.05)], [1, deep]]); ctx.fillRect(x0, 0, w, H);
        if (p.im) {
          if (isCutout(p.im)) { const [iw, ih] = dims(p.im), keep = ih / iw > 1.7 ? 0.55 : 1, hh = H * 0.8, ww = Math.min(w * 1.35, hh * iw / (ih * keep)); ctx.drawImage(p.im, 0, 0, iw, ih * keep, x0 + w / 2 - ww / 2, H * 0.02, ww, ww * ih * keep / iw); }
          else cover(ctx, p.im, x0, 0, w, H * 0.86, { x: 0.5, y: 0.18 });
        }
        ctx.fillStyle = lg(ctx, 0, H * 0.42, 0, H, [[0, rgba(deep, 0)], [0.3, rgba(c1, 0.55)], [0.6, rgba(deep, 0.92)], [1, deep]]); ctx.fillRect(x0, 0, w, H);
        grain(ctx, W, H, 0.05);
        const cx = x0 + w / 2;
        // logo in a white frame
        const bw = w * 0.5, bh = H * 0.075, by = H * 0.572;
        ctx.fillStyle = rgba(deep, 0.55); ctx.fillRect(cx - bw / 2, by, bw, bh); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5 * u; ctx.strokeRect(cx - bw / 2, by, bw, bh);
        if (p.logo) logo(ctx, keyLogo(p.logo), cx, by + bh * 0.1, bh * 0.8); else txt(UP(p.school?.name || p.team || ''), cx, by + bh * 0.68, AN(fit(ctx, UP(p.school?.name || p.team || ''), AN, bw * 0.85, bh * 0.6)), '#fff', 'center');
        // last name with a hard drop shadow
        const last = UP(p.name.split(' ').slice(-1)[0]), npx = fit(ctx, last, AN, w * 0.86, 150 * u);
        ctx.save(); ctx.font = AN(npx); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillText(last, cx + 6 * u, H * 0.775 + 6 * u); ctx.fillStyle = '#fff'; ctx.fillText(last, cx, H * 0.775); ctx.restore();
        // stats tag
        const tag = UP(d.heading || 'Season stats'), tpx = fit(ctx, tag, q => BC(q, 700), w * 0.76, 38 * u); ctx.font = BC(tpx, 700); const tw = ctx.measureText(tag).width + 30 * u;
        ctx.fillStyle = gold; ctx.fillRect(cx - tw / 2, H * 0.792, tw, H * 0.046); txt(tag, cx, H * 0.792 + H * 0.046 * 0.75, BC(tpx, 700), '#141414', 'center');
        const st = sts[i], n = Math.max(1, st.length), cw = (w - 24 * u) / n;
        st.forEach((x, k) => {
          const sx = x0 + 12 * u + cw * k + cw / 2;
          if (k) { ctx.fillStyle = gold; ctx.fillRect(x0 + 12 * u + cw * k - 1.5 * u, H * 0.858, 3 * u, H * 0.07); }
          ctx.save(); ctx.font = AN(fit(ctx, String(x.v), AN, cw * 0.86, 100 * u)); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(x.v, sx + 4 * u, H * 0.925 + 4 * u); ctx.fillStyle = '#fff'; ctx.fillText(x.v, sx, H * 0.925); ctx.restore();
          ctx.fillStyle = gold; ctx.fillRect(sx - cw * 0.45, H * 0.938, cw * 0.9, H * 0.047); txt(UP(x.l), sx, H * 0.938 + H * 0.047 * 0.77, BC(fit(ctx, UP(x.l), q => BC(q, 700), cw * 0.82, 38 * u), 700), '#141414', 'center');
        });
        ctx.restore();
      });
      ctx.fillStyle = gold; ctx.fillRect(W / 2 - 2.5 * u, 0, 5 * u, H);
    }

    else if (lay === 'lineup') { // CBS Sports: starting QBs by height
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      txt('LEGACY SPORTS ADVISORS', W / 2, H * 0.03, IT(15 * u, 800), '#141416', 'center', 0.3 * u);
      const head = UP(d.headline || 'Legacy clients by height'), words = head.split(' ');
      const lastWord = words.length > 1 ? words.pop() : head, firstLine = words.join(' ');
      const lgx = W * 0.03, lgw = W * 0.155, lgy = H * 0.055, lgh = H * 0.15; // shield badge
      ctx.save(); ctx.beginPath(); ctx.moveTo(lgx, lgy); ctx.lineTo(lgx + lgw, lgy); ctx.lineTo(lgx + lgw, lgy + lgh * 0.62); ctx.quadraticCurveTo(lgx + lgw, lgy + lgh * 0.9, lgx + lgw / 2, lgy + lgh); ctx.quadraticCurveTo(lgx, lgy + lgh * 0.9, lgx, lgy + lgh * 0.62); ctx.closePath();
      ctx.fillStyle = '#0d0d0f'; ctx.fill(); ctx.lineWidth = 5 * u; ctx.strokeStyle = brand; ctx.stroke(); ctx.restore();
      txt('LEGACY', lgx + lgw / 2, lgy + lgh * 0.42, AB(fit(ctx, 'LEGACY', AB, lgw * 0.78, 30 * u)), '#fff', 'center'); txt('SPORTS', lgx + lgw / 2, lgy + lgh * 0.6, IT(16 * u, 800), brand, 'center', 2 * u); txt('ADVISORS', lgx + lgw / 2, lgy + lgh * 0.74, IT(12 * u, 700), '#fff', 'center', 1.5 * u);
      const tx = W * 0.215, tw = W * 0.76;
      if (firstLine) { const f1 = fit(ctx, firstLine, AN, tw, 112 * u); ctx.save(); ctx.font = AN(f1); const w1 = ctx.measureText(firstLine).width; ctx.translate(tx, H * 0.125); ctx.scale(Math.min(1.25, tw / w1), 1); txt(firstLine, 0, 0, AN(f1), '#0d0d0f', 'left', -1 * u); ctx.restore(); }
      { const f2 = 120 * u; ctx.save(); ctx.font = AB(f2); const w2 = ctx.measureText(lastWord).width; ctx.translate(tx, H * (firstLine ? 0.215 : 0.16)); ctx.scale(tw / w2, firstLine ? 0.86 : 1.2); txt(lastWord, 0, 0, AB(f2), '#0d0d0f', 'left'); ctx.restore(); }
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 76;
      const n = P.length, colW = W / n, floor = H * 0.985, ceil = H * 0.315;
      const topIn = Math.ceil((max + 2) / 6) * 6, pxIn = (floor - ceil) / topIn, yOf = inch => floor - inch * pxIn;
      // labels
      P.forEach((p, i) => { const cx = colW * i + colW / 2; if (p.logo) logo(ctx, keyLogo(p.logo), cx, H * 0.233, H * 0.026); txt(UP(p.name), cx, H * 0.276, BC(fit(ctx, UP(p.name), q => BC(q, 700), colW * 0.92, 28 * u), 700), '#141416', 'center'); txt(p.htText ? p.htText.replace(/(\d)'(\d+)$/, "$1'$2\"") : (p.ht ? ft(p.ht) : ''), cx, H * 0.3, BC(32 * u, 800, true), '#141416', 'center'); });
      ctx.fillStyle = '#2a2a2e'; ctx.fillRect(0, H * 0.311, W, 3 * u);
      // ruler: wide light bands every 6 inches
      for (let inch = 6; inch <= topIn; inch += 6) { const y = yOf(inch); if (y < ceil) continue; ctx.fillStyle = '#d9d9dc'; ctx.fillRect(0, y - 2.5 * u, W, 5 * u); ctx.fillStyle = '#efeff1'; ctx.fillRect(0, y + 2.5 * u, W, 4 * u); }
      P.forEach((p, i) => { const cx = colW * i + colW / 2, ht = p.ht || max; standing(ctx, p, cx, floor, floor - yOf(ht), colW * 1.05); });
    }

    else if (lay === 'sundays') { // Built for Sundays
      ctx.fillStyle = '#f6f6f7'; ctx.fillRect(0, 0, W, H);
      const head = d.headline || 'Built for Sundays', words = head.split(' '), a = UP(words[0]), b = UP(words.slice(1).join(' '));
      const hpx = fit(ctx, a + ' ' + b, q => IT(q, 800, true), W * 0.84, 108 * u); ctx.font = IT(hpx, 800, true); const aw = ctx.measureText(a + ' ').width, bw = ctx.measureText(b).width, hx = W / 2 - (aw + bw) / 2;
      txt(a + ' ', hx, H * 0.082, IT(hpx, 800, true), brand, 'left', -1 * u); txt(b, hx + aw, H * 0.082, IT(hpx, 800, true), '#0d0d0f', 'left', -1 * u);
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 73, min = hts.length ? Math.min(...hts) : 70;
      const n = P.length, colW = W * 0.94 / n, x0 = W * 0.03, floor = H * 0.965;
      P.forEach((p, i) => {
        const cx = x0 + colW * i + colW / 2, hi = i === 0 && d.client !== false, col = hi ? brand : '#4a4a50';
        const tag = UP(p.tag || p.school?.name || p.team || '');
        if (tag) { const tpx = fit(ctx, tag, q => BC(q, 700), colW * 0.78, 31 * u); ctx.font = BC(tpx, 700); const tw = ctx.measureText(tag).width + 36 * u, th = 48 * u, ty = H * 0.103; ctx.fillStyle = hi ? brand : '#4b4b50'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - tw / 2, ty, tw, th, th / 2); else ctx.rect(cx - tw / 2, ty, tw, th); ctx.fill(); txt(tag, cx, ty + th * 0.72, BC(tpx, 700), hi ? '#0d1b2a' : '#fff', 'center', 0.5 * u); }
        txt(UP(p.name), cx, H * 0.195, BC(fit(ctx, UP(p.name), q => BC(q, 600), colW * 0.94, 64 * u), 600), col, 'center');
        txt([p.htText ? p.htText.replace(/(\d)'(\d+)$/, "$1'$2\"") : (p.ht ? ft(p.ht) : ''), p.wt ? p.wt + ' lbs' : ''].filter(Boolean).join('  |  '), cx, H * 0.245, BC(44 * u, 700), col, 'center');
      });
      // a few marked inches, spread out so small differences read clearly
      const range = Math.max(3, max - min), step = range > 5 ? Math.ceil(range / 5) : 1, marks = [];
      for (let inch = max; inch >= max - range; inch -= step) marks.push(inch);
      const yTop = H * 0.295, pxIn = Math.min(36 * u, (H * 0.13) / range), yOf = inch => yTop + (max - inch) * pxIn;
      ctx.strokeStyle = '#141416'; ctx.lineWidth = 2.6 * u;
      marks.forEach(inch => { const y = yOf(inch), lab = ft(inch).replace('"', '\u201d').replace("'", '\u2019'); ctx.beginPath(); ctx.moveTo(W * 0.085, y); ctx.lineTo(W * 0.885, y); ctx.stroke(); txt(lab, W * 0.01, y + 14 * u, IT(42 * u, 400, true), '#141416', 'left'); txt(lab, W * 0.99, y + 14 * u, IT(42 * u, 400, true), '#141416', 'right'); });
      ctx.save(); const sh = ctx.createRadialGradient(W / 2, floor, 10, W / 2, floor, W * 0.55); sh.addColorStop(0, 'rgba(0,0,0,.2)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.setTransform(1, 0, 0, 0.1, 0, floor * 0.9); ctx.fillRect(0, floor - W, W, W * 2); ctx.restore();
      P.forEach((p, i) => { const cx = x0 + colW * i + colW / 2, ht = p.ht || max; standing(ctx, p, cx, floor, floor - yOf(ht), colW * 1.05); });
    }

    else { // procomp: Indiana / NFL X split
      const [a, b] = P, ca = a.school?.c1 || '#4d2a84', cb = b.school?.c1 || '#a71930', band = mix(ca, '#000', 0.05), edge = mix(ca, '#000', 0.55);
      ctx.fillStyle = '#efefee'; ctx.fillRect(0, 0, W, H); grain(ctx, W, H, 0.06);
      const tri = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.closePath(); };
      const side = (pts, im, x, c) => { ctx.save(); tri(pts); ctx.clip(); ctx.fillStyle = mix(c, '#000', 0.35); ctx.fillRect(0, 0, W, H); if (im) { if (isCutout(im)) { const [iw, ih] = dims(im), keep = ih / iw > 1.7 ? 0.5 : 1, hh = H * 0.62, ww = hh * iw / (ih * keep); ctx.drawImage(im, 0, 0, iw, ih * keep, x * W - ww / 2, H * 0.19, ww, hh); } else { ctx.save(); ctx.filter = 'blur(16px) brightness(.6)'; cover(ctx, im, x * W - W * 0.3, 0, W * 0.6, H, { x: 0.5, y: 0.3 }); ctx.restore(); fadedPhoto(ctx, im, x * W - W * 0.27, H * 0.13, W * 0.54, H * 0.74, {}, { t: 0.12, b: 0.12, l: 0.06, r: 0.06 }, { x: 0.5, y: 0.2 }); } } ctx.restore(); };
      side([[0, 0], [0.5, 0.5], [0, 1]], a.im, 0.24, ca); side([[1, 0], [0.5, 0.5], [1, 1]], b.im, 0.76, cb);
      // the X: dark edges, team-color band
      for (const [x1, y1, x2, y2] of [[-0.02, -0.02, 1.02, 1.02], [1.02, -0.02, -0.02, 1.02]]) {
        ctx.lineCap = 'butt'; ctx.strokeStyle = edge; ctx.lineWidth = 46 * u; ctx.beginPath(); ctx.moveTo(x1 * W, y1 * H); ctx.lineTo(x2 * W, y2 * H); ctx.stroke();
        ctx.strokeStyle = band; ctx.lineWidth = 26 * u; ctx.beginPath(); ctx.moveTo(x1 * W, y1 * H); ctx.lineTo(x2 * W, y2 * H); ctx.stroke();
      }
      // top and bottom wedges
      ctx.fillStyle = '#efefee'; tri([[0.07, 0], [0.93, 0], [0.5, 0.43]]); ctx.fill(); tri([[0.07, 1], [0.93, 1], [0.5, 0.57]]); ctx.fill();
      ctx.save(); tri([[0.07, 0], [0.93, 0], [0.5, 0.43]]); ctx.clip(); grain(ctx, W, H, 0.06); ctx.restore(); ctx.save(); tri([[0.07, 1], [0.93, 1], [0.5, 0.57]]); ctx.clip(); grain(ctx, W, H, 0.06); ctx.restore();
      const gray = 'grayscale(1) brightness(.55) contrast(1.1)';
      [[a, W * 0.34], [b, W * 0.66]].forEach(([p, x]) => { if (p.logo) { ctx.save(); ctx.filter = gray; logo(ctx, keyLogo(p.logo), x, H * 0.04, W * 0.19); ctx.restore(); } else txt(UP(p.school?.name || p.team || ''), x, H * 0.13, AN(fit(ctx, UP(p.school?.name || p.team || ''), AN, W * 0.22, 80 * u)), '#5d5f5c', 'center'); });
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(W / 2 - 1 * u, H * 0.04, 2 * u, H * 0.17);
      // diamonds with logos
      const dia = (x, c, lgim) => { ctx.save(); ctx.translate(x, H * 0.5); ctx.rotate(Math.PI / 4); const sz = 128 * u; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18 * u; ctx.fillStyle = lg(ctx, -sz / 2, -sz / 2, sz / 2, sz / 2, [[0, mix(c, '#fff', 0.15)], [1, mix(c, '#000', 0.3)]]); ctx.fillRect(-sz / 2, -sz / 2, sz, sz); ctx.shadowColor = 'transparent'; ctx.strokeStyle = mix(c, '#000', 0.55); ctx.lineWidth = 6 * u; ctx.strokeRect(-sz / 2, -sz / 2, sz, sz); ctx.restore(); if (lgim) { ctx.save(); ctx.filter = 'brightness(0) invert(1)'; logo(ctx, keyLogo(lgim), x, H * 0.5 - 48 * u, 96 * u); ctx.restore(); } };
      dia(W * 0.405, ca, a.logo); dia(W * 0.595, cb, b.logo);
      // title, names, measurables
      const y = H * 0.725; const title = UP(d.headline || 'Legacy comparisons'), tpx = fit(ctx, title, q => BC(q, 800), W * 0.36, 52 * u);
      txt(title, W / 2, y, BC(tpx, 800), '#141416', 'center'); ctx.font = BC(tpx, 800); const lw = ctx.measureText(title).width;
      ctx.fillStyle = '#141416'; [y + 10 * u, y + 46 * u, y + 82 * u].forEach(yy => ctx.fillRect(W / 2 - lw / 2, yy, lw, 2.5 * u));
      txt(UP(a.name), W / 2, y + 38 * u, BC(fit(ctx, UP(a.name), q => BC(q, 700), lw, 28 * u), 700), '#141416', 'center', 3 * u);
      txt(UP(b.name), W / 2, y + 74 * u, BC(fit(ctx, UP(b.name), q => BC(q, 700), lw, 28 * u), 700), '#141416', 'center', 3 * u);
      const rows = [['HT', a.htText || (a.ht ? ft(a.ht) : ''), b.htText || (b.ht ? ft(b.ht) : '')], ['WT', a.wt, b.wt], ['', a.tag, b.tag]].filter(r => r[1] || r[2]);
      rows.forEach((r, i) => { const yy = y + 150 * u + i * 44 * u; txt(`${r[0] ? r[0] + ': ' : ''}${r[1] || '-'}`, W / 2 - 12 * u, yy, BC(38 * u, 700), '#141416', 'right'); txt(`${r[0] ? r[0] + ': ' : ''}${r[2] || '-'}`, W / 2 + 12 * u, yy, BC(38 * u, 700), '#141416', 'left'); });
      ctx.fillStyle = '#141416'; ctx.fillRect(W / 2 - 1.2 * u, y + 112 * u, 2.4 * u, Math.max(1, rows.length) * 44 * u + 4 * u);
      ctx.textAlign = 'left';
    }
    ctx.restore(); setSpacing(ctx, 0);
  }
};
