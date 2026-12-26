// Stat graphic, v3 (Dec 26): same pro finish as Avy's six references, but each layout is its own design, not a copy.
// The close-to-reference version is kept in js/stat-v2.js (branch v-stat-comp-close-to-refs); the first version in js/stat-v1.js.
// One player: grid (light board, boxed stat row, bio: Missouri / Simmons), stack (team block, three cutouts,
// vertical name, wide stat stack: Giants / Nabers), night (dark game photo, blackletter, stat row: Robinson),
// poster (cream poster, giant logo, black-and-white photo, script + bold name: Herbert).
// Two players: split (top and bottom halves: Ohio State), duo (banner, handshake, marker notes, black box: Bengals).
// Layouts rotate per kind, so a repeat comes only after the others. Old version: js/stat-v1.js.
import { findSchool, isCutout, fadedPhoto, cover, grain, setSpacing, dims, rgba, lum, mix, lg } from './letter.js';
import { rotate } from './rotate.js';

const SINGLE = [{ id: 'grid', label: 'Light grid' }, { id: 'stack', label: 'Team blocks' }, { id: 'night', label: 'Game night' }, { id: 'poster', label: 'Poster' }];
const PAIR = [{ id: 'split', label: 'Two players, split' }, { id: 'duo', label: 'Two players, duo' }];
const ALL = [...SINGLE, ...PAIR];
const OF = Object.fromEntries(ALL.flatMap(l => [[l.id, l.id], [l.label, l.id]]));
const UP = s => String(s ?? '').toUpperCase();
const AN = px => `400 ${Math.round(px)}px Anton,Impact,sans-serif`;
const AB = px => `400 ${Math.round(px)}px "Archivo Black","Inter Tight",Arial,sans-serif`;
const IT = (px, w = 600) => `${w} ${Math.round(px)}px "Inter Tight",Arial,sans-serif`;
const BC = (px, w = 600) => `${w} ${Math.round(px)}px "Barlow Condensed","Oswald",sans-serif`;
const UB = (px, w = 600) => `${w} ${Math.round(px)}px Unbounded,"Archivo Black",sans-serif`;
const BL = px => `400 ${Math.round(px)}px "UnifrakturMaguntia","Times New Roman",serif`;
const MK = px => `400 ${Math.round(px)}px "Permanent Marker","Comic Sans MS",cursive`;
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function fit(ctx, text, font, maxW, maxPx, minPx = 8) { ctx.font = font(maxPx); const w = ctx.measureText(text).width; return w <= maxW ? maxPx : Math.max(minPx, Math.floor(maxPx * maxW / w)); }
function wrap(ctx, text, maxW) { const out = []; let cur = ''; for (const w of String(text || '').split(/\s+/).filter(Boolean)) { const nx = cur ? cur + ' ' + w : w; if (ctx.measureText(nx).width > maxW && cur) { out.push(cur); cur = w; } else cur = nx; } if (cur) out.push(cur); return out; }
function txt(ctx, s, x, y, font, color, align = 'left', sp = 0) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; setSpacing(ctx, sp); ctx.fillText(s, x, y); setSpacing(ctx, 0); }
function rg0(ctx, x, y, rr, a, b) { const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
const tall = im => { if (!im) return false; const [w, h] = dims(im); return h && w / h <= 0.8; };
const isCut = im => !!im && isCutout(im);

// A cutout standing on `bottom` at center x. fade: { from, to } in canvas y fades its lower part out.
function body(ctx, im, cx, bottom, h, o = {}) {
  if (!im) return null;
  const [iw, ih0] = dims(im); if (!iw) return null; const keep = o.keep || 1, ih = ih0 * keep;
  let sc = h / ih; if (o.maxW && iw * sc > o.maxW) sc = o.maxW / iw;
  const w = iw * sc, hh = ih * sc, x = cx - w / 2, y = bottom - hh;
  const c = document.createElement('canvas'); c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(hh)); const x2 = c.getContext('2d');
  if (o.filter) x2.filter = o.filter;
  if (o.flip) { x2.translate(c.width, 0); x2.scale(-1, 1); }
  x2.drawImage(im, 0, 0, iw, ih, 0, 0, c.width, c.height); x2.setTransform(1, 0, 0, 1, 0, 0); x2.filter = 'none';
  if (o.fade) { x2.globalCompositeOperation = 'destination-in'; const f0 = o.fade.from - y, f1 = o.fade.to - y; x2.fillStyle = lg(x2, 0, f0, 0, f1, [[0, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]); x2.fillRect(0, 0, c.width, c.height); }
  ctx.save(); if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.shadow !== false) { ctx.shadowColor = o.shadowColor || 'rgba(0,0,0,.35)'; ctx.shadowBlur = o.blur ?? h * 0.03; ctx.shadowOffsetY = h * 0.008; }
  ctx.drawImage(c, x, y); ctx.restore();
  return { x, y, w, h: hh };
}
// any photo as a player: a cutout when it is one, otherwise the photo faded into the page
function player(ctx, im, box, o = {}) {
  if (!im) return null;
  if (isCut(im)) return body(ctx, im, box.x + box.w * (o.cx ?? 0.5), box.y + box.h, box.h * (o.hs ?? 1), { ...o, maxW: box.w * (o.maxW ?? 1.3) });
  ctx.save(); if (o.filter) ctx.filter = o.filter; if (o.alpha != null) ctx.globalAlpha = o.alpha;
  fadedPhoto(ctx, im, box.x, box.y, box.w, box.h, {}, o.edge || { l: 0.18, r: 0.18, b: 0.22, t: 0.06 }, { x: 0.5, y: o.fy ?? 0.25 });
  ctx.restore(); return box;
}
function logo(ctx, im, x, y, size, align = 'left', filter) {
  if (!im) return 0; const [iw, ih] = dims(im); const sc = Math.min(size * 1.6 / iw, size / ih), w = iw * sc, h = ih * sc;
  ctx.save(); if (filter) ctx.filter = filter; ctx.drawImage(im, align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y, w, h); ctx.restore(); return w;
}
// a logo without its background box (the white or colored square most uploaded logos sit on)
const KEYED = new WeakMap();
function keyed(im) {
  if (!im) return null; if (isCut(im)) return im; if (KEYED.has(im)) return KEYED.get(im);
  const [w, h] = dims(im); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0); let out = im;
  try {
    const d = x.getImageData(0, 0, w, h), p = d.data, br = p[0], bg = p[1], bb = p[2];
    for (let i = 0; i < p.length; i += 4) { const dist = Math.abs(p[i] - br) + Math.abs(p[i + 1] - bg) + Math.abs(p[i + 2] - bb); if (dist < 40) p[i + 3] = 0; else if (dist < 90) p[i + 3] = Math.round(255 * (dist - 40) / 50); }
    x.putImageData(d, 0, 0); out = c;
  } catch { out = im; }
  KEYED.set(im, out); return out;
}
function stats(d, key = 'stats') { return (d[key] || []).filter(s => s && (s.v || s.l)).slice(0, 4).map(s => ({ v: String(s.v ?? ''), l: String(s.l ?? '') })); }
function colors(d, s) {
  const team = findSchool(d.school);
  const on = d.teamColors !== false && team;
  const c1 = on ? team.c1 : (d.c1 || s.accent || '#1b1b1b');
  let c2 = on ? team.c2 : (d.c2 || '#ffffff');
  if (c2.toUpperCase() === '#FFFFFF' || Math.abs(lum(c2) - lum(c1)) < 0.15) c2 = lum(c1) > 0.5 ? '#111111' : mix(c1, '#ffffff', 0.55);
  const ink = lum(c1) > 0.62 ? mix(c1, '#000', 0.45) : c1; // main color strong enough for a light page
  const pop = lum(c1) < 0.18 ? mix(c1, '#ffffff', 0.35) : c1; // main color bright enough for a dark page
  return { team, c1, c2, ink, pop, dark: lum(c1) < 0.5 ? c1 : mix(c1, '#000', 0.5) };
}

export function statInit(force = false) {
  return { layout: rotate('stat', SINGLE, force).label, pair: rotate('stat2', PAIR, force).id, seed: Math.random().toString(36).slice(2, 9) };
}

export const STAT = {
  id: 'statline', name: 'Stat graphic', group: 'graphic',
  fields: [
    { id: 'photo', label: 'Main photo (a close-up, or a cutout PNG)', type: 'image' },
    { id: 'photo3', label: 'Full-body cutout (optional)', type: 'image' },
    { id: 'photo4', label: 'Another cutout (optional)', type: 'image' },
    { id: 'photo2', label: 'Game photo for the background (optional)', type: 'image' },
    { id: 'first', label: 'First name', type: 'text' }, { id: 'last', label: 'Last name', type: 'text' },
    { id: 'school', label: 'School or team', type: 'text' }, { id: 'logo', label: 'Logo', type: 'image' },
    { id: 'heading', label: 'Heading (e.g. Last 3 weeks, Career, 2025 season)', type: 'text' },
    { id: 'game', label: 'Game line (e.g. Week 6 | vs Alabama)', type: 'text' },
    { id: 'venue', label: 'Place (optional)', type: 'text' },
    { id: 'stats', label: 'Stats (value, label)', type: 'stats' },
    { id: 'bio', label: 'Short bio (optional)', type: 'textarea' },
    { id: 'tag', label: 'Marker note by the first player, duo layout (e.g. WR1)', type: 'text' }, { id: 'tag2', label: 'Marker note by the second player (optional)', type: 'text' },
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
    const C = colors(d, s), u = W / 1080, r = rng(d.seed || [d.first, d.last].join('|'));
    const two = !!(d.first2 || d.last2 || d.photoB);
    let lay = OF[d.layout] || SINGLE[hash(d.seed || d.last || 'x') % SINGLE.length].id;
    if (two && !PAIR.some(p => p.id === lay)) lay = d.pair || 'split';
    if (!two && PAIR.some(p => p.id === lay)) lay = 'grid';
    const im = img(d.photo), im2 = img(d.photo2), im3 = img(d.photo3), im4 = img(d.photo4), imB = img(d.photoB), lg1 = img(d.logo);
    const name = [d.first, d.last].filter(Boolean).join(' ') || 'Player Name', st = stats(d), st2 = stats(d, 'stats2');
    const school = C.team?.name || d.school || '';
    const cuts = [im3, im4, im2].filter(isCut);
    ctx.save();

    if (lay === 'grid') { // light board: inspired by the Missouri post, own layout (text and stat list left, close-up right)
      ctx.fillStyle = '#e9e9eb'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = rg0(ctx, W * 0.35, H * 0.4, W * 0.8, '#f8f8f9', 'rgba(248,248,249,0)'); ctx.fillRect(0, 0, W, H);
      { // dot grid behind the head, fading out
        const gc = document.createElement('canvas'); gc.width = W; gc.height = H; const g = gc.getContext('2d'); g.fillStyle = 'rgba(20,20,24,.28)'; const step = 30 * u;
        for (let y = step; y < H * 0.62; y += step) for (let x = W * 0.36; x < W; x += step) { g.beginPath(); g.arc(x, y, 1.5 * u, 0, 7); g.fill(); }
        g.globalCompositeOperation = 'destination-in'; g.fillStyle = rg0(g, W * 0.72, H * 0.22, W * 0.45, 'rgba(0,0,0,1)', 'rgba(0,0,0,0)'); g.fillRect(0, 0, W, H); ctx.drawImage(gc, 0, 0);
      }
      const ghost = im2 || im3 || im;
      if (ghost) { ctx.save(); ctx.globalAlpha = 0.13; ctx.filter = 'grayscale(1) brightness(1.15)'; fadedPhoto(ctx, ghost, -W * 0.1, H * 0.38, W * 0.62, H * 0.6, {}, { r: 0.35, t: 0.3, b: 0.25 }, { x: 0.5, y: 0.2 }); ctx.restore(); }
      if (im) {
        if (isCut(im)) { const [iw, ih] = dims(im), keep = ih / iw > 1.7 ? 0.5 : 1, hh = Math.min(H * 0.86, W * 0.58 * ih * keep / iw); body(ctx, im, W * 0.7, H * 0.035 + hh, hh, { keep, fade: { from: H * 0.035 + hh * 0.6, to: H * 0.035 + hh }, shadowColor: 'rgba(0,0,0,.18)' }); }
        else fadedPhoto(ctx, im, W * 0.36, H * 0.02, W * 0.64, H * 0.82, {}, { l: 0.24, b: 0.32, t: 0.04 }, { x: 0.55, y: 0.2 });
      }
      ctx.fillStyle = lg(ctx, 0, H * 0.58, 0, H, [[0, 'rgba(240,240,242,0)'], [0.5, 'rgba(240,240,242,.78)'], [1, 'rgba(236,236,238,.96)']]); ctx.fillRect(0, 0, W, H);
      const mid = im3 || (isCut(im2) ? im2 : null), small = im4 || mid;
      if (mid) body(ctx, mid, W * 0.6, H * 0.955, H * 0.56, { maxW: W * 0.5, blur: 26 * u, shadowColor: 'rgba(0,0,0,.4)' });
      if (small) body(ctx, small, W * 0.17, H * 0.968, H * 0.3, { maxW: W * 0.26, blur: 18 * u, shadowColor: 'rgba(0,0,0,.4)', flip: small === mid });
      // name in two weights, accent bar
      const x0 = W * 0.06, tw = W * 0.4;
      txt(ctx, UP(d.first || ''), x0, H * 0.105, IT(fit(ctx, UP(d.first || ''), q => IT(q, 500), tw, 34 * u), 500), '#2a2a2e', 'left', 4 * u);
      const lpx = fit(ctx, UP(d.last || name), q => IT(q, 800), tw, 82 * u); txt(ctx, UP(d.last || name), x0 - 3 * u, H * 0.105 + lpx * 0.92, IT(lpx, 800), '#111114', 'left', -2.5 * u);
      const ay = H * 0.105 + lpx * 0.92 + 22 * u; ctx.fillStyle = C.ink; ctx.fillRect(x0, ay, 86 * u, 6 * u); ctx.fillStyle = '#111114'; ctx.fillRect(x0 + 92 * u, ay + 2 * u, 28 * u, 2 * u);
      // stat list with rules
      let y = ay + 34 * u; const rowH = 82 * u;
      st.forEach((x, i) => {
        ctx.fillStyle = 'rgba(17,17,20,.8)'; ctx.fillRect(x0, y, tw, 1.6 * u);
        const vpx = fit(ctx, x.v, q => IT(q, 800), tw * 0.5, 64 * u); txt(ctx, x.v, x0, y + rowH * 0.8, IT(vpx, 800), '#111114', 'left', -2.5 * u);
        ctx.font = IT(vpx, 800); setSpacing(ctx, -2.5 * u); const vw = ctx.measureText(x.v).width; setSpacing(ctx, 0);
        ctx.font = IT(13 * u, 700); wrap(ctx, UP(x.l), tw - vw - 22 * u).slice(0, 2).forEach((ln, k) => txt(ctx, ln, x0 + vw + 18 * u, y + rowH * 0.48 + k * 16 * u, IT(13 * u, 700), '#3a3a3e', 'left', 0.6 * u));
        y += rowH;
      });
      if (st.length) { ctx.fillStyle = 'rgba(17,17,20,.8)'; ctx.fillRect(x0, y, tw, 1.6 * u); }
      const place = UP([d.venue, d.game || d.heading].filter(Boolean).join('  ·  ') || school);
      if (place) { ctx.font = IT(11.5 * u, 700); wrap(ctx, place, tw).slice(0, 2).forEach((ln, k) => txt(ctx, ln, x0, y + 26 * u + k * 16 * u, IT(11.5 * u, 700), '#2a2a2e', 'left', 0.4 * u)); }
      if (d.bio) { ctx.font = IT(14.5 * u, 500); wrap(ctx, d.bio, W * 0.3).slice(0, 5).forEach((ln, i) => txt(ctx, ln, x0, H * 0.555 + i * 19 * u, IT(14.5 * u, 500), '#141416', 'left')); }
      if (lg1) logo(ctx, keyed(lg1), W - 34 * u, H - 34 * u - 50 * u, 50 * u, 'right');
      grain(ctx, W, H, 0.05);
    }

    else if (lay === 'stack') { // team blocks: inspired by the Giants post, own layout (block right, stats left, outline frame)
      ctx.fillStyle = '#ededee'; ctx.fillRect(0, 0, W, H);
      const blue = lum(C.c1) > 0.7 ? C.ink : C.c1, red = C.c2.toUpperCase() === '#111111' ? mix(C.c1, '#000', 0.3) : C.c2, nameCol = lum(red) > 0.55 ? blue : red;
      const sq = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(W * x, H * y, W * w, H * h); };
      sq(0.42, 0.09, 0.48, 0.77, blue);
      ctx.strokeStyle = red; ctx.lineWidth = 4 * u; ctx.strokeRect(W * 0.42 + 22 * u, H * 0.09 + 22 * u, W * 0.48, H * 0.77);
      sq(0.06, 0.115, 0.22, 0.012, red); sq(0.06, 0.135, 0.13, 0.012, blue); sq(0.37, 0.07, 0.032, 0.025, red); sq(0.9, 0.86, 0.04, 0.03, '#15151a');
      ctx.fillStyle = lg(ctx, W * 0.92, 0, W, 0, [[0, rgba(blue, 0)], [1, blue]]); ctx.fillRect(W * 0.92, H * 0.2, W * 0.08, H * 0.012);
      const front = isCut(im) && tall(im) ? im : (cuts[0] || im);
      const backs = [im3, im4, im2, im].filter(x => isCut(x) && x !== front);
      const bL = backs[0] || front, bR = backs[1] || backs[0] || front;
      const back = (im0, cx, top, h, flip) => { if (!isCut(im0)) return; const [iw, ih] = dims(im0), full = ih / iw > 1.7, keep = full ? 0.62 : 1, hh = full ? h : h * 0.62; body(ctx, im0, cx, top + hh, hh, { keep, maxW: W * 0.5, fade: { from: top + hh * (full ? 0.72 : 0.8), to: top + hh }, flip }); };
      back(bL, W * 0.46, H * 0.11, H * 0.44, bL !== front); back(bR, W * 0.86, H * 0.12, H * 0.4, bR === bL);
      if (front) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H * 0.92); ctx.clip(); if (isCut(front)) { const [iw, ih] = dims(front), keep = ih / iw > 1.7 ? 0.74 : 1; body(ctx, front, W * 0.66, H * 0.95, H * 0.66, { keep, maxW: W * 0.62, blur: 30 * u, shadowColor: 'rgba(0,0,0,.4)' }); } else player(ctx, front, { x: W * 0.4, y: H * 0.3, w: W * 0.55, h: H * 0.62 }); ctx.restore(); }
      // vertical name up the right edge
      ctx.save(); ctx.translate(W * 0.958, H * 0.5); ctx.rotate(-Math.PI / 2); const vn = UP(name); ctx.font = IT(27 * u, 700); setSpacing(ctx, 9 * u); const vw0 = ctx.measureText(vn).width; setSpacing(ctx, 0); const vk = Math.min(1, H * 0.34 / vw0);
      txt(ctx, vn, 0, 9 * u, IT(27 * u * vk, 700), nameCol, 'center', 9 * u * vk); ctx.restore();
      txt(ctx, UP(school || 'Team'), W * 0.06, H * 0.095, IT(13 * u, 800), blue, 'left', 1 * u);
      // stats down the left
      const sx = W * 0.06, head = UP(d.heading || d.game || 'This season');
      txt(ctx, head, sx, H * 0.47, UB(fit(ctx, head, q => UB(q, 500), W * 0.33, 22 * u), 500), '#141418', 'left', -0.3 * u);
      sq(0.06, 0.482, 0.05, 0.004, red);
      st.slice(0, 3).forEach((x, i) => {
        const y = H * (0.56 + i * 0.072), vpx = 84 * u, lpx = 24 * u;
        ctx.font = UB(vpx, 600); setSpacing(ctx, -4 * u); const vw = ctx.measureText(x.v).width; setSpacing(ctx, 0); ctx.font = UB(lpx, 600); const lw = ctx.measureText(UP(x.l)).width;
        const k = Math.min(1, W * 0.33 / (vw + lw + 6 * u));
        txt(ctx, x.v, sx, y, UB(vpx * k, 600), blue, 'left', -4 * u * k); txt(ctx, UP(x.l), sx + (vw + 6 * u) * k, y, UB(lpx * k, 600), blue, 'left');
      });
      sq(0, 0.875, 0.16, 0.085, blue);
      if (lg1) logo(ctx, keyed(lg1), W * 0.08, H * 0.887, H * 0.06, 'center', 'brightness(0) invert(1)'); else txt(ctx, UP(school.slice(0, 3) || 'LSA'), W * 0.08, H * 0.93, AB(40 * u), '#fff', 'center');
      sq(0.42, 0.955, 0.4, 0.014, '#1c1f2b'); sq(0.84, 0.952, 0.018, 0.02, red);
      grain(ctx, W, H, 0.05);
    }

    else if (lay === 'night') { // game night: inspired by the Ellis Robinson post, own layout (outlined name, stats at the bottom)
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H);
      const standing = [im, im3, im4].find(x => isCut(x) && tall(x)) || null;
      const bg = im2 || [im, im3].find(x => x && !isCut(x)) || null;
      if (bg) { cover(ctx, bg, 0, 0, W, H, { x: 0.5, y: 0.45, sat: -10, contrast: 8 }); ctx.fillStyle = 'rgba(8,8,10,.55)'; ctx.fillRect(0, 0, W, H); }
      else { ctx.fillStyle = rg0(ctx, W * 0.5, H * 0.45, W * 0.8, mix(C.dark, '#222', 0.6), '#0b0b0c'); ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, 'rgba(8,8,10,.9)'], [0.18, 'rgba(8,8,10,.35)'], [0.6, 'rgba(8,8,10,.25)'], [0.78, 'rgba(8,8,10,.88)'], [1, 'rgba(8,8,10,.98)']]); ctx.fillRect(0, 0, W, H);
      // the last name stacked in outline behind the player
      const word = UP(d.last || d.first || 'Legacy');
      ctx.save(); const opx = 300 * u; ctx.font = AN(opx); const ow = ctx.measureText(word).width, ok = W * 0.94 / ow; ctx.translate(W / 2, 0); ctx.scale(ok, 1); ctx.textAlign = 'center'; ctx.lineWidth = 2.6 * u / ok;
      [[0.42, 0.35], [0.62, 0.8], [0.82, 0.35]].forEach(([y, a]) => { ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.strokeText(word, 0, H * y); }); ctx.restore();
      if (standing) body(ctx, standing, W * 0.5, H * 0.8, H * 0.62, { maxW: W * 0.62, blur: 40 * u, shadowColor: 'rgba(0,0,0,.6)', fade: { from: H * 0.74, to: H * 0.8 } });
      // name top left, game line with accent rule
      txt(ctx, UP(name), W * 0.06, H * 0.095, AB(fit(ctx, UP(name), AB, W * 0.7, 60 * u)), '#ffffff', 'left', 0.5 * u);
      const game = UP(d.game || d.heading || school).replace(/\s*\|\s*/g, '  |  ');
      ctx.fillStyle = C.pop; ctx.fillRect(W * 0.06, H * 0.118, 46 * u, 5 * u);
      if (game) txt(ctx, game, W * 0.06 + 60 * u, H * 0.124, IT(fit(ctx, game, q => IT(q, 600), W * 0.6, 19 * u), 600), 'rgba(255,255,255,.88)', 'left', 2 * u);
      if (lg1) logo(ctx, keyed(lg1), W * 0.94, H * 0.045, H * 0.06, 'right');
      // stat row along the bottom, split by thin rules
      if (st.length) {
        const n = st.length, cw = W * 0.88 / n, x0 = W * 0.06;
        st.forEach((s0, i) => { const cx = x0 + cw * i + cw / 2; if (i) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x0 + cw * i, H * 0.83, 1.5 * u, H * 0.1); } txt(ctx, s0.v, cx, H * 0.905, AN(fit(ctx, s0.v, AN, cw * 0.84, 128 * u)), '#ffffff', 'center'); txt(ctx, UP(s0.l), cx, H * 0.938, BC(fit(ctx, UP(s0.l), q => BC(q, 600), cw * 0.9, 19 * u), 600), C.pop === '#FFFFFF' ? '#fff' : mix(C.pop, '#ffffff', 0.35), 'center', 0.4 * u); });
      }
      ctx.fillStyle = '#060607'; ctx.fillRect(0, H - 26 * u, W, 26 * u);
      const tk = '//  ' + [UP(school || 'Legacy'), UP(C.team?.city || ''), 'LEGACY SPORTS ADVISORS'].filter(Boolean).join('  //  ') + '  '; ctx.font = IT(9.5 * u, 800); setSpacing(ctx, 0.6 * u); let tx = -r() * 150 * u; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.textAlign = 'left';
      while (tx < W) { ctx.fillText(tk, tx, H - 9 * u); tx += ctx.measureText(tk).width; } setSpacing(ctx, 0);
      grain(ctx, W, H, 0.06);
    }

    else if (lay === 'poster') { // poster: inspired by the Chargers post, own layout (name across the top, photo panel left)
      const cream = '#f3eee4'; ctx.fillStyle = cream; ctx.fillRect(0, 0, W, H);
      const tone = lum(C.c1) > 0.75 ? C.ink : C.c1, soft = mix(tone, '#ffffff', 0.35), gold = C.c2.toUpperCase() === '#111111' ? '#e3b23c' : C.c2;
      const tex = im2 || im3 || im;
      // huge last name across the top, cut off at the top edge
      const last = d.last ? d.last[0].toUpperCase() + d.last.slice(1).toLowerCase() : 'Player';
      const lpx = fit(ctx, last, AB, W * 1.0, 300 * u);
      { const tc = document.createElement('canvas'); tc.width = W; tc.height = H; const tx = tc.getContext('2d'); tx.font = AB(lpx); setSpacing(tx, -6 * u); tx.textAlign = 'center';
        tx.fillStyle = lg(tx, 0, 0, 0, H * 0.2, [[0, mix(tone, '#ffffff', 0.55)], [1, tone]]); tx.fillText(last, W / 2, lpx * 0.62);
        if (tex) { tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = 0.14; tx.filter = 'grayscale(1) contrast(1.8)'; cover(tx, tex, 0, 0, W, H * 0.22, { x: 0.5, y: 0.5, zoom: 1.5 }); }
        ctx.drawImage(tc, 0, 0); }
      const fn = String(d.first || '').toLowerCase();
      ctx.save(); ctx.translate(W * 0.08, lpx * 0.62 + 64 * u); ctx.rotate(-0.04); ctx.font = `400 ${Math.round(140 * u)}px Allura,"Great Vibes",cursive`; ctx.fillStyle = '#141416'; ctx.strokeStyle = '#141416'; ctx.lineWidth = 2 * u; ctx.textAlign = 'left'; ctx.fillText(fn, 0, 0); ctx.strokeText(fn, 0, 0); ctx.restore();
      // photo panel on the left in black and white
      const panelIm = im2 || [im3, im].find(x => x && !isCut(x)) || im3 || im;
      const px0 = W * 0.05, px1 = W * 0.5, py0 = H * 0.3, py1 = H * 0.93;
      if (panelIm) {
        ctx.save(); ctx.beginPath(); ctx.rect(px0, py0, px1 - px0, py1 - py0); ctx.clip(); ctx.fillStyle = '#d9d6cf'; ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
        ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.02)'; cover(ctx, panelIm, px0, py0, px1 - px0, py1 - py0, { x: 0.5, y: 0.15, zoom: isCut(panelIm) ? 1.6 : 1.1 }); ctx.restore();
        ctx.fillStyle = lg(ctx, 0, py0, 0, py0 + H * 0.1, [[0, rgba(cream, 0.9)], [1, rgba(cream, 0)]]); ctx.fillRect(px0, py0, px1 - px0, H * 0.1);
      }
      // team-color sweep from the bottom right with a thin black curve
      ctx.save(); ctx.beginPath(); ctx.moveTo(W * 0.3, H); ctx.bezierCurveTo(W * 0.55, H * 0.82, W * 0.8, H * 0.9, W, H * 0.7); ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = lg(ctx, 0, H * 0.72, 0, H, [[0, rgba(soft, 0.2)], [1, rgba(soft, 0.7)]]); ctx.fill(); ctx.restore();
      ctx.strokeStyle = '#141416'; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(W * 0.02, H * 0.7); ctx.bezierCurveTo(W * 0.3, H * 0.62, W * 0.6, H * 0.98, W * 0.98, H * 0.86); ctx.stroke();
      ctx.strokeStyle = rgba(gold, 0.75); ctx.lineWidth = 1.3 * u;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(W * (0.05 + r() * 0.1), H * (0.33 + i * 0.03)); ctx.bezierCurveTo(W * 0.3, H * (0.28 + i * 0.04), W * 0.45, H * (0.4 + i * 0.02), W * (0.6 + r() * 0.08), H * (0.32 + i * 0.03)); ctx.stroke(); }
      // big cutout overlapping the panel edge
      const cutIm = [im, im3, im4].find(isCut) || null;
      if (cutIm) { const [iw, ih] = dims(cutIm), keep = ih / iw > 1.7 ? 0.62 : 1; body(ctx, cutIm, W * 0.47, H * 0.97, H * 0.56, { keep, maxW: W * 0.46, filter: 'grayscale(1) contrast(1.3)', shadowColor: 'rgba(0,0,0,.28)', blur: 24 * u, fade: { from: H * 0.88, to: H * 0.97 } }); }
      // vertical photo strip on the right edge
      const sx0 = W * 0.935, sw = W * 0.045, sy0 = H * 0.3, sh = H * 0.36;
      ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(sx0, sy0, sw, sh, [0, 0, sw / 2, sw / 2]); else ctx.rect(sx0, sy0, sw, sh); ctx.clip(); ctx.fillStyle = tone; ctx.fillRect(sx0, sy0, sw, sh); if (tex) { ctx.globalCompositeOperation = 'screen'; ctx.filter = 'grayscale(1) contrast(1.6)'; cover(ctx, tex, sx0, sy0, sw, sh, { x: 0.5, y: 0.5, zoom: 2.2 }); } ctx.restore();
      ctx.fillStyle = gold; ctx.fillRect(sx0 - sw * 0.25, sy0 + sh * 0.7, sw * 0.25, sh * 0.06);
      // stats column
      const sx = W * 0.75, head = UP(d.game || d.heading || 'Career');
      ctx.font = IT(14 * u, 800); wrap(ctx, head + ':', W * 0.17).slice(0, 4).forEach((ln, i) => txt(ctx, ln, sx, H * 0.335 + i * 17 * u, IT(14 * u, 800), '#141416', 'left', 0.1 * u));
      st.forEach((x, i) => { const y = H * (0.43 + i * 0.085); txt(ctx, x.v, sx, y, IT(fit(ctx, x.v, q => IT(q, 800), W * 0.17, 40 * u), 800), '#141416', 'left', -1 * u); txt(ctx, UP(x.l), sx, y + 26 * u, IT(fit(ctx, UP(x.l), q => IT(q, 500), W * 0.17, 13 * u), 500), '#2a2a2e', 'left', 0.2 * u); });
      if (lg1) logo(ctx, keyed(lg1), W * 0.84, H * 0.84, H * 0.045, 'center');
      const mark = UP(school || 'Legacy'); txt(ctx, mark, W * 0.84, H * 0.915, AB(fit(ctx, mark, AB, W * 0.24, 26 * u)), '#141416', 'center', -0.3 * u); txt(ctx, 'legacy sports advisors', W * 0.84, H * 0.932, IT(8 * u, 700), '#141416', 'center', 0.4 * u);
      grain(ctx, W, H, 0.09);
    }

    else if (lay === 'split') { // two players side by side: inspired by the Ohio State post, own layout (left and right halves)
      const half = (pim, alt, nm1, nm2, sts, x0, right) => {
        const w = W / 2; ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, H); ctx.clip();
        ctx.fillStyle = '#121214'; ctx.fillRect(x0, 0, w, H);
        const photo = (alt && !isCut(alt)) ? alt : (pim && !isCut(pim) ? pim : null), cut = [pim, alt].find(isCut);
        if (photo) { ctx.save(); ctx.filter = 'blur(16px) brightness(.5)'; cover(ctx, photo, x0 - 30 * u, -30 * u, w + 60 * u, H + 60 * u, { x: 0.5, y: 0.4 }); ctx.restore(); if (!cut) fadedPhoto(ctx, photo, x0, H * 0.1, w, H * 0.68, {}, { t: 0.15, b: 0.3 }, { x: 0.5, y: 0.2 }); }
        else { ctx.fillStyle = rg0(ctx, x0 + w / 2, H * 0.4, w, mix(C.pop, '#333', 0.55), '#141416'); ctx.fillRect(x0, 0, w, H); }
        if (cut) body(ctx, cut, x0 + w / 2, H * 0.8, H * 0.66, { maxW: w * 0.95, fade: { from: H * 0.7, to: H * 0.8 } });
        ctx.fillStyle = lg(ctx, 0, H * 0.5, 0, H, [[0, 'rgba(10,10,12,0)'], [0.4, 'rgba(10,10,12,.82)'], [1, 'rgba(10,10,12,.96)']]); ctx.fillRect(x0, 0, w, H);
        ctx.fillStyle = lg(ctx, 0, 0, 0, H * 0.2, [[0, 'rgba(10,10,12,.85)'], [1, 'rgba(10,10,12,0)']]); ctx.fillRect(x0, 0, w, H * 0.2);
        const tx = x0 + w * 0.08, tw = w * 0.84;
        txt(ctx, UP(nm1), tx, H * 0.072, IT(fit(ctx, UP(nm1), q => IT(q, 600), tw, 30 * u), 600), 'rgba(255,255,255,.9)', 'left', 3 * u);
        txt(ctx, UP(nm2), tx, H * 0.072 + 56 * u, AB(fit(ctx, UP(nm2), AB, tw, 58 * u)), '#fff', 'left', 0.3 * u);
        const red = C.pop.toUpperCase() === '#FFFFFF' ? '#c8102e' : C.pop, ly = H * 0.072 + 72 * u;
        ctx.fillStyle = right ? '#9a9ca2' : red; ctx.fillRect(tx, ly, tw * 0.3, 6 * u); ctx.fillStyle = right ? red : '#9a9ca2'; ctx.fillRect(tx + tw * 0.3, ly, tw * 0.25, 6 * u);
        const n = Math.max(1, sts.length), top = H * 0.66, pitch = Math.min(H * 0.105, (H * 0.31) / n);
        sts.forEach((x, i) => { const y = top + i * pitch; txt(ctx, x.l, tx, y, IT(17 * u, 600), 'rgba(255,255,255,.9)', 'left'); txt(ctx, x.v, tx, y + pitch * 0.72, AB(fit(ctx, x.v, AB, tw, Math.min(92 * u, pitch * 0.74))), '#fff', 'left', -1.5 * u); });
        ctx.restore();
      };
      half(im, im2, d.first || 'First', d.last || 'Last', st, 0, false);
      half(imB, null, d.first2 || 'First', d.last2 || 'Last', st2, W / 2, true);
      ctx.fillStyle = C.pop.toUpperCase() === '#FFFFFF' ? '#c8102e' : C.pop; ctx.fillRect(W / 2 - 3 * u, 0, 6 * u, H);
      if (lg1) { ctx.save(); ctx.fillStyle = '#0d0d0f'; ctx.beginPath(); ctx.arc(W / 2, H * 0.56, 46 * u, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * u; ctx.stroke(); ctx.restore(); logo(ctx, keyed(lg1), W / 2, H * 0.56 - 26 * u, 52 * u, 'center'); }
      grain(ctx, W, H, 0.05);
    }

    else { // duo: inspired by the Bengals post, own layout (tilted team band, stats across the bottom)
      ctx.fillStyle = '#f2f2f1'; ctx.fillRect(0, 0, W, H);
      const orange = lum(C.c1) > 0.75 ? C.ink : C.c1;
      const crops = [im2, imB, im, im3, im4].filter(Boolean);
      const spots = [[0.06, 0.3, 0.4, 10], [0.96, 0.26, 0.4, -12], [-0.02, 0.62, 0.34, -6], [1.03, 0.6, 0.34, 8]];
      spots.forEach((sp, i) => {
        const c = crops[i % Math.max(1, crops.length)]; if (!c) return; const [iw, ih] = dims(c);
        ctx.save(); ctx.translate(W * sp[0], H * sp[1]); ctx.rotate(sp[3] * Math.PI / 180); if (i % 2) ctx.scale(-1, 1); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 24 * u; ctx.filter = 'grayscale(.35)';
        if (isCut(c)) { const keep = ih / iw > 1.7 ? 0.32 : 0.75, w = W * sp[2], h = w * ih * keep / iw; ctx.drawImage(c, 0, 0, iw, ih * keep, -w / 2, -h / 2, w, h); }
        else { const w = W * sp[2], h = w * 1.15; ctx.shadowColor = 'transparent'; fadedPhoto(ctx, c, -w / 2, -h / 2, w, h, {}, { l: 0.25, r: 0.25, t: 0.25, b: 0.25 }, { x: 0.5, y: 0.2 }); }
        ctx.restore();
      });
      ctx.fillStyle = 'rgba(242,242,241,.35)'; ctx.fillRect(0, 0, W, H);
      // tilted team band with both names
      ctx.save(); ctx.translate(W / 2, H * 0.115); ctx.rotate(-0.045);
      ctx.fillStyle = '#121214'; ctx.fillRect(-W * 0.62, -H * 0.052 + 10 * u, W * 1.24, H * 0.104);
      ctx.fillStyle = orange; ctx.fillRect(-W * 0.62, -H * 0.052, W * 1.24, H * 0.104);
      const nmA = UP(d.last || 'One'), nmB = UP(d.last2 || 'Two'), both = nmA + '   ×   ' + nmB, bpx = fit(ctx, both, AN, W * 0.84, 92 * u);
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowOffsetX = 4 * u; ctx.shadowOffsetY = 4 * u; txt(ctx, both, 0, bpx * 0.36, AN(bpx), '#fff', 'center', 1.5 * u); ctx.restore();
      const words = UP(school || 'Teammates').split(' '), lastW = words.pop(), firstW = words.join(' ');
      ctx.font = IT(24 * u, 500); const w1 = firstW ? ctx.measureText(firstW + ' ').width : 0; ctx.font = IT(24 * u, 800); const w2 = ctx.measureText(lastW).width; const tx0 = W * 0.06;
      ctx.fillStyle = '#f2f2f1'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(tx0 - 14 * u, H * 0.205 - 30 * u, w1 + w2 + 28 * u, 42 * u, 21 * u); else ctx.rect(tx0 - 14 * u, H * 0.205 - 30 * u, w1 + w2 + 28 * u, 42 * u); ctx.fill();
      if (firstW) txt(ctx, firstW + ' ', tx0, H * 0.205, IT(24 * u, 500), '#141416', 'left', -0.3 * u); txt(ctx, lastW, tx0 + w1, H * 0.205, IT(24 * u, 800), '#141416', 'left', -0.3 * u);
      if (lg1) logo(ctx, keyed(lg1), W * 0.94, H * 0.18, 44 * u, 'right');
      const pA = [im3, im].find(isCut) || im, pB = imB;
      if (pA) player(ctx, pA, { x: W * 0.06, y: H * 0.2, w: W * 0.46, h: H * 0.72 }, { cx: 0.5, maxW: 1, blur: 24 * u });
      if (pB) player(ctx, pB, { x: W * 0.48, y: H * 0.21, w: W * 0.46, h: H * 0.71 }, { cx: 0.5, maxW: 1, blur: 24 * u });
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const arrow1 = (x0, y0, x1, y1, bend) => { const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); const a = Math.atan2(y1 - my, x1 - mx); ctx.beginPath(); ctx.moveTo(x1 - 16 * u * Math.cos(a - 0.55), y1 - 16 * u * Math.sin(a - 0.55)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - 16 * u * Math.cos(a + 0.55), y1 - 16 * u * Math.sin(a + 0.55)); ctx.stroke(); };
      const arrow = (x0, y0, x1, y1, bend) => { for (const [c, lw] of [['rgba(255,255,255,.85)', 7 * u], [orange, 2.6 * u]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; arrow1(x0, y0, x1, y1, bend); } };
      const note = (s0, x, y, a) => { if (!s0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.font = MK(34 * u); ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 8 * u; ctx.strokeText(UP(s0), 0, 0); ctx.fillStyle = orange; ctx.fillText(UP(s0), 0, 0); ctx.restore(); };
      arrow(W * 0.45, H * 0.31, W * 0.37, H * 0.27, 26 * u); arrow(W * 0.55, H * 0.31, W * 0.63, H * 0.27, -26 * u);
      note(d.tag || d.first || '', W * 0.46, H * 0.35, -0.1); note(d.tag2 || d.tag || d.first2 || '', W * 0.56, H * 0.375, 0.1);
      // stats across the bottom in a black bar
      const sts = st.length ? st : st2, bx = W * 0.06, bw = W * 0.88, by = H * 0.8, bh = H * 0.14;
      ctx.fillStyle = orange; ctx.fillRect(bx + 24 * u, by - 12 * u, bw * 0.3, 6 * u);
      ctx.fillStyle = '#0a0a0b'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 22 * u); else ctx.rect(bx, by, bw, bh); ctx.fill();
      const n = Math.max(1, sts.length), cw = bw / n;
      sts.forEach((x, i) => {
        const cx = bx + cw * i + cw / 2; if (i) { ctx.fillStyle = rgba(orange, 0.8); ctx.fillRect(bx + cw * i - 1.5 * u, by + bh * 0.22, 3 * u, bh * 0.56); }
        ctx.font = AN(100 * u); const vw = ctx.measureText(x.v).width; ctx.font = AN(46 * u); const lw = ctx.measureText(UP(x.l)).width; const k = Math.min(1, cw * 0.86 / (vw + lw + 8 * u));
        const x0 = cx - (vw + lw + 8 * u) * k / 2, y = by + bh * 0.5 + 36 * u * k; txt(ctx, x.v, x0, y, AN(100 * u * k), '#fff'); txt(ctx, UP(x.l), x0 + (vw + 8 * u) * k, y - 3 * u * k, AN(46 * u * k), '#fff');
      });
      grain(ctx, W, H, 0.04);
    }
    ctx.restore(); setSpacing(ctx, 0); ctx.textAlign = 'left';
  }
};
