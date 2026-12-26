// Player comparison graphic, v3 (Dec 26): same pro finish as Avy's 5 references, but each layout is its own design.
// Close-to-reference version: js/comp-v2.js (branch v-stat-comp-close-to-refs); first version: js/comp-v1.js.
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

    if (lay === 'versus') { // tale of the tape: two photos on top, one shared stat table below
      const sts = [(d.stats || []).filter(x => x && (x.v || x.l)).slice(0, 4), (d.stats2 || []).filter(x => x && (x.v || x.l)).slice(0, 4)];
      const gold = '#f5d33a', split = H * 0.6;
      [0, 1].forEach(i => {
        const p = P[i], x0 = i * W / 2, w = W / 2, c1 = p.school?.c1 || (i ? '#5a5a5f' : '#2a2a2e'), deep = mix(c1, '#000', 0.45);
        ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, split); ctx.clip();
        ctx.fillStyle = lg(ctx, 0, 0, 0, split, [[0, mix(c1, '#fff', 0.05)], [1, deep]]); ctx.fillRect(x0, 0, w, split);
        if (p.im) { if (isCutout(p.im)) { const [iw, ih] = dims(p.im), keep = ih / iw > 1.7 ? 0.55 : 1, ww = Math.min(w * 1.2, split * 0.95 * iw / (ih * keep)); ctx.drawImage(p.im, 0, 0, iw, ih * keep, x0 + w / 2 - ww / 2, split - ww * ih * keep / iw, ww, ww * ih * keep / iw); } else cover(ctx, p.im, x0, 0, w, split, { x: 0.5, y: 0.2 }); }
        ctx.fillStyle = lg(ctx, 0, split * 0.55, 0, split, [[0, rgba(deep, 0)], [1, rgba(deep, 0.95)]]); ctx.fillRect(x0, 0, w, split);
        const last = UP(p.name.split(' ').slice(-1)[0]), first = UP(p.name.split(' ').slice(0, -1).join(' '));
        const npx = fit(ctx, last, AN, w * 0.84, 120 * u), cx = x0 + w / 2;
        txt(first, cx, split - npx * 0.98 - 14 * u, BC(30 * u, 700), 'rgba(255,255,255,.9)', 'center', 5 * u);
        ctx.save(); ctx.font = AN(npx); ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(last, cx + 5 * u, split - 22 * u + 5 * u); ctx.fillStyle = '#fff'; ctx.fillText(last, cx, split - 22 * u); ctx.restore();
        if (p.logo) { ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(i ? W - 70 * u : 70 * u, 70 * u, 46 * u, 0, 7); ctx.fill(); ctx.restore(); logo(ctx, keyLogo(p.logo), i ? W - 70 * u : 70 * u, 70 * u - 28 * u, 56 * u); }
        ctx.restore();
      });
      ctx.fillStyle = gold; ctx.fillRect(W / 2 - 2.5 * u, 0, 5 * u, split);
      // the table
      ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, split, W, H - split); grain(ctx, W, H, 0.04);
      ctx.fillStyle = gold; ctx.fillRect(0, split, W, 5 * u);
      const tag = UP(d.heading || 'Season stats'), tpx = fit(ctx, tag, q => BC(q, 700), W * 0.6, 34 * u); ctx.font = BC(tpx, 700); const tw = ctx.measureText(tag).width + 40 * u;
      ctx.fillStyle = gold; ctx.fillRect(W / 2 - tw / 2, split + 28 * u, tw, 48 * u); txt(tag, W / 2, split + 28 * u + 36 * u, BC(tpx, 700), '#141414', 'center', 1 * u);
      const rows = Math.max(sts[0].length, sts[1].length, 1), top = split + 100 * u, rh = Math.min(110 * u, (H - top - 30 * u) / rows);
      const ca = P[0].school?.c1, cb = P[1].school?.c1, tint = c => c && lum(c) > 0.12 ? mix(c, '#ffffff', 0.55) : '#ffffff';
      for (let k = 0; k < rows; k++) {
        const y = top + k * rh, a = sts[0][k], b = sts[1][k], label = UP((a && a.l) || (b && b.l) || '');
        if (k) { ctx.fillStyle = 'rgba(245,211,58,.25)'; ctx.fillRect(W * 0.06, y, W * 0.88, 1.5 * u); }
        const vpx = Math.min(92 * u, rh * 0.8);
        if (a) txt(String(a.v), W * 0.2, y + rh * 0.78, AN(fit(ctx, String(a.v), AN, W * 0.26, vpx)), tint(ca), 'center');
        if (b) txt(String(b.v), W * 0.8, y + rh * 0.78, AN(fit(ctx, String(b.v), AN, W * 0.26, vpx)), tint(cb), 'center');
        txt(label, W / 2, y + rh * 0.62, BC(fit(ctx, label, q => BC(q, 700), W * 0.3, 32 * u), 700), gold, 'center', 2 * u);
      }
    }

    else if (lay === 'lineup') { // height lineup: dark stage, headline below, names under the feet
      ctx.fillStyle = '#0c0c0e'; ctx.fillRect(0, 0, W, H);
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 76;
      const n = P.length, colW = W * 0.9 / n, x0 = W * 0.04, floor = H * 0.74, ceil = H * 0.06;
      const topIn = Math.ceil((max + 3) / 6) * 6, pxIn = (floor - ceil) / topIn, yOf = inch => floor - inch * pxIn;
      for (let inch = 6; inch <= topIn; inch += 6) { const y = yOf(inch); ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fillRect(0, y - 1 * u, W * 0.9, 2 * u); txt(ft(inch).replace('"', '”'), W * 0.985, y + 6 * u, BC(17 * u, 600), 'rgba(255,255,255,.45)', 'right'); }
      P.forEach((p, i) => { const cx = x0 + colW * i + colW / 2, c = p.school?.c1 || brand; ctx.save(); ctx.fillStyle = rg0c(ctx, cx, floor - (floor - yOf(p.ht || max)) * 0.45, colW * 0.7, rgba(lum(c) < 0.12 ? mix(c, '#fff', 0.3) : c, 0.45), rgba(c, 0)); ctx.fillRect(cx - colW, ceil, colW * 2, floor - ceil); ctx.restore(); });
      ctx.fillStyle = '#1b1b1f'; ctx.fillRect(0, floor, W, 4 * u);
      P.forEach((p, i) => { const cx = x0 + colW * i + colW / 2; standing(ctx, p, cx, floor, floor - yOf(p.ht || max), colW * 1.05); });
      P.forEach((p, i) => {
        const cx = x0 + colW * i + colW / 2;
        txt(UP(p.name), cx, floor + 44 * u, BC(fit(ctx, UP(p.name), q => BC(q, 700), colW * 0.92, 28 * u), 700), '#ffffff', 'center', 0.5 * u);
        txt(p.htText ? p.htText.replace(/(\d)'(\d+)$/, "$1'$2\"") : (p.ht ? ft(p.ht) : ''), cx, floor + 84 * u, BC(36 * u, 800, true), brand, 'center');
        if (p.logo) logo(ctx, keyLogo(p.logo), cx, floor + 100 * u, 32 * u);
      });
      const head = UP(d.headline || 'Legacy clients by height'), words = head.split(' '), lastWord = words.length > 1 ? words.pop() : head, firstLine = words.join(' ');
      const tx = W * 0.06, tw = W * 0.88;
      if (firstLine) txt(firstLine, tx, H * 0.905, AN(fit(ctx, firstLine, AN, tw * 0.7, 64 * u)), '#ffffff', 'left', 0.5 * u);
      { const f2 = 120 * u; ctx.save(); ctx.font = AB(f2); const w2 = ctx.measureText(lastWord).width; ctx.translate(tx, H * 0.975); ctx.scale(tw / w2, 0.62); txt(lastWord, 0, 0, AB(f2), brand, 'left'); ctx.restore(); }
      txt('LEGACY SPORTS ADVISORS', W * 0.94, H * 0.905, IT(14 * u, 800), 'rgba(255,255,255,.7)', 'right', 2 * u);
    }

    else if (lay === 'sundays') { // built for Sundays: headline left, dashed marks, player cards at the bottom
      ctx.fillStyle = '#f4f4f6'; ctx.fillRect(0, 0, W, H);
      const head = d.headline || 'Built for Sundays', words = head.split(' '), a = UP(words[0]), b = UP(words.slice(1).join(' '));
      txt(a, W * 0.06, H * 0.085, IT(fit(ctx, a, q => IT(q, 800, true), W * 0.6, 110 * u), 800, true), brand, 'left', -2 * u);
      txt(b, W * 0.06, H * 0.155, IT(fit(ctx, b, q => IT(q, 800, true), W * 0.88, 92 * u), 800, true), '#0d0d0f', 'left', -2 * u);
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 73, min = hts.length ? Math.min(...hts) : 70;
      const n = P.length, colW = W * 0.86 / n, x0 = W * 0.07, floor = H * 0.8;
      const range = Math.max(3, max - min), step = range > 5 ? Math.ceil(range / 5) : 1, yTop = H * 0.24, pxIn = Math.min(34 * u, (H * 0.13) / range), yOf = inch => yTop + (max - inch) * pxIn;
      ctx.save(); ctx.setLineDash([12 * u, 9 * u]); ctx.strokeStyle = 'rgba(13,13,15,.55)'; ctx.lineWidth = 2 * u;
      for (let inch = max; inch >= max - range; inch -= step) { const y = yOf(inch); ctx.beginPath(); ctx.moveTo(W * 0.16, y); ctx.lineTo(W * 0.97, y); ctx.stroke(); txt(ft(inch).replace('"', '”').replace("'", '’'), W * 0.03, y + 12 * u, IT(36 * u, 500, true), '#0d0d0f', 'left'); }
      ctx.restore();
      ctx.save(); const sh = ctx.createRadialGradient(W / 2, floor, 10, W / 2, floor, W * 0.5); sh.addColorStop(0, 'rgba(0,0,0,.2)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.setTransform(1, 0, 0, 0.1, 0, floor * 0.9); ctx.fillRect(0, floor - W, W, W * 2); ctx.restore();
      P.forEach((p, i) => { const cx = x0 + colW * i + colW / 2; standing(ctx, p, cx, floor, floor - yOf(p.ht || max), colW * 1.0); });
      P.forEach((p, i) => {
        const cx = x0 + colW * i + colW / 2, hi = i === 0 && d.client !== false, cw = colW * 0.92, cy = H * 0.835, ch = H * 0.14;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.12)'; ctx.shadowBlur = 20 * u; ctx.fillStyle = hi ? brand : '#ffffff'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - cw / 2, cy, cw, ch, 18 * u); else ctx.rect(cx - cw / 2, cy, cw, ch); ctx.fill(); ctx.restore();
        const fg = hi ? '#ffffff' : '#141416', sub = hi ? 'rgba(255,255,255,.85)' : '#5a5a60';
        const tag = UP(p.tag || p.school?.name || p.team || ''); if (tag) txt(tag, cx, cy + 34 * u, BC(fit(ctx, tag, q => BC(q, 700), cw * 0.86, 24 * u), 700), sub, 'center', 1.5 * u);
        txt(UP(p.name), cx, cy + 80 * u, BC(fit(ctx, UP(p.name), q => BC(q, 700), cw * 0.9, 50 * u), 700), fg, 'center');
        txt([p.htText ? p.htText.replace(/(\d)'(\d+)$/, "$1'$2\"") : (p.ht ? ft(p.ht) : ''), p.wt ? p.wt + ' lbs' : ''].filter(Boolean).join('  |  '), cx, cy + 122 * u, BC(36 * u, 700), fg, 'center');
      });
    }

    else { // pro comparison: slanted split, logo coins on the seam, measurables card
      const [a, b] = P, ca = a.school?.c1 || '#4d2a84', cb = b.school?.c1 || '#a71930';
      const sx = t0 => W * (0.58 - 0.16 * t0); // seam x at height fraction t0
      const half = (left, im, c) => { ctx.save(); ctx.beginPath(); if (left) { ctx.moveTo(0, 0); ctx.lineTo(sx(0), 0); ctx.lineTo(sx(1), H); ctx.lineTo(0, H); } else { ctx.moveTo(sx(0), 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(sx(1), H); } ctx.closePath(); ctx.clip();
        ctx.fillStyle = mix(c, '#000', 0.4); ctx.fillRect(0, 0, W, H);
        const bx = left ? 0 : W * 0.42, bw = W * 0.58;
        if (im) { if (isCutout(im)) { const [iw, ih] = dims(im), keep = ih / iw > 1.7 ? 0.55 : 1, hh = H * 0.7, ww = hh * iw / (ih * keep); ctx.drawImage(im, 0, 0, iw, ih * keep, bx + bw / 2 - ww / 2, H * 0.62 - hh, ww, hh); } else cover(ctx, im, bx, 0, bw, H * 0.72, { x: 0.5, y: 0.2 }); }
        ctx.fillStyle = lg(ctx, 0, H * 0.35, 0, H * 0.72, [[0, rgba(mix(c, '#000', 0.4), 0)], [1, mix(c, '#000', 0.45)]]); ctx.fillRect(0, 0, W, H); ctx.restore(); };
      half(true, a.im, ca); half(false, b.im, cb);
      // the seam
      ctx.save(); ctx.lineWidth = 34 * u; ctx.strokeStyle = '#0d0d0f'; ctx.beginPath(); ctx.moveTo(sx(0), -10); ctx.lineTo(sx(1), H + 10); ctx.stroke(); ctx.lineWidth = 12 * u; ctx.strokeStyle = mix(ca, '#fff', 0.1); ctx.beginPath(); ctx.moveTo(sx(0) - 7 * u, -10); ctx.lineTo(sx(1) - 7 * u, H + 10); ctx.stroke(); ctx.strokeStyle = mix(cb, '#fff', 0.1); ctx.beginPath(); ctx.moveTo(sx(0) + 7 * u, -10); ctx.lineTo(sx(1) + 7 * u, H + 10); ctx.stroke(); ctx.restore();
      // logo coins on the seam
      const coin = (y, c, lgim, label) => { const x = sx(y / H); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 20 * u; ctx.fillStyle = lg(ctx, x, y - 62 * u, x, y + 62 * u, [[0, mix(c, '#fff', 0.15)], [1, mix(c, '#000', 0.35)]]); ctx.beginPath(); ctx.arc(x, y, 62 * u, 0, 7); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 5 * u; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore(); if (lgim) { ctx.save(); ctx.filter = 'brightness(0) invert(1)'; logo(ctx, keyLogo(lgim), x, y - 34 * u, 68 * u); ctx.restore(); } else txt(UP(label).slice(0, 4), x, y + 12 * u, AN(36 * u), '#fff', 'center'); };
      coin(H * 0.2, ca, a.logo, a.school?.name || a.team); coin(H * 0.38, cb, b.logo, b.school?.name || b.team);
      // the card
      const cx = W / 2, cw = W * 0.78, cy = H * 0.64, ch = H * 0.32;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30 * u; ctx.fillStyle = '#f1f1ef'; ctx.fillRect(cx - cw / 2, cy, cw, ch); ctx.restore();
      ctx.fillStyle = mix(ca, '#000', 0.1); ctx.fillRect(cx - cw / 2, cy, cw / 2, 8 * u); ctx.fillStyle = mix(cb, '#000', 0.1); ctx.fillRect(cx, cy, cw / 2, 8 * u);
      const title = UP(d.headline || 'Legacy comparisons'); txt(title, cx, cy + 62 * u, BC(fit(ctx, title, q => BC(q, 800), cw * 0.8, 46 * u), 800), '#141416', 'center', 1 * u);
      txt(UP(a.name), cx - cw * 0.25, cy + 110 * u, BC(fit(ctx, UP(a.name), q => BC(q, 700), cw * 0.44, 30 * u), 700), mix(ca, '#000', 0.2), 'center', 2 * u);
      txt(UP(b.name), cx + cw * 0.25, cy + 110 * u, BC(fit(ctx, UP(b.name), q => BC(q, 700), cw * 0.44, 30 * u), 700), mix(cb, '#000', 0.2), 'center', 2 * u);
      txt('VS', cx, cy + 110 * u, AN(30 * u), '#9a9a9e', 'center');
      const rows = [['HT', a.htText || (a.ht ? ft(a.ht) : ''), b.htText || (b.ht ? ft(b.ht) : '')], ['WT', a.wt, b.wt], ['', a.tag, b.tag]].filter(r => r[1] || r[2]);
      rows.forEach((r, i) => { const yy = cy + 170 * u + i * 52 * u; ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(cx - cw * 0.42, yy - 38 * u, cw * 0.84, 1.5 * u); txt(r[1] || '-', cx - cw * 0.25, yy, BC(40 * u, 700), '#141416', 'center'); txt(r[2] || '-', cx + cw * 0.25, yy, BC(40 * u, 700), '#141416', 'center'); if (r[0]) txt(r[0], cx, yy, BC(24 * u, 700), '#8a8a90', 'center', 2 * u); });
      ctx.textAlign = 'left';
    }
    ctx.restore(); setSpacing(ctx, 0);
  }
};
