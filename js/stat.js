// Stat graphic, v2 (Dec 26): each layout follows one of Avy's six references closely (layout, type, sizes, finish).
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

    if (lay === 'grid') { // Missouri / Austin Simmons
      ctx.fillStyle = '#e4e4e6'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = rg0(ctx, W * 0.62, H * 0.45, W * 0.75, '#f7f7f8', 'rgba(247,247,248,0)'); ctx.fillRect(0, 0, W, H);
      { // fine grid behind the head, fading out
        const gc = document.createElement('canvas'); gc.width = W; gc.height = H; const g = gc.getContext('2d'); g.strokeStyle = 'rgba(20,20,24,.16)'; g.lineWidth = Math.max(1, 1.3 * u); const step = 36 * u;
        for (let x = W * 0.06; x < W * 0.86; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H * 0.48); g.stroke(); }
        for (let y = step * 0.4; y < H * 0.48; y += step) { g.beginPath(); g.moveTo(W * 0.06, y); g.lineTo(W * 0.86, y); g.stroke(); }
        g.globalCompositeOperation = 'destination-in'; g.fillStyle = rg0(g, W * 0.42, H * 0.17, W * 0.42, 'rgba(0,0,0,1)', 'rgba(0,0,0,0)'); g.fillRect(0, 0, W, H); ctx.drawImage(gc, 0, 0);
      }
      const ghost = im2 || im3 || im; // big ghost of the player on the right
      if (ghost) { ctx.save(); ctx.globalAlpha = 0.16; ctx.filter = 'grayscale(1) contrast(.9) brightness(1.15)'; fadedPhoto(ctx, ghost, W * 0.52, H * 0.28, W * 0.6, H * 0.62, {}, { l: 0.35, t: 0.25, b: 0.3, r: 0.05 }, { x: 0.5, y: 0.2 }); ctx.restore(); }
      if (im) { // the close-up, fading into a white haze at the bottom
        if (isCut(im)) { // sized to the frame from the top: a head shot fills the width, a full-body cutout shows its upper half
          const [iw, ih] = dims(im), keep = ih / iw > 1.7 ? 0.5 : 1, hh = Math.min(H * 0.9, W * 0.56 * ih * keep / iw);
          body(ctx, im, W * 0.29, H * 0.03 + hh, hh, { keep, fade: { from: H * 0.03 + hh * 0.62, to: H * 0.03 + hh }, shadowColor: 'rgba(0,0,0,.18)' });
        }
        else fadedPhoto(ctx, im, 0, H * 0.02, W * 0.66, H * 0.84, {}, { r: 0.22, b: 0.32, t: 0.04 }, { x: 0.45, y: 0.2 });
      }
      ctx.fillStyle = lg(ctx, 0, H * 0.6, 0, H, [[0, 'rgba(240,240,242,0)'], [0.55, 'rgba(240,240,242,.75)'], [1, 'rgba(236,236,238,.95)']]); ctx.fillRect(0, 0, W, H);
      const mid = im3 || (isCut(im2) ? im2 : null), small = im4 || mid; // action cutout in the middle, a small one on the right
      if (mid) body(ctx, mid, W * 0.395, H * 0.955, H * 0.55, { maxW: W * 0.5, blur: 26 * u, shadowColor: 'rgba(0,0,0,.4)' });
      if (small) body(ctx, small, W * 0.84, H * 0.968, H * 0.315, { maxW: W * 0.26, blur: 18 * u, shadowColor: 'rgba(0,0,0,.4)', flip: small === mid });
      // name, leader line, boxed stats
      const nx = W * 0.628, nb = H * 0.198;
      const NF = q => IT(q, 800), npx = fit(ctx, UP(name), NF, W * 0.33, 44 * u);
      txt(ctx, UP(name), nx, nb, NF(npx), '#111114', 'left', -1.2 * u);
      ctx.strokeStyle = '#1a1a1c'; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(W * 0.505, H * 0.205); ctx.lineTo(nx - 12 * u, nb - npx * 0.32); ctx.stroke();
      const bx = W * 0.574, by = H * 0.212, bw = W * 0.373, bh = H * 0.061, n = Math.max(1, st.length), cw = bw / n;
      if (st.length) ctx.strokeRect(bx, by, bw, bh);
      st.forEach((x, i) => {
        const cx = bx + cw * i + cw / 2;
        if (i) { ctx.beginPath(); ctx.moveTo(bx + cw * i, by); ctx.lineTo(bx + cw * i, by + bh); ctx.stroke(); }
        txt(ctx, x.v, cx, by + bh * 0.72, IT(fit(ctx, x.v, q => IT(q, 800), cw * 0.86, 62 * u), 800), '#111114', 'center', -2.5 * u);
        txt(ctx, UP(x.l), cx, by + bh * 0.9, IT(fit(ctx, UP(x.l), q => IT(q, 700), cw * 0.9, 9 * u, 6 * u), 700), '#3a3a3e', 'center', 0.4 * u);
      });
      const place = UP([d.venue, d.game || d.heading].filter(Boolean).join('   ·   ') || school);
      if (place) txt(ctx, place, bx + bw / 2, by + bh + 24 * u, IT(fit(ctx, place, q => IT(q, 700), bw * 0.92, 11.5 * u), 700), '#2a2a2e', 'center', 0.2 * u);
      if (lg1) logo(ctx, keyed(lg1), W - 30 * u, 26 * u, 46 * u, 'right');
      if (d.bio) {
        ctx.font = IT(14.5 * u, 500); const lines = wrap(ctx, d.bio, W * 0.27).slice(0, 6), bxc = W * 0.64, by0 = H * 0.765;
        lines.forEach((ln, i) => txt(ctx, ln, bxc, by0 + i * 18.5 * u, IT(14.5 * u, 500), '#141416', 'center'));
        if (small) { ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(bxc + W * 0.125, by0 - 14 * u); ctx.lineTo(W * 0.795, H * 0.735); ctx.stroke(); }
      }
      grain(ctx, W, H, 0.05);
    }

    else if (lay === 'stack') { // Giants / Malik Nabers
      ctx.fillStyle = '#ececed'; ctx.fillRect(0, 0, W, H);
      const blue = lum(C.c1) > 0.7 ? C.ink : C.c1, red = C.c2.toUpperCase() === '#111111' ? mix(C.c1, '#000', 0.3) : C.c2;
      const sq = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(W * x, H * y, W * w, H * h); };
      sq(0.284, 0.14, 0.39, 0.792, blue);
      ctx.fillStyle = lg(ctx, W * 0.87, 0, W, H * 0.09, [[0, red], [1, mix(red, '#ffffff', 0.45)]]); ctx.fillRect(W * 0.868, 0, W * 0.132, H * 0.091);
      sq(0.868, 0.066, 0.039, 0.025, blue); sq(0.815, 0.016, 0.012, 0.009, red); sq(0.815, 0.032, 0.012, 0.009, blue); sq(0.815, 0.048, 0.012, 0.009, blue);
      sq(0.266, 0.12, 0.038, 0.03, red); sq(0.304, 0.108, 0.015, 0.012, '#15151a');
      sq(0.681, 0.172, 0.18, 0.016, red); sq(0.681, 0.198, 0.18, 0.018, red);
      ctx.fillStyle = lg(ctx, W * 0.025, 0, W * 0.19, 0, [[0, mix(blue, red, 0.5)], [1, 'rgba(255,255,255,0)']]); ctx.fillRect(W * 0.025, H * 0.207, W * 0.165, H * 0.016);
      ctx.fillStyle = lg(ctx, 0, H * 0.6, 0, H * 0.81, [[0, blue], [0.7, rgba(blue, 0.6)], [1, 'rgba(255,255,255,0)']]); ctx.fillRect(W * 0.06, H * 0.6, W * 0.04, H * 0.205);
      // three cutouts: two behind (faded at the waist), one in front
      const front = isCut(im) && tall(im) ? im : (cuts[0] || im);
      const backs = [im3, im4, im2, im].filter(x => isCut(x) && x !== front);
      const bL = backs[0] || front, bR = backs[1] || backs[0] || front;
      const back = (im0, cx, top, h, flip) => { if (!isCut(im0)) return; const [iw, ih] = dims(im0), full = ih / iw > 1.7, keep = full ? 0.62 : 1, hh = full ? h : h * 0.62;
        body(ctx, im0, cx, top + hh, hh, { keep, maxW: W * 0.5, fade: full ? { from: top + hh * 0.72, to: top + hh } : { from: top + hh * 0.8, to: top + hh }, flip }); };
      back(bL, W * 0.25, H * 0.15, H * 0.45, bL === front); back(bR, W * 0.7, H * 0.145, H * 0.42, bR === bL);
      if (front) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H * 0.955); ctx.clip();
        if (isCut(front)) { const [iw, ih] = dims(front), keep = ih / iw > 1.7 ? 0.74 : 1; body(ctx, front, W * 0.49, H * 0.98, H * 0.67, { keep, maxW: W * 0.7, blur: 30 * u, shadowColor: 'rgba(0,0,0,.4)' }); }
        else player(ctx, front, { x: W * 0.16, y: H * 0.31, w: W * 0.66, h: H * 0.645 }, { cx: 0.5 });
        ctx.restore();
      }
      // team label, vertical name
      txt(ctx, UP(school || 'Team'), W * 0.082, H * 0.053, IT(12.5 * u, 800), blue, 'left', 0.2 * u);
      ctx.fillStyle = blue; ctx.fillRect(W * 0.045, H * 0.06, W * 0.145, 2 * u);
      ctx.save(); ctx.translate(W * 0.213, H * 0.62); ctx.rotate(Math.PI / 2);
      const vn = UP(name); ctx.font = IT(27 * u, 700); setSpacing(ctx, 9 * u); const vw0 = ctx.measureText(vn).width; setSpacing(ctx, 0); const vk = Math.min(1, H * 0.25 / vw0);
      txt(ctx, vn, 0, 10 * u, IT(27 * u * vk, 700), lum(red) > 0.55 ? blue : red, 'center', 9 * u * vk); ctx.restore();
      // heading and wide stats
      const sx = W * 0.868, head = UP(d.heading || d.game || 'This season');
      txt(ctx, head, sx, H * 0.527, UB(fit(ctx, head, q => UB(q, 500), W * 0.26, 21 * u), 500), '#141418', 'center', -0.3 * u);
      st.slice(0, 3).forEach((x, i) => {
        const y = H * (0.586 + i * 0.043), vpx = 64 * u, lpx = 22 * u;
        ctx.font = UB(vpx, 600); setSpacing(ctx, -3 * u); const vw = ctx.measureText(x.v).width; setSpacing(ctx, 0); ctx.font = UB(lpx, 600); const lw = ctx.measureText(UP(x.l)).width;
        const k = Math.min(1, W * 0.25 / (vw + lw + 2 * u)), x0 = sx - (vw + lw + 2 * u) * k / 2;
        txt(ctx, x.v, x0, y, UB(vpx * k, 600), blue, 'left', -3 * u * k);
        txt(ctx, UP(x.l), x0 + (vw + 2 * u) * k, y, UB(lpx * k, 600), blue, 'left');
      });
      sq(0.868, 0.796, 0.132, 0.101, blue); sq(0.868, 0.897, 0.132, 0.103, '#ffffff');
      if (lg1) logo(ctx, keyed(lg1), W * 0.934, H * 0.812, H * 0.07, 'center', 'brightness(0) invert(1)'); else txt(ctx, UP(school.slice(0, 3) || 'LSA'), W * 0.934, H * 0.862, AB(44 * u), '#fff', 'center');
      sq(0.266, 0.951, 0.02, 0.014, red); sq(0.307, 0.965, 0.344, 0.016, '#1c1f2b'); sq(0.674, 0.951, 0.02, 0.014, red);
      grain(ctx, W, H, 0.05);
    }

    else if (lay === 'night') { // Ellis Robinson IV
      ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, W, H);
      const standing = [im, im3, im4].find(x => isCut(x) && tall(x)) || null;
      const bg = im2 || [im, im3].find(x => x && !isCut(x)) || null;
      if (bg) { cover(ctx, bg, 0, 0, W, H, { x: 0.5, y: 0.45, sat: -10, contrast: 8 }); ctx.fillStyle = 'rgba(8,8,10,.5)'; ctx.fillRect(0, 0, W, H); }
      else { ctx.fillStyle = rg0(ctx, W * 0.5, H * 0.55, W * 0.8, mix(C.dark, '#222', 0.6), '#0b0b0c'); ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, 'rgba(8,8,10,.97)'], [0.2, 'rgba(8,8,10,.82)'], [0.38, 'rgba(8,8,10,.25)'], [0.8, 'rgba(8,8,10,.15)'], [1, 'rgba(8,8,10,.7)']]); ctx.fillRect(0, 0, W, H);
      const word = d.first || d.last || 'Legacy'; // huge blackletter of the first name across the photo
      ctx.save(); ctx.globalAlpha = standing ? 0.88 : 0.3; const bpx = H * 0.62; ctx.font = BL(bpx); const bw0 = ctx.measureText(word).width, k = Math.max(1, W * 1.3 / bw0);
      ctx.translate(W / 2, H * 0.76); ctx.scale(k, 1); txt(ctx, word, 0, 0, BL(bpx), '#ededed', 'center'); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = lg(ctx, 0, H * 0.55, 0, H * 0.85, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(120,120,120,1)']]); ctx.fillRect(0, H * 0.55, W, H * 0.45); ctx.restore();
      if (standing) body(ctx, standing, W * 0.5, H * 0.93, H * 0.63, { maxW: W * 0.62, blur: 40 * u, shadowColor: 'rgba(0,0,0,.6)' });
      ctx.fillStyle = '#060607'; ctx.fillRect(0, 0, W, 24 * u); // ticker
      const tk = '//  ' + [UP(school || 'Legacy'), UP(C.team?.city || 'Legacy Sports Advisors'), 'LEGACY SPORTS ADVISORS'].join('  //  ') + '  '; ctx.font = IT(9.5 * u, 800); setSpacing(ctx, 0.6 * u); let tx = -r() * 150 * u; ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.textAlign = 'left';
      while (tx < W) { ctx.fillText(tk, tx, 16 * u); tx += ctx.measureText(tk).width; } setSpacing(ctx, 0);
      txt(ctx, UP(name), W / 2, H * 0.104, AB(fit(ctx, UP(name), AB, W * 0.66, 62 * u)), '#ffffff', 'center', 0.5 * u);
      const game = UP(d.game || d.heading || school).replace(/\s*\|\s*/g, '  |  ');
      if (game) { ctx.fillStyle = 'rgba(120,120,128,.42)'; ctx.fillRect(W * 0.174, H * 0.12, W * 0.652, H * 0.029); txt(ctx, game, W / 2, H * 0.141, IT(fit(ctx, game, q => IT(q, 500), W * 0.6, 20 * u), 500), 'rgba(255,255,255,.88)', 'center', 1 * u); }
      if (st.length) {
        const vpx = 140 * u, gap = 46 * u;
        const ws = st.map(x => { ctx.font = AN(vpx); const a = ctx.measureText(x.v).width; ctx.font = BC(18 * u, 600); return Math.max(a, ctx.measureText(UP(x.l)).width); });
        const tot = ws.reduce((a, b) => a + b, 0) + gap * (st.length - 1), k2 = Math.min(1, W * 0.82 / tot); let x = W / 2 - tot * k2 / 2;
        st.forEach((s0, i) => { const cx = x + ws[i] * k2 / 2; txt(ctx, s0.v, cx, H * 0.247, AN(vpx * k2), '#ffffff', 'center'); txt(ctx, UP(s0.l), cx, H * 0.276, BC(18 * u * Math.max(0.8, k2), 600), 'rgba(255,255,255,.9)', 'center', 0.3 * u); x += (ws[i] + gap) * k2; });
      }
      ctx.fillStyle = '#070708'; ctx.fillRect(W * 0.384, H * 0.917, W * 0.232, H * 0.083);
      if (lg1) logo(ctx, keyed(lg1), W / 2, H * 0.93, H * 0.056, 'center'); else txt(ctx, UP(school || 'LSA'), W / 2, H * 0.97, AB(26 * u), '#fff', 'center');
      grain(ctx, W, H, 0.06);
    }

    else if (lay === 'poster') { // Justin Herbert
      const cream = '#f3eee4'; ctx.fillStyle = cream; ctx.fillRect(0, 0, W, H);
      const tone = lum(C.c1) > 0.75 ? C.ink : C.c1, soft = mix(tone, '#ffffff', 0.35), gold = C.c2.toUpperCase() === '#111111' ? '#e3b23c' : C.c2;
      const big = keyed(lg1); // the school's logo blown up and cropped at the top, in near-black
      if (big && dims(big)[0] >= 360) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H * 0.25); ctx.clip(); ctx.globalAlpha = 0.92; ctx.filter = 'grayscale(1) brightness(.18) contrast(1.4)'; const [iw, ih] = dims(big); const sc = W * 1.05 / iw; ctx.drawImage(big, W * 0.18, -ih * sc * 0.55, iw * sc, ih * sc); ctx.restore(); }
      else { // two thick black sweeps, like a blown-up logo cropped at the top
        ctx.fillStyle = '#121214';
        ctx.beginPath(); ctx.moveTo(W * 0.02, 0); ctx.bezierCurveTo(W * 0.35, H * 0.09, W * 0.62, H * 0.05, W * 0.86, H * 0.2); ctx.lineTo(W * 0.8, H * 0.09); ctx.bezierCurveTo(W * 0.6, H * 0.0, W * 0.4, H * 0.03, W * 0.12, 0); ctx.fill();
        ctx.beginPath(); ctx.moveTo(W * 0.5, 0); ctx.bezierCurveTo(W * 0.7, H * 0.04, W * 0.82, H * 0.08, W * 0.9, H * 0.235); ctx.lineTo(W * 0.92, H * 0.07); ctx.bezierCurveTo(W * 0.85, H * 0.02, W * 0.75, 0, W * 0.66, 0); ctx.fill();
      }
      const panelIm = im2 || [im3, im].find(x => x && !isCut(x)) || im3 || im; // big black-and-white photo panel
      const px0 = W * 0.3, px1 = W * 0.732, py0 = H * 0.04, py1 = H * 0.783;
      if (panelIm) {
        ctx.save(); ctx.beginPath(); ctx.rect(px0, py0, px1 - px0, py1 - py0); ctx.clip(); ctx.fillStyle = '#d9d6cf'; ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
        ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.02)'; cover(ctx, panelIm, px0, py0, px1 - px0, py1 - py0, { x: 0.5, y: 0.12, zoom: isCut(panelIm) ? 1.7 : 1.15 }); ctx.restore();
        ctx.fillStyle = lg(ctx, px0, 0, px0 + W * 0.12, 0, [[0, rgba(cream, 0.85)], [1, rgba(cream, 0)]]); ctx.fillRect(px0, py0, W * 0.12, py1 - py0);
        ctx.fillStyle = lg(ctx, 0, py0, 0, py0 + H * 0.12, [[0, rgba(cream, 0.9)], [1, rgba(cream, 0)]]); ctx.fillRect(px0, py0, px1 - px0, H * 0.12);
      }
      ctx.strokeStyle = rgba(gold, 0.75); ctx.lineWidth = 1.3 * u; // scribble lines in the second color
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(W * (0.42 + r() * 0.1), H * (0.06 + i * 0.03)); ctx.bezierCurveTo(W * 0.6, H * (i * 0.05), W * 0.75, H * (0.12 + i * 0.02), W * (0.95 + r() * 0.05), H * (0.04 + i * 0.04)); ctx.stroke(); }
      // left photo strip in the team color, vertical captions
      const tex = im2 || im3 || im, sx0 = W * 0.032, sw = W * 0.07, sy0 = H * 0.177, sh = H * 0.392;
      ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(sx0, sy0, sw, sh, [sw / 2, sw / 2, 0, 0]); else ctx.rect(sx0, sy0, sw, sh); ctx.clip();
      ctx.fillStyle = tone; ctx.fillRect(sx0, sy0, sw, sh); if (tex) { ctx.globalCompositeOperation = 'screen'; ctx.filter = 'grayscale(1) contrast(1.6)'; cover(ctx, tex, sx0, sy0, sw, sh, { x: 0.5, y: 0.5, zoom: 2.2 }); } ctx.restore();
      ctx.fillStyle = gold; ctx.fillRect(sx0 + sw * 0.72, sy0 + sh * 0.25, sw * 0.28, sh * 0.06); ctx.fillRect(sx0 + sw * 0.72, sy0 + sh * 0.42, sw * 0.28, sh * 0.03);
      const capParts = [name, d.heading || 'career', school].filter(Boolean).map(x => String(x).toLowerCase());
      [capParts, [...capParts].reverse()].forEach((p, i) => { ctx.save(); ctx.translate(i ? W * 0.115 : W * 0.018, H * (0.36 + i * 0.12)); ctx.rotate(-Math.PI / 2); txt(ctx, p.join('   ·   '), 0, 0, IT(10 * u, 500), '#5a5a5e', 'center', 1.6 * u); ctx.restore(); });
      const cutIm = [im, im3, im4].find(isCut) || null; // pointing cutout in black and white, lower left
      if (cutIm) { const [iw, ih] = dims(cutIm), keep = ih / iw > 1.7 ? 0.55 : 1; body(ctx, cutIm, W * 0.22, H * 0.84, H * 0.47, { keep, maxW: W * 0.48, filter: 'grayscale(1) contrast(1.3)', shadowColor: 'rgba(0,0,0,.28)', blur: 24 * u, fade: { from: H * 0.74, to: H * 0.84 } }); }
      if (lg1) logo(ctx, keyed(lg1), W * 0.2, H * 0.12, H * 0.042, 'center'); // logo + wordmark
      const mark = UP(d.heading && d.heading.length < 14 ? d.heading : (school || 'Legacy'));
      ctx.save(); ctx.translate(W * 0.2, H * 0.2); ctx.transform(1, 0, -0.12, 1, 0, 0); txt(ctx, mark, 0, 0, AB(fit(ctx, mark, AB, W * 0.2, 36 * u)), '#141416', 'center', -0.5 * u); ctx.restore();
      txt(ctx, 'legacy sports advisors', W * 0.2, H * 0.214, IT(8 * u, 700), '#141416', 'center', 0.4 * u);
      const sx = W * 0.78, head = UP(d.game || d.heading || 'Career'); // stat column
      ctx.font = IT(14 * u, 800); wrap(ctx, head + ':', W * 0.19).slice(0, 4).forEach((ln, i) => txt(ctx, ln, sx, H * 0.287 + i * 17 * u, IT(14 * u, 800), '#141416', 'left', 0.1 * u));
      st.forEach((x, i) => { const y = H * (0.383 + i * 0.092); txt(ctx, x.v, sx, y, IT(fit(ctx, x.v, q => IT(q, 800), W * 0.2, 40 * u), 800), '#141416', 'left', -1 * u); txt(ctx, UP(x.l), sx, y + 27 * u, IT(fit(ctx, UP(x.l), q => IT(q, 500), W * 0.2, 14 * u), 500), '#2a2a2e', 'left', 0.2 * u); });
      // bottom sweep in the team color, then the name
      ctx.save(); ctx.beginPath(); ctx.moveTo(0, H * 0.82); ctx.bezierCurveTo(W * 0.35, H * 0.74, W * 0.7, H * 0.86, W, H * 0.74); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
      ctx.fillStyle = lg(ctx, 0, H * 0.75, 0, H, [[0, rgba(soft, 0)], [0.4, rgba(soft, 0.22)], [1, rgba(soft, 0.55)]]); ctx.fill(); ctx.restore();
      ctx.strokeStyle = '#141416'; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(W * 0.27, H * 0.6); ctx.bezierCurveTo(W * 0.55, H * 0.62, W * 0.75, H * 0.75, W * 0.88, H * 0.9); ctx.stroke();
      const fn = String(d.first || '').toLowerCase();
      ctx.save(); ctx.translate(W * 0.115, H * 0.905); ctx.rotate(-0.03); ctx.font = `400 ${Math.round(150 * u)}px Allura,"Great Vibes",cursive`; ctx.fillStyle = tone; ctx.strokeStyle = tone; ctx.lineWidth = 2.2 * u; ctx.textAlign = 'left'; ctx.fillText(fn, 0, 0); ctx.strokeText(fn, 0, 0); ctx.restore();
      const last = d.last ? d.last[0].toUpperCase() + d.last.slice(1).toLowerCase() : 'Player';
      const lpx = fit(ctx, last, AB, W * 0.86, 220 * u);
      const tc = document.createElement('canvas'); tc.width = W; tc.height = H; const tx = tc.getContext('2d'); tx.font = AB(lpx); setSpacing(tx, -4 * u);
      tx.fillStyle = lg(tx, 0, H * 0.88, 0, H, [[0, mix(tone, '#ffffff', 0.2)], [1, mix(tone, '#ffffff', 0.6)]]); tx.fillText(last, W * 0.105, H + lpx * 0.06);
      if (tex) { tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = 0.14; tx.filter = 'grayscale(1) contrast(1.8)'; cover(tx, tex, 0, H * 0.82, W, H * 0.18, { x: 0.5, y: 0.5, zoom: 1.5 }); }
      ctx.drawImage(tc, 0, 0);
      grain(ctx, W, H, 0.09);
    }

    else if (lay === 'split') { // Ohio State / Sayin and Smith
      const half = (pim, alt, nm1, nm2, sts, y0, right) => {
        const h = H / 2; ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, h); ctx.clip();
        ctx.fillStyle = '#121214'; ctx.fillRect(0, y0, W, h);
        const photo = (alt && !isCut(alt)) ? alt : (pim && !isCut(pim) ? pim : null), cut = [pim, alt].find(isCut);
        if (photo) {
          ctx.save(); ctx.filter = 'blur(18px) brightness(.55) saturate(1.1)'; cover(ctx, photo, -40 * u, y0 - 40 * u, W + 80 * u, h + 80 * u, { x: 0.5, y: 0.4 }); ctx.restore();
          if (!cut) fadedPhoto(ctx, photo, right ? 0 : W * 0.3, y0, W * 0.7, h, {}, right ? { r: 0.3 } : { l: 0.3 }, { x: 0.5, y: 0.22 });
        } else { ctx.fillStyle = rg0(ctx, right ? W * 0.3 : W * 0.7, y0 + h * 0.5, W * 0.7, mix(C.pop, '#333', 0.55), '#141416'); ctx.fillRect(0, y0, W, h); }
        if (cut) body(ctx, cut, right ? W * 0.32 : W * 0.68, y0 + h * 1.02, h * 1.05, { maxW: W * 0.62 });
        ctx.fillStyle = lg(ctx, right ? W * 0.4 : W * 0.6, 0, right ? W : 0, 0, [[0, 'rgba(10,10,12,0)'], [0.55, 'rgba(10,10,12,.55)'], [1, 'rgba(10,10,12,.75)']]); ctx.fillRect(0, y0, W, h);
        const tx = right ? W * 0.963 : W * 0.026, al = right ? 'right' : 'left';
        const npx = Math.min(fit(ctx, UP(nm1), AB, W * 0.42, 50 * u), fit(ctx, UP(nm2), AB, W * 0.42, 50 * u));
        txt(ctx, UP(nm1), tx, y0 + h * 0.135, AB(npx), '#fff', al, 0.3 * u); txt(ctx, UP(nm2), tx, y0 + h * 0.214, AB(npx), '#fff', al, 0.3 * u);
        const lw = W * 0.28, ly = y0 + h * 0.232, lx = right ? tx - lw : tx, red = C.pop.toUpperCase() === '#FFFFFF' ? '#c8102e' : C.pop, gray = '#9a9ca2';
        if (right) { ctx.fillStyle = red; ctx.fillRect(lx, ly, lw * 0.53, 6 * u); ctx.fillStyle = gray; ctx.fillRect(lx + lw * 0.53, ly, lw * 0.47, 6 * u); }
        else { ctx.fillStyle = gray; ctx.fillRect(lx, ly, lw * 0.35, 6 * u); ctx.fillStyle = red; ctx.fillRect(lx + lw * 0.35, ly, lw * 0.65, 6 * u); }
        const n = Math.max(1, sts.length), top = y0 + h * 0.32, pitch = Math.min(h * 0.212, (h * 0.66) / n);
        sts.forEach((x, i) => { const y = top + i * pitch; txt(ctx, x.l, tx, y, IT(17.5 * u, 600), 'rgba(255,255,255,.95)', al); txt(ctx, x.v, tx, y + pitch * 0.69, AB(fit(ctx, x.v, AB, W * 0.42, Math.min(112 * u, pitch * 0.78))), '#fff', al, -1.5 * u); });
        ctx.restore();
      };
      half(im, im2, d.first || 'First', d.last || 'Last', st, 0, true);
      half(imB, null, d.first2 || 'First', d.last2 || 'Last', st2, H / 2, false);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, H / 2 - 1.5 * u, W, 3 * u);
      if (lg1) logo(ctx, keyed(lg1), W * 0.963, H * 0.955, 40 * u, 'right');
      grain(ctx, W, H, 0.05);
    }

    else { // duo: Bengals / Higgins and Chase
      ctx.fillStyle = '#f2f2f1'; ctx.fillRect(0, 0, W, H);
      const orange = lum(C.c1) > 0.75 ? C.ink : C.c1;
      const crops = [im2, imB, im, im3, im4].filter(Boolean); // big pieces of the players bleeding off the edges
      const spots = [[0.13, 0.05, 0.44, -14], [0.87, 0.06, 0.44, 12], [-0.03, 0.47, 0.38, 8], [1.02, 0.38, 0.38, -10], [1.0, 0.7, 0.36, 6], [0.05, 0.98, 0.44, -8], [0.93, 0.99, 0.44, 10]];
      spots.forEach((sp, i) => {
        const c = crops[i % Math.max(1, crops.length)]; if (!c) return; const [iw, ih] = dims(c);
        ctx.save(); ctx.translate(W * sp[0], H * sp[1]); ctx.rotate(sp[3] * Math.PI / 180); if (i % 2) ctx.scale(-1, 1);
        ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 24 * u; ctx.filter = 'saturate(.9)';
        if (isCut(c)) { const keep = ih / iw > 1.7 ? 0.32 : 0.75, w = W * sp[2], h = w * ih * keep / iw; ctx.drawImage(c, 0, 0, iw, ih * keep, -w / 2, -h / 2, w, h); }
        else { const w = W * sp[2], h = w * 1.15; ctx.shadowColor = 'transparent'; fadedPhoto(ctx, c, -w / 2, -h / 2, w, h, {}, { l: 0.25, r: 0.25, t: 0.25, b: 0.25 }, { x: 0.5, y: 0.2 }); }
        ctx.restore();
      });
      ctx.fillStyle = orange; ctx.fillRect(W * 0.26, 0, W * 0.52, H * 0.118); // roof shape and team banner
      ctx.fillStyle = '#f2f2f1'; ctx.beginPath(); ctx.moveTo(W * 0.5, H * 0.002); ctx.lineTo(W * 0.69, H * 0.118); ctx.lineTo(W * 0.31, H * 0.118); ctx.fill();
      ctx.fillStyle = '#d8d8d6'; ctx.beginPath(); ctx.moveTo(W * 0.26, H * 0.118); ctx.lineTo(W * 0.31, H * 0.118); ctx.lineTo(W * 0.26, H * 0.16); ctx.fill(); ctx.beginPath(); ctx.moveTo(W * 0.78, H * 0.118); ctx.lineTo(W * 0.69, H * 0.118); ctx.lineTo(W * 0.78, H * 0.16); ctx.fill();
      const words = UP(school || 'Teammates').split(' '), lastW = words.pop(), firstW = words.join(' ');
      ctx.font = IT(27 * u, 500); const w1 = firstW ? ctx.measureText(firstW + ' ').width : 0; ctx.font = IT(27 * u, 800); const w2 = ctx.measureText(lastW).width; const tx0 = W / 2 - (w1 + w2) / 2;
      if (firstW) txt(ctx, firstW + ' ', tx0, H * 0.126, IT(27 * u, 500), '#141416', 'left', -0.3 * u); txt(ctx, lastW, tx0 + w1, H * 0.126, IT(27 * u, 800), '#141416', 'left', -0.3 * u);
      ctx.fillStyle = orange; ctx.fillRect(W * 0.24, H * 0.162, W * 0.536, H * 0.053);
      const nmA = UP(d.last || 'One'), nmB = UP(d.last2 || 'Two'), bpx = Math.min(fit(ctx, nmA, AN, W * 0.23, 60 * u), fit(ctx, nmB, AN, W * 0.23, 60 * u));
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowOffsetX = 3 * u; ctx.shadowOffsetY = 3 * u; txt(ctx, nmA, W * 0.39, H * 0.206, AN(bpx), '#fff', 'center', 1 * u); txt(ctx, nmB, W * 0.635, H * 0.206, AN(bpx), '#fff', 'center', 1 * u); ctx.restore();
      const pA = [im3, im].find(isCut) || im, pB = imB; // the two players
      if (pA) player(ctx, pA, { x: W * 0.02, y: H * 0.2, w: W * 0.5, h: H * 0.72 }, { cx: 0.5, maxW: 1, blur: 24 * u });
      if (pB) player(ctx, pB, { x: W * 0.48, y: H * 0.21, w: W * 0.5, h: H * 0.7 }, { cx: 0.55, maxW: 1, blur: 24 * u });
      // marker notes
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const arrow = (x0, y0, x1, y1, bend) => { for (const [c, lw] of [['rgba(255,255,255,.85)', 7 * u], [orange, 2.6 * u]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; arrow1(x0, y0, x1, y1, bend); } };
      const arrow1 = (x0, y0, x1, y1, bend) => { const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); const a = Math.atan2(y1 - my, x1 - mx); ctx.beginPath(); ctx.moveTo(x1 - 16 * u * Math.cos(a - 0.55), y1 - 16 * u * Math.sin(a - 0.55)); ctx.lineTo(x1, y1); ctx.lineTo(x1 - 16 * u * Math.cos(a + 0.55), y1 - 16 * u * Math.sin(a + 0.55)); ctx.stroke(); };
      arrow(W * 0.355, H * 0.41, W * 0.31, H * 0.34, -30 * u); arrow(W * 0.59, H * 0.435, W * 0.675, H * 0.34, -40 * u);
      const tagA = d.tag || d.first || '', tagB = d.tag2 || d.tag || d.first2 || '';
      const note = (s0, x, y, a) => { if (!s0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.font = MK(34 * u); ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 8 * u; ctx.strokeText(UP(s0), 0, 0); ctx.fillStyle = orange; ctx.fillText(UP(s0), 0, 0); ctx.restore(); };
      note(tagA, W * 0.37, H * 0.435, 0.12); note(tagB, W * 0.6, H * 0.462, -0.12);
      // black stat box with bars
      const sts = st.length ? st : st2, bx = W * 0.37, bw = W * 0.291, by = H * 0.557, bh = H * 0.307;
      ctx.fillStyle = '#0a0a0b'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 20 * u); else ctx.rect(bx, by, bw, bh); ctx.fill();
      [W * 0.318, W * 0.69].forEach(x => { ctx.fillStyle = lg(ctx, 0, H * 0.59, 0, H * 0.833, [[0, mix(orange, '#ffffff', 0.25)], [1, orange]]); ctx.fillRect(x, H * 0.59, W * 0.019, H * 0.243); });
      const n = Math.max(1, sts.length), pitch = bh * 0.86 / n;
      sts.forEach((x, i) => {
        const y = by + bh * 0.07 + pitch * (i + 0.5) + 36 * u;
        ctx.font = AN(100 * u); const vw = ctx.measureText(x.v).width; ctx.font = AN(48 * u); const lw = ctx.measureText(UP(x.l)).width; const k = Math.min(1, bw * 0.88 / (vw + lw + 6 * u), pitch * 1.05 / (100 * u));
        const x0 = bx + bw / 2 - (vw + lw + 6 * u) * k / 2; txt(ctx, x.v, x0, y, AN(100 * u * k), '#fff'); txt(ctx, UP(x.l), x0 + (vw + 6 * u) * k, y - 4 * u * k, AN(48 * u * k), '#fff');
      });
      if (lg1) logo(ctx, keyed(lg1), W * 0.187, H * 0.76, 52 * u, 'center');
      grain(ctx, W, H, 0.04);
    }
    ctx.restore(); setSpacing(ctx, 0); ctx.textAlign = 'left';
  }
};
