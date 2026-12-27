// Stat graphic, v4 (Dec 27): built on the Legacy kit (js/kit.js) to pro sports-media standards: one display face, a fixed brand
// frame, team-graded photos, left-aligned hairline stat columns, no decorative shapes. v3 kept in js/stat-v3.js.
// The close-to-reference version is kept in js/stat-v2.js (branch v-stat-comp-close-to-refs); the first version in js/stat-v1.js.
// One player: grid (light board, boxed stat row, bio: Missouri / Simmons), stack (team block, three cutouts,
// vertical name, wide stat stack: Giants / Nabers), night (dark game photo, blackletter, stat row: Robinson),
// poster (cream poster, giant logo, black-and-white photo, script + bold name: Herbert).
// Two players: split (top and bottom halves: Ohio State), duo (banner, handshake, marker notes, black box: Bengals).
// Layouts rotate per kind, so a repeat comes only after the others. Old version: js/stat-v1.js.
import { findSchool, isCutout, fadedPhoto, cover, grain, setSpacing, dims, rgba, lum, mix, lg } from './letter.js';
import { rotate } from './rotate.js';
import { DS, TX, frame, graded, stack, statColumn, floorShadow } from './kit.js';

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

    // v4: every layout sits in the Legacy kit (js/kit.js): brand frame, one display face, team-graded photos, hairline stat columns.
    const ink = C.ink, pop = C.pop.toUpperCase() === '#FFFFFF' ? '#d6d6d6' : C.pop, m = 56 * u;
    const tagTxt = d.heading || d.game || '', footTxt = [school, d.venue || C.team?.city].filter(Boolean).join('  ·  ');
    const heroOf = list => list.find(x => isCut(x) && tall(x)) || list.find(isCut) || null;
    const band = (y0, sts, colr) => { // black stat band across the bottom
      ctx.fillStyle = '#0d0d0f'; ctx.fillRect(0, y0, W, H - y0); ctx.fillStyle = colr; ctx.fillRect(0, y0, W, 6 * u);
      const n = Math.max(1, sts.length), cw = (W - m * 2) / n, base = y0 + (H - y0) * 0.56;
      sts.forEach((s0, i) => { const x = m + cw * i; if (i) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x - 14 * u, y0 + (H - y0) * 0.2, 1.4 * u, (H - y0) * 0.5); } txt(ctx, s0.v, x, base, DS(fit(ctx, s0.v, DS, cw - 30 * u, 132 * u)), '#ffffff'); txt(ctx, UP(s0.l), x, base + 30 * u, TX(fit(ctx, UP(s0.l), q => TX(q, 700), cw - 30 * u, 13 * u), 700), mix(colr, '#ffffff', 0.45), 'left', 1.8 * u); });
      if (footTxt) txt(ctx, UP(footTxt), m, H - 26 * u, TX(10.5 * u, 600), 'rgba(255,255,255,.5)', 'left', 2.2 * u);
    };

    if (lay === 'grid') { // board: off-white page, name huge behind the player, stat column on the left
      ctx.fillStyle = '#eeece7'; ctx.fillRect(0, 0, W, H);
      const hero = heroOf([im3, im, im4, im2]);
      const lsz = Math.min(330 * u, fit(ctx, UP(d.last || name), DS, W - m * 2, 330 * u)), lbase = H * 0.12 + lsz * 0.8;
      txt(ctx, UP(d.first || ''), m, lbase - lsz * 0.78 - 16 * u, TX(30 * u, 600), '#111114', 'left', 7 * u);
      const big = stack(ctx, [UP(d.last || name)], m, lbase, W - m * 2, 330 * u, ink, { sp: -2 * u });
      if (hero) { floorShadow(ctx, W * 0.68, H * 0.9, W * 0.5, u); body(ctx, hero, W * 0.68, H * 0.9, H * 0.66, { maxW: W * 0.56, blur: 30 * u, shadowColor: 'rgba(0,0,0,.25)' }); }
      else if (im) graded(ctx, im, W * 0.46, H * 0.32, W * 0.54, H * 0.58, mix(ink, '#ffffff', 0.4), { y: 0.2 });
      const sy = Math.max(H * 0.47, big.bottom + 60 * u);
      const end = statColumn(ctx, st, m, sy, W * 0.36, { ink: '#111114', vpx: 118 * u, rowH: 112 * u, u, rule: 'rgba(17,17,20,.3)' });
      if (d.bio) { ctx.font = TX(15 * u, 500); wrap(ctx, d.bio, W * 0.34).slice(0, 4).forEach((ln, i) => txt(ctx, ln, m, end + 40 * u + i * 21 * u, TX(15 * u, 500), '#2a2a2e')); }
      if (lg1) logo(ctx, keyed(lg1), W - m, m + 44 * u, 54 * u, 'right');
      grain(ctx, W, H, 0.07);
      frame(ctx, W, H, { tag: tagTxt, foot: footTxt, accent: pop });
    }

    else if (lay === 'stack') { // team color: flat school color, name stacked behind, black stat band
      const base = lum(C.c1) > 0.75 ? C.ink : C.c1; ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
      const tint = mix(base, lum(base) < 0.3 ? '#ffffff' : '#000000', 0.16);
      stack(ctx, [UP(d.first || ''), UP(d.last || name)].filter(Boolean), m - 4 * u, H * 0.3, W - m * 2 + 8 * u, 300 * u, tint, { lead: 0.82 });
      const hero = heroOf([im, im3, im4, im2]), y0 = H * 0.8;
      if (hero) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y0); ctx.clip(); body(ctx, hero, W * 0.6, y0 + H * 0.06, H * 0.74, { maxW: W * 0.7, blur: 34 * u, shadowColor: 'rgba(0,0,0,.35)' }); ctx.restore(); }
      else if (im) { ctx.save(); ctx.globalCompositeOperation = 'luminosity'; fadedPhoto(ctx, im, W * 0.3, H * 0.12, W * 0.7, y0 - H * 0.12, {}, { l: 0.3, t: 0.1 }); ctx.restore(); }
      grain(ctx, W, H, 0.06);
      band(y0, st, lum(C.c2) > 0.2 && C.c2.toUpperCase() !== '#111111' ? C.c2 : mix(base, '#fff', 0.4));
      if (lg1) logo(ctx, keyed(lg1), W - m, m + 44 * u, 54 * u, 'right', lum(base) < 0.5 ? 'brightness(0) invert(1)' : 'brightness(0)');
      frame(ctx, W, H, { dark: lum(base) < 0.5, tag: tagTxt, accent: lum(C.c2) > 0.2 ? C.c2 : '#ffffff' });
    }

    else if (lay === 'night') { // game photo: graded in the team color, name low left, stat column right
      ctx.fillStyle = '#0c0c0d'; ctx.fillRect(0, 0, W, H);
      const hero = heroOf([im, im3, im4]), bg = im2 || [im, im3].find(x => x && !isCut(x)) || null;
      if (bg) { graded(ctx, bg, 0, 0, W, H, mix(C.dark, '#3a3a3a', 0.35), { y: 0.4 }, 0.9); }
      ctx.fillStyle = lg(ctx, 0, H * 0.45, 0, H, [[0, 'rgba(12,12,13,0)'], [0.55, 'rgba(12,12,13,.85)'], [1, 'rgba(12,12,13,1)']]); ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = lg(ctx, 0, 0, 0, H * 0.18, [[0, 'rgba(12,12,13,.85)'], [1, 'rgba(12,12,13,0)']]); ctx.fillRect(0, 0, W, H * 0.18);
      if (hero) body(ctx, hero, W * 0.36, H * 0.88, H * 0.74, { maxW: W * 0.6, blur: 40 * u, shadowColor: 'rgba(0,0,0,.6)', fade: { from: H * 0.78, to: H * 0.88 } });
      const nsz = fit(ctx, UP(d.last || name), DS, W * 0.56, 190 * u), nbase = H * 0.89;
      txt(ctx, UP(d.first || ''), m, nbase - nsz * 0.78 - 16 * u, TX(30 * u, 600), 'rgba(255,255,255,.85)', 'left', 7 * u);
      const nm = stack(ctx, [UP(d.last || name)], m - 3 * u, nbase, W * 0.56, 190 * u, '#ffffff', { sp: -1 * u });
      const game = UP(d.game || d.heading || school); if (game) txt(ctx, game.replace(/\s*\|\s*/g, '  ·  '), m, nm.bottom + 40 * u, TX(14 * u, 700), pop, 'left', 2.4 * u);
      statColumn(ctx, st, W * 0.64, H * 0.44, W * 0.36 - m, { ink: '#ffffff', sub: 'rgba(255,255,255,.65)', rule: 'rgba(255,255,255,.28)', vpx: 100 * u, rowH: 134 * u, u, labelBeside: false });
      grain(ctx, W, H, 0.07);
      frame(ctx, W, H, { dark: true, tag: tagTxt && tagTxt !== d.game ? tagTxt : school, accent: pop });
    }

    else if (lay === 'poster') { // poster: black page, school-color block, black-and-white player, name up the left edge
      ctx.fillStyle = '#0c0c0d'; ctx.fillRect(0, 0, W, H);
      const base = lum(C.c1) < 0.1 ? mix(C.c1, '#fff', 0.25) : C.c1;
      ctx.fillStyle = base; ctx.fillRect(W * 0.4, H * 0.12, W * 0.6, H * 0.64);
      const hero = heroOf([im, im3, im4, im2]);
      if (hero) body(ctx, hero, W * 0.66, H * 0.8, H * 0.7, { maxW: W * 0.62, filter: 'grayscale(1) contrast(1.35) brightness(1.05)', blur: 30 * u, shadowColor: 'rgba(0,0,0,.5)' });
      else if (im) graded(ctx, im, W * 0.4, H * 0.12, W * 0.6, H * 0.64, base, { y: 0.2 }, 0.5);
      // halftone dots over the lower part of the page
      ctx.save(); ctx.globalAlpha = 0.14; ctx.fillStyle = '#ffffff'; const st0 = 9 * u; for (let y = H * 0.62; y < H * 0.8; y += st0) for (let x = W * 0.4; x < W; x += st0) { const k = (y - H * 0.62) / (H * 0.18); ctx.beginPath(); ctx.arc(x, y, 0.4 * u + k * 2.2 * u, 0, 7); ctx.fill(); } ctx.restore();
      // name up the left edge
      const last = UP(d.last || name), lpx = fit(ctx, last, DS, H * 0.66, 300 * u);
      ctx.save(); ctx.translate(m + lpx * 0.74, H * 0.78); ctx.rotate(-Math.PI / 2); txt(ctx, last, 0, 0, DS(lpx), '#ffffff', 'left', -1 * u); txt(ctx, UP(d.first || ''), 0, -lpx * 0.78, TX(26 * u, 600), pop, 'left', 8 * u); ctx.restore();
      // stats along the bottom, under the block
      const sx = W * 0.4, st3 = st.slice(0, 3), n = Math.max(1, st3.length), cw = (W - m - sx) / n;
      st3.forEach((s0, i) => { const x = sx + cw * i; ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x, H * 0.8, cw - 18 * u, 1.4 * u); txt(ctx, s0.v, x, H * 0.885, DS(fit(ctx, s0.v, DS, cw - 22 * u, 112 * u)), '#ffffff'); txt(ctx, UP(s0.l), x, H * 0.915, TX(fit(ctx, UP(s0.l), q => TX(q, 700), cw - 22 * u, 12.5 * u), 700), 'rgba(255,255,255,.62)', 'left', 1.6 * u); });
      if (lg1) logo(ctx, keyed(lg1), W - m, H * 0.12 + 30 * u, 60 * u, 'right', 'brightness(0) invert(1)');
      grain(ctx, W, H, 0.1);
      frame(ctx, W, H, { dark: true, tag: tagTxt, foot: footTxt, accent: pop });
    }

    else if (lay === 'split') { // two players: two graded panels, names low, stat columns under each
      const half = (pim, alt, f, l, sts, x0) => {
        const w = W / 2, top = H * 0.6; ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, H); ctx.clip();
        ctx.fillStyle = '#0d0d0f'; ctx.fillRect(x0, 0, w, H);
        const photo = [alt, pim].find(x => x && !isCut(x)), cut = [pim, alt].find(isCut);
        if (photo) graded(ctx, photo, x0, 0, w, top + 40 * u, mix(C.dark, '#444', 0.3), { y: 0.25 }, 0.8);
        else { ctx.fillStyle = mix(C.dark, '#111', 0.3); ctx.fillRect(x0, 0, w, top); }
        if (cut) body(ctx, cut, x0 + w / 2, top + 30 * u, top * 0.92, { maxW: w * 0.95, fade: { from: top - 40 * u, to: top + 30 * u } });
        ctx.fillStyle = lg(ctx, 0, top * 0.55, 0, top + 40 * u, [[0, 'rgba(13,13,15,0)'], [1, 'rgba(13,13,15,1)']]); ctx.fillRect(x0, 0, w, top + 40 * u);
        const tx = x0 + m * 0.8, tw = w - m * 1.6;
        txt(ctx, UP(f), tx, top - 70 * u, TX(24 * u, 600), 'rgba(255,255,255,.85)', 'left', 6 * u);
        stack(ctx, [UP(l)], tx - 2 * u, top + 30 * u, tw, 120 * u, '#ffffff');
        statColumn(ctx, sts.slice(0, 3), tx, top + 70 * u, tw, { ink: '#ffffff', sub: 'rgba(255,255,255,.62)', rule: 'rgba(255,255,255,.25)', vpx: 82 * u, rowH: 92 * u, u });
        ctx.restore();
      };
      half(im, im2, d.first || 'First', d.last || 'Last', st, 0);
      half(imB, null, d.first2 || 'First', d.last2 || 'Last', st2, W / 2);
      ctx.fillStyle = pop; ctx.fillRect(W / 2 - 2 * u, H * 0.1, 4 * u, H * 0.8);
      grain(ctx, W, H, 0.06);
      frame(ctx, W, H, { dark: true, tag: tagTxt || school, foot: footTxt, accent: pop });
    }

    else { // duo: off-white page, both last names stacked behind two players, black stat band
      ctx.fillStyle = '#eeece7'; ctx.fillRect(0, 0, W, H);
      stack(ctx, [UP(d.last || 'One'), UP(d.last2 || 'Two')], m - 4 * u, H * 0.32, W - m * 2, 280 * u, ink, { lead: 0.84 });
      const y0 = H * 0.8, pA = heroOf([im3, im, im4]) || im, pB = imB;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y0); ctx.clip();
      if (pA) player(ctx, pA, { x: W * 0.05, y: y0 - H * 0.62 + H * 0.05, w: W * 0.45, h: H * 0.62 }, { cx: 0.5, maxW: 1.2, blur: 28 * u, shadowColor: 'rgba(0,0,0,.3)' });
      if (pB) player(ctx, pB, { x: W * 0.5, y: y0 - H * 0.6 + H * 0.05, w: W * 0.45, h: H * 0.6 }, { cx: 0.5, maxW: 1.2, blur: 28 * u, shadowColor: 'rgba(0,0,0,.3)' });
      ctx.restore();
      if (d.tag || d.tag2) { // hand-drawn notes, only when asked for
        ctx.lineCap = 'round';
        [[d.tag, W * 0.27, H * 0.47, -0.08], [d.tag2 || d.tag, W * 0.73, H * 0.47, 0.08]].forEach(([s0, x, y, a]) => { if (!s0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.font = MK(34 * u); ctx.textAlign = 'center'; ctx.lineWidth = 8 * u; ctx.strokeStyle = '#eeece7'; ctx.strokeText(UP(s0), 0, 0); txt(ctx, UP(s0), 0, 0, MK(34 * u), '#111114', 'center'); ctx.restore(); });
      }
      grain(ctx, W, H, 0.07);
      band(y0, st.length ? st : st2, lum(C.c1) > 0.75 ? C.ink : C.c1);
      if (lg1) logo(ctx, keyed(lg1), W - m, m + 44 * u, 54 * u, 'right');
      frame(ctx, W, H, { tag: tagTxt || school, accent: pop });
    }
    ctx.restore(); setSpacing(ctx, 0); ctx.textAlign = 'left';
  }
};
