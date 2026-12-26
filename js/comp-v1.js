// Player comparison graphic (from Avy's 5 references, Dec 26).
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

    if (lay === 'versus') {
      const sts = [(d.stats || []).filter(x => x && (x.v || x.l)).slice(0, 3), (d.stats2 || []).filter(x => x && (x.v || x.l)).slice(0, 3)];
      const tagCol = '#ffd23f';
      [0, 1].forEach(i => {
        const p = P[i], x0 = i * W / 2, w = W / 2, c1 = p.school?.c1 || (i ? '#5a5a5f' : '#2a2a2e'), deep = mix(c1, '#000', 0.35);
        ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, H); ctx.clip();
        ctx.fillStyle = lg(ctx, 0, 0, 0, H, [[0, mix(c1, '#fff', 0.08)], [1, deep]]); ctx.fillRect(x0, 0, w, H);
        if (p.im) fadedPhoto(ctx, p.im, x0 - w * 0.1, 0, w * 1.2, H * 0.68, {}, { b: 0.4 }, { x: 0.5, y: 0.15 });
        ctx.fillStyle = lg(ctx, 0, H * 0.45, 0, H, [[0, rgba(deep, 0)], [0.35, rgba(deep, 0.85)], [1, deep]]); ctx.fillRect(x0, 0, w, H);
        grain(ctx, W, H, 0.05);
        const cx = x0 + w / 2; ctx.textAlign = 'center';
        if (p.logo) logo(ctx, p.logo, cx, H * 0.56, 90 * u); else if (p.school) { ctx.font = OS(24 * u); ctx.fillStyle = 'rgba(255,255,255,.85)'; setSpacing(ctx, 3 * u); ctx.fillText(UP(p.school.name), cx, H * 0.6); setSpacing(ctx, 0); }
        const last = UP(p.name.split(' ').slice(-1)[0]); ctx.font = AN(fit(ctx, last, AN, w * 0.88, 130 * u)); ctx.fillStyle = '#fff'; ctx.fillText(last, cx, H * 0.74);
        const tag = UP(d.heading || 'Season stats'); ctx.font = BC(28 * u, 800); const tw = ctx.measureText(tag).width + 30 * u; ctx.fillStyle = tagCol; ctx.fillRect(cx - tw / 2, H * 0.765, tw, 42 * u); ctx.fillStyle = '#111'; ctx.fillText(tag, cx, H * 0.765 + 31 * u);
        const st = sts[i], n = Math.max(1, st.length), cw = (w - 40 * u) / n;
        st.forEach((x, k) => {
          const sx = x0 + 20 * u + cw * k + cw / 2;
          if (k) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x0 + 20 * u + cw * k - 1 * u, H * 0.83, 2 * u, 70 * u); }
          ctx.font = AN(fit(ctx, String(x.v), AN, cw * 0.86, 84 * u)); ctx.fillStyle = '#fff'; ctx.fillText(x.v, sx, H * 0.9);
          ctx.fillStyle = tagCol; ctx.fillRect(sx - cw * 0.44, H * 0.92, cw * 0.88, 40 * u); ctx.fillStyle = '#111'; ctx.font = BC(fit(ctx, UP(x.l), q => BC(q), cw * 0.8, 28 * u)); ctx.fillText(UP(x.l), sx, H * 0.92 + 30 * u);
        });
        ctx.restore();
      });
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(W / 2 - 2 * u, 0, 4 * u, H);
    }

    else if (lay === 'lineup' || lay === 'sundays') {
      const zoom = lay === 'sundays';
      ctx.fillStyle = zoom ? '#f4f5f7' : '#f7f7f8'; ctx.fillRect(0, 0, W, H);
      const hts = P.map(p => p.ht).filter(Boolean), max = hts.length ? Math.max(...hts) : 74, min = hts.length ? Math.min(...hts) : 70;
      // headline
      const head = d.headline || (zoom ? 'Built for Sundays' : 'Who stands tallest');
      if (zoom) {
        const words = head.split(' '), a = words.slice(0, 1).join(' '), b = words.slice(1).join(' ');
        ctx.textAlign = 'center'; ctx.font = BC(76 * u, 800, true); const aw = ctx.measureText(UP(a) + ' ').width, bw = ctx.measureText(UP(b)).width, x0 = W / 2 - (aw + bw) / 2;
        ctx.textAlign = 'left'; ctx.fillStyle = brand; ctx.fillText(UP(a) + ' ', x0, H * 0.075); ctx.fillStyle = '#121214'; ctx.fillText(UP(b), x0 + aw, H * 0.075);
      } else {
        ctx.textAlign = 'left'; const lines = head.split(' '); const half = Math.ceil(lines.length / 2);
        ctx.fillStyle = '#121214'; ctx.font = AN(fit(ctx, UP(lines.slice(0, half).join(' ')), AN, W - m * 2, 84 * u)); ctx.fillText(UP(lines.slice(0, half).join(' ')), m, H * 0.085);
        ctx.font = BC(fit(ctx, UP(lines.slice(half).join(' ')), q => BC(q, 900), W - m * 2, 110 * u), 900); ctx.fillText(UP(lines.slice(half).join(' ')), m, H * 0.17);
      }
      // ruler
      const top = zoom ? max + 1 : Math.ceil((max + 3) / 6) * 6, bottom = zoom ? min - 2 : 0;
      const floor = H * (zoom ? 0.95 : 0.97), ceil = H * (zoom ? 0.28 : 0.3);
      // in the zoomed view the ruler covers only the top of the players; heads land on their marks
      const pxIn = zoom ? (floor - ceil) / Math.max(4, top - bottom) * 0.42 : (floor - ceil) / (top - bottom);
      const yOf = inch => zoom ? ceil + (top - inch) * pxIn : floor - (inch - bottom) * pxIn;
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1.5 * u; ctx.font = MO(13 * u, 500); ctx.fillStyle = 'rgba(0,0,0,.55)';
      const step = zoom ? 1 : 6;
      for (let inch = zoom ? Math.ceil(bottom + 1) : 0; inch <= top; inch += step) {
        const y = yOf(inch); if (y < ceil - 4 || y > floor + 1) continue;
        ctx.beginPath(); ctx.moveTo(m * (zoom ? 1.6 : 1.3), y); ctx.lineTo(W - m * (zoom ? 1.6 : 0.6), y); ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillText(ft(inch), m * 0.25, y + 4 * u); if (zoom) { ctx.textAlign = 'right'; ctx.fillText(ft(inch), W - m * 0.25, y + 4 * u); }
      }
      const n = P.length, colW = (W - m * 2.6) / n;
      P.forEach((p, i) => {
        const cx = m * 1.6 + colW * i + colW / 2, hi = zoom && i === 0 && d.client !== false;
        const ht = p.ht || (hts.length ? Math.round(hts.reduce((a, b) => a + b, 0) / hts.length) : 72);
        const headY = yOf(ht), fig = zoom ? (floor - headY) : (floor - headY);
        standing(ctx, p, cx, floor, fig, colW * 0.95, zoom && !hi ? 'saturate(.9)' : null);
        // label block above
        ctx.textAlign = 'center';
        const ly = zoom ? H * 0.14 : H * 0.215;
        if (zoom) {
          const tag = UP(p.tag || p.school?.name || p.team || ''); if (tag) { ctx.font = BC(20 * u, 800); const tw = ctx.measureText(tag).width + 26 * u; ctx.fillStyle = hi ? brand : '#3a3a40'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - tw / 2, ly - 22 * u, tw, 32 * u, 16 * u) : ctx.rect(cx - tw / 2, ly - 22 * u, tw, 32 * u); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(tag, cx, ly); }
          ctx.font = BC(fit(ctx, UP(p.name), q => BC(q, 700), colW * 0.95, 40 * u), 700); ctx.fillStyle = hi ? brand : '#55555c'; ctx.fillText(UP(p.name), cx, ly + 46 * u);
          ctx.font = BC(26 * u, 600); ctx.fillText([p.htText || (p.ht ? ft(p.ht) : ''), p.wt ? p.wt + ' lbs' : ''].filter(Boolean).join('  |  '), cx, ly + 80 * u);
        } else {
          if (p.logo) logo(ctx, p.logo, cx, ly - 52 * u, 34 * u);
          ctx.font = BC(fit(ctx, UP(p.name), q => BC(q, 700), colW * 0.92, 20 * u), 700); ctx.fillStyle = '#121214'; ctx.fillText(UP(p.name), cx, ly);
          ctx.font = BC(20 * u, 600); ctx.fillText(p.htText || (p.ht ? ft(p.ht) : ''), cx, ly + 22 * u);
        }
      });
      if (zoom) { ctx.save(); ctx.globalAlpha = 0.9; const sh = ctx.createRadialGradient(W / 2, floor + 6 * u, 10, W / 2, floor + 6 * u, W * 0.5); sh.addColorStop(0, 'rgba(0,0,0,.18)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.fillRect(0, floor - 20 * u, W, 60 * u); ctx.restore(); }
    }

    else { // procomp: X split
      const [a, b] = P, ca = a.school?.c1 || '#4d2a84', cb = b.school?.c1 || '#a71930';
      ctx.fillStyle = '#efefef'; ctx.fillRect(0, 0, W, H);
      const wedge = (pts, im, focus) => { ctx.save(); ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.closePath(); ctx.clip(); if (im) cover(ctx, im, 0, 0, W, H, { x: focus, y: 0.25 }); ctx.restore(); };
      ctx.fillStyle = mix(ca, '#000', 0.2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.5, H * 0.5); ctx.lineTo(0, H); ctx.fill();
      ctx.fillStyle = mix(cb, '#000', 0.2); ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.5, H * 0.5); ctx.lineTo(W, H); ctx.fill();
      if (a.im) { ctx.save(); ctx.beginPath(); ctx.moveTo(0, H * 0.12); ctx.lineTo(W * 0.46, H * 0.5); ctx.lineTo(0, H * 0.9); ctx.closePath(); ctx.clip(); cover(ctx, a.im, 0, 0, W * 0.5, H, { x: 0.5, y: 0.25 }); ctx.restore(); }
      if (b.im) { ctx.save(); ctx.beginPath(); ctx.moveTo(W, H * 0.12); ctx.lineTo(W * 0.54, H * 0.5); ctx.lineTo(W, H * 0.9); ctx.closePath(); ctx.clip(); cover(ctx, b.im, W * 0.5, 0, W * 0.5, H, { x: 0.5, y: 0.25 }); ctx.restore(); }
      // the X bands
      ctx.lineWidth = 34 * u; ctx.strokeStyle = ca; ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(W + 10, H + 10); ctx.stroke(); ctx.strokeStyle = cb; ctx.beginPath(); ctx.moveTo(W + 10, -10); ctx.lineTo(-10, H + 10); ctx.stroke();
      ctx.lineWidth = 6 * u; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(W + 10, H + 10); ctx.moveTo(W + 10, -10); ctx.lineTo(-10, H + 10); ctx.stroke();
      // top wedge: logos
      ctx.fillStyle = '#efefef'; ctx.beginPath(); ctx.moveTo(W * 0.04, 0); ctx.lineTo(W * 0.96, 0); ctx.lineTo(W * 0.5, H * 0.45); ctx.fill();
      ctx.fillStyle = '#efefef'; ctx.beginPath(); ctx.moveTo(W * 0.04, H); ctx.lineTo(W * 0.96, H); ctx.lineTo(W * 0.5, H * 0.55); ctx.fill(); grain(ctx, W, H, 0.05);
      if (a.logo) logo(ctx, a.logo, W * 0.36, H * 0.05, 120 * u); if (b.logo) logo(ctx, b.logo, W * 0.64, H * 0.05, 120 * u);
      ctx.textAlign = 'center';
      if (!a.logo) { ctx.font = AN(fit(ctx, UP(a.school?.name || a.team || ''), AN, W * 0.25, 60 * u)); ctx.fillStyle = mix(ca, '#666', 0.2); ctx.fillText(UP(a.school?.name || a.team || ''), W * 0.36, H * 0.12); }
      if (!b.logo) { ctx.font = AN(fit(ctx, UP(b.school?.name || b.team || ''), AN, W * 0.25, 60 * u)); ctx.fillStyle = mix(cb, '#666', 0.2); ctx.fillText(UP(b.school?.name || b.team || ''), W * 0.64, H * 0.12); }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(W / 2 - 1 * u, H * 0.04, 2 * u, H * 0.14);
      // diamonds
      const dia = (x, c) => { ctx.save(); ctx.translate(x, H * 0.5); ctx.rotate(Math.PI / 4); ctx.fillStyle = c; ctx.fillRect(-56 * u, -56 * u, 112 * u, 112 * u); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * u; ctx.strokeRect(-56 * u, -56 * u, 112 * u, 112 * u); ctx.restore(); };
      dia(W * 0.43, ca); dia(W * 0.57, cb);
      // bottom: title, names, measurables
      let y = H * 0.7; ctx.fillStyle = '#121214';
      ctx.font = OS(44 * u); ctx.fillText(UP(d.headline || 'Pro comparison'), W / 2, y);
      ctx.font = MO(20 * u, 700); setSpacing(ctx, 4 * u); ctx.fillText(UP(a.name), W / 2, y + 36 * u); ctx.fillText(UP(b.name), W / 2, y + 62 * u); setSpacing(ctx, 0);
      const rows = [['HT', a.htText || (a.ht ? ft(a.ht) : ''), b.htText || (b.ht ? ft(b.ht) : '')], ['WT', a.wt, b.wt], ['', a.tag, b.tag]].filter(r => r[1] || r[2]);
      rows.forEach((r, i) => { const yy = y + 110 * u + i * 34 * u; ctx.font = BC(28 * u, 700); ctx.textAlign = 'right'; ctx.fillText(`${r[0] ? r[0] + ': ' : ''}${r[1] || '-'}`, W / 2 - 14 * u, yy); ctx.textAlign = 'left'; ctx.fillText(`${r[0] ? r[0] + ': ' : ''}${r[2] || '-'}`, W / 2 + 14 * u, yy); });
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(W / 2 - 1 * u, y + 84 * u, 2 * u, Math.max(1, rows.length) * 34 * u + 6 * u);
      ctx.textAlign = 'left';
    }
    ctx.restore(); setSpacing(ctx, 0);
  }
};
