// Stat graphic: a player's numbers from a game, a stretch of games or a career (from Avy's 6 references, Dec 26).
// One player: grid (light, boxed stat row, bio), stack (team-color blocks, vertical name, stat stack),
// night (dark game photo, big blackletter initials, stat row, ticker), poster (cream paper, halftone cutouts,
// script and bold name, career stack). Two players: split (top and bottom halves) or duo (banner, marker notes,
// black stat box). Layouts rotate: a repeat only after the others, per kind.
import { findSchool, isCutout, fadedPhoto, cutout, cover, grain, setSpacing, dims, rgba, lum, mix, lg } from './letter.js';
import { rotate } from './rotate.js';

const SINGLE = [{ id: 'grid', label: 'Light grid' }, { id: 'stack', label: 'Team blocks' }, { id: 'night', label: 'Game night' }, { id: 'poster', label: 'Poster' }];
const PAIR = [{ id: 'split', label: 'Two players, split' }, { id: 'duo', label: 'Two players, duo' }];
const ALL = [...SINGLE, ...PAIR];
const OF = Object.fromEntries(ALL.flatMap(l => [[l.id, l.id], [l.label, l.id]]));
const UP = s => String(s ?? '').toUpperCase();
const AN = px => `400 ${Math.round(px)}px Anton,Impact,sans-serif`;
const OS = (px, w = 700) => `${w} ${Math.round(px)}px Oswald,"Barlow Condensed",sans-serif`;
const IT = (px, w = 600) => `${w} ${Math.round(px)}px "Inter Tight",Arial,sans-serif`;
const MO = (px, w = 700) => `${w} ${Math.round(px)}px "JetBrains Mono",monospace`;
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function fit(ctx, text, font, maxW, maxPx, minPx = 10) { ctx.font = font(maxPx); const w = ctx.measureText(text).width; return w <= maxW ? maxPx : Math.max(minPx, Math.floor(maxPx * maxW / w)); }
function wrap(ctx, text, maxW) { const out = []; let cur = ''; for (const w of String(text || '').split(/\s+/).filter(Boolean)) { const nx = cur ? cur + ' ' + w : w; if (ctx.measureText(nx).width > maxW && cur) { out.push(cur); cur = w; } else cur = nx; } if (cur) out.push(cur); return out; }
const tall = im => { if (!im) return false; const [w, h] = dims(im); return h && w / h <= 0.75; };
// a player: a standing cutout when we have one, otherwise the photo faded into the background
function player(ctx, im, x, y, w, h, opt = {}) {
  if (!im) return;
  ctx.save(); if (opt.filter) ctx.filter = opt.filter; if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  if (isCutout(im) && tall(im)) cutout(ctx, im, x + w * (opt.cx ?? 0.5), y + h, h * (opt.hs ?? 1), { maxW: w * 1.1, minX: x - w * 0.15, maxX: x + w * 1.15 });
  else fadedPhoto(ctx, im, x, y, w, h, {}, opt.fade || { l: 0.2, r: 0.2, b: 0.25, t: 0.05 }, { x: 0.5, y: 0.25 });
  ctx.restore();
}
function logo(ctx, im, x, y, size, align = 'left') {
  if (!im) return 0; const [iw, ih] = dims(im); const sc = Math.min(size * 1.6 / iw, size / ih), w = iw * sc, h = ih * sc;
  ctx.drawImage(im, align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y, w, h); return w;
}
function stats(d, key = 'stats') { return (d[key] || []).filter(s => s && (s.v || s.l)).slice(0, 4).map(s => ({ v: String(s.v ?? ''), l: String(s.l ?? '') })); }
function colors(d, s) {
  const team = findSchool(d.school);
  const on = d.teamColors !== false && team;
  const c1 = on ? team.c1 : (d.c1 || s.accent || '#1b1b1b');
  let c2 = on ? team.c2 : (d.c2 || '#ffffff');
  if (c2.toUpperCase() === '#FFFFFF' || Math.abs(lum(c2) - lum(c1)) < 0.15) c2 = lum(c1) > 0.5 ? '#111111' : mix(c1, '#ffffff', 0.55);
  return { team, c1, c2, dark: lum(c1) < 0.5 ? c1 : mix(c1, '#000', 0.5) };
}

export function statInit(force = false) {
  return { layout: rotate('stat', SINGLE, force).label, pair: rotate('stat2', PAIR, force).id, seed: Math.random().toString(36).slice(2, 9) };
}

export const STAT = {
  id: 'statline', name: 'Stat graphic', group: 'graphic',
  fields: [
    { id: 'photo', label: 'Main photo (a cutout PNG looks best)', type: 'image' },
    { id: 'photo2', label: 'Second photo or background (optional)', type: 'image' },
    { id: 'photo3', label: 'Extra cutout (optional)', type: 'image' },
    { id: 'first', label: 'First name', type: 'text' }, { id: 'last', label: 'Last name', type: 'text' },
    { id: 'school', label: 'School or team', type: 'text' }, { id: 'logo', label: 'Logo', type: 'image' },
    { id: 'heading', label: 'Heading (e.g. Last 3 weeks, Career, 2025 season)', type: 'text' },
    { id: 'game', label: 'Game line (e.g. Week 6 | vs Alabama)', type: 'text' },
    { id: 'venue', label: 'Place (optional)', type: 'text' },
    { id: 'stats', label: 'Stats (value, label)', type: 'stats' },
    { id: 'bio', label: 'Short bio (optional)', type: 'textarea' },
    { id: 'first2', label: 'Second player first name (for two-player layouts)', type: 'text' }, { id: 'last2', label: 'Second player last name', type: 'text' },
    { id: 'photoB', label: 'Second player photo', type: 'image' }, { id: 'stats2', label: 'Second player stats', type: 'stats' },
    { id: 'look', label: 'Look', type: 'shuffle' },
    { id: 'layout', label: 'Layout', type: 'select', options: ALL.map(l => l.label) },
    { id: 'teamColors', label: 'Use school colors', type: 'check', def: true },
    { id: 'c1', label: 'Main color (when school colors are off)', type: 'color', def: '#1b1b1b' },
    { id: 'c2', label: 'Second color (when school colors are off)', type: 'color', def: '#ffc24b' }
  ],
  sample: { first: 'Jordan', last: 'Vale', school: 'Missouri', heading: 'Week 6', game: 'Week 6 | vs Kentucky', stats: [{ v: '17/19', l: 'Comp/Att' }, { v: '252', l: 'Yards' }, { v: '4', l: 'TD' }] },
  init: force => statInit(force),
  draw(ctx, W, H, d, s, t, img) {
    const C = colors(d, s), u = W / 1080, m = 64 * u, r = rng(d.seed || [d.first, d.last].join('|'));
    const two = !!(d.first2 || d.last2 || d.photoB);
    let lay = OF[d.layout] || SINGLE[hash(d.seed || d.last || 'x') % SINGLE.length].id;
    if (two && !PAIR.some(p => p.id === lay)) lay = d.pair || 'split';
    if (!two && PAIR.some(p => p.id === lay)) lay = 'grid';
    const im = img(d.photo), im2 = img(d.photo2), im3 = img(d.photo3), imB = img(d.photoB), lg1 = img(d.logo);
    const name = [d.first, d.last].filter(Boolean).join(' ') || 'Player Name', st = stats(d), st2 = stats(d, 'stats2');
    const school = C.team?.name || d.school || '';
    ctx.save();

    if (lay === 'grid') {
      ctx.fillStyle = '#e7e8ea'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0,0,0,.07)'; ctx.lineWidth = 1.5 * u; for (let x = 0; x < W; x += 54 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y < H; y += 54 * u) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      const ghost = im2 || im; if (ghost) { ctx.save(); ctx.globalAlpha = 0.28; ctx.filter = 'grayscale(.6)'; fadedPhoto(ctx, ghost, 0, 0, W * 0.75, H * 0.8, {}, { r: 0.4, b: 0.4 }, { x: 0.4, y: 0.2 }); ctx.restore(); }
      player(ctx, im, 0, H * 0.04, W * 0.62, H * 0.96, { cx: 0.45, fade: { r: 0.3, b: 0.15 } });
      if (im3) player(ctx, im3, W * 0.44, H * 0.5, W * 0.28, H * 0.5, { cx: 0.5 });
      const rx = W * 0.56, rw = W - rx - m * 0.7; let y = H * 0.12;
      if (lg1) logo(ctx, lg1, W - m * 0.7, m * 0.6, 60 * u, 'right');
      ctx.fillStyle = '#121214'; ctx.font = OS(fit(ctx, UP(name), q => OS(q), rw, 50 * u)); ctx.textBaseline = 'alphabetic'; ctx.fillText(UP(name), rx, y + 40 * u); y += 64 * u;
      // boxed stat row
      const boxH = 86 * u, gap = 10 * u; let bx = rx;
      const n = Math.max(1, st.length), each = (rw - gap * (n - 1)) / n;
      st.forEach(x => {
        ctx.strokeStyle = '#121214'; ctx.lineWidth = 2.5 * u; ctx.strokeRect(bx, y, each, boxH);
        const vpx = fit(ctx, x.v, AN, each * 0.62, 62 * u); ctx.font = AN(vpx); ctx.fillStyle = '#121214'; ctx.fillText(x.v, bx + 12 * u, y + boxH * 0.5 + vpx * 0.38);
        const vw = ctx.measureText(x.v).width; ctx.font = MO(12 * u); ctx.fillStyle = C.dark; const lines = wrap(ctx, UP(x.l), each - vw - 26 * u); lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, bx + 18 * u + vw, y + boxH * 0.42 + i * 15 * u));
        bx += each + gap;
      });
      y += boxH + 30 * u;
      ctx.fillStyle = C.c1; ctx.fillRect(rx, y - 14 * u, 70 * u, 5 * u);
      ctx.font = MO(15 * u, 500); ctx.fillStyle = 'rgba(0,0,0,.6)'; setSpacing(ctx, 1.5 * u); ctx.fillText(UP([d.venue, d.game, d.heading].filter(Boolean).join('  ·  ')), rx, y + 10 * u); setSpacing(ctx, 0);
      if (d.bio) { ctx.font = IT(21 * u, 500); ctx.fillStyle = '#26262a'; const lines = wrap(ctx, d.bio, W * 0.27); lines.slice(0, 8).forEach((ln, i) => ctx.fillText(ln, W - m * 0.7 - W * 0.27, H * 0.76 + i * 28 * u)); }
    }

    else if (lay === 'stack') {
      ctx.fillStyle = '#eceef1'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.c1; ctx.fillRect(W * 0.14, H * 0.13, W * 0.5, H * 0.72);
      ctx.fillStyle = C.c2; for (let i = 0; i < 4; i++) { const yy = H * (0.06 + 0.025 * i); ctx.fillRect(W * (0.55 + r() * 0.15), yy, W * (0.12 + r() * 0.2), 9 * u); }
      ctx.fillStyle = C.c1; ctx.fillRect(W * 0.82, H * 0.03, 16 * u, H * 0.14); ctx.fillRect(W * 0.08, H * 0.6, 12 * u, H * 0.3);
      ctx.fillStyle = mix(C.c2, '#ffffff', 0.2); ctx.fillRect(W * 0.1, H * 0.86, W * 0.08, 22 * u); ctx.fillRect(W * 0.34, H * 0.08, 22 * u, 22 * u);
      if (im3) player(ctx, im3, W * 0.05, H * 0.08, W * 0.42, H * 0.5, { cx: 0.5 });
      if (im2) player(ctx, im2, W * 0.36, H * 0.06, W * 0.42, H * 0.48, { cx: 0.5 });
      player(ctx, im, W * 0.12, H * 0.26, W * 0.56, H * 0.74, { cx: 0.5, fade: { l: 0.12, r: 0.12, t: 0.08, b: 0.1 } });
      // vertical name
      ctx.save(); ctx.translate(W * 0.075, H * 0.55); ctx.rotate(-Math.PI / 2); ctx.font = OS(36 * u); setSpacing(ctx, 6 * u); ctx.fillStyle = lum(C.c2) > 0.8 ? C.c1 : C.c2; ctx.textAlign = 'center'; ctx.fillText(UP(name), 0, 0); ctx.restore(); setSpacing(ctx, 0);
      const sx = W * 0.7; let y = H * 0.56;
      ctx.font = OS(30 * u, 600); ctx.fillStyle = C.dark; ctx.fillText(UP(d.heading || 'Season'), sx, y); y += 20 * u;
      st.forEach(x => { y += 94 * u; ctx.font = AN(96 * u); ctx.fillStyle = C.dark; ctx.fillText(x.v, sx, y); const vw = ctx.measureText(x.v).width; ctx.font = OS(30 * u, 600); ctx.fillStyle = mix(C.dark, '#888', 0.3); ctx.fillText(UP(x.l), sx + vw + 8 * u, y); });
      const bs = 150 * u; ctx.fillStyle = C.c1; ctx.fillRect(W - bs - m * 0.4, H - bs - m * 0.4, bs, bs);
      if (lg1) logo(ctx, lg1, W - bs / 2 - m * 0.4, H - bs * 0.82 - m * 0.4, bs * 0.64, 'center'); else { ctx.font = AN(fit(ctx, UP(school || 'TEAM'), AN, bs * 0.8, 50 * u)); ctx.fillStyle = lum(C.c1) > 0.6 ? '#111' : '#fff'; ctx.textAlign = 'center'; ctx.fillText(UP(school || 'TEAM'), W - bs / 2 - m * 0.4, H - bs / 2 - m * 0.4 + 18 * u); ctx.textAlign = 'left'; }
      if (school) { ctx.font = MO(15 * u); ctx.fillStyle = C.dark; setSpacing(ctx, 3 * u); ctx.fillText(UP(school), W * 0.14, H * 0.1); setSpacing(ctx, 0); }
    }

    else if (lay === 'night') {
      ctx.fillStyle = '#0a0a0b'; ctx.fillRect(0, 0, W, H);
      const bg = im2 || (isCutout(im) ? null : im);
      if (bg) { cover(ctx, bg, 0, 0, W, H, { x: 0.5, y: 0.35, contrast: 10 }); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, 'rgba(0,0,0,.75)'], [0.35, 'rgba(0,0,0,.25)'], [0.75, 'rgba(0,0,0,.2)'], [1, 'rgba(0,0,0,.8)']]); ctx.fillRect(0, 0, W, H);
      // ticker
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, W, 34 * u); ctx.font = MO(14 * u, 500); ctx.fillStyle = 'rgba(255,255,255,.75)'; setSpacing(ctx, 2 * u);
      const tk = (UP([school, C.team?.city].filter(Boolean).join(' // ')) || 'LEGACY') + ' // '; let tx = -r() * 200 * u; while (tx < W) { ctx.fillText(tk, tx, 23 * u); tx += ctx.measureText(tk).width; } setSpacing(ctx, 0);
      // blackletter initials behind the player
      const ini = ((d.first || '')[0] || '') + ((d.last || '')[0] || '');
      ctx.save(); ctx.globalAlpha = 0.88; ctx.font = `400 ${Math.round(560 * u)}px "UnifrakturMaguntia","Times New Roman",serif`; ctx.fillStyle = '#f2f2f2'; ctx.textAlign = 'center'; ctx.fillText(ini, W / 2, H * 0.86); ctx.restore();
      if (im && (isCutout(im) || im2)) player(ctx, im, W * 0.2, H * 0.36, W * 0.6, H * 0.64, { cx: 0.5, fade: { l: 0.25, r: 0.25, t: 0.15, b: 0.05 } });
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = OS(fit(ctx, UP(name), q => OS(q), W - m * 2, 58 * u)); ctx.fillText(UP(name), W / 2, H * 0.1);
      if (d.game || d.heading) { const g = UP(d.game || d.heading); ctx.font = MO(17 * u, 500); setSpacing(ctx, 3 * u); const gw = ctx.measureText(g).width; ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(W / 2 - gw / 2 - 18 * u, H * 0.125, gw + 36 * u, 34 * u); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(g, W / 2, H * 0.125 + 23 * u); setSpacing(ctx, 0); }
      const n = Math.max(1, st.length), cw = (W - m * 2) / n;
      st.forEach((x, i) => { const cx = m + cw * i + cw / 2; ctx.font = AN(fit(ctx, x.v, AN, cw * 0.85, 118 * u)); ctx.fillStyle = '#fff'; ctx.fillText(x.v, cx, H * 0.27); ctx.font = MO(13 * u); ctx.fillStyle = 'rgba(255,255,255,.7)'; setSpacing(ctx, 1.5 * u); wrap(ctx, UP(x.l), cw * 0.8).slice(0, 2).forEach((ln, k) => ctx.fillText(ln, cx, H * 0.27 + 28 * u + k * 17 * u)); setSpacing(ctx, 0); });
      if (lg1) logo(ctx, lg1, W / 2, H - 100 * u, 64 * u, 'center');
      ctx.textAlign = 'left';
    }

    else if (lay === 'poster') {
      ctx.fillStyle = '#efe9dc'; ctx.fillRect(0, 0, W, H); grain(ctx, W, H, 0.1);
      // school-color sweeps
      ctx.save(); ctx.fillStyle = C.c1; ctx.beginPath(); ctx.moveTo(W * 0.35, 0); ctx.bezierCurveTo(W * 0.7, H * 0.18, W * 0.9, H * 0.05, W, H * 0.22); ctx.lineTo(W, 0); ctx.fill();
      ctx.fillStyle = C.c2; ctx.beginPath(); ctx.moveTo(W * 0.5, H * 0.04); ctx.bezierCurveTo(W * 0.75, H * 0.2, W * 0.92, H * 0.1, W, H * 0.27); ctx.lineTo(W, H * 0.22); ctx.bezierCurveTo(W * 0.9, H * 0.05, W * 0.7, H * 0.18, W * 0.35, 0); ctx.fill(); ctx.restore();
      // side strip with a photo texture
      ctx.save(); ctx.beginPath(); ctx.rect(0, H * 0.18, W * 0.09, H * 0.5); ctx.clip(); if (im2) cover(ctx, im2, 0, H * 0.18, W * 0.09, H * 0.5, { x: 0.5, y: 0.5 }); else { ctx.fillStyle = C.c1; ctx.fillRect(0, 0, W, H); } ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mix(C.c1, '#ffffff', 0.3); ctx.fillRect(0, 0, W, H); ctx.restore();
      const half = 'grayscale(1) contrast(1.5) brightness(1.05)';
      player(ctx, im, W * 0.3, H * 0.08, W * 0.5, H * 0.92, { cx: 0.5, filter: half, fade: { l: 0.25, r: 0.2, t: 0.1, b: 0.1 } });
      if (im3) player(ctx, im3, W * 0.1, H * 0.34, W * 0.42, H * 0.46, { cx: 0.5, filter: half });
      // halftone dots over the photos
      ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#000'; for (let y = 0; y < H; y += 9 * u) for (let x = (y / (9 * u)) % 2 ? 4.5 * u : 0; x < W; x += 9 * u) { ctx.beginPath(); ctx.arc(x, y, 1.6 * u, 0, 7); ctx.fill(); } ctx.restore();
      // name: script first name, bold last name filled with a photo
      const nameCol = lum(C.c1) > 0.75 ? C.c2 : C.c1;
      ctx.save(); ctx.rotate(-0.04); ctx.font = `400 ${Math.round(150 * u)}px Allura,"Mrs Saint Delafield",cursive`; ctx.fillStyle = nameCol; ctx.fillText(d.first || '', m * 0.8, H * 0.81); ctx.restore();
      const last = UP(d.last || 'Player'); const lpx = fit(ctx, last, AN, W * 0.62, 190 * u);
      const tc = document.createElement('canvas'); tc.width = W; tc.height = H; const tx = tc.getContext('2d'); tx.font = AN(lpx); tx.fillStyle = nameCol; tx.fillText(last, m * 0.8, H * 0.95);
      if (im2) { tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = 0.55; cover(tx, im2, 0, H * 0.75, W, H * 0.25, { x: 0.5, y: 0.5 }); }
      ctx.drawImage(tc, 0, 0);
      const sx = W * 0.77; let y = H * 0.33;
      ctx.font = MO(14 * u); ctx.fillStyle = '#1a1a1a'; setSpacing(ctx, 1.5 * u); wrap(ctx, UP(d.heading || 'Career'), W * 0.2).forEach((ln, i) => ctx.fillText(ln, sx, y + i * 19 * u)); setSpacing(ctx, 0); y += 40 * u;
      st.forEach(x => { y += 72 * u; ctx.font = AN(62 * u); ctx.fillStyle = '#141414'; ctx.fillText(x.v, sx, y); ctx.font = MO(12 * u, 500); ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillText(UP(x.l), sx, y + 20 * u); y += 18 * u; });
      ctx.save(); ctx.translate(W - 18 * u, H * 0.55); ctx.rotate(Math.PI / 2); ctx.font = MO(11 * u, 500); setSpacing(ctx, 3 * u); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(UP(['Legacy Sports Advisors', school].filter(Boolean).join('  ·  ')), 0, 0); ctx.restore(); setSpacing(ctx, 0);
      if (lg1) logo(ctx, lg1, W * 0.13, H * 0.06, 80 * u);
    }

    else if (lay === 'split') {
      const half = (pim, alt, nm1, nm2, sts, y0, right) => {
        const h = H / 2;
        ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, h); ctx.clip();
        ctx.fillStyle = C.dark; ctx.fillRect(0, y0, W, h);
        const bgim = alt || pim; if (bgim) cover(ctx, bgim, right ? 0 : W * 0.3, y0, W * 0.7, h, { x: 0.5, y: 0.3 });
        ctx.fillStyle = lg(ctx, right ? W * 0.35 : W * 0.65, 0, right ? W : 0, 0, [[0, 'rgba(0,0,0,0)'], [0.5, rgba(C.dark, 0.8)], [1, rgba(C.dark, 0.95)]]); ctx.fillRect(0, y0, W, h);
        const tx = right ? W - m : m; ctx.textAlign = right ? 'right' : 'left';
        ctx.fillStyle = '#fff'; ctx.font = AN(64 * u); ctx.fillText(UP(nm1), tx, y0 + 98 * u); ctx.fillText(UP(nm2), tx, y0 + 162 * u);
        const nw = Math.max(ctx.measureText(UP(nm1)).width, ctx.measureText(UP(nm2)).width);
        ctx.fillStyle = C.c1 === '#FFFFFF' ? '#fff' : (lum(C.c1) < 0.2 ? '#fff' : C.c1); ctx.fillRect(right ? tx - nw : tx, y0 + 176 * u, nw * 0.7, 7 * u); ctx.fillStyle = C.c2; ctx.fillRect(right ? tx - nw * 0.3 : tx + nw * 0.7, y0 + 176 * u, nw * 0.3, 7 * u);
        let y = y0 + 210 * u; const room = (h - 230 * u) / Math.max(1, sts.length);
        sts.forEach(x => { ctx.font = IT(20 * u, 500); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(x.l, tx, y + 26 * u); ctx.font = AN(Math.min(110 * u, room * 0.72)); ctx.fillStyle = '#fff'; ctx.fillText(x.v, tx, y + 26 * u + Math.min(104 * u, room * 0.68)); y += room; });
        ctx.restore(); ctx.textAlign = 'left';
      };
      half(im, im2, d.first || 'First', d.last || 'Last', st, 0, true);
      half(imB, null, d.first2 || 'First', d.last2 || 'Last', st2, H / 2, false);
      ctx.fillStyle = C.c2; ctx.fillRect(0, H / 2 - 3 * u, W, 6 * u);
      if (lg1) logo(ctx, lg1, m, m * 0.7, 70 * u);
    }

    else { // duo
      ctx.fillStyle = '#f3f3f2'; ctx.fillRect(0, 0, W, H);
      // collage of close crops around the edges
      const crops = [im2, imB, im, im3].filter(Boolean);
      const spots = [[-0.04, -0.03, 0.34, 0.2, -4], [0.72, -0.02, 0.34, 0.22, 5], [-0.05, 0.42, 0.24, 0.24, 3], [0.82, 0.46, 0.24, 0.24, -5], [0.7, 0.8, 0.34, 0.22, 4], [-0.03, 0.8, 0.3, 0.22, -3]];
      spots.forEach((sp, i) => { const c = crops[i % Math.max(1, crops.length)]; if (!c) return; ctx.save(); ctx.translate(W * (sp[0] + sp[2] / 2), H * (sp[1] + sp[3] / 2)); ctx.rotate(sp[4] * Math.PI / 180); ctx.globalAlpha = 0.9; cover(ctx, c, -W * sp[2] / 2, -H * sp[3] / 2, W * sp[2], H * sp[3], { x: 0.5, y: 0.25, zoom: 1.6, sat: -30 }); ctx.restore(); });
      ctx.fillStyle = 'rgba(243,243,242,.55)'; ctx.fillRect(0, 0, W, H);
      // team banner with both names
      ctx.textAlign = 'center'; ctx.fillStyle = '#121214'; ctx.font = OS(34 * u); setSpacing(ctx, 3 * u); ctx.fillText(UP(school || 'Teammates'), W / 2, H * 0.12); setSpacing(ctx, 0);
      const bw = W * 0.6, by = H * 0.14; ctx.fillStyle = C.c1; ctx.fillRect(W / 2 - bw / 2, by, bw, 76 * u);
      ctx.fillStyle = lum(C.c1) > 0.6 ? '#111' : '#fff'; ctx.font = AN(fit(ctx, UP((d.last || 'One') + '   ' + (d.last2 || 'Two')), AN, bw * 0.9, 60 * u)); ctx.fillText(UP(d.last || 'One') + '   ' + UP(d.last2 || 'Two'), W / 2, by + 60 * u);
      player(ctx, im, W * 0.02, H * 0.24, W * 0.5, H * 0.76, { cx: 0.45 });
      player(ctx, imB, W * 0.48, H * 0.24, W * 0.5, H * 0.76, { cx: 0.55 });
      // marker notes
      ctx.strokeStyle = C.c1 === '#FFFFFF' ? '#d43' : C.c1; ctx.lineWidth = 5 * u; ctx.lineCap = 'round';
      const arrow = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 60 * u, x1, y1); ctx.stroke(); const a = Math.atan2(y1 - (Math.min(y0, y1) - 60 * u), x1 - (x0 + x1) / 2); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 18 * u * Math.cos(a - 0.5), y1 - 18 * u * Math.sin(a - 0.5)); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 18 * u * Math.cos(a + 0.5), y1 - 18 * u * Math.sin(a + 0.5)); ctx.stroke(); };
      arrow(W * 0.42, H * 0.36, W * 0.3, H * 0.4); arrow(W * 0.58, H * 0.36, W * 0.7, H * 0.4);
      ctx.font = `400 ${Math.round(34 * u)}px "Permanent Marker","Comic Sans MS",cursive`; ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(UP(d.first || ''), W * 0.4, H * 0.33); ctx.fillText(UP(d.first2 || ''), W * 0.6, H * 0.33);
      // black stat box
      const sts = st.length ? st : st2, bx = W * 0.33, bwid = W * 0.34, bh = Math.max(1, sts.length) * 118 * u + 40 * u, byy = H * 0.94 - bh;
      ctx.fillStyle = '#0b0b0c'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, byy, bwid, bh, 34 * u) : ctx.rect(bx, byy, bwid, bh); ctx.fill();
      sts.forEach((x, i) => { const y = byy + 30 * u + (i + 1) * 118 * u - 20 * u; ctx.textAlign = 'left'; ctx.font = AN(100 * u); const vw = ctx.measureText(x.v).width; ctx.font = OS(34 * u); const lw2 = ctx.measureText(UP(x.l)).width; const x0 = bx + (bwid - vw - lw2 - 10 * u) / 2; ctx.font = AN(100 * u); ctx.fillStyle = '#fff'; ctx.fillText(x.v, x0, y); ctx.font = OS(34 * u); ctx.fillText(UP(x.l), x0 + vw + 10 * u, y); });
      if (lg1) logo(ctx, lg1, W - m * 0.6, H * 0.3, 60 * u, 'right');
      ctx.textAlign = 'left';
    }
    ctx.restore(); setSpacing(ctx, 0);
  }
};
